import {Artwork} from '../components/Artwork';
import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {LanguageButton,useLanguage} from '../Language';
import {useSite} from '../components/Site';
import {useRemote,Loading,errorText,when} from '../components/Member';
import client from '../api/client';
import './SelfService.css';

const topics=[
  ['faq','FAQ','आम सवाल'],
  ['deposit','Deposit Not Received','जमा राशि नहीं मिली','Enter the amount, date and UTR or transaction ID.'],
  ['withdrawal','Withdrawal Problem','निकासी की समस्या','Enter the withdrawal ID, date, amount and current status.'],
  ['ifsc','IFSC Modification','IFSC बदलें','Enter the bank name, branch and correct IFSC.'],
  ['bank','Delete Withdraw Bank Account and Rebind','निकासी बैंक खाता बदलें','Enter the bank name and last four digits only.'],
  ['upi','Delete UPI and Rebind','UPI बदलें','Describe the issue with your linked UPI ID.'],
  ['usdt','Delete Old USDT Address and Rebind','USDT पता बदलें','Enter the network and last six characters of the old address.'],
  ['reset','Change ID Login Password','लॉगिन पासवर्ड बदलें'],
  ['bankname','Change Bank Name','बैंक का नाम बदलें','Enter the current and correct bank names.'],
  ['games','Game Problems','गेम की समस्या','Enter the game, round ID, time and error message.'],
  ['channel','Official Channel','आधिकारिक चैनल']
];

function Progress({sent}){
  const state=useRemote('/club/support',15000);
  return <>
    {sent&&<p role="status">Request #{sent} submitted.</p>}
    <button className="service-refresh" onClick={state.reload}>Refresh</button>
    <Loading state={state}/>
    {state.data?.tickets.length===0&&<p>No requests yet.</p>}
    {state.data?.tickets.map(item=><article key={item.id} className="service-ticket">
      <strong>#{item.id} · {item.answered?'Answered':'Under review'}</strong>
      <small>{when(item.created_at)}</small>
      <p>{item.body}</p>
      {item.reply?<blockquote>{item.reply}</blockquote>:!!item.answered&&
        <Link to="/account?view=Notifications">View reply in Notifications</Link>}
    </article>)}
  </>;
}

function RequestForm({topic,onSent}){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const prefix='['+topic[1]+'] ';
  async function submit(e){
    e.preventDefault();
    if(busy)return;
    const message=e.currentTarget.elements.message.value.trim();
    if(message.length<4)return setError('Please describe your issue.');
    setBusy(true);
    setError('');
    try{
      const {data}=await client.post('/club/support',{body:prefix+message});
      onSent(data.id);
    } catch(err){setError(errorText(err));}
    finally {setBusy(false);}
  }
  return <form onSubmit={submit} className="service-form">
    <label>{topic[3]||'How can we help?'}
      <textarea name="message" required minLength={4} maxLength={1000-prefix.length} rows={6} disabled={busy}/>
    </label>
    <p>Support will review your request. Never share a password, OTP, PIN, private key or full bank account number.</p>
    {error&&<p role="alert">{error}</p>}
    <button className="service-action" disabled={busy}>{busy?'Sending…':'Submit request'}</button>
  </form>;
}

export default function MemberSupport({close}){
  const dialog=useRef(null);
  const [page,setPage]=useState('');
  const [sent,setSent]=useState(null);
  const {lang,t}=useLanguage();
  const {telegramUrl,site}=useSite();
  const label=(en,hi)=>lang.id==='hi'?hi:t(en);
  const topic=topics.find(row=>row[0]===page);
  const progress=label('Progress Query','अनुरोध की स्थिति');
  const title=topic?label(topic[1],topic[2]):page?progress:label('Self Service Center','स्वयं सहायता केंद्र');
  const back=()=>page?setPage(''):close();
  useEffect(()=>{
    const el=dialog.current;
    el.showModal();
    return ()=>el.close();
  },[]);
  useEffect(()=>{dialog.current.scrollTop=0;},[page]);
  return <dialog ref={dialog} className="self-service member-service" aria-labelledby="support-title"
    onCancel={e=>{e.preventDefault();back();}}>
    <div className="service-bar">
      <button aria-label="Back" onClick={back}>
        <svg width="22" height="24" viewBox="0 0 22 24" fill="none"><path d="M16 3 5 12l11 9" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round"/></svg>
      </button>
      <h1 id="support-title">{title}</h1>
      <div className={lang.id==='en'?'auth-english':''}><LanguageButton/></div>
    </div>
    {!page&&<Artwork className="service-banner" slot="support" alt="Customer Service Center"/>}
    <div className="service-body">
      {!page?<><h2>{label('Self Service','स्वयं सहायता')}</h2>
        <div className="service-list">
          {topics.map(([id,en,hi])=><button key={id} onClick={()=>setPage(id)}>
            <img loading="lazy" decoding="async" src={'/images/self-service/'+id+'.webp'} alt=""/>
            <span>{label(en,hi)}</span>
            <svg width="12" height="18" viewBox="0 0 12 18" aria-hidden="true"><path d="m2 3 7 6-7 6" fill="none" stroke="currentColor" strokeWidth="1.7"/></svg>
          </button>)}
        </div>
        <h2>{label('Reminder','ध्यान दें')}</h2>
        <p>{label('Choose a topic and send your request. Check Progress Query for updates and replies.','विषय चुनकर अनुरोध भेजें। स्थिति और जवाब देखने के लिए अनुरोध की स्थिति खोलें।')}</p>
      </>:page==='progress'?<Progress sent={sent}/>:<>
        {page==='faq'&&<>
          <details><summary>What if my deposit is missing?</summary><p>Check the transfer status in your payment app. If successful, submit the UTR for review.</p><button onClick={()=>setPage('deposit')}>Deposit Not Received ›</button></details>
          <details><summary>Where can I track a withdrawal?</summary><Link to="/account?view=Withdrawal%20history">Withdrawal history ›</Link></details>
          <details><summary>How do I see a reply?</summary><button onClick={()=>setPage('progress')}>{progress} ›</button></details>
        </>}
        {page==='reset'&&<Link className="service-action" to="/account?view=Change%20password">{t('Change password')}</Link>}
        {page==='channel'&&(telegramUrl?<a className="service-action" target="_blank" rel="noopener noreferrer" href={telegramUrl}>Open Telegram</a>:<p>{site?.support||'No official channel is listed. Contact support below.'}</p>)}
        <RequestForm key={page} topic={topic} onSent={id=>{setSent(id);setPage('progress');}}/>
      </>}
    </div>
    {!page&&<footer><button className="service-action" onClick={()=>{setSent(null);setPage('progress');}}>{progress}</button></footer>}
  </dialog>;
}
