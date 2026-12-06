// Extend the Propel viewer's existing camera, lights and fitted CAD bounds.
export function installInspection({doc,stage,lights,scene,gl,roots,boxFor,fit,resize,state,restore,reduced}) {
  let animation=0;
  const cancel=()=>{cancelAnimationFrame(animation);animation=0;};
  function focus(view){
    const ids=roots.flatMap((root,i)=>view==='all'||root.userData.module===view?[i]:[]);
    if(!ids.length)return;
    cancel();
    const from=state(),goal=view==='all'?.24:view==='cockpit'?.48:-.18;
    restore({...from,angle:goal,elevation:view==='all'?.16:.20});
    fit(boxFor(ids),view!=='all');
    const to=state(),delta=Math.atan2(Math.sin(goal-from.angle),Math.cos(goal-from.angle));
    const start=performance.now();
    function frame(now){
      const t=reduced.matches?1:Math.min(1,(now-start)/620),k=t*t*(3-2*t);
      const lerp=(a,b)=>a+(b-a)*k;
      restore({center:from.center.clone().lerp(to.center,k),angle:from.angle+delta*k,elevation:lerp(from.elevation,to.elevation),
        bw:lerp(from.bw/from.zoom,to.bw),bh:lerp(from.bh/from.zoom,to.bh),zoom:1});
      resize();if(t<1)animation=requestAnimationFrame(frame);
    }
    frame(start);
  }
  function light(id){
    const presets={
      day:[0xe1e9e3,0xffffff,1.95,1.65,[-2,3,3],'none'],
      warm:[0xe2cfb5,0xffc788,2.7,1.15,[3,1.3,1],'sepia(.38) saturate(1.25)'],
      night:[0x33464f,0xc5e6ff,3.1,.85,[-1,2,-1],'brightness(.74) contrast(1.18)']
    };
    const p=presets[id];if(!p)return;
    scene.background.setHex(p[0]);lights.key.color.setHex(p[1]);lights.key.intensity=p[2];lights.sky.intensity=p[3];lights.key.position.fromArray(p[4]);
    gl.domElement.style.filter=doc.body.dataset.renderer==='Canvas2D'?p[5]:'none';resize();
  }
  stage.addEventListener('pointerdown',cancel);stage.addEventListener('wheel',cancel);
  stage.tabIndex=0;stage.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-'].includes(e.key))return;
    e.preventDefault();cancel();const s=state();
    s.angle+=({ArrowLeft:-.12,ArrowRight:.12}[e.key]||0);
    s.elevation=Math.max(-1.4,Math.min(1.4,s.elevation+({ArrowUp:.12,ArrowDown:-.12}[e.key]||0)));
    s.zoom=Math.max(.18,Math.min(12,s.zoom*(e.key==='-'?.8:['+','='].includes(e.key)?1.25:1)));
    restore(s);resize();
  };
  doc.addEventListener('gallery-focus',e=>focus(e.detail));doc.addEventListener('gallery-light',e=>light(e.detail));
  light('day');
}
