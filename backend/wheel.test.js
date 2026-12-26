const test=require('node:test');
const assert=require('node:assert/strict');
const pool=require('./config/db');
const wheel=require('./services/wheel');
const {calendar}=require('./services/club');

test('daily thresholds and payout distribution',()=>{
  assert.deepEqual([0,499.99,500,2999,3000,4999,5000,10000].map(wheel.earned),[0,0,1,1,2,2,4,4]);
  const counts=Array(8).fill(0);
  for(let i=0;i<1000000;i++)counts[wheel.draw(i)]++;
  assert.deepEqual(counts,wheel.disabled.weights);
});

test('a replacement spin stays available and a stale request cannot pay twice',async t=>{
  let deposited=0;
  const history=[];
  const credits=[];
  const db={
    async query(sql,args){
      if(sql.includes('FROM wallets'))return [[{id:1,balance:0}]];
      if(sql.includes('SUM(amount)'))return [[{deposited}]];
      if(sql.includes('FROM deposit_wheel_spins'))return [history];
      if(sql.includes('INSERT INTO deposit_wheel_spins'))history.push({amount:args[3]});
      else if(sql.includes('SELECT txn_id'))return [[]];
      else if(sql.includes('INSERT INTO wallet_ledger'))credits.push(args.slice(4,8));
      else assert.match(sql,/UPDATE wallets/);
      return [{}];
    },
    async beginTransaction(){},async commit(){},async rollback(){},release(){}
  };
  t.mock.method(pool,'getConnection',async()=>db);
  const {day}=calendar();
  await assert.rejects(wheel.spin(7,{day,used:0}),{clubStatus:409});
  deposited=500;
  history.push({amount:0});
  assert.equal((await wheel.read(7,db)).remaining,1);
  const request={day,used:1};
  const result=await wheel.spin(7,request);
  await assert.rejects(wheel.spin(7,request),{clubStatus:409});
  assert.deepEqual(credits,result.amount?[['main','credit','win',result.amount]]:[]);
  assert.equal((await wheel.read(7,db)).remaining,result.amount?0:1);
});
