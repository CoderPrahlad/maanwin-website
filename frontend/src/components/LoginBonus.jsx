import {useState} from 'react';

import {useRemote} from './Member';
import './LoginBonus.css';

const art='/images/login-bonus/';
const examples=[['200','8.61'],['500','11.48'],['1,000','28.70'],['3,000','71.75'],['5,000','86.10']];

function FlyingCoins(){
  return <div className="bonus-coins">
    {[-16,6,14,-8,20,-19,1,10,-12].map((offset,i)=>
      <i key={i} style={{'--drift':offset+'cqw','--rise':-(12+i*7%12)+'cqw',
        animationDelay:-(i*.23)+'s',animationDuration:(1.45+i%3*.18)+'s'}}/>)}
  </div>;
}

function BonusDetails({amount,dismiss,demo}){
  return <div className="bonus-details">
    <button type="button" className="bonus-close" aria-label="Close bonus details" onClick={()=>dismiss()}>×</button>
    <div className="bonus-wrap">
      {['lid','ribbon_back','coin_left','coin_right','bottom','ribbon_front'].map(part=>
        <img key={part} className={'gift-'+part} src={art+'lucky_box_'+part+'.webp'} alt=""/>)}
      <h2 id="bonus-title">Lucky Bonus</h2>
      <div className="gift-panel">
        <div className={'gift-balance'+(amount.length>9?' long-value':'')}>{demo?'Total Rewards':'Current Bonus'} <strong>{amount}</strong></div>
        <div className="gift-caption">Multiplier preview · Example only</div>
        <div className="gift-rate"><small>Demo</small>UP TO <b>30x</b></div>
        <div className="gift-label">Deposit examples</div>
        <div className="gift-tiers">
          {examples.map(([deposit,reward])=><div key={deposit}>Deposit ₹{deposit}<b>Bonus ₹{reward}</b></div>)}
        </div>
        <div className="gift-note">No active deposit offer</div>
      </div>
    </div>
    <button type="button" className="bonus-action" onClick={()=>dismiss('/activity')}>View Available Bonuses</button>
    <button type="button" className="bonus-action bonus-history" onClick={()=>dismiss('/activity?view=history')}>Current Bonus Details</button>
  </div>;
}

import {useSite} from './Site';
export default function LoginBonus({dismiss}){
  const {site}=useSite();
  const [step,setStep]=useState('welcome');
  const opened=step==='open';
  const {data,error,reload}=useRemote(step==='welcome'?null:'/club/activity');
  const value=data?.demo?data.total:data?.available;
  const valid=value!=null&&Number.isFinite(Number(value));
  const amount=valid?(data.demo?Number(value).toFixed(2)+' demo coins':'₹'+Number(value).toFixed(2)):'—';
  if(step==='details')return <BonusDetails amount={amount} demo={data.demo} dismiss={dismiss}/>;
  return <>
    <button type="button" className="bonus-close" aria-label="Close welcome" onClick={()=>dismiss()}>×</button>
    <h2 id="bonus-title">Welcome to {site.title}</h2>
    <div className="bonus-stage">
      <div className="bonus-rays"/>
      {opened?<><strong className={'bonus-value'+(amount.length>12?' long-value':'')} aria-live="polite">{!data&&!error?'…':amount}</strong>
        <img className="bonus-open" src={art+'regBoxOpen.webp'} alt=""/>
        <FlyingCoins/></>:<>
        <img className="bonus-stand" src="/images/bonus-stand.webp" alt=""/>
        <img className="bonus-chest" src="/images/bonus-chest.webp" alt=""/>
      </>}
    </div>
    <h3>{opened?(data?.demo?'Total Demo Rewards':'Your Current Bonus'):'Explore Your Rewards!'}</h3>
    <p>{!opened?'Check your bonus balance and see which rewards are available today.':
      error||data&&!valid?'Could not load your bonus. Please try again.':
      'Review your rewards and see how bonus multipliers work.'}</p>
    {!opened?<button type="button" className="bonus-action" onClick={()=>setStep('open')}>View My Bonus</button>:
      error||data&&!valid?<button type="button" className="bonus-action" onClick={reload}>Retry</button>:
      <button type="button" className="bonus-action" disabled={!valid} onClick={()=>setStep('details')}>Claim</button>}
  </>;
}
