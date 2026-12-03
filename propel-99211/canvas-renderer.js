import { Color, Matrix4 } from 'three';

// Orthographic CPU rendering for devices without WebGL2. Read the same instanced
// transformations and indexed CAD triangles as the WebGL renderer, including depth.
export function canvasRenderer(canvas) {
  const context = canvas.getContext('2d', {alpha:false});
  if (!context) throw Error('無法取得繪製區');
  const color = new Color(), view = new Matrix4(), local = new Matrix4();
  const background = 0xffeee8e2;
  let width=0, height=0, bytes, pixels, depth;
  const projected = new WeakMap();
  function setSize(cssWidth, cssHeight) {
    const scale = Math.min(1, 800 / cssWidth, 600 / cssHeight);
    const w = Math.max(1,Math.round(cssWidth * scale)), h = Math.max(1,Math.round(cssHeight * scale));
    if (width === w && height === h) return;
    width=canvas.width=w; height=canvas.height=h;
    bytes=context.createImageData(w,h); pixels=new Uint32Array(bytes.data.buffer); depth=new Float32Array(w*h);
  }
  function triangles(mesh, camera) {
    const geometry=mesh.geometry, source=geometry.attributes.position, index=geometry.index?.array;
    if (!source || !index || !mesh.count) return;
    let screen=projected.get(geometry);
    if (!screen) { screen=new Float32Array(source.count*3); projected.set(geometry,screen); }
    color.copy(mesh.material.color).convertLinearToSRGB();
    const red=color.r*255, green=color.g*255, blue=color.b*255;
    const unit=width/(camera.right-camera.left);
    const sx=-camera.left*unit, sy=camera.top*unit;
    const positions=source.array;
    for(let k=0;k<mesh.count;k++){
      mesh.getMatrixAt(k,local);
      const m=view.multiplyMatrices(camera.matrixWorldInverse,local).elements;
      for(let i=0;i<positions.length;i+=3){
        const x=positions[i], y=positions[i+1], z=positions[i+2];
        screen[i]=sx+unit*(m[0]*x+m[4]*y+m[8]*z+m[12]);
        screen[i+1]=sy-unit*(m[1]*x+m[5]*y+m[9]*z+m[13]);
        screen[i+2]=unit*(m[2]*x+m[6]*y+m[10]*z+m[14]);
      }
      for(let j=0;j<index.length;j+=3){
        const a=index[j]*3, b=index[j+1]*3, c=index[j+2]*3;
        const ax=screen[a], ay=screen[a+1], az=screen[a+2];
        const ux=screen[b]-ax, uy=screen[b+1]-ay, uz=screen[b+2]-az;
        const vx=screen[c]-ax, vy=screen[c+1]-ay, vz=screen[c+2]-az;
        const area=ux*vy-uy*vx;
        if(Math.abs(area)<.0001) continue;
        const x0=Math.max(0,Math.ceil(Math.min(ax,ax+ux,ax+vx)-.5));
        const x1=Math.min(width-1,Math.floor(Math.max(ax,ax+ux,ax+vx)-.5));
        const y0=Math.max(0,Math.ceil(Math.min(ay,ay+uy,ay+vy)-.5));
        const y1=Math.min(height-1,Math.floor(Math.max(ay,ay+uy,ay+vy)-.5));
        if(x0>x1||y0>y1) continue;
        const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, sign=Math.sign(area);
        const lit=Math.max(0,sign*(-.32*nx-.51*ny+.79*area)/Math.hypot(nx,ny,area));
        const shade=.72+.28*lit, gloss=6*lit**8;
        const pack=0xff000000|(Math.min(255,blue*shade+gloss)<<16)|(Math.min(255,green*shade+gloss)<<8)|Math.min(255,red*shade+gloss);
        const gu=vy/area, gv=-uy/area, hu=-vx/area, hv=ux/area;
        for(let y=y0;y<=y1;y++){
          const yy=y+.5-ay, xx=x0+.5-ax;
          let u=xx*gu+yy*hu, v=xx*gv+yy*hv, o=y*width+x0;
          for(let x=x0;x<=x1;x++,o++,u+=gu,v+=gv){
            if(u<0||v<0||u+v>1) continue;
            const z=az+u*uz+v*vz;
            if(z>=depth[o]){depth[o]=z;pixels[o]=pack;}
          }
        }
      }
    }
  }
  function render(scene,camera){
    if(!width||!height) return;
    depth.fill(-Infinity);pixels.fill(background);
    for(const object of scene.children) if(object.isInstancedMesh) triangles(object,camera);
    context.putImageData(bytes,0,0);
  }
  return {domElement:canvas,setPixelRatio(){},setSize,render};
}
