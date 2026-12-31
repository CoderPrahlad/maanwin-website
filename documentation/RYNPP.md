# RynPay setup for Maanwin

This integration is disabled by default. Use a new merchant token after revoking the exposed one. Never place tokens in a URL, browser code, logs or a tracked env file.

## Server setup

1. Give each site a separate MySQL database and a separate 32-byte base64 PROVIDER_KEY_BASE64. Keep the existing encryption key when updating a site. Use InnoDB and the unique deposits index on provider_id and gateway_txn_id.
2. Set PUBLIC_SITE_URL to the site's HTTPS origin or use Render's automatic RENDER_EXTERNAL_URL. After provider approval set NODE_ENV=production, APPROVED_LIVE_PAYMENT_PROVIDER=rynpp and REAL_MONEY_ENABLED=true. Manual withdrawals require MANUAL_PAYMENTS_ENABLED=true.
3. Deploy the updated backend, frontend and admin together. Open Records → Verification settings → RynPay. Enter the rotated merchant API key, enable checkout and save. Leave the key blank during subsequent changes to keep it. Runtime requests read the encrypted database credential. No RYNPP_USER_TOKEN is required.
4. Keep the RynPay payout callback blank. The backend sends the displayed deposit callback with every order. Switching off checkout preserves pending verification. Saving verifies local configuration only. Verify merchant acceptance separately.

## Verification and recovery

Run `node --test backend/rynpp.test.js` from the root for offline tests. Verify against an isolated provider test account and database before enabling production. The supplied docs do not specify a deposit signature algorithm. Incoming deposit messages only trigger an authenticated check_order lookup. Pending deposits can be rechecked from the wallet. A missing callback leaves the order pending until verified.

Withdrawals are manual. The admin sends funds independently and then confirms the transfer in the admin panel. RynPay only receives deposit creation and verification calls.
