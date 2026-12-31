# RynPay setup for Maanwin

This integration is disabled by default. Use a new merchant token after revoking the exposed one. Never place tokens in a URL, browser code, logs or a tracked env file.

## Server setup

1. Use the existing Maanwin MySQL schema with InnoDB and the unique deposits index on provider_id and gateway_txn_id. Keep the existing PROVIDER_KEY_BASE64 encryption key. Set RYNPP_USER_TOKEN in the backend secret environment.
2. From backend, run `node scripts/configure-rynpp.js` against the intended database. It stores encrypted copies of the API and callback token. A new provider starts inactive. Repeat on rotation. Runtime requests use the environment token.
3. After the project's provider review and authorization, activate the rynpp live row in payment_providers. Production also requires NODE_ENV=production, APPROVED_LIVE_PAYMENT_PROVIDER=rynpp and REAL_MONEY_ENABLED=true. These settings affect other payment features too.
4. Deploy the updated backend, frontend and admin together. Leave the RynPay profile payout callback blank. Each deposit sends `https://maanwin-1.onrender.com/api/payments/rynpp/callback` as redirect_url. Do not enter the deposit URL in the payout field.

## Verification and recovery

Run `node --test backend/rynpp.test.js` from the root for offline tests. Verify against an isolated provider test account and database before enabling production. The supplied docs do not specify a deposit signature algorithm. Incoming deposit messages only trigger an authenticated check_order lookup. Pending deposits can be rechecked from the wallet. A missing callback leaves the order pending until verified.

Withdrawals are manual. The admin sends funds independently and then confirms the transfer in the admin panel. RynPay only receives deposit creation and verification calls.
