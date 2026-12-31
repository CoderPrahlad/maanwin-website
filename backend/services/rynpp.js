const crypto = require('node:crypto');
const {minimumDeposit} = require('./depositLimits');
const { transaction, reject } = require('./club');
const { postToLedger } = require('./ledger');
const {gateway,callbackURL} = require('./rynppSettings');
const pool = require('../config/db');
const id = prefix => prefix + crypto.randomBytes(16).toString('hex');
const money = value => {
  if (!['number','string'].includes(typeof value) || !/^\d{1,8}(\.\d{1,2})?$/.test(String(value))) return null;
  return Math.round(Number(value)*100);
};

async function provider(db=pool) {
  return (await gateway(db))?.id;
}

function rejection(result,http) {
  // Never relay provider text: it may contain a key, mobile or other private data.
  const reason=String(result?.message || result?.msg || '').toLowerCase();
  if (/order.*(already|duplicate)|duplicate.*order/.test(reason)) return 'Duplicate RynPay order. Check payment history before retrying.';
  if (/whitelist|ip address|ip restricted/.test(reason)) return 'RynPay blocked the server IP. Ask the admin to check IP restrictions.';
  if (http===401 || /token|api.?key|unauthori/.test(reason)) return 'RynPay authentication failed. Ask the admin to check the merchant API key.';
  if (http===429 || /rate limit|too many/.test(reason)) return 'RynPay request limit reached. Please wait before retrying.';
  if (/amount|minimum|maximum/.test(reason)) return 'RynPay rejected the deposit amount.';
  if (/mobile|phone/.test(reason)) return 'RynPay rejected the registered mobile number.';
  if (/redirect|callback|domain/.test(reason)) return 'RynPay rejected the site URL. Ask the admin to check the deposit callback.';
  return 'RynPay declined the order. Ask the admin to check the merchant dashboard.';
}

function lookupFailure(path,reason){
  console.warn('[rynpp.lookup]',{path,reason});
  const error=new Error('RynPay '+path+' unavailable ('+reason+'). Check payment history before retrying.');
  throw Object.assign(error,{clubStatus:502,lookupFailure:true,reason});
}

async function send(path, fields, token, timeout=12000) {
  try {
    const payload={...fields,user_token:token};
    if (!['create-order','check_order','payment_status'].includes(path)) reject(400,'Unsupported deposit operation.');
    const detailed=path==='payment_status';
    const response = await fetch('https://www.rynpp.com/api/'+path, {
      method:'POST', redirect:'error', signal:AbortSignal.timeout(timeout),
      headers:detailed?{'Content-Type':'application/json'}:{},
      body:detailed?JSON.stringify({order_id:fields.order_id,api_key:token}):new URLSearchParams(payload)
    });
    const result=await response.json().catch(()=>null);
    if(path!=='create-order' && (!response.ok || !result || typeof result!=='object' || Array.isArray(result)))
      lookupFailure(path,response.ok?'invalid JSON':'HTTP '+response.status);
    if (path==='create-order' && (result?.status===false || [400,401,403,422,429].includes(response.status))) {
      if (result?.status===false && !/duplicate|already/i.test(String(result.message || result.msg || ''))) {
        await pool.query("UPDATE deposits SET status='failed' WHERE order_id=? AND status='pending' AND ledger_txn_id IS NULL",[fields.order_id]);
      }
      reject(502,rejection(result,response.status));
    }
    if (response.ok && result) return result;
  } catch (error) {
    if(error.clubStatus) throw error;
    if(path!=='create-order')lookupFailure(path,error.name==='TimeoutError'?'timeout':'network error');
  }
  reject(502,'RynPay response unavailable. Check the order before retrying.');
}

