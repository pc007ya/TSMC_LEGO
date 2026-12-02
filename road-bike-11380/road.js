import * as T from 'three';
import {OrbitControls} from '../assets/vendor/OrbitControls.js';
import {build} from './model.js';
const $=s=>document.querySelector(s);
const guide='https://www.lego.com/cdn/product-assets/product.bi.core.pdf/6650287.pdf';
const bags=[
 [10,'訓練台','先組支架底座與兩組斜撐，保留後花鼓夾座。'],
 [36,'後輪上架','組合深框輪圈、輪胎、輻條與後花鼓，裝到訓練台。'],
 [61,'後三角','加入兩側後下叉與後上叉，連接後輪軸與車架。'],
 [75,'座管與坐墊','完成座管、座桿和跑車坐墊。'],
 [104,'主車架','組上管、下管與頭管，完成紅色前三角。'],
 [138,'前叉與操控','組前叉、彎把、煞變把及曲柄踏板。'],
 [168,'前輪與鏈傳動','加入前輪，完成齒盤、鏈條與後變速器區。'],
 [201,'水壺與尾燈','加上可拆卸水壺與紅色尾燈，完成整車。']
];
const stage=$('#viewport');let model,controls,camera,draw,frame=0,bag=0,mode='show',drive='stop';
const state={stand:true,bottle:true,lamp:true};
const params=new URLSearchParams(location.search);
if (/^[1-8]$/.test(params.get('bag')||'')){mode='build';bag=Number(params.get('bag'))-1;}
const buttons=bags.map(([,name],i)=>'<button type="button" data-bag="'+i+'" aria-pressed="false"><strong>'+String(i+1).padStart(2,'0')+'</strong><small>'+name+'</small></button>').join('');
$('#bags').innerHTML=buttons;
function update(){
 const show=mode==='show';
 for(const b of document.querySelectorAll('button[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
 for(const b of document.querySelectorAll('button[data-bag]'))b.setAttribute('aria-pressed',String(!show&&Number(b.dataset.bag)===bag));
 $('#show').hidden=!show;$('#build').hidden=show;
 $('#stage-tag').textContent=show?'完成模型':'第 '+(bag+1)+' 袋 · '+bags[bag][1];
 $('#bag-num').textContent='第 '+(bag+1)+' 袋 ／ '+bags.length;
 $('#bag-title').textContent=bags[bag][1];$('#bag-desc').textContent=bags[bag][2];
 $('#prev').disabled=bag===0;$('#next').disabled=bag===bags.length-1;
 $('#bag-manual').href=guide+'#page='+bags[bag][0];
 $('#ride').setAttribute('aria-pressed',String(drive==='ride'));
 $('#coast').setAttribute('aria-pressed',String(drive==='coast'));
 stage.dataset.mode=mode;stage.dataset.bag=show?'all':String(bag+1);stage.dataset.drive=drive;
 const cell=show?0:bag+1,staticArt=$('#fallback');
 staticArt.style.backgroundPosition=(cell%3*50)+'% '+(Math.floor(cell/3)*50)+'%';
 staticArt.setAttribute('aria-label',show?'完成公路車預覽':'第 '+(bag+1)+' 袋 '+bags[bag][1]+' 預覽');
 if(!model)return;
 for(let i=0;i<8;i++)model.phases[i].visible=show||i<=bag;
 model.stand.visible=show?state.stand:true;
 model.bottle.visible=show?state.bottle:true;
 model.lamp.visible=show?state.lamp:true;
 const shift=show&&!state.stand?-.045:0;
 model.stand.parent.position.y=shift;
 draw?.();
}
function selectBag(i,write=true){
 bag=T.MathUtils.clamp(i,0,7);mode='build';
 setDrive('stop',false);
 if(write){const u=new URL(location.href);u.searchParams.set('bag',String(bag+1));history.replaceState(null,'',u);}
 update();setView('home');
}
function setDrive(value,refresh=true){
 drive=value;
 if(model&&value==='stop'){model.rear.rotation.z=model.crank.rotation.z=model.rearGear.rotation.z=0;model.pedals.forEach(p=>p.rotation.z=0);model.chain.place(0);}
 if(refresh)update();
}
$('#bags').addEventListener('click',e=>{const b=e.target.closest('[data-bag]');if(b){selectBag(Number(b.dataset.bag));if(matchMedia('(max-width:620px)').matches)$('.stage').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}});
for(const b of document.querySelectorAll('button[data-mode]'))b.onclick=()=>{if(b.dataset.mode==='build')selectBag(bag);else{mode='show';const u=new URL(location.href);u.searchParams.delete('bag');history.replaceState(null,'',u);update();setView('home');}};
$('#prev').onclick=()=>selectBag(bag-1);$('#next').onclick=()=>selectBag(bag+1);
$('#ride').onclick=()=>setDrive(drive==='ride'?'stop':'ride');$('#coast').onclick=()=>setDrive(drive==='coast'?'stop':'coast');
for(const el of document.querySelectorAll('[data-part]'))el.onchange=()=>{state[el.dataset.part]=el.checked;update();};
function setView(name){
 if(!camera)return;
 const partial=mode==='build'&&bag<3;
 controls.target.set(partial?-1.5:0,partial?(bag===0?.75:1.22):1.77,0);
 const d=baseDist;
 const v=name==='side'?new T.Vector3(0,.015,1):new T.Vector3(partial?-.36:.50,.28,1);
 camera.position.copy(controls.target).addScaledVector(v.normalize(),d*(partial?.78:1));
 controls.update();draw();
}
$('#side').onclick=()=>setView('side');$('#home').onclick=()=>setView('home');
stage.addEventListener('keydown',e=>{if(e.key==='Home'){e.preventDefault();setView('home');}if(camera&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();const dir=camera.position.clone().sub(controls.target);dir.applyAxisAngle(new T.Vector3(0,1,0),e.key==='ArrowLeft'?.3:-.3);camera.position.copy(controls.target).add(dir);controls.update();}});
let baseDist=11;
try{
 const scene=new T.Scene(), root=new T.Group();scene.add(root);
 camera=new T.PerspectiveCamera(34,1,.03,80);
 const render=new T.WebGLRenderer({alpha:true,antialias:true});render.setPixelRatio(Math.min(devicePixelRatio,1.65));
 render.outputColorSpace=T.SRGBColorSpace;render.toneMapping=T.ACESFilmicToneMapping;render.toneMappingExposure=1.14;
 stage.append(render.domElement);
 scene.add(new T.HemisphereLight(0xf8faff,0xa2a2a8,2.05));
 for(const [x,y,z,c,p] of [[3,6,5,0xffffff,3.0],[-5,4,-4,0xe4f0ff,3.05],[-5,4,6,0xffede0,1.24]]){
  const l=new T.DirectionalLight(c,p);l.position.set(x,y,z);scene.add(l);
 }
 const c=document.createElement('canvas');c.width=c.height=128;const cx=c.getContext('2d');const g=cx.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#0b1013a6');g.addColorStop(.5,'#0b101360');g.addColorStop(1,'#0b101300');cx.fillStyle=g;cx.fillRect(0,0,128,128);
 const ground=new T.Mesh(new T.PlaneGeometry(7.3,3.6),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}));ground.position.y=-.014;ground.rotation.x=-Math.PI/2;scene.add(ground);
 model=build(root);
 draw=()=>render.render(scene,camera);
 controls=new OrbitControls(camera,render.domElement);controls.enablePan=false;controls.maxPolarAngle=Math.PI*.55;controls.minPolarAngle=.28;controls.zoomSpeed=.8;
 controls.addEventListener('change',draw);
 function size(){
  const old=baseDist, w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);
  render.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  baseDist=Math.max(4.12,6.22/camera.aspect)/(2*Math.tan(T.MathUtils.degToRad(17)))*1.03;
  controls.minDistance=baseDist*.47;controls.maxDistance=baseDist*2.4;
  if(camera.position.distanceTo(controls.target)>.1){const p=camera.position.clone().sub(controls.target).multiplyScalar(baseDist/old);camera.position.copy(controls.target).add(p);controls.update();}
  draw();
 }
 new ResizeObserver(size).observe(stage);size();setView('home');
 let last=0,source=0,wheel=0,ch=0;
 function animate(t){
  const dt=Math.min(.05,(t-(last||t))/1000);last=t;
  if(drive!=='stop'){
   if(drive==='ride'){source-=dt*1.80;ch+=dt*1.80*.337;model.chain.place(ch);model.crank.rotation.z=source;model.pedals.forEach(p=>p.rotation.z=-source);model.rearGear.rotation.z-=dt*1.8*.337/.19;}
   wheel-=dt*1.80*.337/.19;model.rear.rotation.z=wheel;draw();
  }else if(source||wheel||ch){source=wheel=ch=0;}
  requestAnimationFrame(animate);
 }
 requestAnimationFrame(animate);stage.dataset.renderer='3d';
}catch(e){console.error(e);$('#render-error').hidden=false;$('#fallback').hidden=false;stage.dataset.renderer='fallback';for(const id of ['side','home','ride','coast'])$('#'+id).disabled=true;for(const el of document.querySelectorAll('[data-part]'))el.disabled=true;}
update();
