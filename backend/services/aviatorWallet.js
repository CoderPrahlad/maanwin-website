const pool=require('../config/db');
const {transaction,reject}=require('./club');
const {postToLedger}=require('./ledger');

let ready;
function ensure(){
  if(!ready)ready=pool.query(`CREATE TABLE IF NOT EXISTS aviator_wagers (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    bet_key CHAR(32) NOT NULL UNIQUE, round_key CHAR(32) NOT NULL,
    user_id INT UNSIGNED NOT NULL, stake DECIMAL(12,2) NOT NULL,
    target DECIMAL(5,2), multiplier DECIMAL(5,2), payout DECIMAL(12,2),
    status ENUM('active','cashed','cancelled','lost') NOT NULL DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, settled_at DATETIME,
    INDEX (round_key,status), INDEX (user_id,id), INDEX (status,round_key)
  ) ENGINE=InnoDB`).catch(e=>{ready=null;throw e;});
  return ready;
}

const money=n=>Math.round(n*100)/100;
const at=(start,x)=>Number(start)+Math.ceil(9000*Math.log(Number(x)));
function decision(round,bet,action,now){
  const start=Number(round.starts_ms),end=Number(round.result);
  if(!start||!end)reject(409,'Round not ready.');
  if(now<start){
    if(action==='cancel')return {status:'cancelled',payout:Number(bet.stake)};
    if(action==='cashout')reject(409,'Flight has not started.');
    return;
  }
  if(action==='cancel')reject(409,'Cancellation closed at takeoff.');
  const target=Number(bet.target);
  let x;
  if(target>=1.01&&target<end&&now>=at(start,target))x=target;
  else if(now>=at(start,end))return {status:'lost'};
  else if(action==='cashout'){
    x=Math.floor(Math.exp((now-start)/9000)*100)/100;
    if(x<1.01||x>=end)reject(409,'Cash out unavailable at this multiplier.');
  }else return;
  return {status:'cashed',multiplier:x,payout:money(Number(bet.stake)*x)};
}
async function balance(db,uid){
  const [[wallet]]=await db.query('SELECT balance FROM wallets WHERE user_id=?',[uid]);
  if(!wallet)reject(404,'Wallet unavailable.');
  return Number(wallet.balance);
}
async function place(uid,{betId,key,amount,target=null}){
  if(!Number.isSafeInteger(amount)||amount<1||amount>10000||
    (target!==null&&(!Number.isFinite(target)||target<1.01||target>100||target!==money(target))))
    reject(400,'Invalid stake or auto cash out.');
  return transaction(async db=>{
    const [[round]]=await db.query('SELECT starts_ms FROM aviator_rounds WHERE round_key=? AND user_id=? FOR UPDATE',[key,uid]);
    if(!round?.starts_ms)reject(409,'Round unavailable.');
    const [bets]=await db.query('SELECT bet_key,status,stake,target FROM aviator_wagers WHERE round_key=? FOR UPDATE',[key]);
    const old=bets.find(b=>b.bet_key===betId);
    if(old){
      if(old.status!=='active'||Number(old.stake)!==amount||Number(old.target)!==Number(target))reject(409,'Bet already processed.');
      return {betId,stake:amount,balance:await balance(db,uid),duplicate:true};
    }
    if(bets.filter(b=>b.status==='active').length>=2)reject(409,'Two bets per round.');
    await db.query('INSERT INTO aviator_wagers(bet_key,round_key,user_id,stake,target) VALUES(?,?,?,?,?)',[betId,key,uid,amount,target]);
    let entry;
    try{
      entry=await postToLedger(db,{userId:uid,type:'bet',direction:'debit',amount,
        idempotencyKey:'flight:stake:'+betId,note:'Flight stake'});
    }catch(e){
      if(e.message==='Insufficient balance')reject(409,'Insufficient wallet balance.');
      throw e;
    }
    if(Date.now()>=Number(round.starts_ms))reject(409,'Bet closed. No stake charged.');
    return {betId,stake:amount,balance:Number(entry.balanceAfter)};
  });
}
async function resolveBet(uid,betId,action){
  return transaction(async db=>{
    const [[b]]=await db.query(`SELECT b.*,r.starts_ms,r.result FROM aviator_wagers b
      JOIN aviator_rounds r ON b.round_key=r.round_key AND b.user_id=r.user_id
      WHERE b.bet_key=? AND b.user_id=? FOR UPDATE`,[betId,uid]);
    if(!b)reject(404,'Bet unavailable.');
    if(b.status==='active'){
      const result=decision(b,b,action,Date.now());
      if(!result)return;
      Object.assign(b,result);
      if(b.payout)await postToLedger(db,{userId:uid,type:b.status==='cashed'?'win':'refund',
        direction:'credit',amount:b.payout,idempotencyKey:'flight:credit:'+betId,note:'Flight '+b.status});
      await db.query('UPDATE aviator_wagers SET status=?,multiplier=?,payout=?,settled_at=UTC_TIMESTAMP() WHERE id=?',
        [b.status,b.multiplier??null,b.payout??0,b.id]);
    }
    return {betId,status:b.status,multiplier:Number(b.multiplier),payout:Number(b.payout),balance:await balance(db,uid)};
  });
}
async function settle(uid,key){
  const [rows]=await pool.query("SELECT bet_key FROM aviator_wagers WHERE user_id=? AND status='active'"+(key?' AND round_key=?':''),key?[uid,key]:[uid]);
  for(const b of rows)await resolveBet(uid,b.bet_key,'tick');
}
// Recover abandoned flights after disconnects or restarts. Each resolution
// takes the same row lock as a manual cash out.
async function recover(){
  const [rows]=await pool.query(`SELECT b.user_id,b.bet_key FROM aviator_wagers b
    JOIN aviator_rounds r ON r.round_key=b.round_key
    WHERE b.status='active' AND r.starts_ms+CEIL(9000*LOG(
      IF(b.target IS NOT NULL AND b.target<r.result,b.target,r.result)))<=?
    ORDER BY b.id LIMIT 100`,[Date.now()]);
  for(const b of rows)await resolveBet(b.user_id,b.bet_key,'tick');
}
module.exports={ensure,place,resolveBet,decision,at,settle,balance,recover};
