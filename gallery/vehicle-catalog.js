const vehicleData = [
  {id:'road-bike-11380',code:'11380',name:'公路自行車',en:'Road Bike',tab:'公路自行車 11380',cover:'preview.webp',caption:true,total:363,
    description:'依原廠說明書逐件重建，模型 1,014 件，另附拆件器 1 件。',starts:[1,58,86,126,174,235,284,319],quantities:[124,94,77,126,167,137,182,107],
    manual:'https://www.lego.com/en-us/service/building-instructions/11380',manualLabel:'原廠說明書下載頁'},
  {id:'propel-99211',code:'99211',name:'Giant Propel Advanced SL 1 Ultegra',en:'2027 Giant Propel · Taiwan GTS',tab:'Giant Propel Advanced SL 1 Ultegra 99211',cover:'media/GIANT-Propel-99211-cover.webp',total:417,
    description:'臺灣特仕車（GTS）M 號，含上管、下管與坐管非驅動側補面和可拆式加寬駐車架。',note:'681 件數位展示候選。飛輪在模擬偏心 0.040 mm 時碰鏈。未實體試組，非量產版。',starts:[1,74,140,157,225,238,242,278,321,342,354],quantities:[91,88,32,94,18,4,86,44,76,12,136],
    manual:'media/GIANT-Propel-99211-A4.pdf',manualLabel:'閱讀 A4 裝配說明'},
  {id:'ducati-42238',code:'42238',name:'Ducati Desmo450 MX',en:'Factory Motorcycle',tab:'Ducati Desmo450 MX 42238',cover:'cover.webp',total:175,
    description:'依原廠說明書重建，456 件積木，另列 1 張貼紙。',note:'數位展示版，鏈條與齒盤干涉待修；傳動未驗收，未實體試組',starts:[1,46,93,131],quantities:[116,140,79,121],
    manual:'assembly-A4.pdf',manualLabel:'閱讀自製 A4 組裝圖'}
];
export const vehicles = new Map(vehicleData.map(v=>[v.id,v]));
export function vehicleTabs(selected) {
  return vehicleData.map((v,i)=>'<a class="model-tab vehicle-tab" data-model="'+v.id+'" aria-current="'+(selected===v.id)+'" href="./gallery/catalog.html?set='+v.id+'"><span class="mono">0'+(i+1)+'</span>'+v.tab+'</a>').join('');
}

