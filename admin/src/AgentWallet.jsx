import {useEffect,useState,useRef} from 'react';
import {api} from './api';
import {timestampIST} from '../../shared/ist.mjs';
import './AgentWallet.css';

const money=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'});
const format=n=>money.format(Number(n));
const registerUrl=(import.meta.env.VITE_KHELV_WEBSITE_URL || window.location.origin).replace(/\/$/,'')+'/register';

function ShareLink({url,label}){
  const [copied,setCopied]=useState(false);
  return <div className="aw-link">
    <input readOnly aria-label={label} value={url} onFocus={e=>e.target.select()}/>
    <button type="button" onClick={async()=>{
      try {await navigator.clipboard.writeText(url);setCopied(true);}
      catch {window.prompt('Copy this link',url);}
    }}>{copied?'Copied':label}</button>
  </div>;
}

export default function AgentWallet({agent,admin,onLogout,onClose}){
  const funding=!!agent;
  const base=funding?'/agents/'+agent.id:'/agent';
  const [data,setData]=useState(null);
  const [error,setError]=useState('');
  const [receipt,setReceipt]=useState('');
  const [activation,setActivation]=useState(null);
  const [busy,setBusy]=useState(false);
  const [reload,refresh]=useState(0);
  const request=useRef(null);
  const lock=useRef(false);
  useEffect(()=>{
    let active=true;
    api(base+'/wallet').then(result=>{if(active)setData(result);})
      .catch(err=>{if(active)setError(err.message);});
    return ()=>{active=false;};
  },[base,reload]);

  async function submit(e,create){
    e.preventDefault();
    if(lock.current)return;
    const form=e.currentTarget;
    const body=Object.fromEntries(new FormData(form));
    setError('');setReceipt('');
    if(!create){
      body.amount=Number(body.amount);
      if(!funding && body.amount>Number(data.balance))return setError('Insufficient agent balance.');
      const target=funding?agent.email:body.recipient;
      if(!window.crypto?.randomUUID)return setError('Open the secure HTTPS site to transfer funds.');
      if(!window.confirm('Transfer '+format(body.amount)+' to '+target+'?'))return;
      const intent=JSON.stringify(body);
      if(request.current?.intent!==intent)request.current={intent,key:crypto.randomUUID()};
      body.key=request.current.key;
    }
    lock.current=true;
    setBusy(true);
    try{
      const path=create?'/players':funding?'/allocate':'/transfer';
      const result=await api(base+path,{method:'POST',body});
      if(create)setActivation(result);
      else {
        request.current=null;
        setData(prev=>({...prev,balance:result.balance}));
        setReceipt((result.duplicate?'Already recorded. ':'Transferred ' + format(body.amount)+'. ')+'Balance '+format(result.balance));
      }
      form.reset();
      refresh(i=>i+1);
    }catch(err){
      setError(!create&&(!err.status||err.status>=500)?'Transfer status unknown. Check history before retrying the same transfer.':err.message);
    }finally{lock.current=false;setBusy(false);}
  }

  return <main className="agent-wallet">
    <header><div><small>{funding?'FUND AGENT':'AGENT WALLET'}</small>
      <h1>{(agent||admin).name}</h1><span>{(agent||admin).email}</span></div>
      <button disabled={busy} onClick={funding?onClose:onLogout}>{funding?'Back':'Log out'}</button>
    </header>
    {error&&<div role="alert">{error} <button disabled={busy} onClick={()=>{setError('');refresh(i=>i+1);}}>Refresh</button></div>}
    {!data&&!error&&<p role="status">Loading wallet...</p>}
    {data&&<>
      <section className="aw-balance">
        <span>Available INR balance</span>
        <strong>{format(data.balance)}</strong>
        <button disabled={busy} onClick={()=>refresh(i=>i+1)}>Refresh</button>
      </section>
      <section>
        <h2>{funding?'Allocate INR to agent':'Send INR to a player'}</h2>
        {funding&&<p>This creates an INR allocation. No bank account or personal wallet is debited.</p>}
        {!data.enabled?<p>Real-money transfers are disabled.</p>:<form onSubmit={e=>submit(e,false)}>
          {!funding&&<label>Linked player
            <select name="recipient" defaultValue="" required>
              <option value="" disabled>Select player ID</option>
              {data.players.map(p=><option key={p.public_id} value={p.public_id} disabled={!!Number(p.pending)}>
                {p.public_id} / ****{p.suffix}{Number(p.pending)?' (pending)':''}
              </option>)}
            </select>
          </label>}
          <label>Amount (INR)<input type="number" name="amount" step="0.01" min="0.01" max={funding?1000000:Math.min(1000000,Number(data.balance))} required placeholder="0.00"/></label>
          <button className="aw-primary" disabled={busy||(!funding&&!data.players.some(p=>!Number(p.pending)))}>{funding?'Allocate funds':'Send to wallet'}</button>
        </form>}
        {receipt&&<p role="status">{receipt}</p>}
      </section>
      {!funding&&<section>
        <h2>Invite code <b>{data.invite_code}</b></h2>
        <ShareLink url={registerUrl+'?ref='+data.invite_code} label="Copy invite"/>
        <h2>Create a player ID</h2>
        <form onSubmit={e=>submit(e,true)}>
          <label>Mobile number<input required name="phone" type="tel" pattern="[6-9][0-9]{9}" maxLength={10} placeholder="10-digit phone number"/></label>
          <button disabled={busy}>Create ID / renew link</button>
        </form>
        <p>The player sets their password before receiving funds. Renewing a pending link invalidates the previous link.</p>
        {activation&&<div role="status"><b>Player {activation.player}</b> &middot; Share privately
          <ShareLink key={activation.code} label="Copy activation" url={registerUrl+'#activate='+activation.code}/>
        </div>}
      </section>}
      <section>
        <h2>Recent transfers</h2>
        {!data.history.length&&<p>No transfers yet.</p>}
        {data.history.map(row=><div className="aw-row" key={row.id}>
          <div>{row.recipient||'Super Admin allocation'}<small>{timestampIST(row.created_at)} IST</small></div>
          <div>{row.recipient?'-':'+'}{format(row.amount)}<small>Balance {format(row.balance_after)}</small></div>
        </div>)}
      </section>
    </>}
  </main>;
}
