const test=require('node:test');
const assert=require('node:assert/strict');
const pool=require('./config/db');

test('gift redemption is opt-in, bonus only and once per user',async t=>{
  t.mock.method(pool,'getConnection',async()=>db);
  process.env.JWT_ACCESS_SECRET='test-access';
  process.env.JWT_REFRESH_SECRET='test-refresh';
  process.env.REAL_MONEY_ENABLED='true';
  const router=require('./src/routes/club');
  const redeem=router.stack.find(x=>x.route?.path==='/gifts'&&x.route.methods.post).route.stack.at(-1).handle;
  let inserts=0;
  const db={
    async beginTransaction(){},async commit(){},async rollback(){},release(){},
    async query(sql,args){
      if(sql.includes('FROM bonuses')){
        assert.match(sql,/giftCode/);
        assert.match(sql,/is_active=1/);
        return [args[0]==='ACTIVE'?[{id:42,amount:15}]:[]];
      }
      if(sql.includes('FROM wallets'))return [[{id:3,bonus_balance:0}]];
      if(sql.includes('SELECT txn_id'))return [inserts?[{user_id:7}]:[]];
      if(sql.includes('UPDATE wallets'))assert.match(sql,/SET bonus_balance/);
      else {
        assert.match(sql,/INSERT INTO wallet_ledger/);
        assert.equal(args[1],'gift:7:42');
        assert.deepEqual(args.slice(4,8),['bonus','credit','bonus',15]);
        inserts++;
      }
      return [{}];
    }
  };
  async function run(code,viewer=false){
    let status=200;
    await redeem({user:{sub:7,viewer},body:{code}},{status(n){status=n;return this},json(){}},e=>{throw e});
    return status;
  }
  assert.equal(await run('ACTIVE',true),403);
  assert.equal(await run('INVALID'),400);
  assert.equal(await run('ACTIVE'),200);
  assert.equal(await run('ACTIVE'),409);
  assert.equal(inserts,1);
});
