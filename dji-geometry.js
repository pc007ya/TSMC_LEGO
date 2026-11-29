// DJI release geometry uses LDraw parts credited in downloads/dji-sky-city/LDraw-attribution/.
export async function loadDjiGeometries(THREE, model) {
  const res=await fetch(new URL('./downloads/'+model.id+'/'+model.geometry,import.meta.url));
  if(!res.ok)throw Error('DJI geometry HTTP '+res.status);
  const buffer=await res.arrayBuffer(), view=new DataView(buffer), u32=i=>view.getUint32(i,true);
  if(u32(0)!==0x46546c67||u32(4)!==2||u32(8)!==buffer.byteLength||u32(16)!==0x4e4f534a)throw Error('Invalid DJI GLB');
  const size=u32(12), start=28+size;
  if(u32(24+size)!==0x004e4942)throw Error('Missing DJI GLB binary chunk');
  const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,size)));
  const component={5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
  const read=(i,n)=>{
    const a=doc.accessors[i], b=doc.bufferViews[a.bufferView], Type=component[a.componentType];
    if(!Type||a.type!==(n===1?'SCALAR':'VEC3')||b.buffer!==0||b.byteStride||a.sparse)throw Error('Unsupported DJI accessor');
    return new THREE.BufferAttribute(new Type(buffer,start+(b.byteOffset||0)+(a.byteOffset||0),a.count*n),n);
  };
  const geometries=new Map();
  for(const mesh of doc.meshes){
    const key=(model.geoPrefix||'DJI-')+mesh.name.split('-')[0];
    if(geometries.has(key))continue;
    const p=mesh.primitives[0], g=new THREE.BufferGeometry();
    g.setAttribute('position',read(p.attributes.POSITION,3));
    g.setAttribute('normal',read(p.attributes.NORMAL,3));
    g.setIndex(read(p.indices,1));g.computeBoundingBox();g.computeBoundingSphere();
    geometries.set(key,g);
  }
  if(geometries.size!==(model.geoPartCount||22))throw Error('Incomplete DJI part geometry');
  return geometries;
}
