import {lotteryIds} from './ClubNotice';
﻿import { Link } from 'react-router-dom';
import HomeImage from './HomeImage.jsx';
import {useEffect, useRef} from 'react';
import {createPortal} from 'react-dom';
import './AviatorLoader.css';

function AviatorLink({children,...props}) {
  const dialog=useRef(null);
  const timer=useRef(null);
  function cancel() {
    clearTimeout(timer.current);
    dialog.current?.close();
  }
  useEffect(()=>{
    window.addEventListener('pagehide',cancel);
    return ()=>{
      window.removeEventListener('pagehide',cancel);
      clearTimeout(timer.current);
    };
  },[]);
  function launch(event) {
    if(event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey)return;
    event.preventDefault();
    if(dialog.current.open)return;
    dialog.current.showModal();
    timer.current=setTimeout(()=>window.location.assign(props.href),2000);
  }
  return <>
    <a {...props} onClick={launch}>{children}</a>
    {createPortal(<dialog ref={dialog} className="aviator-loader" aria-label="Loading Aviator" onCancel={cancel}>
      <span role="status">Loading Aviator…</span>
      <progress aria-label="Loading" />
    </dialog>,document.body)}
  </>;
}

export default function GameCard({ game, onNotice, onLottery, children, className }) {
  const aviator = game.id==='aviator' || /^(spribe[ -]?)?aviator$/i.test(game.title?.trim());
  const Card = aviator ? AviatorLink : lotteryIds.has(game.id) ? Link : 'button';
  const action = aviator ? {href:'/aviator.html'} : Card==='button' ? {type:'button','aria-haspopup':'dialog',onClick:()=>onNotice(game)} : {
    to: '/game/' + game.id,
    onPointerEnter: () => import('../pages/Game.jsx').catch(() => {}),
    onClick: e => {
      if (e.button || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      e.preventDefault();
      onLottery(game.id);
    }
  };
  return (
    <Card
      {...action}
      className={className||"club-card"}
      style={{
        '--from': game.from || '#24358c',
        '--to': game.to || '#4057d7'
      }}
    >
      {children||<>
      <HomeImage id={game.artId || game.id} upload={game.thumbnail} />
      {(game.isNew||game.featured||game.popular)&&<small className="club-tag">{game.isNew?'NEW':game.featured?'₹':'HOT'}</small>}
      <strong>
        {game.title}
      </strong>
      </>}
    </Card>
  );
}
