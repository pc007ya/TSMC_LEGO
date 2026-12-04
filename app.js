import {vehicles,vehicleTabs,createVehicleCatalog} from './vehicle-catalog.js?v=propel-681-top-1';
import { positionOf } from './placement.js';
const $=s=>document.querySelector(s), pad=n=>String(n).padStart(2,'0');
const icons={
  book:'<path d="M3 4.8c3-1 6.5-.7 9 1.4 2.4-2.1 6-2.4 9-1.4v14c-3-.8-6.6-.6-9 1.2-2.4-1.8-6-2-9-1.2zM12 6v14"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  expand:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  minus:'<path d="M5 12h14"/>',plus:'<path d="M5 12h14m-7-7v14"/>',
  rotate:'<path d="M20 11a8 8 0 1 0-2 7m2-14v7h-7"/>',
  homeview:'<path d="m4 8 8-4 8 4-8 4zM4 8v8l8 4 8-4V8m-8 4v8"/>',
  box:'<path d="m3 7 9-4 9 4-9 4zM3 7v10l9 4 9-4V7m-9 4v10M8 5l9 4"/>',
  bag:'<path d="M6.5 4h11l-.8 4 2.3 10a2 2 0 0 1-2 2.5H7a2 2 0 0 1-2-2.5L7.3 8zM7 8h10M9.5 13h5"/>',
  list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.1M4 12h.1M4 18h.1"/>',
  x:'<path d="m6 6 12 12M18 6 6 18"/>',check:'<path d="m4 12 5 5L20 6"/>',
  pin:'<circle cx="12" cy="12" r="6"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>',
  file:'<path d="M5 3h9l5 5v13H5zM14 3v6h5"/>'
};
const icon=n=>'<i data-icon="'+n+'"></i>';
function paintIcons(root=document){for(const el of root.querySelectorAll('i[data-icon]:empty'))el.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+(icons[el.dataset.icon]||'')+'</svg>'}
const button=(action,label,name='',type='')=>'<button class="button '+type+'" data-action="'+action+'">'+(name?icon(name):'')+label+'</button>';
let models,catalog,tray,references,model,steps,all,bags,labels=[],focusedLabel=null,viewer=null,engine=null,fallback=false,mountId=0,state,mode='overview',busy=false,epoch=0;
const seriesNames={collection:'晶圓建築',taichung:'台中規劃','fab-collector':'晶圓廠 6,000 件',collector:'巨大 6,000 件',culture:'文化地標',international:'國際地標',vehicles:'交通工具'};
const isCollector=m=>Boolean(m.standardId)||m.edition==='collector';
const seriesOf=m=>m.series||'collection';
const mem=new Map(),storeKey=id=>'fabform-build-v'+(model.revision||2)+'-'+id;
const cacheRev=m=>m?.id==='dji-sky-city-v3'?'?r=20261129c':m?.id==='green-museumbrary'&&m.revision>1?'?v='+m.revision:'';
const dji=m=>['dji-sky-city','dji-sky-city-v2','dji-sky-city-v3'].includes(m?.id);
const isDjiV2=m=>['dji-sky-city-v2','dji-sky-city-v3'].includes(m?.id);
const partID=p=>p.part.replace(/^DJI(?:[23])?-/,'');
const preview=(m,view)=>dji(m)?'./downloads/'+m.id+'/'+(view==='south'?'front':view||'hero')+'.webp'+cacheRev(m):'./assets/previews/'+m.id+(view?'-'+view:'')+'.webp'+cacheRev(m);
function readState(){
  let value=mem.get(model.id);
  try{value=JSON.parse(localStorage.getItem(storeKey(model.id)))||value}catch{}
  if(value&&typeof value==='object'){
    const {stage,step,piece}=value;
    if(['box','bag','build','done'].includes(stage)&&Number.isInteger(step)&&steps[step]&&Number.isInteger(piece)&&piece>=0&&piece<steps[step].pieces.length){
      if(stage==='bag'&&(steps[step].within!==0||piece!==0))return null;
      return {stage,step,piece,stickerReady:stage==='build'&&Boolean(steps[step].pieces[piece].decal)&&value.stickerReady===true};
    }
  }
  return null;
}
function save(){mem.set(model.id,{...state});try{localStorage.setItem(storeKey(model.id),JSON.stringify(state))}catch{}}
let lastArchitecture,engineLoad;
const vehicleUI=createVehicleCatalog({button,icon,paintIcons,dialog,expand,animatePackage,returnToCategory});
function returnToCategory(){
  const selected=vehicleUI.current?.id;
  const id=lastArchitecture||models[0].id;
  const u=new URL('./',location.href);u.searchParams.set('set',id);u.hash='vehicles';
  history.pushState(null,'',u);choose(id,false,false);
  requestAnimationFrame(()=>{const tab=$('#vehicles [data-model="'+selected+'"]')||$('#vehicles a');tab.focus({preventScroll:true});tab.scrollIntoView({block:'center',inline:'nearest'});});
}
function navigation(selectedId,scroll,record,push){
  $('#set-count').textContent=models.length+' 款建築模型';
  $('#models').innerHTML=Object.entries(seriesNames).map(([id,name])=>{
    const members=models.filter(m=>seriesOf(m)===id);
    if(id==='vehicles')return '<div class="series-row" id="vehicles"><span class="series-name">交通工具</span><div class="series-tabs" role="group" aria-label="交通工具">'+vehicleTabs(selectedId)+'</div></div>';
    if(!members.length)return '';
    const tabs=members.map((m,i)=>'<button class="model-tab" data-model="'+m.id+'" aria-current="'+(m.id===selectedId)+'"><span class="mono">'+pad(i+1)+'</span>'+(m.tabName||m.name)+'</button>').join('');
    return '<div class="series-row"><span class="series-name">'+name+'</span><div class="series-tabs" role="group" aria-label="'+name+'">'+tabs+'</div></div>';
  }).join('');
  if(record){
    const u=new URL(location.href);u.searchParams.set('set',selectedId);
    if(scroll){u.searchParams.delete('view');u.searchParams.delete('panel');u.hash='';}
    if(u.href!==location.href)history[push?'pushState':'replaceState'](null,'',u);
  }
  if(scroll)$('#models [aria-current=true]').scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'});
}
function choose(id,scroll=false,record=true){
  const car=vehicles.get(id),wasVehicle=Boolean(vehicleUI.current);
  if(car){
    if(model)lastArchitecture=model.id;
    epoch++;mountId++;busy=false;model=null;viewer=null;
    navigation(car.id,scroll,record,scroll);
    vehicleUI.select(car);
    const panel=new URL(location.href).searchParams.get('panel');
    if(panel==='bom'||panel==='files')vehicleUI.action(panel);
    return;
  }
  vehicleUI.leave();

  const next=models.find(m=>m.id===id)||models[0];
  epoch++;busy=false;model=next;
  steps=[];all=[];bags=model.bags.map((bag,idx)=>{
    const start=steps.length;let count=0;
    for(const [within,s] of bag.steps.entries()){steps.push({...s,bag:idx,within,start:all.length});all.push(...s.pieces);count+=s.pieces.length}
    return {...bag,start,count}
  });
  labels=all.filter(p=>p.decal);focusedLabel=null;
  state=readState();mode='overview';
  const cover=new Image();cover.src=preview(model);
  navigation(model.id,scroll,record,wasVehicle);
  if(engine)void activateViewer().catch(error=>console.error('模型切換失敗',error));
  else {render();engineLoad??=loadArchitecture();}

}
async function activateViewer(){
  if(!engine||!model)return;
  const request=++mountId,current=model, host=$('#viewport');
  const canvas=engine.canvas;
  viewer=null;fallback=false;
  host.querySelector('.dj-placeholder')?.remove();
  if(current.geometry){
    canvas.style.display='none';
    const still=new Image();still.src=preview(current);still.alt=current.name;still.className='poster dj-placeholder';
    host.append(still);
    document.documentElement.dataset.renderer='loading';render();
    try{await engine.prepare(current)}catch(error){
      if(request!==mountId)return;
      console.warn('DJI 3D model unavailable',error);
      fallback=true;render();
      host.prepend(canvas);
      document.documentElement.dataset.renderer='plan';
      return;
    }
    if(request!==mountId)return;
    still.remove();
  }
  // Fallback draws its own DOM; retain and restore the renderer canvas on the next set.
  engine.attach();
  for(const el of [...host.children])if(el!==engine.canvas)el.remove();
  engine.canvas.style.display='';
  viewer=engine;viewer.setModel(current);
  document.documentElement.dataset.renderer='three';
  render();
  const selectedView=new URL(location.href).searchParams.get('view');
  if(selectedView&&current.views?.some(v=>v.id===selectedView))inspectView(selectedView);
}
function thumbnail(p){
  const i=tray.keys.indexOf(p.part+'-'+p.color);
  if(i<0)return '';
  const x=100*(i%tray.col)/(tray.col-1),y=100*Math.floor(i/tray.col)/(tray.row-1);
  return '<span aria-hidden="true" class="part-thumb" style="background-size:'+tray.col*100+'% '+tray.row*100+'%;background-position:'+x+'% '+y+'%"></span>';
}
function countParts(items){
  const lookup=new Map();
  for(const p of items){const key=p.part+'/'+p.color;const prev=lookup.get(key);if(prev)prev.count++;else lookup.set(key,{...p,count:1})}
  return [...lookup.values()]
}
const swatch=c=>'<b class="swatch" style="background:'+catalog.colors[c].hex+'"></b>';
const stats=()=>'<div class="stats">'+[[all.length,'本版積木'],[bags.length,'零件袋'],[steps.length,'步驟']].map(([n,s])=>'<div><strong>'+n+'</strong><small>'+s+'</small></div>').join('')+'</div>';
const code=()=>'<span class="model-code">'+model.code+'</span>';
function stickerNumber(p){return 'S'+pad(labels.indexOf(p)+1)}
const labelImage=p=>'<img class="label-art" src="./assets/decals/'+p.decal.art+'.svg" alt="">';
const faceNames={front:'前面',back:'背面',left:'左面',right:'右面'};
function labelInfo(p){
  const d=p.decal;
  return stickerNumber(p)+' · '+d.widthMM+' × '+d.heightMM+' mm · '+faceNames[d.face];
}
const backShow=()=>'<button class="text-button" data-action="overview">回到完成模型</button>';
function stagePiece(){return mode==='build'?steps[state.step].pieces[state.piece]:null}
function completedCount(){if(!state||state.stage==='box')return 0;if(state.stage==='done')return all.length;return steps[state.step].start+state.piece}
function viewButtons(){
  if(!model.views)return '';
  const choices=[{id:'all',name:'全景'},...model.views];
  return '<div class="structure-views" role="group" aria-label="建築視角">'+choices.map(v=>'<button data-view="'+v.id+'" aria-pressed="'+(v.id==='all')+'">'+v.name+'</button>').join('')+'</div>';
}
function inspectView(id){
  const view=model.views?.find(v=>v.id===id);
  if(!model.views||mode!=='overview')return;
  focusedLabel=null;
  if(viewer){if(view)viewer.inspect(view);else viewer.home()}
  else if(fallback){
    const img=$('#viewport .poster');
    if(img){img.src=preview(model,view?.id);img.alt=model.name+' '+(view?.name||'全景')}
  }
  document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===(view?.id||'all'))));
  const url=new URL(location.href);
  if(view)url.searchParams.set('view',view.id);else url.searchParams.delete('view');
  history.replaceState(null,'',url);
  const note=$('#view-note');if(note){note.hidden=!view;note.textContent=view?.note||''}
  $('#stage-caption').textContent=view?view.name:fallback?'完成模型預覽':'拖曳旋轉 · 滾動縮放';
}
const pieceCount=m=>m.bags.reduce((n,b)=>n+b.steps.reduce((k,s)=>k+s.pieces.length,0),0);
function otherEdition(){
  return model.standardId?models.find(m=>m.id===model.standardId):models.find(m=>m.standardId===model.id)
}
function editionComparison(){
  const alternate=otherEdition();
  if(!alternate)return;
  const pair=model.standardId?[alternate,model]:[model,alternate];
  const cards=pair.map((m,i)=>{
    const title=model.id==='giant6000-r2'?(i?'6,000 件 R2':'6,000 件舊版'):i?'6,000 件版':'原版';
    const size=(n)=>(n*.8).toLocaleString('zh-TW',{maximumFractionDigits:1});
    const count=pieceCount(m).toLocaleString('en-US');
    return '<figure><img src="./assets/previews/'+m.id+'.webp" alt="'+m.name+' '+title+'"><figcaption><strong>'+title+' · '+count+' 件</strong><small>底座 '+size(m.width)+' × '+size(m.depth)+' 公分 · '+m.bags.length+' 袋</small><a href="?set='+m.id+'" data-edition="'+m.id+'">開啟'+title+'模型</a></figcaption></figure>'
  }).join('');
  dialog('原版與 6,000 件版','<div class="edition-comparison">'+cards+'</div><p class="hint">兩張完成圖分別取景。底座標示為實物尺寸。</p>')
}
function overview(){
  const ref=references[model.id];
  const sourceLabel=!ref.boxCode?ref.edition+' · 建築依據與取捨':'原盒 '+ref.boxPieces+' 件 · 對照商品三視圖';
  const alternate=otherEdition();
  const editionLink=alternate?'<a class="edition-link" href="?set='+alternate.id+'" data-edition="'+alternate.id+'">'+(model.id==='giant6000-r2'?'看舊版 · 6,000 件':model.standardId?'看原版 · '+pieceCount(alternate).toLocaleString('en-US')+' 件':'開啟 6,000 件高精度版')+'</a><button type="button" class="edition-compare" data-action="compare">兩版並排看</button>':'';
  return code()+'<h2>'+model.name+'</h2>'+editionLink+'<p class="english" lang="en">'+model.en+'</p><p class="desc">'+model.description+'</p>'+viewButtons()+'<p id="view-note" class="view-note" hidden></p>'+stats()+'<button class="source-summary" data-action="references">'+sourceLabel+' ›</button>'+button('start',state?.stage==='done'?'重新組裝':state?'繼續組裝':'開始組裝','box','primary')+button('bom','查看零件表','list');
}
const boxTitles={
  fab15a:'台中晶圓十五 A 廠',fab15b:'台中晶圓十五 B 廠',fab25:'台中 F25 新廠',
  giant:'巨大集團中科總部',dajia:'巨大大甲日南廠',giant6000:'巨大集團中科總部',
  'giant6000-r2':'巨大集團中科總部',dajia6000:'巨大大甲日南廠',
  fab15a6000:'台積電 Fab 15A',fab15b6000:'台積電 Fab 15B',fab256000:'台積電 Fab 25 P1',
  ntt6000:'臺中國家歌劇院','green-museumbrary':'臺中綠美圖','taichung-city-hall':'臺中市政府',
  'dji-sky-city':'大疆天空之城','dji-sky-city-v2':'大疆天空之城','dji-sky-city-v3':'大疆天空之城',
};
const escBox=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
const companyFor=m=>{
  if(dji(m))return ['大疆','', 'skyline'];
  if(m.id==='ribbon')return ['JASM','jasm.svg','campus'];
  if(['giant','giant6000','giant6000-r2','dajia','dajia6000'].includes(m.id))return ['GIANT GROUP','giant-group.svg','cycling'];
  if(m.id==='ntt6000')return ['臺中國家歌劇院','ntt-sign.svg','culture'];
  if(m.id==='green-museumbrary')return ['臺中綠美圖','','culture'];
  if(m.id==='taichung-city-hall')return ['臺中市政府','','civic'];
  return ['台積電','tsmc.svg',['fab25','fab256000'].includes(m.id)?'construction':'campus'];
};
const boxEnglish=m=>dji(m)?'DJI Sky City':m.id==='dajia6000'?'Giant Manufacturing · Dajia Rinan Plant':m.en;
function sealedBox(){
  const name=escBox(boxTitles[model.id]||model.name), id=encodeURIComponent(model.id);
  const [owner,logo,setting]=companyFor(model);
  const mark=logo?`<img class="kitbox-logo" src="./assets/decals/${logo}" alt="${escBox(owner)}">`:`<span class="kitbox-owner">${escBox(owner)}</span>`;
  return `<button class="kitbox" type="button" data-action="openbox" data-box-setting="${setting}" data-box-shape="${dji(model)?'tower':'panorama'}" aria-label="打開 ${escBox(model.name)} 模型盒">
    <span class="kitbox-spine" aria-hidden="true"><span>${name}</span></span>
    <span class="kitbox-front">
      <span class="kitbox-mast">${mark}</span>
      <span class="kitbox-hero"><img src="./assets/box-covers/${id}.webp" data-box-fallback="${escBox(preview(model))}" alt="" decoding="async"></span>
      <span class="kitbox-title"><strong>${name}</strong><small lang="en">${escBox(boxEnglish(model))}</small></span>
      <span class="kitbox-spec"><b>${all.length.toLocaleString('en-US')}</b> 件</span>
    </span>
  </button>`;
}
document.addEventListener('error',e=>{
  const im=e.target;
  if(im instanceof HTMLImageElement&&im.dataset.boxFallback){
    im.classList.add('kitbox-fallback');const url=im.dataset.boxFallback;delete im.dataset.boxFallback;im.src=url;
  }
},true);
function bagObject(idx){
  const bag=bags[idx],picks=countParts(bag.steps.flatMap(s=>s.pieces)).slice(0,6);
  const packet='<button class="pack" data-action="openbag" aria-label="拆開第 '+(idx+1)+' 袋"><em>FABFORM / '+model.code+'</em><strong>'+pad(idx+1)+'</strong><div class="mini-bricks">'+picks.map(thumbnail).join('')+'</div><span>'+bag.count+' 件 · '+bag.steps.length+' 步</span></button>';
  const other=bags.map((b,i)=>i===idx?'':'<button class="stored-bag '+(i<idx?'used':'')+'" data-bag="'+i+'" aria-label="檢視第 '+(i+1)+' 袋"><span>'+pad(i+1)+'</span>'+icon(i<idx?'check':'bag')+'</button>').join('');
  return '<div class="carton"><div class="carton-wall"></div>'+packet+'<div class="carton-right"><button class="booklet" data-action="manual"><span>'+icon('book')+' FABFORM</span><img src="'+preview(model)+'" alt=""><strong>組裝手冊</strong></button><div class="stored-bags'+(bags.length>6?' packed':'')+'">'+other+'</div></div></div>'
}
function guide(){
  const step=steps[state.step],idx=step.bag,bag=bags[idx];
  if(mode==='box')return code()+'<h2>打開模型盒</h2><p class="english">'+model.name+'</p>'+stats()+button('openbox','打開盒蓋','box','primary')+backShow();
  if(mode==='bag')return code()+'<h2>第 '+pad(idx+1)+' 袋</h2><p class="english">'+bag.name+'</p><p class="desc">取出本袋的 '+bag.count+' 件積木，依 '+bag.steps.length+' 個步驟組合。點零件袋拆封，就能看見第一個安裝位置。</p>'+button('openbag','拆開第 '+pad(idx+1)+' 袋','bag','primary')+button('bagparts','核對本袋零件','list')+backShow();
  if(mode==='done')return code()+'<h2>組裝完成</h2><p class="english">'+model.name+' / '+all.length+' 件已就位</p><p class="desc">拖曳模型查看完成後的每一面，或打開手冊重看任何步驟。</p>'+stats()+button('overview','欣賞完成模型','check','primary')+button('manual','開啟組裝手冊','book');
  const p=stagePiece(),part=catalog.parts[p.part],color=catalog.colors[p.color];
  const instruction=p.decal?'<div class="apply-label">'+labelImage(p)+'<span><strong>'+labelInfo(p)+'</strong><br>'+p.decal.label+' · '+(state.stickerReady?'已貼妥':'先將貼紙貼在這件積木上')+'</span></div>':'';
  const local=p.pivotAt?p.pivotAt.label+'定位圖':p.pivoted?'斜廊組件定位圖':'底座';
  const placeText=p.decal&&!state.stickerReady?'貼上 '+stickerNumber(p)+' 貼紙':'裝上這一件';
  const progress=(completedCount()/all.length*100).toFixed(1);
  return '<div class="build-panel"><span class="model-code">'+model.code+' ／ 第 '+pad(idx+1)+' 袋</span><div class="progress-track" aria-label="完成 '+progress+'%"><b style="width:'+progress+'%"></b></div><span class="status-slug">步驟 '+(state.step+1)+' / '+steps.length+'</span><h2>'+step.name+'</h2><p class="hint">'+step.hint+'</p><ul class="step-list">'+countParts(step.pieces).map(p=>'<li title="'+catalog.colors[p.color].name+' '+catalog.parts[p.part].name+'">'+thumbnail(p)+partID(p)+' ×'+p.count+'</li>').join('')+'</ul><strong>'+swatch(p.color)+color.name+' '+part.name+'</strong><p class="coords">本步第 '+(state.piece+1)+' / '+step.pieces.length+' 件 · 料號 '+partID(p)+'<br>'+(p.sideLabel?(p.sideLabel==='上'?'從上方壓入冠頂接孔。':'從'+p.sideLabel+'側扣入。'):local+'由左第 '+(p.x+1)+' 格、'+(p.z<0?'第一排後方 '+(-p.z)+' 格':'由後第 '+(p.z+1)+' 格')+'，底高 '+p.y+' 層薄板。'+(part.directions?part.directions[p.r]+'。':p.r===2?'水平旋轉 180°。':part.w!==part.d?(p.r%2?'長邊前後向。':'長邊左右向。'):''))+'</p>'+instruction+'<div class="action-pair">'+(fallback?'':button('locate','定位','pin','minor'))+button('place',placeText,'plus','primary')+'</div><div class="action-pair step-actions">'+button('undo','上一步')+button('step','完成本步')+'</div>'+backShow()+'</div>';
}
function flatView(items,next){
  const host=$('#viewport');host.replaceChildren();
  if(!next){const img=new Image();img.className='poster';img.src=preview(model);img.alt=model.name;host.append(img)}
  else{
    const canvas=document.createElement('canvas');canvas.width=800;canvas.height=510;host.append(canvas);
    const back=model.rearOverhang?.rows||0,depth=model.depth+back;
    const ctx=canvas.getContext('2d'),s=Math.min(680/model.width,405/depth),ox=(800-s*model.width)/2,oz=(510-s*depth)/2+back*s;
    ctx.fillStyle='#dce9e5';ctx.fillRect(0,0,800,510);
    for(const [i,p] of [...items,next].entries()){
      const part=catalog.parts[p.part],w=(p.r%2?part.d:part.w)*s,d=(p.r%2?part.w:part.d)*s;
      ctx.fillStyle=i===items.length?'#ebac60':catalog.colors[p.color].hex;
      ctx.strokeStyle=i===items.length?'#b24520':'#75857b';ctx.lineWidth=i===items.length?3:1;
      const loc=positionOf(model,part,p);
      ctx.save();ctx.translate(ox+(loc.x+model.width/2)*s,oz+(loc.z+model.depth/2)*s);
      ctx.rotate(loc.angle);ctx.fillRect(-w/2,-d/2,w,d);ctx.strokeRect(-w/2,-d/2,w,d);ctx.restore();
    }
  }
}
function scene(){
  if(!model)return;
  const items=(mode==='overview'||mode==='done'||mode==='box')?all:all.slice(0,completedCount());
  if(viewer)viewer.show(items,stagePiece(),mode==='build'&&state.stickerReady);else if(fallback)flatView(items,stagePiece());
}
function render(){
  if(mode!=='overview'&&mode!=='done')focusedLabel=null;
  $('#stage-stickers').hidden=!labels.length||!['overview','done'].includes(mode);
  $('#stage-stickers').textContent='貼紙特寫 · '+labels.length;
  $('#detail').innerHTML=mode==='overview'?overview():guide();
  const layer=$('#object-layer'),packaging=mode==='box'||mode==='bag';
  layer.hidden=!packaging;layer.classList.remove('unbox');layer.classList.toggle('object-layer--box',mode==='box');
  layer.innerHTML=mode==='box'?sealedBox():mode==='bag'?bagObject(steps[state.step].bag):'';
  $('.camera-controls').hidden=packaging||!viewer;
  $('#mode-label').textContent=({overview:fallback?'模型預覽':'3D 模型',box:'盒裝模型',bag:'零件袋',build:fallback?'俯視定位圖':'組裝視圖',done:'完成模型'})[mode];
  $('#stage-caption').textContent=packaging?(mode==='box'?'點盒面或「打開盒蓋」':'點擊零件袋拆封'):mode==='build'?'橘色框為本件位置':fallback?'完成模型預覽':'拖曳旋轉 · 滾動縮放';
  $('#bag-summary').textContent=bags.length+' 袋 ／ '+all.length+' 件';
  $('#bag-list').innerHTML=bags.map((b,i)=>'<button class="bag-card" data-bag="'+i+'"><span class="bag-glyph">'+icon('bag')+'</span><span><strong>'+b.name+'</strong><small>BAG '+pad(i+1)+' · '+b.count+' 件</small></span></button>').join('');
  if(mode==='build'&&state.step===0&&state.piece===0) $('[data-action="undo"]').disabled=true;
  if(focusedLabel)$('#stage-caption').textContent=stickerNumber(focusedLabel)+' · '+focusedLabel.decal.label;
  paintIcons();scene()
}
function start(){viewer?.home();if(!state||state.stage==='done')state={stage:'box',step:0,piece:0};mode=state.stage;save();render()}
function animatePackage(done){
  if(busy)return;busy=true;const currentEpoch=epoch;
  $('#object-layer').classList.add('unbox');
  setTimeout(()=>{if(epoch!==currentEpoch)return;busy=false;done()},matchMedia('(prefers-reduced-motion: reduce)').matches?0:360)
}
function openPackage(next){animatePackage(()=>{state.stage=next;mode=next;save();render()})}
function advance(whole){
  if(mode!=='build'||busy)return;
  const step=steps[state.step],p=step.pieces[state.piece],currentEpoch=epoch;
  if(!whole&&p.decal&&!state.stickerReady){state.stickerReady=true;save();render();return}
  busy=true;
  function finish(){
    if(currentEpoch!==epoch)return;
    busy=false;
    state.stickerReady=false;
    if(!whole&&state.piece+1<step.pieces.length)state.piece++;
    else if(state.step===steps.length-1){state={stage:'done',step:state.step,piece:0};mode='done';viewer?.home()}
    else{
      state.step++;state.piece=0;
      if(steps[state.step].bag!==step.bag){state.stage='bag';mode='bag';viewer?.home()}
    }
    save();render()
  }
  if(viewer&&!whole)viewer.animatePlace(p,finish);else finish()
}
function undo(){
  if(mode!=='build'||busy)return;
  state.stickerReady=false;
  if(state.piece>0)state.piece--;
  else if(state.step>0){state.step--;state.piece=0}
  save();render()
}
function dialog(title,body){
  const current=vehicleUI.current||model;$('#dialog-code').textContent=current.code+' ／ '+current.name;
  $('#dialog-title').textContent=title;$('#dialog-body').innerHTML=body;paintIcons($('#dialog'));if(!$('#dialog').open)$('#dialog').showModal()
}
function fileLink(file,title,kind,open=false){
  return '<a class="file-link" href="./downloads/'+model.id+'/'+file+cacheRev(model)+'" '+(open?'target="_blank" rel="noopener"':'download')+'><span>'+title+'</span><small>'+kind+'</small></a>'
}
function architectureFiles(){
  if(dji(model))return fileLink('index.html','四向、空橋與俯視驗收','開啟',true)+fileLink('orientation.md','建築圖對照與方向','MD')+fileLink('inspection.json','數位裝配驗收','JSON');
  if(['green-museumbrary','taichung-city-hall'].includes(model.id))return fileLink('architecture.pdf','建築特寫與模型導覽','PDF',true)+fileLink('architecture.md','建築參考與設計筆記','MD')+fileLink('assembly-qa.json','數位扣接驗收紀錄','JSON');
  if(model.id==='giant6000-r2')return fileLink('architecture.md','R2 設計與逐層驗收範圍','MD')+fileLink('assembly-qa.json','數位扣接驗收紀錄','JSON')+fileLink('part-delta.csv','舊版轉 R2 零件差異','CSV');
  return fileLink('architecture.pdf','建築導覽與模型特寫','PDF',true)+fileLink('architecture.md','建築參考與設計筆記','MD');
}
function referenceDialog(){
  const ref=references[model.id];
  const original=Boolean(ref.boxCode);
  const prefix=seriesOf(model);
  const setName=isCollector(model)?seriesNames[prefix]+'版':'台中系列';
  const sources=original?[[ref.photo,'商品正面、側面、俯視與盒面'],[ref.product,'TShop 商品規格'],[ref.buildingSource,ref.buildingCredit]]:ref.sources.map(s=>[s.url,s.label]);
  const links=sources.map(([href,title])=>'<a class="file-link" href="'+href+'" target="_blank" rel="noopener"><span>'+title+'</span><small>開啟 ↗</small></a>').join('');
  if(!original){
    const guide=ref.guide?architectureFiles():'<a class="file-link" href="./downloads/'+prefix+'-plan.pdf" target="_blank" rel="noopener"><span>閱讀'+setName+'圖文設計提案</span><small>PDF</small></a><a class="file-link" href="./downloads/'+prefix+'-plan.md" download><span>'+setName+'規劃與分袋用量</span><small>MD</small></a>';
    dialog('建築依據與設計取捨','<h3>'+ref.edition+'</h3><p>'+ref.observation+'</p><h3>積木如何取捨</h3><p>'+ref.interpretation+'</p><dl class="reference-spec"><div><dt>模型底座</dt><dd>'+model.width+' × '+model.depth+' 凸點</dd></div><div><dt>設計用量</dt><dd>'+all.length+' 件積木＋'+labels.length+' 枚貼紙</dd></div></dl><div class="file-links">'+links+guide+'</div>');
    return;
  }
  dialog('原盒與重建對照','<p>'+ref.observation+'</p><dl class="reference-spec"><div><dt>TShop 原盒 '+ref.boxCode+'</dt><dd>'+ref.boxPieces+' 件</dd></div><div><dt>商品標示尺寸</dt><dd>'+ref.dimensionsCm+' 公分</dd></div><div><dt>本版分袋 BOM</dt><dd>'+all.length+' 件積木＋'+labels.length+' 枚貼紙</dd></div><div><dt>本版底座</dt><dd>'+model.width+' × '+model.depth+' 凸點</dd></div></dl><p class="hint">本版依照片重建，使用標準 8 mm 凸點間距。實體備料請按本版 BOM 計算。</p><div class="file-links">'+links+'<a class="file-link" href="./downloads/reference-guide.md" download><span>五款來源與件數對照</span><small>MD</small></a></div>');
}
function files(){
  if(dji(model)){
    dialog('設計檔案','<p class="hint">'+(isDjiV2(model)?'2,749 件獨立重建。已知原版清單與本版選件分列；數位驗收不等於實體試搭。':'校正版共 2,749 件。兩條白繩是實物零件，數位驗收不等於實體試搭。')+'</p><div class="file-links">'+fileLink('DJI-Sky-City.ldr','三維模型與組裝順序','LDraw')+fileLink('DJI-Sky-City.glb','三維展示模型','GLB')+fileLink('manual.html',steps.length+' 步離線圖解','HTML',true)+fileLink('BOM.csv','LEGO 料號採購表','CSV')+fileLink('BrickLink-Wanted-List.xml','BrickLink 採購清單','XML')+(isDjiV2(model)?fileLink('Reference-Audit.csv','50 列原版可見量與重建差異','CSV'):'')+architectureFiles()+'</div>');
    return;
  }
  const prefix=seriesOf(model),plan=prefix!=='collection';
  const extra=references[model.id].guide?architectureFiles():'<a class="file-link" href="./downloads/'+prefix+'-bom.csv" download><span>本系列合計採購表</span><small>CSV</small></a><a class="file-link" href="./downloads/'+prefix+'-decals.csv" download><span>本系列貼紙清單</span><small>CSV</small></a><a class="file-link" href="./downloads/'+(plan?prefix+'-plan.md':'reference-guide.md')+'" download><span>'+(plan?'系列建築規劃與用量':'五款照片來源與件數對照')+'</span><small>MD</small></a>';
  dialog('設計檔案','<p class="hint">本款模型的零件、定位及步驟皆可下載。</p><div class="file-links">'+fileLink('model.ldr','三維模型與組裝順序','LDraw')+fileLink('manual.pdf',['giant6000-r2','green-museumbrary','taichung-city-hall'].includes(model.id)?'關鍵組裝步驟摘錄':'列印版組裝說明書','PDF')+fileLink('manual.html',isCollector(model)?'離線逐步圖解（可跳袋）':'圖解說明書（離線列印版）','HTML')+fileLink('manual.md','逐件座標與手冊備份','MD')+fileLink('stickers.pdf','原尺寸貼紙與定位清單','PDF')+fileLink('bom.csv','分袋零件採購表（含 LEGO 官方料號核對）','CSV')+extra+'</div>')
}
function stickerGuide(){
  const entries=labels.map((p,i)=>{
    const d=p.decal,st=steps.find(s=>s.pieces.includes(p)),stepNo=steps.indexOf(st)+1;
    return '<div class="decal-entry">'+labelImage(p)+'<div><strong>'+d.label+'</strong><small>'+labelInfo(p)+'<br>第 '+pad(st.bag+1)+' 袋 · 步驟 '+stepNo+' · 料號 '+p.part+'</small></div>'+(viewer?'<button class="quiet" data-label-focus="'+i+'">看位置</button>':'')+'</div>'
  }).join('');
  dialog('貼紙與位置',entries+'<div class="file-links">'+fileLink('stickers.pdf','下載本款原尺寸貼紙 · A4 以 100% 列印','PDF')+(references[model.id].guide?'':'<a class="file-link" href="./downloads/'+seriesOf(model)+'-stickers.pdf" download><span>下載本系列原尺寸貼紙</span><small>PDF</small></a>')+'</div>');
}
function manual(){
  if(dji(model)){
    dialog('組裝手冊','<p class="hint">'+steps.length+' 步圖解。可以從圖鑑逐件組裝，或另開圖解按步對照。</p><div class="file-links">'+fileLink('manual.html','開啟 '+steps.length+' 步圖解','HTML',true)+'</div><h3>分袋目錄</h3>'+bags.map((b,i)=>'<p class="coords">第 '+pad(i+1)+' 袋　'+b.name+' · 步驟 '+(b.start+1)+'–'+(b.start+b.steps.length)+'</p>').join(''));
    return;
  }
  const hint=['green-museumbrary','taichung-city-hall'].includes(model.id)?'完整離線圖解可依袋號或步號跳頁；PDF 只列分袋與關鍵步驟，實際組裝請使用完整圖解。':model.id==='giant6000-r2'?'完整圖解共 820 步。可離線開啟並依袋號查找；PDF 為關鍵步驟摘錄。':isCollector(model)?'離線圖解可依袋號或步號跳頁。每一圖列出新增零件、座標及方向。整本列印請下載 A4 PDF。':'圖解手冊逐步標出新增零件與落點，可離線閱讀，亦可用瀏覽器列印成 A4。';
  dialog('組裝手冊','<p class="hint">'+hint+'</p><div class="file-links">'+fileLink('manual.html','閱讀圖解說明書','開啟',true)+fileLink('manual.pdf',['giant6000-r2','green-museumbrary','taichung-city-hall'].includes(model.id)?'下載關鍵步驟摘錄':'下載列印版手冊','PDF')+fileLink('manual.md','下載完整逐件說明','MD')+fileLink('stickers.pdf','下載原尺寸貼紙','PDF')+'</div><h3>分袋目錄</h3>'+bags.map((b,i)=>'<p class="coords">第 '+pad(i+1)+' 袋　'+b.name+' · 步驟 '+(b.start+1)+'–'+(b.start+b.steps.length)+'</p>').join(''))
}
function bom(bag=-1){
  const items=bag<0?all:bags[bag].steps.flatMap(s=>s.pieces);
  const rows=countParts(items).sort((a,b)=>a.part.localeCompare(b.part,undefined,{numeric:true})||a.color.localeCompare(b.color));
  dialog('零件表','<label class="bom-filter">範圍 <select id="bom-select"><option value="-1">整盒</option>'+bags.map((b,i)=>'<option value="'+i+'" '+(i===bag?'selected':'')+'>第 '+pad(i+1)+' 袋 · '+b.name+'</option>').join('')+'</select></label><p class="subtle">'+rows.length+' 種零件與顏色組合，共 '+items.length+' 件。另附 '+items.filter(p=>p.decal).length+' 枚貼紙。</p><div class="file-links">'+fileLink(dji(model)?'BOM.csv':'bom.csv',dji(model)?'下載 LEGO 官方料號與整盒用量':'下載 LEGO 料號核對與各袋用量','CSV')+'</div><table class="bom-table"><thead><tr><th>模型編號（LDraw）</th><th>零件</th><th>顏色</th><th>件數</th></tr></thead><tbody>'+rows.map(p=>'<tr><td><span class="table-part">'+thumbnail(p)+partID(p)+'</span></td><td>'+catalog.parts[p.part].name+'</td><td>'+swatch(p.color)+catalog.colors[p.color].name+'</td><td>'+p.count+'</td></tr>').join('')+'</tbody></table>');
  $('#bom-select').onchange=e=>bom(Number(e.target.value))
}
function bagInfo(idx){
  const b=bags[idx];
  dialog('第 '+pad(idx+1)+' 袋 · '+b.name,'<p class="hint">'+b.count+' 件 ／ '+b.steps.length+' 步。從「'+b.steps[0].name+'」開始，到「'+b.steps.at(-1).name+'」完成本袋。</p>'+button('inspectbag','檢視本袋零件','list')+'<div class="file-links">'+fileLink('manual.html','閱讀整本圖解手冊','HTML',true)+'</div>');
  $('#dialog [data-action="inspectbag"]').onclick=()=>bom(idx)
}
function expand(){
  const stage=$('#stage'),open=stage.classList.toggle('expanded');
  $('[data-action="expand"]').setAttribute('aria-label',open?'還原模型大小':'放大模型');
}
document.addEventListener('click',e=>{
  const tab=e.target.closest('[data-model],[data-edition]');if(tab){if(tab.matches('a')&&(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey))return;e.preventDefault();if($('#dialog').open)$('#dialog').close();choose(tab.dataset.model||tab.dataset.edition,true);return}
  if(vehicleUI.current){
    const bag=e.target.closest('[data-vehicle-bag]');if(bag){vehicleUI.selectBag(Number(bag.dataset.vehicleBag));return;}
    const action=e.target.closest('[data-action]')?.dataset.action;if(action)vehicleUI.action(action);
    return;
  }
  const b=e.target.closest('[data-bag]');if(b){bagInfo(Number(b.dataset.bag));return}
  const view=e.target.closest('[data-view]');if(view){inspectView(view.dataset.view);return}
  const pick=e.target.closest('[data-label-focus]');
  if(pick){const p=labels[Number(pick.dataset.labelFocus)];if(p&&viewer){$('#dialog').close();if(mode==='overview')inspectView('all');focusedLabel=p;document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed','false'));viewer.focusDecal(p);$('#stage-caption').textContent=stickerNumber(p)+' · '+p.decal.label;$('#stage').scrollIntoView({block:'nearest'})}return}
  const action=e.target.closest('[data-action]')?.dataset.action;
  if(!model||!action)return;
  const handlers={
    start,openbox:()=>mode==='box'&&openPackage('bag'),openbag:()=>mode==='bag'&&openPackage('build'),
    overview:()=>{epoch++;busy=false;mode='overview';viewer?.home();render()},
    undo,place:()=>advance(false),step:()=>advance(true),zoomout:()=>viewer?.zoom(.82),zoomin:()=>viewer?.zoom(1.22),
    locate:()=>viewer?.focusPiece(),resetview:()=>{if(model.views&&mode==='overview'){inspectView('all');return}focusedLabel=null;viewer?.home();$('#stage-caption').textContent=mode==='build'?'橘色框為本件位置':'拖曳旋轉 · 滾動縮放'},rotate:()=>viewer?.rotate(),expand,
    manual,files,compare:editionComparison,references:referenceDialog,stickers:stickerGuide,bom:()=>bom(),bagparts:()=>bom(steps[state.step].bag),close:()=>$('#dialog').close()
  };
  handlers[action]?.();
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#dialog').open&&$('#stage').classList.contains('expanded'))expand()});
$('#dialog').addEventListener('click',e=>{if(e.target===$('#dialog')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()}});
window.addEventListener('popstate',()=>{if(!models)return;if($('#dialog').open)$('#dialog').close();choose(new URL(location.href).searchParams.get('set'),false,false);if(location.hash==='#vehicles')requestAnimationFrame(()=>$('#vehicles').scrollIntoView({block:'center'}));});
async function main(){
  const get=async (f,query='')=>{const r=await fetch('./data/'+f+'.json'+query);if(!r.ok)throw Error(f);return r.json()};
  const [baseCatalog,baseModels,baseTray,baseRefs,r2,green,hall,djiSet,djiRev,djiV3]=await Promise.all([get('catalog'),get('models'),get('tray'),get('references'),get('giant6000-r2').catch(()=>null),get('green-museumbrary','?v=2').catch(()=>null),get('taichung-city-hall').catch(()=>null),get('dji-sky-city','?v=1').catch(()=>null),get('dji-sky-city-v2','?v=1').catch(()=>null),get('dji-sky-city-v3','?v=2').catch(()=>null)]);
  [catalog,models,tray,references]=[baseCatalog,baseModels,baseTray,baseRefs];
  if(r2?.model?.id==='giant6000-r2'&&r2.reference){
    const i=models.findIndex(m=>m.id==='giant6000');
    models.splice(i<0?models.length:i+1,0,r2.model);
    references[r2.model.id]=r2.reference;
  }
  if(green?.model?.id==='green-museumbrary'&&green.reference){
    models.push(green.model);
    references[green.model.id]=green.reference;
  }
  if(hall?.model?.id==='taichung-city-hall'&&hall.reference){
    models.push(hall.model);
    references[hall.model.id]=hall.reference;
  }
  for(const set of [djiV3,djiRev,djiSet])if(dji(set?.model)&&set?.reference&&set?.catalog){
    Object.assign(catalog.parts,set.catalog.parts);
    Object.assign(catalog.colors,set.catalog.colors);
    models.push(set.model);references[set.model.id]=set.reference;
  }
  choose(new URL(location.href).searchParams.get('set'));paintIcons();
}
async function loadArchitecture(){
  try{
    const {createViewer}=await import('./viewer.js?v=dji-catalog-3');
    engine=await createViewer($('#viewport'),catalog,()=>advance(false));await activateViewer();
  }catch(error){
    console.warn('3D 預覽載入失敗',error);fallback=true;if(!model)return;render();
    document.documentElement.dataset.renderer='plan';
    const notice=document.createElement('span');notice.className='fallback-note';notice.textContent='此裝置使用模型預覽與俯視組裝圖。';$('#stage').append(notice)
  }
  const selectedView=new URL(location.href).searchParams.get('view');
  if(selectedView&&model?.views?.some(v=>v.id===selectedView))inspectView(selectedView);
}
main().catch(()=>{$('#detail').innerHTML='<p>模型資料載入失敗。請重新整理頁面。</p>'});

