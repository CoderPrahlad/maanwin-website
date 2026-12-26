const {randomBytes,createHash}=require('node:crypto');
const pool=require('../config/db');
const wallet=require('./aviatorWallet');
const {wrap,transaction,reject}=require('./club');
const rateLimit=require('express-rate-limit');
const hash=value=>createHash('sha256').update(value).digest('hex');
function multiplier(server,client,key){
  const fraction=parseInt(hash(server+':'+client+':'+key).slice(0,13),16)/2**52;
  return Math.min(100,Math.floor(100/Math.max(.001,fraction))/100);
}
let ready;
function ensure(){
  if(!ready)ready=pool.query(`CREATE TABLE IF NOT EXISTS aviator_rounds (
    round_key CHAR(32) PRIMARY KEY, user_id INT UNSIGNED NOT NULL,
    server_seed CHAR(64) NOT NULL, client_seed VARCHAR(64) NULL,
    starts_ms BIGINT UNSIGNED NULL, commitment CHAR(64) NOT NULL, result DECIMAL(5,2) NULL,
    created TIMESTAMP DEFAULT CURRENT_TIMESTAMP, completed BIGINT UNSIGNED NULL,
    INDEX (user_id,completed), INDEX (created)
  ) ENGINE=InnoDB`).catch(error=>{ready=null;throw error;});
  return ready;
}
function mount(router){
  router.use('/fair',rateLimit({windowMs:60000,max:48,keyGenerator:req=>String(req.user.sub)}),
    wrap(async(req,res,next)=>{
      if(req.user.viewer||process.env.REAL_MONEY_ENABLED!=='true')return res.sendStatus(403);
      await ensure();
      next();
    }));
  router.post('/fair/commit',wrap(async(req,res)=>{
    const key=randomBytes(16).toString('hex'),server=randomBytes(32).toString('hex');
    await pool.query("DELETE FROM aviator_rounds WHERE created<NOW()-INTERVAL 7 DAY AND NOT EXISTS (SELECT 1 FROM aviator_wagers b WHERE b.round_key=aviator_rounds.round_key AND b.status='active') LIMIT 100");
    await pool.query('INSERT INTO aviator_rounds(round_key,user_id,server_seed,commitment) VALUES (?,?,?,?)',[key,req.user.sub,server,hash(server)]);
    res.json({key,commit:hash(server)});
  }));
  router.post('/fair/start',wrap(async(req,res)=>{
    const {key,client}=req.body||{};
    if(typeof key!=='string'||!/^[a-f0-9]{32}$/.test(key)||typeof client!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(client))return res.sendStatus(400);
    const args=[key,req.user.sub];
    const starts=await transaction(async db=>{
      const [[row]]=await db.query('SELECT * FROM aviator_rounds WHERE round_key=? AND user_id=? FOR UPDATE',args);
      if(!row||row.client_seed&&row.client_seed!==client)reject(409,'Round unavailable.');
      if(row.starts_ms)return Number(row.starts_ms);
      const start=Date.now()+5000;
      await db.query('UPDATE aviator_rounds SET client_seed=?,starts_ms=?,result=? WHERE round_key=? AND user_id=?',
        [client,start,multiplier(row.server_seed,client,key),...args]);
      return start;
    });
    res.json({starts,now:Date.now()});
  }));
  router.get('/fair/outcome/:key',wrap(async(req,res)=>{
    const uid=req.user.sub,key=req.params.key;
    const [[row]]=await pool.query('SELECT starts_ms,result FROM aviator_rounds WHERE round_key=? AND user_id=?',[key,uid]);
    if(!row?.starts_ms)reject(404,'Round unavailable.');
    const end=wallet.at(row.starts_ms,row.result);
    const delay=Math.min(15000,end-Date.now());
    if(delay>0)await new Promise(done=>setTimeout(done,delay));
    if(Date.now()<end)return res.json({pending:true});
    await wallet.settle(uid,key);
    const [bets]=await pool.query('SELECT bet_key AS betId,multiplier,payout,status FROM aviator_wagers WHERE user_id=? AND round_key=?',[uid,key]);
    res.json({result:Number(row.result),bets,balance:await wallet.balance(pool,uid)});
  }));
  router.get('/fair/proofs',wrap(async(req,res)=>{
    const [rows]=await pool.query('SELECT round_key AS roundKey,server_seed AS serverSeed,client_seed AS clientSeed,completed,commitment,result FROM aviator_rounds WHERE user_id=? AND completed IS NOT NULL ORDER BY completed DESC LIMIT 50',[req.user.sub]);
    res.json({rows});
  }));
}
module.exports={mount,multiplier,hash,ensure};
