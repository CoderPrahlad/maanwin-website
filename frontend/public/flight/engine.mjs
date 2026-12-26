export const wait=5000;
export const money=n=>Math.round(n*100)/100;
export class Flight {
  constructor(now,random=Math.random,balance=1000){
    this.random=random;
    this.balance=balance;
    this.round=0;
    this.history=[];
    this.pads=Array.from({length:2},()=>({stake:10,auto:false,repeat:false,target:2}));
    this.start(now);
  }
  start(now){
    this.started=now;
    this.phase='waiting';
    this.time=now;
    this.round++;
    this.x=1;
    this.previous=this.bets||[];
    this.bets=Array.from({length:36},(_,i)=>({
      name:String.fromCharCode(97+i%26)+'***'+Math.floor(this.random()*10),avatar:i%7,
      amount:10*Math.ceil((36-i)*this.random()*10+1),target:money(1.04+this.random()**2*9)
    })).sort((a,b)=>b.amount-a.amount);
    for(const p of this.pads){
      p.bet=null;
      if(p.queued){
        this.place(p,p.queued.amount,p.queued.betId);
        p.queued=null;
      }
      else if(p.repeat)this.click(p);
    }
  }
  // Show incoming simulated bets in three batches before takeoff.
  feed(now){
    const step=Math.max(0,Math.floor((now-this.started)/2000));
    const mine=this.bets.filter(b=>b.mine);
    const players=this.bets.filter(b=>!b.mine);
    if(this.phase==='waiting')return mine.concat(players.slice(0,12*(step+1)).reverse());
    const offset=(step*5)%players.length;
    const rotated=players.slice(offset).concat(players.slice(0,offset));
    const recent=rotated.filter(b=>b.win && b.x>Math.exp((step*2000-wait-2000)/9000));
    return mine.concat(recent,rotated.filter(b=>!recent.includes(b)));
  }
  place(p,amount,betId){
    p.bet={name:'You '+(this.pads.indexOf(p)+1),amount,avatar:0,mine:true,target:p.auto?p.target:null,betId};
    this.bets.unshift(p.bet);
  }
  click(p,betId){
    if(this.phase==='flying'&&p.bet&&!p.bet.win)return this.pay(p.bet,this.x);
    if(p.queued||(this.phase==='waiting'&&p.bet)){
      const refund=p.queued&&typeof p.queued==='object'?p.queued.amount:(p.queued||p.bet.amount);
      this.balance=money(this.balance+refund);
      if(!p.queued){this.bets.splice(this.bets.indexOf(p.bet),1);p.bet=null;}
      p.queued=null;
      p.repeat=false;
      return 'Bet cancelled';
    }
    if(!Number.isInteger(p.stake)||p.stake<1||p.stake>10000)return 'Choose 1 to 10,000 whole INR';
    if(p.auto&&!(p.target>=1.01&&p.target<=100))return 'Choose a target from 1.01 to 100';
    if(p.stake>this.balance){p.repeat=false;return 'Not enough wallet balance · Deposit in Wallet';}
    this.balance=money(this.balance-p.stake);
    if(this.phase==='waiting')this.place(p,p.stake,betId);
    else p.queued={amount:p.stake,betId};
  }
  pay(b,x){
    b.x=x;
    b.win=money(b.amount*x);
    if(b.mine){
      this.balance=money(this.balance+b.win);
      return this.message='Cashed out '+b.win.toFixed(2)+' INR at '+x.toFixed(2)+'x';
    }
  }
  tick(now){
    if(this.phase==='waiting'&&now>=this.time+wait){
      if(this.fair&&!this.fair.result)return;
      this.phase='flying';
      this.time=this.fair?.takeoff??(this.fair?now:this.time+wait);
      this.end=this.fair?.result??Math.min(100,Math.floor(100/Math.max(.001,this.random()))/100);
    }
    if(this.phase==='flying'){
      if(this.fair?.takeoff)this.end=this.fair.result;
      this.x=Math.min(100,this.end,Math.floor(100*Math.exp((now-this.time)/9000))/100);
      for(const b of this.bets){
        if(this.fair&&b.mine)continue;
        if(b.win&&b.x>=this.end){delete b.win;delete b.x;}
        if(!b.win&&b.target&&b.target<=this.x&&b.target<this.end)this.pay(b,b.target);
      }
      if(this.x>=this.end){
        this.phase='ended';
        this.history=[this.end,...this.history.slice(0,49)];
        this.time=now;
      }
    } else if(this.phase==='ended'&&now-this.time>=2500){
      if(this.fair&&!this.nextFair)return;
      if(this.fair){this.fair=this.nextFair;this.nextFair=null;}
      this.start(this.fair?.takeoff!=null?this.fair.takeoff-wait:now);
    }
  }
}
