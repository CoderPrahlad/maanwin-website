const {randomBytes}=require('node:crypto');
const pool=require('../config/db');
const {transaction,reject}=require('./club');
const {postToLedger}=require('./ledger');
const {isSuperAdmin}=require('./adminAccess');

let ready;
function ensure(){
  if(!ready)ready=(async()=>{
    await pool.query(`CREATE TABLE IF NOT EXISTS agent_wallets (
      agent_id INT UNSIGNED PRIMARY KEY, invite_code VARCHAR(20) NOT NULL UNIQUE,
      balance DECIMAL(14,2) NOT NULL DEFAULT 0, CHECK (balance>=0),
      FOREIGN KEY (agent_id) REFERENCES admins(id)
    ) ENGINE=InnoDB`);
    await pool.query(`CREATE TABLE IF NOT EXISTS agent_players (
      user_id BIGINT UNSIGNED PRIMARY KEY, agent_id INT UNSIGNED NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX(agent_id,user_id),
      FOREIGN KEY (agent_id) REFERENCES agent_wallets(agent_id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    ) ENGINE=InnoDB`);
    await pool.query(`CREATE TABLE IF NOT EXISTS agent_transfers (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, agent_id INT UNSIGNED NOT NULL,
      actor_id INT UNSIGNED NOT NULL, request_id CHAR(36) NOT NULL,
      recipient CHAR(10), amount DECIMAL(14,2) NOT NULL, balance_after DECIMAL(14,2) NOT NULL,
      wallet_txn CHAR(36), created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(actor_id,request_id), INDEX(agent_id,id),
      FOREIGN KEY (agent_id) REFERENCES agent_wallets(agent_id)
    ) ENGINE=InnoDB`);
  })().catch(err=>{ready=null;throw err;});
  return ready;
}

async function lockAgent(db,id,version){
  const [[agent]]=await db.query(`SELECT a.id,a.session_version FROM admins a
    JOIN admin_roles r ON a.role_id=r.id
    WHERE a.id=? AND a.status='active' AND r.name='agent' FOR UPDATE`,[id]);
  if(!agent || (version!=null && Number(agent.session_version)!==Number(version)))
    reject(403,'Agent unavailable. Sign in again.');
  const [[wallet]]=await db.query('SELECT balance,invite_code FROM agent_wallets WHERE agent_id=? FOR UPDATE',[id]);
  if(wallet)return wallet;
  const code='AG'+randomBytes(6).toString('hex').toUpperCase();
  await db.query('INSERT INTO agent_wallets(agent_id,invite_code) VALUES(?,?)',[id,code]);
  return {balance:0,invite_code:code};
}

async function linkPlayer(db,agentId,uid){
  await db.query('INSERT INTO agent_players(agent_id,user_id) VALUES(?,?)',[agentId,uid]);
}

async function transfer(db,actor,agentId,{amount,key,recipient},version){
  const grant=isSuperAdmin(actor);
  if(grant?recipient!=null:actor.role!=='agent'||actor.id!==agentId||!recipient)
    reject(403,'Transfer not allowed.');
  const cents=Math.round(amount*100);
  if(!Number.isSafeInteger(cents)||cents<=0||amount!==cents/100)reject(400,'Invalid amount.');
  const wallet=await lockAgent(db,agentId,version);
  const [[previous]]=await db.query('SELECT agent_id,recipient,amount FROM agent_transfers WHERE actor_id=? AND request_id=? FOR UPDATE',[actor.id,key]);
  if(previous){
    if(Number(previous.agent_id)!==Number(agentId)||previous.recipient!==(recipient??null)||Number(previous.amount)!==amount)
      reject(409,'Request already used for another transfer.');
    return {balance:Number(wallet.balance),duplicate:true};
  }
  const after=Math.round(Number(wallet.balance)*100)+(grant?cents:-cents);
  if(after<0)reject(409,'Insufficient agent balance.');
  if(after>99999999999999)reject(409,'Agent wallet limit reached.');
  let txn=null;
  if(!grant){
    const [[player]]=await db.query(`SELECT u.id FROM agent_players p JOIN users u ON u.id=p.user_id
      WHERE p.agent_id=? AND u.public_id=? AND u.status='active' AND u.password_hash NOT LIKE '!pending:%' FOR UPDATE`,[agentId,recipient]);
    if(!player)reject(403,'Choose an active player linked to your account.');
    const receipt=await postToLedger(db,{userId:player.id,bucket:'main',type:'adjustment',direction:'credit',
      amount,adminId:actor.id,note:'Agent wallet transfer',idempotencyKey:'agent:'+agentId+':'+key});
    if(receipt.duplicate)reject(409,'Transfer already recorded.');
    txn=receipt.txnId;
  }
  await db.query('UPDATE agent_wallets SET balance=? WHERE agent_id=?',[after/100,agentId]);
  await db.query(`INSERT INTO agent_transfers(agent_id,actor_id,request_id,recipient,amount,balance_after,wallet_txn)
    VALUES(?,?,?,?,?,?,?)`,[agentId,actor.id,key,recipient??null,amount,after/100,txn]);
  await db.query("INSERT INTO audit_logs(actor_type,actor_id,action,entity_id,new_value) VALUES('admin',?,?,?,?)",
    [actor.id,grant?'agent.allocate':'agent.transfer',agentId,JSON.stringify({amount,recipient,key,txn})]);
  return {balance:after/100,duplicate:false};
}

async function snapshot(agentId,version){
  return transaction(async db=>{
    const wallet=await lockAgent(db,agentId,version);
    const [players]=await db.query(`SELECT u.public_id,SUBSTR(u.mobile,-4) AS suffix,
      u.password_hash LIKE '!pending:%' AS pending FROM agent_players p JOIN users u ON u.id=p.user_id
      WHERE p.agent_id=? AND u.status='active' ORDER BY p.user_id DESC`,[agentId]);
    const [history]=await db.query(`SELECT id,recipient,amount,balance_after,created_at FROM agent_transfers
      WHERE agent_id=? ORDER BY id DESC LIMIT 25`,[agentId]);
    return {...wallet,players,history,enabled:process.env.REAL_MONEY_ENABLED==='true'};
  });
}
module.exports={ensure,lockAgent,linkPlayer,transfer,snapshot};
