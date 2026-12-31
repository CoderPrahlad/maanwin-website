import {Link,useLocation,useNavigate} from 'react-router-dom';
import {LanguageButton,useLanguage} from '../Language';

import SelfService from './SelfService';

import {useSite} from '../components/Site';
function matchLogoBackground({currentTarget:img}){
  const canvas=document.createElement('canvas');
  const size=32;
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  ctx.drawImage(img,0,0,size,size);
  let pixels;
  try{
    pixels=ctx.getImageData(0,0,size,size).data;
  }catch{
    // Some external hosts block canvas reads.
    return;
  }
  const edge=[[],[],[]];
  let light=0,weight=0;
  for(let i=0;i<size*size;i++){
    const x=i%size,y=Math.floor(i/size);
    const [r,g,b,a]=pixels.subarray(i*4,i*4+4);
    light+=a*(0.2126*r+0.7152*g+0.0722*b);
    weight+=a;
    if(a>235 && (x===0||y===0||x===size-1||y===size-1)){
      edge[0].push(r);
      edge[1].push(g);
      edge[2].push(b);
    }
  }
  // Ignore stray lettering at the edges. For transparent logos,
  // choose a contrasting background based on the visible pixels.
  if(edge[0].length>=size*2){
    const rgb=edge.map(values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)]);
    img.style.backgroundColor='rgb('+rgb.join(',')+')';
  }else if(weight){
    img.style.backgroundColor=light/weight<125?'#f5f6fa':'#101420';
  }
}

export function AuthHeader({back,title}){
  const {site,appIcon}=useSite();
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
    <div className="auth-brand" style={appIcon?undefined:{visibility:"hidden"}}>
      {appIcon&&<img key={appIcon} onLoad={matchLogoBackground} src={appIcon} alt={site.title}/>}
    </div>
    <small className="account-origin">{site.title&&site.title+' account'}</small>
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
