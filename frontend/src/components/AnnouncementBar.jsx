import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {inputIST} from '../../../shared/ist.mjs';
import {Loading} from './Member';

const defaults=[
  {id:'welcome',title:'🎉 Welcome to Maan.Win! 🎉',content:'Explore games, daily rewards and VIP benefits. Check Activity for the latest offers.'},
  {id:'start',title:'✨ Start your Maan.Win journey ✨',content:'Browse games on Home, check your rewards in Promo and find your invitation link in Earn.'},
  {id:'security',title:'🔐 Security reminder',content:'Check the website address before signing in. Never share your password or verification code.'}
];
function notices(rows=[],name){
  const brand=row=>({...row,title:row.title?.replace(/maan[. ]?win/gi,()=>name)});
  const active=rows.filter(row=>!(/^welcome to khelv club$/i.test(row.title?.trim())&&row.content?.startsWith('Play with demo coins only.')));
  if(active.length)return active.map(brand);
  return [{...defaults[0],created_at:rows[0]?.created_at},...defaults.slice(1)].map(brand);
}
function Speaker(){
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
    <path d="M3 9h3v7H3Q1 12 3 9M8 9Q14 8 19 4Q21 3 21 6V19Q21 21 19 20Q13 16 8 16ZM5 17H9L12 22H8Z"/>
  </svg>;
}
import {useSite} from './Site';
export function NoticePage({state}){
  const {site}=useSite();
  return <div className="mw-notices">
    <header><Link to="/" replace aria-label="Back to home">‹</Link>Notice</header>
    <Loading state={state}/>
    {state.data&&notices(state.data.announcements,site.title).map(({id,title,content,created_at,starts_at})=>{
      const published=starts_at||created_at;
      return <article key={id}>
        <h2><Speaker/>{title}</h2><p>{content}</p>
        {published&&<time dateTime={published}>{inputIST(published).replace('T',' ')}</time>}
      </article>;
    })}
  </div>;
}
export default function AnnouncementBar({announcements}){
  const {site}=useSite();
  const items=notices(announcements,site.title);
  const [index,setIndex]=useState(0);
  useEffect(()=>{
    const timer=setInterval(()=>setIndex(i=>(i+1)%items.length),5000);
    return ()=>clearInterval(timer);
  },[items.length]);
  const active=items[index%items.length];
  return <div className="club-announcement">
    <div className="flex items-center gap-2 rounded-full bg-panel px-3 py-2 border border-secondary/40">
      <Speaker/>
      <div className="flex-1 overflow-hidden whitespace-nowrap"><div className="inline-block">{active.title||active.content}</div></div>
      <Link to="/?view=notice" className="rounded-full bg-grad-brand text-sm font-semibold">Details</Link>
    </div>
  </div>;
}
