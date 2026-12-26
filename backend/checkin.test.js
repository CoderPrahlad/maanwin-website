const test=require('node:test');
const assert=require('node:assert/strict');
const pool=require('./config/db');
const {calendar}=require('./services/club');
const checkin=require('./services/checkin');

test('check-in uses daily deposits, one claim per day and a fixed bonus',async t=>{
  let amount=199.99;
  const claims=[];
  const db={
    async query(sql,args){
      if(sql.includes('FROM wallets'))return [[{id:1,bonus_balance:0}]];
      if(sql.includes('SUM(amount)')){
        assert.match(sql,/type='deposit'/);
        assert.equal(args[2]-args[1],86400000);
        return [[{deposited:amount}]];
      }
      if(sql.includes('AS claimKey'))return [claims];
      if(sql.includes('SELECT txn_id'))return [[]];
      if(sql.includes('UPDATE wallets'))return [{}];
      if(sql.includes('INSERT INTO wallet_ledger')){
        assert.deepEqual(args.slice(4,8),['bonus','credit','bonus',5]);
        claims.push({claimKey:args[1]});
        return [{}];
      }
      throw Error(sql);
    },
    async beginTransaction(){},async commit(){},async rollback(){},release(){}
  };
  t.mock.method(pool,'getConnection',async()=>db);
  const {day}=calendar();
  await assert.rejects(checkin.claim(7,day),{clubStatus:409});
  amount=200;
  await assert.rejects(checkin.claim(7,'yesterday'),{clubStatus:409});
  assert.deepEqual(await checkin.claim(7,day),{amount:5});
  amount=300;
  await assert.rejects(checkin.claim(7,day),{clubStatus:409});
  claims[0].claimKey='checkin:7:2020-01-01';
  assert.equal((await checkin.read(7,db)).eligible,true);
  claims.push({},{},{});
  amount=5000;
  assert.equal((await checkin.read(7,db)).eligible,false);
});
