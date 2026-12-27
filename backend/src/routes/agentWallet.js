const Joi=require('joi');
const crypto=require('node:crypto');
const {wrap,reject,validate,transaction}=require('../../services/club');
const {superAdminOnly}=require('../../services/adminAccess');
const wallet=require('../../services/agentWallet');
const {createMember}=require('../../services/members');
const limit=require('express-rate-limit')({windowMs:60000,max:12,keyGenerator:req=>String(req.admin.id)});
const agentOnly=(req,res,next)=>req.admin.role==='agent'?next():res.sendStatus(403);
const id=Joi.number().integer().positive().required();
const amount=Joi.number().strict().positive().precision(2).max(1000000).required();
const key=Joi.string().uuid().lowercase().required();

module.exports=(router,auth)=>{
  const view=wrap(async(req,res)=>{
    const agentId=req.admin.role==='agent'?req.admin.id:validate(id,req.params.id);
    await wallet.ensure();
    res.set('Cache-Control','no-store').json(await wallet.snapshot(agentId,req.agentVersion));
  });
  router.get('/agent/wallet',auth,agentOnly,view);
  router.get('/agents/:id/wallet',auth,superAdminOnly,view);

  const move=wrap(async(req,res)=>{
    if(process.env.REAL_MONEY_ENABLED!=='true')reject(403,'INR transfers are disabled.');
    const sending=req.admin.role==='agent';
    const agentId=sending?req.admin.id:validate(id,req.params.id);
    const data=validate(Joi.object({amount,key,...(sending?{
      recipient:Joi.string().uppercase().pattern(/^[A-Z0-9]{10}$/).required()
    }:{})}),req.body);
    await wallet.ensure();
    res.json(await transaction(db=>wallet.transfer(db,req.admin,agentId,data,req.agentVersion)));
  });
  router.post('/agents/:id/allocate',auth,superAdminOnly,move);
  router.post('/agent/transfer',auth,agentOnly,move);

  router.post('/agent/players',auth,agentOnly,limit,wrap(async(req,res)=>{
    const {phone}=validate(Joi.object({phone:Joi.string().pattern(/^[6-9]\d{9}$/).required()}),req.body);
    await wallet.ensure();
    const code='AP'+crypto.randomBytes(9).toString('hex').toUpperCase();
    const hash='!pending:'+crypto.createHash('sha256').update(code).digest('hex');
    const player=await transaction(async db=>{
      await wallet.lockAgent(db,req.admin.id,req.agentVersion);
      const [[old]]=await db.query(`SELECT u.id,u.password_hash,p.agent_id FROM users u
        LEFT JOIN agent_players p ON p.user_id=u.id WHERE u.mobile=? FOR UPDATE`,[phone]);
      if(old){
        if(old.agent_id!==req.admin.id||!old.password_hash.startsWith('!pending:'))
          reject(409,'This phone number is unavailable.');
        await db.query('UPDATE users SET password_hash=? WHERE id=?',[hash,old.id]);
      }
      const uid=old?.id??await createMember(db,{login:phone,hash});
      if(!old)await wallet.linkPlayer(db,req.admin.id,uid);
      await db.query("INSERT INTO audit_logs(actor_type,actor_id,action,entity_id) VALUES('admin',?,?,?)",
        [req.admin.id,old?'agent.activation_reissued':'agent.player_created',uid]);
      const [[row]]=await db.query('SELECT public_id FROM users WHERE id=?',[uid]);
      return row.public_id;
    });
    res.status(201).set('Cache-Control','no-store').json({player,code});
  }));
};
