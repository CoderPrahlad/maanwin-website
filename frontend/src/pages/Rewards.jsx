import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Loading,Panel,useRemote,errorText,coins,when} from '../components/Member';
import client from '../api/client';
import useWallet from '../store/walletStore';
import './Rewards.css';
import wheelDefaults from '../../../shared/wheel.json';

const art=name=>'/images/rewards/'+name+'.webp';
const tiers=['silver','gold','diamond','special'];
const prizeLabel=amount=>amount?'₹'+amount.toLocaleString('en-US'):'Silver Spin ×1';

import {useSite} from '../components/Site';
function Daily({state,show}){
  const {site}=useSite();
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const data=state.data;
  async function claim(){
    setBusy(true);
    try{
      const result=await client.post('/club/checkin/claim',{day:data.day});
      setMessage('₹'+coins(result.data.amount)+' added to your bonus balance.');
      useWallet.getState().reload();
    }catch(e){setMessage(errorText(e))}
    finally{await state.reload();setBusy(false)}
  }
  return <div className="daily-body">
    <div className="daily-banner">
      <img src={site.logo||"/images/maanwin/logo.webp"} alt={site.title}/>
      CHECK IN DAILY<br/>DEPOSIT DAILY<br/><em>EARN MORE!</em>
      <img loading="lazy" decoding="async" src={art('daily-checkin-chest-open')} alt=""/>
    </div>
    <div className="daily-status">🔔 {data?.disabled?'Check-in unavailable':data?'Today’s deposits ₹'+coins(data.deposited):'Checking deposits…'}
      <button onClick={()=>show('Rules')}>Rules</button></div>
    <Loading state={state}/>
    {data&&<>
      <div className="daily-progress">Checked in for <b>{data.count}</b> days. {data.count===data.days.length?'All available rewards claimed.':data.claimed?'Come back tomorrow.':'Claim once per day (IST).'}</div>
      <p role="status">{message}</p>
      {data.days.map(({reward,minimum},i)=>{
        const current=i===data.count&&!data.claimed&&!data.disabled;
        return <div className="daily-row" key={i} data-current={current}>
          <img loading="lazy" decoding="async" src={art('daily-checkin-coins')} alt=""/>
          <div>Day {i+1} reward <strong>₹{coins(reward)}</strong>
            <small>Deposit <b>₹{minimum}</b> today</small></div>
          {current?data.eligible?<button disabled={busy} onClick={claim}>{busy?'…':'Claim'}</button>
            :<Link to="/wallet">Deposit</Link>:<button disabled>{i<data.count?'Claimed':'Locked'}</button>}
        </div>
      })}
      <small>Non-withdrawable bonus. Only confirmed deposits count.</small>
    </>}
  </div>;
}

function Wheel({state,show}){
  const [tier,setTier]=useState('silver');
  const [turn,setTurn]=useState(0);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const {deposited:total=0,remaining=0,steps=wheelDefaults.steps,prizes=wheelDefaults.prizes,day,used,disabled}=state.error?{}:state.data||{};
  const maximum=prizeLabel(Math.max(...prizes));
  const next=steps.find(([minimum])=>minimum>total);
  async function spin(){
    if(busy||!remaining)return;
    setBusy(true);
    setMessage('');
    try{
      const {data}=await client.post('/club/wheel/spin',{day,used});
      setTurn(previous=>Math.ceil(previous/360)*360+1440-data.index*45-22.5);
      await new Promise(resolve=>setTimeout(resolve,3000));
      setMessage(data.amount?'₹'+coins(data.amount)+' added to your main wallet.':'You won an extra spin!');
      useWallet.getState().reload();
    }catch(e){setMessage(errorText(e))}
    finally{await state.reload();setBusy(false)}
  }
  return <div className={'wheel-body '+tier}>
    <div className="wheel-intro">
      <div><button onClick={()=>show('History')}>History</button>{remaining} {remaining===1?"spin":"spins"} available<button onClick={()=>show('Rules')}>Rules</button></div>
      <h2>Reward up to <b>{maximum}</b></h2>
      <p>Complete the deposit task to participate in the wheel spin activity and win up to <b>{maximum}</b></p>
      {!disabled&&next&&<Link className="try-wheel" to="/wallet">Deposit now</Link>}
    </div>
    <div className="wheel-tabs">{tiers.map(t=><button key={t} disabled={t==='special'} aria-pressed={tier===t}
      aria-label={t} onClick={()=>setTier(t)}><img loading="lazy" decoding="async" src={art(t+'_icon')} alt=""/>{t==='special'?<>Special<br/>Wheel</>:<>Up to<br/>{maximum}</>}</button>)}</div>
    <div className="wheel-stage">
      {state.error?<button onClick={state.reload}>Couldn’t check deposits · Retry</button>:
        <p>{disabled?'Wheel unavailable':next?'Deposit ₹'+(next[0]-total).toLocaleString('en-IN')+' to get '+next[1]+' spin'+(next[1]>1?'s':''):'All daily milestones reached'}</p>}
      <div className="wheel-steps">{steps.map(([n,count])=><div key={n}>
        <img loading="lazy" decoding="async" src={art(tier+'_icon')} alt="" style={{filter:total>=n?'none':'grayscale(1)'}}/>
        ₹{coins(n).split('.')[0]}<br/><span>+{count} Spin{count>1?'s':''}</span></div>)}</div>
      <div className="wheel-face">
        <div className="wheel-disc" style={{transform:'rotate('+turn+'deg)'}}>
          {prizes.map((amount,i)=><div className="wheel-slice" key={i} style={{transform:'rotate('+(i*45+22.5)+'deg)'}}>
            {amount?prizeLabel(amount):<>Silver Spin<br/>×1</>}<img loading="lazy" decoding="async" src={art(amount?'daily-checkin-coins':'silver_icon')} alt=""/>
          </div>)}
        </div>
        <img loading="lazy" decoding="async" src={art(tier)} alt=""/>
        <button disabled={busy||!remaining||!!state.error} onClick={spin}>{busy?'…':'GO'}<small>{remaining} spin{remaining===1?'':'s'}</small></button>
      </div>
      <div role="status">{message||'Winnings go to your main wallet.'}</div>
    </div>
  </div>;
}

export default function Rewards({wheel}){
  const state=useRemote(wheel?'/club/wheel':'/club/checkin',20000);
  const [panel,show]=useState('');
  return <div className="reward-page">
    <header><Link to="/" aria-label="Home">‹</Link>{wheel?'Deposit Wheel':'Daily Check-in Rewards'}</header>
    {wheel?<Wheel state={state} show={show}/>:<Daily state={state} show={show}/>}
    {panel&&<Panel title={panel} onClose={()=>show('')}>
      <p>{wheel?panel==='History'?state.data?.history?.length?
        state.data.history.map(({amount,playedAt},i)=><span key={i}>{when(playedAt)} · {prizeLabel(amount)}<br/></span>):'No spins today.':
        <>Confirmed deposits add up daily. Each milestone awards spins once across all colours. Unused spins expire at midnight IST. Cash goes to your main wallet. Silver Spin replaces the spin you used. Chances per spin
          {state.data?.prizes.map((amount,i)=><span key={i}><br/>{prizeLabel(amount)} · {state.data.weights[i]/10000}%</span>)}</>:
        'Confirmed deposits are added up each day from midnight IST. Reach the day’s target and claim before midnight. One claim per day. Progress pauses on missed days. Four rewards are available once per account. Bonus credit cannot be withdrawn.'}</p>
    </Panel>}
  </div>;
}
