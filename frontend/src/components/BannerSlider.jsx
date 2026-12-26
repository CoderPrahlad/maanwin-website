import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { localUpload } from './HomeImage.jsx';

const slides = [
  'Deposit rewards','Club update','Invite friends','First deposit bonus','Weekly pass',
  'Invite friends and earn more','Lucky wheel','Retail partners','VIP rewards'
].map((title,i)=>({title,src:'/images/maanwin/banner-'+(i+1)+'.webp'}));

export default function BannerSlider({banners=[]}) {
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState([]);
  const custom = banners.map(b => ({ ...b, src: localUpload(b.image_url) }))
    .filter(b => b.src && !failed.includes(b.src));
  const gallery=[...slides,...custom];
  const count=gallery.length;
  const active = index % count;
  useEffect(() => {
    if (paused || reduced || count<2) return;
    const timer = setTimeout(() => setIndex((index + 1) % count), 5500);
    return () => clearTimeout(timer);
  }, [index, paused, reduced,count]);
  const ad=gallery[active];
  const onImageError = event => {
    const src = event.currentTarget.getAttribute('src');
    setFailed(paths => [...paths, src]);
  };
  return (
    <section className="club-banner" aria-label="Featured games">
      <AnimatePresence initial={false}>
        <motion.div key={ad.src} className="absolute inset-0"
          initial={{ opacity:0, x:25 }} animate={{ opacity:1, x:0 }}
          exit={{ opacity:0 }} transition={{ duration: reduced ? 0 : .35 }}>
          {active<slides.length?<div className="lobby-poster">
            <img src={ad.src} alt={ad.title} draggable="false"/>
            {active!==5&&<small>Offer preview</small>}
          </div>:<Link to={/^\/(wallet|activity|promotion|account|game\/[a-z0-9-]+)?$/.test(ad.link_url)?ad.link_url:'/'}>
            <img alt="Club promotion" referrerPolicy="no-referrer" src={ad.src} onError={onImageError}/>
          </Link>}
        </motion.div>
      </AnimatePresence>
      {count>1 && <div className="club-banner-controls">
        {Array.from({length:count},(_,i) => <button className="p-2" key={i} aria-label={'Show banner '+(i+1)}
          aria-pressed={i === active} onClick={() => setIndex(i)}>
          <span className={'block h-1.5 rounded-full ' + (i === active ? 'w-5 bg-white' : 'w-1.5 bg-white/50')} />
        </button>)}
        {!reduced && <button className="absolute right-2 px-2 text-sm" aria-label={paused ? 'Resume' : 'Pause'}
          onClick={() => setPaused(!paused)}>{paused ? '▶' : 'Ⅱ'}</button>}
      </div>}
    </section>
  );
}
