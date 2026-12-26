import {confirmCashout} from './cashout.mjs';

export function panelAction(game,pad){
  if(pad.queued)return 'cancel';
  if(pad.bet&&!pad.bet.win){
    if(game.phase==='waiting')return 'cancel';
    if(game.phase==='flying')return 'cash';
  }
  return 'place';
}

function removeBet(game,pad,betId){
  if(pad.queued?.betId===betId)pad.queued=null;
  if(pad.bet?.betId===betId){
    game.bets=game.bets.filter(b=>b!==pad.bet);
    pad.bet=null;
  }
}

// Apply the receipt to the original action, never reinterpret a click after an await.
export async function submitPanel(game,pad,api){
  const action=panelAction(game,pad);
  if(action==='cash'){
    const bet=pad.bet;
    bet.pendingCashout=confirmCashout(game,bet,game.x,api);
    try{
      await bet.pendingCashout;
      return 'Cashed out '+bet.win.toFixed(2)+' INR at '+bet.x.toFixed(2)+'x';
    }finally{
      delete bet.pendingCashout;
    }
  }
  if(action==='cancel'){
    const id=(pad.queued||pad.bet).betId;
    if(!id)throw new Error('Missing bet reference. Check My Bet History.');
    const result=await api.cancel(id);
    removeBet(game,pad,id);
    game.balance=result.balance;
    return 'Bet cancelled';
  }

  if(game.fair&&game.phase!=='waiting')throw new Error('Wait for the next round.');
  const amount=pad.stake;
  if(!Number.isInteger(amount)||amount<1||amount>10000)throw new Error('Choose 1 to 10,000 whole INR');
  if(pad.auto&&!(pad.target>=1.01&&pad.target<=100))throw new Error('Choose a target from 1.01 to 100');
  const targetRound=game.round+Number(game.phase!=='waiting');
  const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
  const receipt=await api.bet(id)(amount,game.fair?.key,pad.auto?pad.target:null);
  if(receipt.betId!==id||Number(receipt.stake)!==amount||!Number.isFinite(receipt.balance)){
    throw new Error('Check My Bet History before placing another bet.');
  }
  game.balance=receipt.balance;
  if(game.fair&&game.round!==targetRound)return 'Bet accepted. Check My Bet History for the result.';
  if(game.round<targetRound){
    pad.queued={amount,betId:id};
    return 'Bet confirmed for next round';
  }
  if(game.round===targetRound&&(game.phase==='waiting'||(game.fair&&game.phase==='flying'))){
    game.place(pad,amount,id);
    return 'Bet confirmed';
  }
  if(game.fair)return 'Bet accepted. Check My Bet History for the result.';
  // No late entry into a flight that already started.
  try{
    const refund=await api.cancel(id);
    game.balance=refund.balance;
    return 'Round already started. Bet refunded.';
  }catch{
    throw new Error('Late bet. Check My Bet History for refund status.');
  }
}
