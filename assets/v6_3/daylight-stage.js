/* The world, the camera and the HTML annotations share the same Three.js coordinate system. */
(() => {
  "use strict";
  const limit=(n,lo,hi)=>Math.min(Math.max(n,lo),Math.max(lo,hi));
  window.createDaylightStage=function createDaylightStage(stage,onStation){
    const T=window.THREE, canvas=stage.querySelector("canvas"), still=stage.querySelector(".model-still");
    const coarse=matchMedia("(pointer: coarse)");
    const pins=[...stage.querySelectorAll(".station-pin")].map(button=>{
      const parent=button.parentElement;
      return {key:button.dataset.station,button,dot:parent.querySelector(".anchor-dot"),line:parent.querySelector(".anchor-line"),
        width:80,height:46,x:0,y:0,left:0,top:0,slot:-1};
    });
    const scene=new T.Scene(), camera=new T.PerspectiveCamera(36,1,.12,75);
    const model=window.createDaylightModel(T), pivot=model.group;
    scene.add(pivot,new T.HemisphereLight(0xfff5e3,0x70a9cd,.38));
    const sun=new T.DirectionalLight(0xffe2bc,2.18); sun.position.set(5.5,6.75,1.8); scene.add(sun);
    const fill=new T.DirectionalLight(0xd7f2ff,.43);fill.position.set(-4,3,5);scene.add(fill);
    const rim=new T.DirectionalLight(0xffdc97,1.33);rim.position.set(3.4,2.7,-5.2);scene.add(rim);
    sun.shadow.mapSize.set(768,768);
    Object.assign(sun.shadow.camera,{left:-5.4,right:5.4,top:4,bottom:-4,near:.1,far:22});
    sun.shadow.normalBias=.022; sun.shadow.bias=-.00025;
    sun.shadow.camera.updateProjectionMatrix();

    // Positions are deterministic, with a wrap on Z. One Points draw renders the entire field.
    const total=38,coords=new Float32Array(total*3),seeds=[];
    for(let i=0;i<total;i++){
      const frac=x=>x-Math.floor(x);
      seeds.push([frac((i+1)*.61803399)*9.5-4.75,.25+frac((i+1)*.41421356)*2.95,frac((i+1)*.7548777)*6.5,
        .20+frac((i+1)*.3473)*.32]);
    }
    const dustGeometry=new T.BufferGeometry();
    dustGeometry.setAttribute("position",new T.BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage));
    const dustMaterial=new T.ShaderMaterial({transparent:true,depthWrite:false,
      uniforms:{pointSize:{value:3.1}},
      vertexShader:"uniform float pointSize; void main(){vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=clamp(pointSize*13.0/-mv.z,1.2,6.0); gl_Position=projectionMatrix*mv;}",
      fragmentShader:"void main(){vec2 p=gl_PointCoord*2.0-1.0; float a=1.0-smoothstep(.10,1.0,dot(p,p)); if(a<.03)discard; gl_FragColor=vec4(.94,.68,.25,a*.72);}"});
    const dust=new T.Points(dustGeometry,dustMaterial);dust.frustumCulled=false;scene.add(dust);
    let renderer=null,visible=true,covered=false,locked=document.documentElement.dataset.motion==="paused",lost=false;
    let width=1,height=1,clock=0,lastTime=null,progress=0,yaw=0,pitch=0,pointer=null,axis="",originX=0,originY=0,startYaw=0,startPitch=0;
    let hoverKey=false,holdingPin=false,keyboardPin=false,keyInput=false,dirty=true,cap=1,slow=0;
    const point=new T.Vector3(),look=new T.Vector3();

    function useStill() {
      stage.dataset.surface="still";
      if(!still.getAttribute("src")) still.src=still.dataset.posterSrc;
    }
    let environment, river, mx=0, my=0, stillFrame=false;
    // Transparent wisps live at the Pho station, so the roofs occlude them in rear views.
    const steamPositions=new Float32Array(18*3),steamGeometry=new T.BufferGeometry();
    steamGeometry.setAttribute("position",new T.BufferAttribute(steamPositions,3).setUsage(T.DynamicDrawUsage));
    const steam=new T.Points(steamGeometry,new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{scale:{value:1}},
      vertexShader:"uniform float scale;void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(scale/-v.z,4.,58.);}",
      fragmentShader:"void main(){vec2 q=gl_PointCoord*2.-1.;float f=max(0.,1.-dot(q,q));gl_FragColor=vec4(1.,.97,.87,.17*f*f);}"
    }));
    steam.frustumCulled=false;scene.add(steam);
    function createRenderer() {
      const attrs={alpha:true,antialias:true,depth:true,stencil:false,powerPreference:"high-performance"};
      try {
        const gl=canvas.getContext("webgl2",attrs)||canvas.getContext("webgl",attrs);
        if(!gl) {useStill();return;}
        renderer=new T.WebGLRenderer({...attrs,canvas,context:gl});
        renderer.outputEncoding=T.sRGBEncoding;
        renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.61;
        renderer.setClearColor(0x000000,0);renderer.shadowMap.autoUpdate=false;renderer.shadowMap.type=T.PCFSoftShadowMap;
        environment=DaylightStudio.lightMap(T,renderer,scene);
        river=hanRiver(T,scene);
        stage.dataset.surface="webgl";
      } catch { renderer=null;useStill(); }
    }

    function updatePoints() {
      const n=coarse.matches?13:total;
      for(let i=0;i<n;i++){
        const [x,y,z,speed]=seeds[i];
        coords[3*i]=x+.10*Math.sin(clock*.18+i);coords[3*i+1]=y+.055*Math.sin(clock*.27+i);
        coords[3*i+2]=(z+clock*speed)%6.5-3.25;
      }
      steam.position.copy(model.bowlRim).applyMatrix4(pivot.matrixWorld);
      for(let i=0;i<18;i++){
        const u=(i/18+clock*.32)%1;
        steamPositions.set([.17*(i%3-1)+.10*Math.sin(u*6+i%3),.03+u*.87,.1*Math.cos(i+u*4)],3*i);
      }
      steam.material.uniforms.scale.value=height*cap*.62;
      steamGeometry.attributes.position.needsUpdate=true;
      dustGeometry.setDrawRange(0,n);dustGeometry.attributes.position.needsUpdate=true;
    }
    // Bin the silhouette once. For each XY cell, extrema in Z suffice for all four
    // frustum planes. Bounding each cell by its half diagonal also covers tilted roofs.
    const cells=new Map(), step=.18;
    for(const part of pivot.children){
      if(part.name==="contact")continue;
      const v=part.geometry.attributes.position;
      for(let i=0;i<v.count;i++){
        const x=Math.round(v.getX(i)/step),y=Math.round(v.getY(i)/step),z=v.getZ(i),k=x*256+y;
        const cell=cells.get(k);
        if(!cell)cells.set(k,{x:x*step,y:y*step,lo:z,hi:z});
        else {cell.lo=Math.min(cell.lo,z);cell.hi=Math.max(cell.hi,z);}
      }
    }
    const hull=[];
    for(const c of cells.values())hull.push(c.x,c.y,c.lo,c.x,c.y,c.hi);
    const smooth=n=>n*n*(3-2*n);
    let opening=locked?0:1,manual=locked;
    function pose(aspect,t,scroll,userYaw,userPitch) {
      if(!manual && !locked){
        const u=limit(t/1.52,0,1);
        opening=1-u*u*u*(10+u*(6*u-15));
      };
      // On early input retain the exact current pose; don't jump to the end of the shot.
      const orbit=manual ? 0 : -.58*opening;
      // The rim follows the opening arc without moving the shadow-casting key.
      rim.position.x=3.4-1.6*opening-.85*scroll;
      rim.intensity=1.76-.20*opening+.09*scroll;
      pivot.rotation.set(0,userYaw+orbit+.055+.065*Math.sin(t*.21),0,"YXZ");
      const a=.32-.74*scroll+mx*.48,local=a-pivot.rotation.y;
      const side=Math.acos(Math.cos(local));
      const rear=smooth(limit((side-.85)/.90,0,1));
      const elevation=Math.max( .415+userPitch+.23*scroll+opening*.255+my*.20,.39+.58*rear);
      const c=Math.cos(local),s=Math.sin(local),ce=Math.cos(elevation),se=Math.sin(elevation);
      const target=.66+.07*scroll, tan=Math.tan(camera.fov*Math.PI/360);
      // Reserve two independent 46px annotation rows outside the projected solids.
      const band=labelBand();
      const fx=1/(tan*aspect*.955),fy=1/(tan*Math.max(.01,1-2*band/height));
      const padX=step*Math.SQRT1_2*Math.hypot(fx,1),padY=step*Math.SQRT1_2*Math.hypot(fy,1);
      let distance=0;
      for(let i=0;i<hull.length;i+=3){
        const x=hull[i],y=hull[i+1]-target,z=hull[i+2];
        const depth=s*x+c*z;
        distance=Math.max(distance,se*y+ce*depth+
          Math.max(Math.abs(c*x-s*z)*fx+padX,Math.abs(ce*y-se*depth)*fy+padY));
      }
      distance*=1+.135*opening;
      look.set(0,target,0);
      camera.aspect=aspect;camera.position.set(Math.sin(a)*ce*distance,
        target+se*distance,Math.cos(a)*ce*distance);
      camera.lookAt(look);camera.updateProjectionMatrix();camera.updateMatrixWorld();
      pivot.updateMatrixWorld(true);
      river(t,aspect,mx*.71-.55*scroll+.31*opening+.15*Math.sin(userYaw),my+.25*scroll);
    }
    function takeControl(){
      if(!manual){yaw-=opening*.58;manual=true;}
    }
    // Use the same projection for the departing bowl and its HTML leader.
    function bowl(){
      if(!renderer||lost)return null;
      point.copy(model.bowlRim).applyMatrix4(pivot.matrixWorld);
      const radius=.86*height/(2*Math.tan(Math.PI/10)*point.distanceTo(camera.position));
      point.project(camera);
      return {x:(point.x+1)*width/2,y:(1-point.y)*height/2,rx:radius,ry:radius*camera.matrixWorld.elements[9]};
    }
    // The offline fallback is a fixed 960 × 540 photograph of the original layout.
    const posterPoints={classrooms:[324,92], food:[230,246], pottery:[663,295], practice:[780,252]};
    function labelBand(){return Math.max(...pins.map(p=>p.height))+9}
    function placeLabel(pin,index) {
      const {x,y,width:bw,height:bh}=pin;
      const column=index%2;
      const centre=limit(x,(column+.23)*width/2,(column+.77)*width/2);
      pin.left=limit(centre-bw/2,column*width/2+4,(column+1)*width/2-bw-4);
      pin.top=index<2?3:height-bh-3;
      const dx=pin.left+bw/2-x,dy=pin.top+bh/2-y;
      pin.dot.style.transform="translate3d("+x.toFixed(2)+"px,"+y.toFixed(2)+"px,0)";
      pin.button.style.transform="translate3d("+Math.round(pin.left)+"px,"+Math.round(pin.top)+"px,0)";
      pin.line.style.transform="translate3d("+x.toFixed(2)+"px,"+y.toFixed(2)+"px,0) rotate("+Math.atan2(dy,dx)+"rad) scaleX("+Math.hypot(dx,dy)+")";
    }
    function annotations() {
      for(const pin of pins){
        if(renderer && !lost){
          point.copy(model.anchors[pin.key]).applyMatrix4(pivot.matrixWorld).project(camera);
          pin.x=(point.x*.5+.5)*width;
          pin.y=(.5-point.y*.5)*height;
        } else {
          const ratio=Math.min(width/960,Math.max(1,height-2*labelBand())/540),[x,y]=posterPoints[pin.key];
          pin.x=width/2+(x-480)*ratio;
          pin.y=height/2+(y-270)*ratio;
        }
      }
      // Assign rows by depth on screen, then preserve left-to-right order within each.
      const ordered=pins.slice().sort((a,b)=>a.y-b.y);
      for(let i=0;i<4;i+=2){
        if(ordered[i].x>ordered[i+1].x)[ordered[i],ordered[i+1]]=[ordered[i+1],ordered[i]];
      }
      ordered.forEach(placeLabel);
    }
    let shadowHeading=Infinity;
    function render() {
      if(width<2||height<2||!visible||document.hidden) return;
      if(renderer&&!lost){
        pose(width/height,clock,progress,yaw,pitch);updatePoints();
        if(Math.abs(pivot.rotation.y-shadowHeading)>.013){shadowHeading=pivot.rotation.y;renderer.shadowMap.needsUpdate=true}
        renderer.render(scene,camera);
      }
      annotations();
      dirty=false;
    }
    let lastDensity=0,lastCoarse=null;
    function resize(force=false){
      const r=canvas.getBoundingClientRect(),density=Math.min(devicePixelRatio||1,coarse.matches?1.30:1.65);
      if(!force && r.width===width && r.height===height && density===lastDensity && lastCoarse===coarse.matches)return;
      width=r.width;height=r.height;lastDensity=density;lastCoarse=coarse.matches;
      if(width<2||height<2)return;
      for(const pin of pins){pin.width=pin.button.offsetWidth;pin.height=pin.button.offsetHeight;}
      cap=density;
      if(renderer&&!lost){
        renderer.setPixelRatio(cap);renderer.setSize(width,height,false);
        shadowHeading=Infinity;renderer.shadowMap.enabled=true;sun.castShadow=true;
        const shadowSize=coarse.matches?512:768;
        if(sun.shadow.mapSize.x!==shadowSize){
          sun.shadow.mapSize.set(shadowSize,shadowSize);
          sun.shadow.map?.dispose();sun.shadow.map=null;
        }
        dustMaterial.uniforms.pointSize.value=cap*(coarse.matches?2.8:3.4);
      }
      dirty=true;render();
    }
    function advance(time) {
      if(!visible||document.hidden||locked||covered||lost||!renderer){lastTime=null;return;}
      if(stillFrame){if(dirty)render();lastTime=null;return;}
      const dt=lastTime===null?0:Math.max(0,time-lastTime);lastTime=time;
      if(pointer===null&&!hoverKey&&!holdingPin&&!keyboardPin && dt>0){clock+=Math.min(dt,.055);
        if(manual)opening*=Math.exp(-dt*4);
        dirty=true;}
      if(coarse.matches && cap>1.01 && dt>.033 && dt<.18)slow++;else slow=Math.max(0,slow-1);
      if(slow>20){cap=1;renderer.setPixelRatio(1);dustMaterial.uniforms.pointSize.value=2.8;slow=0;dirty=true;}
      if(dirty)render();
    }
    function release(){
      if(pointer!==null&&stage.hasPointerCapture?.(pointer))stage.releasePointerCapture(pointer);
      pointer=null;axis="";stage.classList.remove("dragging");
    }
    stage.addEventListener("pointerdown",e=>{
      if(e.target.closest("button")){holdingPin=true;return;}
      if(!renderer||lost||locked||covered||pointer!==null||e.button!==0||!e.isPrimary)return;
      pointer=e.pointerId;originX=e.clientX;originY=e.clientY;startYaw=yaw;startPitch=pitch;axis="";
    });
    stage.addEventListener("pointermove",e=>{
      if(e.pointerId!==pointer||locked||covered)return;
      const dx=e.clientX-originX,dy=e.clientY-originY;
      if(!axis && Math.max(Math.abs(dx),Math.abs(dy))>6){
        axis=Math.abs(dx)>=Math.abs(dy)?"rotate":"pan";
        if(axis==="rotate"){stage.setPointerCapture(e.pointerId);stage.classList.add("dragging");}
      }
      if(axis==="rotate"){
        if(!manual){takeControl();startYaw=yaw;}
        yaw=startYaw+dx*3.8/Math.max(160,width);pitch=limit(startPitch+dy*1.6/Math.max(160,height),-.10,.10);dirty=true;if(stillFrame)render();
      }
    });
    for(const type of ["pointerup","pointercancel","lostpointercapture"])
      window.addEventListener(type,e=>{holdingPin=false;if(e.pointerId===pointer)release();},{passive:true});
    stage.addEventListener("keydown",e=>{
      if(locked||covered||lost||!renderer||e.target!==stage||!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home"].includes(e.key))return;
      e.preventDefault();takeControl();
      if(e.key==="ArrowLeft")yaw-=.17;
      if(e.key==="ArrowRight")yaw+=.17;
      if(e.key==="ArrowUp")pitch=limit(pitch-.09,-.10,.10);
      if(e.key==="ArrowDown")pitch=limit(pitch+.09,-.10,.10);
      if(e.key==="Home"){yaw=0;pitch=0;opening=0;clock=2.48;}if(stillFrame)render();
      dirty=true;
    });
    window.addEventListener("keydown",()=>{keyInput=true;},{capture:true});
    window.addEventListener("pointerdown",()=>{keyInput=false;keyboardPin=false;},{capture:true,passive:true});
    stage.addEventListener("click",event=>{
      if(!event.target.closest(".anchor-dot"))return;
      // On a narrow display, overlapping touch margins belong to the closest visible dot.
      const box=canvas.getBoundingClientRect();
      const distance=p=>Math.hypot(p.x+box.left-event.clientX,p.y+box.top-event.clientY);
      const target=pins.reduce((near,p)=>distance(p)<distance(near)?p:near);
      onStation(target.key,target.button);
    });
    for(const p of pins) {
      p.button.addEventListener("click",()=>onStation(p.key,p.button));
      p.button.addEventListener("pointerenter",e=>{if(e.pointerType!=="touch")hoverKey=true;});
      p.button.addEventListener("pointerleave",()=>{hoverKey=false;});
      p.button.addEventListener("focus",()=>{keyboardPin=keyInput;});
      p.button.addEventListener("blur",()=>{keyboardPin=false;});
    }
    canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();lost=true;lastTime=null;useStill();release();render();});
    canvas.addEventListener("webglcontextrestored",()=>{
      environment?.dispose();
      environment=DaylightStudio.lightMap(T,renderer,scene);
      lost=false;stage.dataset.surface="webgl";resize(true);
    });
    const viewport=new IntersectionObserver(entries=>{
      visible=entries[entries.length-1].isIntersecting;lastTime=null;
      if(visible && dirty && !document.hidden)render();
    });
    viewport.observe(stage);
    const observer=new ResizeObserver(()=>resize());observer.observe(stage);
    // Paint navigation and the courtyard before the GPU compiles the studio lights.
    // Keep the readiness signal tied to the first real frame, including reduced motion.
    const ready=new Promise(resolve=>{
      let paint,deadline,started=false;
      const start=()=>{
        if(started)return;
        started=true;
        clearTimeout(deadline);paint?.disconnect();
        createRenderer();resize(true);resolve();
      };
      if(window.PerformanceObserver?.supportedEntryTypes?.includes("paint")){
        paint=new PerformanceObserver(start);
        paint.observe({type:"paint",buffered:true});
        deadline=setTimeout(start,1600);
      } else requestAnimationFrame(()=>requestAnimationFrame(start));
    });
    coarse.addEventListener("change",()=>resize(true));
    document.addEventListener("visibilitychange",()=>{lastTime=null;if(!document.hidden&&dirty)render();});
    return {
      advance,bowl,resize,ready,
      parallax(x,y){if(!locked&&!stillFrame&&pointer===null&&!hoverKey){mx=x;my=y;dirty=true}},
      freeze(value){stillFrame=value;lastTime=null;},
      travel(value){if(locked||stillFrame||progress===value)return;progress=value;dirty=true;},
      pause(value){locked=value;lastTime=null;release();if(visible&&dirty)render();},
      cover(value){covered=value;lastTime=null;if(value)hoverKey=false;release();}
    };
  };
})();
