const $=selector=>document.querySelector(selector);
const base='../propel-99211/';
const key='fabform-gallery-v1:vehicle:propel-99211-681';
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
let mode='display', viewer, catalog, progress, serial=0, cleanup=()=>{};
const data=fetch(base+'catalog.json').then(r=>{if(!r.ok)throw Error('料表讀取失敗');return r.json();});
function el(tag,text,className){
  const node=document.createElement(tag);if(text)node.textContent=text;if(className)node.className=className;return node;
}
function button(text,click,className='action'){
  const b=el('button',text,className);b.onclick=click;return b;
}
function url(text,file){
  const a=el('a',text,'action');a.href=base+file;a.download='';return a;
}
function getProgress(){
  try{
    const p=JSON.parse(localStorage.getItem(key));
    if(p&&['build','bag','box'].includes(p.stage)&&Number.isInteger(p.step)&&p.step>=1&&p.step<=catalog.stepCount)return p;
  }catch{}
  return progress;
}
function save(stage,step){
  progress={stage,step};
  try{localStorage.setItem(key,JSON.stringify(progress));}catch{}
}
function loadDisplay(){
  const stage=$('#stage');
  const frame=embed('overview',(frame,doc)=>{
    const dispatch=(type,value)=>doc.dispatchEvent(new CustomEvent(type,{detail:value}));
    viewer={focus:v=>dispatch('gallery-focus',v),light:v=>dispatch('gallery-light',v)};
    const ready=new MutationObserver(()=>{
      if(!doc.body.dataset.ready)return;
      ready.disconnect();stage.dataset.renderer=doc.body.dataset.renderer;
      frame.contentWindow.requestAnimationFrame(()=>{
        viewer.focus(document.querySelector('[data-view][aria-pressed="true"]').dataset.view);
        viewer.light($('#light').value);
      });
    });
    ready.observe(doc.body,{attributes:true,attributeFilter:['data-ready']});
    doc.getElementById('view-complete').click();
  });
  frame.title='可旋轉的 Propel 模型';stage.replaceChildren(frame);
}
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>{
  for(const other of document.querySelectorAll('[data-view]'))other.setAttribute('aria-pressed',String(other===b));
  viewer?.focus(b.dataset.view);
};
$('#light').onchange=e=>viewer?.light(e.target.value);
function showBox(){
  const panel=$('#packing');panel.replaceChildren();
  const box=el('div',null,'box'),image=el('img'),detail=el('div');
  image.src=base+'media/GIANT-Propel-99211-cover.webp';image.alt='Giant Propel 模型盒封面';
  detail.append(el('h2','Propel 模型盒'));
  const p=getProgress();
  if(p?.stage==='build')detail.append(button('續組 · 第 '+p.step+' 步',()=>assemble(p.step),'action primary'));
  detail.append(button(p?.stage==='build'?'查看分袋':'打開模型盒',()=>{
    if(!p||p.stage==='box')save('bag',1);showBags();
  },p?.stage==='build'?'action':'action primary'));
  box.append(image,detail);panel.append(box);
}
let stepsRequest;
function steps(){
  if(!stepsRequest)stepsRequest=fetch(base+'steps.json?v='+catalog.revision)
    .then(r=>{if(!r.ok)throw Error();return r.json();}).catch(e=>{stepsRequest=null;throw e;});
  return stepsRequest;
}
async function showBags(){
  const token=++serial,panel=$('#packing');
  cleanup();$('#assembly').replaceChildren();panel.replaceChildren(el('h2','選一袋開始組裝'));
  let plan;
  try{plan=await steps();}catch{if(serial===token)panel.append(el('p','分袋資料載入失敗。'));return;}
  if(serial!==token)return;
  const grid=el('div',null,'bag-grid');panel.append(grid);
  for(let i=0;i<catalog.bagCount;i++){
    const bag=i+1,first=plan.steps.findIndex(s=>s.bag===bag)+1;
    const entries=catalog.rows.map(r=>({r,count:r.bags.find(([id])=>id===bag)?.[1]||0}))
      .filter(item=>item.count).sort((a,b)=>b.count-a.count);
    const packet=el('button',null,'packet');
    packet.setAttribute('aria-label','拆開第 '+bag+' 袋，從第 '+first+' 步開始');
    packet.dataset.bag=bag;
    const tiles=el('span',null,'tiles'),height=Math.ceil(catalog.rows.length/catalog.columns);
    for(const {r,count} of entries.slice(0,4)){
      const tile=el('span',null,'tile');tile.title=r.element+' '+r.name+' × '+count;
      tile.setAttribute('role','img');tile.setAttribute('aria-label',tile.title);tile.dataset.element=r.element;
      tile.style.backgroundSize=catalog.columns*100+'% '+height*100+'%';
      tile.style.backgroundPosition=100*(r.tile%catalog.columns)/(catalog.columns-1)+'% '+100*Math.floor(r.tile/catalog.columns)/(height-1)+'%';
      tiles.append(tile);
    }
    packet.append(el('strong','袋 '+String(bag).padStart(2,'0')),tiles,el('small',catalog.byBag[i]+' 件 · 第 '+first+' 步起'));
    packet.onclick=()=>{
      if(packet.disabled||serial!==token||mode!=='build')return;
      for(const b of grid.children)b.disabled=true;
      packet.classList.add('opening');
      if(!reduced.matches)navigator.vibrate?.(18);
      setTimeout(()=>{if(serial===token&&mode==='build')assemble(first);},reduced.matches?0:370);
    };
    grid.append(packet);
  }
}
function embed(kind,onLoad){
  const frame=el('iframe',null,'embed');
  frame.title=kind==='build'?'Propel 逐步組裝':'Propel 零件 BOM';
  frame.onload=()=>{if(frame.isConnected)onLoad(frame,frame.contentDocument);};
  frame.src='embed/propel-99211.html?catalog-embed='+kind;
  return frame;
}
function assemble(step){
  ++serial;cleanup();$('#packing').replaceChildren();
  const panel=$('#assembly'),actions=el('div',null,'build-actions');
  actions.append(button('返回分袋',showBags),url('匯出整車 GLB','media/GIANT-Propel-99211.glb'),
    url('A4 裝配說明','media/GIANT-Propel-99211-A4.pdf'),url('逐步件數 CSV','GIANT-Propel-99211-step-counts.csv'));
  const frame=embed('build',(frame,doc)=>{
    const layout=doc.getElementById('viewer-layout'),slider=doc.getElementById('step');
    const height=new ResizeObserver(()=>{if(layout.offsetHeight)frame.style.height=Math.ceil(layout.getBoundingClientRect().height)+4+'px';});
    height.observe(layout);
    let track;
    const ready=new MutationObserver(()=>{
      if(!doc.body.dataset.ready)return;
      ready.disconnect();
      frame.contentWindow.requestAnimationFrame(()=>{
        if(!frame.isConnected)return;
        slider.value=step;slider.dispatchEvent(new Event('input',{bubbles:true}));
        const record=()=>save('build',Number(slider.value));record();
        track=new MutationObserver(record);track.observe(doc.getElementById('count'),{childList:true,subtree:true});
      });
    });
    ready.observe(doc.body,{attributes:true,attributeFilter:['data-ready']});
    cleanup=()=>{height.disconnect();ready.disconnect();track?.disconnect();cleanup=()=>{};};
    doc.getElementById('start-build').click();
  });
  frame.style.minHeight='380px';panel.replaceChildren(actions,frame);actions.firstChild.focus({preventScroll:true});
}
function showBom(){
  const frame=embed('bom',(_,doc)=>doc.getElementById('show-bom').click());
  frame.classList.add('data-panel');$('#bom').replaceChildren(frame);
}
async function setMode(next){
  const token=++serial;cleanup();mode=next;
  $('#assembly').replaceChildren();$('#bom').replaceChildren();
  for(const b of document.querySelectorAll('[data-mode]')){
    const active=next===b.dataset.mode;b.setAttribute('aria-pressed',String(active));$('#'+b.dataset.mode).hidden=!active;
  }
  if(next==='display')return;
  if(next==='bom'){showBom();return;}
  try{
    catalog=await data;if(serial!==token)return;
    if(getProgress()?.stage==='bag')showBags();else showBox();
  }catch{if(serial===token)$('#packing').replaceChildren(el('p','無法讀取分袋資料。'));}
}
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{if(b.dataset.mode!==mode)setMode(b.dataset.mode);};
loadDisplay();
