import test from 'node:test';
import assert from 'node:assert/strict';
import {Flight,wait} from './public/flight/engine.mjs';

test('two independent bets, refund and manual cash out',()=>{
  const g=new Flight(0,()=>0.25);
  const [a,b]=g.pads;
  g.click(a);g.click(b);
  assert.equal(g.balance,980);
  g.click(b);
  assert.equal(g.balance,990);
  g.tick(wait+4000);
  assert.equal(g.phase,'flying');
  g.click(a);
  assert.equal(g.balance,1005.5);
  g.tick(wait+14000);
  assert.equal(g.phase,'ended');
  assert.equal(g.balance,1005.5);
  assert.deepEqual(g.history,[4]);
});
test('auto settles skipped frames and stops at the crash boundary',()=>{
  const g=new Flight(0,()=>.25);
  const [a,b]=g.pads;
  a.auto=b.auto=a.repeat=true;
  b.target=4;
  g.click(a);g.click(b);
  g.tick(20000);
  assert.equal(g.balance,1000);
  assert.equal(a.bet.win,20);
  assert.equal(b.bet.win,undefined);
  g.tick(22500);
  assert.equal(g.balance,990);
  assert.equal(g.round,2);
  assert.equal(g.previous.length,38);
});
test('queued stake deducted only once and cannot overdraw',()=>{
  const g=new Flight(0,()=>.5);
  const [a,b]=g.pads;
  g.tick(6000);
  a.stake=1000;
  g.click(a);g.click(b);
  assert.equal(g.balance,0);
  assert.ok(!b.queued);
  g.tick(13000);g.tick(15500);
  assert.equal(a.bet.amount,1000);
  assert.equal(g.balance,0);
  g.click(a);
  assert.equal(g.balance,1000);
});
test('practice feed adds bets every two seconds then rotates without changing totals',()=>{
  const g=new Flight(0,()=>.1);
  g.click(g.pads[0]);
  assert.deepEqual([0,1999,2000,4000].map(t=>g.feed(t).length),[13,13,25,37]);
  g.tick(9000);
  const first=g.feed(9000), next=g.feed(10000);
  assert.equal(next[0],g.pads[0].bet);
  assert.notEqual(first[1],next[1]);
  assert.equal(new Set(next).size,37);
  for(const field of ['amount','win']){
    const sum=list=>list.reduce((n,b)=>n+(b[field]||0),0);
    assert.equal(Math.round(sum(next)*100),Math.round(sum(g.bets)*100));
  }
});
test('simulated total is stable per round and changes without exceeding 1506',async()=>{
  const {simulatedSummary}=await import('./public/flight/summary.mjs');
  const game=new Flight(0,()=>.5);
  const summary=simulatedSummary(()=>.999999);
  assert.equal(summary(game).total,1506);
  assert.equal(summary(game).total,1506);
  game.start(15000);
  assert.equal(summary(game).total,1505);
  assert.equal(summary(game).paid,0);
  const minimum=simulatedSummary(()=>0);
  assert.equal(minimum(game).total,36);
  game.start(30000);
  assert.equal(minimum(game).total,37);
});

test('late cashout uses confirmed multiplier and never changes the next bet',async()=>{
  const {confirmCashout}=await import('./public/flight/cashout.mjs');
  const game={balance:115.90,x:1.51};
  const original={betId:'original',amount:100};
  const pad={bet:original};
  let resolve;
  const pending=confirmCashout(game,pad.bet,game.x,{
    cashout:(betId,multiplier)=>new Promise(done=>{
      resolve=()=>done({betId,multiplier,payout:151,balance:266.90});
    })
  });
  game.x=1.79;
  pad.bet={betId:'next'};
  resolve();
  await pending;
  assert.equal(original.x,1.51);
  assert.equal(original.win,151);
  assert.equal(pad.bet.win,undefined);
  assert.equal(game.balance,266.90);
});

test('duplicate cashout refreshes missing balance without a second payout',async()=>{
  const {confirmCashout}=await import('./public/flight/cashout.mjs');
  const game={balance:266.90};
  const bet={betId:'same'};
  await confirmCashout(game,bet,1.83,{
    cashout:async betId=>({betId,multiplier:1.51,payout:151,duplicate:true}),
    state:async()=>({balance:266.90})
  });
  assert.equal(game.balance,266.90);
  assert.equal(bet.x,1.51);
  assert.equal(bet.win,151);
});
