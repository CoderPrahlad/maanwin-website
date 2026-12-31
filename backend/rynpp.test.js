const test=require('node:test');
const assert=require('node:assert/strict');
const ryn=require('./services/rynpp');
const pool=require('./config/db');
const order='MWD'+'a'.repeat(32);
const token='fake-token-for-tests';
const result={status:'COMPLETED',result:{orderId:order,txnStatus:'COMPLETED',status:'SUCCESS',amount:'250.00',utr:'123456789012'}};

function fixture(t){
  const old=process.env;
  process.env={...old,NODE_ENV:'production',REAL_MONEY_ENABLED:'true',
    APPROVED_LIVE_PAYMENT_PROVIDER:'rynpp',PUBLIC_SITE_URL:'https://shop.example',
    PROVIDER_KEY_BASE64:require('node:crypto').randomBytes(32).toString('base64')};
  t.after(()=>{process.env=old;});
  const state={balance:0,entries:0,deposit:'pending'};
  state.provider={id:1,mode:'live',status:'active',credentials_enc:require('./providers/sandbox').encrypt(token,'rynpp')};
  const query=async(sql,args)=>{
    if(sql.includes('FROM users'))return [[{mobile:'9876543210'}]];
    if(sql.startsWith('INSERT INTO deposits'))return [];
    if(sql.includes('FROM payment_providers'))return [[state.provider]];
    if(sql.startsWith('INSERT INTO payment_providers')){
      state.provider={id:1,mode:'live',status:args[0],credentials_enc:args[1]};
      return [];
    }
    if(sql.startsWith('UPDATE payment_providers')){state.provider.status=args[0];return [];}
    if(sql.startsWith('INSERT INTO audit_logs')){state.audit=args;return [];}
    if(sql.includes('FROM manual_payment_requests') || sql.includes('FROM wallet_ledger'))return [[]];
    if(sql.includes('FROM wallets'))return [[{id:1,balance:state.balance}]];
    if(sql.includes('FROM deposits'))return [[{id:1,user_id:3,provider_id:1,order_id:order,status:state.deposit,ledger_txn_id:state.deposit==='success'?'credited':null,amount:'250.00'}]];
    if(sql.startsWith('UPDATE wallets'))state.balance=args[0];
    else if(sql.startsWith('INSERT INTO wallet_ledger'))state.entries++;
    else if(sql.startsWith('UPDATE deposits'))state.deposit=sql.includes("status='failed'")?'failed':'success';
    else throw Error(sql);
  };
  t.mock.method(pool,'query',query);
  t.mock.method(pool,'getConnection',async()=>({query,beginTransaction(){},commit(){},rollback(){},release(){}}));
  return state;
}

test('pending, wrong order and wrong amount cannot confirm a deposit',()=>{
  assert.equal(ryn.proof({status:'PENDING'},{}),null);
  assert.throws(()=>ryn.proof(result,{order_id:order,amount:200}),/mismatch/);
  assert.throws(()=>ryn.proof(result,{order_id:'another',amount:250}),/mismatch/);
});

test('deposit verification uses authenticated lookup, enforces ownership and credits once',async t=>{
  const state=fixture(t);
  const lookup=t.mock.method(global,'fetch',async(url,options)=>{
    assert.equal(url,'https://www.rynpp.com/api/check_order');
    assert.equal(options.body.get('order_id'),order);
    assert.equal(options.body.get('user_token'),token);
    return {ok:true,json:async()=>result};
  });
  await assert.rejects(ryn.verify(order,4),/not found/);
  assert.equal(await ryn.verify(order,3),'success');
  assert.equal(await ryn.verify(order),'success');
  assert.equal(lookup.mock.callCount(),1);
  assert.equal(state.balance,250);
  assert.equal(state.entries,1);
});


