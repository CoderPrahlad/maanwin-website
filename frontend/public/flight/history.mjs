const istDate=ms=>new Date(ms+19800000).toISOString().slice(0,10);
export function rankings(rounds,sort,period,now=Date.now()){
  const prefix=istDate(now).slice(0,{day:10,month:7,year:4}[period]);
  const selected=rounds.filter(r=>istDate(r.at).startsWith(prefix));
  if(sort==='rounds')return selected.sort((a,b)=>b.result-a.result);
  return selected.flatMap(r=>r.players.filter(p=>p.win>0).map(p=>({
    ...p,id:r.id,at:r.at,result:r.result
  }))).sort((a,b)=>b[sort]-a[sort]||b.id-a.id).slice(0,50);
}

export function roundReport(game){
  return {
    key:game.fair?.key??Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join(''),
    result:game.x,
    bets:game.bets.filter(b=>b.mine&&b.betId).map(b=>b.betId),
    simulated:game.bets.filter(b=>!b.mine).map(({name,avatar,amount,x})=>({name,avatar,amount,x:x||null}))
  };
}

export function topCards(items,fmt,color){
  const fragment=document.createDocumentFragment();
  for(const item of items){
    const card=document.createElement('details');
    card.className='top-card';
    const summary=document.createElement('summary');
    const date=istDate(item.at).split('-').reverse().join('.');
    const title=document.createElement('b');
    if(item.players){
      title.textContent='Round #'+item.id;
    }else{
      const img=document.createElement('img');
      img.src='/flight/'+item.avatar+'.png';
      img.alt='';
      title.append(img,item.name+(item.sim?' · Sim':''));
    }
    const stamp=document.createElement('small');
    stamp.textContent=date;
    summary.append(title,stamp);
    const grid=document.createElement('div');
    const field=(label,value,tint)=>{
      const text=document.createElement('span'),valueEl=document.createElement('b');
      text.textContent=label;
      valueEl.textContent=value;
      if(tint)valueEl.style.color=tint;
      grid.append(text,valueEl);
    };
    if(item.players){
      field('Bets',item.players.length);
      field('Round max',item.result.toFixed(2)+'x',color(item.result));
    }else{
      field('Bet INR',fmt(item.amount));
      field('Result',item.x.toFixed(2)+'x',color(item.x));
      field('Win INR',fmt(item.win));
      field('Round max',item.result.toFixed(2)+'x',color(item.result));
    }
    summary.append(grid);
    const details=document.createElement('p');
    details.textContent='Round #'+item.id+' · '+new Date(item.at).toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata'})+' IST';
    card.append(summary,details);
    fragment.append(card);
  }
  return fragment;
}
