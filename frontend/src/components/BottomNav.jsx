import {useLanguage} from '../Language';
import { NavLink } from 'react-router-dom';
import '../pages/Lobby.css';

const items = [
  ['/', 'Home'],
  ['/promo', 'Promo'],
  ['/activity', 'Rewards'],
  ['/promotion', 'Earn'],
  ['/account', 'Profile']
];

export default function BottomNav() {
  const {t}=useLanguage();
  return <nav aria-label="Main navigation" className="lobby-nav">
    {items.map(([to,label],i)=><NavLink key={to} to={to} end aria-label={t(label)}>
      {i===2?<span className="nav-treasure" aria-hidden="true"><i/><i/>{[0,1,2,3,4].map(n=><b key={n}/>)}</span>:<>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fillRule="evenodd" d={[
          'M2 10 12 1l10 9v11q0 2-2 2h-5v-8H9v8H4q-2 0-2-2Z',
          'M5 2h4v2h6V2h4q2 0 2 2v17q0 2-2 2H5q-2 0-2-2V4q0-2 2-2M7 9v2h10V9zm0 5v2h7v-2zM10 1h4v2h-4z',
          '',
          'M2 7 17 2q2-1 2 3L8 7h12q2 0 2 2v11q0 2-2 2H4q-2 0-2-2Zm16 6a1.6 1.6 0 1 0 .1 0',
          'M12 1a11 11 0 1 1-.1 0M12 6a3.5 3.5 0 1 0 .01 0M5 18q7-8 14 0-7 6-14 0'
        ][i]}/></svg>
        <span>{t(label)}</span>
      </>}
    </NavLink>)}
  </nav>;
}
