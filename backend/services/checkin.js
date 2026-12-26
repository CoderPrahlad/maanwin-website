const pool = require('../config/db');
const {calendar,transaction,reject} = require('./club');
const {postToLedger} = require('./ledger');

const days = [[200,5],[300,9],[500,19],[1000,39]].map(([minimum,reward])=>({minimum,reward}));

async function confirmedDeposits(uid,db,day) {
  const start=new Date(day+'T00:00:00+05:30');
  const end=new Date(start.getTime()+86400000);
  const [[row]]=await db.query(
    `SELECT COALESCE(SUM(amount),0) deposited FROM wallet_ledger
     WHERE user_id=? AND bucket='main' AND direction='credit' AND type='deposit'
     AND idempotency_key LIKE 'deposit:%' AND created_at>=? AND created_at<?`,[uid,start,end]);
  return Number(row.deposited);
}

async function read(uid,db=pool) {
  const {day}=calendar();
  const deposited=await confirmedDeposits(uid,db,day);
  const [claims]=await db.query(
    `SELECT idempotency_key AS claimKey FROM wallet_ledger
     WHERE user_id=? AND type='bonus' AND idempotency_key LIKE 'checkin:%'`,[uid]);
  const claimed=claims.some(c=>c.claimKey==='checkin:'+uid+':'+day);
  const next=days[claims.length];
  return {day,days,deposited,count:claims.length,claimed,
    eligible:!!next&&!claimed&&deposited>=next.minimum};
}

function claim(uid,expectedDay) {
  return transaction(async db=>{
    const [[wallet]]=await db.query('SELECT id FROM wallets WHERE user_id=? FOR UPDATE',[uid]);
    if(!wallet)reject(404,'Wallet unavailable');
    const state=await read(uid,db);
    if(!state.eligible||state.day!==expectedDay)reject(409,'Check-in unavailable. Refresh your progress.');
    const amount=state.days[state.count].reward;
    const entry=await postToLedger(db,{userId:uid,bucket:'bonus',direction:'credit',type:'bonus',
      amount,note:'Daily check-in day '+(state.count+1),idempotencyKey:'checkin:'+uid+':'+state.day});
    if(entry.duplicate)reject(409,'Already claimed today.');
    return {amount};
  });
}
module.exports={days,read,claim,confirmedDeposits};
