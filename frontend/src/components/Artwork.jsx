import {createElement,useState} from 'react';
import {automaticMarks,bannerMarks} from '../../../shared/bannerMarks.mjs';
import artwork from '../../../shared/bannerArt.json';
import {useSite} from './Site';
import {localUpload} from './HomeImage';

export function Artwork({slot,alt,...props}){
  const {bannerArt,site}=useSite();
  const [failed,setFailed]=useState(null);
  if(!site.title)return null;
  const original=artwork[slot][2];
  const upload=localUpload(bannerArt?.[slot]);
  const src=upload===failed?null:upload;
  const saved=bannerArt?.[slot+'Marks'];
  const marks=upload&&!src?automaticMarks(slot,site):saved??automaticMarks(slot,site,src);
  const image=<img {...props} key={src||original} alt={alt} src={src||original} onError={()=>{
    if(src)setFailed(src);
  }}/>;
  if(!marks.length)return image;
  const icon=artwork[slot][0]==='Promo icons';
  return <div className="banner-mark-frame" style={{position:'relative',overflow:'hidden',
    height:slot.startsWith('slide')?'100%':icon?'calc(10 * var(--u))':undefined,
    width:icon?'34%':'100%',margin:icon?'0 auto 6px':undefined}}>
    {image}
    {bannerMarks(createElement,marks,site)}
  </div>;
}
