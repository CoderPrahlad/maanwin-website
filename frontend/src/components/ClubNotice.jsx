import {useNavigate} from 'react-router-dom';
import LoginBonus from './LoginBonus';
import client from '../api/client';
import '../pages/Home.css';
import {useEffect,useRef,useState} from 'react';
import useAuthStore from '../store/authStore';
import {createElement} from 'react';
import {automaticMarks,bannerMarks} from '../../../shared/bannerMarks.mjs';
import {Art,useSite} from './Site';
import {dateIST} from '../../../shared/ist.mjs';
import './LoginOffers.css';
import HomeImage from './HomeImage';
import SandboxPreview,{activeDemo} from './SandboxPreview';

export const lotteryIds = new Set(['wingo','k3','5d','trx','moto']);

function GameNotice({game,onClose}) {
  const navigate=useNavigate();
  const token=useAuthStore(s=>!!s.accessToken);
  const viewer=useAuthStore(s=>s.user?.demo);
  const [status,setStatus]=useState('loading');
  const [entryInfo,setEntryInfo]=useState(null);
  const preview=status==='demo'||new URLSearchParams(window.location.search).get('hzura')==='demo';
  const dialog=useRef(null);
  useEffect(()=>{
    if(!preview && status!=='login' && status!=='deposit')return;
    const el=dialog.current;
    el.showModal();
    return ()=>el.close();
  },[preview,status]);
  const closeRef=useRef(onClose);
  closeRef.current=onClose;
  useEffect(()=>{
    if(status!=='unavailable')return;
    const timer=setTimeout(()=>closeRef.current(),2500);
    return ()=>clearTimeout(timer);
  },[status]);
  useEffect(()=>{
    if(preview)return;
    setStatus('loading');
    const controller=new AbortController();
    const {signal}=controller;
    async function open(){
      try {
        const {data}=await client.get('/games',{signal,timeout:10000});
        const entry=data.categories.flatMap(c=>c.games).find(g=>g.slug===game.id);
        if(signal.aborted)return;
        setEntryInfo(entry);
        if(!entry?.launchable&&!entry?.depositPrompt&&!viewer&&!lotteryIds.has(game.id)){
          const demo=await activeDemo(game.id,signal).catch(()=>false);
          if(signal.aborted)return;
          if(demo)return setStatus('demo');
        }
        if(!entry?.launchable)return setStatus(entry?.depositPrompt&&!lotteryIds.has(game.id)&&!viewer?'deposit':'unavailable');
        if(viewer)return setStatus('unavailable');
        if(!token)return setStatus('login');
        const result=await client.post('/games/launch',{code:game.id},{signal,timeout:15000});
        if(!signal.aborted)window.location.assign(result.data.url);
      } catch { if(!signal.aborted)setStatus('unavailable'); }
    }
    open();
    return ()=>controller.abort();
  },[game.id,token,viewer,preview]);
  if(!preview && (status==='loading'||status==='unavailable'))return <div role="status"
    className="game-feedback">
    {status==='loading'?'Opening game…':'Game unavailable. Please try again later.'}
    <button style={{marginLeft:12}} aria-label="Close" onClick={onClose}>×</button>
  </div>;
  return <dialog ref={dialog} className="club-notice game-notice" aria-labelledby="game-title" onCancel={onClose}>
    <h2 id="game-title">{entryInfo?.name || game.title}</h2>
    <div aria-live="polite">
      <div className="notice-cover">
        <HomeImage id={game.artId || game.id} upload={game.thumbnail || entryInfo?.thumbnail}/>
      </div>
      {preview?<SandboxPreview key={game.id} game={game}/>:status==='deposit'?<><small>GAME UNAVAILABLE</small>
        <p>A wallet deposit is optional and won’t unlock this game.</p>
      </>:<p>{status==='login'?'Sign in to play.':'Checking game availability…'}</p>}
    </div>
    {!preview&&status==='deposit'&&<button onClick={()=>token?navigate('/wallet?amount=1000'):navigate('/login',{state:{walletDeposit:true}})}>Deposit ₹1,000</button>}
    {!preview&&status==='login'&&<button onClick={()=>navigate('/login',{state:{launchGame:game.id}})}>Sign in</button>}
    <button className="game-dismiss" onClick={onClose}>Close</button>
  </dialog>;
}

