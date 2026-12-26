import {useEffect,useState} from 'react';
import {LayoutDashboard,Users,History,Gamepad2,LayoutGrid,Layers,Plug,Dices,Activity,Image,Monitor,GalleryHorizontal,Download,CreditCard,ArrowUpFromLine,ChartColumn,ShieldCheck,Palette,UserCog,KeyRound,Headset,MessagesSquare,MessageCircle,Send,ExternalLink,ChevronDown,PanelLeft,Bell,Maximize,Minimize,Search} from 'lucide-react';
import AdminBrand from './AdminBrand';
import {ProfileMenu} from './Workspace';

const icons=[LayoutDashboard,Users,History,Gamepad2,LayoutGrid,Layers,Plug,Dices,Activity,Image,Monitor,GalleryHorizontal,Download,CreditCard,ArrowUpFromLine,ChartColumn,ShieldCheck,Palette,UserCog,KeyRound,Headset,MessagesSquare,MessageCircle,Send,ExternalLink];
export function Sidebar({groups,navigation,query,page,choose,compact,clear}){
  const [closed,hide]=useState(()=>{try{return JSON.parse(localStorage.getItem('mw-groups'))||{}}catch{return {}}});
  const all=groups.flatMap(g=>g.slice(1));
  function change(label){
    const next={...closed,[label]:!closed[label]};
    hide(next);localStorage.setItem('mw-groups',JSON.stringify(next));
  }
  return <aside id="admin-navigation">
    <strong><AdminBrand/><small>ADMIN</small></strong>
    {query&&!navigation.length&&<button onClick={clear}>No matches · Clear</button>}
    {groups.map(([label,...items])=>{
      const visible=items.filter(item=>navigation.includes(item));
      const expanded=compact||!!query||!closed[label];
      return visible.length>0&&<div key={label}>
        {!compact&&<button className="mw-group" aria-expanded={expanded} onClick={()=>change(label)}>{label}<ChevronDown size={13}/></button>}
        {expanded&&visible.map(item=>{
          const [name]=item,Symbol=icons[all.indexOf(item)]||LayoutGrid;
          return <button key={name} className="mw-link" aria-label={name} title={name} aria-current={page===name?'page':undefined} onClick={()=>choose(name)}>
            <Symbol size={17} strokeWidth={1.7}/>{!compact&&name}
          </button>;
        })}
      </div>;
    })}
  </aside>;
}

export function Header({page,group,fold,mobile,toggle,input,q,set,matches,choose,counts,alerts,show,profile,go,logout}){
  const [full,expand]=useState(!!document.fullscreenElement);
  const [error,fail]=useState('');
  useEffect(()=>{
    const sync=()=>expand(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange',sync);
    return ()=>document.removeEventListener('fullscreenchange',sync);
  },[]);
  async function fullscreen(){
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      expand(!!document.fullscreenElement);fail('');
    }catch{fail('Fullscreen unavailable in this browser.')}
  }
  return <header className="mw-header">
    <button onClick={toggle} aria-label="Toggle sidebar" aria-expanded={mobile?fold:!fold} aria-controls="admin-navigation"><PanelLeft size={18}/></button>
    <div className="mw-crumb">{group||'Account'} <span> / </span> <b>{page}</b></div>
    <label className="mw-search"><Search size={16}/><input ref={input} type="search" autoComplete="off" aria-label="Search modules"
      placeholder="Search modules" value={q} onChange={e=>set(e.target.value)}
      onKeyDown={e=>{if(e.key==='Escape')set('');if(e.key==='Enter'&&q&&matches.length)choose(matches[0][0]);}}/><kbd>Ctrl /</kbd></label>
    {document.fullscreenEnabled&&<button className="mw-expand" aria-label="Toggle fullscreen" onClick={fullscreen}>{full?<Minimize size={17}/>:<Maximize size={17}/>}</button>}
    {error&&<small role="alert">{error}</small>}
    {counts&&<button aria-label="Notifications" aria-expanded={alerts} onClick={()=>show(!alerts)}><Bell size={17}/><b>{Number(counts.pending)+Number(counts.tickets)}</b></button>}
    <ProfileMenu profile={profile} go={go} logout={logout}/>
  </header>;
}
