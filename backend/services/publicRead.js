// One entry per public endpoint. Only use for responses independent of the request.
const gzip = require('node:util').promisify(require('node:zlib').gzip);
let revision = 0;
module.exports = function publicRead(load, ttl = 3000) {
  let entry;
  return async (_req, res) => {
    if (!entry || entry.revision !== revision || Date.now() >= entry.expires) {
      const current = { revision, expires: Infinity };
      entry = current;
      current.pending = Promise.resolve().then(load).then(value => {
        current.expires = Date.now() + ttl;
        return value;
      }).catch(error => {
        current.expires = 0;
        throw error;
      });
    }
    const snapshot = entry;
    const value = await snapshot.pending;
    if (!res.send) return res.json(value);
    snapshot.body ??= Buffer.from(JSON.stringify(value));
    res.vary('Accept-Encoding').type('json').set('Cache-Control', 'private, no-cache');
    if (snapshot.body.length >= 1024 && _req.acceptsEncodings('gzip', 'identity') === 'gzip') {
      snapshot.compressed ??= gzip(snapshot.body, {level: 4}).catch(() => null);
      const compressed = await snapshot.compressed;
      if (compressed) return res.set('Content-Encoding', 'gzip').send(compressed);
    }
    return res.send(snapshot.body);
  };
};
module.exports.invalidateAfterWrite = (req,res,next) => {
  if (['POST','PUT','PATCH','DELETE'].includes(req.method)) {
    res.once('finish', () => {
      if (res.statusCode < 300) revision++;
    });
  }
  next();
};
