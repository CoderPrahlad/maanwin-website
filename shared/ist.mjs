// API dates are UTC instants. Wall-clock inputs from publishing tools are IST.
const zone = 'Asia/Kolkata';
const parts = new Intl.DateTimeFormat('en-GB', {
  timeZone:zone, year:'numeric', month:'2-digit', day:'2-digit',
  hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'
});
function calendar(value) {
  if(value==null || value==='') return null;
  // Older provider JSON contains UTC SQL timestamps without a zone.
  if(typeof value==='string' && /^\d{4}-\d\d-\d\d[ T]\d\d:\d\d:\d\d(?:\.\d+)?$/.test(value))
    value=value.replace(' ','T')+'Z';
  const d=new Date(value);
  if(!Number.isFinite(d.getTime())) return null;
  const {year,month,day,hour,minute,second}=Object.fromEntries(parts.formatToParts(d).map(p=>[p.type,p.value]));
  return {date:day+'/'+month+'/'+year,iso:year+'-'+month+'-'+day,clock:hour+':'+minute+':'+second,
    time:String(Number(hour)%12||12).padStart(2,'0')+':'+minute+':'+second+(Number(hour)<12?' AM':' PM')};
}
export function dateIST(value) { return calendar(value)?.date ?? '—'; }
export function timeIST(value) { return calendar(value)?.time ?? '—'; }
export function timestampIST(value) {
  const c=calendar(value);
  return c ? c.iso+' '+c.clock : '—';
}
export function when(value) {
  const c=calendar(value);
  return c ? c.date+' '+c.time : '—';
}
// Use the round active at the reference instant, even mid-round (5 min).
const winGoStart=Date.parse('2026-12-26T23:06:00+05:30');
const winGoBase=new Map([
  [30,20261226100052108n],
  [60,20261226100011056n],
  [180,20261226100020354n],
  [300,20261226100030212n]
]);
export function periodId(value,game,seconds) {
  const base=game==='wingo'&&winGoBase.get(Number(seconds));
  if(base&&value!=null){
    const close=Number(value);
    if(Number.isSafeInteger(close)){
      const interval=Number(seconds)*1000;
      const index=Math.floor(close/interval)-1-Math.floor(winGoStart/interval);
      return String(base+BigInt(index));
    }
  }
  const c=calendar(value);
  return c ? (c.iso+c.clock).replace(/\D/g,'') : '—';
}
export function inputIST(value) {
  const c=calendar(value);
  return c ? c.iso+'T'+c.clock : '';
}
export function fromInputIST(value) {
  return value ? new Date(value+'+05:30').toISOString() : null;
}
