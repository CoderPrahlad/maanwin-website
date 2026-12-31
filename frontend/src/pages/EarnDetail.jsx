import {Artwork} from '../components/Artwork';
import {useLayoutEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {Copy,Loading,coins,when,useRemote,errorText} from '../components/Member';
import client from '../api/client';
import useWallet from '../store/walletStore';

function Records({rows=[]}){
  return rows.length?rows.map(({amount,created_at},i)=>
    <div className="earn-entry" key={i}><time>{when(created_at)}</time><b>+₹{coins(amount)}</b></div>
  ):<p>No records yet.</p>;
}

function Gifts(){
  const gifts=useRemote('/club/gifts');
  const [code,setCode]=useState('');
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  async function redeem(event){
    event.preventDefault();
    if(busy||!code.trim())return;
    setBusy(true);
    try{
      const {data}=await client.post('/club/gifts',{code:code.trim()});
      setMessage('₹'+coins(data.amount)+' added to your bonus balance.');
      setCode('');
      useWallet.getState().reload();
      await gifts.reload();
    }catch(e){setMessage(errorText(e))}
    finally{setBusy(false)}
  }
  return <>
    <form onSubmit={redeem}>
      <img className="earn-gift" alt="" src="/images/login-bonus/regBoxOpen.webp"/>
      <label htmlFor="gift-code">Enter Gift Code</label>
      <input id="gift-code" placeholder="Gift code" value={code} maxLength={40} required onChange={e=>setCode(e.target.value)}/>
      <button className="earn-invite" disabled={busy||!code.trim()||!gifts.data?.enabled}>{busy?'Checking…':'Redeem'}</button>
      <p role="status">{message||(gifts.data?.enabled===false?'Redemption unavailable for this account.':'One claim per code. Rewards go to your bonus balance.')}</p>
      <Link to="/account?view=Support">Customer service</Link>
    </form>
    <section><h2>Redemption history</h2><Loading state={gifts}/>{gifts.data&&<Records rows={gifts.data.records}/>}</section>
  </>;
}

import {useSite} from '../components/Site';
function Invite({code}){
  const {site}=useSite();
  const url=window.location.origin+'/register?ref='+encodeURIComponent(code);
  async function share(){
    try{await navigator.share({title:'Join '+site.title,url})}
    catch(e){if(e.name!=='AbortError')window.prompt('Copy link',url)}
  }
  return <section>
    <h2>Invite friends</h2>
    <p>Friends can register with your link or enter your invite code.</p>
    <Copy className="earn-entry" text={code}>Invite Code <b>{code}</b></Copy>
    <p>{url}</p>
    <Copy className="earn-invite" text={url}>Copy invitation link</Copy>
    {navigator.share&&<button className="earn-entry" onClick={share}>Share invitation ↗</button>}
  </section>;
}

export default function EarnDetail({title,account,state,open}){
  const [search,setSearch]=useState('');
  useLayoutEffect(()=>{
    // Chrome can return a Promise, which React would treat as effect cleanup.
    window.scrollTo(0,0);
  },[]);
  const data=state.data;
  const code=account.data?.referral_code;
  if(title==='Agent Partner')return <AgentPartner account={account} state={state} open={open}/>;
  const invite=['Invitation link','Invite Code'].includes(title);
  const members=(data?.refs||[]).filter(row=>
    (title!=='New Invitees'||new Date(row.created_at)>=new Date(data.today))&&
    String(row.public_id).toLowerCase().includes(search.trim().toLowerCase()));
  return <div className="earn-page earn-detail">
    <header><Link to="/promotion" aria-label="Back to Earn"/>{title}</header>
    {title==='Gift Code'&&<Gifts/>}
    {invite&&<Loading state={account}/>}
    {(['Commission Details','Invitees Overview','New Invitees'].includes(title))&&<Loading state={state}/>}
    {invite&&code&&<Invite code={code}/>}
    {title==='Commission Details'&&data&&<section>
      <h2>Referral credits · IST</h2><Records rows={data.credits}/>
    </section>}
    {['Invitees Overview','New Invitees'].includes(title)&&data&&<section>
      <h2>{title==='New Invitees'?'Registered today · IST':'Direct invitees'} ({members.length})</h2>
      <input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by member ID" aria-label="Search by member ID"/>
      {members.length?members.map(row=><div key={row.id} className="earn-entry"><b>{row.public_id}</b><time>{when(row.created_at)}</time></div>):<p>No matching invitees.</p>}
    </section>}
    {title==='Rebate Ratio'&&<section>
      <h2>Direct referral reward</h2>
      <div className="earn-entry">Eligible registration <b>₹15</b></div>
      <p>New members must register using your code or invitation link. Eligible direct referrals earn a fixed cash reward. Team registrations do not earn a percentage rebate.</p>
      <p>Self-referrals are excluded. Daily counts reset at midnight IST.</p>
      <button className="earn-invite" onClick={()=>open('Invitation link')}>Invite friends</button>
      <button className="earn-entry" onClick={()=>open('Invitees Overview')}>View team <span>›</span></button>
      <button className="earn-entry" onClick={()=>open('Commission Details')}>Commission Details <span>›</span></button>
    </section>}
    {title==='Invitation Rules'&&<div className="earn-rules">
      <Artwork loading="lazy" decoding="async" slot="rules" alt="Referral system poster showing a six-level team, invitation methods and commission conditions"/>
      <p>Current reward: ₹15 per eligible direct referral. The six-level plan and deposit commissions in the poster are inactive.</p>
    </div>}
  </div>;
}

const partnerLevels=[
  [200,500,1000,28],[500,1000,2500,58],[1000,2500,5000,98],
  [2500,5000,12500,158],[5000,null,25000,288]
];

function AgentPartner({account,state,open}){
  const code=account.data?.referral_code;
  const {refs,commission}=state.data||{};
  const effective=refs?.filter(row=>Number(row.rewarded)===1).length;
  return <div className="earn-page partner-page">
    <div className="partner-top">
      <header><Link to="/promotion" aria-label="Back to Earn"/>Agent Partner
        <button aria-label="Commission history" onClick={()=>open('Commission Details')}>
          <img loading="lazy" decoding="async" src="/images/earn/history.svg" alt=""/>
        </button>
      </header>
      <div className="partner-intro">Invite 1 friend, earn <b>₹15.00</b></div>
      <div className="partner-stat">Invited <b>{refs?.length??'—'}</b></div>
      <div className="partner-stat" title="Invites with credited rewards">Effect <b>{effective??'—'}</b></div>
      <div className="partner-stat">Total Earned <b>{commission?'₹'+coins(commission.total):'—'}</b></div>
    </div>
    <Loading state={state}/>
    <Loading state={account}/>
    <button disabled={!code} className="earn-invite" onClick={()=>open('Invitation link')}>INVITE FRIENDS TO GET MONEY</button>
    <div className="partner-body">
      <h2><img loading="lazy" decoding="async" src="/images/earn/1.svg" alt=""/>Invite Code</h2>
      {code?<Copy className="partner-copy" text={code}><span>{code}</span></Copy>:<p>Invite code unavailable</p>}
      <section>
        <h2><img loading="lazy" decoding="async" src="/images/earn/rules.svg" alt=""/>Rules</h2>
        <p>Eligible direct referrals earn ₹15 each. Effect counts rewarded invites.</p>
        <h3>7-day bonus plan · Inactive</h3>
        <p>These first deposit and turnover levels are for reference only.</p>
        <table>
          <thead><tr><th colSpan="2">When Player A</th><th>Bonus</th></tr></thead>
          <tbody>{partnerLevels.map(([min,max,turnover,bonus],i)=><tr key={min}>
            {i===0&&<td rowSpan={partnerLevels.length}>1st deposit</td>}
            <td>{max?min+' ≤ Amount < '+max:'Amount ≥ '+min}<br/>and Turnover ≥ {turnover}</td>
            <td>₹{coins(bonus)}</td>
          </tr>)}</tbody>
        </table>
        <Link to="/account?view=Support">Contact agent support ›</Link>
      </section>
    </div>
  </div>;
}
