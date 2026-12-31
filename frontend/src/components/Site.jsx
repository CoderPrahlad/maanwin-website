import {createContext,useContext,useEffect,useState} from 'react';
import {useRemote} from './Member';
import Welcome from './Welcome';
const Context=createContext({});
export const useSite=()=>useContext(Context);
export function Site({children}){
  const {data}=useRemote('/games/site',15000);
  // Only use built-in artwork after the server confirms no custom logo.
  const site={...data?.site,title:data?(data.site?.title?.trim()||'Maan Win'):''};
  const logo=data?(site.logo||'/images/maanwin/logo.webp'):null;
  const appIcon=data?(site.logo||'/images/maanwin/app.webp'):null;
  useEffect(()=>{
    const theme=data?.theme||{};
    if(!data)return;
    document.title=site.title;
    const icon=document.querySelector('link[rel="icon"]');
    if(icon){
      icon.removeAttribute('type');
      icon.href=site.favicon||appIcon;
    }
    const root=document.documentElement.style;
    document.documentElement.toggleAttribute('data-club-theme',Boolean(theme.panel || theme.background || theme.accent));
    for(const k of ['panel','accent','background']){
      if(theme[k])root.setProperty('--club-'+k,theme[k]);else root.removeProperty('--club-'+k);
    }
  },[data]);
  return <Context.Provider value={{...data,site,logo,appIcon}}>
    {children}
    {data&&<Welcome settings={data?.splash}/>}
  </Context.Provider>;
}
export function Art({src,alt='',className,fallback=null}){
  const [failed,set]=useState(null);
  return src&&failed!==src?<img src={src} alt={alt} className={className} onError={()=>set(src)} referrerPolicy="no-referrer"/>:fallback;
}
export function Published({section,children}){
  const data=useSite()[section];
  if(!data?.headline&&!data?.description&&!data?.art)return children||null;
  return <article className="member-box">
    <Art src={data.art} className="w-full rounded-lg"/>
    {data.headline&&<h2>{data.headline}</h2>}
    <p className="whitespace-pre-line">{data.description}</p>
  </article>;
}
