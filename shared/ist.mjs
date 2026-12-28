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
const periodCodes = {
  wingo: {30:'10005', 60:'10001', 180:'10002', 300:'10003'},
  k3: {60:'10101', 180:'10102', 300:'10103', 600:'10104'},
  '5d': {60:'10201', 180:'10202', 300:'10203', 600:'10204'}
};
export function periodId(value,game,seconds) {
  const code=periodCodes[game]?.[Number(seconds)];
  if(code && value!=null && value!==''){
    const close=Number(value);
    if(Number.isSafeInteger(close)){
      // The round closing at UTC midnight belongs to the previous day.
      const start=new Date(close-Number(seconds)*1000);
      if(Number.isFinite(start.getTime())){
        const date=start.toISOString().slice(0,10).replaceAll('-','');
        const elapsed=start.getUTCHours()*3600+start.getUTCMinutes()*60+start.getUTCSeconds();
        return date+code+String(1+Math.floor(elapsed/seconds)).padStart(4,'0');
      }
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
