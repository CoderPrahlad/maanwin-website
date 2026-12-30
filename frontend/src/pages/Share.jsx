import {useState} from 'react';
import {Link} from 'react-router-dom';
import useAuthStore from '../store/authStore';
import {useRemote} from '../components/Member';
import rewards from './inviteRewards.json';
import './Share.css';

const services = [
  ['Whatsapp','https://wa.me/?text='],
  ['Telegram','https://t.me/share/url?url='],
  ['Facebook','https://www.facebook.com/sharer/sharer.php?u='],
  ['X','https://twitter.com/intent/tweet?url='],
  ['Copy Link']
];

export default function Share(){
  const token=useAuthStore(s=>s.accessToken);
  const account=useRemote(token?'/auth/me':null);
  const code=account.data?.referral_code;
  const url=location.origin+'/register?ref='+encodeURIComponent(code || '');
  const [copied,setCopied]=useState(false);
  async function copy(){
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(()=>setCopied(false),1800);
    } catch { window.prompt('Copy Link',url); }
  }
  return <section className="invite-share">
    <h1>Share</h1>
    <div className="invite-services">
      {services.map(([name,base],i)=>{
        const label=<><span><img loading="lazy" decoding="async" src={'/images/lobby/share-'+i+'.svg'} alt=""/></span>{!base && copied?'Copied':name}</>;
        if(!token) return <Link key={name} to="/login">{label}</Link>;
        if(!code) return <button key={name} disabled>{label}</button>;
        return base?<a key={name} href={base+encodeURIComponent(url)} target="_blank" rel="noopener noreferrer">{label}</a>
          :<button key={name} onClick={copy}>{label}</button>;
      })}
    </div>
    {token && !code && (account.error || account.data) && <p role="alert">Invitation link unavailable</p>}
    <h2><span aria-hidden="true">🎁</span> Invitation Rewards <Link aria-label="Invitation Rules" to="/promotion?view=Invitation%20Rules">?</Link></h2>
    <ol>
      {rewards.map(([amount,count],i)=><li key={count} style={{gridRow:1+Math.floor(i/4),gridColumn:i%8<4?1+i%4:4-i%4}}>
        <strong>+{amount} 🪙</strong>
        <img loading="lazy" decoding="async" src="/images/lobby/chest.webp" alt=""/>
        <span><img loading="lazy" decoding="async" src="/images/lobby/share-5.svg" alt="Invites"/>+{count}</span>
      </li>)}
    </ol>
  </section>;
}
