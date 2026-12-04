import * as THREE from 'three';
import {GLTFLoader} from './vendor/examples/jsm/loaders/GLTFLoader.js';
import {OrbitControls} from './vendor/examples/jsm/controls/OrbitControls.js';

const BACKGROUND = 0xf3f4f2;
const basis = new THREE.Matrix4().makeScale(1, -1, -1);
const directions = [[-1,.37,.36], [-1,.025,0], [1,.32,-.36]].map(v => new THREE.Vector3(...v).normalize());

function newRenderer() {
  const renderer = new THREE.WebGLRenderer({antialias:true, alpha:false});
  renderer.setClearColor(BACKGROUND);
  return renderer;
}

// The same scene construction and step placement are used for the page and the bag export.
function assembly(templates, data) {
  const scene = new THREE.Scene(), group = new THREE.Group();
  group.rotation.z = Math.PI / 2;
  scene.add(group, new THREE.HemisphereLight(0xffffff, 0xa6aaa8, 2.65));
  const sun = new THREE.DirectionalLight(0xfff4df, 2);
  sun.position.set(-2, 3, 1);
  scene.add(sun);
  const instances = new Map();

  function place(n) {
    for (const part of instances.values()) part.visible = false;
    const visible = [];
    for (const index of data.steps[n-1].visible) {
      const [id,key,x,y,z,...a] = data.poses[index];
      const cacheKey = id+'_'+key;
      let part = instances.get(cacheKey);
      if (!part) {
        part = templates.get(key).clone(true);
        part.name = id;
        part.matrixAutoUpdate = false;
        instances.set(cacheKey,part);
        group.add(part);
      }
      part.visible = true;
      part.matrix.set(a[0],a[1],a[2],0,a[3],a[4],a[5],0,a[6],a[7],a[8],0,0,0,0,1)
        .premultiply(basis).multiply(basis).setPosition(x*.0004,-y*.0004,-z*.0004);
      part.matrixWorldNeedsUpdate = true;
      visible.push(part);
    }
    group.updateMatrixWorld(true);
    return visible;
  }
  return {scene, place};
}

function frame(camera, target, parts, direction, context) {
  if (!parts.length) return;
  const bounds = new THREE.Box3();
  for (const part of parts) bounds.expandByObject(part);
  bounds.getCenter(target);
  const half = bounds.getSize(new THREE.Vector3()).multiplyScalar(.5);
  const right = new THREE.Vector3().crossVectors(camera.up,direction).normalize();
  const up = new THREE.Vector3().crossVectors(direction,right).normalize();
  const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
  // Leave assembly context around a small pin. Dimensions are in metres.
  const margin = context ? .008 : 0;
  const minimum = context ? .022 : .004;
  let distance = minimum / (tangent * Math.min(1,camera.aspect));
  const point = new THREE.Vector3();
  for (const x of [-half.x,half.x]) for (const y of [-half.y,half.y]) for (const z of [-half.z,half.z]) {
    point.set(x,y,z);
    const horizontal = (Math.abs(point.dot(right))+margin)/(tangent*camera.aspect);
    const vertical = (Math.abs(point.dot(up))+margin)/tangent;
    distance = Math.max(distance, point.dot(direction)+Math.max(horizontal,vertical));
  }
  camera.position.copy(target).addScaledVector(direction, distance*1.08);
  camera.lookAt(target);
  camera.updateMatrixWorld();
}

export async function init(data) {
  const host = document.getElementById('stage'), message = document.getElementById('loading');
  message.textContent = '讀取零件幾何…';
  const gltf = await new GLTFLoader().loadAsync('display-parts.glb');
  const templates = new Map(gltf.scene.children.map(o => [o.name,o]));
  const model = assembly(templates,data);
  const seen = new Set();
  const newIDs = data.steps.map(step => {
    const fresh = new Set();
    for (const index of step.visible) {
      const id = data.poses[index][0];
      if (!seen.has(id)) fresh.add(id);
      seen.add(id);
    }
    return fresh;
  });
  const renderer = newRenderer();
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  host.append(renderer.domElement);
  renderer.domElement.setAttribute('aria-label','可旋轉縮放的三維組裝模型');
  const camera = new THREE.PerspectiveCamera(36,1,.00015,4);
  const controls = new OrbitControls(camera,renderer.domElement);
  controls.minDistance = .008;
  controls.maxDistance = 1.8;
  const draw = () => renderer.render(model.scene,camera);
  controls.addEventListener('change',draw);
  function resize() {
    if (!host.clientWidth || !host.clientHeight) return;
    renderer.setSize(host.clientWidth,host.clientHeight,false);
    camera.aspect = host.clientWidth/host.clientHeight;
    camera.updateProjectionMatrix();
    draw();
  }
  new ResizeObserver(resize).observe(host);
  resize();

  function follow(n, cam, target, visible) {
    const ids = newIDs[n-1];
    if (!ids.size) return;
    frame(cam,target,visible.filter(p => ids.has(p.name)),directions[data.steps[n-1].view ? 2 : 0],true);
  }
  function show(n, mode) {
    const visible = model.place(n);
    if (mode==='overview') frame(camera,controls.target,visible,directions[0],false);
    if (mode==='auto') follow(n,camera,controls.target,visible);
    controls.update();
    host.dataset.step = String(n);
    host.dataset.three = THREE.REVISION;
    host.dataset.nodes = String(visible.length);
    document.body.dataset.ready = '';
    message.textContent = '';
    draw();
  }
  for (const [i,id] of ['angle','side','other'].entries()) {
    document.getElementById(id).onclick = () => {
      const distance = camera.position.distanceTo(controls.target);
      camera.position.copy(controls.target).addScaledVector(directions[i],distance);
      controls.update();
    };
  }
  for (const [id,factor] of [['minus',1.23],['plus',1/1.23]]) {
    document.getElementById(id).onclick = () => {
      camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target);
      controls.update();
    };
  }

  // Capture in a separate scene and WebGL context so export cannot disturb the on-screen pose.
  function beginCapture(maxWidth,maxHeight) {
    const cam = camera.clone(), target = controls.target.clone();
    const width = Math.max(1,Math.min(maxWidth,Math.round(maxHeight*cam.aspect)));
    const height = Math.max(1,Math.min(maxHeight,Math.round(maxWidth/cam.aspect)));
    const exportModel = assembly(templates,data), output = newRenderer();
    output.setSize(width,height,false);
    controls.enabled = false;
    return {
      render(n,mode) {
        const visible = exportModel.place(n);
        if (mode==='auto') follow(n,cam,target,visible);
        output.render(exportModel.scene,cam);
        return output.domElement;
      },
      close() {
        controls.enabled = true;
        output.dispose();
        output.forceContextLoss();
        exportModel.scene.clear();
      }
    };
  }
  return {show, beginCapture};
}

