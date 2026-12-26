// The summary is a simulation. Only the visible sample is saved in round history.
export const maxTotal=1506;
export function simulatedSummary(random=Math.random){
  let total,round,extra,paid,win;
  return game=>{
    const sample=game.bets.filter(b=>!b.mine);
    if(game.round!==round){
      const minimum=sample.length;
      const skip=total>=minimum && total<=maxTotal;
      const choices=maxTotal-minimum+1-Number(skip);
      let next=minimum+Math.floor(random()*choices);
      if(skip&&next>=total)next++;
      total=next;
      round=game.round;
      paid=win=0;
      extra=Array.from({length:total-sample.length},()=>({
        target:Math.round(104+Math.random()**2*900),
        stake:10*(1+Math.floor(Math.random()*100))
      })).sort((a,b)=>a.target-b.target);
    }
    const x=Math.round(game.x*100);
    while(paid<extra.length && extra[paid].target<=x && extra[paid].target<Math.round(game.end*100)){
      const bet=extra[paid++];
      win+=bet.stake*bet.target;
    }
    const winners=sample.filter(b=>b.win);
    return {total,paid:paid+winners.length,win:win/100+winners.reduce((sum,b)=>sum+b.win,0)};
  };
}
