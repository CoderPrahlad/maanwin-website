import {Link} from 'react-router-dom';
import {useRemote} from '../components/Member';
import './PaymentTheme.css';

export function PaymentTools({history,label}){
  return <div className="pay-tools">
    <Link to="/account?view=Support" aria-label="Live Support"><img src="/images/profile/pay-support.svg" alt=""/></Link>
    <button type="button" aria-label={label} onClick={history}><img src="/images/profile/pay-history.svg" alt=""/></button>
  </div>;
}

function cash(value){
  return Number.isFinite(value)?'₹'+value.toLocaleString('en-IN',{minimumFractionDigits:Number.isInteger(value)?0:2,maximumFractionDigits:2}):'—';
}

export function BalanceCards({balance,bonus,demo,refresh,busy,withdraw,enabled}){
  const status=useRemote(withdraw||demo?null:'/wallet/withdrawals?page=1',30000);
  const active=withdraw?enabled:status.data?.withdrawalsEnabled;
  const available=demo||active===false?0:active?balance:null;
  const card=<><span>Withdrawable</span><strong>{cash(available)}</strong></>;
  return <div className="pay-balances">
    <button type="button" disabled={busy} onClick={refresh} aria-label="Refresh wallet balance">
      <span>{demo?'Demo Balance':'Cash Balance'} ⟳</span>
      <strong>{demo?balance??'—':cash(balance)}</strong>
      {!demo&&Number.isFinite(bonus)&&<small>Bonus · {cash(bonus)}</small>}
    </button>
    {withdraw?<div>{card}</div>:<Link to="/account?view=Withdraw">{card}</Link>}
  </div>;
}
