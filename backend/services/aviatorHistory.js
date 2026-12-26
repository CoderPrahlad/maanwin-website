const Joi = require('joi');
const pool = require('../config/db');
const {transaction,validate,wrap} = require('./club');
const rateLimit = require('express-rate-limit');
const fair=require('./aviatorFair');

// Display-only browser reports. Never use these records to settle a wager.
const report = Joi.object({
  key:Joi.string().hex().length(32).required(),
  result:Joi.number().min(1).max(100).precision(2).required(),
  simulated:Joi.array().length(36).items(Joi.object({
    name:Joi.string().pattern(/^[a-z]\*{3}[0-9]$/).required(),
    avatar:Joi.number().integer().min(0).max(6).required(),
    amount:Joi.number().integer().min(10).max(3610).required(),
    x:Joi.number().min(1.01).max(10.04).precision(2).allow(null).required()
  })).required(),
  bets:Joi.array().max(2).unique().items(Joi.string().hex().length(32)).required()
});

let init;
function ensureHistory(){
  if(!init)init=(async()=>{
    await pool.query(`CREATE TABLE IF NOT EXISTS aviator_history (
      id TINYINT UNSIGNED PRIMARY KEY,
      sequence_no BIGINT UNSIGNED NOT NULL DEFAULT 0,
      rounds MEDIUMTEXT NOT NULL
    ) ENGINE=InnoDB`);
    await pool.query("INSERT IGNORE INTO aviator_history(id,rounds) VALUES (1,'[]')");
  })().catch(e=>{init=null;throw e;});
  return init;
}

function append(row,data,settled,now){
  const rounds=JSON.parse(row.rounds);
  if(rounds.some(r=>r.key===data.key))return null;
  const players=data.simulated.map(({name,avatar,amount,x})=>({
    name,avatar,amount,x,win:x?Math.round(amount*x*100)/100:0,sim:true
  }));
  for(const b of settled){
    if(rounds.some(r=>r.players.some(p=>p.record===String(b.id))))continue;
    players.push({
      record:String(b.id),name:'p***'+String(b.public_id).slice(-2).replace(/[^a-z0-9]/gi,'*'),
      avatar:Number(b.id)%7,amount:Number(b.stake),
      x:b.status==='cashed'?Number(b.multiplier):null,
      win:b.status==='cashed'?Number(b.payout):0
    });
  }
  const id=Number(row.sequence_no)+1;
  rounds.unshift({id,key:data.key,at:now,result:data.result,players});
  return {sequence_no:id,rounds:JSON.stringify(rounds.slice(0,50))};
}

function expose(row){
  return JSON.parse(row.rounds).map(({id,at,result,players})=>({
    id,at,result,players:players.map(({record,...player})=>player)
  }));
}

function mount(router){
  fair.mount(router);
  router.get('/history',wrap(async(req,res)=>{
    await ensureHistory();
    const [[row]]=await pool.query('SELECT rounds FROM aviator_history WHERE id=1 AND (sequence_no<>? OR sequence_no=0)',[Number(req.query.after)||0]);
    if(!row)return res.json({unchanged:true});
    res.json({rounds:expose(row)});
  }));
  router.post('/history',rateLimit({windowMs:60000,max:12,keyGenerator:req=>String(req.user.sub)}),wrap(async(req,res)=>{
    if(req.user.viewer||process.env.REAL_MONEY_ENABLED!=='true')return res.sendStatus(403);
    const data=validate(report,req.body);
    if(data.simulated.some(b=>b.x!==null&&b.x>=data.result))return res.sendStatus(400);
    await ensureHistory();
    await fair.ensure();
    const snapshot=await transaction(async db=>{
      const [[seed]]=await db.query('SELECT server_seed,client_seed,completed,starts_ms,result FROM aviator_rounds WHERE round_key=? AND user_id=? FOR UPDATE',[data.key,req.user.sub]);
      if(!seed?.starts_ms||Date.now()<require('./aviatorWallet').at(seed.starts_ms,seed.result)||fair.multiplier(seed.server_seed,seed.client_seed,data.key)!==data.result)
        throw Object.assign(new Error('Invalid round proof.'),{clubStatus:400});
      const [settled]=data.bets.length?await db.query(
        `SELECT b.id,b.stake,b.status,b.multiplier,b.payout,u.public_id
         FROM aviator_wagers b JOIN users u ON u.id=b.user_id
         WHERE b.user_id=? AND b.round_key=? AND b.bet_key IN (?) AND b.status IN ('cashed','lost')
         AND b.settled_at>=UTC_TIMESTAMP()-INTERVAL 2 MINUTE`,[req.user.sub,data.key,data.bets]):[[]];
      // Serialize writers so concurrent finishes cannot overwrite another round.
      const [[row]]=await db.query('SELECT sequence_no,rounds FROM aviator_history WHERE id=1 FOR UPDATE');
      if(seed.completed)return row;
      const next=append(row,data,settled,Date.now());
      if(next)await db.query('UPDATE aviator_rounds SET completed=?,result=? WHERE round_key=?',[next.sequence_no,data.result,data.key]);
      if(next)await db.query('UPDATE aviator_history SET sequence_no=?,rounds=? WHERE id=1',[next.sequence_no,next.rounds]);
      return next||row;
    });
    res.json({rounds:expose(snapshot)});
  }));
}
module.exports={mount,append,expose,report};