test('admin approval uses detailed status, audits the reviewer and credits only once',async t=>{
  const state=fixture(t);
  const data={order_id:order,status:'PENDING',amount:'250.00',utr:'123456789012'};
  t.mock.method(global,'fetch',async(url,options)=>{
    assert.equal(url,'https://www.rynpp.com/api/payment_status');
    assert.equal(options.headers['Content-Type'],'application/json');
    assert.deepEqual(JSON.parse(options.body),{order_id:order,api_key:token});
    return {ok:true,json:async()=>({success:true,data})};
  });
  await assert.rejects(ryn.verify(order,null,7),/not confirmed/);
  data.status='SUCCESS';
  data.amount='100.00';
  await assert.rejects(ryn.verify(order,null,7),/mismatch/);
  assert.equal(state.entries,0);
  data.amount='250.00';
  assert.equal(await ryn.verify(order,null,7),'success');
  assert.equal(state.audit[0],7);
  await ryn.verify(order);
  await ryn.verify(order,null,7);
  assert.equal(state.entries,1);
  assert.equal(state.balance,250);
});

test('admin fallback checks the same order after a timeout, verifies proof and credits once',async t=>{
  const state=fixture(t);
  t.mock.method(console,'warn',()=>{});
  const lookup=t.mock.method(global,'fetch',async(url,options)=>{
    if(url.endsWith('/payment_status'))throw new DOMException('timeout','TimeoutError');
    assert.equal(url,'https://www.rynpp.com/api/check_order');
    assert.equal(options.body.get('order_id'),order);
    assert.equal(options.body.get('user_token'),token);
    return {ok:true,json:async()=>result};
  });
  assert.equal(await ryn.verify(order,null,7),'success');
  await ryn.verify(order,null,7);
  assert.equal(state.audit[0],7);
  assert.equal(state.entries,1);
  assert.equal(lookup.mock.callCount(),2);
});

test('unavailable APIs, pending fallback and mismatched proof leave wallet unchanged',async t=>{
  const state=fixture(t);
  const warnings=t.mock.method(console,'warn',()=>{});
  let alternate={ok:false,status:503,json:async()=>({message:token})};
  t.mock.method(global,'fetch',async url=>url.endsWith('/payment_status')
    ? {ok:true,json:async()=>{throw Error(token);}} : alternate);
  await assert.rejects(ryn.verify(order,null,7),/invalid JSON.*HTTP 503/);
  alternate={ok:true,json:async()=>({status:'PENDING'})};
  await assert.rejects(ryn.verify(order,null,7),/not confirmed/);
  alternate={ok:true,json:async()=>({...result,result:{...result.result,amount:'1.00'}})};
  await assert.rejects(ryn.verify(order,null,7),/mismatch/);
  assert.equal(state.entries,0);
  assert.equal(state.deposit,'pending');
  assert.ok(!JSON.stringify(warnings.mock.calls.map(c=>c.arguments)).includes(token));
});

test('read-only admin cannot approve a pending RynPay deposit',async t=>{
  const state=fixture(t);
  const next=(_req,_res,done)=>done();
  const permissions=[];
  const router=require('./src/routes/paymentReviews')(next,p=>{permissions.push(p);return next;});
  const route=router.stack.find(layer=>layer.route.path==='/deposits/rynpp/:order/verify').route;
  assert.deepEqual(permissions.slice(0,2),['records.view','records.review']);
  let status;
  await route.stack.at(-1).handle({params:{order},admin:{id:1,readOnly:true}},
    {status(n){status=n;return this;},json(){}},err=>{throw err});
  assert.equal(status,403);
  assert.equal(state.entries,0);
});

test('background reconciliation waits for verified success and survives duplicate callbacks',async t=>{
  const state=fixture(t);
  let confirmed=false;
  t.mock.method(global,'fetch',async()=>({ok:true,json:async()=>confirmed?result:{status:'PENDING'}}));
  await ryn.reconcile();
  assert.equal(state.balance,0);
  confirmed=true;
  await ryn.reconcile();
  assert.equal(state.deposit,'success');
  await ryn.verify(order);
  assert.equal(state.balance,250);
  assert.equal(state.entries,1);
});

test('checkout supplies the deposit callback automatically',async t=>{
  fixture(t);
  const send=t.mock.method(global,'fetch',async(url,{body})=>{
    assert.equal(url,'https://www.rynpp.com/api/create-order');
    assert.equal(body.get('redirect_url'),'https://shop.example/api/payments/rynpp/callback');
    return {ok:true,json:async()=>({status:true,data:{orderId:body.get('order_id'),amount:'250.00',payment_url:'https://www.rynpp.com/pay/test'}})};
  });
  assert.equal((await ryn.create(3,250)).url,'https://www.rynpp.com/pay/test');
  assert.equal(send.mock.callCount(),1);
});

