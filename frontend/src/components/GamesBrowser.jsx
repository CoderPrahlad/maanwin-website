import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import GameCard from './GameCard';

export default function GamesBrowser({group,sections,actions,Cover}){
  const [query,setQuery]=useState('');
  const tabs=useRef(null);
  const active=sections.find(section=>section.id===group)||sections[0];
  useEffect(()=>{
    tabs.current.querySelector('[aria-current]')?.scrollIntoView({inline:'nearest',block:'nearest'});
  },[group]);
  const text=query.trim().toLowerCase();
  const games=active.games.filter(game=>
    [game.title,game.provider].some(value=>value?.toLowerCase().includes(text)));
  return <section className="games-browser">
    <header className="catalog-title"><Link to="/" aria-label="Home">‹</Link>Games</header>
    <label className="game-search">
      <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15l7 7"/></svg>
      <input type="search" aria-label="Search Games" placeholder="Search Games" value={query} onChange={e=>setQuery(e.target.value)}/>
    </label>
    <nav ref={tabs} className="catalog-tabs no-scrollbar" aria-label="Game categories">
      {sections.map(({id,title})=><Link key={id} to={'/games/'+id} replace
        aria-current={active.id===id?'page':undefined} onClick={()=>setQuery('')}>
        {id==='popular'?'🏆':<img loading="lazy" decoding="async" alt="" src={'/images/lobby/'+(id==='casino'?'original':id==='more'?'pad':id)+'.webp'}/>}
        {title}
      </Link>)}
    </nav>
    <div className="catalog-results">
      <strong>{active.title}</strong>
      <div className="shelf-grid">
        {games.map(game=><GameCard key={game.cover||game.id} game={game} className="shelf-tile" {...actions}>
          <Cover game={game}/><span className={game.cover?'sr-only':''}>{game.title}</span>
        </GameCard>)}
        {!games.length&&<p className="col-span-3">No games found in {active.title}.</p>}
      </div>
    </div>
  </section>;
}
