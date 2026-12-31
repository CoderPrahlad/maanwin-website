import {useState} from 'react';
﻿import useWallet from '../store/walletStore';
import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';
import useAuthStore from '../store/authStore';
import {Avatar,useRemote} from './Member';

const formatCompactInr = value =>
  Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

import {useSite} from './Site';
function ApkDownload(){
  const {site}=useSite();
  const [dismissed,hide]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  async function download(){
    if(busy)return;
    setBusy(true);
    setMessage('');
    try{
      const url='/api/games/android.apk';
      const response=await fetch(url,{method:'HEAD',cache:'no-store'});
      if(!response.ok||!response.headers.get('content-type')?.includes('application/vnd.android.package-archive')){
        setMessage('APK download is not available yet.');
        return;
      }
      const link=document.createElement('a');
      link.href=url;
      link.download=site.title.replace(/[^\p{L}\p{N} -]/gu,'_')+'.apk';
      link.click();
    }catch{setMessage('Download failed. Please try again.');}
    finally{setBusy(false);}
  }
  if(dismissed)return null;
  return <aside className="lobby-download">
    <button className="lobby-install" type="button" aria-label="Download APK" title="Download APK"
      disabled={busy} onClick={download} aria-busy={busy}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3v12m-5-5 5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"/>
      </svg> Download APP for a Better Experience
    </button>
    <button type="button" aria-label="Dismiss download" onClick={()=>hide(true)}>&times;</button>
    {message&&<div role="status" className="kh-download-note">{message}<button aria-label="Dismiss" onClick={()=>setMessage('')}>×</button></div>}
  </aside>;
}

export default function Header() {
  const {site}=useSite();
  const { accessToken,user } = useAuthStore();
  const currency=useWallet(state=>state.data?.currency);
  const balance = useWallet(state => state.data?.balance);
  const error = useWallet(state => state.error);
  const amount = balance == null ? '—' : formatCompactInr(balance);

  const inbox=useRemote(accessToken?'/notifications':null,60000);
  const unread=inbox.data?.notifications?.some(n=>!n.read_at);
  return <>
    <header className="lobby-header">
      <Link to="/" aria-label={site.title+' Home'} className="lobby-brand"><Logo/></Link>
      {accessToken?<Link className="lobby-bell" to="/account?view=Notifications" aria-label="Notifications">
        <svg viewBox="0 0 24 24" fill="currentColor" width="22" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7v3l-2 4q-1 3 9 3t9-3l-2-4V9a7 7 0 0 0-7-7M9 20a3 3 0 0 0 6 0"/></svg>
        {unread&&<i/>}
      </Link>:<div className="lobby-sign"><Link to="/login">Login</Link><Link to="/register">Register</Link></div>}
    </header>
    {accessToken&&<section className="lobby-wallet">
      <Link to="/account" aria-label="Profile">
        {user?.avatar_url?<Avatar id={user.avatar_url}/>:<img src="/images/lobby/avatar.webp" alt=""/>}
      </Link>
      {error?<button onClick={useWallet.getState().reload}>Retry</button>:
        <Link to="/wallet" className="lobby-balance" aria-label="Open wallet">
          <small>{currency==='INR'?'Your Balance':currency?'Demo Coins':'Your Balance'}</small>
          <b title={amount} style={{'--digits':Math.max(9,amount.length)}}>{currency==='INR'?'₹':''}{amount}</b>
        </Link>}
      <Link to="/wallet" className="lobby-deposit">Deposit</Link>
      <Link to="/account?view=Withdraw" className="lobby-withdraw">Withdraw</Link>
    </section>}
    <ApkDownload/>
  </>;
}
