const test=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const express=require('express');
const jwt=require('jsonwebtoken');

test('agent funding, invite registration, activation, INR receipts and rollback',async t=>{
  process.env.JWT_ACCESS_SECRET=randomUUID();
  process.env.JWT_REFRESH_SECRET=randomUUID();
  process.env.REAL_MONEY_ENABLED='true';
  const pool=require('./config/db');
  const store=new DatabaseSync(':memory:');
  store.exec(`
    CREATE TABLE admin_roles(id INTEGER PRIMARY KEY,name TEXT);
    CREATE TABLE admins(id INTEGER PRIMARY KEY,role_id INTEGER,session_version INTEGER,status TEXT);
    INSERT INTO admin_roles VALUES(1,'super_admin'),(2,'agent');
    INSERT INTO admins VALUES(1,1,0,'active'),(2,2,0,'active'),(3,2,0,'active');
    CREATE TABLE users(id INTEGER PRIMARY KEY,public_id TEXT UNIQUE,mobile TEXT UNIQUE,password_hash TEXT,
      referral_code TEXT,referred_by INTEGER,nickname TEXT,status TEXT);
    CREATE TABLE club_invite_codes(user_id INTEGER,code TEXT);
    CREATE TABLE wallets(id INTEGER PRIMARY KEY,user_id INTEGER UNIQUE,balance REAL,bonus_balance REAL,version INTEGER DEFAULT 0);
    CREATE TABLE wallet_ledger(txn_id TEXT,idempotency_key TEXT UNIQUE,wallet_id INTEGER,user_id INTEGER,
      bucket TEXT,direction TEXT,type TEXT,amount REAL,balance_after REAL,note TEXT,admin_id INTEGER);
    CREATE TABLE audit_logs(actor_type TEXT,actor_id INTEGER,action TEXT,entity_id INTEGER,new_value TEXT);
    CREATE TABLE user_sessions(id INTEGER PRIMARY KEY,user_id INTEGER,token_hash TEXT,ip_address TEXT,user_agent TEXT,expires_at TEXT);
  `);
  // Adapt MySQL syntax for a local in-memory integration test. No live database.
  const db={
    beginTransaction(){store.exec('BEGIN')},commit(){store.exec('COMMIT')},rollback(){store.exec('ROLLBACK')},release(){},
    async query(sql,args=[]){
      if(sql.includes('FROM admin_sessions s')){
        const id=args[1];
        return [[{id,role:id===1?'super_admin':'agent',session_version:0,permission:null}]];
      }
      sql=sql.replaceAll(' FOR UPDATE','').replaceAll(' ENGINE=InnoDB','')
        .replace(/, INDEX\([^)]+\)/g,'').replace('BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY','INTEGER PRIMARY KEY')
        .replace('DATE_ADD(NOW(), INTERVAL 30 DAY)','CURRENT_TIMESTAMP');
      const stmt=store.prepare(sql);
      if(/^\s*SELECT/.test(sql))return [stmt.all(...args)];
      const result=stmt.run(...args);
      return [{insertId:result.lastInsertRowid,affectedRows:result.changes}];
    }
  };
  pool.query=db.query;
  pool.getConnection=async()=>db;
  const app=express();
  app.use(express.json());
  app.use('/admin',require('./src/routes/admin'));
  app.use('/auth',require('./src/routes/auth'));
  const server=app.listen(0,'127.0.0.1');
  await require('node:events').once(server,'listening');
  t.after(async()=>{server.close();store.close();await pool.end()});
  async function call(id,path,body,status=200){
    const token=jwt.sign({sub:id,sid:randomUUID()},process.env.JWT_ACCESS_SECRET+':admin');
    const res=await fetch('http://127.0.0.1:'+server.address().port+(id?'/admin':'/auth')+path,{
      method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)
    });
    const text=await res.text();
    assert.equal(res.status,status,text);
    return JSON.parse(text);
  }
  const grant={amount:1000,key:randomUUID()};
  await call(1,'/agents/2/allocate',grant);
  assert.equal((await call(1,'/agents/2/allocate',grant)).duplicate,true);
  const {invite_code,balance}=await call(2,'/agent/wallet');
  assert.equal(balance,1000);
  const register=(phone,referral_code,status=201)=>call(0,'/register',{phone,referral_code,password:'Testing222',
    puzzle:{id:require('./services/puzzle').issue('register',100),x:100}},status);
  await register('9876543210',invite_code);
  const phone='9765432100';
  const {code,player}=await call(2,'/agent/players',{phone},201);
  const renewed=await call(2,'/agent/players',{phone},201);
  await register(phone,code,400);
  const send={recipient:player,amount:250.25,key:randomUUID()};
  await call(2,'/agent/transfer',send,403);
  await register(phone,renewed.code);
  await register(phone,code,400);
  assert.equal((await call(2,'/agent/wallet')).players.length,2);
  await call(1,'/agents/3/allocate',{...grant,key:randomUUID()});
  await call(3,'/agent/transfer',send,403);
  await call(2,'/agent/transfer',{...send,amount:1001},409);
  assert.equal((await call(2,'/agent/transfer',send)).balance,749.75);
  assert.equal((await call(2,'/agent/transfer',send)).duplicate,true);
  await call(2,'/agent/transfer',{...send,amount:200},409);
  const {transfer}=require('./services/agentWallet');
  store.exec("CREATE TRIGGER fail BEFORE INSERT ON agent_transfers BEGIN SELECT RAISE(ABORT,'write failed'); END");
  await assert.rejects(require('./services/club').transaction(conn=>transfer(conn,{id:2,role:'agent'},2,{...send,key:randomUUID()})),/write failed/);
  assert.equal((await call(2,'/agent/wallet')).balance,749.75);
  assert.equal(store.prepare('SELECT sum(balance) AS total FROM wallets').get().total,250.25);
  assert.equal(store.prepare("SELECT count(*) AS n FROM wallet_ledger WHERE bucket='main'").get().n,1);
  process.env.REAL_MONEY_ENABLED='false';
  await call(1,'/agents/2/allocate',{...grant,key:randomUUID()},403);
  await call(2,'/agent/transfer',send,403);
});