test('INR 500 checkout accepts alternate field names and only trusted payment links',async t=>{
  fixture(t);
  const data={amount:'',payAmount:500,payment_url:'https://rynpp.com/pay/test'};
  t.mock.method(global,'fetch',async(url,{body})=>({ok:true,json:async()=>({
    status:'true',result:{order_id:body.get('order_id'),...data}
  })}));
  assert.equal((await ryn.create(3,500)).url,data.payment_url);
  data.payAmount=501;
  await assert.rejects(ryn.create(3,500),/amount mismatch/);
  data.payAmount=500;
  data.payment_url='https://rynpp.com.example.org/pay/test';
  await assert.rejects(ryn.create(3,500),/unsupported checkout/);
  data.order_id='unrelated';
  await assert.rejects(ryn.create(3,500),/mismatched order/);
});

test('checkout supports relative, query and hash routes while rejecting unsafe URLs',async t=>{
  fixture(t);
  const warnings=t.mock.method(console,'warn',()=>{});
  let link;
  t.mock.method(global,'fetch',async(url,{body})=>({ok:true,json:async()=>({
    status:true,data:{orderId:body.get('order_id'),amount:500,paymentUrl:link}
  })}));
  for (link of ['/pay/demo','/pay?ref=demo','/payment.php?id=demo','/checkout/demo','/#/pay/demo']){
    assert.equal((await ryn.create(3,500)).url,'https://www.rynpp.com'+link);
  }
  for(link of ['http://rynpp.com/pay/demo','//rynpp.com/pay/demo']){
    assert.equal((await ryn.create(3,500)).url,'https://rynpp.com/pay/demo');
  }
  for(link of ['http://other.example/pay/demo','https://user@rynpp.com/pay/demo',
    'https://rynpp.com:8080/pay/demo','https://evil.example/pay/demo','javascript:alert(1)',
    '//evil.example/pay/demo','/login?redirect=demo','/payroll/demo','/pay/','/pay/../login']){
    await assert.rejects(ryn.create(3,500),/unsupported|malformed/);
  }
  link='';
  await assert.rejects(ryn.create(3,500),/did not return/);
  link='https://other.rynpp.com/pay/private-id?secret='+token;
  await assert.rejects(ryn.create(3,500),error=>{
    const [tag,detail]=warnings.mock.calls.at(-1).arguments;
    assert.equal(tag,'[rynpp.checkout]');
    assert.equal(detail.reason,'unapproved_subdomain');
    assert.match(detail.ref,/^[a-f0-9]{10}$/);
    assert.ok(error.message.includes(detail.ref));
    assert.doesNotMatch(JSON.stringify([detail,error.message]),/private-id|fake-token|other\.rynpp/);
    return true;
  });
});

test('INR 2000 checkout uses only an amount-matched RynPay UPI intent when hosted checkout is blocked',async t=>{
  const state=fixture(t);
  t.mock.method(console,'warn',()=>{});
  const intent='upi://pay?pa=merchant@upi&am=2000.00&cu=INR&tr=example';
  let upi=intent;
  t.mock.method(global,'fetch',async(url,{body})=>({ok:true,json:async()=>({
    status:true,data:{orderId:body.get('order_id'),amount:2000,upi:'merchant@upi',
      payment_url:'https://unknown.example/pay/demo',links:{upi}}
  })}));
  const response=await ryn.create(3,2000);
  assert.equal(response.url,undefined);
  assert.equal(response.upi,intent);
  for (upi of [intent+'&am=1',intent.replace('2000','20'),intent.replace('INR','USD'),
    intent.replace('merchant','other'),intent.replace('upi:','https:'),null]){
    await assert.rejects(ryn.create(3,2000),/unsupported/);
  }
  assert.equal(state.entries,0);
});

