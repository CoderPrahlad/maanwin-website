const express = require('express');
const Joi = require('joi');
const pool = require('../../config/db');
const { requireAuth } = require('../middleware/auth');
const { transaction } = require('../../services/club');

const { manualPaymentsReady,gatewayEnabled } = require('../../services/paymentPolicy');
const router = express.Router();

const safe = fn => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const ryn = require('../../services/rynpp');
const { wrap } = require('../../services/club');
const parseForm = express.urlencoded({extended:false,limit:'8kb'});
router.post('/rynpp/callback',parseForm,wrap(async(req,res)=>{
  const status=await ryn.verify(req.body?.order_id);
  res.status(status==='pending'?503:200).json({status});
}));
router.get('/rynpp/callback',wrap(async(req,res)=>{
  if (req.query.order_id) await ryn.verify(req.query.order_id);
  res.redirect(303,'/wallet');
}));

router.use(requireAuth);
router.use((req,res,next)=>{
  if(req.user.viewer && req.method!=='GET') {
    return res.status(403).json({error:'Payments are unavailable in demo mode.'});
  }
  next();
});

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.post('/rynpp/orders',require('express-rate-limit')({
  windowMs:60000,max:5,keyGenerator:req=>String(req.user.sub)
}),wrap(async(req,res)=>{
  res.json(await ryn.create(req.user.sub,req.body?.amount));
}));
router.post('/rynpp/verify',wrap(async(req,res)=>{
  res.json({status:await ryn.verify(req.body?.order,req.user.sub)});
}));
router.post('/trc20',require('./usdtPreview').submit);
router.get('/trc20',require('./usdtPreview').member);

const paymentSchema = Joi.object({
  amount: Joi.number()
    .positive()
    .precision(2)
    .min(require('../../services/depositLimits').minimumDeposit)
    .max(100000)
    .required(),

  utr: Joi.string()
    .trim()
    .pattern(/^[A-Za-z0-9]{6,35}$/)
    .required()
}).required();

router.get('/settings', safe(async (req, res) => {
  if(req.user.viewer) return res.json({enabled:false,demo:true,message:'Demo coins only. Payments are unavailable.'});
  const rynpp=Boolean(await ryn.provider());
  if (rynpp || await gatewayEnabled(pool))
    return res.json({enabled:false,rynpp,gatewayOnly:true,message:'Manual deposits are paused while a gateway is enabled.'});
  if (!await manualPaymentsReady(pool)) return res.json({ enabled: false, rynpp, message: 'Manual payment verification is unavailable.' });
  const [[settings]] = await pool.query(
    `SELECT
       upi_id,
       upi_name,
       bank_name,
       account_holder,
       account_number,
       ifsc_code,
       is_enabled
     FROM manual_payment_settings
     WHERE id=1
     LIMIT 1`
  );

  if (!settings || !settings.is_enabled) {
    return res.json({
      enabled: false,
      rynpp, message: 'Manual payments are currently unavailable.'
    });
  }

  const upiId = settings.upi_id || '';
  const upiName = settings.upi_name || '';

  const upiUrl = upiId
    ? 'upi://pay?' +
      new URLSearchParams({
        pa: upiId,
        pn: upiName || 'Maan Win',
        cu: 'INR'
      }).toString()
    : null;

  res.json({
    enabled: true,
    rynpp,
    upi_id: upiId,
    upi_name: upiName,
    upi_url: upiUrl,
    bank_name: settings.bank_name || '',
    account_holder: settings.account_holder || '',
    account_number: settings.account_number || '',
    ifsc_code: settings.ifsc_code || ''
  });
}));

