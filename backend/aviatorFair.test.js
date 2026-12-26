const test=require('node:test');
const assert=require('node:assert/strict');
const {hash,multiplier}=require('./services/aviatorFair');

test('browser checks the server commitment, seed, result and device record',async()=>{
  const {verify}=await import('../frontend/public/flight/fair.mjs');
  const serverSeed='a'.repeat(64),roundKey='b'.repeat(32),clientSeed='My_seed-22';
  const result=multiplier(serverSeed,clientSeed,roundKey);
  const row={serverSeed,clientSeed,roundKey,commitment:hash(serverSeed),result};
  const pin={commit:row.commitment,client:clientSeed,result};
  assert.equal(await verify(row,pin),true);
  assert.equal(await verify({...row,serverSeed:'c'.repeat(64)},pin),false);
  assert.equal(await verify({...row,result:result+1},pin),false);
  assert.equal(await verify({...row,clientSeed:'different'},pin),false);
  assert.equal(await verify(row,{...pin,commit:'different'}),false);
});

test('waiting and restart require server data, including an instant crash',async()=>{
  const {Flight,wait}=await import('../frontend/public/flight/engine.mjs');
  const game=new Flight(0,()=>.25);
  game.fair={};
  game.tick(wait+1000);
  assert.equal(game.phase,'waiting');
  game.fair.result=1;
  game.tick(wait+1100);
  assert.equal(game.phase,'ended');
  assert.equal(game.x,1);
  game.tick(wait+4000);
  assert.equal(game.phase,'ended');
  game.nextFair={key:'next'};
  game.tick(wait+4010);
  assert.equal(game.fair.key,'next');
  assert.equal(game.phase,'waiting');
});
