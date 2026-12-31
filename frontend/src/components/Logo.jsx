import {Art,useSite} from './Site';
export default function Logo({fallback}) {
  const {site,logo}=useSite();
  if(!logo)return null;
  return <Art src={logo} className="max-h-8 max-w-28 object-contain" alt={site.title} fallback={fallback||<strong>{site.title}</strong>}/>;
}
