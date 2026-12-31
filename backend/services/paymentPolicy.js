// A deployment can name a provider only after legal, security and provider review.
// The real-money flag alone does not authorize a provider or prove a transaction.
function providerPolicy() {
  if (process.env.NODE_ENV === 'test' && process.env.REAL_MONEY_ENABLED === 'false') {
    return { mode: 'sandbox', code: 'sandbox' };
  }
  const code = process.env.APPROVED_LIVE_PAYMENT_PROVIDER?.trim();
  if (process.env.NODE_ENV === 'production' && process.env.REAL_MONEY_ENABLED === 'true' && code && code.toLowerCase() !== 'sandbox') {
    return { mode: 'live', code };
  }
  return null;
}

async function productionReady(db) {
  if (process.env.NODE_ENV !== 'production') return true;
  const policy = providerPolicy();
  if (!policy) return false;
  const [[provider]] = await db.query(
    "SELECT 1 FROM payment_providers WHERE code=? AND mode='live' AND status='active' AND LENGTH(credentials_enc)>0 AND LENGTH(webhook_secret_enc)>0",
    [policy.code]
  );
  return Boolean(provider);
}

// Only manual requests can use this path. Gateway settlements still require signed proof.
async function manualPaymentsReady(db) {
  if (providerPolicy()?.code==='rynpp' && process.env.MANUAL_PAYMENTS_ENABLED!=='true') return false;
  if (process.env.NODE_ENV !== 'production' || process.env.MANUAL_PAYMENTS_ENABLED !== 'true') {
    return productionReady(db);
  }
  if (process.env.REAL_MONEY_ENABLED !== 'true') return false;
  // RynPay controls new online deposits only. Manual operations require their own opt-in.
  if (process.env.APPROVED_LIVE_PAYMENT_PROVIDER?.trim() && providerPolicy()?.code!=='rynpp') return productionReady(db);
  const [[row]] = await db.query(
    'SELECT is_enabled FROM manual_payment_settings WHERE id=1'
  );
  return Number(row?.is_enabled) === 1;
}

async function manualWithdrawalsReady(db) {
  if (providerPolicy()?.code==='rynpp') return process.env.MANUAL_PAYMENTS_ENABLED==='true';
  return manualPaymentsReady(db);
}

// Only new manual deposits are paused. Preserve earlier receipts for review.
async function gatewayEnabled(db,lock=false) {
  const [rows]=await db.query("SELECT id FROM payment_providers WHERE mode='live' AND status='active' LIMIT 1"+(lock?' FOR UPDATE':''));
  return rows.length>0;
}

module.exports = { providerPolicy, productionReady, manualPaymentsReady, manualWithdrawalsReady, gatewayEnabled };
