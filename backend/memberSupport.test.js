const test=require('node:test');
const assert=require('node:assert/strict');
const express=require('express');
const pool=require('./config/db');

test('member support accepts live requests, scopes progress and checks reply permissions',async t=>{
  process.env.REAL_MONEY_ENABLED='true';
  process.env.JWT_ACCESS_SECRET='test-access';
  process.env.JWT_REFRESH_SECRET='test-refresh';
  const auth=require('./src/middleware/auth');
  t.mock.method(auth,'requireAuth',(req,res,next)=>{req.user={sub:7};next();});
  const app=express();
  app.use(express.json());
  app.use('/club',require('./src/routes/club'));
  let permissions=[];
  app.use('/content',(req,res,next)=>{req.permissions=permissions;req.admin={id:2};next();},
    require('./src/routes/content')(()=> (req,res,next)=>next()));
  let body,reply;
  t.mock.method(pool,'query',async(sql,args)=>{
    if(sql.includes('INSERT INTO audit_logs')){
      assert.equal(args[0],7);
      body=JSON.parse(args[1]).body;
      return [{insertId:42}];
    }
    assert.match(sql,/t.actor_id=\?/);
    assert.deepEqual(args,[7]);
    return [[{id:42,body,answered:!!reply,reply}]];
  });
  const db={
    async beginTransaction(){},async commit(){},async rollback(){},release(){},
    async query(sql,args){
      if(sql.includes('SELECT actor_id'))return [[{actor_id:7}]];
      if(sql.includes('INSERT INTO notifications'))assert.deepEqual(args,[7,'Received']);
      if(sql.includes('ticket.reply')){
        assert.deepEqual(args.slice(0,2),[2,42]);
        reply=JSON.parse(args[2]).body;
      }
      return [{}];
    }
  };
  t.mock.method(pool,'getConnection',async()=>db);
  const server=app.listen(0,'127.0.0.1');
  t.after(()=>server.close());
  await require('node:events').once(server,'listening');
  const call=(path,data)=>fetch('http://127.0.0.1:'+server.address().port+path,
    data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});
  assert.equal((await call('/club/support',{body:' '})).status,400);
  assert.equal((await call('/club/support',{body:'[Game Problems] Sample'})).status,201);
  const progress=async()=> (await (await call('/club/support')).json()).tickets[0];
  assert.equal((await progress()).answered,false);
  const send=()=>call('/content/support',{ticket:42,body:'Received'});
  assert.equal((await send()).status,403);
  permissions=['support.manage'];
  assert.equal((await send()).status,200);
  assert.equal((await progress()).reply,'Received');
});
