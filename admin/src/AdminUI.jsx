import {useState} from 'react';
import {RefreshCw,CalendarDays} from 'lucide-react';
import {when,inputIST} from '../../shared/ist.mjs';
import {useApi,Load,Pager} from './Users';

export function StatusBadge({value}){
  return <span className={'wd-status '+String(value).toLowerCase()}>{value||'—'}</span>;
}
function Range({range,change}){
  return <div className="mw-range"><CalendarDays size={15}/>
    <input type="date" aria-label="From date IST" value={range[0]} max={range[1]} onChange={e=>change([e.target.value,range[1]])}/>
    <span>–</span><input type="date" aria-label="To date IST" value={range[1]} min={range[0]} onChange={e=>change([range[0],e.target.value])}/>
  </div>;
}
function within(row,[start,end]){
  const day=inputIST(row.created_at).slice(0,10);
  return (!start||day>=start)&&(!end||day<=end);
}
export function usePageFilter(items,page,field){
  const [range,setRange]=useState(['','']);
  const [sort,set]=useState('');
  const rows=items?.filter(row=>within(row,range));
  if(sort)rows?.sort((a,b)=>sort==='old'?new Date(a.created_at)-new Date(b.created_at):
    field==='Name'?String(a.nickname||'').localeCompare(b.nickname||''):Number(b.amount)-Number(a.amount));
  return [rows,items&&<div className="dash-tools mw-pagefilter">
    <small>Page {page} · {rows.length} of {items.length}</small>
    <Range range={range} change={setRange}/>
    <select aria-label="Sort this page" value={sort} onChange={e=>set(e.target.value)}>
      <option value="">Default order</option><option value="old">Oldest first</option>
      <option value="field">{field==='Name'?'Name A–Z':'Highest amount'}</option>
    </select>
    {field==='Amount'&&<b>Page total · ₹{rows.reduce((sum,r)=>sum+Number(r.amount),0).toLocaleString('en-IN')}</b>}
    <button type="button" onClick={()=>{setRange(['','']);set('');}}>Reset</button>
  </div>];
}
function DataTable({columns,rows}){
  return <div className="dash-table"><table><thead><tr>{columns.map(([name])=><th key={name}>{name}</th>)}</tr></thead>
    <tbody>{rows.map((row,i)=><tr key={i}>{columns.map(([name,render])=><td key={name}>{render(row)??'—'}</td>)}</tr>)}</tbody>
  </table>{!rows.length&&<p>No records match these filters.</p>}</div>;
}
export function ActivityTable({table}){
  const state=useApi('/content?table='+table,30000);
  const [page,setPage]=useState(1),[q,search]=useState(''),[kind,setKind]=useState(''),[range,setRange]=useState(['','']);
  const plays=table==='plays';
  const raw=state.data?.[table]||[];
  const group=r=>plays?r.game:r.success?'Success':'Failed';
  const rows=raw.filter(r=>within(r,range)&&(!kind||group(r)===kind)&&[r.public_id,group(r),r.nickname,r.round_id].join(' ').toLowerCase().includes(q.trim().toLowerCase()));
  const cols=[['User ID',r=><b>{r.public_id}</b>]];
  const fields=plays?{game:'Game',round_id:'Round',selection:'Selection',amount:'Amount',result:'Result',status:'Status'}:{nickname:'Name',ip_address:'IP address',device:'Device',browser:'Browser'};
  for(const [key,label] of Object.entries(fields))if(raw.some(r=>r[key]!=null))cols.push([label,r=>String(r[key]??'—')]);
  if(!plays)cols.push(['Status',r=><StatusBadge value={group(r)}/>]);
  cols.push(['Date and time · IST',r=>when(r.created_at)]);
  const current=Math.min(page,Math.ceil(rows.length/15)||1);
  return <section className="surface">
    <div className="dash-tools">
      <input aria-label="Search records" type="search" placeholder="Search records" value={q} onChange={e=>{search(e.target.value);setPage(1)}}/>
      <select value={kind} aria-label={plays?'Game':'Status'} onChange={e=>{setKind(e.target.value);setPage(1)}}>
        <option value="">{plays?'All games':'All statuses'}</option>{[...new Set(raw.map(group))].map(name=><option key={name}>{name}</option>)}
      </select>
      <Range range={range} change={v=>{setRange(v);setPage(1)}}/>
      <button onClick={state.reload}><RefreshCw size={14}/> Refresh</button>
    </div>
    <Load state={state}/>
    {state.data&&<><p>Latest {raw.length} entries · {rows.length} matching</p>
      <DataTable columns={cols} rows={rows.slice((current-1)*15,current*15)}/>
      <Pager page={current} set={setPage} total={rows.length} limit={15}/></>}
  </section>;
}

export function Participation({go}){
  const state=useApi('/content?table=plays',60000);
  if(!state.data)return <Load state={state}/>;
  const rows=state.data.plays||[];
  const counts=new Map();
  rows.forEach(r=>counts.set(r.game,(counts.get(r.game)||0)+1));
  const items=[...counts].sort((a,b)=>b[1]-a[1]);
  if(items.length>5)items.splice(4,items.length,['Other',items.slice(4).reduce((n,r)=>n+r[1],0)]);
  let angle=0;
  const colors=['var(--primary)','#42bbab','#779aff','#e58083','#a18ac9'];
  const stops=items.map(([,n],i)=>{const start=angle;angle+=360*n/rows.length;return colors[i]+' '+start+'deg '+angle+'deg'});
  return <div className="dash-charts">
    <section className="surface"><h3>Recent game participation</h3>
      <div className="mw-games"><div className="dash-ring" style={{background:rows.length?'conic-gradient('+stops.join(',')+')':'var(--border)'}}><b>{rows.length}</b></div>
      <div>{items.map(([game,n],i)=><p key={game} style={{color:colors[i]}}>● {game} · {n}</p>)}</div></div>
    </section>
    <section className="surface"><h3>Recent game activity</h3>
      <DataTable rows={rows.slice(0,4)} columns={[[ 'User',r=>r.public_id],['Game',r=>r.game],['IST',r=>when(r.created_at)]]}/>
      <button onClick={()=>go('Game activity')}>All activity →</button>
    </section>
  </div>;
}
