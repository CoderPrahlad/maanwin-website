import {Artwork} from '../components/Artwork';
import {useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import GameCard from './GameCard';
import HomeImage from './HomeImage';
import GamesBrowser from './GamesBrowser';

import catalogue from '../data/maanwin.json';
import {Panel,Loading,useRemote} from './Member';
import SandboxPreview from './SandboxPreview';

const asset=name=>'/images/lobby/'+name+'.webp';
const names={mini:'Crash',lottery:'Lottery',slots:'Slots',sports:'Sports',fishing:'Fishing',casino:'Casino',pvc:'Poker'};
const normalize=value=>String(value||'').toLowerCase().replace(/[^a-z0-9]/g,'');
function Cover({game}){
  return game.cover?<img src={'/images/maanwin/games/'+game.cover+'.webp'} alt="" loading="lazy"/>
    :<HomeImage id={game.id} upload={game.thumbnail}/>;
}

function Lookup({game}){
  const state=useRemote('/games/hzura?'+new URLSearchParams({page:1,search:game.title}));
  const found=state.data?.games?.find(g=>normalize(g.title)===normalize(game.title)
    &&(!game.provider||normalize(g.provider)===normalize(game.provider)));
  return <>
    <Loading state={state}/>
    {state.data&&(found?.demo?<SandboxPreview game={found}/>:<p>Demo unavailable for this game.</p>)}
  </>;
}

function buildCatalogue(categories){
  const byId=new Map(categories.flatMap(c=>c.games.map(g=>[g.id,{...g,category:c.title,native:true}])));
  const existing=[...byId.values()];
  const used=new Set();
  function mapCard(card,section){
    const name=normalize(card.title);
    const lottery=/^(wingo|k3|5d|trx|moto)/.exec(name)?.[1];
    const id=lottery||({spribeaviator:'aviator',v8:'v8poker'})[name];
    const match=card.provider==='TB_Chess'&&['wingo','aviator'].includes(name)?null:
      id?byId.get(id):existing.find(g=>normalize(g.title)===name||normalize(g.id)===name);
    if(match)used.add(match.id);
    return {id:'catalogue-'+card.cover,category:names[section]||'Game',...match,...card,lottery:!!lottery&&!card.provider};
  }
  const groups=Object.fromEntries(Object.entries(catalogue).map(([key,list])=>[key,list.map(c=>mapCard(c,key))]));
  const shelves=Object.entries(names).map(([id,title])=>({id,title,games:groups[id]}));
  const extra=existing.filter(g=>!used.has(g.id));
  if(extra.length)shelves.push({id:'more',title:'More Games',games:extra});
  return {...groups,shelves,existing};
}

function Shelf({section,actions}){
  const [page,setPage]=useState(0);
  const [expanded,expand]=useState(false);
  const {games,id,title}=section;
  const last=Math.max(0,Math.ceil(games.length/6)-1);
  const current=Math.min(page,last);
  function move(delta){expand(false);setPage(current+delta)}
  return <section className="lobby-shelf" id={'sec-'+id}>
    <div className="lobby-title">
      <img loading="lazy" decoding="async" src={id==="casino"?"/images/maanwin/casino.webp":asset(['lottery','mini','slots','sports','fishing','pvc'].includes(id)?'icon-'+id:'pad')} alt=""/>
      <h2>{title}</h2>
      {last>0&&<button onClick={()=>expand(!expanded)} aria-expanded={expanded}>{expanded?'Less':'See All'}</button>}
      <button disabled={expanded||!current} onClick={()=>move(-1)} aria-label={'Previous '+title}>‹</button>
      <button disabled={expanded||current===last} onClick={()=>move(1)} aria-label={'Next '+title}>›</button>
    </div>
    <div className="shelf-grid">
      {(expanded?games:games.slice(current*6,current*6+6)).map(game=>
        <GameCard game={game} key={game.cover||game.id} className="shelf-tile" {...actions}>
          <Cover game={game}/>
          <span className={game.cover?'sr-only':''}>{game.title}</span>
        </GameCard>)}
    </div>
  </section>;
}

export default function Lobby({group,categories,onNotice,onLottery}){
  const navigate=useNavigate();
  const [all,setAll]=useState(false);
  const [selected,select]=useState(null);
  const {popular,featured,shelves,existing}=buildCatalogue(categories);
  const actions={onLottery,onNotice:g=>{
    if(g.native){select(null);onNotice(g);}
    else select(g);
  }};
  const related=selected?.vendor?[...new Map([...shelves.flatMap(s=>s.games),...popular,...featured,...existing]
    .filter(g=>!g.vendor&&normalize(g.provider?.split('_')[0])===normalize(selected.title))
    .map(g=>[normalize(g.title),g])).values()]:[];
  const dialog=selected&&<Panel title={selected.title} onClose={()=>select(null)}>
      {selected.vendor?related.length?<div className="shelf-grid">{related.map(g=>
        <GameCard key={g.id} game={g} className="shelf-tile" {...actions}>
          <Cover game={g}/><span>{g.title}</span>
        </GameCard>)}</div>:<p>No games available for this provider.</p>
        :selected.lottery?<p>Game unavailable.</p>:<Lookup game={selected}/>}
    </Panel>;
  if(group)return <>{dialog}<GamesBrowser group={group} sections={[{id:"popular",title:"Popular",games:popular},...shelves]} actions={actions} Cover={Cover}/></>;
  return <div className="lobby-content">
    {dialog}
    <div className="lobby-quick">
      <Link to="/activity?view=daily"><img loading="lazy" decoding="async" src={asset('daily')} alt=""/><span>Daily Check in<small>Collect Now →</small></span></Link>
      <Link to="/activity?view=wheel"><img loading="lazy" decoding="async" src={asset('wheel')} alt=""/><span>Deposit Wheel<small>View Wheel →</small></span></Link>
    </div>
    {popular.length>0&&<section id="sec-popular">
      <div className="lobby-title major"><img loading="lazy" decoding="async" src={asset('fire')} alt=""/><h2>Popular games</h2>
        <button aria-expanded={all} onClick={()=>setAll(!all)}>{all?'Show Less':'View All'}</button>
      </div>
      <div className={'popular-rail no-scrollbar'+(all?' expanded':'')}>
        {popular.map(g=><GameCard key={g.cover} game={g} className="popular-tile" {...actions}>
          <Cover game={g}/>
          <strong>{g.title}</strong>
          <small>{g.provider||g.category}</small>
          <i/><b>Play Now</b>
        </GameCard>)}
      </div>
    </section>}
    <div className="lobby-title major"><img loading="lazy" decoding="async" src={asset('pad')} alt=""/><h2>Your Games hub</h2></div>
    <div className="lobby-hub">
      {shelves.map(({id,title,games})=><button key={id} onClick={()=>navigate('/games/'+id)}>
        <img loading="lazy" decoding="async" src={asset(id==='casino'?'original':names[id]?id:'pad')} alt=""/>
        <strong>{title}</strong><small>🎮 {games.length}</small>
      </button>)}
    </div>
    {shelves.map(section=><Shelf section={section} key={section.id} actions={actions}/>)}
    {featured.length>0&&<section className="lobby-featured">
      <h2>Featured Games</h2>
      <div className="no-scrollbar">{featured.map(game=><GameCard key={game.cover} game={game} className="featured-tile" {...actions}>
        <Cover game={game}/><span className="sr-only">{game.title}</span>
      </GameCard>)}</div>
    </section>}
    <Link className="lobby-referral" to="/promotion">
      <Artwork alt="Invite friends" loading="lazy" slot="referral"/>
    </Link>
  </div>;
}
