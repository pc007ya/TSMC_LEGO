import {partTile} from '../propel-99211/part-tile.js';
import * as T from 'three';
import {GLTFLoader} from '../propel-99211/vendor/loaders/GLTFLoader.js';

const $=id=>document.getElementById(id);
const vec=a=>new T.Vector3(...a);
const limit=T.MathUtils.clamp;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');

export async function initViewer(catalog) {
  const edition=catalog.revision, stage=$('stage');
  const [plan,asset]=await Promise.all([
    fetch('steps.json?v='+edition).then(r=>{if(!r.ok)throw Error('無法讀取裝配資料');return r.json();}),
    new GLTFLoader().loadAsync('media/GIANT-Propel-99211.glb?v='+edition)
  ]);
  if(plan.revision!==edition||plan.steps.length!==catalog.stepCount)throw Error('模型與裝配索引不符');
  asset.scene.updateMatrixWorld(true);
  const roots=asset.scene.children, steps=plan.steps, n=roots.length;
  if(n!==catalog.quantity||plan.instanceIds.length!==n||roots.some((x,i)=>x.userData.instanceId!==plan.instanceIds[i]))throw Error('實例與裝配索引不符');
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('webgl2',{antialias:true,powerPreference:'low-power'});
  let gl;
  if(context){
    gl=new T.WebGLRenderer({canvas,context});
    document.body.dataset.renderer='WebGL2';
  }else{
    const {canvasRenderer}=await import('../propel-99211/canvas-renderer.js');
    gl=canvasRenderer(canvas);
    document.body.dataset.renderer='Canvas2D';
  }
  gl.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6)); gl.domElement.setAttribute('aria-label','可旋轉的 Giant Propel 逐件積木模型');
  stage.append(gl.domElement);
  const scene=new T.Scene();scene.background=new T.Color(0xe2e8ee);
  const sky=new T.HemisphereLight(0xffffff,0xa9b5bf,1.65);scene.add(sky);
  const light=new T.DirectionalLight(0xffffff,2.0);light.position.set(-1,2,2);scene.add(light);
  const rim=new T.DirectionalLight(0xfff1d9,.85);rim.position.set(2,1,-2);scene.add(rim);

  // A material/geometry batch shares one GPU draw while each BOM instance keeps its own pose.
  const groups=new Map(),components=roots.map(()=>[]),bounds=roots.map(r=>new T.Box3().setFromObject(r));
  roots.forEach((root,i)=>{
    root.traverse(x=>{
      if(!x.isMesh)return;
      const key=x.geometry.uuid+':'+x.material.uuid;
      if(!groups.has(key))groups.set(key,{geometry:x.geometry,material:x.material,count:0});
      const g=groups.get(key);g.count++;
      components[i].push({base:x.matrixWorld.clone(),group:g});
    });
  });
  for(const g of groups.values()){
    g.batch=new T.InstancedMesh(g.geometry,g.material,g.count);g.batch.frustumCulled=false;
    g.batch.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(g.batch);
  }
  const originInv=roots.map(x=>x.matrixWorld.clone().invert()),allIds=roots.map((_,i)=>i);
  const inventory=new Map(catalog.rows.map(r=>[r.element,r]));
  const takeOn=Array(n).fill(0),bagFor=roots.map(r=>r.userData.bag),cum=[0],firsts=[];
  steps.forEach((row,j)=>{
    const bag=row.bag;
    if(firsts[bag-1]===undefined)firsts[bag-1]=j+1;
    row.take.forEach(i=>{if(takeOn[i])throw Error('實例重複取件');takeOn[i]=j+1;});
    cum.push(cum[j]+row.take.length);
  });
  if(takeOn.some(x=>!x)||cum.at(-1)!==n)throw Error('逐步取件總額錯誤');
  const canvasCam=new T.OrthographicCamera(-1,1,1,-1,.0002,8),target=new T.Vector3();
  let angle=.27,elevation=.18,bw=.64,bh=.43,zoom=1,auto=true,current=1,full=false,showBag=false;
  let timer=0,playing=false,animation=0,startTime=0,visible=[],active=[],basePoses=new Map(),paths=new Map(),box;
  let replayStart=null,chosenBag=1;
  const finalMat=new T.Matrix4(),prefix=new T.Matrix4(),tmpMatrix=new T.Matrix4(),dir=new T.Vector3(),second=new T.Vector3();
  let height=0,width=0;
  function resize(){
    const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);
    if(w!==width||h!==height){width=w;height=h;gl.setSize(w,h,false);}
    const span=Math.max(bh,bw*h/w)/zoom;
    canvasCam.left=-span*w/h/2;canvasCam.right=-canvasCam.left;canvasCam.top=span/2;canvasCam.bottom=-canvasCam.top;
    canvasCam.updateProjectionMatrix();
    canvasCam.position.copy(target).add(vec([Math.sin(angle)*Math.cos(elevation),Math.sin(elevation),Math.cos(angle)*Math.cos(elevation)]));
    canvasCam.lookAt(target);canvasCam.updateMatrixWorld();gl.render(scene,canvasCam);
  }
  function poseBox(ids){
    const b=new T.Box3();
    for(const i of ids){
      if(basePoses.has(i))b.union(bounds[i].clone().applyMatrix4(basePoses.get(i)));
      else b.union(bounds[i]);
    }
    return b.isEmpty()?new T.Box3().setFromCenterAndSize(new T.Vector3(),vec([.1,.1,.1])):b;
  }
  function fit(b,local){
    if(!b||b.isEmpty())return;
    const center=b.getCenter(new T.Vector3()),size=b.getSize(new T.Vector3());
    target.copy(center);
    const horizontally=Math.abs(Math.cos(angle))*size.x+Math.abs(Math.sin(angle))*size.z;
    const deep=Math.abs(Math.sin(angle))*size.x+Math.abs(Math.cos(angle))*size.z;
    const vertically=Math.abs(Math.cos(elevation))*size.y+Math.abs(Math.sin(elevation))*deep;
    const gap=local ? .025 : .012;
    bw=Math.max(local ? .06 : .04,horizontally*1.17+gap);bh=Math.max(local ? .055 : .04,vertically*1.19+gap);
    zoom=1;
  }
  function setAuto(value){
    auto=value;$('assembly-camera').value=value?'auto':'fixed';
    document.body.dataset.assemblyCamera=$('assembly-camera').value;
  }
  function focus(){
    const use=!full&&active.length?active:visible;
    const face=steps[current-1].dir[2];
    angle=full ? .24 : face<-.55?Math.PI-.3:.32;elevation=full ? .16 : .24;
    fit(poseBox(use),!full);
  }
  function setPose(t){
    for(const g of groups.values())g.batch.count=0;
    for(const i of visible){
      const guide=paths.get(i);dir.set(0,0,0);
      const progress=guide?limit(t*(guide.phases??1)-(guide.order??0),0,1):1;
      if(guide&&progress<1){
        const p=guide.dir;
        if(guide.side){
          const split=.67;
          if(progress<split){
            dir.fromArray(guide.side).multiplyScalar(.012*(1-progress/split));
            dir.add(second.fromArray(p).multiplyScalar(guide.lift*.001));
          }else dir.fromArray(p).multiplyScalar(guide.lift*.001*(1-(progress-split)/(1-split)));
        }else dir.fromArray(p).multiplyScalar(guide.distance*(1-progress));
      }
      prefix.makeTranslation(dir);
      if(basePoses.has(i))prefix.multiply(basePoses.get(i));
      for(const component of components[i]){
        const bm=component.group.batch;
        finalMat.multiplyMatrices(prefix,component.base);
        bm.setMatrixAt(bm.count++,finalMat);
      }
    }
    for(const g of groups.values())g.batch.instanceMatrix.needsUpdate=true;
    resize();
  }
  function stopMotion(){cancelAnimationFrame(animation);animation=0;}
  function animate(){
    stopMotion();
    if(!paths.size||reduced.matches){setPose(1);return;}
    const ms=Math.min(960,480*Math.max(1,steps[current-1].segments.length))/Number($('assembly-speed').value);startTime=performance.now();
    function frame(now){
      const progress=limit((now-startTime)/ms,0,1);
      setPose(progress*progress*(3-2*progress));
      if(progress<1)animation=requestAnimationFrame(frame);
    }
    frame(startTime);
  }
  function stepPose(row){
    basePoses=new Map();paths=new Map();
    if(row.method==='open-chain'&&!full){
      // On the bench the chain is open. Its local +Z direction follows the pin pitch.
      const links=[...row.context,...row.take],basis=new T.Matrix4().makeBasis(vec([0,0,1]),vec([0,-1,0]),vec([1,0,0]));
      const cursor=roots[row.take[0]].position.clone();
      links.forEach((i,j)=>{
        const local=basis.clone().setPosition(cursor.x+(j-links.length+row.take.length)*.0064,cursor.y,cursor.z);
        basePoses.set(i,local.multiply(originInv[i]));
      });
    }
    if(full||['stage','elastic','flex-rim','thread-chain','close-chain'].includes(row.method))return;
    for(const [order,segment] of row.segments.entries()){
      for(const i of segment.i)paths.set(i,{...segment,order,phases:row.segments.length,distance:segment.distance??(row.method==='wheel-dock' ? .035 : .011)});
    }
    if(paths.size)return;
    const indices=row.method==='sector-prep'||row.method==='spoke-prep'||row.method==='axial-prep'?row.move.slice(1):row.move;
    for(const i of indices)paths.set(i,{dir:row.method==='open-chain'?[1,0,0]:row.dir,distance:.008});
  }
  function clearGif(){
    $('assembly-save').hidden=true;$('assembly-save').removeAttribute('href');$('assembly-status').textContent='';
  }
  function show(s,overview=false){
    current=limit(s,1,steps.length);full=overview;
    const row=steps[current-1];chosenBag=row.bag;
    // An operation's context is the current workpiece. Detached wheels and
    // prepared assemblies only enter the scene when the instructions join them.
    let host=row.context,moving=row.move;
    if(!full&&row.method==='open-chain')host=host.slice(-2);
    if(!full&&row.method==='thread-chain'){
      moving=moving.filter(i=>roots[i].position.x<.042);
      host=host.filter(i=>roots[i].userData.module==='derailleur'||(roots[i].userData.module==='drive'&&roots[i].position.x<.042));
    }
    if(!full&&row.method==='close-chain'){
      const links=moving;
      moving=[links.at(-1),links[0]];host=[...links.slice(-5,-1),...links.slice(1,5)];
    }
    const bench=full?allIds:[...new Set([...host,...moving])];
    visible=bench.filter(i=>takeOn[i]<=current&&(!showBag||bagFor[i]===row.bag));
    active=moving.filter(i=>!showBag||bagFor[i]===row.bag);
    stepPose(row);box=poseBox(visible);if(auto||full)focus();
    $('step').value=String(current);
    $('count').textContent='第 '+row.bag+' 袋 · '+current+' / '+steps.length+' 步 · 已取 '+cum[current]+' / '+n+' 件';
    $('step-detail').textContent=row.title+' · 本步取 '+row.take.length+' 件';
    $('step-action').textContent=row.action;
    const required=new Map();
    for(const i of row.take){
      const id=roots[i].userData.element;
      required.set(id,(required.get(id)??0)+1);
    }
    const tray=$('step-parts');
    tray.replaceChildren();tray.hidden=!required.size;
    for(const [id,count] of required){
      const record=inventory.get(id),item=document.createElement('li');
      item.title=record.name+' ('+id+')';item.setAttribute('aria-label',item.title+' × '+count);
      item.append(partTile(record,catalog.columns,catalog.rows.length),document.createTextNode('× '+count));
      tray.append(item);
    }
    $('step-page').href='media/GIANT-Propel-99211-A4.pdf#page='+row.page;
    $('prev').disabled=current===1;$('next').disabled=current===steps.length;
    [...$('bags').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i+1===row.bag)));
    Object.assign(document.body.dataset,{step:current,bag:row.bag,visible:visible.length});
    clearGif();animate();
  }
  function pause(){
    clearTimeout(timer);playing=false;
    $('assembly-play').textContent='▶ 自動播放';$('assembly-play').setAttribute('aria-pressed','false');document.body.dataset.assemblyPlaying='false';
  }
  function queue(){
    clearTimeout(timer);if(!playing)return;
    timer=setTimeout(()=>{
      if(current>=steps.length){pause();$('assembly-status').textContent='已播到最後一步。';return;}
      show(current+1);queue();
    },1200/Number($('assembly-speed').value));
  }
  function select(s){pause();replayStart=null;showBag=false;$('isolate').checked=false;show(s,s===steps.length);}
  $('assembly-play').onclick=()=>{
    if(playing){pause();return;}
    if(replayStart!==null||current===steps.length){show(replayStart??1);replayStart=null;}
    playing=true;$('assembly-play').textContent='Ⅱ 暫停播放';$('assembly-play').setAttribute('aria-pressed','true');
    document.body.dataset.assemblyPlaying='true';queue();
  };
  $('assembly-camera').onchange=()=>{setAuto($('assembly-camera').value==='auto');if(auto){focus();resize();}};
  $('assembly-speed').onchange=queue;
  $('assembly-gif').onclick=()=>{
    pause();
    const bag=String(chosenBag).padStart(2,'0'),save=$('assembly-save');
    save.href='media/GIANT-Propel-99211-bag-'+bag+'.gif';save.download='GIANT-Propel-99211-bag-'+bag+'.gif';save.hidden=false;
    $('assembly-status').textContent='第 '+chosenBag+' 袋組裝 GIF 已備妥。';
  };
  function jump(s){pause();replayStart=null;show(s);}
  $('step').oninput=e=>jump(Number(e.target.value));
  $('prev').onclick=()=>jump(current-1);$('next').onclick=()=>jump(current+1);
  $('all').onclick=()=>select(steps.length);
  $('isolate').onchange=()=>{pause();showBag=$('isolate').checked;show(current);};
  for(let i=0;i<firsts.length;i++){
    const b=document.createElement('button');b.textContent='第 '+(i+1)+' 袋';b.setAttribute('aria-label','第 '+(i+1)+' 袋');b.onclick=()=>{pause();replayStart=firsts[i];show(firsts[i]);};$('bags').append(b);
  }
  function zoomBy(scale){zoom=limit(zoom*scale,.18,12);resize();}
  $('plus').onclick=()=>zoomBy(1.25);$('minus').onclick=()=>zoomBy(.8);
  for(const b of document.querySelectorAll('[data-view]')){
    b.onclick=()=>{
      setAuto(false);
      const v=b.dataset.view;
      angle=v==='brake'?Math.PI:v==='angle' ? .30 : v==='rear'?-.23:0;
      elevation=v==='angle' ? .18 : v==='rear' ? .12 : 0;
      const region=v==='rear'?allIds.filter(i=>roots[i].userData.module==='derailleur'):visible;
      fit(poseBox(region.length?region:visible),v==='rear');resize();
    };
  }
  const pointers=new Map();
  stage.addEventListener('wheel',e=>{e.preventDefault();setAuto(false);zoomBy(Math.exp(-e.deltaY*.0015));},{passive:false});
  stage.onpointerdown=e=>{stage.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);};
  stage.onpointerup=stage.onlostpointercapture=stage.onpointercancel=e=>pointers.delete(e.pointerId);
  stage.onpointermove=e=>{
    const old=pointers.get(e.pointerId);if(!old)return;
    const next=[e.clientX,e.clientY];pointers.set(e.pointerId,next);setAuto(false);
    const other=[...pointers].find(([id])=>id!==e.pointerId)?.[1];
    if(other){
      zoomBy(Math.hypot(next[0]-other[0],next[1]-other[1])/Math.max(1,Math.hypot(old[0]-other[0],old[1]-other[1])));return;
    }
    angle-=(next[0]-old[0])*.008;elevation=limit(elevation+(next[1]-old[1])*.008,-1.4,1.4);resize();
  };
  if(document.documentElement.dataset.vehicleEmbed==='overview'){
    const {installInspection}=await import('./inspection.js');
    installInspection({doc:document,stage,lights:{sky,key:light,rim},scene,gl,roots,boxFor:poseBox,fit,resize,reduced,
      state:()=>({center:target.clone(),angle,elevation,bw,bh,zoom}),
      restore:s=>{target.copy(s.center);({angle,elevation,bw,bh,zoom}=s);}
    });
  }
  new ResizeObserver(resize).observe(stage);
  $('loading').hidden=true;document.body.dataset.ready='1';document.body.dataset.three=T.REVISION;
  setAuto(true);return {select,pause,totalSteps:steps.length};
}

