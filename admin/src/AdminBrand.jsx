import {logoFor,fallback,palette} from './brand';
import {useEffect, useState} from 'react';
import {api} from './api';

export default function AdminBrand() {
  const [site,setSite]=useState({});
  const [broken,setBroken]=useState('');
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
  const src=logoFor(site);
  return <img className="admin-logo" alt="MAAN WIN" src={broken===src?fallback:src} referrerPolicy="no-referrer" onError={()=>setBroken(src)}/>;
}
