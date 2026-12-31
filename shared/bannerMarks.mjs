// Percentages measured on the bundled artwork only. Uploaded artwork has
// independent composition and must not inherit these positions.
const box=(x,y,w,h,type='logo',bg='#080d13')=>({x,y,w,h,type,bg,fg:'#ffda83',text:''});
const topRight=box(70,6,27,14);
const promoLogo=box(4,10,25,14);
const placements={
  slide1:[box(1,10,23,12)],
  slide2:[box(63,20,29,16),box(5,51,21,10,'name')],
  slide3:[topRight],
  slide4:[box(76,6,21,13),box(30,64,21,10,'name')],
  slide5:[topRight],slide6:[topRight],slide7:[topRight],slide8:[topRight],slide9:[topRight],
  promo3:[box(4,7,25,15),box(62,18,26,16),box(6,56,19,10,'name')],
  promo8:[box(4,7,25,14)],
  referral:[box(60,17,14,12,'name','#101a25')],
  support:[box(18,4,44,32),box(83,3,14,14,'name')],
  jackpot:[box(25,73,48,20,'name','#480b16')],
  rules:[box(36,0,28,3),box(89,8,9,3)],
  invite:[box(34,13,36,13,'name','#670e08')]
};
for(let n=5;n<=13;n++)placements['promo'+n]??=[promoLogo];

export function automaticMarks(slot,site,uploaded){
  if(site?.autoBranding===false)return [];
  if(uploaded||!site||(!site.logo&&/^maan[. ]?win$/i.test(site.title||'Maan Win')))return [];
  return placements[slot]||[];
}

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
