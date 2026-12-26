// Keep the original bet reference even if the next round starts during the request.
export async function confirmCashout(game,bet,requested,api){
  const result=await api.cashout(bet.betId,requested);
  if(result.betId!==bet.betId||!Number.isFinite(result.payout)||!Number.isFinite(result.multiplier)){
    throw new Error('Cash-out status unknown. Check My Bet History.');
  }
  bet.x=result.multiplier;
  bet.win=result.payout;
  // Older servers omit the balance when replying to a duplicate request.
  const wallet=Number.isFinite(result.balance)?result:await api.state();
  if(!Number.isFinite(wallet.balance))throw new Error('Cash-out recorded. Refresh wallet balance.');
  game.balance=wallet.balance;
}
