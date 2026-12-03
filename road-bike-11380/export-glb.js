// Static faceted export with one identifiable node per assembled part.
import {Color} from './vendor/three.module.min.js';
const load=async (path,format)=>{const r=await fetch(path);if(!r.ok)throw Error(r.status+' '+path);return r[format]()};
const align=n=>(n+3)&~3;
export async function exportGlb(){
 const d=await load('assembly.json','json');
 const expected=Math.max(...Object.values(d.meshes).map(([off,n])=>(off+n)*4));
 let buffer;
 if(typeof DecompressionStream==='function')try{
  const blob=await load('geometry.bin.gz','blob');
  buffer=blob.size===expected?await blob.arrayBuffer():await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 }catch{}
 if(buffer?.byteLength!==expected)buffer=await load('geometry.bin','arrayBuffer');
 if(buffer.byteLength!==expected)throw Error('Invalid positions buffer');
 const g={
  asset:{version:'2.0',generator:'Fabform 11380',copyright:'LDraw geometry CC BY 4.0 (https://library.ldraw.org/); per-part sources in ldraw-attribution.json'},
  extras:{sourceSHA256:d.sourceSHA256,attribution:'https://pc007ya.github.io/TSMC_LEGO/road-bike-11380/ATTRIBUTION.md',use:'Display mesh; not a CAD solid.'},
  scene:0,scenes:[{nodes:[0]}],nodes:[],meshes:[],materials:[],buffers:[{byteLength:buffer.byteLength}],bufferViews:[],accessors:[]
 };
 const access={};
 for(const [key,[off,n]] of Object.entries(d.meshes)){
  const vals=new Float32Array(buffer,off*4,n);
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let k=0;k<n;k++){const i=k%3;min[i]=Math.min(min[i],vals[k]);max[i]=Math.max(max[i],vals[k]);}
  access[key]=g.accessors.length;
  g.accessors.push({bufferView:g.bufferViews.length,componentType:5126,count:n/3,type:'VEC3',min,max});
  g.bufferViews.push({buffer:0,byteOffset:off*4,byteLength:n*4,target:34962});
 }
 const mats=new Map(),meshes=new Map();
 function mat(code){
  if(!mats.has(code)){
   const [hex,rubber,alpha]=d.palette[code]??[0x797c7d,false,1],c=new Color(hex);
   mats.set(code,g.materials.length);
   g.materials.push({name:'LDraw '+code,doubleSided:true,...(alpha<1?{alphaMode:'BLEND'}:{}),pbrMetallicRoughness:{baseColorFactor:[c.r,c.g,c.b,alpha],roughnessFactor:rubber?.92:.63,metallicFactor:code===179?.28:.02}});
  }
  return mats.get(code);
 }
 const [gx,gy,gz]=d.stand.downInBikeFrame;
 const k=.0004;
 const root={name:'11380 Road Bike (metres)',children:[],matrix:[k*gy,-k*gx,0,0,-k*gx,-k*gy,0,0,0,-k*gz,-k,0,0,0,0,1]};
 g.nodes.push(root);
 for(const [id,step,element,p,r,shapes] of d.parts){
  const key=JSON.stringify(shapes);
  if(!meshes.has(key)){
   meshes.set(key,g.meshes.length);
   g.meshes.push({primitives:shapes.map(([shape,color])=>({attributes:{POSITION:access[shape]},material:mat(color)}))});
  }
  root.children.push(g.nodes.length);
  g.nodes.push({name:id+' · '+element,extras:{step,element},mesh:meshes.get(key),matrix:[r[0],r[3],r[6],0,r[1],r[4],r[7],0,r[2],r[5],r[8],0,...p,1]});
 }
 // Double-sided geometry with mirrored instance transforms remains legal in glTF.
 const json=new TextEncoder().encode(JSON.stringify(g)),jn=align(json.length),bn=align(buffer.byteLength);
 const h=new ArrayBuffer(20),v=new DataView(h);
 [0x46546c67,2,20+jn+8+bn,jn,0x4e4f534a].forEach((x,i)=>v.setUint32(i*4,x,true));
 const bh=new ArrayBuffer(8),b=new DataView(bh);b.setUint32(0,bn,true);b.setUint32(4,0x004e4942,true);
 return new Blob([h,json,new Uint8Array(jn-json.length).fill(32),bh,buffer,new Uint8Array(bn-buffer.byteLength)],{type:'model/gltf-binary'});
}