// Submit payment reference as 'pending' — admin approval credits wallet
router.post('/requests', safe(async (req, res) => {
  if (!await manualPaymentsReady(pool)) return res.status(503).json({error: 'Payments are unavailable.'});
  const { error, value } = paymentSchema.validate(
    req.body,
    {
      abortEarly: false,
      stripUnknown: true,
      convert: true
    }
  );

  if (error) {
    return res.status(400).json({
      error: 'Enter a valid UTR and an amount of at least ₹100.'
    });
  }

  const userId = req.user.sub;
  const amount = Number(value.amount);
  const utr = value.utr.toUpperCase();

  const [[settings]] = await pool.query(
    `SELECT is_enabled
     FROM manual_payment_settings
     WHERE id=1
     LIMIT 1`
  );

  if (!settings || !settings.is_enabled) {
    return res.status(403).json({
      error: 'Payments are currently unavailable.'
    });
  }

  const [[user]] = await pool.query(
    `SELECT id
     FROM users
     WHERE id=?
       AND status='active'
     LIMIT 1`,
    [userId]
  );

  if (!user) {
    return res.status(403).json({
      error: 'Account is not active.'
    });
  }

  try {
    const record = await transaction(async db => {
      if (await gatewayEnabled(db,true)) return null;
      const [inserted] = await db.query(
        `INSERT INTO manual_payment_requests
           (user_id,amount,utr,status)
         VALUES(?,?,?,'pending')`,
        [userId, amount, utr]
      );

      await db.query(
        "INSERT INTO audit_logs(actor_type,actor_id,action,entity_type,entity_id) VALUES('user',?,'deposit.submitted','manual_payment_request',?)",
        [userId, inserted.insertId]
      );

      return inserted;
    });

    if (!record) return res.status(409).json({error:'Manual deposits are paused. Use the online gateway.'});
    return res.status(201).json({
      success: true,
      id: record.insertId,
      amount,
      utr,
      status: 'pending',
      message: 'Payment reference submitted. Waiting for admin approval.'
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'This UTR has already been submitted.'
      });
    }

    throw err;
  }
}));

router.get('/requests', safe(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT
       id,
       amount,
       utr,
       (SELECT quantity FROM trc20_receipts WHERE request_id=m.id) AS usdt,
       status,
       created_at,
       reviewed_at
     FROM manual_payment_requests m
     WHERE user_id=?
     ORDER BY id DESC
     LIMIT 100`,
    [req.user.sub]
  );

  if (!req.user.viewer && process.env.APPROVED_LIVE_PAYMENT_PROVIDER==='rynpp') {
    const [orders]=await pool.query(
      `SELECT d.order_id id, d.amount, d.gateway_txn_id utr, 'rynpp' gateway,
        IF(d.status='success' AND d.ledger_txn_id IS NOT NULL,'approved',d.status) status,d.created_at,
        IF(d.status='success',d.updated_at,NULL) reviewed_at
       FROM deposits d JOIN payment_providers p ON p.id=d.provider_id
       WHERE p.code='rynpp' AND d.user_id=? ORDER BY d.created_at DESC LIMIT 100`,[req.user.sub]);
    rows.push(...orders);
    rows.sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
  }
  res.json({requests:rows.slice(0,100)});
}));

router.get('/requests/:id', safe(async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({
      error: 'Invalid payment request ID.'
    });
  }

  const [[payment]] = await pool.query(
    `SELECT
       id,
       amount,
       utr,
       (SELECT quantity FROM trc20_receipts WHERE request_id=m.id) AS usdt,
       status,
       created_at,
       reviewed_at
     FROM manual_payment_requests m
     WHERE id=?
       AND user_id=?
     LIMIT 1`,
    [id, req.user.sub]
  );

  if (!payment) {
    return res.status(404).json({
      error: 'Payment request not found.'
    });
  }

  res.json({
    payment
  });
}));

router.get('/summary', safe(async (req, res) => {
  const [[summary]] = await pool.query(
    `SELECT
       (SELECT COALESCE(SUM(amount),0) FROM wallet_ledger
         WHERE user_id=? AND type='deposit' AND direction='credit' AND bucket='main') AS verified_total,
       (SELECT COALESCE(SUM(amount),0) FROM manual_payment_requests WHERE user_id=? AND status='pending') +
       (SELECT COALESCE(SUM(d.amount),0) FROM deposits d JOIN payment_providers g ON g.id=d.provider_id
         WHERE d.user_id=? AND g.code='rynpp' AND d.status='pending') AS pending_total`,
    [req.user.sub,req.user.sub,req.user.sub]
  );

  res.json({
    verified_total: Number(summary.verified_total),
    pending_total: Number(summary.pending_total),
    currency: 'INR'
  });
}));

module.exports = router;
