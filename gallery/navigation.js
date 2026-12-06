const navKey='fabform-gallery-v1:catalog-position';
const category=()=>location.hash==='#architecture'?'architecture':'vehicles';
function remember(id){
  try{sessionStorage.setItem(navKey,JSON.stringify({category:id,scroll:window.scrollY}));}catch{}
}
document.addEventListener('click',e=>{
  const a=e.target.closest('a.card');if(a)remember(a.closest('section').id);
});
window.addEventListener('pagehide',()=>remember(document.querySelector('#architecture').getBoundingClientRect().top<innerHeight/2?'architecture':category()));
window.addEventListener('pageshow',()=>{
  if(location.hash)return;
  if(performance.getEntriesByType('navigation')[0]?.type!=='back_forward')return;
  try{const p=JSON.parse(sessionStorage.getItem(navKey));if(p&&Number.isFinite(p.scroll))scrollTo(0,p.scroll);}catch{}
});
