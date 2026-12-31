// Run from backend with a rotated token. Registration never activates payments.
require('dotenv').config({quiet:true});
const pool=require('../config/db');
const {encrypt}=require('../providers/sandbox');

async function register(){
  const token=process.env.RYNPP_USER_TOKEN?.trim();
  if (!token || token.length<16 || token!==process.env.RYNPP_USER_TOKEN) throw Error('Invalid token');
  // The provider registry requires both encrypted fields. Deposits are checked via check_order.
  await pool.query(`INSERT INTO payment_providers
    (code,name,mode,status,credentials_enc,webhook_secret_enc)
    VALUES ('rynpp','RynPay','live','inactive',?,?)
    ON DUPLICATE KEY UPDATE credentials_enc=VALUES(credentials_enc),
      webhook_secret_enc=VALUES(webhook_secret_enc)`,
    [encrypt(token,'rynpp'),encrypt(token,'rynpp:callback')]);
  console.log('RynPay credentials registered. Existing activation status preserved.');
}
register().catch(()=>{process.exitCode=1;console.error('Check RYNPP_USER_TOKEN, PROVIDER_KEY_BASE64 and database configuration.');})
  .finally(()=>pool.end());
