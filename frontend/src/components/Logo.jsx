import {Art,useSite} from './Site';
export default function Logo({fallback}) {
  const {site}=useSite();
  return <Art src={site?.logo||'/images/maanwin/logo.webp'} className="max-h-8 max-w-28 object-contain" alt={site.title} fallback={fallback||<strong>{site.title}</strong>}/>;
}
