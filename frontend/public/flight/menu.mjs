const $=q=>document.querySelector(q);
const preferences=[
  ['sound','Sound','M2 9h4l5-4v14l-5-4H2z M15 8q4 4 0 8 M18 5q7 7 0 14'],
  ['music','Music','M8 17V6l12-4v14M8 10l12-4M8 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 16a3 3 0 1 1-6 0 3 3 0 1 1 6 0'],
  ['animation','Animation','M10 11Q8 1 12 1t2 10M14 12q11 3 8 7t-10-4M10 12Q0 15 2 19t10-4M14 13a2 2 0 1 1-4 0 2 2 0 1 1 4 0']
];
const links=[
  ['free','Free Bets','M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z','No free bets are available for this game.'],
  ['bets','My Bet History','M2 4v6h6M2 10a10 10 0 1 1 2 9M12 6v7l4 2'],
  ['limits','Game Limits','M2 5h20v14H2z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0','Bet amount: INR 1 to 10,000 per panel. Two bet panels are available.'],
  ['help','How To Play','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3l-1 2M12 17v.2'],
  ['rules','Game Rules','M5 2h16v4H8M5 2v17M19 6v15H3v-4h13v4M9 10h6M9 13h5','This is a local Maan Win game with simulated players. The server clock determines cash out and the flight outcome. Cash out before the flight ends. A successful cash-out includes your stake. A bet still in play when the plane leaves loses its stake.'],
  ['fair','Provably Fair Settings','M12 2l9 4v6q0 6-9 10-9-4-9-10V6z M8 12l3 3 5-6']
];
function icon(path){
  return '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.6"><path d="'+path+'"/></svg>';
}
function read(key){try{return localStorage.getItem(key);}catch{return null;}}
function save(key,value){try{localStorage.setItem(key,value);}catch{}}
export function setupMenu(guide,fair){
  const menu=$('#flight-menu'),detail=$('#menu-detail');
  const id=window.__aviatorState?.publicId;
  $('#player-id').textContent=id||'My account';
  const avatarKey='flight-avatar-'+id;
  function setAvatar(n){
    $('#my-avatar').src='/flight/'+n+'.png';
    document.documentElement.dataset.avatar=n;
  }
  setAvatar(/^[0-6]$/.test(read(avatarKey))?read(avatarKey):0);
  for(const [key,label,path] of preferences){
    const row=document.createElement('label');
    row.innerHTML=icon(path)+label+'<input type="checkbox" role="switch" id="pref-'+key+'">';
    $('#preferences').append(row);
    const control=row.querySelector('input');
    const storageKey=key==='animation'?'flight-animation':'flight-'+key+'-'+id;
    control.checked=read(storageKey)!=='off';
    function apply(){
      if(key==='animation')document.body.classList.toggle('still',!control.checked);
    }
    apply();
    control.addEventListener('change',()=>{
      save(storageKey,control.checked?'on':'off');
      apply();
    });
  }
  for(const [key,label,path] of links){
    const button=document.createElement('button');
    button.dataset.page=key;
    button.innerHTML=icon(path)+label;
    $('#menu-links').append(button);
  }
  menu.onclick=openPage;
  $('#flight-credit button').onclick=openPage;
  async function openPage(event){
    const button=event.target.closest('button[data-page]');
    if(!button)return;
    const key=button.dataset.page;
    if(menu.matches(':popover-open'))menu.hidePopover();
    if(key==='help')return guide();
    $('#guide').hidden=$('#rounds').hidden=true;
    detail.hidden=false;
    const title=document.createElement('h2'),body=document.createElement('div');
    const entry=links.find(row=>row[0]===key);
    title.textContent=entry?.[1]||'Change Avatar';
    detail.replaceChildren(title,body);
    if(key==='fair')fair(body);
    $('dialog').showModal();
    if(key==='fair')return;
    if(key==='avatar'){
      body.className='avatar-picker';
      for(let i=0;i<7;i++){
        const option=document.createElement('button');
        option.innerHTML='<img src="/flight/'+i+'.png" alt="Avatar '+(i+1)+'">';
        option.onclick=()=>{
          setAvatar(i);
          save(avatarKey,i);
          $('dialog').close();
        };
        body.append(option);
      }
    }else if(key==='bets'){
      body.textContent='Loading bets...';
      const verify=document.createElement('button');
      verify.textContent='Verify my completed rounds';
      verify.style.color='#85da69';
      verify.onclick=()=>{
        verify.remove();
        title.textContent='Provably Fair Settings';
        fair(body);
        body.querySelector('.proofs').open=true;
      };
      detail.insertBefore(verify,body);
      try{
        const {bets}=await window.__aviatorApi.myBets();
        if(!verify.isConnected)return;
        body.textContent=bets.length?'Latest 50 bets':'No bets yet.';
        for(const b of bets){
          const item=document.createElement('p');
          const date=new Date(b.created_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'});
          item.textContent=date+' IST | '+b.status+' | INR '+Number(b.stake).toFixed(2)
            +(b.payout?' | '+Number(b.multiplier).toFixed(2)+'x | Won INR '+Number(b.payout).toFixed(2):'');
          body.append(item);
        }
      }catch(error){if(verify.isConnected)body.textContent=error.message;}
    }else body.textContent=entry[3];
  };
}
