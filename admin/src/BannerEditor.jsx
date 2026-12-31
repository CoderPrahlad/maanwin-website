import {createElement,useRef,useState} from 'react';
import {bannerMarks} from '../../shared/bannerMarks.mjs';

const types={logo:'Site logo',name:'Site name',text:'Custom text',cover:'Colour only'};
const clamp=(n,max)=>Math.min(max,Math.max(0,Math.round(n)));

export default function BannerEditor({slot,src,title,site,marks,change,disabled}){
  const [index,select]=useState(0);
  const drag=useRef(null);
  const active=marks[index];
  function update(i,patch){
    const box={...marks[i],...patch};
    box.x=clamp(box.x,100-box.w);
    box.y=clamp(box.y,100-box.h);
    change(marks.map((m,j)=>i===j?box:m));
  }
  function events(i){
    return {
      onPointerDown(e){
        e.preventDefault();
        select(i);
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current={x:e.clientX,y:e.clientY,box:marks[i],rect:e.currentTarget.parentElement.getBoundingClientRect()};
      },
      onPointerMove(e){
        if(!drag.current||!e.currentTarget.hasPointerCapture(e.pointerId))return;
        const {x,y,box,rect}=drag.current;
        update(i,{x:box.x+(e.clientX-x)*100/rect.width,y:box.y+(e.clientY-y)*100/rect.height});
      },
      onLostPointerCapture(){drag.current=null;}
    };
  }
  const aspectRatio=slot.startsWith('slide')?'640/300':/^promo[012]$/.test(slot)?'1':
    slot.startsWith('promo')?'690/280':slot==='support'?'2.88':slot==='jackpot'?'1868/842':undefined;
  return <div style={{minWidth:0}}>
    <div style={{position:'relative',aspectRatio,overflow:'hidden',borderRadius:10,background:'#101420'}}>
      <img src={src} draggable={false} alt={title+' preview'} style={{display:'block',width:'100%',height:aspectRatio?'100%':'auto',
        objectFit:slot.startsWith('slide')||slot==='support'?'cover':aspectRatio==='1'?'contain':'fill'}}/>
      {bannerMarks(createElement,marks,site,disabled?null:{index,events})}
    </div>
    <fieldset disabled={disabled} style={{display:'grid',gap:10,border:0,padding:0,marginTop:14,minWidth:0}}>
      <strong>Logo & name</strong>
      <small>Drag a box over the old branding. Adjust its size and colour, then publish the banner.</small>
      <div className="dash-tools">
        {marks.map((m,i)=><button type="button" key={i} aria-pressed={index===i} onClick={()=>select(i)}>
          {i+1}. {types[m.type]}</button>)}
        <button type="button" disabled={disabled||marks.length>=8} onClick={()=>{
          select(marks.length);
          change([...marks,{type:'logo',x:5,y:6,w:26,h:16,bg:'#101420',fg:'#ffffff',text:''}]);
        }}>+ Add box</button>
      </div>
      {active&&<>
        <select aria-label="Branding content" value={active.type} onChange={e=>update(index,{type:e.target.value})}>
          {Object.entries(types).map(([value,label])=><option key={value} value={value}>{label}</option>)}
        </select>
        {active.type==='text'&&<input aria-label="Custom text" placeholder="Enter text" maxLength={80} value={active.text}
          onChange={e=>update(index,{text:e.target.value})}/>}
        {Object.entries({x:'Left',y:'Top',w:'Width',h:'Height'}).map(([k,label])=>
          <label key={k} style={{display:'grid',gridTemplateColumns:'100px 1fr',alignItems:'center'}}>{label} {active[k]}%
            <input type="range" min={k==='x'||k==='y'?0:3} max={k==='x'?100-active.w:k==='y'?100-active.h:100}
              value={active[k]} onChange={e=>update(index,{[k]:Number(e.target.value)})}/>
          </label>)}
        <div className="dash-tools">
          <label>Background <input type="color" value={active.bg} onChange={e=>update(index,{bg:e.target.value})}/></label>
          <label>Text <input type="color" value={active.fg} onChange={e=>update(index,{fg:e.target.value})}/></label>
          <button type="button" onClick={()=>{change(marks.filter((_,i)=>i!==index));select(0);}}>Remove box</button>
        </div>
      </>}
    </fieldset>
  </div>;
}
