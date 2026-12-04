const $ = id => document.getElementById(id);
const get = async file => { const r = await fetch(file); if (!r.ok) throw Error(file); return r.json(); };
const data = get('steps.json'), inventory = get('bom.json');
let step = 1, timer = 0, running = false, rendering;
const starts = [1, 46, 93, 131];
const stageOf = n => starts.filter(i => i <= n).length;
const pad = n => String(n).padStart(3,'0');
function element(tag, text, parent) { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (parent) parent.append(e); return e; }
for (let i=0; i<4; i++) {
  element('span',String(i+1).padStart(2,'0'),document.querySelector('.road-packets'));
  const b=element('button','階段 '+(i+1),$('bags')); b.onclick=()=>{stop();setStep(starts[i]);};
}
function openBox() { $('road-intro').dataset.open=''; $('open-box').hidden=true; $('start').hidden=false; $('pack-heading').textContent='準備組裝'; $('start').focus(); }
$('open-box').onclick=$('open-cover').onclick=openBox;
async function enter(n) { document.body.dataset.experience='build'; $('road-intro').hidden=true; $('work').hidden=false; $('rebox').hidden=false; await setStep(n); if (!rendering) rendering=import('./scene.js').then(m=>m.init()).then(fn=>{ if (!$('work').hidden) fn(step,true); return fn; }).catch(e=>{ $('loading').textContent='此瀏覽器正在使用逐步定位圖'; console.info('3D renderer',e); return null; }); else {const fn=await rendering;if(fn)fn(step,true);} }
$('start').onclick=()=>enter(1); $('complete').onclick=()=>enter(175);
$('rebox').onclick=()=>{stop();$('road-intro').hidden=false;delete $('road-intro').dataset.open;document.body.dataset.experience='box';$('work').hidden=true;$('start').hidden=true;$('open-box').hidden=false;$('rebox').hidden=true;$('pack-heading').textContent='盒裝展示';};
function stop() { clearTimeout(timer);running=false;$('play').textContent='▶ 自動播放';$('play').setAttribute('aria-pressed','false'); }
function tick() { clearTimeout(timer);if (!running) return;timer=setTimeout(async()=>{if (step>=175){stop();return;}await setStep(step+1);tick();},1450/Number($('speed').value)); }
$('play').onclick=async()=>{if(running){stop();return;}if(step===175)await setStep(1);running=true;$('play').setAttribute('aria-pressed','true');$('play').textContent='暫停';tick();};
$('speed').onchange=tick;
async function setStep(n) {
  n=Math.max(1,Math.min(175,Number(n))); step=n;
  const d=await data;if(n!==step)return;const s=d.steps[n-1];$('step').value=n;$('count').textContent='階段 '+s.stage+'　·　第 '+n+' / 175 步';
  $('detail').textContent=(s.title?s.title+'　·　':'')+'新增 '+s.count+' 件';$('fallback').src='steps/'+pad(n)+'.webp';$('gif').href='stage-'+s.stage+'.gif';
  [...$('bags').children].forEach((e,i)=>e.setAttribute('aria-pressed',String(i===s.stage-1)));$('ops').replaceChildren();
  if(s.summary)element('li',s.summary,$('ops'));else{let rows=[];for(const a of s.actions){const prev=rows.at(-1);if(prev && a.text===prev.text&&a.count===prev.count)prev.times++;else rows.push({...a,times:1});}
  for(const a of rows)element('li',a.text+'（'+a.count+' 件'+(a.times>1?' × '+a.times+' 次':'')+'）',$('ops'));}
  $('prev').disabled=n===1;$('next').disabled=n===175;
  if(rendering){const fn=await rendering;if(fn&&n===step)fn(n,$('camera').value==='auto');}
}
$('step').oninput=e=>{stop();setStep(e.target.value);};$('prev').onclick=()=>{stop();setStep(step-1);};$('next').onclick=()=>{stop();setStep(step+1);};
function dialog(title) { const box=$('dlg'); $('dialog-title').textContent=title;const body=$('dialog-body');body.replaceChildren();box.showModal();return body; }
function link(parent,href,text) {const a=element('a',text,parent);a.href=href;a.download=href;a.className='button minor';return a;}
$('bom').onclick=async()=>{const b=dialog('零件 BOM'),all=await inventory;const q=element('input',undefined,b);q.placeholder='搜尋名稱、Element ID 或 Design ID';q.setAttribute('aria-label',q.placeholder);
  const bag=element('select',undefined,b);bag.setAttribute('aria-label','篩選階段');for(let n=0;n<=4;n++){const o=element('option',n?'階段 '+n:'全部階段',bag);o.value=String(n);}
  const csv=element('button','匯出目前清單 CSV',b);const status=element('p','',b);const wrap=element('div',undefined,b);wrap.className='bom-list';let rows=[];
  function draw(){const term=q.value.toLowerCase();const n=+bag.value;rows=all.filter(x=>(!n||+x['bag'+n])&&[x.elementId,x.designId,x.officialName,x.officialColor,x.notes].join(' ').toLowerCase().includes(term));wrap.replaceChildren();
  const qty=x=>+(n?x['bag'+n]:x.quantity);const bricks=rows.filter(x=>x.lineType==='physical'), sheets=rows.filter(x=>x.lineType==='sticker sheet');status.textContent=bricks.length+' 個積木料號　·　'+bricks.reduce((v,x)=>v+qty(x),0)+' 件'+(sheets.length?'　·　另有貼紙 1 張':'');
  for(const x of rows){const row=element('div',undefined,wrap);row.className='bom-row';if(x.lineType==='physical'){const thumb=element('span',undefined,row);thumb.className='ducati-thumb';thumb.setAttribute('aria-hidden','true');thumb.style.backgroundPosition=(x.thumbnailIndex%9*100/8)+'% '+(Math.floor(x.thumbnailIndex/9)*100/14)+'%';}else{element('small','貼紙張',row);}const name=element('div',undefined,row);element('strong',x.officialName||'貼紙張',name);element('p',x.lineType==='physical'?x.officialColor+' · '+x.elementId+' / '+x.designId:x.elementId+' · Design ID 待核對',name);element('b','× '+qty(x),row);}}
  csv.onclick=()=>{const keys=['elementId','designId','officialName','officialColor','quantity','bag1','bag2','bag3','bag4','lineType','notes','selectedQuantity'];const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';const n=+bag.value;const text=[keys,...rows.map(x=>keys.map(k=>k==='selectedQuantity'?(n?x['bag'+n]:x.quantity):x[k]))].map(a=>a.map(quote).join(',')).join('\r\n');
    const u=URL.createObjectURL(new Blob(['\uFEFF'+text],{type:'text/csv;charset=utf-8'}));const a=link(b,u,'儲存 CSV');a.download='ducati-42238-bom.csv';a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),3000);};
  q.oninput=bag.onchange=draw;draw();};
$('exports').onclick=()=>{const b=dialog('匯出');element('p',document.getElementById('display-note').textContent,b);for(const [k,v] of [['assembly-A4.pdf','A4 自製組裝圖'],['ducati-42238.glb','完整展示模型 GLB（靜態）'],['bom.csv','完整零件清單 CSV'],...starts.map((_,i)=>['stage-'+(i+1)+'.gif','階段 '+(i+1)+' GIF'])])link(element('p',undefined,b),k,v);};
export {data, step};
