const router=require('express').Router();
const pool=require('../../config/db');
const {requireAuth}=require('../middleware/auth');
const {wrap,reject}=require('../../services/club');
const wallet=require('../../services/aviatorWallet');
const fair=require('../../services/aviatorFair');
const rateLimit=require('express-rate-limit');
const valid=value=>typeof value==='string'&&/^[a-f0-9]{32}$/.test(value);
let recovering=false;
if(process.env.REAL_MONEY_ENABLED==='true'&&process.env.NODE_ENV!=='test'){
  setInterval(async()=>{
    if(recovering)return;
    recovering=true;
    try{
      await Promise.all([wallet.ensure(),fair.ensure()]);
      await wallet.recover();
    }catch(error){console.error('Flight settlement failed',error.code);}
    finally{recovering=false;}
  },30000).unref();
}

router.use(requireAuth,wrap(async(req,res,next)=>{
  res.set('Cache-Control','no-store');
  if(req.user.viewer||process.env.REAL_MONEY_ENABLED!=='true')reject(403,'Real wallet play is unavailable.');
  await Promise.all([wallet.ensure(),fair.ensure()]);
  next();
}));
require('../../services/aviatorHistory').mount(router);

router.get('/state',wrap(async(req,res)=>{
  await wallet.settle(req.user.sub);
  const [[row]]=await pool.query('SELECT w.balance,u.public_id FROM wallets w JOIN users u ON u.id=w.user_id WHERE w.user_id=?',[req.user.sub]);
  if(!row)reject(404,'Wallet unavailable.');
  res.json({balance:Number(row.balance),currency:'INR',publicId:row.public_id});
}));
router.get('/my-bets',wrap(async(req,res)=>{
  await wallet.settle(req.user.sub);
  const [bets]=await pool.query('SELECT stake,multiplier,payout,status,created_at FROM aviator_wagers WHERE user_id=? ORDER BY id DESC LIMIT 50',[req.user.sub]);
  res.json({bets});
}));
router.post('/bet',rateLimit({windowMs:60000,max:48,keyGenerator:req=>String(req.user.sub)}),wrap(async(req,res)=>{
  if(!valid(req.body?.betId)||!valid(req.body?.key))reject(400,'Invalid bet reference.');
  res.json(await wallet.place(req.user.sub,req.body));
}));
for(const action of ['cashout','cancel']){
  router.post('/'+action,wrap(async(req,res)=>{
    if(!valid(req.body?.betId))reject(400,'Invalid bet reference.');
    const receipt=await wallet.resolveBet(req.user.sub,req.body.betId,action);
    if(receipt.status!==(action==='cancel'?'cancelled':'cashed'))reject(409,'Bet already '+receipt.status+'.');
    res.json(receipt);
  }));
}
module.exports=router;
