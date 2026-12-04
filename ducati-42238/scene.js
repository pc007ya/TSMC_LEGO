import * as THREE from 'three';
import {GLTFLoader} from './vendor/examples/jsm/loaders/GLTFLoader.js';
import {OrbitControls} from './vendor/examples/jsm/controls/OrbitControls.js';
import {data} from './app.js';
export async function init(){
  const host=document.getElementById('stage'),message=document.getElementById('loading');message.textContent='讀取零件幾何…';
  const [g,d]=await Promise.all([new GLTFLoader().loadAsync('display-parts.glb'),data]);
  const r=new THREE.WebGLRenderer({antialias:true,alpha:false});r.setPixelRatio(Math.min(devicePixelRatio,1.6));r.setClearColor(0xf3f4f2);host.append(r.domElement);r.domElement.setAttribute('aria-label','可旋轉縮放的三維組裝模型');
  const scene=new THREE.Scene(),group=new THREE.Group();scene.add(group);group.rotation.z=Math.PI/2;const camera=new THREE.PerspectiveCamera(36,1,.00015,4),controls=new OrbitControls(camera,r.domElement);
  controls.enableDamping=false;controls.minDistance=.008;controls.maxDistance=1.8;controls.addEventListener('change',draw);scene.add(new THREE.HemisphereLight(0xffffff,0xa6aaa8,2.65));const sun=new THREE.DirectionalLight(0xfff4df,2);sun.position.set(-2,3,1);scene.add(sun);
  const templates=new Map(g.scene.children.map(o=>[o.name,o]));const live=new Map();const box=new THREE.Box3(),center=new THREE.Vector3(),size=new THREE.Vector3();const point=new THREE.Vector3(),basis=new THREE.Matrix4().makeScale(1,-1,-1);let dist=.4,view=0;
  function draw(){r.render(scene,camera);}
  function place(which){
    const direction=new THREE.Vector3(...[[-1,.37,.36],[-1,.025,0],[1,.32,-.36]][which]).normalize();
    const right=new THREE.Vector3().crossVectors(camera.up,direction).normalize();
    const up=new THREE.Vector3().crossVectors(direction,right).normalize(),t=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));let fit=.01;
    for(const obj of live.values())if(obj.visible)obj.traverse(child=>{
      if(!child.geometry)return;if(!child.geometry.boundingBox)child.geometry.computeBoundingBox();
      const b=child.geometry.boundingBox;
      for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
        point.set(x,y,z).applyMatrix4(child.matrixWorld).sub(center);
        fit=Math.max(fit,point.dot(direction)+Math.max(Math.abs(point.dot(right))/(t*camera.aspect),Math.abs(point.dot(up))/t));
      }
    });
    dist=fit*1.08;camera.position.copy(center).addScaledVector(direction,dist);controls.target.copy(center);controls.update();
  }
  function resize(){const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);r.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();draw();}
  new ResizeObserver(resize).observe(host);resize();
  document.getElementById('angle').onclick=()=>place(0);document.getElementById('side').onclick=()=>place(1);document.getElementById('other').onclick=()=>place(2);
  for(const [id,f] of [['minus',1.23],['plus',1/1.23]])document.getElementById(id).onclick=()=>{camera.position.sub(controls.target).multiplyScalar(f).add(controls.target);controls.update();draw();};
  function set(n,fit){
    for(const obj of live.values())obj.visible=false;
    const s=d.steps[n-1];
    for(const i of s.visible){
      const [id,key,x,y,z,...a]=d.poses[i],cacheKey=id+'_'+key;let obj=live.get(cacheKey);
      if(!obj){obj=templates.get(key).clone(true);obj.name=id;live.set(cacheKey,obj);group.add(obj);}
      obj.visible=true;obj.matrixAutoUpdate=false;
      obj.matrix.set(a[0],a[1],a[2],0,a[3],a[4],a[5],0,a[6],a[7],a[8],0,0,0,0,1).premultiply(basis).multiply(basis).setPosition(x*.0004,-y*.0004,-z*.0004);
      obj.matrixWorldNeedsUpdate=true;
    }
    group.updateMatrixWorld(true);
    if(fit){box.makeEmpty();for(const obj of live.values())if(obj.visible)box.expandByObject(obj);box.getCenter(center);box.getSize(size);
      view=s.view?2:0;place(view);}
    document.body.dataset.ready='';host.dataset.step=String(n);host.dataset.three=THREE.REVISION;host.dataset.nodes=String(s.visible.length);message.textContent='';draw();
  }
  return set;
}
