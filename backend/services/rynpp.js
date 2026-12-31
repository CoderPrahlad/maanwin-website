const crypto = require('node:crypto');
const { transaction, reject } = require('./club');
const { postToLedger } = require('./ledger');
const { productionReady, providerPolicy } = require('./paymentPolicy');
const pool = require('../config/db');
const base = 'https://maanwin-1.onrender.com/api/payments/rynpp/';
const id = prefix => prefix + crypto.randomBytes(16).toString('hex');
const money = value => {
  if (!['number','string'].includes(typeof value) || !/^\d{1,8}(\.\d{1,2})?$/.test(String(value))) return null;
  return Math.round(Number(value)*100);
};

async function provider(db=pool) {
  if (providerPolicy()?.code !== 'rynpp' || !process.env.RYNPP_USER_TOKEN?.trim() || !await productionReady(db)) return null;
  const [[row]] = await db.query("SELECT id FROM payment_providers WHERE code='rynpp' AND mode='live' AND status='active'");
  return row?.id;
}

async function send(path, fields) {
  try {
    const payload={...fields,user_token:process.env.RYNPP_USER_TOKEN};
    if (!['create-order','check_order'].includes(path)) reject(400,'Unsupported deposit operation.');
    const response = await fetch('https://www.rynpp.com/api/'+path, {
      method:'POST', redirect:'error', signal:AbortSignal.timeout(12000),
      body:new URLSearchParams(payload)
    });
    if (response.ok) return await response.json();
  } catch { /* Do not expose the request or provider response. */ }
  reject(502,'RynPay response unavailable. Check the order before retrying.');
}

async function create(user, amount) {
  const cents=money(amount);
  if (!cents || cents<20000 || cents>5000000) reject(400,'Invalid deposit amount.');
  const providerId=await provider();
  if (!providerId) reject(503,'RynPay unavailable.');
  const [[member]]=await pool.query('SELECT mobile FROM users WHERE id=?',[user]);
  if (!/^[6-9]\d{9}$/.test(member?.mobile)) reject(400,'A valid mobile number is required.');
  const order=id('MWD');
  const value=(cents/100).toFixed(2);
  await pool.query("INSERT INTO deposits (order_id,user_id,provider_id,amount,status) VALUES (?,?,?,?,'pending')",
    [order,user,providerId,value]);
  const result=await send('create-order',{order_id:order,customer_mobile:member.mobile,amount:value,redirect_url:base+'callback'});
  const data=result?.data;
  if (result?.status!==true || data?.orderId!==order || (data.amount!=='' && money(data.amount)!==cents) ||
      typeof data.payment_url!=='string' ||
      !/^https:\/\/www\.rynpp\.com\/pay\/[^\s]+$/.test(data.payment_url)) reject(502,'Unable to confirm RynPay checkout.');
  return {order, url:data.payment_url};
}

function proof(result, row) {
  const data=result?.result;
  if (result?.status!=='COMPLETED' || data?.txnStatus!=='COMPLETED' || data.status!=='SUCCESS') return null;
  if (data.orderId!==row.order_id || !money(row.amount) || money(data.amount)!==money(row.amount) ||
      typeof data.utr!=='string' || !/^[a-zA-Z0-9]{6,35}$/.test(data.utr)) reject(409,'Payment verification mismatch.');
  return data.utr;
}

async function verify(order,user) {
  if (typeof order!=='string' || !/^MWD[a-f0-9]{32}$/.test(order)) reject(400,'Invalid order.');
  const pid=await provider();
  if (!pid) reject(503,'RynPay unavailable.');
  const [[row]]=await pool.query('SELECT * FROM deposits WHERE order_id=? AND provider_id=?',[order,pid]);
  if (!row || (user!=null && String(row.user_id)!==String(user))) reject(404,'Order not found.');
  if (row.status!=='pending') return row.status;
  const utr=proof(await send('check_order',{order_id:order}),row);
  if (!utr) return 'pending';
  return transaction(async db=>{
    const [[manual]]=await db.query('SELECT status FROM manual_payment_requests WHERE utr=? FOR UPDATE',[utr]);
    const [[current]]=await db.query('SELECT * FROM deposits WHERE id=? FOR UPDATE',[row.id]);
    if (current.status==='success') return 'success';
    if (current.status!=='pending' || manual?.status==='approved' || current.ledger_txn_id ||
        current.user_id!==row.user_id || current.amount!==row.amount || current.provider_id!==pid ||
        current.order_id!==order) reject(409,'Deposit needs review.');
    const entry=await postToLedger(db,{userId:row.user_id,direction:'credit',type:'deposit',
      amount:row.amount,idempotencyKey:'rynpp:deposit:'+order,note:'RynPay '+order});
    await db.query("UPDATE deposits SET status='success',gateway_txn_id=?,ledger_txn_id=? WHERE id=?",[utr,entry.txnId,row.id]);
    return 'success';
  });
}

module.exports={provider,create,verify,proof};
