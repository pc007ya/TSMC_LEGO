import * as T from 'three';
const V=(x,y,z=0)=>new T.Vector3(x,y,z), U=V(0,1);
const pvc=(c,r=.34,m=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const mat={
 red:pvc(0xc91323,.28),scarlet:pvc(0xe11928,.29), darkRed:pvc(0x800a14,.4),
 black:pvc(0x14161a,.4),charcoal:pvc(0x25272a,.36),tire:pvc(0x13151a,.82),
 groove:pvc(0x292b30,.77),rim:pvc(0x33383e,.36,.2),rimHi:pvc(0x42464b,.4,.22),
 gray:pvc(0x4c5056,.38,.32),axle:pvc(0x252a31,.44,.32),
 silver:pvc(0xb2b9bf,.31,.56),light:pvc(0xdf1724,.2),clear:pvc(0xb62a31,.24,.16),
 bottle:pvc(0x737b80,.31),line:pvc(0x1d2025,.6),white:pvc(0xd3d7d6,.36)
};
function mesh(parent,g,m,p=V(0,0)){const a=new T.Mesh(g,m); a.position.copy(p);parent.add(a);return a;}
function group(parent,p=V(0,0)){const a=new T.Group();a.position.copy(p);parent.add(a);return a;}
function b(parent,p,x,y,z,m){return mesh(parent,new T.BoxGeometry(x,y,z),m,p);}
function disc(parent,p,r,h,m,s=32){const o=mesh(parent,new T.CylinderGeometry(r,r,h,s),m,p);o.rotation.x=Math.PI/2;return o;}
function rod(parent,a,b,r,m,n=12,r2=r){const d=b.clone().sub(a);const o=mesh(parent,new T.CylinderGeometry(r2,r,d.length(),n),m,a.clone().lerp(b,.5));o.quaternion.setFromUnitVectors(U,d.normalize());return o;}
function tube(parent,points,r,m){return mesh(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points),28,r,8,false),m);}
function ring(parent,R,r,m,origin=V(0,0),n=96){return mesh(parent,new T.TorusGeometry(R,r,12,n),m,origin);}
// Parted cladding follows each tube axis, leaving real visual seams across the Technic panels.
function beam(parent,a,c,w,d,m,n=0,core=mat.darkRed){
 const dir=c.clone().sub(a), num=Math.max(1,n);
 const oriented=(A,B,W,D,M)=>{const diff=B.clone().sub(A);const o=b(parent,A.clone().lerp(B,.5),diff.length(),W,D,M);o.quaternion.setFromUnitVectors(V(1,0,0),diff.normalize()); return o;};
 oriented(a,c,w*.89,d*.92,core);
 for(let i=0;i<num;i++){
  const f=.005/dir.length(), A=a.clone().lerp(c,i/num+f),B=a.clone().lerp(c,(i+1)/num-f);
  oriented(A,B,w,d,m);
 }
}
function pinrow(parent,a,c,n,r,m,z){
 for(let i=0;i<n;i++){const p=a.clone().lerp(c,(i+1)/(n+1));p.z+=z;disc(parent,p,r,.019*Math.sign(z||1)**2,m,12);}
}
function annulus(parent,inner,outer,depth,material,start=0,end=Math.PI*2,count=48){
 const positions=[],indices=[];
 for(let i=0;i<=count;i++){
  const t=start+(end-start)*i/count, ca=Math.cos(t),sa=Math.sin(t);
  for(const z of [-depth/2,depth/2])for(const r of [inner,outer])positions.push(r*ca,r*sa,z);
 }
 for(let i=0;i<count;i++){
  const a=i*4,b=a+4;
  for(const [j,k] of [[0,1],[1,3],[3,2],[2,0]])indices.push(a+j,b+j,b+k,a+j,b+k,a+k);
 }
 indices.push(0,1,3,0,3,2);let j=count*4;indices.push(j,j+3,j+1,j,j+2,j+3);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();
 return mesh(parent,geo,material);
}
function spokesWheel(parent,A){
 const wheel=group(parent,A),inner=.89;
 ring(wheel,1.175,.064,mat.tire);
 for(const z of [-.049,.049])ring(wheel,1.163,.018,mat.groove,V(0,0,z));
 for(let j=0;j<12;j++)annulus(wheel,inner,1.153,.126,j%3===1?mat.rimHi:mat.rim,j*Math.PI/6+.004,(j+1)*Math.PI/6-.004,12);
 ring(wheel,inner,.015,mat.charcoal);
 for(let j=0;j<12;j++){
  const p=(j+.13)*Math.PI/6,z=j%2?.023:-.023;
  const t=V(inner*Math.cos(p),inner*Math.sin(p),z),start=V(.13*Math.cos(p),.13*Math.sin(p),2.4*z);
  rod(wheel,start,t,.016,mat.gray);
  disc(wheel,t,.037,.052,mat.axle,12);disc(wheel,t.clone().add(V(0,0,.033)),.016,.01,mat.silver,12);
 }
 const tread=new T.InstancedMesh(new T.BoxGeometry(.052,.007,.028),mat.groove,124);
 const d=new T.Object3D();
 for(let i=0;i<124;i++){const a=i*Math.PI*2/124;d.position.set(1.231*Math.cos(a),1.231*Math.sin(a),i%2?.024:-.024);d.rotation.set(0,i%2?.38:-.38,a+Math.PI/2);d.updateMatrix();tread.setMatrixAt(i,d.matrix);}
 wheel.add(tread);disc(wheel,V(0,0),.131,.29,mat.axle,24);
 disc(wheel,V(0,0,-.172),.079,.065,mat.silver,16);disc(wheel,V(0,0,.165),.086,.063,mat.silver,16);
 const rotor=group(wheel,V(0,0,-.153));annulus(rotor,.152,.238,.023,mat.silver);
 for(let i=0;i<6;i++){const a=i*Math.PI/3;rod(rotor,V(Math.cos(a)*.070,Math.sin(a)*.070),V(Math.cos(a+.18)*.19,Math.sin(a+.18)*.19),.018,mat.silver);disc(rotor,V(.202*Math.cos(a),.202*Math.sin(a),-.013),.018,.012,mat.axle,8);}
 return wheel;
}
function gear(g,rad,z,teeth,thick,inner){
 const o=group(g,V(0,0,z));annulus(o,inner,rad-.010,thick,mat.silver);
 const d=new T.Object3D();const c=new T.InstancedMesh(new T.BoxGeometry(rad*2*Math.PI/teeth*.47,.036,thick),mat.silver,teeth);
 for(let i=0;i<teeth;i++){const a=i*Math.PI*2/teeth;d.position.set((rad-.006)*Math.cos(a),(rad-.006)*Math.sin(a),0);d.rotation.z=a-Math.PI/2;d.updateMatrix();c.setMatrixAt(i,d.matrix);}
 o.add(c);return o;
}
function chainPath(B,R){
 const points=[],deg=Math.PI/180;
 const arc=(x,y,r,a,b,n)=>{for(let i=0;i<=n;i++){const t=(a+(b-a)*i/n)*deg;points.push(V(x+Math.cos(t)*r,y+Math.sin(t)*r,.3));}};
 arc(R.x,R.y,.194,131,80,14);
 arc(B.x,B.y,.337,92,-89,36);
 arc(R.x+.058,R.y-.579,.087,-86,-190,19);
 arc(R.x+.012,R.y-.278,.070,169,31,14);
 return points;
}
class Chain{
 constructor(parent,B,R){
  const path=chainPath(B,R);
  this.points=path;this.length=[0];
  path.forEach((p,i)=>this.length.push(this.length[i]+p.distanceTo(path[(i+1)%path.length])));
  this.total=this.length.at(-1);
  this.links=new T.InstancedMesh(new T.BoxGeometry(this.total/66*.80,.053,.054),mat.silver,66);
  this.rollers=new T.InstancedMesh(new T.CylinderGeometry(.017,.017,.078,8),mat.gray,66);this.rollers.geometry.rotateX(Math.PI/2);
  parent.add(this.links,this.rollers);this.links.frustumCulled=this.rollers.frustumCulled=false;this.d=new T.Object3D();this.place(0);
 }
 place(offset){
  for(let i=0;i<66;i++){
   let at=(this.total*i/66+offset)%this.total,k=0;while(k+1<this.length.length&&this.length[k+1]<=at)k++;
   const p=this.points[k],q=this.points[(k+1)%this.points.length];
   this.d.position.copy(p).lerp(q,(at-this.length[k])/(this.length[k+1]-this.length[k]));this.d.rotation.z=Math.atan2(q.y-p.y,q.x-p.x);this.d.updateMatrix();
   this.links.setMatrixAt(i,this.d.matrix);this.rollers.setMatrixAt(i,this.d.matrix);
  }
  this.links.instanceMatrix.needsUpdate=this.rollers.instanceMatrix.needsUpdate=true;
 }
}

