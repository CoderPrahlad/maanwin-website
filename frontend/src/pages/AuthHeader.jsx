import {Link,useLocation,useNavigate} from 'react-router-dom';
import {LanguageButton,useLanguage} from '../Language';

import SelfService from './SelfService';

import {useSite} from '../components/Site';
export function AuthHeader({back,title}){
  const {site}=useSite();
  const location=useLocation();
  const navigate=useNavigate();
  const {lang}=useLanguage();
  const headset=<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    <path d="M2 13v-2a10 10 0 0 1 20 0v4c0 5-5 7-10 7"/>
    <path fill="currentColor" d="M2 11h3v7H2zm17 0h3v7h-3zM11 21h3v2h-3z"/>
  </svg>;
  return <header className="auth-top">
    <h1 className="sr-only">{title}</h1>
    <Link to={back} className="auth-back" aria-label="Back">
      <svg width="24" height="26" viewBox="0 0 24 26" fill="none" aria-hidden="true">
        <path d="M17 2 6 13l11 11" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
      </svg>
    </Link>
    <div className="auth-brand">
      <img src={site.logo||"/images/maanwin/app.webp"} alt={site.title}/>
    </div>
    <small className="account-origin">{site.title} account</small>
    <Link className="auth-help" aria-label="Customer Service" aria-haspopup="dialog"
      to={{search:location.search,hash:'#self-service'}} state={{...location.state,fromHeadset:true}}>{headset}</Link>
    {location.hash==='#self-service'&&<SelfService close={()=>location.state?.fromHeadset
      ?navigate(-1):navigate({search:location.search,hash:''},{replace:true,state:location.state})}/>}
    <div className={lang.id==='en'?'auth-english':''}><LanguageButton/></div>
  </header>;
}

export function EyeIcon({hidden}){
  return <svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    {hidden?<path d="M1 7Q12 18 23 7M3 9l-2 4m6-2-1 4m6-3v5m5-6 1 4m3-6 2 4"/>:
      <><path d="M2 12Q12 0 22 12Q12 24 2 12Z"/><circle cx="12" cy="12" r="3"/></>}
  </svg>;
}
