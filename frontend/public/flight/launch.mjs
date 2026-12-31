fetch('/api/games/site').then(response=>response.json()).then(({site})=>{
  if(site?.title) document.title='Aviator · '+site.title;
}).catch(()=>{});
let auth = null;
try {
  auth = JSON.parse(localStorage.getItem('khelv-auth'));
} catch {}
const token = auth?.state?.accessToken || auth?.accessToken;
if (!token) {
  location.replace('/login');
  throw new Error('Sign in required');
}

history.replaceState(null, '', '/games/aviator/play/session/launch');

async function aviatorRequest(path, options = {}) {
  const response = await fetch('/api/aviator/' + path, {
    signal:AbortSignal.timeout(15000),
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + token,
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) {
    location.replace('/login');
  }
  if (!response.ok) throw new Error(response.status===403?'Real wallet play is unavailable for this account or server.':data.error || 'Aviator request failed.');
  return data;
}

window.__aviatorApi = {
  commit:()=>aviatorRequest('fair/commit',{method:'POST'}),
  start:({key,client})=>aviatorRequest('fair/start',{method:'POST',body:JSON.stringify({key,client})}),
  outcome:key=>aviatorRequest('fair/outcome/'+key,{signal:AbortSignal.timeout(22000)}),
  proofs:()=>aviatorRequest('fair/proofs'),
  history: after => aviatorRequest('history?after='+(after||0)),
  saveRound: round => aviatorRequest('history',{method:'POST',body:JSON.stringify(round)}),
  myBets: () => aviatorRequest('my-bets'),
  state: () => aviatorRequest('state'),
  bet: betId => (amount,key,target) => aviatorRequest('bet', { method: 'POST', body: JSON.stringify({ betId, amount,key,target }) }),
  cancel: betId => aviatorRequest('cancel', { method: 'POST', body: JSON.stringify({ betId }) }),
  cashout: betId => aviatorRequest('cashout', { method: 'POST', body: JSON.stringify({ betId }) })
};

const screen = document.querySelector('#launch');
try {
  window.__aviatorState = await window.__aviatorApi.state();
  window.__aviatorState.history=await window.__aviatorApi.history().catch(()=>null);
  await import('./game.mjs');
  document.body.classList.remove('launching');
  screen.remove();
} catch (error) {
  console.error('Aviator launch failed',error);
  screen.querySelector('span').textContent=error.message || 'Could not load the game. Please refresh.';
  screen.querySelector('a').hidden=false;
}