export default function ClubNotice({game,onClose}){
  return game?<GameNotice game={game} onClose={onClose}/>:<Welcome onClose={onClose}/>;
}

function Welcome({onClose}){
  const userId=useAuthStore(s=>s.user?.id);
  const navigate=useNavigate();
  const ref=useRef(null);
  const key='khelv-offers-day-'+userId;
  const [stage,setStage]=useState(()=>{
    try{return localStorage.getItem('khelv-hide-'+userId+'-welcome')==='1'?'offers':'bonus';}
    catch{return 'bonus';}
  });
  const [skip]=useState(()=>{
    try{return localStorage.getItem(key)===dateIST(Date.now())||
      localStorage.getItem('khelv-hide-'+userId+'-invite')==='1';}
    catch{return false;}
  });
  const [destination,setDestination]=useState(null);
  function finish(path){
    onClose();
    if(path)navigate(path);
  }
  function next(path){
    if(skip)return finish(path);
    setDestination(path);
    setStage('offers');
  }
  useEffect(()=>{
    const dialog=ref.current;
    if(!dialog)return;
    const before=document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow='hidden';
    return ()=>{dialog.close();document.body.style.overflow=before;};
  },[stage]);
  if(stage==='offers'&&skip)return null;
  return <dialog key={stage} ref={ref} className={stage==='bonus'?'login-bonus':'login-offers'}
    aria-labelledby={stage==='bonus'?'bonus-title':'offer-title'}
    onCancel={e=>{e.preventDefault();finish(destination);}}>
    {stage==='bonus'?<LoginBonus dismiss={next}/>:
      <LoginOffers storageKey={key} close={()=>finish(destination)} invite={()=>finish('/promotion')}/>}
  </dialog>;
}

const depositExamples=[['100','15'],['200','29'],['500','59'],['1,000','109'],['3,000','229'],['10,000','599'],['50,000','2,999']];

function DepositPreview(){
  return <div className="deposit-preview">
    <img src="/images/login-bonus/deposit.webp" alt="First deposit bonus preview only"/>
    <table aria-label="Illustrative deposit bonuses, not an active offer">
      <thead><tr><th>Deposit amount</th><th>Bonus amount</th></tr></thead>
      <tbody>{depositExamples.map(([deposit,reward])=><tr key={deposit}>
        <td>≥ ₹{deposit}</td><td>₹{reward}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}

function LoginOffers({storageKey,close,invite}){
  const {bannerArt,site}=useSite();
  const [welcome,showWelcome]=useState(false);
  const [hidden,setHidden]=useState(false);
  const [failed,setFailed]=useState(false);
  function toggle(event){
    const checked=event.target.checked;
    try{
      if(checked)localStorage.setItem(storageKey,dateIST(Date.now()));
      else localStorage.removeItem(storageKey);
      setHidden(checked);
      setFailed(false);
    }catch{setFailed(true);}
  }
  return <>
    <h2 className="sr-only" id="offer-title">{welcome?'Welcome':'Invite Friends'}</h2>
    <div className="offer-poster" aria-live="polite">
      {welcome?<Art key="welcome" src={bannerArt?.welcome} alt="Welcome" fallback={<DepositPreview/>}/>:
        <button type="button" onClick={invite} aria-label="Invite now">
          <Art key="invite" src={bannerArt?.invite} alt="Invite friends"
            fallback={<div style={{position:'relative',width:'100%',aspectRatio:'1'}}>
              <img src="/images/login-bonus/invite.webp" alt="Invite friends and earn ₹15 per eligible invite"/>
              {bannerMarks(createElement,automaticMarks('invite',site),site)}
            </div>}/>
        </button>}
    </div>
    <div className="offer-options">
      <button type="button" aria-pressed={!welcome} onClick={()=>showWelcome(false)}>Invite Friends</button>
      <button type="button" aria-pressed={welcome} onClick={()=>showWelcome(true)}>Welcome</button>
    </div>
    <label className="offer-mute">
      <input type="checkbox" checked={hidden} onChange={toggle}/>No reminders today
    </label>
    {failed&&<p role="alert">Could not save your reminder setting.</p>}
    <button type="button" className="offer-close" onClick={close} aria-label="Close offers">
      <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="20" cy="20" r="18.5"/><path d="M11 11 29 29M11 29 29 11"/>
      </svg>
    </button>
  </>;
}
