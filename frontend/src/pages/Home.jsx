import {LogoSpinner} from '../components/TabTransition';
import {prepareGame} from '../api/round';
import {useRef} from 'react';
import Lobby from '../components/Lobby';
import {useState,useEffect} from 'react';
import {useLocation,useNavigate,useParams} from 'react-router-dom';
import ClubNotice from '../components/ClubNotice';
﻿import {useSite} from '../components/Site';
import Header from '../components/Header.jsx';
import BannerSlider from '../components/BannerSlider.jsx';
import AnnouncementBar,{NoticePage} from '../components/AnnouncementBar.jsx';
import {Loading,useRemote} from '../components/Member';
import { sections } from '../data/games.js';
import './Home.css';
import './Lobby.css';

const art = new Map(sections.flatMap(s=>s.games).map(g=>[g.id,g]));

export default function Home() {
  const {group}=useParams();
  const location=useLocation(),navigate=useNavigate();
  const pending = useRef(null);
  const [opening, setOpening] = useState(null);
  useEffect(() => () => pending.current?.abort(), []);
  async function openLottery(id) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setOpening({id});
    try {
      await Promise.all([import('./Game.jsx'), prepareGame(id, controller.signal)]);
      if (!controller.signal.aborted) navigate('/game/' + id);
    } catch {
      if (!controller.signal.aborted) {
        controller.abort();
        setOpening({id, failed:true});
      }
    } finally {
      if (pending.current === controller) pending.current = null;
    }
  }
  const [notice,show]=useState(()=>location.state?.welcome?{}:null);
  useEffect(()=>{
    if(location.state?.welcome)navigate('/',{replace:true,state:null});
  },[location.state,navigate]);
  const {site}=useSite();
  const catalogue=useRemote('/games',30000);
  const banners=useRemote(group?null:'/games/banners',30000);
  const alerts=useRemote(group?null:'/games/announcements',30000);
  if(!group&&new URLSearchParams(location.search).get('view')==='notice')return <NoticePage state={alerts}/>;
  if(!catalogue.data&&!catalogue.error)return <>
    {!group&&<Header/>}
    <div className="catalogue-loading" role="status" aria-label="Loading games">
      {!group&&<BannerSlider banners={banners.data?.banners||[]}/>}
      <div className="catalogue-cards">{Array.from({length:9},(_,i)=><span key={i}/>)}</div>
    </div>
  </>;
  const preview = !catalogue.data && !!catalogue.error;
  const categories=catalogue.data?.categories.map(c=>({
    title:c.name,image:c.image,id:c.slug,games:c.games.map(g=>({
      from:'#233487',to:'#396aee',icon:'🎮',...art.get(g.slug),id:g.slug,launchable:g.launchable,title:g.name,thumbnail:g.thumbnail,featured:g.featured,isNew:g.isNew,popular:g.popular
    }))
  })) || (preview ? [...sections] : []);
  return (
    <>
      {!group&&<Header />}
      {opening && <div className="game-opening">
        {opening.failed ? <div role="alert">Unable to load game.
          <button onClick={() => openLottery(opening.id)}>Retry</button>
        </div> : <LogoSpinner/>}
        <button onClick={() => {pending.current?.abort(); pending.current=null; setOpening(null);}}>Cancel</button>
      </div>}
      {!group&&<>
      {site?.maintenance&&<p className="px-3 py-2 text-sm text-amber-200 break-words">{site.maintenance}</p>}
      {preview ? <button className="club-retry" onClick={catalogue.reload}>Offline preview · Retry connection</button> : <Loading state={catalogue}/>}
      {categories.length>0 && <BannerSlider banners={banners.data?.banners||[]}/>}
      <AnnouncementBar announcements={alerts.data?.announcements}/>
      </>}
      <Lobby group={group} categories={categories} onLottery={openLottery} onNotice={game=>show({game})}/>
      {catalogue.data && categories.length===0 && <p className="p-5">No games available right now.</p>}
      {notice&&<ClubNotice game={notice.game} onClose={()=>show(null)}/>}
    </>
  );
}
