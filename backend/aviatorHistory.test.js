const test=require('node:test');
const assert=require('node:assert/strict');
const {append,expose,report}=require('./services/aviatorHistory');

test('keep 50 newest completed rounds, discard oldest, ignore retry and hide internal IDs',async()=>{
  const {Flight}=await import('../frontend/public/flight/engine.mjs');
  const {roundReport,rankings}=await import('../frontend/public/flight/history.mjs');
  const g=new Flight(0,()=>.25);
  g.tick(20000);
  const data=roundReport(g);
  assert.ifError(report.validate(data).error);
  const now=Date.UTC(2026,11,26,10);
  let row={sequence_no:0,rounds:'[]'};
  for(let i=1;i<=51;i++){
    const round={...data,key:i.toString(16).padStart(32,'0')};
    row=append(row,round,[{id:i,stake:10,multiplier:2,status:'cashed',payout:20,public_id:'PRIVATE01'}],now);
    assert.equal(append(row,round,[],now),null);
  }
  const rounds=expose(row);
  assert.equal(rounds.length,50);
  assert.equal(rounds[0].id,51);
  assert.equal(rounds.at(-1).id,2);
  assert.equal(rounds[0].players.at(-1).win,20);
  assert.equal(rounds[0].players.at(-1).name,'p***01');
  assert.equal(rounds[0].players.at(-1).record,undefined);
  assert.equal(rounds[0].key,undefined);
  assert.equal(rankings(rounds,'rounds','day',now).length,50);
  assert.equal(rankings(rounds,'win','day',now+86400000).length,0);
  assert.equal(rankings(rounds,'x','month',now+86400000).length,50);
});
test('rank by payout, multiplier or maximum with IST day boundaries',async()=>{
  const {rankings}=await import('../frontend/public/flight/history.mjs');
  const now=Date.parse('2026-12-25T18:31:00Z');
  const rounds=[{at:now,id:2,result:5,players:[{x:2,win:100},{x:4,win:40}]},
    {at:now-120000,id:1,result:10,players:[{x:9,win:900}]}];
  assert.equal(rankings(rounds,'x','day',now)[0].x,4);
  assert.equal(rankings(rounds,'win','day',now)[0].win,100);
  assert.equal(rankings(rounds,'rounds','year',now)[0].id,1);
});