test('manual deposit gate checks active live providers inside the submission transaction',async()=>{
  const {gatewayEnabled}=require('./services/paymentPolicy');
  for(const active of [true,false]){
    const db={query:async sql=>{
      assert.match(sql,/mode='live' AND status='active' LIMIT 1 FOR UPDATE/);
      return [active?[{id:1}]:[]];
    }};
    assert.equal(await gatewayEnabled(db,true),active);
  }
});

test('explicit rejection is not pending and provider secrets stay private',async t=>{
  const state=fixture(t);
  t.mock.method(global,'fetch',async()=>({ok:true,json:async()=>({status:false,message:'Invalid token '+token})}));
  await assert.rejects(ryn.create(3,500),e=>e.message.includes('authentication failed')&&!e.message.includes(token));
  assert.equal(state.deposit,'failed');
  assert.equal(state.entries,0);
});

test('admin can set, disable and rotate a key without exposing it or losing pending verification',async t=>{
  const state=fixture(t);
  const settings=require('./services/rynppSettings');
  state.provider=null;
  await assert.rejects(settings.save(1,{enabled:true}),/API key/);
  const view=await settings.save(1,{enabled:true,token});
  assert.equal(view.active,true);
  assert.ok(!JSON.stringify([state.provider,state.audit,view]).includes(token));
  await settings.save(1,{enabled:false});
  await assert.rejects(ryn.create(3,250),/unavailable/);
  assert.equal((await settings.gateway(pool,true)).token,token);
  await settings.save(1,{enabled:true,token:'replacement-test-token'});
  assert.equal((await settings.gateway(pool)).token,'replacement-test-token');
  process.env.PROVIDER_KEY_BASE64='';
  assert.equal(await ryn.provider(),undefined);
});

test('read-only users and agents cannot change RynPay settings',async t=>{
  fixture(t);
  const router=require('./src/routes/paymentSettings')();
  for(const admin of [{role:'admin',readOnly:true},{role:'agent'}]){
    let status;
    router.handle({method:'PUT',url:'/rynpp',admin},{status(n){status=n;return this;},json(){}},()=>{});
    assert.equal(status,403);
  }
});

test('manual withdrawals require opt-in and stay independent of deposit switches',async t=>{
  const state=fixture(t);
  const {manualPaymentsReady,manualWithdrawalsReady}=require('./services/paymentPolicy');
  const db={query:async()=>[[{is_enabled:0}]]};
  process.env.MANUAL_PAYMENTS_ENABLED='false';
  assert.equal(await manualWithdrawalsReady(db),false);
  assert.equal(await manualPaymentsReady(db),false);
  process.env.MANUAL_PAYMENTS_ENABLED='true';
  state.provider.status='inactive';
  assert.equal(await manualWithdrawalsReady(db),true);
  assert.equal(await manualPaymentsReady(db),false);
  process.env.REAL_MONEY_ENABLED='false';
  assert.equal(await manualWithdrawalsReady(db),false);
});

test('admin cannot trigger a gateway withdrawal even with a stale feature flag',async t=>{
  fixture(t);
  process.env.RYNPP_PAYOUTS_ENABLED='true';
  const send=t.mock.method(global,'fetch',async()=>{throw Error('Unexpected network request');});
  const next=(_req,_res,done)=>done();
  const router=require('./src/routes/paymentReviews')(next,()=>next);
  const handler=router.stack.find(layer=>layer.route.path==='/withdrawals/:id').route.stack.at(-1).handle;
  let status;
  await handler({params:{id:'1'},body:{action:'rynpp'}},{status(code){status=code;return this;},json(){}},err=>{throw err});
  assert.equal(status,400);
  assert.equal(send.mock.callCount(),0);
});

test('INR checkout accepts INR 100 and rejects INR 99.99',async t=>{
  fixture(t);
  const send=t.mock.method(global,'fetch',async(url,{body})=>{
    assert.equal(body.get('amount'),'100.00');
    return {ok:true,json:async()=>({status:true,data:{orderId:body.get('order_id'),amount:'100.00',payment_url:'https://www.rynpp.com/pay/test'}})};
  });
  await assert.rejects(ryn.create(3,'99.99'),/Invalid deposit amount/);
  await ryn.create(3,'100');
  assert.equal(send.mock.callCount(),1);
});
