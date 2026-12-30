import {Link} from 'react-router-dom';
import {Avatar,Copy} from '../components/Member';
import AccountIcon from '../components/AccountIcon';
import {useLanguage} from '../Language';
import './ProfileHome.css';

const image=name=>'/images/profile/'+name;
const rows=[
  ['notification','Notifications','Notifications','Notification'],
  ['coupon','Coupons','Coupons'],
  ['balance','Balance Record','Transaction history'],
  ['history','Game History','Game history'],
  ['stats','Game Statistics','Game statistics'],
  ['security','Account & Security','Account & Security','Change password'],
  ['support','Live Support','Support'],
  ['gift','Gifts','/activity'],
  ['language','Language','Language'],
  ['settings','Settings','Settings']
];

export default function ProfileHome({me,balance,bonus,error,refresh,refreshing,open,unread,message,onLogout}){
  const {lang,t}=useLanguage();
  const edit=()=>open('Edit profile');
  const vip=Number(me.vip_level)||0;
  return <div className="profile-home">
    <div className="profile-cover">
      <button className="profile-face" onClick={edit} aria-label={t('Edit profile')}>
        {me.avatar_url?<Avatar id={me.avatar_url}/>:<img src={image('1-BpxbCNk8.webp')} alt=""/>}
      </button>
      <div className="profile-name">
        <Copy text={String(me.public_id)} className="profile-uid">UID：{me.public_id}</Copy>
        <button onClick={edit}><span>{me.nickname||'Member '+me.public_id}</span><img src={image('edit.svg')} alt={t('Edit profile')}/></button>
      </div>
      <button className="profile-rank" onClick={()=>open('VIP')}>
        {vip?<AccountIcon name="badge" size={40}/>:<img loading="lazy" decoding="async" src={image('icon_VIP0-e96f7a12.webp')} alt=""/>}
        <span>VIP{vip}</span>
      </button>
    </div>
    <div className="profile-funds">
      <button className="profile-money" disabled={refreshing} onClick={refresh} aria-label={t('Total balance')+' '+balance+' · Refresh'}>
        <strong>{balance}</strong><img className={refreshing?'animate-spin':''} src={image('refresh.svg')} alt=""/>
      </button>
      <Link to="/wallet?from=account"><img loading="lazy" decoding="async" src={image('icon_mine_dep-193644b5.webp')} alt=""/>{t(me.demo?'Wallet':'Deposit')}</Link>
      <button onClick={()=>open('Withdraw')}><img loading="lazy" decoding="async" src={image('icon_mine_with-50d501ce.webp')} alt=""/>{t('Withdraw')}</button>
    </div>
    {!me.demo&&Number.isFinite(bonus)&&<div className="ac-notice">Bonus balance · ₹{bonus.toLocaleString('en-IN')}</div>}
    {(message||error)&&<p className="ac-notice" role="status">{error||message}</p>}
    <div className="profile-list">
      {rows.map(([icon,label,target,key])=>{
        const content=<><img loading="lazy" decoding="async" src={image(icon+'.svg')} alt=""/><span>{lang.id==='en'?label:t(key||(target.startsWith('/')?label:target))}</span>
          {icon==='notification'&&unread>0&&<b>{unread}</b>}
          {icon==='language'&&<small>{lang.id.toUpperCase()}</small>}<i aria-hidden="true"/></>;
        return target.startsWith('/')?<Link key={icon} to={target}>{content}</Link>:
          <button key={icon} onClick={()=>open(target)}>{content}</button>;
      })}
    </div>
    <button className="profile-exit" onClick={onLogout}>{t('Log out')}</button>
  </div>;
}
