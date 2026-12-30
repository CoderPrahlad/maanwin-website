import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { localUpload } from './HomeImage.jsx';

const slides = [
  'Deposit rewards','Club update','Invite friends','First deposit bonus','Weekly pass',
  'Invite friends and earn more','Lucky wheel','Retail partners','VIP rewards'
].map((title,i)=>({title,src:'/images/maanwin/banner-'+(i+1)+'.webp'}));

export default function BannerSlider({banners=[]}) {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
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
    const timer = setInterval(() => !document.hidden && setIndex((index + 1) % count), 5500);
    return () => clearInterval(timer);
  }, [index, paused, reduced,count]);
  const ad=gallery[active];
  const onImageError = event => {
    const src = event.currentTarget.getAttribute('src');
    setFailed(paths => [...paths, src]);
  };
  return (
    <section className="club-banner" aria-label="Featured games">
      <div key={ad.src} className="absolute inset-0 banner-enter">
          {active<slides.length?<div className="lobby-poster">
            <img fetchpriority="high" src={ad.src} alt={ad.title} draggable="false"/>
          </div>:<Link to={/^\/(wallet|activity|promotion|account|game\/[a-z0-9-]+)?$/.test(ad.link_url)?ad.link_url:'/'}>
            <img alt="Club promotion" referrerPolicy="no-referrer" src={ad.src} onError={onImageError}/>
          </Link>}
      </div>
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
