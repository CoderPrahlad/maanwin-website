import {panelAction,submitPanel} from './panel.mjs';
import {setupMenu} from './menu.mjs';
import {simulatedSummary} from './summary.mjs';
const summary=simulatedSummary();
import {rankings,roundReport,topCards} from './history.mjs';
import {flightAudio} from './sound.mjs';
﻿import {Flight,wait,money} from './engine.mjs';
const $=q=>document.querySelector(q);
const fmt=x=>!Number.isFinite(x)?'--':x.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const color=x=>x<2?'#32b8ff':x<10?'#a34aff':'#fa24c2';
import {settings} from './fair.mjs';
const api=window.__aviatorApi;
const fair=settings(api,window.__aviatorState.publicId);
async function openRound(){
  const round=await api.commit();
  fair.activate(round);
  const {starts,now}=await api.start(round);
  if(!Number.isFinite(starts-now))throw new Error('Round clock unavailable.');
  round.takeoff=performance.now()+starts-now;
  round.result=Infinity;
  return round;
}
const initial=await openRound();
const game=new Flight(initial.takeoff-wait,Math.random,window.__aviatorState.balance);
game.fair=initial;
setupMenu(()=>modal(false),body=>fair.show(body,game.fair));
// setupMenu creates the sound and music inputs used by flightAudio.
const audio=flightAudio($('#sound'));
let requesting=false,retryAt=0;
function locked(now){
  return game.phase==='waiting'&&now>=game.time+wait;
}
async function prepare(now){
  if(requesting||now<retryAt)return;
  requesting=true;
  try{
    if(game.phase==='ended')game.nextFair=await openRound();
    else{
      const receipt=await api.outcome(game.fair.key);
      if(receipt.pending)return;
      if(!Number.isFinite(receipt.result)||receipt.result<1||receipt.result>100)throw new Error();
      for(const b of game.bets.filter(b=>b.mine)){
        const paid=receipt.bets.find(row=>row.betId===b.betId&&row.status==='cashed');
        if(paid){b.win=Number(paid.payout);b.x=Number(paid.multiplier);}
      }
      game.balance=receipt.balance;
      game.fair.result=receipt.result;
      if(game.phase==='flying')game.time=Math.min(game.time,performance.now()-Math.ceil(9000*Math.log(receipt.result))-20);
    }
  }catch{
    retryAt=performance.now()+2000;
    toast('Waiting for round server. Retrying…');
  }finally{requesting=false;}
}
let tab='all',last='',timer;
function toast(s){
  if(!s)return;
  $('#notice').textContent=s;
  clearTimeout(timer);
  timer=setTimeout(()=>$('#notice').textContent='',2600);
}
const panels=game.pads.map((p,i)=>{
  const el=$('#pad').content.firstElementChild.cloneNode(true);
  $('#controls').append(el);
  el.setAttribute('aria-label','Bet panel '+(i+1));
  const stake=el.querySelector('.stake input'),target=el.querySelector('.target');
  const repeat=el.querySelector('.repeat'),button=el.querySelector('.action');
  const tabs=[...el.querySelectorAll('nav button')];
  tabs.forEach((b,n)=>b.onclick=()=>{
    p.auto=!!n;
    el.querySelector('.auto').hidden=!p.auto;
    tabs.forEach(t=>t.classList.toggle('on',t===b));
    if(!p.auto)p.repeat=false;
  });
  stake.oninput=()=>p.stake=Number(stake.value);
  target.oninput=()=>p.target=money(Number(target.value));
  repeat.onchange=()=>{
    p.repeat=repeat.checked;
    if(p.repeat){
      p.repeat=false;
      repeat.checked=false;
      toast('Auto bet is unavailable');
    }
  };
  function set(value){stake.value=p.stake=Math.min(10000,Math.max(1,Math.round(value)));}
  el.querySelectorAll('.stake button').forEach((b,n)=>b.onclick=()=>set(p.stake+(n?10:-10)));
  el.querySelectorAll('.quick button').forEach(b=>b.onclick=()=>set(Number(b.textContent)));
  let pendingRequest=false;
  button.onclick=async ()=>{
    if(pendingRequest)return;
    const now=performance.now();
    if(locked(now)||game.phase==='ended'&&now-game.time>=2500)return;
    if(game.phase!=='waiting'&&panelAction(game,p)!=='cash')return;
    if(button.dataset.mode!==panelAction(game,p)||button.dataset.round!==String(game.round)){
      update();
      return;
    }
    pendingRequest=true;
    button.disabled=true;
    fields.forEach(field=>field.disabled=true);
    try{
      toast(await submitPanel(game,p,window.__aviatorApi));
    }catch(error){
      toast(error.message);
    }finally{
      pendingRequest=false;
      button.disabled=false;
      button.dataset.mode='';
      game.message=null;
      last='';
      update();
    }
  };
  const fields=[...el.querySelectorAll('button:not(.action),input:not(.repeat)')];
  return ()=>{
    const mode=panelAction(game,p);
    const flying=mode==='cash',pending=mode==='cancel';
    const amount=flying?money(p.bet.amount*game.x):p.queued?(typeof p.queued==='object'?p.queued.amount:p.queued):p.bet&&game.phase==='waiting'?p.bet.amount:p.stake;
    const text=(flying?'Cash Out':pending?'Cancel':game.phase==='waiting'?'Bet':'Next Round')+'\n'+fmt(amount)+' INR';
    if(pendingRequest){button.textContent='Please wait...';return;}
    button.disabled=locked(performance.now())||(game.phase!=='waiting'&&!flying)||!!p.bet?.autoPending;
    if(button.textContent!==text)button.textContent=text;
    button.dataset.round=String(game.round);
    if(button.dataset.mode!==mode){
      button.dataset.mode=mode;
      fields.forEach(field=>field.disabled=!!(pending||flying));
    }
    repeat.checked=p.repeat;
  };
});
let rounds=[],historyError=false,loaded=false,revision=0;
const filters={sort:'x',period:'day'};
function receive(data){
  if((data.rounds[0]?.id||0)<(rounds[0]?.id||0))return;
  const changed=!loaded||historyError||data.rounds[0]?.id!==rounds[0]?.id;
  loaded=true;
  historyError=false;
  if(!changed)return;
  rounds=data.rounds;
  $('.round').textContent=rounds.length?'Last #'+rounds[0].id:'';
  revision++;
  $('#history').innerHTML=history();
  if($('dialog').open)$('#rounds div').innerHTML=history();
  rows();
}
async function refreshHistory(){
  try{const data=await window.__aviatorApi.history(historyError?0:rounds[0]?.id); if(data.rounds)receive(data);}
  catch{historyError=true;revision++;$('#history').innerHTML=history();rows();}
}
async function finishRound(){
  const report=roundReport(game);
  fair.record(game.fair);
  const bets=game.bets.filter(b=>b.mine&&b.betId);
  await Promise.allSettled(bets.map(b=>b.pendingCashout));
  try{receive(await window.__aviatorApi.saveRound(report));}
  catch{toast('Round history could not be saved');}
}
function rows(){
  const now=performance.now();
  const active=game.feed(now);
  const names=active.slice(0,3).map(b=>b.avatar).join(',');
  if($('.flight-count').dataset.faces!==names){
    $('.flight-count').dataset.faces=names;
    $('.flight-count .faces').innerHTML=active.slice(0,3).map(b=>'<img alt="" src="/flight/'+b.avatar+'.png">').join('');
  }
  const result=summary(game);
  const total=result.total;
  $('.flight-count span').textContent=total+' sim';
  if(tab==='all'){

    $('#count').textContent=result.paid+'/'+total;
    $('#cash-progress').max=total;
    $('#cash-progress').value=result.paid;
    $('#wins').textContent=fmt(result.win);
  }
  const list=tab==='all'?active:rounds[0]?.players||[];
  const key=tab!=='all'?[tab,revision,filters.sort,filters.period].join('-'):[game.round,tab,game.phase,Math.floor((now-game.started)/2000),list.length,list.filter(b=>b.win).length,list[0]?.name].join('-');
  if(key===last)return;
  last=key;
  $('.summary').hidden=tab!=='all';
  $('#previous').hidden=tab!=='previous';
  $('#top').hidden=tab!=='top';
  $('.labels').hidden=tab==='top';
  $('#flight-credit').hidden=tab!=='all';
  $('#history-credit').hidden=tab==='all';
  $('#history-credit').textContent=
    (historyError?'Refresh failed | ':'')+'Last 50 reported rounds | Sim = simulated';
  if(tab!=='all'){
    const result=rounds[0]?.result;
    $('#previous strong').textContent=result?result.toFixed(2)+'x':'-';
    $('#previous strong').style.color=color(result);
    if(!result){
      $('#bets').textContent=historyError?'History unavailable':loaded?'No completed rounds yet':'Loading history...';
      return;
    }
    if(tab==='top'){
      const items=rankings(rounds,filters.sort,filters.period);
      $('#bets').replaceChildren(items.length?topCards(items,fmt,color):'No results for this period');
      return;
    }
    list.sort((a,b)=>b.amount-a.amount);
  }
  if(tab==='all'){
    $('aside .faces').innerHTML=list.slice(0,3).map(b=>'<img alt="" src="/flight/'+b.avatar+'.png">').join('');
  }
  $('#bets').innerHTML=list.map(b=>`<div class="row ${b.win?'won':''} ${b.mine?'mine':''}">
    <span><img src="/flight/${b.mine?Number(document.documentElement.dataset.avatar):b.avatar}.png" alt="">${b.name}${b.sim?'<small>Sim</small>':''}</span><span>${fmt(b.amount)}</span>
    <span style="color:${color(b.x)}">${b.win?b.x.toFixed(2)+'x':''}</span><span>${b.win?fmt(b.win):''}</span></div>`).join('')||'<p>Waiting for results…</p>';
}
function history(){
  return rounds.map(({result:x})=>'<b style="color:'+color(x)+'">'+x.toFixed(2)+'x</b>').join('')||(historyError?'History unavailable':loaded?'No completed rounds yet':'Loading history...');
}
function update(){
  $('#balance').textContent=fmt(game.balance);
  panels.forEach(render=>render());
  rows();
}
let state='',rendered=0;
const plane=$('#plane'),line=$('#line'),area=$('#area'),mult=$('#mult');
function draw(now){
  game.tick(now);
  if((game.phase!=='ended'&&game.fair.result===Infinity)||
    (game.phase==='ended'&&!game.nextFair&&now-game.time>=2500))prepare(now);
  if(game.phase==='flying')for(const p of game.pads){
    const bet=p.bet;
    if(!bet?.target||bet.win||bet.pendingCashout||bet.autoPending||game.x<bet.target)continue;
    bet.autoPending=true;
    submitPanel(game,p,api).then(toast).catch(()=>{ /* Final server receipt reconciles the bet. */ });
  }
  const elapsed=now-game.time;
  const waiting=game.phase==='waiting',ended=game.phase==='ended';
  audio.update(game.phase,Math.ceil((wait-elapsed)/1000));
  if(state!==game.phase){
    state=game.phase;
    $('.sky').dataset.phase=state;
    $('#caption').textContent=ended?'FLEW AWAY!':'';
    $('#history').innerHTML=history();

    if(ended)finishRound();
    rendered=0;
  }
  if(game.message){toast(game.message);game.message='';}
  if(now-rendered>=50||!rendered){
    update();
    rendered=now;
    if(waiting)$('#seconds').textContent=Math.max(0,Math.ceil((wait-elapsed)/1000));
    else mult.textContent=game.x.toFixed(2)+'x';
  }
  if(waiting)$('#timer i').style.transform='scaleX('+Math.max(0,1-elapsed/wait)+')';
  const t=waiting?0:ended?Math.log(game.x)*9:elapsed/1000;
  const u=1-Math.exp(-t/4.2);
  const x=22+830*u,y=391-305*u*u+Math.sin(t*1.25)*32*u**4;
  const d='M22 391 Q'+((22+x)/2)+' 391 '+x+' '+y;
  line.setAttribute('d',d);
  area.setAttribute('d',d+' V391 H22 Z');
  const fly=ended?Math.min(1,elapsed/440):0;
  plane.style.left=(x/10+fly*105)+'%';
  plane.style.bottom=((400-y)/4+fly*52)+'%';
  plane.style.transform='translate(-15%,12%) rotate('+(-6-19*u)+'deg)';
}