export function createVehicleCatalog({button,icon,paintIcons,dialog,expand,animatePackage,returnToCategory}) {
  const $=s=>document.querySelector(s);
  const bench=$('.workbench'),stage=$('#stage'),detail=$('#detail'),layer=$('#object-layer');
  const catalogTitle=document.title;
  const nav=document.createElement('nav');
  nav.id='vehicle-nav';nav.setAttribute('aria-label','交通工具導覽');nav.hidden=true;
  nav.innerHTML='<a href="./gallery/#vehicles">返回交通工具分類</a><span><button class="text-button" data-action="bom">查看零件表</button>　<button class="text-button" data-action="overview">回到完成模型</button></span><small class="vehicle-build-note"></small>';
  bench.before(nav);
  nav.querySelector('a').onclick=e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();returnToCategory();
  };
  let v=null,phase='',bag=0,progress=null,frame=null,watch=[],side=0,loadingPanel=null;
  const pad=n=>String(n).padStart(2,'0');
  const src=path=>'./'+v.id+'/'+path;
  const first=i=>v.starts[i],last=i=>(v.starts[i+1]??v.total+1)-1;
  const key=()=> 'fabform-gallery-v1:vehicle:'+v.id+(v.id==='propel-99211'?'-681':'');
  function save(stageName,step) {
    if(!v||!Number.isInteger(step)||step<1||step>v.total)return;
    progress={stage:stageName,step};
    try{localStorage.setItem(key(),JSON.stringify(progress))}catch{}
  }
  function stopFrame() {
    for(const item of watch)item.disconnect();
    watch=[];frame?.remove();frame=null;
  }
  function leave() {
    if(!v)return;
    if(v.id==='propel-99211')document.title=catalogTitle;
    stopFrame();loadingPanel?.remove();loadingPanel=null;
    if(stage.classList.contains('expanded'))expand();
    delete document.documentElement.dataset.vehicleMode;
    nav.hidden=true;v=null;phase='';progress=null;
    const rot=$('[data-action="rotate"]');rot.title=rot.ariaLabel='向右旋轉';
  }
  function select(item) {
    leave();v=item;bag=0;side=0;
    if(v.id==='propel-99211')document.title='99211 Giant Propel Advanced SL 1 Ultegra｜681 件數位展示候選';
    try{const p=JSON.parse(localStorage.getItem(key()));if(p&&['box','bag','build'].includes(p.stage)&&Number.isInteger(p.step)&&p.step>=1&&p.step<=v.total)progress=p}catch{}
    nav.hidden=false;
    const rot=$('[data-action="rotate"]');rot.title=rot.ariaLabel='切換模型視角';
    show('overview');
  }
  const note=()=>v.note?'<p class="vehicle-note">'+v.note+'</p>':'';
  const stats=()=>'<div class="stats">'+[[v.quantities.reduce((a,b)=>a+b,0).toLocaleString('en-US'),'本版積木'],[v.starts.length,'組裝袋'],[v.total,'步驟']].map(([num,label])=>'<div><strong>'+num+'</strong><small>'+label+'</small></div>').join('')+'</div>';
  function attachFrame(kind,step=1) {
    const el=document.createElement('iframe');frame=el;el.id='vehicle-frame';
    el.title=v.name+(kind==='build'?'逐步組裝':'完整互動模型');
    el.src=new URL('embed/'+v.id+'.html?catalog-embed='+kind,location.href);
    el.onload=()=>{
      if(frame!==el)return;
      const doc=el.contentDocument,win=el.contentWindow;
      const layout=doc.querySelector('#viewer-layout,#work');
      const control=doc.getElementById(kind==='build'?(v.code==='42238'?'start':'start-build'):(v.code==='42238'?'complete':'view-complete'));
      if(!layout||!control)return;
      if(kind==='build') {
        const resized=new ResizeObserver(()=>{
          if(frame===el&&layout.offsetHeight>0)el.style.height=Math.ceil(layout.getBoundingClientRect().height)+'px';
        });
        resized.observe(layout);watch.push(resized);
      }
      control.click();
      if(kind==='build') {
        const slider=doc.getElementById('step');
        const track=()=>{
          if(frame!==el||!doc.body.hasAttribute('data-ready'))return;
          save('build',Number(slider.value));
        };
        const ready=()=>{
          if(frame!==el)return;
          if(!doc.body.hasAttribute('data-ready'))return;
          readyObserver.disconnect();
          win.requestAnimationFrame(()=>{
            if(frame!==el)return;
            if(step!==1){slider.value=String(step);slider.dispatchEvent(new win.Event('input',{bubbles:true}));}
            const monitor=new MutationObserver(track);
            monitor.observe(doc.getElementById('count'),{childList:true,subtree:true,characterData:true});watch.push(monitor);
            track();
          });
        };
        const readyObserver=new MutationObserver(ready);
        readyObserver.observe(doc.body,{attributes:true,attributeFilter:['data-ready']});watch.push(readyObserver);ready();
      }
    };
    stage.prepend(el);
  }
  function show(next,step=1) {
    stopFrame();phase=next;
    if(stage.classList.contains('expanded'))expand();
    document.documentElement.dataset.vehicleMode=next;
    document.documentElement.dataset.renderer='vehicle';
    nav.querySelector('span').hidden=next!=='build';
    const notice=nav.querySelector('small');notice.textContent=v.note||'';notice.hidden=!v.note||(next==='overview'&&v.id!=='propel-99211');notice.classList.toggle('vehicle-note',v.id==='propel-99211');
    const packing=next==='box'||next==='bag';
    layer.classList.remove('unbox');layer.hidden=!packing;layer.classList.toggle('object-layer--box',next==='box');layer.replaceChildren();
    $('.camera-controls').hidden=next!=='overview';$('#stage-stickers').hidden=true;
    $('#mode-label').textContent={overview:'3D 模型',box:'盒裝模型',bag:'零件袋',build:'組裝視圖'}[next];
    $('#stage-caption').textContent=next==='box'?'點盒面或「打開盒蓋」':next==='bag'?'點擊零件袋拆封':'拖曳旋轉 · 滾動縮放';
    const code='<span class="model-code">'+v.code+'</span>';
    if(next==='overview') {
      detail.innerHTML=code+'<h2>'+v.name+'</h2><p class="english" lang="en">'+v.en+'</p><p class="desc">'+v.description+'</p>'+note()+stats()+button('start',progress?'繼續組裝':'開始組裝','box','primary')+button('bom','查看零件表','list')+(progress?'<button class="text-button" data-action="newbox">重新開盒</button>':'');
      attachFrame(next);
    } else if(next==='box') {
      layer.innerHTML='<button class="kitbox vehicle-box" data-box-setting="cycling" type="button" data-action="openbox" aria-label="打開 '+v.name+' 模型盒"><span class="kitbox-spine" aria-hidden="true"><span>'+v.name+'</span></span><span class="kitbox-front vehicle-cover"><img src="'+src(v.cover)+'" alt="'+v.name+' 自製模型盒面">'+(v.caption?'<span class="vehicle-box-title"><strong>公路自行車</strong><small>ROAD BIKE</small></span>':'')+'</span></button>';
      detail.innerHTML=code+'<h2>打開模型盒</h2><p class="english">'+v.name+'</p>'+stats()+button('openbox','打開盒蓋','box','primary')+'<button class="text-button" data-action="overview">回到完成模型</button>';
    } else if(next==='bag') {
      layer.innerHTML='<div class="carton"><div class="carton-wall"></div><button class="pack" data-action="openbag"><em>FABFORM / '+v.code+'</em><strong>'+pad(bag+1)+'</strong><span>'+v.quantities[bag]+' 件 · '+(last(bag)-first(bag)+1)+' 步</span></button><div class="carton-right"><button class="booklet vehicle-book" data-action="manual">'+icon('book')+'<strong>組裝手冊</strong></button><div class="stored-bags packed">'+v.starts.map((_,i)=>i===bag?'':'<button class="stored-bag" data-vehicle-bag="'+i+'" aria-label="查看第 '+(i+1)+' 袋"><span>'+pad(i+1)+'</span>'+icon('bag')+'</button>').join('')+'</div></div></div>';
      detail.innerHTML=code+'<h2>第 '+pad(bag+1)+' 袋</h2><p class="desc">'+v.quantities[bag]+' 件 · 第 '+first(bag)+'–'+last(bag)+' 步</p>'+button('openbag','拆開第 '+pad(bag+1)+' 袋','bag','primary')+'<button class="text-button" data-action="overview">回到完成模型</button>';
    } else {
      detail.replaceChildren();attachFrame(next,step);
    }
    $('#bag-summary').textContent=v.starts.length+' 袋 ／ '+v.quantities.reduce((a,b)=>a+b,0).toLocaleString('en-US')+' 件';
    $('#bag-list').innerHTML=v.starts.map((n,i)=>'<button class="bag-card" data-vehicle-bag="'+i+'"><span class="bag-glyph">'+icon('bag')+'</span><span><strong>第 '+pad(i+1)+' 袋</strong><small>'+v.quantities[i]+' 件 · 步驟 '+n+'–'+last(i)+'</small></span></button>').join('');
    paintIcons();
  }
  function selectBag(i) {if(!Number.isInteger(i)||i<0||i>=v.starts.length)return;bag=i;save('bag',first(i));show('bag');}
  function panel(type) {
    const title=type==='bom'?'零件表':'設計檔案';
    dialog(title,'');const el=document.createElement('iframe');el.className='vehicle-panel';el.title=v.name+' '+title;
    loadingPanel=el;
    el.onload=()=>{
      if(loadingPanel!==el||!v)return;
      const id=v.code==='42238'?(type==='bom'?'bom':'exports'):(type==='bom'?'show-bom':'show-export');
      el.contentDocument.getElementById(id)?.click();
    };
    el.src=new URL('embed/'+v.id+'.html?catalog-embed='+type,location.href);$('#dialog-body').append(el);
  }
  $('#dialog').addEventListener('close',()=>{if(!$('#dialog').open){loadingPanel?.remove();loadingPanel=null;}});
  function action(name) {
    if(name==='start') {
      if(!progress){bag=0;save('box',1);show('box');return;}
      const {stage,step}=progress;bag=v.starts.findLastIndex(n=>n<=step);show(stage,step);
    } else if(name==='newbox'){bag=0;save('box',1);show('box');}
    else if(name==='openbox'&&phase==='box')animatePackage(()=>selectBag(0));
    else if(name==='openbag'&&phase==='bag')animatePackage(()=>{save('build',first(bag));show('build',first(bag));});
    else if(name==='overview')show('overview');
    else if(name==='manual'){const href=v.manual.startsWith('https:')?v.manual:src(v.manual);dialog('組裝手冊','<div class="file-links"><a class="file-link" href="'+href+'" target="_blank" rel="noopener"><span>'+v.manualLabel+'</span><small>開啟 ↗</small></a></div>');}
    else if(name==='bom'||name==='files')panel(name);
    else if(name==='close')$('#dialog').close();
    else if(name==='expand')expand();
    else if(phase==='overview'&&frame?.contentDocument) {
      const d=frame.contentDocument;
      if(name==='zoomout'||name==='zoomin')d.getElementById(name==='zoomout'?'minus':'plus')?.click();
      if(name==='resetview')d.querySelector('#complete,#view-complete')?.click();
      if(name==='rotate'){side=(side+1)%3;d.querySelector(['#angle,[data-view="angle"]','#side,[data-view="drive"]','#other,[data-view="brake"]'][side])?.click();}
    }
  }
  return {get current(){return v},select,leave,action,selectBag};
}

