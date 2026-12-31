import {Artwork} from '../components/Artwork';
import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {LanguageButton,useLanguage} from '../Language';
import {useSite} from '../components/Site';
import useAuthStore from '../store/authStore';
import './SelfService.css';

const topics=[
  ['faq','FAQ','आम सवाल'],
  ['retrieve','Retrieve Login ID Account','लॉगिन आईडी खोजें'],
  ['reset','Reset Password ( with ID )','पासवर्ड बदलें (आईडी के साथ)'],
  ['reset','Reset Password ( without ID )','पासवर्ड बदलें (बिना आईडी)'],
  ['games','Game Problems','गेम की समस्याएँ']
];

export default function SelfService({close}){
  const dialog=useRef(null);
  const [topic,setTopic]=useState(null);
  const {lang,t}=useLanguage();
  const {site,telegramUrl}=useSite();
  const signedIn=useAuthStore(s=>Boolean(s.accessToken));
  const label=(en,hi)=>lang.id==='hi'?hi:t(en);
  const progress=label('Progress Query','अनुरोध की स्थिति');
  const title=topic===null?label('Self Service Center','स्वयं सहायता केंद्र'):
    topic===5?progress:label(...topics[topic].slice(1));
  const back=()=>topic===null?close():setTopic(null);
  useEffect(()=>{
    const el=dialog.current;
    el.showModal();
    return ()=>el.close();
  },[]);
  useEffect(()=>{dialog.current.scrollTop=0;},[topic]);
  const answers=[
    label('Use your registered mobile number to sign in. For a Viewer ID, choose Viewer ID on the login screen.','अपने पंजीकृत मोबाइल नंबर से लॉगिन करें। व्यूअर खाते के लिए लॉगिन पेज पर Viewer ID चुनें।'),
    label('Your mobile number is your login ID. If you use a Viewer ID, ask the administrator who created it.','आपका मोबाइल नंबर ही लॉगिन आईडी है। Viewer ID के लिए अपने एडमिन से संपर्क करें।'),
    label('Use your registered mobile number to reset your password. If SMS is unavailable, contact support.','पासवर्ड बदलने के लिए पंजीकृत मोबाइल नंबर डालें। SMS उपलब्ध न हो तो सहायता लें।'),
    label('If you remember your registered mobile number, use it instead of an ID. Otherwise, contact support for help identifying your account.','आईडी की जगह पंजीकृत मोबाइल नंबर इस्तेमाल करें। नंबर याद न हो तो सहायता लें।'),
    label('Reopen the game. If the problem continues, send support the game name, time and error message.','गेम दोबारा खोलें। समस्या बनी रहे तो गेम का नाम, समय और त्रुटि का संदेश सपोर्ट को भेजें।'),
    label('Replies to support requests appear in Account → Notifications. Sign in with the account you used to send your message.','सपोर्ट के जवाब खाता → सूचनाएँ में मिलते हैं। उसी खाते से लॉगिन करें जिससे आपने संदेश भेजा था।')
  ];
  return <dialog className="self-service" ref={dialog} aria-labelledby="service-title"
    onCancel={e=>{e.preventDefault();back();}}>
    <div className="service-bar">
      <button type="button" aria-label="Back" onClick={back}>
        <svg width="22" height="24" viewBox="0 0 22 24" fill="none" aria-hidden="true">
          <path d="M16 3 5 12l11 9" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round"/>
        </svg>
      </button>
      <h1 id="service-title">{title}</h1>
      <div className={lang.id==='en'?'auth-english':''}><LanguageButton/></div>
    </div>
    <Artwork className="service-banner" slot="support" alt="Customer Service Center"/>
    <div className="service-body">
      {topic===null?<>
        <h2>{label('Self Service','स्वयं सहायता')}</h2>
        <div className="service-list">
          {topics.map(([icon,en,hi],i)=><button key={en} type="button" onClick={()=>setTopic(i)}>
            <img loading="lazy" decoding="async" src={'/images/self-service/'+icon+'.webp'} alt=""/>
            <span>{label(en,hi)}</span>
            <svg width="12" height="18" viewBox="0 0 12 18" aria-hidden="true">
              <path d="m2 3 7 6-7 6" fill="none" stroke="currentColor" strokeWidth="1.7"/>
            </svg>
          </button>)}
        </div>
        <h2>{label('Reminder','ध्यान दें')}</h2>
        <p>{label('Choose a topic for help. After sending a support request, check Progress Query for replies.','सहायता के लिए विषय चुनें। संदेश भेजने के बाद जवाब के लिए अनुरोध की स्थिति देखें।')}</p>
        <button type="button" className="service-action" onClick={()=>setTopic(5)}>{progress}</button>
      </>:<>
        <h2>{title}</h2>
        <p>{answers[topic]}</p>
        {topic===0&&<details><summary>{label('Where can I find replies?','जवाब कहाँ मिलेंगे?')}</summary><p>{answers[5]}</p></details>}
        {(topic===2||topic===3)&&<Link className="service-action" to="/forgot-password">{label('Reset Password','पासवर्ड बदलें')}</Link>}
        {topic===5?<Link className="service-action" to={signedIn?'/account?view=Notifications':'/login'}>
          {signedIn?t('Notifications'):t('Log in')}
        </Link>:<>
          {site?.support&&<p>{site.support}</p>}
          <p>{label('Never share your password or OTP.','अपना पासवर्ड या OTP किसी को न दें।')}</p>
          {telegramUrl&&<a className="service-action" href={telegramUrl} target="_blank" rel="noopener noreferrer">Telegram</a>}
          <Link className="service-action" to={signedIn?'/account?view=Support':'/login'} state={{support:true}}>
            {signedIn?t('Support'):label('Sign in for support','सहायता के लिए लॉगिन करें')}
          </Link>
        </>}
      </>}
    </div>
  </dialog>;
}
