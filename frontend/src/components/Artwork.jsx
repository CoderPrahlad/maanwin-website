import artwork from '../../../shared/bannerArt.json';
import {useSite} from './Site';
import {localUpload} from './HomeImage';

export function Artwork({slot,alt,...props}){
  const {bannerArt,site}=useSite();
  if(!site.title)return null;
  const original=artwork[slot][2];
  const src=localUpload(bannerArt?.[slot]);
  if(!src)return <img {...props} alt={alt} src={original}/>;
  return <img {...props} key={src} alt={alt} src={src} onError={event=>{
    if(event.currentTarget.getAttribute('src')!==original)event.currentTarget.src=original;
  }}/>;
}
