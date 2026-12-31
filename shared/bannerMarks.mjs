// Both React apps pass their own createElement so the preview and public page
// use the same geometry without sharing a React installation.
export function bannerMarks(h, marks, site, edit){
  return marks.map((m,i)=>{
    const label=m.type==='text'?m.text:site.title||'Maan Win';
    const width=Math.max(80,Array.from(label).length*40);
    const content=m.type==='cover'?null:m.type==='logo'&&site.logo
      ?h('svg',{width:'100%',height:'100%'},h('image',{href:site.logo,x:'3%',y:'5%',width:'94%',height:'90%',preserveAspectRatio:'xMidYMid meet'}))
      :h('svg',{width:'100%',height:'100%',viewBox:'0 0 '+width+' 80'},
        h('text',{x:'50%',y:60,textAnchor:'middle',fontFamily:'Arial, sans-serif',fontWeight:700,fontSize:54,
          fill:m.fg,textLength:width-16,lengthAdjust:'spacingAndGlyphs'},label));
    return h('div',{key:i,'aria-hidden':true,style:{
      position:'absolute',left:m.x+'%',top:m.y+'%',width:m.w+'%',height:m.h+'%',
      background:m.bg,overflow:'hidden',lineHeight:0,pointerEvents:edit?'auto':'none',
      touchAction:'none',cursor:edit?'move':undefined,
      outline:edit?.index===i?'2px dashed #ffbd44':undefined
    },...edit?.events(i)},content);
  });
}
