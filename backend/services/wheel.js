const {randomInt}=require('node:crypto');
const pool=require('../config/db');
const {calendar,transaction,reject}=require('./club');
const {confirmedDeposits}=require('./checkin');
const {postToLedger}=require('./ledger');

// Zero represents a replacement spin, never a wallet entry.
const {prizes,steps}=require('../../shared/wheel.json');
const weights=[10,100,1000,840000,50000,100000,8889,1];
function draw(ticket=randomInt(1000000)){
  return weights.findIndex(weight=>(ticket-=weight)<0);
}
const disabled={disabled:true,prizes,weights,steps,remaining:0,history:[],deposited:0};
function earned(total){
  return steps.reduce((sum,[minimum,count])=>sum+(total>=minimum?count:0),0);
}

async function read(uid,db=pool){
  const {day}=calendar();
  const deposited=await confirmedDeposits(uid,db,day);
  const [history]=await db.query(
    `SELECT amount,created_at AS playedAt FROM deposit_wheel_spins
     WHERE user_id=? AND spin_day=? ORDER BY ordinal DESC`,[uid,day]);
  const used=history.length;
  const spent=history.filter(row=>Number(row.amount)>0).length;
  return {day,deposited,steps,prizes,weights,history,used,remaining:Math.max(0,earned(deposited)-spent)};
}

function spin(uid,request){
  return transaction(async db=>{
    const [[wallet]]=await db.query('SELECT id FROM wallets WHERE user_id=? FOR UPDATE',[uid]);
    if(!wallet)reject(404,'Wallet unavailable');
    const state=await read(uid,db);
    if(!state.remaining || request?.day!==state.day || request?.used!==state.used)
      reject(409,'Spin unavailable. Check your balance and history.');
    const index=draw();
    const amount=prizes[index];
    await db.query('INSERT INTO deposit_wheel_spins (user_id,spin_day,ordinal,amount) VALUES (?,?,?,?)',
      [uid,state.day,state.used,amount]);
    if(!amount)return {index,amount};
    const entry=await postToLedger(db,{userId:uid,bucket:'main',direction:'credit',type:'win',
      amount,note:'Deposit Wheel',idempotencyKey:'wheel:'+uid+':'+state.day+':'+state.used});
    if(entry.duplicate)reject(409,'Spin already credited.');
    return {index,amount};
  });
}
module.exports={disabled,earned,read,spin,draw};
