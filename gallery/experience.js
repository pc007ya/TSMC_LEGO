import {partTile} from '../propel-99211/part-tile.js';
const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const dialog = $('road-dialog');
const panelBody = $('road-dialog-body');
const edition = document.body.dataset.edition;
let catalogRequest, viewerRequest, timer, opened = false, desiredStep = 1, view;

async function getCatalog() {
  catalogRequest ??= fetch('catalog.json?v=' + edition).then(async r => {
    if (!r.ok) throw Error(String(r.status));
    const data = await r.json();
    if (data.revision !== edition) throw Error('資料版本不符，請重新整理。');
    return data;
  }).catch(error => { catalogRequest = undefined; throw error; });
  return catalogRequest;
}
function textEl(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}
function link(text, path) {
  const a = textEl('a', text);
  a.href = path; a.download = '';
  return a;
}
function openDialog(title) {
  $('road-dialog-title').textContent = title;
  panelBody.replaceChildren(); dialog.showModal();
}
async function openBox() {
  if (opened) return;
  opened = true;
  const tray = $('road-intro').querySelector('.road-packets');
  try {
    const {bagCount} = await getCatalog();
    if (!opened) return;
    tray.replaceChildren();
    for (let i = 0; i < bagCount; i++) {
      const packet = textEl('span', String(i + 1).padStart(2,'0'));
      packet.style.setProperty('--tilt',(i%3-1)*4+'deg'); tray.append(packet);
    }
    $('road-intro').dataset.open = '';
    $('open-cover').disabled = $('open-box').disabled = true;
    timer = setTimeout(() => {
      $('pack-heading').textContent='準備組裝';
      $('pack-note').textContent='從第 1 袋、第 1 步開始。進入後可切換袋號或逐步查看。';
      $('open-box').hidden=true; $('start-build').hidden=false; $('start-build').focus({preventScroll:true});
    },reduced.matches?0:660);
  } catch (error) {
    opened=false; $('pack-note').textContent='無法載入分袋資料；請重新整理或開啟 A4 說明書。'; console.error(error);
  }
}
async function enter(s) {
  desiredStep=s; clearTimeout(timer);
  document.body.dataset.experience=s===1?'build':'model';
  $('road-intro').hidden=true; $('viewer-layout').hidden=false; $('rebox').hidden=false;
  if(!document.documentElement.dataset.vehicleEmbed)$('viewer-layout').scrollIntoView({block:'start',behavior:reduced.matches?'auto':'smooth'});
  $('stage').tabIndex=-1; if(!document.documentElement.dataset.vehicleEmbed)$('stage').focus({preventScroll:true});
  try {
    viewerRequest ??= Promise.all([import('./propel-viewer.js?v='+edition),getCatalog()])
      .then(([module,catalog])=>module.initViewer(catalog))
      .catch(error=>{viewerRequest=undefined;throw error;});
    view=await viewerRequest;
    if ($('viewer-layout').hidden) return;
    view.select(desiredStep === 'full' ? view.totalSteps : desiredStep);
  } catch(error) {
    $('loading').textContent='3D 未能載入。可以開啟 A4 裝配說明，或下載 GLB。';console.error(error);
  }
}
$('open-box').onclick=$('open-cover').onclick=openBox;
$('start-build').onclick=()=>enter(1); $('view-complete').onclick=()=>enter('full');
$('rebox').onclick=()=>{
  clearTimeout(timer);opened=false;view?.pause();
  $('road-intro').hidden=false;$('viewer-layout').hidden=true;$('rebox').hidden=true;
  document.body.dataset.experience='box';delete $('road-intro').dataset.open;
  $('open-cover').disabled=$('open-box').disabled=false;
  $('pack-heading').textContent='盒裝展示';$('pack-note').textContent='打開盒蓋，按袋查看零件，再從說明書第一步開始。';
  $('open-box').hidden=false;$('start-build').hidden=true;$('open-box').focus({preventScroll:true});
};
$('show-bom').onclick=async()=>{
  openDialog('99211 零件 BOM');
  const status=textEl('p','讀取料表…');status.setAttribute('role','status');
  panelBody.append(link('下載 BOM CSV','GIANT-Propel-99211-BOM.csv'),status);
  try {
    const {columns,rows}=await getCatalog(); if(!status.isConnected)return;
    const search=document.createElement('input');search.type='search';search.className='bom-search';
    search.placeholder='搜尋料號或零件名稱';search.setAttribute('aria-label',search.placeholder);
    const table=document.createElement('table'),head=table.createTHead().insertRow(),body=table.createTBody();
    for(const label of ['零件小圖','料號／名稱','數量','出現袋號']){
      const th=textEl('th',label);th.scope='col';head.append(th);
    }
    const wrap=document.createElement('div');wrap.className='bom-wrap';wrap.append(table);
    const render=()=>{
      const needle=search.value.trim().toLowerCase(),selected=rows.filter(r=>[r.element,r.name,r.design].join(' ').toLowerCase().includes(needle));
      body.replaceChildren(...selected.map(r=>{
        const tr=document.createElement('tr');
        tr.insertCell().append(partTile(r,columns,rows.length));
        const ids=tr.insertCell();
        ids.append(textEl('strong',r.element),textEl('small',r.design?'Design '+r.design:'自製件'),textEl('small',r.name));
        tr.append(textEl('td',r.quantity));
        const bags=tr.insertCell();bags.className='road-bom-bags';
        for(const [bag,n] of r.bags)bags.append(textEl('span','第 '+bag+' 袋 × '+n));
        return tr;
      }));
      status.textContent=selected.length+' 種零件 · '+selected.reduce((sum,r)=>sum+r.quantity,0)+' 件';
    };
    panelBody.insertBefore(search,status);panelBody.append(wrap);search.oninput=render;render();
  }catch(error){status.textContent='無法載入料表，可下載 CSV。';}
};
$('show-export').onclick=()=>{
  openDialog('匯出 Giant Propel 99211');
  const links=document.createElement('div');links.className='download-links';
  const glb=link('下載整車 GLB','media/GIANT-Propel-99211.glb');glb.className='button primary';
  links.append(glb,link('A4 裝配說明 PDF','media/GIANT-Propel-99211-A4.pdf'),link('分袋料表 CSV','GIANT-Propel-99211-BOM.csv'),
               link('逐步件數 CSV','GIANT-Propel-99211-step-counts.csv'),link('零件來源與授權','media/ATTRIBUTION.md'));
  panelBody.append(textEl('p','GLB 保留逐件節點、材質與顏色，可匯入 Blender。'),links);
};
if(new URL(location.href).searchParams.get('panel')==='bom')$('show-bom').click();

