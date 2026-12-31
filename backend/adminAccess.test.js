const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const {randomUUID} = require('node:crypto');

test('staff access, protected accounts and agent transfer isolation', async t => {
  process.env.JWT_ACCESS_SECRET=randomUUID();
  process.env.JWT_REFRESH_SECRET=randomUUID();
  const pool=require('./config/db');
  const roles=['super_admin','admin','agent','club_viewer'];
  const writes=[];
  let deleted=false;
  const seeded=[{id:3,name:'agent',label:'Agent'}];
  const grants=new Map();
  async function query(sql,args){
    if(sql.includes('FROM admin_sessions s')){
      const id=args[1];
      if(id===3 && deleted)return [[]];
      return [(grants.get(id)||[id===3?'support.manage':null]).map(permission=>({id,role:roles[id-1],session_version:0,permission}))];
    }
    if(sql.startsWith('SELECT a.id,a.name,a.email,a.role_id'))return [[]];
    if(sql.startsWith('SELECT id,name,label FROM admin_roles'))return [[...seeded]];
    if(sql.startsWith('INSERT IGNORE INTO admin_roles')){
      const [name,label]=args;
      assert.ok(!seeded.some(r=>r.name===name));
      const id=name==='admin'?2:roles.push(name);
      seeded.push({id,name,label});
      return [{insertId:id,affectedRows:1}];
    }
    if(sql.startsWith('INSERT INTO admin_permissions')){
      for(const [id,p] of args[0])grants.set(id,[...(grants.get(id)||[]),p]);
      return [{}];
    }
    if(sql.startsWith('SELECT role_id,permission'))return [[]];
    if(sql.includes('FROM admin_roles WHERE id=')){
      return [seeded.filter(r=>r.id===args[0])];
    }
    if(sql.includes('FROM admins a JOIN admin_roles r')){
      assert.match(sql,/NOT IN \('super_admin','club_viewer'\)/);
      assert.match(sql,/deleted_at IS NULL FOR UPDATE/);
      return [args[0]===3&&!deleted?[{id:3,role_id:3,email:'agent@example.com'}]:[]];
    }
    if(sql.startsWith('INSERT INTO admin_profiles'))deleted=true;
    if(sql.startsWith('INSERT INTO admins SET')){
      assert.ok(seeded.some(r=>r.id===args.role_id));
      assert.ok(args.password_hash && !args.password);
      return [{insertId:3}];
    }
    if(/^(INSERT|UPDATE|DELETE)/.test(sql)){
      writes.push([sql,args]);
      return [{affectedRows:1}];
    }
    throw Error('Unexpected query '+sql);
  }
  pool.query=query;
  pool.getConnection=async()=>({query,beginTransaction(){},commit(){},rollback(){},release(){}});
  const app=express();
  app.use(express.json(),require('./src/routes/admin'));
  const server=app.listen(0,'127.0.0.1');
  await require('node:events').once(server,'listening');
  t.after(async()=>{server.close();await pool.end();});
  async function call(id,path,method='GET',body){
    const token=jwt.sign({sub:id,sid:randomUUID()},process.env.JWT_ACCESS_SECRET+':admin');
    return fetch('http://127.0.0.1:'+server.address().port+path,{
      method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)
    });
  }
  for(const id of [1,2])assert.deepEqual((await (await call(id,'/me')).json()).permissions,['*']);
  const team='/operations/team';
  for(const user of [1,2]){
    const teamData=await (await call(user,team)).json();
    assert.equal(teamData.currentId,user);
    assert.deepEqual(teamData.roles.map(r=>r.label),['Admin','Finance Manager','Support Manager','Game Manager','sub admin','user manager','content manager','payment reviewer','analyst','Agent']);
  }
  for(const [index,p] of ['withdrawals.view','support.manage','games.manage','users.manage','users.manage','announcements.manage','records.review','reports.view'].entries()){
    const me=await (await call(index+5,'/me')).json();
    assert.ok(me.permissions.includes(p));
    assert.ok(!me.permissions.includes('*'));
    assert.equal((await call(index+5,team)).status,403);
  }
  assert.equal(writes.filter(([sql])=>sql.includes("'support.manage'")).length,0);
  assert.equal((await call(3,'/payment-settings')).status,403);
  assert.equal((await call(3,'/operations/roles','PUT',{role:3,grants:['users.manage']})).status,403);
  assert.deepEqual((await (await call(3,'/me')).json()).permissions,[]);
  for(const path of ['/profile','/support/tickets','/operations/overview','/content','/agents/3/wallet']){
    assert.equal((await call(3,path)).status,403,path);
  }
  for(const user of [2,3]){
    assert.equal((await call(user,'/agents/3/allocate','POST',{})).status,403);
  }
  for(const user of [1,2]){
    assert.equal((await call(user,'/agent/transfer','POST',{})).status,403);
    assert.equal((await call(user,'/agent/players','POST',{})).status,403);
  }
  process.env.REAL_MONEY_ENABLED='true';
  assert.equal((await call(3,'/agent/transfer','POST',{amount:-1})).status,400);
  assert.equal((await call(3,'/agent/players','POST',{phone:'bad'})).status,400);
  assert.equal((await call(1,'/agents/3/allocate','POST',{amount:1.234,key:randomUUID()})).status,400);
  const staff={name:'Wallet Agent',email:'agent@example.com',role_id:3,status:'active'};
  for(const {id:role_id,name} of seeded){
    const account={...staff,role_id,email:name+'@example.com',password:'TestOnly123'};
    assert.equal((await call(1,team,'PUT',account)).status,200,name);
  }
  const before=writes.length;
  for(const role_id of [2,3,5]){
    assert.equal((await call(2,team,'PUT',{...staff,role_id,password:'TestOnly123'})).status,403);
  }
  for(const [method,path,body] of [
    ['POST','/operations/viewers',{login:'sample',name:'Sample',password:'TestOnly123'}],
    ['DELETE','/operations/viewers/4'],
    ['PATCH','/operations/viewers/4',{status:'active',password:'TestOnly123'}],
    ['DELETE','/operations/members/8/account',{reason:'test'}],
    ['POST','/operations/members/8/password',{newPassword:'TestOnly123',confirmPassword:'TestOnly123'}],
    ['PUT',team,{...staff,id:3,password:'TestOnly123'}],
    ['PUT',team,{...staff,id:3,email:'other@example.com'}],
    ['PUT',team,{...staff,id:3,role_id:2}]
  ])assert.equal((await call(2,path,method,body)).status,403,method+' '+path);
  assert.equal(writes.length,before);
  assert.equal((await call(2,team,'PUT',{...staff,id:3})).status,200);
  for(const id of [1,2,4]){
    assert.equal((await call(2,team+'/'+id,'DELETE')).status,403);
    assert.equal((await call(2,team,'PUT',{...staff,id})).status,403);
  }
  assert.equal((await call(2,team,'PUT',{...staff,id:3,role_id:1})).status,403);
  assert.equal((await call(3,team)).status,403);
  assert.equal((await call(3,team+'/2','DELETE')).status,403);
  assert.equal((await call(3,'/users')).status,403);
  assert.equal((await call(3,'/support/settings','PUT',{})).status,403);
  assert.equal((await call(3,'/support/chats/invalid/messages','POST',{})).status,403);
  assert.equal((await call(2,team+'/3','DELETE')).status,200);
  assert.ok(writes.some(([sql,args])=>sql.startsWith('DELETE FROM admin_sessions')&&args[0]===3));
  assert.ok(writes.some(([,args])=>args[1]==='admin.delete'));
  assert.equal((await call(3,'/me')).status,401);
  assert.equal((await call(2,team,'PUT',{...staff,id:3})).status,403);
});
