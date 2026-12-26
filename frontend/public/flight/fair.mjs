const hex=bytes=>Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(10)));
async function hash(text){
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))));
}
export async function verify(row,pin){
  const {serverSeed,clientSeed,roundKey,commitment,result}=row;
  const digest=await hash([serverSeed,clientSeed,roundKey].join(':'));
  const u=parseInt(digest.slice(0,13),16)/2**52;
  const x=Math.min(100,Math.floor(100/Math.max(.001,u))/100);
  return await hash(serverSeed)===commitment && x===Number(result)
    && (!pin||(pin.commit===commitment&&pin.client===clientSeed&&pin.result===x));
}
export function settings(api,user){
  const storage='aviator-fair-v1-'+user;
  let manual='',pins={},candidate=random(),refresh=()=>{};
  try{
    const saved=JSON.parse(localStorage.getItem(storage));
    if(saved?.manual&&/^[A-Za-z0-9_-]{1,64}$/.test(saved.manual))manual=saved.manual;
    pins=saved?.pins||{};
  }catch{}
  function save(){
    try{localStorage.setItem(storage,JSON.stringify({manual,pins}));}catch{}
  }
  function activate(round){
    round.client=manual||candidate;
    candidate=random();
    refresh(round);
  }
  function record(round){
    pins[round.key]={client:round.client,commit:round.commit,result:round.result};
    pins=Object.fromEntries(Object.entries(pins).slice(-50));
    save();
  }
  function show(body,round){
    body.className='fair';
    body.innerHTML=`
      <details><summary>What is Provably Fair?</summary>
      The server commits to SHA-256(server seed) before takeoff. Each flight uses your client seed. Other players are simulated.
      Hash serverSeed:clientSeed:roundKey as UTF-8 with SHA-256. Divide the first 13 hex digits as an integer by 2⁵² to get u.
      Result = min(100, floor(100 / max(0.001, u)) / 100). This checks the multiplier only, not payouts.</details>
      <section><strong>Client (your) seed</strong>
      <div>Current round · <code data-current></code></div>
      <div>Choose a seed for the next round. Avoid personal information.</div>
      <label><input type="radio" name="seed" value="random"> Random on every new game
        <code data-random></code><button type="button" data-copy="random">Copy</button></label>
      <form><label><input type="radio" name="seed" value="manual"> Enter manually</label>
        <input aria-label="Manual seed" maxlength="64" placeholder="Enter seed" autocomplete="off">
        <button type="submit">Change</button></form>
      <output role="status"></output></section>
      <section><strong>Server seed SHA-256</strong>
      <div class="hash"><code data-hash></code><button data-copy="hash">Copy</button></div></section>
      <details class="proofs"><summary>Verify my completed rounds</summary><div></div></details>`;
    const $=q=>body.querySelector(q),input=$('input[maxlength]'),status=$('output');
    input.value=manual;
    const auto=$('[value=random]'),custom=$('[value=manual]');
    auto.checked=!manual;
    custom.checked=!!manual;
    refresh=current=>{
      if(!body.isConnected)return;
      $('[data-current]').textContent=current.client;
      $('[data-hash]').textContent=current.commit;
      $('[data-random]').textContent=candidate;
      status.textContent=manual?'Next round · '+manual:'Next round · Random';
    };
    refresh(round);
    auto.onchange=()=>{manual='';save();status.textContent='Next round · Random';};
    custom.onchange=()=>{input.focus();status.textContent='Press Change to apply.';};
    input.oninput=()=>{custom.checked=true;status.textContent='Press Change to apply.';};
    $('form').onsubmit=e=>{
      e.preventDefault();
      if(!/^[A-Za-z0-9_-]{1,64}$/.test(input.value)){
        status.textContent='Use 1–64 letters, numbers, underscores or hyphens.';
        return;
      }
      custom.checked=true;
      manual=input.value;
      save();
      status.textContent='Next round · '+manual;
    };
    for(const button of body.querySelectorAll('[data-copy]'))button.onclick=async e=>{
      e.preventDefault();
      try{await navigator.clipboard.writeText($('[data-'+button.dataset.copy+']').textContent);button.textContent='Copied';}
      catch{button.textContent='Select text to copy';}
      setTimeout(()=>button.textContent='Copy',1600);
    };
    $('.proofs').ontoggle=async()=>{
      if(!$('.proofs').open)return;
      const list=$('.proofs div');
      list.textContent='Checking…';
      try{
        const {rows}=await api.proofs();
        const entries=await Promise.all(rows.map(async row=>{
          const pin=pins[row.roundKey],ok=await verify(row,pin);
          const item=document.createElement('details'),title=document.createElement('summary'),code=document.createElement('code');
          title.textContent='#'+row.completed+' · '+Number(row.result).toFixed(2)+'x · '+(!ok?'Mismatch':pin?'Verified against this device':'Recalculated only · no local record');
          title.style.color=ok?(pin?'#80dd65':'#eee'):'#ff6578';
          code.textContent=['Round key · '+row.roundKey,'Client · '+row.clientSeed,'Server · '+row.serverSeed,'SHA-256 · '+row.commitment].join('\n');
          item.append(title,code);
          return item;
        }));
        list.replaceChildren(...entries);
        if(!entries.length)list.textContent='No completed rounds yet.';
      }catch{list.textContent='Verification unavailable. Reopen to retry.';}
    };
  }
  return {activate,record,show};
}
