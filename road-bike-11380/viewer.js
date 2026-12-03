import * as T from './vendor/three.module.min.js';
const $=id=>document.getElementById(id),holder=$('stage'),scene=new T.Scene();
scene.background=new T.Color(0xe2e8ee);
const V=(p)=>new T.Vector3(...p),matrix=(r,p)=>new T.Matrix4().set(r[0],r[1],r[2],p[0],r[3],r[4],r[5],p[1],r[6],r[7],r[8],p[2],0,0,0,1);
const around=(ax,center,rad)=>new T.Matrix4().makeTranslation(...center.toArray()).multiply(new T.Matrix4().makeRotationAxis(ax,rad)).multiply(new T.Matrix4().makeTranslation(...center.clone().negate().toArray()));
const fetchLocal=(p,fmt)=>fetch(p).then(r=>{if(!r.ok) throw Error(r.status+' '+p);return r[fmt]()});
async function geometry(expected){
 if(typeof DecompressionStream==='function'){
  try{
   const compressed=await fetchLocal('geometry.bin.gz','arrayBuffer');
   const magic=new Uint8Array(compressed,0,Math.min(2,compressed.byteLength));
   if(magic[0]!==31||magic[1]!==139){if(compressed.byteLength===expected)return [compressed,'server-decoded'];throw Error('Unexpected compressed response');}
   const reader=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
   const uncompressed=await new Response(reader).arrayBuffer();
   if(uncompressed.byteLength!==expected)throw Error('Unexpected decompressed size');
   return [uncompressed,'gzip-decoded'];
  }catch(err){console.warn('11380 falling back to uncompressed mesh:',err);}
 }
 return [await fetchLocal('geometry.bin','arrayBuffer'),'raw'];
}
try{
const [d,mt]=await Promise.all([fetchLocal('assembly.json','json'),fetchLocal('motion.json','json')]);
const expected=Math.max(...Object.values(d.meshes).map(([a,b])=>(a+b)*4));
const [buf,transport]=await geometry(expected);
if(buf.byteLength!==expected)throw Error('Incomplete 11380 geometry');
const gl=new T.WebGLRenderer({antialias:true});gl.setPixelRatio(Math.min(devicePixelRatio,1.6));holder.append(gl.domElement);gl.domElement.setAttribute('aria-label','11380 可旋轉 3D 模型');
const cam=new T.OrthographicCamera(-1,1,1,-1,1,8000),root=new T.Group();scene.add(root);
const [gx,gy,gz]=d.stand.downInBikeFrame;const C=matrix([gy,-gx,0,-gx,-gy,-gz,0,0,-1],[0,0,0]);root.matrixAutoUpdate=false;root.matrix.copy(C);
const main=new T.DirectionalLight(0xffffff,2.5);main.position.set(-800,950,-700);scene.add(main,new T.HemisphereLight(0xffffff,0x8b9db0,1.45));
const rim=new T.DirectionalLight(0xfff0da,1.0);rim.position.set(440,200,850);scene.add(rim);
const geometries={},materials={},groups=new Map(),parts=d.parts.map(([id,step,element,pos,rot,shapes])=>({id,step,element,pos,rot,shapes,m:matrix(rot,pos)}));
for(const [key,[off,len]] of Object.entries(d.meshes)){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(buf,off*4,len),3));g.computeBoundingBox();geometries[key]=g;
}
for(const p of parts)for(const [key,col] of p.shapes){
 const i=key+':'+col;if(!groups.has(i))groups.set(i,{key,col,refs:[]});groups.get(i).refs.push(p);
}
for(const g of groups.values()){
 const [color,rubber,alpha]=d.palette[g.col]??[0x797c7d,false,1];
 const mat=materials[g.col]??=new T.MeshStandardMaterial({color,flatShading:true,roughness:rubber?.92:.63,metalness:g.col===179?.28:.02,side:T.DoubleSide,transparent:alpha!==1,opacity:alpha,depthWrite:alpha===1});
 g.mesh=new T.InstancedMesh(geometries[g.key],mat,g.refs.length);g.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);g.mesh.frustumCulled=false;root.add(g.mesh);
}
const fit=matrix(d.fit.rotation.flat(),d.fit.translation), orig=Object.fromEntries(Object.entries(d.drivetrain).map(([k,[p,r]])=>[k,matrix(r.flat(),p)]));
const ctr=Object.fromEntries(['right','left'].map(k=>[k,V(d.drivetrain[k+'-pedal-axle'][0])]));
const getMotion=c=>c&&{...c,axis:V(c.axis),pivot:V(c.pivot),rows:new Set(c.ids)};
const steer=getMotion(d.steering),rear=getMotion(d.rearMotion);
$('motion-scope').textContent=(steer?.limit>0?'轉向僅為數位示範 ±'+steer.limit+'°，依離散網格測試限幅，不代表實物行程。':'前輪保持中立，未提供實物轉向行程。')+(rear?' 後輪按 3.2:1 連動，滑行只帶後輪及棘輪輸出軸；未做承載試驗。':' 目前僅傳動顯示運動，後輪維持靜態。');
let step=363,bag=7, only=false,mode='still',turn=0,travel=0, steering=0,anim=0,prev=0;
let visible=[], az=0,el=0,zoom=1,target=new T.Vector3(),baseW=1430,baseH=960;
function draw(){
 const w=holder.clientWidth,h=holder.clientHeight;if(!w||!h)return;const wide=Math.max(baseW,baseH*w/h)/zoom,tall=wide*h/w;
 gl.setSize(w,h,false);cam.left=-wide/2;cam.right=wide/2;cam.top=tall/2;cam.bottom=-tall/2;
 cam.position.set(target.x+2100*Math.sin(az)*Math.cos(el),target.y+2100*Math.sin(el),target.z+2100*Math.cos(az)*Math.cos(el));cam.lookAt(target);cam.updateProjectionMatrix();gl.render(scene,cam);
}
const spots={angle:[Math.PI+.28,.27],drive:[Math.PI,0],brake:[0,0],rear:[Math.PI+.18,.15]};
function angle(v,box=null){
 if(!box)box=fullBox;const r=spots[v];az=r[0];el=r[1];box.getCenter(target);const s=box.getSize(new T.Vector3());
 baseW=Math.max(35,s.x*1.15,s.z*1.05);baseH=Math.max(35,s.y*1.16+s.z*.13);
 zoom=holder.clientWidth<500?1.13:1;
 if(v==='rear'){target.copy(new T.Vector3(52,25,123).applyMatrix4(C));baseW=420;baseH=405;}
 draw();
}
const bounds=new T.Box3(),pbox=new T.Box3();
function boxFor(arr){
 bounds.makeEmpty();
 for(const p of arr)for(const [k] of p.shapes){ pbox.copy(geometries[k].boundingBox).applyMatrix4(p.m).applyMatrix4(C);bounds.union(pbox); }
 return bounds.clone();
}
const fullBox=boxFor(parts),poses=mt.positionsLDU;
function motionMatrices(){
 const shift=Math.floor(travel),u=travel-shift,k=Math.min(31,Math.floor(32*u)),mix=u*32-k,phi=travel*Math.PI/16;
 const aroundZ=new T.Matrix4().makeRotationZ(phi), axSpin=rear&&around(rear.axis,rear.pivot,turn*2*Math.PI*(rear.sign??1));
 const steered=steer&&around(steer.axis,steer.pivot,T.MathUtils.degToRad(steering));
 const posesById={};function point(i){return [poses[k][i][0]+(poses[k+1][i][0]-poses[k][i][0])*mix,poses[k][i][1]+(poses[k+1][i][1]-poses[k][i][1])*mix]}
 for(const p of visible){
 const id=p.id.replace(/^DT-/,'');
 if(steer?.rows.has(p.id)&&steering)posesById[p.id]=steered.clone().multiply(p.m);
 if(rear?.rows.has(p.id)&&turn)posesById[p.id]=axSpin.clone().multiply(p.m);
 if(!p.id.startsWith('DT-')||!orig[id])continue;
 let m=orig[id].clone();
 if(id.startsWith('chain-')){
 const j=((+id.slice(6)-1-shift)%72+72)%72,a=point(j),b=point((j+1)%72),[dx,dy]=[b[0]-a[0],b[1]-a[1]].map(x=>x/Math.hypot(b[0]-a[0],b[1]-a[1]));
 m.set(0,dy,dx,a[0],0,-dx,dy,a[1],1,0,0,0,0,0,0,1);
 }else if(id==='freewheel'||id.endsWith('idler')){
 const j=id==='freewheel'?1:id==='upper-idler'?2:3;
 if(id==='freewheel')posesById['DT-freewheel-driver']=fit.clone().multiply(m).multiply(new T.Matrix4().makeRotationZ(turn*2*Math.PI));
 m.multiply(new T.Matrix4().makeRotationZ(mt.gearRotationRadiansPerLink[j]*travel));
 }else if(id.startsWith('right-')||id.startsWith('left-')){
 if(id.includes('-pedal-')&&!id.endsWith('pedal-eye')){
 const c=ctr[id.startsWith('right-')?'right':'left'],delta=c.clone().applyMatrix4(aroundZ).sub(c);m.premultiply(new T.Matrix4().makeTranslation(...delta.toArray()));
 }else m.premultiply(aroundZ);
 }else if(id==='front'||id==='bb-spindle'||id.startsWith('ring-insert'))m.premultiply(aroundZ);
 posesById[p.id]=fit.clone().multiply(m);
 }
 return posesById;
}
function update(){
 const v=new Set(visible),m=(travel||turn||steering)?motionMatrices():{};
 for(const g of groups.values()){
 let n=0;for(const p of g.refs)if(v.has(p)){g.mesh.setMatrixAt(n++,g.key==='7140'&&m['DT-freewheel-driver']?m['DT-freewheel-driver']:m[p.id]??p.m);}
 g.mesh.count=n;g.mesh.instanceMatrix.needsUpdate=true;
 }
 document.body.dataset.crank=(travel/32).toFixed(5);document.body.dataset.axle=turn.toFixed(5);document.body.dataset.motion=mode;document.body.dataset.steering=String(steering);
 const label={still:'靜止',ride:'正踩',coast:'滑行：曲柄與鏈條不轉'};
 $('motion-label').textContent=mode==='still'?'傳動比 3.2:1':label[mode]+' · 後軸 '+turn.toFixed(2)+' 圈';
 for(const s of ['ride','coast','stop'])$(s).setAttribute('aria-pressed',String(s===(mode==='still'?'stop':mode)));
 draw();
}
function tick(t){if(mode==='still'){anim=0;return;}const dt=Math.min(.035,(t-prev)*.001);prev=t;if(mode==='ride')travel+=dt*5;turn+=dt*.5;update();anim=requestAnimationFrame(tick);}
function stop(reset=false){mode='still';if(anim)cancelAnimationFrame(anim);anim=0;if(reset){turn=travel=0;}}
function show(s,reframe=true){
 step=T.MathUtils.clamp(s,1,363);bag=d.bagStart.findLastIndex(x=>x<=step);
 visible=parts.filter(p=>p.step<=step&&(!only||p.step>=d.bagStart[bag]));
 $('step').value=step;$('count').textContent=visible.length+' / '+d.count+' 件';const additions=parts.filter(p=>p.step===step).length;
 $('step-detail').textContent='第 '+(bag+1)+' 袋 · 步驟 '+step+(additions?' · 新增 '+additions+' 件':' · 無新增零件');
 for(const b of $('bags').children)b.setAttribute('aria-pressed',String(+b.dataset.bag===bag));
 $('ride').disabled=$('coast').disabled=step<318||only;
 if(step<318||only)stop(true);
 if(steer?.limit>0){$('steer').disabled=$('steer-reset').disabled=step<235;if(step<235){steering=0;$('steer').value=0;$('steer-angle').textContent='0°';}}
 update();if(reframe&&visible.length)angle('angle',boxFor(visible));
}
for(let b=0;b<d.bagStart.length;b++){
 const el=document.createElement('button');el.textContent='第 '+(b+1)+' 袋';el.dataset.bag=b;el.onclick=()=>show((d.bagStart[b+1]??364)-1);$('bags').append(el);
}
$('step').oninput=e=>show(+e.target.value);$('prev').onclick=()=>show(step-1);$('next').onclick=()=>show(step+1);$('all').onclick=()=>{only=false;$('isolate').checked=false;show(363);};
$('isolate').oninput=e=>{only=e.target.checked;show(step);};$('stop').onclick=()=>{stop(true);update();};
for(const m of ['ride','coast'])$(m).onclick=()=>{mode=m;if(!anim){prev=performance.now();anim=requestAnimationFrame(tick)}update();};
for(const e of document.querySelectorAll('[data-view]'))e.onclick=()=>angle(e.dataset.view,boxFor(visible));
if(steer&&steer.limit>0){
 $('steering').hidden=false;const slider=$('steer');slider.min=-steer.limit;slider.max=steer.limit;slider.value=0;slider.step=.25;
 const ctrl=()=>{steering=+slider.value;$('steer-angle').textContent=steering+'°';update();};slider.oninput=ctrl;$('steer-reset').onclick=()=>{slider.value=0;ctrl();};$('steer-angle').textContent='0°';
}
const zoomBy=q=>{zoom=T.MathUtils.clamp(zoom*q,.45,5);draw();};
$('plus').onclick=()=>zoomBy(1.25);$('minus').onclick=()=>zoomBy(.8);
holder.addEventListener('wheel',e=>{e.preventDefault();zoomBy(Math.exp(e.deltaY*-.0015));},{passive:false});
const touches=new Map();holder.onpointerdown=e=>{holder.setPointerCapture(e.pointerId);touches.set(e.pointerId,[e.clientX,e.clientY]);};
holder.onpointerup=holder.onpointercancel=holder.onlostpointercapture=e=>touches.delete(e.pointerId);
holder.onpointermove=e=>{
 const p=touches.get(e.pointerId);if(!p)return;const q=[e.clientX,e.clientY],other=[...touches.entries()].find(([id])=>id!==e.pointerId)?.[1];touches.set(e.pointerId,q);
 if(touches.size===2&&other){zoomBy(Math.hypot(q[0]-other[0],q[1]-other[1])/Math.max(1,Math.hypot(p[0]-other[0],p[1]-other[1])));return;}
 az+=(q[0]-p[0])*.008;el=T.MathUtils.clamp(el+(q[1]-p[1])*.008,-1.45,1.45);draw();
};
holder.ondblclick=()=>angle('angle',boxFor(visible));new ResizeObserver(draw).observe(holder);
window.roadSetStep=(s)=>{stop(true);only=false;$('isolate').checked=false;show(s);};
window.roadExportModel=()=>({parts,d,buf,C});
show(window.roadInitialStep??363);$('loading').remove();document.body.dataset.ready='1';document.body.dataset.meshes=String(Object.keys(geometries).length);document.body.dataset.wheelMotion=String(!!rear);
window.kinematicSnapshot=(query={})=>{
 const vis=new Set(visible), mats={};
 for(const [id,k] of Object.entries(query)){
  const p=visible.find(r=>r.id===id);if(!p)continue;
  const [key,col]=k?p.shapes.find(a=>a[0]===k):p.shapes[0];
  const g=groups.get(key+':'+col),j=g.refs.filter(r=>vis.has(r)).indexOf(p);
  const m=new T.Matrix4();g.mesh.getMatrixAt(j,m);mats[id]=m.toArray();
 }
 return {matrices:mats,crank:travel/32,rear:turn,mode};
};
window.viewerMetrics=()=>({transport,rearCount:rear?.rows.size??0,visible:visible.length,drawcalls:gl.info.render.calls,faces:gl.info.render.triangles,zoom,az,steering,hasSteering:!!steer,hasRear:!!rear,sha:d.sourceSHA256});
}catch(err){document.body.dataset.error='webgl';$('loading').textContent='目前只顯示靜態預覽；互動 3D 需要支援 WebGL2 及所用的模型格式。';console.warn('11380 viewer fallback:',err);}

