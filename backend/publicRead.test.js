const test=require('node:test');
const assert=require('node:assert/strict');
const publicRead=require('./services/publicRead');

test('public JSON negotiates gzip and identity from the same cached data', async t=>{
  const app=require('express')();
  const payload={games:Array(200).fill('example game')};
  let calls=0;
  app.get('/',publicRead(async()=>{ calls++; return payload; }));
  const server=app.listen(0,'127.0.0.1');
  await require('node:events').once(server,'listening');
  t.after(()=>server.close());
  const get=encoding=>fetch('http://127.0.0.1:'+server.address().port,{
    headers:{'Accept-Encoding':encoding}
  });
  const [packed,raw]=await Promise.all([get('gzip'),get('identity')]);
  assert.equal(calls,1);
  assert.match(packed.headers.get('vary'),/Accept-Encoding/i);
  assert.equal(packed.headers.get('content-encoding'),'gzip');
  assert.equal(raw.headers.get('content-encoding'),null);
  assert.ok(+packed.headers.get('content-length') < +raw.headers.get('content-length'));
  assert.deepEqual(await packed.json(),payload);
  assert.deepEqual(await raw.json(),payload);
});

test('public requests share pending work and refresh after expiry',async()=>{
  let calls=0;
  const handler=publicRead(async()=>++calls,0);
  const values=[];
  const read=()=>handler({}, {json:value=>values.push(value)});
  await Promise.all([read(),read(),read()]);
  await read();
  assert.deepEqual(values,[1,1,1,2]);
});

test('failed reads are retried and successful reads are reused',async()=>{
  let calls=0;
  const handler=publicRead(async()=>{
    if (++calls===1) throw Error('offline');
    return calls;
  });
  const read=()=>handler({}, {json:value=>assert.equal(value,2)});
  await assert.rejects(read(),/offline/);
  await read();
  await read();
  assert.equal(calls,2);
});