document.querySelectorAll('#top nav button').forEach(b=>b.onclick=()=>{
  const nav=b.parentElement;
  nav.querySelector('.on').classList.remove('on');
  b.classList.add('on');
  filters[nav.dataset.filter]=b.dataset.value;
  $('#bets').scrollTop=0;
  rows();
});
document.querySelectorAll('aside button[data-tab]').forEach(b=>b.onclick=()=>{
  $('aside button[data-tab].on').classList.remove('on');
  b.classList.add('on');tab=b.dataset.tab;$('#bets').scrollTop=0;rows();
});
function modal(rounds){
  $('#menu-detail').hidden=true;
  $('#guide').hidden=rounds;
  $('#rounds').hidden=!rounds;
  $('#rounds div').innerHTML=history();
  $('dialog').showModal();
}
$('#more').onclick=()=>modal(true);
$('.close').onclick=()=>$('dialog').close();
if(window.__aviatorState.history)receive(window.__aviatorState.history);
else refreshHistory();
setInterval(()=>{if(!document.hidden)refreshHistory();},12000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshHistory();});
$('#reset').onclick=()=>location.reload();
$('#back').onclick=e=>{
  if(document.referrer&&new URL(document.referrer).origin===location.origin&&window.history.length>1){
    e.preventDefault();window.history.back();
  }
};

function frame(now){
  requestAnimationFrame(frame);
  draw(now);
}
requestAnimationFrame(frame);
