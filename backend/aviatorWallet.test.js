const test=require('node:test');
const assert=require('node:assert/strict');
if(process.env.TEST_FLIGHT_DB==='yes')require('dotenv').config();
const wallet=require('./services/aviatorWallet');
test('server clock closes wagers at takeoff and cashout at crash',()=>{
  const round={starts_ms:10000,result:2},bet={stake:50};
  assert.equal(wallet.decision(round,bet,'cancel',9999).payout,50);
  assert.throws(()=>wallet.decision(round,bet,'cancel',10000));
  assert.throws(()=>wallet.decision(round,bet,'cashout',9999));
  const end=wallet.at(10000,2);
  assert.equal(wallet.decision(round,bet,'cashout',end-1).multiplier,1.99);
  assert.equal(wallet.decision(round,bet,'cashout',end).status,'lost');
  assert.equal(wallet.decision(round,{...bet,target:2},'tick',end).status,'lost');
  assert.equal(wallet.decision(round,{...bet,target:1.5},'tick',end+500).payout,75);
});
test('temporary wallet: stake, refund, duplicate, owner, crash and automatic settlement',
  {skip:process.env.TEST_FLIGHT_DB!=='yes'},async t=>{
  const pool=require('./config/db'),fair=require('./services/aviatorFair');
  const db=await pool.getConnection();
  t.after(async()=>{db.destroy();await pool.end();});
  // All reads and writes use test-only temporary names on this connection.
  const query=(sql,params)=>db.query(sql.replace('CREATE TABLE IF NOT EXISTS','CREATE TEMPORARY TABLE IF NOT EXISTS')
    .replace(/\b(wallets|wallet_ledger|aviator_rounds|aviator_wagers)\b/g,'flight_test_$1'),params);
  pool.query=query;
  pool.getConnection=async()=>({query,beginTransaction:()=>db.beginTransaction(),commit:()=>db.commit(),rollback:()=>db.rollback(),release(){}});
  await db.query('CREATE TEMPORARY TABLE flight_test_wallets LIKE wallets');
  await db.query('CREATE TEMPORARY TABLE flight_test_wallet_ledger LIKE wallet_ledger');
  await wallet.ensure();
  await fair.ensure();
  await query('INSERT INTO wallets(user_id,balance,bonus_balance) VALUES(1,100,0)');
  const key='e'.repeat(32),betId='a'.repeat(32),second='b'.repeat(32),third='c'.repeat(32);
  const bet={betId,key,amount:10};
  await query('INSERT INTO aviator_rounds(round_key,user_id,server_seed,commitment,starts_ms,result) VALUES(?,1,?,?,?,5)',[key,'test','test',Date.now()+30000]);
  assert.equal((await wallet.place(1,bet)).balance,90);
  assert.equal((await wallet.place(1,bet)).balance,90);
  await assert.rejects(wallet.resolveBet(2,betId,'cancel'));
  assert.equal((await wallet.resolveBet(1,betId,'cancel')).balance,100);
  assert.equal((await wallet.resolveBet(1,betId,'cancel')).balance,100);
  await wallet.place(1,{...bet,betId:second,target:1.5});
  await wallet.place(1,{...bet,betId:third});
  await assert.rejects(wallet.place(1,{...bet,betId:'d'.repeat(32)}));
  await query('UPDATE aviator_rounds SET starts_ms=?',[Date.now()-3000]);
  await assert.rejects(wallet.resolveBet(1,third,'cancel'));
  const win=await wallet.resolveBet(1,third,'cashout');
  assert.ok(win.multiplier>=1.39&&win.multiplier<5);
  assert.equal((await wallet.resolveBet(1,third,'cashout')).balance,win.balance);
  await query('UPDATE aviator_rounds SET starts_ms=?',[Date.now()-60000]);
  await assert.rejects(wallet.place(1,{...bet,betId:'d'.repeat(32)}));
  await wallet.recover();
  await wallet.recover();
  assert.equal(Number((await wallet.balance(pool,1)).toFixed(2)),Number((win.balance+15).toFixed(2)));
  const express=require('express');
  const app=express();
  app.use(express.json());
  app.use((req,res,next)=>{req.user={sub:1};next();});
  process.env.REAL_MONEY_ENABLED='true';
  fair.mount(app);
  const server=app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>server.close());
  const call=async(path,data)=>{
    const response=await fetch('http://127.0.0.1:'+server.address().port+'/fair/'+path,
      data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});
    assert.equal(response.status,200);
    return response.json();
  };
  const commit=await call('commit',{});
  const clock=await call('start',{key:commit.key,client:'test'});
  assert.deepEqual(Object.keys(clock).sort(),['now','starts']);
  assert.ok(clock.starts>clock.now);
  assert.deepEqual((await call('proofs')).rows,[]);
  await query('UPDATE aviator_rounds SET starts_ms=? WHERE round_key=?',[Date.now()-60000,commit.key]);
  const outcome=await call('outcome/'+commit.key);
  assert.ok(outcome.result>=1&&outcome.result<=100);
});
