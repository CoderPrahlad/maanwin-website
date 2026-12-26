const test = require('node:test');
const assert = require('node:assert/strict');
const {manualPaymentsReady,productionReady} = require('./services/paymentPolicy');

test('manual production requests require opt-in and cannot replace provider proof', async t => {
  const original = process.env;
  process.env = {...original, NODE_ENV:'production', REAL_MONEY_ENABLED:'true',
    APPROVED_LIVE_PAYMENT_PROVIDER:'', MANUAL_PAYMENTS_ENABLED:'false'};
  t.after(()=>{process.env=original});
  let enabled = 1;
  const db = {query:async sql=>sql.includes('manual_payment_settings')?[[{is_enabled:enabled}]]:[[]]};
  assert.equal(await manualPaymentsReady(db),false);
  process.env.MANUAL_PAYMENTS_ENABLED='true';
  assert.equal(await manualPaymentsReady(db),true);
  assert.equal(await productionReady(db),false);
  enabled=0;
  assert.equal(await manualPaymentsReady(db),false);
  enabled=1;
  process.env.REAL_MONEY_ENABLED='false';
  assert.equal(await manualPaymentsReady(db),false);
  process.env.REAL_MONEY_ENABLED='true';
  process.env.APPROVED_LIVE_PAYMENT_PROVIDER='offline';
  assert.equal(await manualPaymentsReady(db),false);
  process.env.APPROVED_LIVE_PAYMENT_PROVIDER='sandbox';
  assert.equal(await manualPaymentsReady(db),false);
});
