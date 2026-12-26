const legacyLogo='/api/games/media/b032786c9d82df94e583ed1fd7c04b8e71b15810ed97152466118783efb95748';
export const fallback=import.meta.env.BASE_URL+'maanwin.webp';
export const logoFor=site=>site?.logo&&site.logo!==legacyLogo&&!/khelv/i.test(site.logo)?site.logo:fallback;
export const midnight={background:'#080E1C',panel:'#111D32',accent:'#E8BD6E'};
export function palette(value){
  return !value||['background','panel','accent'].map(k=>value[k]).join().toLowerCase()==='#080f20,#101e38,#205fc3'?midnight:value;
}
