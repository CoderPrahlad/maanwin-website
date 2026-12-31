import {Artwork} from '../components/Artwork';
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Panel,useRemote} from '../components/Member';

const offers=[
  ['Club news'],['Lucky Wheel','/activity?view=wheel'],['VIP Level Up','/account?view=VIP'],
  ['Member Support','/account?view=Support'],['Invite a Friend','/promotion'],
  ['Weekly Pass','/activity?view=weekly'],['Enter Gift Code','/promotion?view=Gift%20Code'],
  ['Invite Friends','/promotion'],['Cashback','/activity?view=events'],
  ['Weekly Deposit Missions','/activity?view=weekly'],['Daily Check-in Rewards','/activity?view=daily']
];
const tabs=['Self Claim','Regular','Earn Now'];
const groups=[offers,offers.filter((_,i)=>[0,1,2,3,5,6,9,10].includes(i)),[offers[4],offers[7],offers[8]]];

export default function Promo(){
  const [tab,setTab]=useState(0);
  const [detail,setDetail]=useState(null);
  const checkin=useRemote('/club/checkin',20000);
  const vip=useRemote('/club/vip',60000);
  const progress={
    'Lucky Wheel':[checkin.data?.deposited,500],
    'VIP Level Up':[vip.data?.exp,vip.data?.tiers?.find(t=>t.exp>vip.data.exp)?.exp],
    'Daily Check-in Rewards':[checkin.data?.deposited,checkin.data?.days?.[checkin.data.count]?.minimum]
  };
  return <section className="promo-page">
    <header className="catalog-title"><Link to="/" aria-label="Home">‹</Link>Promotions</header>
    <nav aria-label="Promotions">{tabs.map((name,i)=><button key={name} onClick={()=>setTab(i)} aria-pressed={tab===i}>
      <Artwork loading="lazy" decoding="async" slot={'promo'+i} alt=""/>{name}
    </button>)}</nav>
    <p>Offer previews · Check availability and terms before depositing.</p>
    {groups[tab].map(offer=>{
      const [name,to]=offer;
      const [value,goal]=progress[name]||[];
      return <button key={name} className="promo-banner" onClick={()=>setDetail({name,to})}>
        <Artwork slot={'promo'+(offers.indexOf(offer)+3)} alt={name} loading="lazy"/>
        {goal&&Number.isFinite(value)&&<span><progress value={value} max={goal}/>₹{value}/₹{goal}</span>}
        {name==='Enter Gift Code'&&<span>{name}</span>}
      </button>;
    })}
    {detail&&<Panel title={detail.name} onClose={()=>setDetail(null)}>
      <p>This banner is a preview. Only rewards listed in your account are available.</p>
      {detail.to&&<Link className="promo-open" to={detail.to}>View details →</Link>}
    </Panel>}
  </section>;
}
