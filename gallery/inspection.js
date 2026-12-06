import * as T from 'three';
import {GLTFLoader} from '../propel-99211/vendor/loaders/GLTFLoader.js';

export async function mount(stage, catalog) {
  const model = await new GLTFLoader().loadAsync('../propel-99211/media/GIANT-Propel-99211.glb?v='+catalog.revision);
  const roots = model.scene.children;
  if (roots.length !== catalog.quantity) throw Error('模型件數與料表不符');
  model.scene.updateMatrixWorld(true);
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  const context = canvas.getContext('webgl2',{antialias:true,powerPreference:'low-power'});
  const renderer = context ? new T.WebGLRenderer({canvas, context}) :
    (await import('../propel-99211/canvas-renderer.js')).canvasRenderer(canvas);
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  const scene = new T.Scene(), batches = new Map(), regions = new Map();
  for (const root of roots) {
    const box = new T.Box3().setFromObject(root);
    for (const group of ['all',root.userData.module]) {
      if (!regions.has(group)) regions.set(group,new T.Box3());
      regions.get(group).union(box);
    }
    root.traverse(mesh=>{
      if (!mesh.isMesh) return;
      const key = mesh.geometry.uuid + mesh.material.uuid;
      if (!batches.has(key)) batches.set(key,{geometry:mesh.geometry,material:mesh.material,poses:[]});
      batches.get(key).poses.push(mesh.matrixWorld);
    });
  }
  for (const {geometry,material,poses} of batches.values()) {
    const batch = new T.InstancedMesh(geometry,material,poses.length);
    poses.forEach((pose,i)=>batch.setMatrixAt(i,pose));
    batch.frustumCulled=false;
    scene.add(batch);
  }
  const sky = new T.HemisphereLight(0xffffff,0xb5c1bd,1.6);
  const key = new T.DirectionalLight(), rim = new T.DirectionalLight(0xfff2df,1.2);
  rim.position.set(1,1,-2); scene.add(sky,key,rim);
  const camera = new T.OrthographicCamera(-1,1,1,-1,.0001,8);
  const center = new T.Vector3(), reduced=matchMedia('(prefers-reduced-motion:reduce)');
  let angle=.24,elevation=.16,span=.5,spanX=.5,zoom=1,animation=0,width=0,height=0;
  function render() {
    const w=stage.clientWidth,h=stage.clientHeight;
    if (!w||!h) return;
    if(w!==width||h!==height){width=w;height=h;renderer.setSize(w,h,false);}
    const half=Math.max(span,spanX*h/w)/zoom/2;
    Object.assign(camera,{left:-half*w/h,right:half*w/h,top:half,bottom:-half});
    camera.updateProjectionMatrix();
    camera.position.set(Math.sin(angle)*Math.cos(elevation),Math.sin(elevation),Math.cos(angle)*Math.cos(elevation)).add(center);
    camera.lookAt(center);camera.updateMatrixWorld();renderer.render(scene,camera);
  }
  function light(mode) {
    const preset={
      day:[0xe1e9e3,0xffffff,1.95,1.65,[-2,3,3],'none'],
      warm:[0xe2cfb5,0xffc788,2.7,1.15,[3,1.3,1],'sepia(.38) saturate(1.25)'],
      night:[0x33464f,0xc5e6ff,3.1,.85,[-1,2,-1],'brightness(.74) contrast(1.18)']
    }[mode];
    scene.background=new T.Color(preset[0]);key.color.setHex(preset[1]);key.intensity=preset[2];
    sky.intensity=preset[3];key.position.fromArray(preset[4]);canvas.style.filter=context?'none':preset[5];render();
  }
  function cancel(){cancelAnimationFrame(animation);animation=0;}
  function focus(id,instant=false) {
    const box=regions.get(id);if(!box)return;
    cancel();
    const end=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3()),from=center.clone();
    const goal=id==='all'?.24:id==='cockpit'?.48:-.18,tilt=id==='all'?.16:.20;
    const delta=Math.atan2(Math.sin(goal-angle),Math.cos(goal-angle));
    const x=Math.abs(Math.cos(goal))*size.x+Math.abs(Math.sin(goal))*size.z;
    const depth=Math.abs(Math.sin(goal))*size.x+Math.abs(Math.cos(goal))*size.z;
    const margin=id==='all'?1.16:1.45;
    const x1=Math.max(.05,x*margin),y1=Math.max(.05,(size.y*Math.cos(tilt)+depth*Math.sin(tilt))*margin);
    const a0=angle,e0=elevation,x0=spanX/zoom,y0=span/zoom,start=performance.now();
    zoom=1;
    function tick(now) {
      const t=instant||reduced.matches?1:Math.min(1,(now-start)/620),k=t*t*(3-2*t);
      angle=a0+delta*k;elevation=T.MathUtils.lerp(e0,tilt,k);center.lerpVectors(from,end,k);
      spanX=T.MathUtils.lerp(x0,x1,k);span=T.MathUtils.lerp(y0,y1,k);render();
      if(t<1)animation=requestAnimationFrame(tick);
    }
    tick(start);
  }
  const points=new Map();
  function zoomBy(scale){zoom=T.MathUtils.clamp(zoom*scale,.4,7);}
  stage.onpointerdown=e=>{cancel();stage.setPointerCapture(e.pointerId);points.set(e.pointerId,[e.clientX,e.clientY]);};
  stage.onpointerup=stage.onlostpointercapture=stage.onpointercancel=e=>points.delete(e.pointerId);
  stage.onpointermove=e=>{
    const old=points.get(e.pointerId);if(!old)return;
    const other=[...points].find(([id])=>id!==e.pointerId)?.[1];
    if(other)zoomBy(Math.hypot(e.clientX-other[0],e.clientY-other[1])/Math.max(1,Math.hypot(old[0]-other[0],old[1]-other[1])));
    else {angle-=(e.clientX-old[0])*.008;elevation=T.MathUtils.clamp(elevation+(e.clientY-old[1])*.008,-1.45,1.45);}
    points.set(e.pointerId,[e.clientX,e.clientY]);render();
  };
  stage.addEventListener('wheel',e=>{e.preventDefault();cancel();zoomBy(Math.exp(-e.deltaY*.0015));render();},{passive:false});
  stage.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-'].includes(e.key))return;
    e.preventDefault();cancel();
    if(e.key.startsWith('Arrow')){angle+=({'ArrowLeft':-.12,'ArrowRight':.12}[e.key]||0);elevation=T.MathUtils.clamp(elevation+({'ArrowUp':.12,'ArrowDown':-.12}[e.key]||0),-1.45,1.45);}
    else zoomBy(e.key==='-'?.82:1.22);
    render();
  };
  stage.replaceChildren(canvas);
  stage.dataset.renderer=context?'WebGL2':'Canvas2D';
  light(document.querySelector('#light').value);focus(document.querySelector('[data-view][aria-pressed="true"]').dataset.view,true);
  new ResizeObserver(render).observe(stage);
  return {focus,light};
}