// Only use the payment intent supplied by the authenticated order response.
// Never substitute a locally configured manual address or edit a signed intent.
function upiIntent(data,cents) {
  const raw=data.links?.upi;
  if(typeof raw!=='string' || raw.length>1500 || !/^upi:\/\/pay\?/i.test(raw) ||
     /[\x00-\x1f\\#]/.test(raw)) return null;
  let url;
  try { url=new URL(raw); } catch { return null; }
  const fields=new Map();
  for(const [name,value] of url.searchParams) {
    const key=name.toLowerCase();
    if(!/^[a-z0-9]+$/.test(key) || fields.has(key) || /[\x00-\x1f]/.test(value)) return null;
    fields.set(key,value);
  }
  const pa=fields.get('pa');
  if(!/^[\w.-]{2,128}@[a-z0-9.-]{2,64}$/i.test(pa || '') ||
     (data.upi && String(data.upi).toLowerCase()!==pa.toLowerCase()) ||
     money(fields.get('am'))!==cents || fields.get('cu')!=='INR') return null;
  return raw;
}

function checkoutUrl(result,data) {
  function blocked(reason,message) {
    const ref=crypto.randomBytes(5).toString('hex');
    // Only fixed categories and a locally generated reference enter the logs.
    console.warn('[rynpp.checkout]',{ref,reason});
    reject(502,message+' Ref '+ref);
  }
  const link=[data.payment_url,data.paymentUrl,data.checkout_url,data.checkoutUrl,
    result.payment_url,result.paymentUrl,result.checkout_url,result.checkoutUrl]
    .find(value=>typeof value==='string' && value.trim())?.trim();
  if (!link) blocked('missing_link','RynPay created the order but did not return a checkout URL. Check your order before retrying.');
  let url;
  try {
    // Resolve only root-relative paths against the provider, never against the member site.
    url=new URL(link,'https://www.rynpp.com/');
  } catch {
    blocked('malformed_link','RynPay returned a malformed checkout URL. Check your order before retrying.');
  }
  const unsupported='RynPay returned an unsupported checkout URL. Contact support.';
  if (url.protocol==='http:' && !url.port && ['rynpp.com','www.rynpp.com'].includes(url.hostname))
    url.protocol='https:';
  if (url.protocol!=='https:') blocked('non_https',unsupported);
  if (url.username || url.password || /[\\\x00-\x1f]/.test(link)) blocked('unsafe_format',unsupported);
  if (!['https://www.rynpp.com','https://rynpp.com'].includes(url.origin))
    blocked(url.hostname.endsWith('.rynpp.com')?'unapproved_subdomain':'unapproved_origin',unsupported);
  const route=url.pathname==='/' && url.hash.startsWith('#/') ? url.hash.slice(1) : url.pathname+url.search;
  if (!/^\/(?:pay|payment|checkout)(?:\.php)?(?:\/[^/?#]|\/?\?[^?#])/i.test(route))
    blocked(url.hash?'unsupported_fragment':'unsupported_path','RynPay returned an unsupported checkout path. Contact support.');
  return url.href;
}

async function create(user, amount) {
  const cents=money(amount);
  if (!cents || cents<minimumDeposit*100 || cents>5000000) reject(400,'Invalid deposit amount.');
  const account=await gateway(pool);
  if (!account) reject(503,'RynPay unavailable.');
  const providerId=account.id;
  const [[member]]=await pool.query('SELECT mobile FROM users WHERE id=?',[user]);
  if (!/^[6-9]\d{9}$/.test(member?.mobile)) reject(400,'A valid mobile number is required.');
  const order=id('MWD');
  const value=(cents/100).toFixed(2);
  await pool.query("INSERT INTO deposits (order_id,user_id,provider_id,amount,status) VALUES (?,?,?,?,'pending')",
    [order,user,providerId,value]);
  const result=await send('create-order',{order_id:order,customer_mobile:member.mobile,amount:value,redirect_url:callbackURL()},account.token);
  const data=result?.data ?? result?.result;
  if (![true,'true',1,'1'].includes(result?.status)) reject(502,rejection(result));
  if ((data?.orderId ?? data?.order_id)!==order) reject(502,'RynPay returned a missing or mismatched order ID. Check payment history.');
  for(const value of [data.amount,data.payAmount]){
    if(value!=null && value!=='' && money(value)!==cents) reject(502,'RynPay checkout amount mismatch. Do not pay this order.');
  }
  try {
    return {order,url:checkoutUrl(result,data)};
  } catch (error) {
    if (error.clubStatus!==502) throw error;
    const upi=upiIntent(data,cents);
    if (!upi) throw error;
    return {order,upi,amount:value};
  }
}

function proof(result, row) {
  const data=result?.result;
  if (result?.status!=='COMPLETED' || data?.txnStatus!=='COMPLETED' || data.status!=='SUCCESS') return null;
  return matchPayment(data.orderId,data,row);
}

function matchPayment(orderId,data,row) {
  if (orderId!==row.order_id || !money(row.amount) || money(data.amount)!==money(row.amount) ||
      typeof data.utr!=='string' || !/^[a-zA-Z0-9]{6,35}$/.test(data.utr)) reject(409,'Payment verification mismatch.');
  return data.utr;
}

async function adminProof(row,token){
  const fields={order_id:row.order_id};
  let detail;
  try {
    detail=await send('payment_status',fields,token,5000);
    if(typeof detail.success!=='boolean' && !detail.data?.status)
      lookupFailure('payment_status','unexpected response');
  } catch(error) {
    if(!error.lookupFailure)throw error;
    // Retry only the read operation. Never retry order creation or bypass a mismatch.
    let alternate;
    try {
      alternate=await send('check_order',fields,token,6000);
    } catch(second) {
      if(!second.lookupFailure)throw second;
      reject(502,'RynPay payment_status: '+error.reason+'; check_order: '+second.reason+'. No credit issued.');
    }
    const utr=proof(alternate,row);
    if(!utr)reject(409,'RynPay has not confirmed this payment. No credit issued.');
    return utr;
  }
  if(detail.success!==true || detail.data?.status!=='SUCCESS')
    reject(409,'RynPay has not confirmed this payment. No credit issued.');
  return matchPayment(detail.data.order_id,detail.data,row);
}

async function verify(order,user,adminId=null) {
  if (typeof order!=='string' || !/^MWD[a-f0-9]{32}$/.test(order)) reject(400,'Invalid order.');
  const account=await gateway(pool,true);
  if (!account) reject(503,'RynPay unavailable.');
  const pid=account.id;
  const [[row]]=await pool.query('SELECT * FROM deposits WHERE order_id=? AND provider_id=?',[order,pid]);
  if (!row || (user!=null && String(row.user_id)!==String(user))) reject(404,'Order not found.');
  if (row.status==='success' && !row.ledger_txn_id) reject(409,'Missing wallet credit. Reconciliation required.');
  if (row.status!=='pending') return row.status;
  let utr;
  if(adminId){
    utr=await adminProof(row,account.token);
  }else{
    utr=proof(await send('check_order',{order_id:order},account.token),row);
  }
  if (!utr) return 'pending';
  return transaction(async db=>{
    const [[manual]]=await db.query('SELECT status FROM manual_payment_requests WHERE utr=? FOR UPDATE',[utr]);
    const [[current]]=await db.query('SELECT * FROM deposits WHERE id=? FOR UPDATE',[row.id]);
    if (current.status==='success' && current.ledger_txn_id) return 'success';
    if (current.status!=='pending' || manual?.status==='approved' || current.ledger_txn_id ||
        current.user_id!==row.user_id || current.amount!==row.amount || current.provider_id!==pid ||
        current.order_id!==order) reject(409,'Deposit needs review.');
    const entry=await postToLedger(db,{userId:row.user_id,direction:'credit',type:'deposit',
      amount:row.amount,idempotencyKey:'rynpp:deposit:'+order,note:'RynPay '+order,adminId});
    await db.query("UPDATE deposits SET status='success',gateway_txn_id=?,ledger_txn_id=?,reviewed_by=? WHERE id=?",[utr,entry.txnId,adminId,row.id]);
    if(adminId) await db.query(
      "INSERT INTO audit_logs(actor_type,actor_id,action,entity_type,entity_id,new_value) VALUES('admin',?,'rynpp.verify','deposit',?,?)",
      [adminId,row.id,JSON.stringify({order,amount:row.amount,txn_id:entry.txnId})]);
    return 'success';
  });
}

// Rotate through recent unpaid orders without holding DB connections during HTTP calls.
async function reconcile(cursor=0) {
  const account=await gateway(pool,true);
  if (!account) return 0;
  const [rows]=await pool.query(
    `SELECT id,order_id FROM deposits
     WHERE provider_id=? AND status='pending' AND id>?
       AND created_at BETWEEN NOW()-INTERVAL 1 HOUR AND NOW()-INTERVAL 15 SECOND
     ORDER BY id LIMIT 8`,[account.id,cursor]);
  for(let i=0;i<rows.length;i+=2){
    const results=await Promise.allSettled(rows.slice(i,i+2).map(row=>verify(row.order_id)));
    if(results.some(r=>r.status==='rejected'))console.warn('[rynpp] pending verification deferred');
  }
  return rows.length===8 ? rows.at(-1).id : 0;
}

function startReconciliation(){
  if(process.env.NODE_ENV!=='production'||process.env.APPROVED_LIVE_PAYMENT_PROVIDER?.trim()!=='rynpp')return;
  let cursor=0;
  async function tick(){
    try {cursor=await reconcile(cursor);}
    catch {console.warn('[rynpp] pending order scan unavailable');}
    finally {setTimeout(tick,30000).unref();}
  }
  setTimeout(tick,15000).unref();
}

module.exports={provider,create,verify,proof,reconcile,startReconciliation};
