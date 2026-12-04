(function(){
  'use strict';
  const rad=Math.PI/180,viewer=document.getElementById('viewer'),surface=document.getElementById('viewSurface');
  const stack=document.getElementById('layers'),pins=document.getElementById('pins'),activity=document.getElementById('activity');
  const sceneData=window.__PANORAMAS__,course=window.__SCENARIO__;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const gate={name:'Enter the classroom',yaw:sceneData.campus.gateYaw,pitch:sceneData.campus.gatePitch};
  const scenes={},sceneButtons=Array.from(viewer.querySelectorAll('[data-view]'));
  let active=null,wanted='campus',generation=0,selected=0,raf=0,drag=null;
  let completed = [false, false, false];
  function imageFrom(src){
    return new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=src});
  }
  function makeGL(canvas,image) {
    const g = canvas.getContext('webgl', {alpha:false, antialias:true});
    if (!g) throw Error('WebGL unavailable');
    function shader(kind, src) {
      const s = g.createShader(kind); g.shaderSource(s, src); g.compileShader(s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw Error('Shader unavailable');
      return s;
    }
    const prog = g.createProgram();
    g.attachShader(prog, shader(g.VERTEX_SHADER,
      'attribute vec3 a;attribute vec2 uv;varying vec2 tex;uniform vec4 r;uniform vec2 scale;void main(){float f=a.x*r.y-a.z*r.x;float d=f*r.z+a.y*r.w;gl_Position=vec4((a.x*r.x+a.z*r.y)*scale.x,(a.y*r.z-f*r.w)*scale.y,d-0.02,d);tex=uv;}'));
    g.attachShader(prog, shader(g.FRAGMENT_SHADER,
      'precision mediump float;varying vec2 tex;uniform sampler2D pano;void main(){gl_FragColor=texture2D(pano,tex);}'));
    g.linkProgram(prog);
    if (!g.getProgramParameter(prog,g.LINK_STATUS)) throw Error('WebGL program unavailable');
    g.useProgram(prog);
    const verts = [], indices = [], cols = 96, rows = 48;
    for (let y=0; y<=rows; y++) {
      const lat = (.5-y/rows)*Math.PI;
      for (let x=0; x<=cols; x++) {
        const lon = (x/cols-.5)*2*Math.PI;
        verts.push(Math.cos(lat)*Math.sin(lon),Math.sin(lat),-Math.cos(lat)*Math.cos(lon),x/cols,y/rows);
        if (x<cols && y<rows) {
          const n=y*(cols+1)+x;
          indices.push(n,n+cols+1,n+1,n+1,n+cols+1,n+cols+2);
        }
      }
    }
    const buf=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,buf);g.bufferData(g.ARRAY_BUFFER,new Float32Array(verts),g.STATIC_DRAW);
    const ib=g.createBuffer();g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,ib);g.bufferData(g.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),g.STATIC_DRAW);
    for(const [name,size,offset] of [['a',3,0],['uv',2,12]]) {
      const loc=g.getAttribLocation(prog,name);g.enableVertexAttribArray(loc);g.vertexAttribPointer(loc,size,g.FLOAT,false,20,offset);
    }
    const texture=g.createTexture();g.bindTexture(g.TEXTURE_2D,texture);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.REPEAT);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
    g.texImage2D(g.TEXTURE_2D,0,g.RGB,g.RGB,g.UNSIGNED_BYTE,image);
    if(g.getError()!==g.NO_ERROR) throw Error('Panorama texture unavailable');
    const r=g.getUniformLocation(prog,'r'),s=g.getUniformLocation(prog,'scale');
    return function(w,h,d,yaw,pitch) {
      const ratio=Math.min(window.devicePixelRatio||1,2);
      const W=Math.max(1,Math.round(w*ratio)),H=Math.max(1,Math.round(h*ratio));
      if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
      g.viewport(0,0,W,H);g.uniform4f(r,Math.cos(yaw),Math.sin(yaw),Math.cos(pitch),Math.sin(pitch));
      g.uniform2f(s,2*d/w,2*d/h);g.drawElements(g.TRIANGLES,indices.length,g.UNSIGNED_SHORT,0);
    };
  }

  function makeCube(scene){
    const host=document.createElement('div'),cube=document.createElement('div');host.className='cubeHost';cube.className='cubeBox';host.append(cube);
    const orientations=['','rotateY(-90deg)','rotateY(180deg)','rotateY(90deg)','rotateX(-90deg)','rotateX(90deg)'];
    return Promise.all(['front','right','back','left','up','down'].map(side=>imageFrom('assets/pano/cube/'+scene.key+'/'+side+'.jpg'))).then(faces=>{
      faces.forEach((img,i)=>{img.alt='';img.draggable=false;img.style.transform=orientations[i]+' translateZ(-256px)';cube.append(img)});
      scene.layer.replaceChildren(host);scene.renderer='css3d';
      scene.draw=(w,h,d)=>{host.style.perspective=d+'px';cube.style.transform='translateZ('+d+'px) rotateX('+scene.pitch+'rad) rotateY('+scene.yaw+'rad)'};
    });
  }
  function flat(scene){
    scene.layer.replaceChildren();scene.layer.style.background='center / cover url("'+scene.spec.file+'")';
    scene.renderer='poster';scene.draw=()=>{};
  }
  function drawPhotograph(scene, w, h) {
    const photo = scene.image;
    // One scale is used for both axes and for the hotspot coordinates.
    const scale = Math.max(w * (scene.spec.minWidth || 1) / photo.naturalWidth, h / photo.naturalHeight);
    const width = photo.naturalWidth * scale, height = photo.naturalHeight * scale;
    const halfX = w / (2 * width), halfY = h / (2 * height);
    const bound = (value, half) => Math.max(half, Math.min(1 - half, value));
    scene.toX = bound(scene.toX, halfX);
    scene.toY = bound(scene.toY, halfY);
    const mix = reduced.matches ? 1 : 0.32;
    scene.x = bound(scene.x + (scene.toX - scene.x) * mix, halfX);
    scene.y = bound(scene.y + (scene.toY - scene.y) * mix, halfY);
    const left = w / 2 - scene.x * width, top = h / 2 - scene.y * height;
    photo.style.width = width + 'px';
    photo.style.transform = 'translate3d(' + left + 'px,' + top + 'px,0)';
    scene.photoWidth = width;
    scene.photoHeight = height;
    if (scene.board) {
      const bx = left + 0.75 * width;
      const by = Math.max(76, Math.min(h - 110, top + 0.22 * height));
      const ry = Math.max(-12, Math.min(2, -6 + (scene.x - 0.69) * 14));
      scene.board.hidden = bx < -140 || bx > w + 140;
      scene.board.style.left = bx + 'px';
      scene.board.style.top = by + 'px';
      scene.board.style.transform = `translate(-50%,-58%) perspective(900px) rotateY(${ry.toFixed(2)}deg) rotateX(2deg)`;
    }
    scene.stops.forEach((stop, i) => {
      const pin = pins.children[i];
      const x = left + stop.point[0] * width, y = top + stop.point[1] * height;
      pin.hidden = x < 23 || x > w - 23 || y < 23 || y > h - 23;
      pin.style.setProperty('--pin-left', x + 'px');
      pin.style.setProperty('--pin-right', (w - x) + 'px');
      pin.style.left = x + 'px';
      pin.style.top = y + 'px';
    });
    if (Math.abs(scene.toX - scene.x) * width + Math.abs(scene.toY - scene.y) * height > 0.15) request();
  }

  function initialise(scene){
    if(scene.ready)return scene.ready;
    scene.ready=(async()=>{
      if (scene.spec.projection === 'photograph') {
        try {
          const img = await imageFrom(scene.spec.file);
          await img.decode();
          img.className = 'scenePhoto';
          img.alt = scene.spec.alt;
          img.draggable = false;
          scene.layer.replaceChildren(img);
          if (scene.key === 'lesson') {
            const board = document.createElement('aside');
            board.className = 'classroom-3d-board';
            board.setAttribute('aria-hidden', 'true');
            const isG7 = Number(course.grade) === 7;
            const enSub = isG7
              ? 'How much / How many · Could I have…, please?'
              : 'Have you ever…? · Present Perfect · Since / For';
            const viSub = isG7
              ? 'Lượng từ & gọi món lịch sự tại gian hàng'
              : 'Thì Hiện tại hoàn thành & chia sẻ trải nghiệm';
            board.innerHTML =
              '<span class="board-tag">' + EnglishUI.html('English ' + course.grade + ' · Unit 5', 'Tiếng Anh ' + course.grade + ' · Unit 5') + '</span>' +
              '<strong>' + EnglishUI.escape(course.title) + '</strong>' +
              '<span class="board-sub">' + EnglishUI.html(enSub, viSub) + '</span>';
            scene.layer.append(board);
            scene.board = board;
          }
          scene.image = img;
          scene.renderer = 'photograph';
        } catch (_) {
          scene.renderer = 'poster';
          const notice = document.createElement('span');
          notice.className = 'photoNotice';
          EnglishUI.text(notice,'Choose a station on the exploration path.','Ảnh chưa tải được. Bạn vẫn có thể chọn trạm trong lộ trình.');
          scene.layer.replaceChildren(notice);
        }
        return scene;
      }
      try{
        const img=await imageFrom(scene.spec.uri),canvas=document.createElement('canvas');
        scene.draw=makeGL(canvas,img);scene.layer.append(canvas);scene.renderer='webgl';
        canvas.addEventListener('webglcontextlost',async event=>{
          event.preventDefault();scene.draw=()=>{};
          try{await makeCube(scene)}catch(_){flat(scene)}
          if(active===scene){viewer.dataset.renderer=scene.renderer;request()}
        });
      }catch(_){try{await makeCube(scene)}catch(_){flat(scene)}}
      return scene;
    })();
    return scene.ready;
  }
  for(const key of ['campus','lesson']){
    const layer=document.createElement('div');layer.className='panoLayer';layer.setAttribute('aria-hidden','true');stack.append(layer);
    const spec = sceneData[key], yaw = (spec.startYaw || 0) * rad;
    const [x, y] = spec.start || [0.5, 0.5];
    const entries = key === 'campus' ? [{id: 'entry', ...gate}] : course.stops;
    const stops = entries.map(p => spec.projection === 'photograph'
      ? {...p, point: spec.points[p.id]}
      : {...p, yaw: key === 'campus' ? p.yaw : p.yaw * spec.longitudeScale + spec.longitudeShift});
    scenes[key] = {key, spec, layer, stops, x, y, toX: x, toY: y, yaw, pitch: 0, targetYaw: yaw, targetPitch: 0, draw: () => {}};
  }
  function setCompleted(values) {
    completed=values.slice();
    if(active?.key!=='lesson')return;
    [...pins.children].forEach((b,i)=>{
      b.classList.toggle('completed',!!completed[i]);
      b.querySelector('.pinDot').textContent=completed[i]?'✓':String(i+1).padStart(2,'0');
      b.setAttribute('aria-label','Station '+(i+1)+' · '+active.stops[i].name+(completed[i]?' · Complete':''));
    });
  }
  function makePins(scene){
    pins.replaceChildren();
    scene.stops.forEach((stop,i)=>{
      const b=document.createElement('button'),dot=document.createElement('span'),label=document.createElement('span');
      const entry=scene.key==='campus';b.className='pin'+(entry?' entryPin':selected===i?' on':'');
      dot.className='pinDot';dot.textContent=entry?'→':String(i+1).padStart(2,'0');
      label.className='pinLabel';label.textContent=stop.name;b.setAttribute('aria-label',entry?'Enter the classroom':'Open station '+(i+1)+' · '+stop.name);
      b.append(dot,label);pins.append(b);
      b.onclick=()=>{if(entry){activate('lesson',true)}else window.CourtyardLesson.open(i,true)};
    });
    setCompleted(completed);
  }
  function setLessonVisible(visible){
    activity.hidden=!visible;
    if(!visible){
      const media=activity.querySelector('audio, video');if(media)media.pause();
      const toggle=activity.querySelector('.clockActions .action');if(toggle?.dataset.mode==='pause')toggle.click();
    }
  }
  async function activate(key,focus){
    const token=++generation;wanted=key;
    setLessonVisible(key==='lesson');
    sceneButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===key)));
    viewer.setAttribute('aria-busy','true');
    const next=await initialise(scenes[key]);
    if(token!==generation)return;
    const before=active;active=next;
    if(before!==next){
      if(before){
        before.layer.classList.remove('current');before.layer.classList.add('outgoing');
        const oldLayer=before.layer;
        setTimeout(()=>{if(oldLayer.classList.contains('outgoing')&&active!==before)oldLayer.classList.remove('outgoing');},520);
      }
      next.layer.classList.remove('outgoing');next.layer.getBoundingClientRect();makePins(next);
    }
    viewer.dataset.scene=key;viewer.dataset.renderer=next.renderer;viewer.setAttribute('aria-label',next.spec.title);
    const campus=key==='campus';
    const title=campus?'School courtyard':'Classroom · '+course.title;
    viewer.setAttribute('aria-label',title);
    EnglishUI.text(viewer.querySelector('.sceneName'),title,next.spec.title);
    EnglishUI.text(document.getElementById('sceneHint'),campus?'Select the arrow to enter.':'Choose a station on the photo.',campus?'Chọn mũi tên để vào bài học.':'Chọn một điểm trên ảnh để mở trạm.');
    frame();next.layer.classList.add('current');viewer.setAttribute('aria-busy','false');
    if(focus)surface.focus({preventScroll:true});
    if(key==='campus')initialise(scenes.lesson);
  }
  function frame(){
    if(raf)cancelAnimationFrame(raf);raf=0;
    const s=active;if(!s)return;
    const w=surface.clientWidth,h=surface.clientHeight;if(!w||!h)return;
    if (s.image) { drawPhotograph(s, w, h); return; }
    const mix=reduced.matches?1:.27;s.yaw+=(s.targetYaw-s.yaw)*mix;s.pitch+=(s.targetPitch-s.pitch)*mix;
    const d=Math.min(w*.54,h*1.30);s.draw(w,h,d,s.yaw,s.pitch);
    s.stops.forEach((p,i)=>{
      const rel=p.yaw*rad-s.yaw,lat=p.pitch*rad,f=Math.cos(lat)*Math.cos(rel),depth=f*Math.cos(s.pitch)+Math.sin(lat)*Math.sin(s.pitch);
      const isFlat=s.renderer==='poster',x=isFlat?w*(i+1)/(s.stops.length+1):w/2+d*Math.cos(lat)*Math.sin(rel)/depth;
      const y=isFlat?h*.5:h/2-d*(Math.sin(lat)*Math.cos(s.pitch)-f*Math.sin(s.pitch))/depth;
      const b=pins.children[i];if(!b)return;b.hidden=!isFlat&&(depth<=0||x<22||x>w-22||y<24||y>h-25);
      b.style.left=x+'px';b.style.top=y+'px';
    });
    if(Math.abs(s.targetYaw-s.yaw)+Math.abs(s.targetPitch-s.pitch)>.000002)request();
  }
  function request(){if(!raf)raf=requestAnimationFrame(frame)}
  function shift(dx,dy){
    if(!active)return;
    if (active.image) {
      const factor = surface.clientWidth / 1.6;
      active.toX += dx * factor / active.photoWidth;
      active.toY -= dy * factor / active.photoHeight;
      request();
      return;
    }
    active.targetYaw+=dx;active.targetPitch=Math.max(-72*rad,Math.min(72*rad,active.targetPitch+dy));request()}
  function aim(s,angle){const diff=angle-s.targetYaw;s.targetYaw+=Math.atan2(Math.sin(diff),Math.cos(diff));s.targetPitch=0;request()}
  function select(index,focus){
    selected=index;
    if (focus) {
      const scene = scenes.lesson, stop = scene.stops[index];
      if (stop.point) { [scene.toX, scene.toY] = stop.point; request(); }
      else aim(scene, stop.yaw * rad);
      if (wanted !== 'lesson') activate('lesson', false);
    }
    if(active===scenes.lesson)Array.from(pins.children).forEach((b,i)=>b.classList.toggle('on',i===index));
  }
  surface.addEventListener('pointerdown',e=>{if(e.button!==0||drag||e.target.closest('button'))return;stack.style.transform='';drag={id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp,vx:0,vy:0};surface.setPointerCapture(e.pointerId);surface.classList.add('dragging')});
  surface.addEventListener('pointermove',e=>{
    if(!drag&&!reduced.matches&&e.pointerType!=='touch'){
      const rect=surface.getBoundingClientRect();
      if(rect.width&&rect.height){
        const nx=((e.clientX-rect.left)/rect.width-0.5)*2,ny=((e.clientY-rect.top)/rect.height-0.5)*2;
        stack.style.transform=`perspective(1200px) rotateX(${(-ny*1.8).toFixed(2)}deg) rotateY(${(nx*2.2).toFixed(2)}deg) scale(1.012)`;
      }
    }
    if(!drag||drag.id!==e.pointerId)return;const k=1.6/surface.clientWidth,dx=(drag.x-e.clientX)*k,dy=(e.clientY-drag.y)*k;
    const dt=Math.max(8,e.timeStamp-drag.t);drag.vx=.5*drag.vx+.5*dx/dt;drag.vy=.5*drag.vy+.5*dy/dt;
    shift(dx,dy);drag.x=e.clientX;drag.y=e.clientY;drag.t=e.timeStamp});
  surface.addEventListener('pointerleave',()=>{if(!drag)stack.style.transform='';});
  function release(e){if(drag&&drag.id===e.pointerId){
    if(e.type==='pointerup' && active?.image && !reduced.matches && e.timeStamp-drag.t<90){
      const glide=v=>Math.max(-.17,Math.min(.17,v*70));shift(glide(drag.vx),glide(drag.vy));
    }
    drag=null;surface.classList.remove('dragging')}}
  for(const event of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(event,release);
  surface.addEventListener('keydown',e=>{
    const delta={ArrowLeft:[-.16,0],ArrowRight:[.16,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]}[e.key];
    if(delta){e.preventDefault();shift(...delta)}
    if (active && (e.key === 'Home' || e.key === 'End')) {
      e.preventDefault();
      if (active.image) {
        [active.toX, active.toY] = e.key === 'Home' ? active.spec.start : [1, active.spec.start[1]];
        request();
      } else aim(active, e.key === 'Home' ? active.spec.startYaw * rad : Math.PI);
    }
  });
  document.getElementById('turnLeft').onclick=()=>shift(-.29,0);document.getElementById('turnRight').onclick=()=>shift(.29,0);
  function expand(on){
    viewer.classList.toggle('large',on);document.body.style.overflow=on?'hidden':'';
    const b=document.getElementById('expand');b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',on?'Exit expanded view':'Expand panorama');request();
  }
  document.getElementById('expand').onclick=()=>expand(!viewer.classList.contains('large'));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&viewer.classList.contains('large'))expand(false)});
  sceneButtons.forEach(b=>b.onclick=()=>activate(b.dataset.view,false));
  window.Pano={select,setCompleted,collapse:()=>expand(false)};
  if(window.ResizeObserver)new ResizeObserver(request).observe(surface);
  window.addEventListener('resize',request);activate('campus',false);
})();
