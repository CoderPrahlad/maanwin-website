import {logoFor,fallback,palette} from './brand';
import {createContext,useContext,useEffect, useState} from 'react';
import {api} from './api';

const Branding=createContext({});
export const useBrand=()=>useContext(Branding);
export function SiteName(){return useBrand().title;}
export function BrandProvider({children}) {
  const [site,setSite]=useState({});
  const title=site.title?.trim()||'Maan Win';
  useEffect(()=>{
    let live=true;
    const load=()=>api('/site').then(data=>{
      if(!live)return;
      setSite(data.site||{});
      for(const key of ['background','panel','accent']){
        const value=palette(data.adminTheme)[key];
        const style=document.documentElement.style;
        if(/^#[0-9a-f]{6}$/i.test(value)){
          style.setProperty('--admin-'+key,value);
          if(key==='accent'){
            const [r,g,b]=value.slice(1).match(/../g).map(hex=>parseInt(hex,16));
            style.setProperty('--ink',r*.299+g*.587+b*.114>155?'#101827':'#fff');
          }
        }
        else style.removeProperty('--admin-'+key);
      }
    }).catch(()=>{});
    load();
    window.addEventListener('club:branding',load);
    window.addEventListener('focus',load);
    const timer=setInterval(()=>{if(!document.hidden)load();},30000);
    return ()=>{
      live=false;
      clearInterval(timer);
      window.removeEventListener('club:branding',load);
      window.removeEventListener('focus',load);
    };
  },[]);
  useEffect(()=>{
    document.title=title+' Admin Panel';
    const icon=document.querySelector('link[rel="icon"]');
    if(icon){
      icon.removeAttribute('type');
      icon.href=site.favicon||site.logo||import.meta.env.BASE_URL+'maanwin.svg';
    }
  },[site,title]);
  return <Branding.Provider value={{...site,title}}>{children}</Branding.Provider>;
}
export default function AdminBrand(){
  const site=useBrand();
  const [broken,setBroken]=useState('');
  const src=logoFor(site);
  return <img className="admin-logo" alt={site.title} src={broken===src?fallback:src} referrerPolicy="no-referrer" onError={()=>setBroken(src)}/>;
}