export function build(root){
 const phases=Array.from({length:8},()=>group(root)),[stand,rearGroup,stays,seat,frontFrame,bars,frontAssembly,details]=phases;
 const R=V(-1.81,1.28),F=V(1.78,1.237), B=V(-.397,1.008), S=V(-.81,2.74), H=V(1.12,2.78),L=V(1.23,2.47);
 const clamp=V(-1.81,1.23);
 for(const z of [-.405,.405]){
  const feet=[V(-2.86,.13,z),V(-.75,.13,z)];
  feet.forEach((f,i)=>{const a=clamp.clone().setZ(z);beam(stand,f,a,.137,.129,i?mat.gray:mat.rim,4,mat.black);pinrow(stand,f,a,11,.031,mat.axle,.075);});
  for(const x of [-2.86,-.75]){const p=V(x,.122,z);disc(stand,p,.103,.15,mat.black,18);disc(stand,p.clone().add(V(0,0,.078)),.045,.02,mat.rimHi,12);}
  disc(stand,clamp.clone().setZ(z),.14,.15,mat.rimHi,12);
  rod(stand,R.clone().setZ(z),R.clone().setZ(z*.40),.061,mat.silver,14);
 }
 for(const x of [-2.86,-.75])rod(stand,V(x,.12,-.43),V(x,.12,.43),.062,mat.charcoal);
 const rear=spokesWheel(rearGroup,R),front=spokesWheel(frontAssembly,F);
 const rearGear=group(rearGroup,R);
 gear(rearGear,.190,.300,34,.044,.090);gear(rearGear,.158,.257,28,.033,.090);gear(rearGear,.126,.220,22,.031,.062);
 const crank=group(bars,B),pedals=[];
 const ringGear=gear(crank,.335,.300,64,.047,.272);
 for(let i=0;i<4;i++){const a=i*Math.PI/2;rod(ringGear,V(.064*Math.cos(a),.064*Math.sin(a)),V(.289*Math.cos(a+.18),.289*Math.sin(a+.18)),.041,mat.silver);}
 disc(crank,V(0,0),.091,.69,mat.axle);
 for(const z of [-.365,.365]){
  const s=Math.sign(z),p=V(-.49*s,-.17*s,z);
  beam(crank,V(0,0,z),p,.125,.105,mat.black,1,mat.black);
  disc(crank,V(0,0,z+s*.066),.084,.034,mat.charcoal,12);disc(crank,p,.059,.079,mat.gray,14);
  const pedal=group(crank,p);pedals.push(pedal);
  for(const dz of [-.13,.13])b(pedal,V(0,0,s*.17+dz),.185,.047,.043,mat.charcoal);
  for(const x of [-.073,.073])b(pedal,V(x,0,s*.17),.039,.047,.27,mat.charcoal);
  for(const x of [-.09,.09])for(const zz of [-.11,.07])disc(pedal,V(x,.011,s*.17+zz),.016,.03,mat.silver,8);
 }
 for(const z of [-.17,.17]){
  const a=R.clone().setZ(z),low=B.clone().add(V(0,-.01,z*.68)),up=S.clone().add(V(.037,-.25,z*.38));
  beam(stays,a,low,.14,.095,mat.scarlet,5);
  beam(stays,a,up,.078,.078,mat.scarlet,5);
  disc(stays,a.clone().add(V(0,0,.045*Math.sign(z))),.081,.047,mat.scarlet,16);
  disc(stays,a.clone().add(V(0,0,.073*Math.sign(z))),.040,.016,mat.silver,12);
 }
 const seatTop=V(-1.013,3.49);
 beam(seat,B,S,.218,.17,mat.red,7);
 for(let i=0;i<4;i++)b(seat,S.clone().lerp(seatTop,.17+i*.16),.102,.091,.105,mat.black).rotation.z=.27;
 rod(seat,S,seatTop,.066,mat.charcoal,16);
 disc(seat,S.clone().setZ(.097),.063,.042,mat.red,12);
 const saddle=group(seat,V(-.987,3.572));b(saddle,V(-.075,0),.312,.067,.263,mat.charcoal);
 b(saddle,V(.15,.005),.24,.052,.103,mat.black);
 for(const z of [-.086,.086])tube(saddle,[V(-.24,-.027,z),V(-.145,-.105,z),V(.035,-.11,z*.65),V(.24,-.026,z*.35)],.021,mat.gray);
 beam(frontFrame,S,H,.110,.125,mat.scarlet,7);
 beam(frontFrame,B,L,.267,.212,mat.red,8);
 beam(frontFrame,H,L,.235,.235,mat.scarlet,3);
 for(const p of [S,H,L,B])for(const z of [-.127,.127])disc(frontFrame,p.clone().setZ(z),.049,.018,mat.gray,12);
 const forkTop=V(1.18,2.93);rod(bars,H.clone().add(V(-.015,.013)),forkTop,.114,mat.black);
 beam(bars,forkTop,V(1.45,3.086),.12,.16,mat.black,3,mat.black);
 rod(bars,V(1.46,3.08,-.58),V(1.46,3.08,.58),.043,mat.black,16);
 for(const s of [-1,1]){
  const z=s*.56;
  tube(bars,[V(1.46,3.08,z*.74),V(1.63,3.107,z),V(1.98,3.098,z),V(2.05,2.984,z),V(2.01,2.81,z),V(1.86,2.724,z),V(1.45,2.732,z)],.052,mat.black);
  const hood=b(bars,V(2.014,3.109,z),.137,.143,.139,mat.charcoal);hood.rotation.z=-.32;
  tube(bars,[V(2.072,3.107,z),V(2.097,2.986,z),V(2.14,2.852,z)],.024,mat.silver);
  for(let i=0;i<6;i++)disc(bars,V(1.54+i*.069,2.73+i*.003,z),.054,.015,mat.charcoal,10).rotation.y=Math.PI/2;
 }
 for(const z of [-.168,.168]){
  const a=H.clone().setZ(z*.65),c=F.clone().setZ(z);
  beam(bars,a,c,.175,.139,mat.scarlet,7);
  disc(bars,c.clone().setZ(z+Math.sign(z)*.079),.087,.04,mat.red,16);disc(bars,c.clone().setZ(z+Math.sign(z)*.102),.039,.014,mat.silver,14);
 }
 b(frontAssembly,F.clone().add(V(-.16,.103,-.172)),.131,.113,.087,mat.axle).rotation.z=.42;
 b(rearGroup,R.clone().add(V(.132,.104,-.171)),.133,.114,.082,mat.axle).rotation.z=-.43;
 const derail=group(frontAssembly,V(R.x+.014,R.y-.28,.30));
 beam(derail,V(-.015,.165,-.025),V(.05,-.29,-.021),.071,.077,mat.gray,4,mat.axle);
 for(const y of [0,-.29])disc(derail,V(y===0?0:.044,y),.062,.041,mat.black,14);
 const chain=new Chain(frontAssembly,B,R);
 const bottle=group(details,V(.112,1.91,.024));bottle.rotation.z=-.67;
 rod(bottle,V(0,-.235),V(0,.21),.13,mat.bottle,16);
 rod(bottle,V(0,.21),V(0,.277),.127,mat.gray,16,.095);
 rod(bottle,V(0,.277),V(0,.326),.088,mat.black,16,.073);
 rod(bottle,V(0,-.267),V(0,-.223),.123,mat.black,16);
 tube(bottle,[V(-.14,-.136,.03),V(-.107,-.168,.125),V(.0,-.18,.149),V(.095,-.156,.118),V(.132,-.103,.028)],.023,mat.black);
 const lamp=group(details,V(-1.09,3.235));lamp.rotation.z=.24;
 b(lamp,V(.026,0),.083,.163,.134,mat.gray);b(lamp,V(-.026,0),.040,.196,.123,mat.light);
 for(const y of [-.067,0,.067])b(lamp,V(-.049,y),.008,.013,.105,mat.clear);
 tube(details,[V(2.02,2.986,-.56),V(1.88,2.84,-.54),V(1.45,2.79,-.26),V(1.22,2.63,-.19),V(.97,2.38,-.17),V(-.31,1.13,-.13),V(-1.66,1.4,-.15)],.016,mat.line);
 return {phases,stand,bottle,lamp,front,rear,rearGear,crank,pedals,chain};
}
