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
        right:parent.dataset.side==="right",upper:parent.dataset.row==="upper",width:80,height:44,x:0,y:0};
    });
    const scene=new T.Scene(), camera=new T.PerspectiveCamera(36,1,.12,75);
    const model=window.createDaylightModel(T), pivot=model.group;
    scene.add(pivot,new T.HemisphereLight(0xfff2dd,0x94acb0,.70));
    const sun=new T.DirectionalLight(0xffead0,1.42); sun.position.set(-3.4,8,5); scene.add(sun);
    const fill=new T.DirectionalLight(0xe0f2ff,.30);fill.position.set(4,3,-3);scene.add(fill);
    sun.shadow.mapSize.set(512,512);
    Object.assign(sun.shadow.camera,{left:-5.4,right:5.4,top:4,bottom:-4,near:.1,far:22});
    sun.shadow.normalBias=.035; sun.shadow.bias=-.0003;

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
    let hoverKey=false,keyboardPin=false,keyInput=false,dirty=true,cap=1,slow=0;
    const point=new T.Vector3(),look=new T.Vector3();

    function useStill() {
      stage.dataset.surface="still";
      if(!still.getAttribute("src")) still.src=still.dataset.posterSrc;
    }
    function createRenderer() {
      const attrs={alpha:true,antialias:true,depth:true,stencil:false,powerPreference:coarse.matches?"low-power":"default"};
      try {
        const gl=canvas.getContext("webgl2",attrs)||canvas.getContext("webgl",attrs);
        if(!gl) {useStill();return;}
        renderer=new T.WebGLRenderer({...attrs,canvas,context:gl});
        renderer.outputEncoding=T.sRGBEncoding;
        renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.85;
        renderer.setClearColor(0x000000,0);renderer.shadowMap.type=T.PCFShadowMap;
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
      dustGeometry.setDrawRange(0,n);dustGeometry.attributes.position.needsUpdate=true;
    }
    function pose(aspect,t,scroll,userYaw,userPitch) {
      const half=Math.max(2.72,5.10/aspect);
      const distance=half/Math.tan(Math.PI/10)*(1.03-.18*scroll);
      const a=.22-.32*scroll, elevation=.49+.075*scroll;
      look.set(.07*scroll,.35+.38*scroll,.02-.38*scroll);
      camera.aspect=aspect;camera.position.set(look.x+Math.sin(a)*Math.cos(elevation)*distance,
        look.y+Math.sin(elevation)*distance,look.z+Math.cos(a)*Math.cos(elevation)*distance);
      camera.lookAt(look);camera.updateProjectionMatrix();camera.updateMatrixWorld();
      pivot.rotation.set(userPitch,userYaw-.10+.044*t+.035*Math.sin(t*.24),0,"YXZ");
      pivot.updateMatrixWorld(true);
    }
    function annotations(w,h,offsetX,offsetY) {
      const edge=width<500?3:9;
      for(const pin of pins){
        point.copy(model.anchors[pin.key]).applyMatrix4(pivot.matrixWorld).project(camera);
        const x=offsetX+(point.x*.5+.5)*w,y=offsetY+(-point.y*.5+.5)*h;
        pin.x=x;pin.y=y;
        const bw=pin.width,bh=pin.height;
        const sideMargin=width*(width<500?.025:.055);
        const bx=pin.right?limit(x+15,width-bw-sideMargin-20,width-bw-edge):
          limit(x-bw-15,edge,sideMargin+22);
        const middle=height*.52, gap=height<225?2:8;
        const by=pin.upper?limit(y-bh-31,edge,Math.max(edge,middle-bh-gap)):
          limit(y+24,Math.min(height-bh-edge,middle+gap),height-bh-edge);
        pin.dot.style.transform="translate3d("+x.toFixed(1)+"px,"+y.toFixed(1)+"px,0)";
        pin.button.style.transform="translate3d("+bx.toFixed(1)+"px,"+by.toFixed(1)+"px,0)";
        const ex=pin.right?bx+5:bx+bw-5,ey=by+bh/2,dx=ex-x,dy=ey-y;
        pin.line.style.transform="translate3d("+x.toFixed(1)+"px,"+y.toFixed(1)+"px,0) rotate("+Math.atan2(dy,dx).toFixed(4)+"rad) scaleX("+Math.hypot(dx,dy).toFixed(1)+")";
      }
    }
    function render() {
      if(width<2||height<2) return;
      if(renderer&&!lost){
        pose(width/height,clock,progress,yaw,pitch);updatePoints();
        renderer.render(scene,camera);annotations(width,height,0,0);
      } else {
        const ratio=Math.min(width/960,height/540),w=960*ratio,h=540*ratio;
        pose(960/540,0,0,0,0);annotations(w,h,(width-w)/2,(height-h)/2);
      }
      dirty=false;
    }
    let lastDensity=0,lastCoarse=null;
    function resize(force=false){
      const r=stage.getBoundingClientRect(),density=Math.min(devicePixelRatio||1,coarse.matches?1.30:1.65);
      if(!force && r.width===width && r.height===height && density===lastDensity && lastCoarse===coarse.matches)return;
      width=r.width;height=r.height;lastDensity=density;lastCoarse=coarse.matches;
      if(width<2||height<2)return;
      for(const pin of pins){pin.width=pin.button.offsetWidth;pin.height=pin.button.offsetHeight;}
      cap=density;
      if(renderer&&!lost){
        renderer.setPixelRatio(cap);renderer.setSize(width,height,false);
        renderer.shadowMap.enabled=!coarse.matches;sun.castShadow=!coarse.matches;
        dustMaterial.uniforms.pointSize.value=cap*(coarse.matches?2.8:3.4);
      }
      dirty=true;render();
    }
    function advance(time) {
      if(!visible||document.hidden||locked||covered||lost||!renderer){lastTime=null;return;}
      const dt=lastTime===null?0:Math.max(0,time-lastTime);lastTime=time;
      if(!pointer&&!hoverKey&&!keyboardPin && dt>0){clock+=Math.min(dt,.085);dirty=true;}
      if(coarse.matches && cap>1.01 && dt>.033 && dt<.18)slow++;else slow=Math.max(0,slow-1);
      if(slow>20){cap=1;renderer.setPixelRatio(1);dustMaterial.uniforms.pointSize.value=2.8;slow=0;dirty=true;}
      if(dirty)render();
    }
    function release(){
      if(pointer!==null&&stage.hasPointerCapture?.(pointer))stage.releasePointerCapture(pointer);
      pointer=null;axis="";stage.classList.remove("dragging");
    }
    stage.addEventListener("pointerdown",e=>{
      if(!renderer||lost||locked||covered||pointer!==null||e.button!==0||!e.isPrimary||e.target.closest("button"))return;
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
        yaw=startYaw+dx*3.8/Math.max(160,width);pitch=limit(startPitch+dy*1.6/Math.max(160,height),-.30,.32);dirty=true;
      }
    });
    for(const type of ["pointerup","pointercancel","lostpointercapture"])
      window.addEventListener(type,e=>{if(e.pointerId===pointer)release();},{passive:true});
    stage.addEventListener("keydown",e=>{
      if(locked||covered||lost||!renderer||e.target!==stage||!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home"].includes(e.key))return;
      e.preventDefault();
      if(e.key==="ArrowLeft")yaw-=.17;
      if(e.key==="ArrowRight")yaw+=.17;
      if(e.key==="ArrowUp")pitch=limit(pitch-.09,-.30,.32);
      if(e.key==="ArrowDown")pitch=limit(pitch+.09,-.30,.32);
      if(e.key==="Home"){yaw=0;pitch=0;}
      dirty=true;
    });
    window.addEventListener("keydown",()=>{keyInput=true;},{capture:true});
    window.addEventListener("pointerdown",()=>{keyInput=false;keyboardPin=false;},{capture:true,passive:true});
    for(const p of pins) {
      p.button.addEventListener("click",()=>onStation(p.key,p.button));
      p.dot.addEventListener("click",()=>onStation(p.key,p.button));
      p.button.addEventListener("pointerenter",e=>{if(e.pointerType!=="touch")hoverKey=true;});
      p.button.addEventListener("pointerleave",()=>{hoverKey=false;});
      p.button.addEventListener("focus",()=>{keyboardPin=keyInput;});
      p.button.addEventListener("blur",()=>{keyboardPin=false;});
    }
    canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();lost=true;lastTime=null;useStill();release();render();});
    canvas.addEventListener("webglcontextrestored",()=>{lost=false;stage.dataset.surface="webgl";resize(true);});
    const viewport=new IntersectionObserver(entries=>{
      visible=entries[entries.length-1].isIntersecting;lastTime=null;
      if(visible && dirty)render();
    });
    viewport.observe(stage);
    const observer=new ResizeObserver(()=>resize());observer.observe(stage);
    createRenderer();resize();
    coarse.addEventListener("change",()=>resize(true));
    document.addEventListener("visibilitychange",()=>{lastTime=null;});
    return {
      advance,
      travel(value){if(locked||progress===value)return;progress=value;dirty=true;},
      pause(value){locked=value;lastTime=null;release();if(visible&&dirty)render();},
      cover(value){covered=value;lastTime=null;if(value)hoverKey=false;release();}
    };
  };
})();
