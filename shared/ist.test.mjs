import test from 'node:test';
import assert from 'node:assert/strict';
import {when,periodId,fromInputIST,inputIST} from './ist.mjs';
test('IST midnight and noon do not depend on device timezone',()=>{
  assert.equal(when('2026-12-16T18:30:00Z'),'17/12/2026 12:00:00 AM');
  assert.equal(when('2026-12-17T12:00:01+05:30'),'17/12/2026 12:00:01 PM');
  assert.equal(when('2026-12-16 18:29:59'),'16/12/2026 11:59:59 PM');
  assert.equal(when(null),'—');
  assert.equal(periodId(0),'19700101053000');
});
test('publishing forms round-trip through UTC',()=>{
  const value='2026-12-16T18:30:42.000Z';
  assert.equal(inputIST(value),'2026-12-17T00:00:42');
  assert.equal(fromInputIST(inputIST(value)),value);
});

test('WinGo 30s matches the reference round at 12:49 IST',()=>{
  assert.equal(periodId(Date.parse('2026-12-28T12:49:30+05:30'),'wingo',30),'20261228100050879');
});
test('WinGo daily counters roll over after the last closing round',()=>{
  const midnight=Date.parse('2027-01-01T00:00:00Z');
  for(const [seconds,code] of [[30,'10005'],[60,'10001'],[180,'10002'],[300,'10003']]){
    assert.equal(periodId(midnight,'wingo',seconds),'20261231'+code+String(86400/seconds).padStart(4,'0'));
    assert.equal(periodId(midnight+seconds*1000,'wingo',seconds),'20270101'+code+'0001');
    assert.equal(periodId(midnight+seconds*2000,'wingo',seconds),'20270101'+code+'0002');
  }
});

test('K3 and 5D periods match the rounds active at 12:52 IST',()=>{
  assert.equal(periodId(Date.parse('2026-12-28T12:53:00+05:30'),'k3',60),'20261228101010443');
  assert.equal(periodId(Date.parse('2026-12-28T12:55:00+05:30'),'5d',300),'20261228102030089');
});
test('K3 and 5D use separate daily counters for each timer',()=>{
  const midnight=Date.parse('2026-12-29T00:00:00Z');
  for(const [game,prefix] of [['k3','101'],['5d','102']]){
    for(const [i,seconds] of [60,180,300,600].entries()){
      const code=prefix+'0'+(i+1);
      assert.equal(periodId(midnight,game,seconds),'20261228'+code+String(86400/seconds).padStart(4,'0'));
      assert.equal(periodId(midnight+seconds*1000,game,seconds),'20261229'+code+'0001');
    }
  }
});
