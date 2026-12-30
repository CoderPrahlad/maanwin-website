import {useState,useRef} from 'react';
import EarnDetail from './EarnDetail';
import {Link,useSearchParams} from 'react-router-dom';
import {Published} from '../components/Site';
import {coins,Copy,Loading,useRemote} from '../components/Member';
import './Earn.css';

const menu=['Agent Partner','Invite Code','Commission Details','Invitees Overview','New Invitees','Invitation Rules','Rebate Ratio','Gift Code'];

export default function Promotion(){
  const account=useRemote('/auth/me');
  const state=useRemote('/club/invitations',15000);
  const [params,setParams]=useSearchParams();
  const panel=params.get('view');
  const open=view=>setParams({view});
  const [slide,setSlide]=useState(1);
  const touch=useRef(null);
  const code=account.data?.referral_code;
  const data=state.data;
  const invited=data?.refs||[];
  const team=Number(data?.team||0);
  const recent=invited.filter(row=>new Date(row.created_at)>=new Date(data?.today));
  const money=key=>data?.commission?'₹'+coins(data.commission[key]):'—';
  const count=value=>data?value:'—';
  if([...menu,'Invitation link'].includes(panel))return <EarnDetail key={panel} title={panel} account={account} state={state} open={open}/>;
  return <div className="earn-page">
    <header><Link to="/" aria-label="Home"/>Earn</header>
    {account.error&&<Loading state={account}/>}
    {state.error&&<Loading state={state}/>}
    <div className="earn-hero">Yesterday's commission<strong>{money('yesterday')}</strong></div>
    <section className="earn-stats" aria-label="Invitation statistics"
      onTouchStart={e=>touch.current=e.touches[0].clientX}
      onTouchEnd={e=>{
        const dx=e.changedTouches[0].clientX-touch.current;
        if(Math.abs(dx)>35)setSlide(dx<0?1:0);
      }}>
      {slide===1?<div>
        <span><b>{money('week')}</b>This Week</span>
        <span><b>{money('total')}</b>total commission</span>
      </div>:<div>
        <span><b>{count(recent.length)}</b>New today</span>
        <span><b>{count(invited.length+team)}</b>Total invitees</span>
      </div>}
      <div>
        <span><strong>{count(invited.length)}</strong>Direct Invitees</span>
        <span><strong>{count(team)}</strong>Team Invitees</span>
      </div>
    </section>
    <div className="earn-dots">{['Invitations','Commission'].map((label,i)=>
      <button key={label} aria-label={label} aria-pressed={slide===i} onClick={()=>setSlide(i)}/>)}</div>
    <button className="earn-invite" disabled={!code} onClick={()=>open('Invitation link')}>INVITE FRIENDS TO GET MONEY</button>
    <section className="earn-menu">{menu.map((title,i)=>{
      const label=<><img loading="lazy" decoding="async" src={'/images/earn/'+i+'.svg'} alt=""/><span>{title}</span></>;
      if(i===1&&code)return <Copy key={title} text={code} className="earn-row">{label}<small>{code}</small></Copy>;
      return <button key={title} className="earn-row" disabled={i===1} onClick={()=>open(title)}>{label}<i/></button>;
    })}</section>
    <Published section="promotions"/>
  </div>;
}
