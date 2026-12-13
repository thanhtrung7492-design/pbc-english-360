/* The canvas and the label rail share the #stage origin. A CSS rail remains
   outside the projected image at every orbit, including pinch and Auto. */
window.LabFrame = (() => {
  'use strict';
  const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
  function label(el,en,vi) {
    const line=(lang,text)=>Object.assign(document.createElement('span'),{lang,textContent:text});
    el.replaceChildren(line('en',en),' ',line('vi',vi));
  }

  // Find a surface point on the selected part once, then carry its local
  // coordinates through the same world matrix as the animated ingredient.
  function anchor(T,parts,seed) {
    let best=Infinity,part=null;
    const at=new T.Vector3(...seed),p=new T.Vector3(),local=new T.Vector3();
    for(const root of parts)root.traverseVisible(o=>{
      if(!o.isMesh)return;
      const a=o.geometry.attributes.position;
      for(let i=0;i<a.count;i++){
        p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);
        const d=p.distanceToSquared(at);
        if(d<best){best=d;part=o;local.fromBufferAttribute(a,i)}
      }
    });
    return camera=> (part?p.copy(local).applyMatrix4(part.matrixWorld):p.copy(at)).project(camera);
  }

  function place(el,x,y,side=0) {
    const stage=el.parentElement, canvas=stage.querySelector('canvas:not(#steam)');
    const dx=canvas.offsetLeft,dy=canvas.offsetTop,w=stage.clientWidth,h=stage.clientHeight;
    const sideRail=dx>0;
    const cap=sideRail?dx-12:(side?w*.46:w-16);
    const maxWidth=Math.floor(cap)+'px';
    if(el.style.maxWidth!==maxWidth)el.style.maxWidth=maxWidth;
    const width=el.offsetWidth,height=el.offsetHeight;
    x=clamp(x,4,canvas.clientWidth-4)+dx;
    y=clamp(y,4,canvas.clientHeight-4)+dy;
    const mid=side===0?.5:side<0?.25:.75;
    const left=Math.round(sideRail?(dx-width)*.5:clamp(w*mid-width/2,5,w-width-5));
    const top=Math.round(sideRail?clamp(h*mid-height/2,3,h-height-3):(dy-height)*.5);
    const sx=sideRail?width:clamp(x-left,8,width-8);
    const sy=sideRail?clamp(y-top,6,height-6):height;
    const vx=x-left-sx,vy=y-top-sy;
    el.style.left=left+'px';el.style.top=top+'px';
    for(const [key,n] of [['line-x',sx],['line-y',sy],['line-size',Math.hypot(vx,vy)],['tip-x',x-left],['tip-y',y-top]])
      el.style.setProperty('--'+key,n+'px');
    el.style.setProperty('--line-angle',Math.atan2(vy,vx)+'rad');
    el.style.visibility='visible';
  }
  return {label,anchor,place};
})();