const $=id=>document.getElementById(id);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const packets=Array.from({length:8},(_,i)=>{const p=document.createElement('span');p.textContent=String(i+1).padStart(2,'0');p.style.setProperty('--tilt',(i%3-1)*4+'deg');return p;});
$('road-intro').querySelector('.road-packets').append(...packets);
let openTimer, loadViewer;
function openBox(){
 if($('road-intro').hasAttribute('data-open'))return;
 $('road-intro').dataset.open='';
 $('open-cover').disabled=$('open-box').disabled=true;
 openTimer=setTimeout(()=>{
  $('pack-heading').textContent='準備組裝';
  $('pack-note').textContent='從第 1 袋、第 1 步開始。進入後可切換袋號或逐步查看。';
  $('open-box').hidden=true;
  $('start-build').hidden=false;
  $('start-build').focus({preventScroll:true});
 },reduced.matches?0:660);
}
function resetBox(){
 clearTimeout(openTimer);delete $('road-intro').dataset.open;
 $('open-cover').disabled=$('open-box').disabled=false;
 $('pack-heading').textContent='盒裝展示';
 $('pack-note').textContent='打開盒蓋，按袋查看零件，再從說明書第一步開始。';
 $('open-box').hidden=false;$('start-build').hidden=true;
}
function enter(s){
 clearTimeout(openTimer);window.roadInitialStep=s;
 document.body.dataset.experience=s===1?'build':'model';
 $('road-intro').hidden=true;$('viewer-layout').hidden=false;$('rebox').hidden=false;
 if(window.roadSetStep)window.roadSetStep(s);
 loadViewer??=import('./viewer.js?v=play-bag-20261203').catch(err=>{
  $('loading').textContent='無法載入互動 3D，仍可查看盒裝料表及下載 CSV。';console.warn(err);
 });
 if(!document.documentElement.dataset.vehicleEmbed)$('viewer-layout').scrollIntoView({block:'start',behavior:reduced.matches?'auto':'smooth'});
 $('stage').tabIndex=-1;if(!document.documentElement.dataset.vehicleEmbed)$('stage').focus({preventScroll:true});
 return loadViewer;
}
$('open-box').onclick=$('open-cover').onclick=openBox;
$('start-build').onclick=()=>enter(1);$('view-complete').onclick=()=>enter(363);
$('rebox').onclick=()=>{
 window.roadPauseAssembly?.();$('stop').click();$('viewer-layout').hidden=true;$('rebox').hidden=true;
 $('road-intro').hidden=false;document.body.dataset.experience='box';resetBox();
 $('road-intro').scrollIntoView({block:'nearest'});$('open-box').focus({preventScroll:true});
};

const dialog=$('road-dialog'), body=$('road-dialog-body');
let bomRequest;
function el(tag,text){const e=document.createElement(tag);e.textContent=text;return e;}
function download(name,href){const a=el('a',name);a.href=href;a.download='';return a;}
function panel(title){$('road-dialog-title').textContent=title;body.replaceChildren();dialog.showModal();}
$('show-bom').onclick=async()=>{
 panel('零件 BOM');
 const note=el('p','套裝共 1,015 件：8 個組裝袋合計 1,014 件，另含 1 件隨盒拆件器。');
 const status=el('p','讀取料表…');status.setAttribute('role','status');
 body.append(note,download('下載 BOM CSV','bom-by-bag.csv'),status);
 try{
  bomRequest??=fetch('bom-by-bag.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).catch(err=>{bomRequest=null;throw err;});
  const {rows,columns}=await bomRequest;if(!status.isConnected)return;
  const input=document.createElement('input');input.className='bom-search';input.type='search';input.placeholder='搜尋 LEGO 元素料號';input.setAttribute('aria-label',input.placeholder);
  const table=document.createElement('table'), head=table.createTHead().insertRow(), data=table.createTBody();
  for(const name of ['零件小圖','料號','數量','出現袋號']){const th=el('th',name);th.scope='col';head.append(th);}
  const wrap=document.createElement('div');wrap.className='bom-wrap';wrap.append(table);
  const height=Math.ceil(rows.length/columns);
  function renderRows(){
   const filtered=rows.filter(r=>r.element.includes(input.value.trim()));
   data.replaceChildren(...filtered.map(({element,quantity,bags,tile})=>{
    const row=document.createElement('tr'), pic=row.insertCell(), tileEl=document.createElement('span');
    tileEl.className='road-bom-tile';tileEl.setAttribute('aria-hidden','true');
    tileEl.style.backgroundSize=(100*columns)+'% '+(100*height)+'%';
    tileEl.style.backgroundPosition=(100*(tile%columns)/(columns-1))+'% '+(100*Math.floor(tile/columns)/(height-1))+'%';
    pic.append(tileEl);
    row.append(el('td',element),el('td',quantity));
    const where=row.insertCell();where.className='road-bom-bags';
    if(bags.length)for(const [bag,n] of bags)where.append(el('span','第 '+bag+' 袋 × '+n));
    else where.append(el('span','隨盒拆件器（無指定袋號）'));
    return row;
   }));
   status.textContent=filtered.length+' 種元素 · '+filtered.reduce((a,r)=>a+r.quantity,0).toLocaleString('en-US')+' 件';
  }
  body.insertBefore(input,status);body.append(wrap);input.oninput=renderRows;renderRows();
  // Do not pop the keyboard open on mobile just for viewing the BOM.
 }catch{status.textContent='目前無法載入線上料表，請用上面的 CSV 連結。';}
};

$('show-export').onclick=()=>{
 panel('匯出 11380');
 body.append(el('p','GLB 是現行展示用整車模型，保留個別零件與顏色，不含動畫，也不是 CAD 實體。'));
 const links=document.createElement('div');links.className='download-links';
 const glb=el('button','匯出整車 GLB');glb.className='button primary';
 links.append(glb,download('分袋料表 CSV','bom-by-bag.csv'),download('逐步件數 CSV','official-step-quantity-qc.csv'),download('零件來源與授權','ATTRIBUTION.md'));
 body.append(links,el('p','修正版 STP214 尚未發布，會在鏈條驗證完成後另存雲端。'));
 const status=el('p','');status.setAttribute('role','status');body.append(status);
 glb.onclick=async()=>{
  glb.disabled=true;status.textContent='產生 GLB…';
  try{
   const {exportGlb}=await import('./export-glb.js?v=retail-11380');
   const blob=await exportGlb();
   const url=URL.createObjectURL(blob), a=download('',url);a.download='road-bike-11380.glb';a.click();
   setTimeout(()=>URL.revokeObjectURL(url),30000);status.textContent='已產生 GLB。';
  }catch(e){console.warn(e);status.textContent='無法匯出 GLB，請稍後再試。';}
  finally{glb.disabled=false;}
 };
};

if(new URL(location.href).searchParams.get('panel')==='bom')$('show-bom').click();
