const crypto = require('node:crypto');
const {encrypt,configured} = require('../providers/sandbox');
const {providerPolicy} = require('./paymentPolicy');
const {reject,transaction} = require('./club');

function callbackURL() {
  try {
    const url = new URL(process.env.PUBLIC_SITE_URL || process.env.RENDER_EXTERNAL_URL);
    if (url.protocol==='https:' && !url.username && !url.password)
      return url.origin+'/api/payments/rynpp/callback';
  } catch {}
  return null;
}

function decrypt(row) {
  if (!row?.credentials_enc || !configured()) return null;
  try {
    const bytes=Buffer.from(row.credentials_enc,'base64');
    const cipher=crypto.createDecipheriv('aes-256-gcm',Buffer.from(process.env.PROVIDER_KEY_BASE64,'base64'),bytes.subarray(0,12));
    cipher.setAAD(Buffer.from('rynpp'));
    cipher.setAuthTag(bytes.subarray(12,28));
    return Buffer.concat([cipher.update(bytes.subarray(28)),cipher.final()]).toString('utf8');
  } catch { return null; }
}

async function read(db,lock=false) {
  const [[row]]=await db.query("SELECT id,mode,status,credentials_enc FROM payment_providers WHERE code='rynpp'"+(lock?' FOR UPDATE':''));
  return row;
}

function describe(row) {
  const callback=callbackURL();
  const ready=providerPolicy()?.code==='rynpp';
  const saved=Boolean(row?.credentials_enc);
  const readable=Boolean(decrypt(row));
  const enabled=row?.status==='active' && row.mode==='live';
  return {saved,enabled,callback,readable,active:enabled && ready && readable && Boolean(callback),
    encryption:configured(),approved:ready};
}

async function gateway(db,existing=false) {
  if (providerPolicy()?.code!=='rynpp') return null;
  const row=await read(db);
  if (row?.mode!=='live' || (!existing && (row.status!=='active' || !callbackURL()))) return null;
  const token=decrypt(row);
  return token ? {id:row.id,token} : null;
}

async function save(adminId,{enabled,token}) {
  return transaction(async db=>{
    const old=await read(db,true);
    if (old && old.mode!=='live') reject(409,'This provider code belongs to another mode.');
    if (token && !configured()) reject(503,'Configure PROVIDER_KEY_BASE64 on the server first.');
    if (enabled && (providerPolicy()?.code!=='rynpp' || !callbackURL()))
      reject(409,'Check the server payment policy and HTTPS site URL before enabling deposits.');
    if (enabled && !token && !decrypt(old)) reject(400,'Enter a valid RynPay API key first.');
    const status=enabled?'active':'inactive';
    if (token) {
      await db.query(`INSERT INTO payment_providers(code,name,mode,status,credentials_enc,webhook_secret_enc)
        VALUES ('rynpp','RynPay','live',?,?,?)
        ON DUPLICATE KEY UPDATE status=VALUES(status), credentials_enc=VALUES(credentials_enc),
        webhook_secret_enc=VALUES(webhook_secret_enc)`,
        [status,encrypt(token,'rynpp'),encrypt(token,'rynpp:callback')]);
    } else if (old) {
      await db.query('UPDATE payment_providers SET status=? WHERE id=?',[status,old.id]);
    }
    await db.query(`INSERT INTO audit_logs(actor_type,actor_id,action,old_value,new_value)
      VALUES ('admin',?,'rynpp.settings',?,?)`,[adminId,
      JSON.stringify({enabled:old?.status==='active'}),JSON.stringify({enabled,keyChanged:Boolean(token)})]);
    return describe(await read(db));
  });
}
module.exports={callbackURL,gateway,save,settings:async db=>describe(await read(db))};
