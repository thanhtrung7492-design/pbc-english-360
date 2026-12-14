(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const stage = $('viewer'), surface = $('viewSurface'), canvas = $('panorama-canvas'), pins = $('pins');
  const art = UnitBoards, lesson = window.__SCENARIO__, copy = StationCopy[lesson.grade];
  const stops = lesson.stops, wall = stops.findIndex(s => s.id === lesson.wallId);
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const smooth = x => { x = clamp(x, 0, 1); return x*x*(3-2*x); };
  const moving = () => !SchoolRoom.reduced && !document.hidden;
  let inView=true, slowFrames=0, fovLift=0;
  const depth={x:0,y:0,toX:0,toY:0};
  const root=document.documentElement;
  const theme=()=>current==='campus'?'sun':lesson.grade===7?'food':'sea';
  function arrive(title) {
    if(title)stage.querySelector('.sceneName').textContent=title;
    window.dispatchEvent(new CustomEvent('craft:arrive',{detail:{palette:theme()}}));
  }
  let atlas;
  const scenes = {}, overlays = ['left','middle','right'];
  const stationLabels = lesson.grade === 7
    ? [['Food counter', 'Quầy thức ăn'], ['Food stall', 'Gian hàng ẩm thực'], ['Role-play', 'Đóng vai']]
    : [['Apology', 'Xin lỗi'], ['Stories', 'Chuyện kể'], ['Interview', 'Phỏng vấn']];
  const subject=art.info(lesson.grade);
  const labels=['Phan Boi Chau Secondary School · English · Grade '+lesson.grade,
    'Unit 5. '+subject.title+' · '+subject.vn,'Three stations. Select the door to enter.'];
  const goals=subject.goals.map(([en,vi])=>en+' · '+vi);
  const withVI=()=>document.documentElement.dataset.vi!=='off';
  let renderer, material, world, camera, current = 'campus', frame = 0, wake = 0, epoch = 0;
  let width = 1, height = 1, ready = false, dirty = true, done = [false,false,false];
  let drag = null, aim = null, drift = null, trip = null, board, markers = [], sceneMix = 1;
  let slide = 0, fade = 0, lastDraw = 0, pinDirty = true;
  const tour = $('tourBtn'), goalsBtn = document.createElement('button');
  goalsBtn.type='button'; goalsBtn.className='camera-tour board-view'; goalsBtn.hidden=true;
  tour.after(goalsBtn);

  // The guided route shares the manual camera, the scene manifest and the render loop.
  const autoButton = document.createElement('button');
  autoButton.type = 'button';
  autoButton.id = 'autoTourBtn';
  autoButton.disabled = true;
  autoButton.setAttribute('aria-pressed', 'false');
  tour.before(autoButton);
  paintControl(autoButton, 'Auto', 'Tự động', 'craft-play');
  setIntroCaption(false);

  const tourStatus = document.createElement('p');
  tourStatus.id = 'autoTourStatus';
  tourStatus.setAttribute('role', 'status');
  tourStatus.hidden = true;
  $('sceneHint').after(tourStatus);
  let guided = null;
  let dwellTimer = 0;

  function setIntroCaption(playing) {
    paintControl(tour, playing ? 'Skip intro' : 'Replay intro', playing ? 'Bỏ qua mở đầu' : 'Xem lại mở đầu', 'i-route');
  }

  function guidedMeta() {
    if (!guided) return null;
    return {
      stepKey: guided.key,
      station: typeof guided.index === 'number' && guided.index >= 0 ? guided.index : null,
      phase: guided.phase,
      en: guided.en,
      vi: guided.vi
    };
  }

  function sync25D() {
    if (!ready || !window.Pano25D) return;
    const s = scenes[current];
    if(!s?.info||(!renderer&&!s.flat))return;
    window.Pano25D.sync({
      scene: current,
      view: s,
      width,
      height,
      compact: compact(),
      done,
      grade: lesson.grade,
      reduced: SchoolRoom.reduced,
      dragging: surface.classList.contains('dragging'),
      guided: guidedMeta(),
      project: (u, v) => project(s, u, v),
      suppressClick: () => suppressClick,
      onStopAuto: stopGuidedTour,
      onEnterClass: () => activate('lesson'),
      onOpenStation: i => window.CourtyardLesson?.open(i, true)
    });
    layoutRoomControls(s);
  }

  // Desktop uses one shared elevation for both classroom panoramas. Units are
  // pixels of the source board; the contact line and cutouts scale with it.
  const platforms={
    '9/4':{extra:411,left:655,right:2535,stations:[1100,1638,2265],wall:[1145,1268]},
    '9/6':{extra:449,left:4740,right:6580,stations:[5380,5850,6350],wall:[1149,1245]}
  };
  const showCast=()=>width>1100&&width/height>=1.52&&height>=560;
  // Open up the space between the board and the first row for the standing guides.
  // Resample the blank wall and the visible strip of floor, never the board or desk tops.
  // The source, the compact layout and the close-up continue to use the original photos.
  function stageSurface(s){
    const {w,h,surface:image,info}=s, four=info.room==='9/4';
    const {left,right,extra,wall}=platforms[info.room];
    const surface=document.createElement('canvas');
    surface.width=w;surface.height=h+extra;
    const ctx=surface.getContext('2d');
    function strip(x,y,end,top,bottom){
      if(end>y)ctx.drawImage(image,x,y,1,end-y,x,top,1,bottom-top);
    }
    for(let x=0;x<w;x++){
      const t=smooth(clamp((x-left)/245,0,1))*smooth(clamp((right+240-x)/240,0,1));
      const a=Math.round(t*wall[0]+(1-t)*960);
      const b=Math.round(t*wall[1]+(1-t)*1245);
      const d=x-(four?1570:5630);
      const floor=Math.round((four?1407:1393)-(four?.00008:.00009)*d*d),span=10;
      const lift=floor>b?Math.round(t*(extra-287)):0;
      const step=extra-lift;
      strip(x,0,a,0,a);
      strip(x,a,b,a,b+step);
      if(lift){
        strip(x,b,floor,b+step,floor+step);
        strip(x,floor,floor+span,floor+step,floor+span+extra);
        strip(x,floor+span,h,floor+span+extra,h+extra);
      }else strip(x,b,h,b+extra,h+extra);
    }
    return surface;
  }
  function framePlatform(s){
    const {info,w,h}=s;
    const boardSpan=info.board[2][1]-info.board[0][1];
    const scale=height*(195/900)/boardSpan;
    const centre=info.start[0], boardMid=info.start[1]*h;
    const focus=height*780/900;
    const arc=scale*w/focus;
    const minSide=Math.min(centre,1-centre);
    const half=Math.atan(width/(2*focus));
    const lensArc=Math.max(arc,half/minSide);
    const margin=half/lensArc;
    s.cx=clamp(s.cx,margin,1-margin);
    s.lensX=clamp(s.cx+depth.x*.00094,margin,1-margin);
    s.lensY=(boardMid+height*(.5-326/900)/scale)/s.stageHeight+depth.y*.00135;
    s.platform={scale,focus,arc:lensArc,boardMid,boardSpan};
    s.tan=height/(2*focus);
  }
  function layoutRoomGuides(s){
    const {scale,boardSpan,boardMid}=s.platform;
    const boardHeight=boardSpan*scale;
    const h=boardHeight*(249/195), half=.16*h;
    const base=stage.getBoundingClientRect();
    const dock=stage.querySelector('.spatial-dock').getBoundingClientRect();
    const line=project(s,s.info.start[0],boardMid/s.h)[1]+boardHeight*(362/195);
    const row=dock.top-base.top-33;
    const anchors=platforms[s.info.room].stations;
    const actors=stage.querySelectorAll('.npc25d-actor');
    const occupied=[], feet=[];
    for(const el of actors){
      if(el.dataset.character==='girl'&&!el.style.getPropertyValue('--point-pose'))
        el.style.setProperty('--point-pose','url("'+window.StudentGuide25D.poses.girl_point+'")');
      const i=markers.findIndex(pin=>pin.dataset.point===el.dataset.npcId);
      if(i<0)continue;
      // A reduced-motion jump can create the actors after the pin observer has run.
      el.toggleAttribute('data-lit',$('stops').children[i]?.getAttribute('aria-current')==='step');
      const [x,,front]=project(s,anchors[i]/s.w,boardMid/s.h);
      el.hidden=!front||x+half<0||x-half>width;
      if(el.hidden)continue;
      el.style.width=2*half+'px';el.style.height=h+'px';
      el.style.transform='translate3d('+(x-half)+'px,'+(line-h)+'px,0)';
      occupied.push([x-.37*h,x+.37*h]);
      feet.push(x);
    }
    // The board button sits beside the group, never on a face or extended hand.
    if(!board.hidden){
      const cap=board.lastElementChild;
      const edge=board.children[1].getBoundingClientRect().right-base.left;
      const choices=[edge+50,...occupied.flatMap(([l,r])=>[r+50,l-50]),58,width-58];
      const x=choices.find(x=>x>50&&x<width-50&&occupied.every(([l,r])=>x<l-44||x>r+44));
      cap.hidden=x===undefined;
      if(!cap.hidden)cap.style.transform='translate3d('+x+'px,'+(line-.83*h)+'px,0) translate(-50%,-50%)';
    }
    markers.forEach((pin,i)=>{
      pin.hidden=false;
      let x=width*[.18,.5,.82][i];
      if(row-25<line+8){
        const clearance=half+75;
        const slots=[x,...feet.flatMap(p=>[p-clearance,p+clearance]),78,width-78];
        const free=slots.filter(a=>a>=76&&a<=width-76&&feet.every(p=>Math.abs(a-p)>=clearance-1));
        x=free.sort((a,b)=>Math.abs(a-x)-Math.abs(b-x))[0]??x;
      }
      pin.style.transform='translate3d('+(x-66)+'px,'+(row-25)+'px,0)';
    });
  }

  // Keep all four targets usable when the actor layout cannot fit below the board.
  function layoutRoomControls(s){
    if(!s.info.room||!board||markers.length!==3){delete stage.dataset.pinLayout;return}
    const short=height<560 && width>=640 && width/height>=1.72;
    if(s.platform){delete stage.dataset.pinLayout;layoutRoomGuides(s);return}
    stage.dataset.pinLayout=short?'sides':'stack';
    const cap=board.lastElementChild;
    const place=(btn,x,y)=>{
      btn.hidden=false;
      btn.style.transform='translate3d('+x.toFixed(1)+'px,'+y.toFixed(1)+'px,0) translate(-50%,-50%)';
    };
    if(short){
      const mid=height/2, inset=width<=760?65:83;
      if(!board.hidden)place(cap,inset,mid-28);
      place(markers[0],inset,mid+32);
      place(markers[1],width-inset,mid-28);
      place(markers[2],width-inset,mid+32);
    }else{
      const base=stage.getBoundingClientRect();
      const dock=stage.querySelector('.spatial-dock').getBoundingClientRect();
      const y=Math.min(height-38,dock.top-base.top-42);
      if(!board.hidden){
        const r=board.children[1].getBoundingClientRect();
        const below=r.bottom-base.top+30, above=r.top-base.top-30;
        place(cap,width/2,below>y-58?above:Math.min(y-58,Math.max(height*.64,below)));
      }
      markers.forEach((pin,i)=>place(pin,width/2+(i-1)*Math.min(150,(width-10)/3),y));
    }
  }

  function showStop(step) {
    const campus = step === 'entry';
    const isBoard = step === 'board';
    const index = typeof step === 'number' ? step : -1;
    const scene = scenes[current];
    const point = campus ? scene.info.points.entry : (isBoard ? (scene.info.room?home(scene):[.785, .505]) : scene.info.points[stops[index].id]);
    const en = campus ? 'Classroom door' : (isBoard ? 'Chalkboard & Goals' : stops[index].name);
    const vi = campus ? 'Cửa lớp học' : (isBoard ? 'Bảng xanh & mục tiêu' : copy.names[index]);
    guided.key = isBoard ? 'board' : (campus ? 'entry' : stops[index].id);
    guided.index = index;
    guided.en = campus ? 'Welcome! Let’s enter the classroom.' : (isBoard ? 'Check the board & '+goals.length+' goals.' : en);
    guided.vi = campus ? 'Chào bạn! Cùng vào lớp học nhé.' : (isBoard ? 'Xem bảng xanh & '+goals.length+' mục tiêu bài học.' : vi);
    guided.phase = 'travel';
    stage.dataset.tourPhase = 'travel';
    stage.dataset.tourStation = guided.key;
    for (const pin of markers) {
      pin.classList.toggle('tour-target', pin.dataset.point === stage.dataset.tourStation);
    }
    [...$('stops').children].forEach((button, i) => button.classList.toggle('tour-target', i === index));
    const count = index >= 0 ? (index + 1) + '/' + stops.length + ' · ' : 'Auto · ';
    tourStatus.replaceChildren(makeCaption(count + en, vi));
    // Match the projection limits so the camera never spends a hold easing past an edge.
    const edge = Math.min(.5, Math.atan(.482 * scene.viewRise * scene.zoom * width / height) / scene.arc);
    const top = Math.min(.5, .482 * scene.zoom);
    moveTo(clamp(point[0], edge, 1 - edge), clamp(point[1], top, 1 - top), campus ? 1500 : (isBoard ? 1850 : 2100));
  }

  function updateGuidedTour() {
    if (!guided || waiting.size || trip || drift || drag?.started) return;
    if (guided.phase === 'enter') { showStop('board'); return; }
    if (guided.phase !== 'travel') return;
    guided.phase = 'hold';
    arrive(guided.key==='entry'?'School courtyard':guided.index>=0?stops[guided.index].name:'Chalkboard & goals');
    stage.dataset.tourPhase = 'hold';
    sync25D();
    const run = guided;
    const waitMs = window.__courtyardMuted ? 2400 : 3800;
    dwellTimer = setTimeout(() => {
      dwellTimer = 0;
      if (guided !== run) return;
      if (run.key === 'entry') {
        run.phase = 'enter';
        stage.dataset.tourPhase = 'enter';
        activate('lesson');
      } else if (run.key === 'board') {
        showStop(0);
      } else if (run.index + 1 < stops.length) {
        showStop(run.index + 1);
      } else {
        stopGuidedTour();
      }
    }, waitMs);
  }

  function stopGuidedTour() {
    if (!guided) return;
    guided = null;
    window.Pano25D?.stop();
    clearTimeout(dwellTimer);
    dwellTimer = 0;
    stopIntro();
    aim = null;
    if (trip) {
      // On a mid-fade takeover, retain the panorama that is actually dominant.
      const visible = sceneMix < .5 ? trip.from.key : current;
      finishTrip();
      if (visible !== current) { current = visible; sceneUI(); makePins(); }
    }
    for (const el of stage.querySelectorAll('.tour-target')) el.classList.remove('tour-target');
    delete stage.dataset.tourStation;
    delete stage.dataset.tourPhase;
    autoButton.setAttribute('aria-pressed', 'false');
    tourStatus.hidden = true;
    tourStatus.replaceChildren();
    pinDirty = true;
    sync25D();
    request();
  }

  autoButton.addEventListener('click', () => {
    if (guided) { stopGuidedTour(); return; }
    if (!ready || document.hidden || inBackground()) return;
    finishTrip();
    stopIntro();
    aim = null;
    drag = null;
    guided = {key: current === 'campus' ? 'entry' : 'board', index: -1, phase: 'travel', en: '', vi: ''};
    tourStatus.hidden = false;
    autoButton.setAttribute('aria-pressed', 'true');
    showStop(current === 'campus' ? 'entry' : 'board');
  });
  function takeOver(event) {
    if (!guided) return;
    if(surface.contains(event.target) && !event.target.closest('button,a,input,summary') &&
       (!['keydown'].includes(event.type) || ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)))return;
    const onToggle = autoButton.contains(event.target);
    if (onToggle && (event.type === 'pointerdown' || event.type === 'click' || event.type === 'focusin' ||
        (event.type === 'keydown' && (event.key === 'Enter' || event.key === ' ')))) return;
    stopGuidedTour();
  }
  for (const name of ['pointerdown', 'click', 'keydown', 'focusin', 'wheel']) {
    document.addEventListener(name, takeOver, {capture:true, passive:true});
  }
  window.addEventListener('pagehide', stopGuidedTour);

  atlas=art.create(lesson.grade,withVI());
  // A texture enters memory only when that room is requested. Classic scripts
  // avoid the opaque-origin fetch restriction when opened directly from disk.
  const inline=window.__INLINE_TEXTURES__ ||= {};
  const initial=new URLSearchParams(location.search);
  for(const [key,info] of Object.entries(window.__PANORAMAS__)){
    const image=new Image();
    image.alt=info.alt;image.draggable=false;image.className='tour-photo';
    scenes[key]={key:info.room?'lesson':key,info,image,arc:info.arcDeg*Math.PI/180,cx:info.start[0],cy:info.start[1],zoom:1};
  }
  const waiting=new Set();
  function pull(path){
    return new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=path;script.onload=resolve;script.onerror=()=>reject(Error('Missing local scene'));
      document.head.appendChild(script);
    })
  }
  function loadScene(s){
    if(s.task)return s.task;
    waiting.add(s);stage.setAttribute('aria-busy','true');
    s.task=(async()=>{
      const {info,image,key}=s, name=info.file.split('/').pop();
      const script=key==='campus'?'v6_5/campus-only.js':info.room?'v6_6/'+name+'.js':'v5_2/room-texture.js';
      if(!inline[name])await pull('../../assets/'+script);
      image.src=inline[name];await image.decode();
      s.w=image.naturalWidth;s.h=image.naturalHeight;
      s.roomPixels=info.room?4096*s.h/s.w:key==='lesson'?1:0;
      s.rise=s.arc*s.h/s.w;s.viewRise=s.arc*(info.photoHeight||s.h)/s.w;
      s.surface=info.room?await classroomSurface(s,name):SchoolSurfaces.prepare(image,key==='lesson');
      if(ready){
        if(renderer){
          s.tex=texture(s.surface);
          if(info.room){
            stage.dataset.roomAnisotropy=String(s.tex.anisotropy);
          }
          await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
        }else startFlat()
      }
      return s;
    })().catch(e=>{
      s.task=null;$('sceneHint').textContent='Không mở được cảnh. Hãy kiểm tra bộ học liệu ngoại tuyến.';
      throw e;
    }).finally(()=>{
      waiting.delete(s);if(!waiting.size)stage.removeAttribute('aria-busy');request()
    });
    return s.task;
  }
  const first=(initial.get('view')==='lesson'||initial.has('station'))?
    (initial.get('room')==='9/6'&&scenes.annex?scenes.annex:scenes.lesson):scenes.campus;
  const pending=[loadScene(first)];
  let selection=0;
  const compact = () => width/height < .84;
  function home(s) {
    return compact() ? s.info.phoneStart : s.info.start;
  }
  function resetView(s) {
    [s.cx,s.cy]=home(s);
    s.zoom=s.info.room ? .91 : s.key==='lesson' && !compact() ? 1.022 : 1;
  }

  // Top-left photo coordinates are shared by the cylinder, its displays and all input targets.
  // The atlas contains three 256x154 LED frames, a 920x310 lesson and a checked whiteboard.
  const shader = `precision highp float;
    varying vec2 screenUV;
    uniform sampler2D aMap,bMap,artMap;
    uniform vec4 aFrame,bFrame;
    uniform vec2 platformRise,eye;
    uniform float travel,flight,push;
    uniform vec3 ticks;
    uniform float aspect,blend,aRoom,bRoom,page,fade;
    uniform float seconds,motion;
    float oval(vec2 p,vec2 center,vec2 radius){
      vec2 q=(p-center)/radius;
      return 1.-smoothstep(.18,1.,dot(q,q));
    }
    // All masks live on the panorama. The flag's hoist, the pole, roof, signs and trunks stay fixed.
    vec2 breeze(vec2 p){
      float t=seconds;
      vec2 shift=vec2(0.);
      if(p.y<410.){
        float leaf=max(max(oval(p,vec2(550.,193.),vec2(160.,158.)),oval(p,vec2(827.,90.),vec2(141.,147.))),
                       max(oval(p,vec2(1510.,86.),vec2(171.,195.)),oval(p,vec2(1750.,65.),vec2(176.,174.))));
        leaf=max(leaf,max(oval(p,vec2(138.,71.),vec2(161.,141.)),oval(p,vec2(307.,55.),vec2(185.,135.))));
        leaf=max(leaf,max(oval(p,vec2(673.,299.),vec2(105.,114.)),oval(p,vec2(869.,297.),vec2(78.,100.))));
        leaf=max(leaf,max(oval(p,vec2(2110.,78.),vec2(226.,190.)),oval(p,vec2(2575.,30.),vec2(178.,132.))));
        leaf=max(leaf,max(oval(p,vec2(3060.,143.),vec2(133.,187.)),oval(p,vec2(3815.,36.),vec2(185.,162.))));
        if(leaf>.001){
          float phase=.009*p.x+.004*p.y;
          float swing=sin(1.22*t+phase)+.44*sin(2.09*t+phase*1.3);
          float rustle=sin(.066*p.y+.029*p.x+2.41*t)*sin(.048*p.x-.013*p.y-1.74*t);
          shift=leaf*vec2(2.52*swing+1.06*rustle,1.24*sin(t*1.49+phase)+.76*rustle);
        }
        if(p.x>1072. && p.x<1126. && p.y<170.){
          float along=smoothstep(32.,138.,p.y),loose=1.-exp(-.047*max(0.,1124.7-p.x));
          float cloth=along*loose*smoothstep(1072.,1097.,p.x)*(1.-smoothstep(158.,169.,p.y));
          float wave=sin(3.26*t-p.y*.066)+.42*sin(4.7*t-p.y*.097);
          shift=vec2(6.5+6.1*wave,-2.65*wave+1.6*sin(t*2.24))*cloth;
        }
      }
      return shift;
    }
    vec3 yardLight(vec3 col,vec2 p) {
      float t=seconds;
      if(p.y<232.){
        // Slow wind carries diffuse cloud bands across open sky, without displacing the aerial or pole.
        vec2 q=vec2(p.x-12.*t,p.y);
        float clear=smoothstep(.69,.88,min(col.b,col.g))*smoothstep(.65,.84,col.r);
        float sky=clear*(1.-smoothstep(180.,234.,p.y))*smoothstep(16.,55.,abs(p.x-1126.));
        float wisps=.5+.25*sin(q.x*.014+q.y*.028+.74*sin(q.x*.018-q.y*.014))
                       +.25*sin(q.y*.057+q.x*.009+.8*sin(q.x*.026+q.y*.012));
        col+=sky*(smoothstep(.12,.92,wisps)-.45)*vec3(.092,.065,.039);
      }
      // Outside the lettering, warm pools of light move at the same slow wind frequency.
      if(p.y>748.||p.y<244.){
        vec2 q=p+vec2(37.*sin(t*.53),14.*sin(t*.74));
        float sun=oval(q,vec2(1340.,95.),vec2(327.,203.))+.85*oval(q,vec2(873.,884.),vec2(511.,124.))
                 +.7*oval(q,vec2(1670.,830.),vec2(365.,78.));
        float shade=.65+.2*sin(.74*t+q.x*.019+q.y*.034)+.15*sin(1.17*t+q.y*.1-q.x*.01);
        col+=vec3(.102,.071,.024)*sun*shade*max(smoothstep(748.,797.,p.y),1.-smoothstep(195.,244.,p.y));
      }
      return col;
    }
    vec3 windowLight(vec3 col,vec2 p){
      float t=seconds;
      if(p.y<163.)return col;
      float boards=(1.-smoothstep(493.,555.,p.y))*smoothstep(2620.,2710.,p.x)*(1.-smoothstep(3600.,3680.,p.x));
      // Converging shafts enter from the windows on the left. Use independent cells so
      // motes never follow the camera, flicker at a cell edge or become square sprites.
      float nearLeft=oval(p,vec2(2405.,490.),vec2(405.,405.));
      float nearRight=oval(p,vec2(3732.,526.),vec2(267.,374.));
      float floorLight=oval(p,vec2(3040.,719.),vec2(909.,196.));
      float mid=oval(p,vec2(1640.,451.),vec2(721.,405.));
      float amount=max(max(nearLeft,nearRight),max(floorLight,mid)) * smoothstep(164.,262.,p.y)*(1.-boards);
      if(amount<.0001)return col;
      float u=p.x+mix(-.63,.67,smoothstep(3140.,3480.,p.x))*p.y+18.*sin(.41*t+.007*p.y);
      float shaft=sin(.031*u+.64*sin(.006*u+.3*t));
      float sun=(.24+.4*smoothstep(-.68,.88,shaft)+.23*smoothstep(.12,.93,sin(.011*u+.41*t)));
      col+=amount*vec3(.127,.088,.038)*sun;
      vec2 z=(p+vec2(-3.7*t,6.2*t))/vec2(69.,61.),cell=floor(z);
      vec3 k=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
      k+=dot(k,k.yzx+33.33);
      vec3 r=fract((k.xxy+k.yzz)*k.zyx);
      vec2 d=(fract(z)-(.21+.58*r.xy)-.11*sin(vec2(t*.82,t*.58)+r.yx*6.28))*vec2(69.,61.);
      float r2=dot(d,d)/(.78+2.58*r.z);
      float spot=(1.-smoothstep(.0,1.25,r2))+.19*(1.-smoothstep(.3,7.,r2));
      return col+spot*amount*(.137+.111*sin(t*1.37+6.28*r.x))*vec3(1.,.91,.61);
    }
    // Window coordinates are relative to the photographed board, in half-board widths.
// Exclude the whole board column above its lower edge, including during an orbit.
vec3 classroomSun(vec3 base,vec2 uv,float room,float rise){
  bool four=room>950.;
  vec2 center=four?vec2(1673.5,875.5):vec2(5848.,873.5);
  float rows=room*2.;
  if(rise>0.)rows+=four?411.:449.;
  float dx=(uv.x*8192.-center.x)/(four?755.5:708.);
  float dy=(uv.y*rows-center.y)/(four?483.:475.);
  float side=abs(dx);
  float mask=max(smoothstep(1.02,1.24,side),smoothstep(.58,1.5,dy));
  if(mask<.001||side>3.9)return base;
  float t=seconds*.32;
  float v=side+.51*dy+.018*sin(t)+eye.x*.017;
  float pool=(1.-smoothstep(.16,.89,abs(v-1.88)))*smoothstep(-1.75,-.48,dy);
  float slats=.6+.3*smoothstep(-.6,.8,sin(v*19.+.6))+.1*sin(v*46.);
  float weight=mask*pool*slats*(dx<0.?1.:.70);
  float floorGlow=oval(vec2(dx,dy),vec2(-.66,1.99),vec2(1.54,.44));
  vec3 sun=vec3(1.,.838,.54)*(.14*weight+.06*floorGlow);
  return base+sun*(1.-base*.78);
}
vec4 atlas(vec2 p){return texture2D(artMap,p/vec2(920.,744.),-.42);}
    // A small, bounded detail pass at the source texel spacing. The board
    // and its raised floor use different textures with different heights.
    vec3 lessonSample(sampler2D tex,vec2 uv){
      vec2 d=1./vec2(textureSize(tex,0));
      vec3 c=texture2D(tex,uv,-.35).rgb;
      vec3 mean=.25*(texture2D(tex,uv+vec2(d.x,0.),-.35).rgb+
                     texture2D(tex,uv-vec2(d.x,0.),-.35).rgb+
                     texture2D(tex,uv+vec2(0.,d.y),-.35).rgb+
                     texture2D(tex,uv-vec2(0.,d.y),-.35).rgb);
      return clamp(c+clamp(.56*(c-mean),vec3(-.048),vec3(.048)),0.,1.);
    }
    // A 4096-wide GPU stores two full-width halves stacked vertically.
    // Choose the correct tile before filtering and keep the seam inside it.
    vec3 preciseRoom(sampler2D tex,vec2 uv,float room,float rise){
      bool four=room>950.;
      vec2 size=vec2(8192.,room*2.);
      vec2 pt=uv*size;
      if(rise>0.){
        float left=four?655.:4740.,right=four?2535.:6580.;
        float extra=four?411.:449.;
        vec2 wall=four?vec2(1145.,1268.):vec2(1149.,1245.);
        float weight=smoothstep(left,left+245.,pt.x)*(1.-smoothstep(right,right+240.,pt.x));
        // Follow the skirt of the platform along the full width of the desks.
        // Both source mappings agree above and below the photographed wall.
        float d=pt.x-(four?1570.:5630.);
        float floorY=(four?1407.:1393.)-(four?.00008:.00009)*d*d;
        float y=uv.y*(size.y+extra),lift=extra-287.;
        float centre=y-287.*clamp((y-wall.x)/(wall.y-wall.x+287.),0.,1.)
                  -lift*clamp((y-floorY-287.)/(lift+10.),0.,1.);
        float sides=y-extra*clamp((y-960.)/(410.+extra),0.,1.);
        pt.y=mix(sides,centre,weight);
      }
      vec2 texSize=vec2(textureSize(tex,0));
      if(texSize.x<size.x){
        float row=step(4096.,pt.x);
        pt.x=clamp(pt.x-row*4096.,.5,4095.5);
        pt.y=clamp(pt.y,.5,size.y-.5)+row*size.y;
      }
      vec2 stepUV=1./texSize,pos=pt*stepUV;
      vec3 base=texture2D(tex,pos).rgb;
      vec3 near=(texture2D(tex,pos+vec2(stepUV.x,0.)).rgb+texture2D(tex,pos-vec2(stepUV.x,0.)).rgb
                +texture2D(tex,pos+vec2(0.,stepUV.y)).rgb+texture2D(tex,pos-vec2(0.,stepUV.y)).rgb)*.25;
      return base+clamp((base-near)*.28,-.023,.023);
    }
    vec3 viewPhoto(sampler2D photo,vec4 lens,float room,float rise,vec2 coord){
      float pixels=room>1. ? room : mix(933.,883.,room);
      vec2 ray=coord*vec2(aspect,-1.)*lens.w;
      vec2 uv;
      if(flight>0.){
        float phase=sin(flight*3.14159265);
        float drive=.275*phase+.44*push;
        vec2 origin=vec2(-.113*travel*phase,drive);
        vec2 dir=normalize(vec2(ray.x,1.));
        float b=dot(dir,origin);
        float hit=sqrt(max(.0,b*b+1.-dot(origin,origin)))-b;
        vec2 p=origin+dir*hit;
        uv=lens.xy+vec2(atan(p.x,p.y),ray.y*hit*dir.y*4096./pixels)/lens.z;
        rise*=1.-drive;
      }else uv=lens.xy+vec2(atan(ray.x),ray.y*inversesqrt(1.+ray.x*ray.x)*4096./pixels)/lens.z;
      if(rise>0.){
    uv.y=lens.y-coord.y*rise;
    return classroomSun(preciseRoom(photo,uv,room,rise),uv,room,rise);
  }
      vec2 p=uv*vec2(4096.,pixels);
      if(room<.5 && motion>.5)uv+=breeze(p)/vec2(4096.,pixels);
      vec3 color=room>1. ? preciseRoom(photo,uv,room,rise) : room>.5 ? lessonSample(photo,uv) : texture2D(photo,uv,-.35).rgb;
      if(room>1.){
        // Frame the complete board on narrow screens without stretching the ceiling or floor.
        float row=lens.y+ray.y*4096./(pixels*lens.z);
        float margin=min(row,1.-row);
        return mix(vec3(.055,.19,.25),classroomSun(color,uv,room,rise),smoothstep(.0,.026,margin));
      }
      if(motion>.5){
        if(room<.5)color=yardLight(color,p);
        else color=windowLight(color,p);
      }
      vec4 ink=vec4(0.);
      if(room<.5){
        vec2 d=p-vec2(1012.,596.);
        if(d.x>0. && d.x<256. && d.y>0. && d.y<154.){
          ink=atlas(d+vec2(256.*page,0.));
          if(fade>0.)ink=mix(ink,atlas(d+vec2(256.*mod(page+1.,3.),0.)),fade);
        }
      }else if(p.x>2704. && p.x<3624. && p.y>215. && p.y<525.){
        // Keep the UV derivative continuous across tick boundaries. Mixing UVs first
        // makes the GPU pick a different mip level along an otherwise invisible seam.
        ink=atlas(p-vec2(2704.,55.));
        if(p.x>3530. && p.x<3599. && p.y>334. && p.y<469.){
          float flag=p.y<378.?ticks.x:(p.y<422.?ticks.y:ticks.z);
          vec4 checked=atlas(p-vec2(3360.,-232.));
          ink=mix(ink,checked,flag);
        }
      }
      return color*(1.-ink.a)+ink.rgb;
    }
    void main(){
      // Intersect a displaced eye ray with a unit cylinder. The two images
      // remain sharp as we pass the threshold, with a narrow lit bevel.
      float e=sin(3.14159265*flight);
      vec2 ray=screenUV;
      float roll=.049*travel*e;
      ray=mat2(cos(roll),-sin(roll),sin(roll),cos(roll))*ray;
      vec2 offset=vec2(travel*.079,.027)*e;
      vec2 incoming=ray*(1.-.145*e)+offset;
      vec2 outgoing=ray*(1.-.272*e)-offset;
      vec3 color;
      if(blend>.9999)color=viewPhoto(bMap,bFrame,bRoom,platformRise.y,incoming);
      else if(blend<.0001)color=viewPhoto(aMap,aFrame,aRoom,platformRise.x,outgoing);
      else {
        vec2 edge=abs(ray+offset)*vec2(1.05,1.);
        float signedEdge=max(edge.x,edge.y)-mix(-.28,1.47,blend);
        float aperture=1.-smoothstep(-.24,.24,signedEdge);
        color=mix(viewPhoto(aMap,aFrame,aRoom,platformRise.x,outgoing),viewPhoto(bMap,bFrame,bRoom,platformRise.y,incoming),aperture);
        color+=vec3(.172,.115,.054)*exp(-6.*abs(signedEdge))*e;
      }
      color*=1.-.24*e*smoothstep(.56,1.37,length(screenUV));
      vec3 tint=mix(vec3(1.035,1.012,.97),vec3(.985,1.015,1.025),min(bRoom,1.));
      float edge=smoothstep(.25,1.35,length(screenUV*.88));
      if(bRoom<=1.)color=color*tint*(1.-.09*edge);
      gl_FragColor=vec4(color,1.);
    }`;
  function texture(image,transparent=false) {
    // Keep source pixels on WebGL2 implementations with a 4096 texture limit.
    let source=image;
    if(image.width===8192&&renderer.capabilities.maxTextureSize<8192){
      source=document.createElement('canvas');
      source.width=4096;source.height=image.height*2;
      const c=source.getContext('2d',{alpha:false});
      c.drawImage(image,0,0);
      c.drawImage(image,-4096,image.height);
    }
    const tex=new THREE.Texture(source);
    tex.flipY=false; tex.premultiplyAlpha=transparent;
    const nativeRoom=Object.values(scenes).some(s=>s.info.room&&s.surface===image);
    tex.generateMipmaps=!nativeRoom;
    tex.magFilter=THREE.LinearFilter;
    tex.minFilter=nativeRoom?THREE.LinearFilter:THREE.LinearMipmapLinearFilter;
    const max=renderer.capabilities.getMaxAnisotropy();
    tex.anisotropy=nativeRoom?1:Math.min(Object.values(scenes).some(s=>s.key==='lesson'&&s.surface===image)?16:4,max);
    tex.needsUpdate=true; renderer.initTexture(tex);
    return tex;
  }
  // One transparent points pass shares the panorama context, frame clock and camera.
  // Clip in board space so letters, chalk illustrations and the TV stay untouched.
  let motes;
  function createMotes(){
    const positions=[];
    for(let i=1;i<=74;i++){
      const z=(i*.754877666)%1;
      positions.push((i%2?1:-1)*(1.24+1.05*((i*.618034)%1)),(i*.414214)%1,z);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    const dust=new THREE.Points(geometry,new THREE.ShaderMaterial({
      depthTest:false,depthWrite:false,transparent:true,
      uniforms:{time:{value:0},eye:material.uniforms.eye,board:{value:new THREE.Vector4()},alpha:{value:0}},
      vertexShader:`
        uniform float time,alpha;
        uniform vec2 eye;
        uniform vec4 board;
        varying float light;
        void main(){
          float z=position.z,t=time*(.042+.045*z);
          float y=fract(position.y+t*.172);
          float p=position.x*13.+t*2.4;
          vec2 local=vec2(position.x+sin(p)*.058-sign(position.x)*y*.74, y*3.1-1.01);
          local+=eye*vec2(.036,.045)*(.25+z);
          float visible=max(smoothstep(1.05,1.18,abs(local.x)),smoothstep(.62,.9,local.y));
          float envelope=smoothstep(.0,.19,y)*(1.-smoothstep(.77,1.,y));
          light=alpha*visible*envelope*(.38+.21*sin(p+4.*z));
          gl_Position=vec4(board.xy+local*board.zw,0.,1.);
          gl_PointSize=2.7+5.2*z*z;
        }`,
      fragmentShader:`
        varying float light;
        void main(){
          vec2 d=gl_PointCoord*2.-1.;
          float r=dot(d,d);
          gl_FragColor=vec4(1.,.926,.68,light*(1.-smoothstep(.0,.97,r)));
        }`
    }));
    dust.renderOrder=1;dust.frustumCulled=false;world.add(dust);
    return dust;
  }
  function lightDust(s){
    motes.visible=!!(s.info.room&&moving()&&root.dataset.tier!=='economy'&&sceneMix>.86);
    if(!motes.visible)return;
    const u=motes.material.uniforms,[l,,r]=s.info.board;
    const a=project(s,l[0]/s.w,l[1]/s.h),b=project(s,r[0]/s.w,r[1]/s.h);
    const cx=(a[0]+b[0])/width-1;
    u.board.value.set(cx,1-(a[1]+b[1])/height,(b[0]-a[0])/width,-2*(b[1]-a[1])/height);
    u.time.value=worldTime;u.alpha.value=smooth((sceneMix-.86)/.14)*(1-smooth((Math.abs(cx)-.06)/.18));
  }
  // Render the lesson once in the measured coordinates of each physical board.
  // All other pixels come directly from the native panorama, without a resize.
  async function classroomSurface(s,name){
    const four=s.info.room==='9/4', sheet=document.createElement('canvas');
    sheet.width=s.w; sheet.height=s.h;
    const c=sheet.getContext('2d',{alpha:false,willReadFrequently:true});
    c.drawImage(s.image,0,0);
    const lessonName=name.replace('-8k.webp','-clean.webp');
    if(!inline[lessonName])await pull('../../assets/v6_6/'+lessonName+'.js');
    const screen=new Image();
    screen.src=inline[lessonName];await screen.decode();
    c.save();
    c.translate(four?840:5015,four?504:506);
    const chalk='#fffef2',honey='#ffe09b';
    function line(text,x,y,w,size,bold=false,color=chalk,center=false){
      c.fillStyle=color;
      c.textAlign=center?'center':'left';
      c.font=(bold?'700 ':'500 ')+size+'px "Segoe UI", Arial, sans-serif';
      c.fillText(text,x,y,w);
    }
    function pot(x,y,k){
      c.save();c.translate(x,y);c.scale(k,k);
      c.lineCap='round';c.lineJoin='round';c.lineWidth=4;
      c.strokeStyle='#e1edd9';
      c.stroke(new Path2D('M-25 -64 H25 V-56 H19 Q12 -40 32 -24 C59 -2 43 32 28 53 H-28 C-43 32 -59 -2 -32 -24 Q-12 -40 -19 -56 H-25 Z M-18 -56 H18 M-22 -37 Q0 -33 22 -37 M-33 -23 Q0 -18 33 -23 M-33 43 Q0 47 33 43'));
      c.strokeStyle=honey;c.lineWidth=3;
      c.stroke(new Path2D('M0 40 Q-7 18 8 -10 Q17 -1 0 11 Q14 4 27 7 Q18 20 0 21 Q-25 22 -28 7 Q-10 6 -1 18 M-2 26 Q12 22 21 26 Q15 33 -1 33'));
      c.restore();
    }
    function slate(right,x,y,w,h,slope){
      c.save();c.transform(1,slope,0,1,x,y);
      const grad=c.createLinearGradient(0,0,0,h);
      grad.addColorStop(0,'rgba(6,49,39,.93)');grad.addColorStop(1,'rgba(7,65,52,.83)');
      // The lower rail slopes the other way on this cylindrical photograph.
      const bottom=right?(four?[458,408]:[437,399]):(four?[440,466]:[436,460]);
      c.fillStyle=grad;c.beginPath();c.moveTo(0,0);c.lineTo(w,0);
      c.lineTo(w,bottom[1]);c.lineTo(0,bottom[0]);c.closePath();c.fill();
      const max=w-36;
      line(right?(four?'Useful Expressions':'Key Phrases'):'UNIT 5 · OUR EXPERIENCES',18,52,max,30,true,honey);
      c.fillStyle='#d6ead6';c.fillRect(18,69,max,2);
      const topics=four?['Speaking & Virtual Tour','Local Experiences']:['Speaking & Practice','Thanh Ha Pottery Village','Local Crafts'];
      const cues=four?['It was unforgettable!','I learnt how to…']:['Have you ever tried…?','It was an amazing','experience!','Making pottery by hand'];
      (right?cues:topics).forEach((words,i)=>{
        line((right&&!four&&i===2?'    ':'•  ')+words,18,117+i*43,max,29);
      });
      if(right){
        pot(w*.41,h-81,.91);pot(w*.66,h-66,.61);
      }else pot(w/2,h-99,1.24);
      c.restore();
    }
    if(four){
      slate(false,88,151,353,444,-.029);
      slate(true,1232,141,347,429,.043);
    }else{
      slate(false,148,147,342,443,-.023);
      slate(true,1212,146,318,416,.027);
    }
    // The original lesson still supplies the pottery photograph on the TV only.
    const w=four?626:582,h=four?321:306;
    c.translate(four?490:552,four?167:198);
    c.transform(1,four?-.006:-.003,0,1,0,0);
    c.fillStyle='#111d21';c.fillRect(0,0,w,h);
    const photoHeight=h-80,sourceHeight=four?92:86;
    const photoWidth=Math.round(196*photoHeight/sourceHeight);
    c.fillStyle='#0a1316';c.fillRect(0,79,w,h-79);
    c.drawImage(screen,four?344:1512,four?315:228,196,sourceHeight,Math.round((w-photoWidth)/2),80,photoWidth,photoHeight);
    line('ENGLISH 9  ·  UNIT 5: OUR EXPERIENCES',w/2,33,w-30,29,true,chalk,true);
    line('Thanh Ha Pottery Village · Hoi An',w/2,70,w-32,30,true,honey,true);
    c.restore();
    return sheet;
  }
  function boardPreview(s){
    if(s.preview)return s.preview;
    const [[x,y],,[right,bottom]]=s.info.board;
    const picture=document.createElement('canvas');
    picture.width=right-x+72;picture.height=bottom-y+90;
    picture.getContext('2d').drawImage(s.surface,36-x,45-y);
    return s.preview=picture.toDataURL();
  }
  function startRenderer(){
    if(!window.THREE||!first.image.src.startsWith("data:"))return;
    const options={alpha:false,antialias:false,depth:true,stencil:false,powerPreference:'high-performance'};
    const context=canvas.getContext('webgl2',options);
    if(!context || context.getParameter(context.MAX_TEXTURE_SIZE)<4096)return;
    renderer=new THREE.WebGLRenderer({canvas,context,...options});
    const uniforms={eye:{value:new THREE.Vector2()},travel:{value:0},platformRise:{value:new THREE.Vector2()},artMap:{value:texture(atlas,true)},ticks:{value:new THREE.Vector3()}};
    for(const id of ['flight','push','aMap','bMap','aspect','blend','aRoom','bRoom','page','fade','seconds','motion'])uniforms[id]={value:0};
    for(const id of ['aFrame','bFrame'])uniforms[id]={value:new THREE.Vector4()};
    for(const s of Object.values(scenes))if(s.surface)s.tex=texture(s.surface);
    if(scenes.lesson.info.room){
      stage.dataset.roomAnisotropy=String(scenes.lesson.tex?.anisotropy||1);
      stage.dataset.maxTextureSize=String(renderer.capabilities.maxTextureSize);
    }
    material=new THREE.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
      vertexShader:'varying vec2 screenUV; void main(){screenUV=uv*2.-1.;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:shader});
    world=new THREE.Scene(); camera=new THREE.Camera();
    const screen=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);
    screen.frustumCulled=false;world.add(screen);
    if(scenes.lesson.info.room)motes=createMotes();
    // Compile the shared passage once. A tiny offscreen pass uploads its meshes
    // before the first transition, without loading any other classroom.
    if(moving()){
      drawHall=passage(THREE,renderer);
      const previous=renderer.getRenderTarget(),sample=new THREE.WebGLRenderTarget(8,8);
      try{renderer.setRenderTarget(sample);drawHall(.36,1,1.6,false)}
      finally{renderer.setRenderTarget(previous);sample.dispose()}
    }
    canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault();renderer=null;startFlat();dirty=true;request();
    },{once:true});
  }
  // The fallback uses the same photographs, transparent overlays and coordinate system.
  function startFlat(){
    for(const s of Object.values(scenes)){if(!s.surface||s.layer)continue;
      const layer=document.createElement('div'), screen=document.createElement('canvas');
      layer.className='flat-layer';layer.style.width=s.w+'px';layer.style.height=s.h+'px';
      const [x,y,w,h]=s.key==='campus'?[1012,596,256,154]:[2704,215,920,310];
      screen.width=w*2;screen.height=h*2;
      screen.style.cssText='position:absolute;left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px';
      s.surface.className='tour-photo';
      s.surface.setAttribute('aria-label',s.image.alt);
      layer.style.opacity='0'; layer.append(s.surface); if(!s.info.room)layer.append(screen);$('layers').append(layer);
      s.layer=layer; s.ctx=screen.getContext('2d');s.lastArt='';
    }
    canvas.hidden=true;stage.dataset.renderer='photograph';
  }
  function paintFlat(s,alpha){
    if(s.framed){
      if(!s.framed.isConnected){
        s.framed.style.cssText='position:absolute;inset:0;max-width:none';
        s.layer.append(s.framed);
      }
      s.framed.hidden=!s.platform;
      s.surface.hidden=!!s.platform;
      if(s.platform){
        const {scale}=s.platform;
        const sx=Math.max(scale,width/(2*s.w*Math.min(s.info.start[0],1-s.info.start[0])));
        const w=s.w*sx,h=s.stageHeight*scale;
        const x=clamp(width/2-w*s.cx,width-w,0),y=height/2-h*s.lensY;
        s.flat={w,h:s.h*scale,x,y};
        s.layer.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+sx+','+scale+')';
        s.layer.style.opacity=alpha;s.layer.style.zIndex=s===scenes[current]?'2':'1';
        return;
      }
    }
    // The flat fallback must cover the shorter horizontal margin to the board centre.
    const centre=s.info.start[0];
    const ratio=s.info.room
      ? Math.max(width/(2*s.w*Math.min(centre,1-centre)), Math.min(height/(s.h*s.zoom),width*.92/(s.info.board[1][0]-s.info.board[0][0])))
      : Math.max(width/s.w,height/(s.info.photoHeight||s.h))/Math.min(s.zoom,1);
    const w=s.w*ratio,h=s.h*ratio;
    const x=clamp(width/2-w*s.cx,width-w,0),y=h<height?height/2-h*s.cy:clamp(height/2-h*s.cy,height-h,0);
    s.flat={w,h,x,y};
    s.layer.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+ratio+')';
    s.layer.style.opacity=alpha; s.layer.style.zIndex=s===scenes[current]?'2':'1';
    if(s.info.room)return;
    const room=s.key==='lesson', key=room?done.join(''):slide+'-'+fade;
    if(key===s.lastArt)return;
    s.lastArt=key;
    const c=s.ctx;
    c.clearRect(0,0,c.canvas.width,c.canvas.height);
    if(room){
      c.drawImage(atlas,0,320,1840,620,0,0,1840,620);
      [[328,378],[378,422],[422,469]].forEach(([a,b],i)=>{
        if(done[i])c.drawImage(atlas,300,(a+232)*2,180,(b-a)*2,1612,(a-215)*2,180,(b-a)*2);
      });
    }else{
      c.globalAlpha=1-fade;
      c.drawImage(atlas,slide*512,0,512,308,0,0,512,308);
      if(fade){c.globalCompositeOperation='lighter';c.globalAlpha=fade;c.drawImage(atlas,((slide+1)%3)*512,0,512,308,0,0,512,308)}
      c.globalCompositeOperation='source-over';c.globalAlpha=1;
    }
  }
  function optics(s){
    if(s.info.room && showCast()){
      if(!renderer&&!s.framed)s.framed=stageSurface(s);
      s.stageHeight=s.h+platforms[s.info.room].extra;
      framePlatform(s);
      return;
    }
    s.platform=null;
    const baseTan=s.viewRise*.482*s.zoom;
    // Keep every sampled ray inside the actual classroom photograph.
    s.tan=Math.tan(Math.atan(baseTan)+fovLift*Math.PI/360);
    if(s.info.room){
      const aspect=width/height, centre=s.info.start[0];
      const half=(s.info.board[1][0]-s.info.board[0][0])/(2*s.w);
      const fit=Math.tan(half*s.arc)/(.92*aspect);
      const limit=Math.tan(Math.min(centre,1-centre)*s.arc)/aspect;
      s.tan=Math.max(fit,Math.min(limit,s.tan));
    }
    s.lensX=s.cx+depth.x*.0025;s.lensY=s.cy+depth.y*.002;
    stage.dataset.fovLift=fovLift.toFixed(2);
    const mx=Math.min(.5,Math.atan(s.tan*width/height)/s.arc),my=Math.min(.5,.482*s.zoom);
    s.cx=clamp(s.cx,mx,1-mx);s.cy=clamp(s.cy,my,1-my);
    if(s.info.room){
      const edge=Math.min(.5,s.tan/s.rise);
      const fixedPitch=edge>=Math.min(s.info.start[1],1-s.info.start[1]);
      s.lensX=clamp(s.lensX,mx,1-mx);
      s.lensY=fixedPitch?s.info.start[1]:clamp(s.lensY,edge,1-edge);
    }
  }
  function project(s,u,v){
    if(!renderer)return [s.flat.x+u*s.flat.w,s.flat.y+v*s.flat.h,true];
    if(s.platform){
      const {arc,focus,scale}=s.platform,angle=(u-s.lensX)*arc;
      return [width/2+focus*Math.tan(angle),height/2+(v*s.h-s.lensY*s.stageHeight)*scale,Math.cos(angle)>.05];
    }
    const angle=(u-s.lensX)*s.arc,cos=Math.cos(angle);
    return [width/2+height*.5*Math.tan(angle)/s.tan,
      height/2+(v-s.lensY)*s.rise*height*.5/(s.tan*cos),cos>.05];
  }
  // Transform a transparent 100x100 hit area onto all four corners of one real panel.
  function placePanel(el,s,points){
    const pp=points.map(([x,y])=>project(s,x/s.w,y/s.h));el.hitQuad=pp;
    const visible=pp.every(p=>p[2]) && pp.some(p=>p[0]>=0) && pp.some(p=>p[0]<=width);
    if(el.hidden===visible)el.hidden=!visible;
    if(!visible)return false;
    const [[x,y],[r,t],[u,v],[l,b]]=pp;
    const dx=r-u,dy=t-v,ex=l-u,ey=b-v,px=x-r+u-l,py=y-t+v-b;
    const det=dx*ey-ex*dy, g=(px*ey-ex*py)/det, h=(dx*py-px*dy)/det;
    el.style.transform='matrix3d('+[(r*(1+g)-x)/100,(t*(1+g)-y)/100,0,g/100,
      (l*(1+h)-x)/100,(b*(1+h)-y)/100,0,h/100,0,0,1,0,x,y,0,1].join(',')+')';
    return true;
  }
  function positionBoardCaption(label, scene, corners, fraction, side) {
    const left = project(scene, corners[3][0] / scene.w, corners[3][1] / scene.h);
    const right = project(scene, corners[2][0] / scene.w, corners[2][1] / scene.h);
    const low = Math.max(0, left[0]), high = Math.min(width, right[0]);
    const y = left[1] + (right[1] - left[1]) * fraction;
    const show = left[2] && right[2] && low < high && y > 52 && y < height - 48;
    label.hidden = !show;
    if (!show) return;
    const px = clamp(low + (high - low) * fraction + side, 54, width - 54);
    label.style.transform = 'translate3d(' + px.toFixed(1) + 'px,' + (y+2).toFixed(1) + 'px,0) translateX(-50%)';
  }

  function layout(s){
    for(const pin of markers){
      const [x,y,front]=project(s,...s.info.points[pin.dataset.point]);
      const hide=!front||x<20||x>width-20||y<50||y>height-54;
      if(pin.hidden!==hide)pin.hidden=hide;
      if(hide)continue;
      pin.style.transform='translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0) translate(-50%,-50%)';
      const captionWidth = Math.min(134, width - 24);
      const offset = clamp(x, 8 + captionWidth / 2, width - 8 - captionWidth / 2) - x;
      pin.style.setProperty('--caption-offset', offset.toFixed(1) + 'px');
    }
    if(board && s.info.room){
      const panel=board.children[1];
      board.children[0].hidden=board.children[2].hidden=true;
      board.hidden=!placePanel(panel,s,s.info.board);
      if(!board.hidden)positionBoardCaption(board.lastElementChild,s,s.info.board,.5,0);
      for(const row of goalRows)row.hidden=row.caption.hidden=true;
    }else if(board){
      let seen=false;
      for(let i=0;i<3;i++)seen=placePanel(board.children[i],s,art.corners[overlays[i]])||seen;
      if(board.hidden===seen)board.hidden=!seen;
      const boardPart = [1,0,2].find(i => !board.children[i].hidden);
      if (boardPart !== undefined) positionBoardCaption(board.lastElementChild, s, art.corners[overlays[boardPart]], .25, 0);
      for(const row of goalRows){
        const visible=placePanel(row,s,row.corners);
        if(visible)positionBoardCaption(row.caption,s,row.corners,1,32);
        else row.caption.hidden=true;
      }
      const atGoals=s.cx>.796;
      if(goalsBtn.dataset.viewing!==(atGoals?'goals':'board')){
        goalsBtn.dataset.viewing=atGoals?'goals':'board';
        paintControl(goalsBtn, atGoals ? 'Board' : 'Goals', atGoals ? 'Bảng lớp' : 'Mục tiêu', atGoals ? 'craft-book' : 'craft-layers');
      }
    }
    sync25D();
    pinDirty=false;
  }
/* Real camera, not a CSS zoom. Units are metres in the covered walkway.
   The cylinder pass below and the perspective set share one depth buffer. */
function passage(T,renderer){
  const hall=new T.Scene(), lens=new T.PerspectiveCamera(51,1,.045,29);
  const warm=new T.MeshStandardMaterial({color:0xad8254,roughness:.69});
  const blue=new T.MeshStandardMaterial({color:0x092c45,roughness:.43});
  const brass=new T.MeshStandardMaterial({color:0xb56624,roughness:.24,metalness:.25});
  const sun=new T.MeshBasicMaterial({color:0xffda87});
  const blocks=new Map();
  function box(mat,x,y,z,w,h,d){
    if(!blocks.has(mat))blocks.set(mat,[]);
    blocks.get(mat).push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z))
  }
  for(const z of [0,-3.5,-7]){
    for(const side of [-1,1]){
      box(warm,1.99*side,0,z,.43,4.1,.43);
      box(blue,1.99*side,-1.38,z,.57,1.06,.5);
      box(brass,side*1.99,1.32,z,.54,.18,.54);
      box(sun,side*1.764,.15,z,.022,2.28,.067);
      box(sun,side*1.99,-.91,z,.58,.046,.51);
      box(blue,side*1.98,-1.17,z,.13,.14,3.45);
      box(brass,side*1.98,-1.1,z,.15,.04,3.45);
    }
    box(blue,0,1.65,z,4.64,.51,.51);
    box(sun,0,1.42,z+.26,3.64,.036,.028);
    box(warm,0,-1.95,z,4.75,.32,3.515);
    for(let j=-4;j<5;j++)box(brass,j*.43,-1.78,z,.014,.025,3.52);
  }
  for(const [mat,matrices] of blocks){
    const set=new T.InstancedMesh(new T.BoxGeometry(1,1,1),mat,matrices.length);
    matrices.forEach((matrix,i)=>set.setMatrixAt(i,matrix));
    set.frustumCulled=false;hall.add(set);mat.transparent=true;
  }
  // Timber brackets and inlaid lintels across the three spans.
  const beam=new T.BoxGeometry(1,1,1);
  for(const z of [0,-3.5,-7]){
    for(const side of [-1,1]){
      const strut=new T.Mesh(beam,blue);strut.position.set(side*1.52,1.155,z);
      strut.rotation.z=side*.76;strut.scale.set(.165,.92,.17);hall.add(strut);
      const trim=new T.Mesh(beam,brass);trim.position.set(side*1.52,1.155,z+.11);
      trim.rotation.z=strut.rotation.z;trim.scale.set(.048,.92,.028);hall.add(trim);
    }
  }
  hall.fog=new T.FogExp2(0xffdb9b,.049);
  const key=new T.DirectionalLight(0xffe8ba,1.01);key.position.set(3,4,6);
  hall.add(key,new T.HemisphereLight(0xfff6e3,0xadccd1,.46));
  return (k,sign,aspect,focus)=>{
    const energy=Math.sin(Math.PI*k);
    const opacity=Math.min(1,Math.max(0,(energy-.21)*2.8));
    if(opacity<=.001)return;
    const ease=k*k*k*(10+k*(6*k-15)),offset=.58*sign*energy;
    lens.aspect=aspect;lens.fov=48+14*energy;
    lens.position.set(offset,.305*energy,6.4-16*ease);
    lens.lookAt(-offset*.7,-.24*energy,lens.position.z-6.8);
    lens.rotateZ(-.056*energy*sign);lens.updateProjectionMatrix();
    hall.scale.x=Math.max(.42,Math.min(1.32,aspect*.72));
    for(const mat of blocks.keys())mat.opacity=opacity*(focus?.63:.94);
    renderer.autoClear=false;renderer.clearDepth();renderer.render(hall,lens);renderer.autoClear=true;
  };
}
  let flying=null, drawHall, arrival=null;
  // Departures into overlays and arrivals back in the same room keep the
  // user's angle, room, lesson state and original speaker.
  const skip=document.createElement('button');
  skip.className='skip-flight';skip.textContent='Skip · Bỏ qua';skip.hidden=true;
  stage.append(skip);
  function focusFlight(back,done,sign=0){
    if(!renderer||!moving()){done();return}
    finishTrip();stopIntro();aim=null;
    flying={back,done,sign,start:performance.now(),ms:back?580:720};
    stage.classList.add('in-passage');pins.inert=true;skip.hidden=false;request();
  }
  function endFlight(commit){
    if(!flying)return;
    const old=flying;flying=null;stage.classList.remove('in-passage');skip.hidden=true;
    pins.inert=false;pinDirty=true;request();
    if(commit)old.done();
  }
  skip.onclick=()=>{if(flying)endFlight(true);else finishTrip();request()};
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&(trip||flying)){++selection;if(flying)endFlight(false);finishTrip();request()}
  });
  addEventListener('school:motion',()=>{if(!moving())endFlight(true)});
  addEventListener('pageshow',e=>{if(e.persisted){endFlight(false);finishTrip();request()}});
  const g9Link=stage.querySelector('.g9-tour-pottery-chip');
  function goClay(e,board=false){
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
    e.preventDefault(); const link=new URL(g9Link.href);
    if(board){link.searchParams.set('board','1');$('board-detail').close()}
    focusFlight(false,()=>location.assign(link.href),1);
  }
  if(g9Link)g9Link.addEventListener('click',e=>goClay(e));
  // Station close restores the angle the student came from. Otherwise
  // visiting the stall in 7/2 can leave the role-play pin off screen.
  let menuReturn=false,stationView=null;
  function stationEntry(start){
    if(!moving()||!renderer||$('activity').open){start();return}
    menuReturn=true;focusFlight(false,start,-1);
  }
  $('activity').addEventListener('close',()=>{
    if(stationView && current==='lesson'){
      stopIntro();aim=null;
      const s=scenes.lesson;
      s.cx=stationView.x;s.cy=stationView.y;pinDirty=true;request();
    }
    stationView=null;
    if(menuReturn){menuReturn=false;focusFlight(true,()=>{},-1)}
  });
  async function visitFood(start){
    const ticket=++selection;
    if(!ready)await Promise.all(pending);
    const target=scenes.lesson;
    if(!target.surface)await loadScene(target);
    if(ticket!==selection||$('activity').open)return;
    if(current!=='lesson'){
      activate('lesson');if(trip){const foodTurn=selection;trip.after=()=>{if(selection===foodTurn)stationEntry(start)};return}
    }
    stationEntry(start);
  }
  function draw(){
    const s=scenes[current],a=trip?trip.from:s;
    optics(s);if(a!==s)optics(a);
    if(renderer){
      const u=material.uniforms;
      u.eye.value.set(depth.x,depth.y);
      u.travel.value=trip?.travel||flying?.sign||0;
      u.flight.value=trip?.phase||flying?.phase||(arrival?1:0);
      u.push.value=flying?.phase||(arrival?1:0);
      if(motes)lightDust(s);
      u.seconds.value=worldTime;u.motion.value=moving()?1:0;
      u.aMap.value=a.tex;
      u.bMap.value=s.tex;
      u.platformRise.value.set(a.platform?height/(2*a.platform.scale*a.stageHeight):0,
        s.platform?height/(2*s.platform.scale*s.stageHeight):0);
      u.aFrame.value.set(a.lensX,a.lensY,a.platform?.arc??a.arc,a.tan);u.bFrame.value.set(s.lensX,s.lensY,s.platform?.arc??s.arc,s.tan);
      // Use the photograph's aspect ratio and bypass the old board atlas on Grade 9.
      u.aRoom.value=a.roomPixels;u.bRoom.value=s.roomPixels;
      u.ticks.value.set(+done[0],+done[1],+done[2]);u.page.value=slide;u.fade.value=fade;
      u.aspect.value=width/height;u.blend.value=sceneMix;
      renderer.render(world,camera);
      if(trip||flying){drawHall ||= passage(THREE,renderer);drawHall(u.flight.value,u.travel.value,width/height,!!flying)}
    }else{
      if(a!==s)paintFlat(a,1);
      for(const other of Object.values(scenes))if(other.layer&&other!==a&&other!==s)other.layer.style.opacity=0;
      paintFlat(s,sceneMix);
    }
    if(pinDirty&&!trip&&!flying&&!arrival)layout(s);
  }
  function request(){
    if(ready&&!frame&&!document.hidden&&inView)frame=requestAnimationFrame(tick);
  }
  function size(){
    width=Math.max(1,surface.clientWidth);height=Math.max(1,surface.clientHeight);
    if(renderer){
      // Use a stable classroom resolution, independent of animation quality.
      // Bound the back buffer on very large screens, never the source photo.
      const g9=current==='lesson'&&scenes.lesson.info.room;
      const pixelBudget=g9?8500000:root.dataset.tier==='economy'?3250000:6000000;
      const roomScale=g9?Math.max(2,Math.min(3,devicePixelRatio||1)):
        Math.min(2,Math.max(width>1100?1.6:1.75,devicePixelRatio||1));
      const dpr=Math.min(current==='lesson'?roomScale:Math.min(devicePixelRatio||1,1.5),
        Math.sqrt(pixelBudget/(width*height)),renderer.capabilities.maxTextureSize/Math.max(width,height));
      renderer.setPixelRatio(dpr);renderer.setSize(width,height,false);
    }
    dirty=false;pinDirty=true;
  }
  function led(now){
    if(SchoolRoom.reduced){slide=1;fade=0;return false}
    const elapsed=Math.max(0,now-epoch), phase=elapsed%5400;
    slide=Math.floor(elapsed/5400)%3;fade=smooth((phase-4520)/880);
    if(current!=='campus')return false;
    if(renderer)return false;
    if(phase<4520){
      if(!wake&&!inBackground())wake=setTimeout(()=>{wake=0;request()},Math.ceil(4520-phase));
      return false;
    }
    return true;
  }
  function stopIntro(){
    if(drift?.intro)setIntroCaption(false);
    drift=null;
  }
  let worldTime=0;
  const activity=$('activity');
  const inBackground=()=>$('board-detail')?.open||$('room-goals')?.open||activity.open||$('helpDialog').open||document.getElementById('qr-dialog')?.open;
  const resume=new MutationObserver(()=>{if(inBackground())stopGuidedTour();else{lastDraw=0;request()}});
  for(const el of [activity,$('helpDialog'),$('board-detail'),$('room-goals')].filter(Boolean))resume.observe(el,{attributes:true,attributeFilter:['open']});
  document.addEventListener('DOMContentLoaded',()=>{
    if($('qr-dialog'))resume.observe($('qr-dialog'),{attributes:true,attributeFilter:['open']});
  });
  new MutationObserver(()=>{
    atlas=art.create(lesson.grade,withVI());
    if(renderer){
      const map=material.uniforms.artMap.value;
      map.image=atlas;map.needsUpdate=true;
    }
    for(const s of Object.values(scenes))s.lastArt='';
    request();
  }).observe(document.documentElement,{attributes:true,attributeFilter:['data-vi']});
  function tick(now){
    frame=0;if(document.hidden||!inView)return;
    if(lastDraw && now-lastDraw>42 && !inBackground())slowFrames++;else slowFrames=Math.max(0,slowFrames-1);
    if(slowFrames>22 && root.dataset.tier!=='economy'){root.dataset.tier='economy';dirty=true}
    if(dirty)size();
    const dt=lastDraw?clamp(now-lastDraw,1,55):16.67;lastDraw=now;
    if(moving())worldTime+=dt*.001;
    const follow=1-Math.exp(-dt/58);
    const shift=Math.abs(depth.x-depth.toX)+Math.abs(depth.y-depth.toY);
    if(shift>.001){depth.x+=(depth.toX-depth.x)*follow;depth.y+=(depth.toY-depth.y)*follow;
      stage.style.setProperty('--craft-dx',depth.x.toFixed(3));stage.style.setProperty('--craft-dy',depth.y.toFixed(3));pinDirty=true}
    fovLift=0;
    const s=scenes[current];
    if(flying){const t=clamp((now-flying.start)/flying.ms,0,1);flying.phase=flying.back?1-t:t;if(t>=1)endFlight(true)}
    if(trip){
      const k=clamp((now-trip.start)/trip.ms,0,1), a=trip.from;
      trip.phase=k;fovLift=6.5*Math.sin(Math.PI*k)**2;
      if(trip.door){
        const ease=smooth(k/.83), point=a.info.points.entry;
        a.cx=trip.x+(point[0]-trip.x)*ease;a.cy=trip.y+(point[1]-trip.y)*ease;
        a.zoom=1-.51*ease;
        s.zoom=trip.zoom*(.77+.23*smooth((k-.44)/.56));
        sceneMix=smooth((k-.28)/.45);
      }else sceneMix=smooth((k-.24)/.52);
      pinDirty=true;
      if(k===1)finishTrip();
    }else if(drift){
      const k=clamp((now-drift.start)/drift.ms,0,1);
      const f=k<.5?8*k**4:1-((-2*k+2)**4)/2;
      const arc=Math.sin(Math.PI*f);
      fovLift=5*Math.sin(Math.PI*k)**2;
      s.cx=drift.x+(drift.to-drift.x)*f;s.cy=drift.y+(drift.up-drift.y)*f-Math.min(.035,Math.abs(drift.to-drift.x)*.13)*arc;pinDirty=true;
      if(k===1){stopIntro();if(!guided)arrive()}
    }else if(aim){
      const f=1-Math.exp(-dt/(drag?32:78)), dx=aim.x-s.cx,dy=aim.y-s.cy;
      s.cx+=dx*f;s.cy+=dy*f;pinDirty=true;
      if(Math.abs(dx)+Math.abs(dy)<.000035){s.cx=aim.x;s.cy=aim.y;aim=null}
    }
    updateGuidedTour();
    const animateLED=led(now);
    draw();
    if(flying||trip||drift||aim||shift>.001||(!inBackground()&&(animateLED||(renderer&&moving()&&root.dataset.tier!=='economy'))))request();
  }
  function moveTo(x,y,ms,intro=false){
    const s=scenes[current];
    aim=null;stopIntro();
    if(!moving()){s.cx=x;s.cy=y;pinDirty=true}
    else drift={start:performance.now(),ms,x:s.cx,y:s.cy,to:x,up:y,intro};
    if(intro)setIntroCaption(true);
    request();
  }
  function intro(){
    if(!moving()||current!=='campus'||trip)return;
    const s=scenes.campus;[s.cx,s.cy]=s.info.tourFrom;
    moveTo(...home(s),2200,true);
  }
  function setCompleted(state){
    const changed=state.some((x,i)=>x!==done[i]);done=state.slice();
    for(const pin of markers){
      if(!pin.hasAttribute('data-station'))continue;
      const i=Number(pin.dataset.station);
      pin.classList.toggle('is-complete',!!done[i]);
      pin.querySelector('.beacon-core').textContent=done[i]?'✓':String(i+1).padStart(2,'0');
      pin.setAttribute('aria-label',stops[i].name+' · '+copy.names[i]+(done[i]?' · Complete':''));
    }
    if(board){
      goalRows.forEach((el,i)=>el.caption.setAttribute('aria-label',goals[i]+(done[i]?' · Complete':' · Open station')));
      const summary=goals.map((s,i)=>'0'+(i+1)+' '+s+(done[i]?' complete':' pending')).join('. ');
      board.lastElementChild.setAttribute('aria-description','Unit 5. '+lesson.title+'. '+subject.notes.map(v=>v[0]).join(' ')+' '+summary);
    }
    if(changed)request();
  }
  let goalRows=[];
  // Keep the actual board touchable in the panorama. Navigation, actors and
  // projected HTML labels keep their own disjoint keyboard/touch targets.
  function insidePanel(el,x,y) {
    if(!el||el.hidden||!el.hitQuad)return false;
    const pts=el.hitQuad;
    const cross=pts.map((a,i)=>{const b=pts[(i+1)%4];return (b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0])});
    return cross.every(v=>v>=0)||cross.every(v=>v<=0);
  }
  surface.addEventListener('click',e=>{
    if(!board||suppressClick||trip||e.target.closest('a,button,summary'))return;
    const box=surface.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
    const goal=goalRows.find(row=>insidePanel(row,x,y));
    if(goal){goal.caption.click();return}
    if([...board.querySelectorAll('.chalk-panel')].some(p=>insidePanel(p,x,y)))board.lastElementChild.click();
  });
  function makePins(){
    pins.replaceChildren();markers=[];goalRows=[];board=null;pinDirty=true;
    function beacon(point,en,vi,index){
      const b=document.createElement('button');
      b.type='button';b.className='spatial-beacon';b.dataset.point=point;
      b.innerHTML='<span class="beacon-core"></span>';
      const caption=index===null ? ['Enter class','Vào lớp'] : stationLabels[index];
      const label=makeCaption(...caption); label.classList.add('beacon-label'); b.append(label);
      b.setAttribute('aria-label',en+' · '+vi);
      if(index===null){
        b.querySelector('.beacon-core').innerHTML='<svg class="ui-icon" aria-hidden="true"><use href="#craft-diagonal"/></svg>';
        b.onclick=()=>activate('lesson');
      }else{
        b.dataset.station=String(index);b.setAttribute('aria-controls','activity');b.setAttribute('aria-haspopup','dialog');
        b.onclick=()=>CourtyardLesson.open(index,true);
      }
      pins.append(b);markers.push(b);
    }
    if(current==='campus')beacon('entry','Enter classroom','Vào lớp học',null);
    else{
      board=document.createElement('div');board.className='board-beacon';

      for(const part of overlays){
        const pane=document.createElement('span');pane.className='chalk-panel';
        pane.dataset.panel=part;pane.setAttribute('aria-hidden','true');board.append(pane);
      }
      const boardLabel=document.createElement('button');boardLabel.type='button';boardLabel.append(makeCaption('Board','Bảng lớp'));
      boardLabel.setAttribute('aria-label','Open chalkboard · Mở bảng học · '+stops[wall].name);
      boardLabel.setAttribute('aria-controls','activity');boardLabel.setAttribute('aria-haspopup','dialog');
      boardLabel.classList.add('board-caption');
      board.append(boardLabel);
      boardLabel.onclick=e=>{if(!e.detail||!suppressClick){window.dispatchEvent(new CustomEvent('edu:v6-bonus',{detail:{source:'board'}}));CourtyardLesson.open(wall,true)}};
      pins.append(board);
      // Use the same trapezoid for visible rows and hit regions, including during a drag.
      const [[x,y],[r,t],[u,v],[l,b]]=art.corners.white;
      const rowAt=k=>[[x+(l-x)*k,y+(b-y)*k],[r+(u-r)*k,t+(v-t)*k]];
      goals.forEach((name,i)=>{
        const row=document.createElement('span'),q=(74+49*i)/240;
        const label=document.createElement('button');label.type='button';
        row.setAttribute('aria-hidden','true');row.className='goal-hit';row.dataset.row=i;
        row.corners=[...rowAt(q),...rowAt(q+48/240).reverse()];
        label.setAttribute('aria-label',name);label.setAttribute('aria-controls','activity');
        label.setAttribute('aria-haspopup','dialog');
        label.onclick=e=>{if(!e.detail||!suppressClick){window.dispatchEvent(new CustomEvent('edu:v6-bonus',{detail:{source:'board'}}));CourtyardLesson.open(i,true)}};
        label.id='tour-goal-'+i; label.className='goal-caption';
        label.append(makeCaption('Goal '+(i+1),'Mục tiêu '+(i+1)));
        row.caption=label;
        goalRows.push(row);pins.append(row,label);
      });
      stops.forEach((s,i)=>beacon(s.id,s.name,copy.names[i],i));
      setCompleted(done);
    }
  }
  function sceneUI(){
    dirty=true;
    const campus=current==='campus',s=scenes[current];
    const pottery=stage.querySelector('.g9-tour-pottery-chip');
    if(pottery){
      const url=new URL(pottery.href);
      if(s.info.room)url.searchParams.set('room',s.info.room);
      else url.searchParams.delete('room');
      pottery.href=url.href;
    }
    root.dataset.palette=theme();
    if(roomChoice){
      roomChoice.hidden=campus;
      stage.dataset.room=s.info.room||'';
      const info=scenes.lesson.info;
      lesson.video.poster=info.detail;lesson.panorama.file=info.file;
      for(const btn of roomChoice.querySelectorAll("[data-room]"))btn.setAttribute('aria-pressed',String(btn.dataset.room===s.info.room));
    }
    stage.dataset.scene=current;stage.dataset.textureSize=s.w+'x'+s.h;
    stage.setAttribute('aria-label',campus?'School courtyard':s.info.title||'Classroom');
    surface.setAttribute('aria-description',campus?labels.join('. '):'Drag to look around. Select the green chalkboard to open the lesson.');
    for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===current));
    stage.querySelector('.sceneName').textContent=campus?'School courtyard':lesson.grade===7?'Class 7/2':'The classroom';
    EnglishUI.text($('sceneHint'),campus?'Select the doorway to enter.':'Choose a station or tap the chalkboard.',
      campus?'Chọn cửa để vào lớp.':'Chọn một trạm hoặc bấm vào bảng xanh.');
    arrive();
    tour.hidden=!campus||SchoolRoom.reduced; goalsBtn.hidden=campus;
  }
  function flyStation(index){
    const s=scenes.lesson,point=s.info.points[stops[index]?.id];if(!point)return;
    if(lesson.grade===7&&!stationView)stationView={x:s.cx,y:s.cy};
    moveTo(point[0],point[1],1750);
  }
  function finishTrip(){
    if(!trip)return;
    const {station,after}=trip;scenes[current].zoom=trip.zoom;trip=null;sceneMix=1;pinDirty=true;fovLift=0;skip.hidden=true;
    if(Number.isInteger(station)&&current==="lesson")flyStation(station);
    stage.classList.remove('in-passage');pins.inert=false;if(after)after();
  }
  function activate(key,station=null){
    if(key==='lesson'&&current==='campus')stopIntro();
    const active=++selection;if(!ready){Promise.all(pending).then(()=>{if(active===selection)activate(key,station)});return}
    if(!scenes[key]?.surface){loadScene(scenes[key]).then(()=>{if(selection===active)activate(key,station)});return}
    endFlight(false);finishTrip();stopIntro();aim=null;
    const to=scenes[key], from=scenes[current];
    if(from===to){
      if(station===null)moveTo(...home(to),1600);else flyStation(station);
      return;
    }
    clearTimeout(wake);wake=0;resetView(to);
    const door=key==='lesson' && station===null;
    if(moving()){
      trip={from,door,x:from.cx,y:from.cy,zoom:to.zoom,start:performance.now(),ms:door?1240:1090,travel:current==='campus'?1:-1};
      skip.hidden=false;sceneMix=0;stage.classList.add('in-passage');pins.inert=true;
    }
    if(trip)trip.station=station;
    current=key;if(current==='campus')epoch=performance.now();
    sceneUI();makePins();request();
  }
  function pan(dx,dy){
    if(!ready)return;
    finishTrip();stopIntro();
    const s=scenes[current];
    const edge=clamp(Math.atan(.482*s.viewRise*s.zoom*width/height)/s.arc,0,.5),top=Math.min(.5,.482*s.zoom);
    const x=clamp((aim?.x??s.cx)+dx,edge,1-edge), y=clamp((aim?.y??s.cy)+dy,top,1-top);
    if(moving())aim={x,y};else{aim=null;s.cx=x;s.cy=y;pinDirty=true}
    request();
  }
  new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting;
    if(!inView){cancelAnimationFrame(frame);frame=0;clearTimeout(wake);wake=0;lastDraw=0}
    else request();
  }).observe(surface);
  surface.addEventListener('pointermove',event=>{
    if(!moving()||press||event.target.closest(controlSelector))return;
    const r=surface.getBoundingClientRect();depth.toX=clamp((event.clientX-r.left)/r.width*2-1,-1,1);
    depth.toY=clamp((event.clientY-r.top)/r.height*2-1,-1,1);request();
  },{passive:true});
  surface.addEventListener('pointerleave',()=>{depth.toX=depth.toY=0;request()},{passive:true});
  // Keep the pressed control under the pointer during the intro. A new
  // press owns its gesture, including the first press after a panorama drag.
  const controlSelector='button,a,summary,select,input,textarea,[role=button]';
  const slop=7;
  let press=null,blocked=null;
  function beginControl(e){
    if(!e.isPrimary||e.button!==0)return;
    blocked=null;press=null;suppressClick=false;
    const target=e.target.closest('button');
    if(!target||!stage.contains(target))return;
    if(target.closest('#pins,.npc25d-layer')||target.matches('.npc25d-actor')){
      stopIntro();aim=null;
    }
    press={target,id:e.pointerId,x:e.clientX,y:e.clientY};
    if(target.hasPointerCapture(e.pointerId)||e.buttons===1)target.setPointerCapture(e.pointerId);
  }
  function trackControl(e){
    if(press?.id!==e.pointerId)return;
    if(Math.hypot(e.clientX-press.x,e.clientY-press.y)>=slop)blocked=press.target;
    if(e.type!=='pointermove')press=null;
  }
  stage.addEventListener('pointerdown',beginControl,true);
  for(const name of ['pointermove','pointerup','pointercancel'])
    stage.addEventListener(name,trackControl,true);
  stage.addEventListener('click',e=>{
    if(e.detail&&blocked?.contains(e.target)){
      e.preventDefault();e.stopImmediatePropagation();
    }
    blocked=null;
  },true);
  let suppressClick=false;
  surface.addEventListener('pointerdown',e=>{
    if(!ready||e.button!==0||!e.isPrimary||e.target.closest(controlSelector))return;
    if(flying)endFlight(false);
    if(drift?.intro && e.target===surface)stopIntro();
    aim=null;suppressClick=false;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,v:0,started:false};
  });
  surface.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const px=drag.x-e.clientX,py=drag.y-e.clientY;
    if(!drag.started){
      if(px*px+py*py<slop*slop)return;
      drag.started=true;suppressClick=true;surface.setPointerCapture(e.pointerId);surface.classList.add('dragging');
    }
    const s=scenes[current], dx=px*.964*s.h/(height*s.w);
    drag.v=.42*drag.v+.58*dx/Math.max(6,e.timeStamp-drag.time);pan(dx,py*.964/height);
    drag.x=e.clientX;drag.y=e.clientY;drag.time=e.timeStamp;
  });
  function release(e){
    // A touch starts with implicit capture on the panel. Its bubbling loss is the
    // handoff to the panorama, not the end of the user's swipe.
    if(e.type==='lostpointercapture' && e.target!==surface)return;
    if(!drag||e.pointerId!==drag.id)return;
    if(drag.started && e.type==='pointerup' && moving() && e.timeStamp-drag.time<90)pan(clamp(drag.v*95,-.065,.065),0);
    const wasDragged=drag.started;drag=null;surface.classList.remove('dragging');pinDirty=true;
    if(wasDragged&&guided?.phase==='travel')showStop(guided.index>=0?guided.index:guided.key);
    request();
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(event,release);
  surface.addEventListener('pointerleave',e=>{if(drag&&!drag.started)release(e)});
  surface.addEventListener('keydown',e=>{
    if(e.target!==surface)return;
    const delta={ArrowLeft:[-.036,0],ArrowRight:[.036,0],ArrowUp:[0,-.016],ArrowDown:[0,.016]}[e.key];
    if(delta){e.preventDefault();pan(...delta)}
    if(e.key==='Home'||e.key==='End'){
      e.preventDefault();finishTrip();const s=scenes[current];
      moveTo(e.key==='Home'?home(s)[0]:.96,home(s)[1],440);
    }
  });
  $('turnLeft').onclick=()=>pan(-.045,0);$('turnRight').onclick=()=>pan(.045,0);
  tour.onclick=()=>drift?.intro?moveTo(...home(scenes.campus),160):intro();
  let openDetail;
  const roomChoice=stage.querySelector('.room-choice');
  const goalsPanel=$('room-goals');
  if(roomChoice){
    paintControl(goalsBtn,'Goals','Mục tiêu','craft-layers');
    const detail=$('board-detail'),picture=detail.querySelector('img');
    function setBoardScale(closeup){
      detail.dataset.closeup=String(closeup);
      const info=scenes.lesson.info;
      picture.alt=closeup?'Bảng và tivi lớp '+info.room+' · English 9 – Unit 5: Our Experiences':info.alt;
      picture.src=closeup?boardPreview(scenes.lesson):inline[info.file.split('/').pop().replace('-8k.webp','-clean.webp')];
      $('board-size').textContent=closeup?'Toàn cảnh':'Cận bảng';
      $('board-size').setAttribute('aria-label',closeup?'Full view · Toàn cảnh':'Board close-up · Cận bảng');
    }
    $('board-size').onclick=()=>setBoardScale(detail.dataset.closeup!=='true');
    $('board-photo').onclick=()=>openDetail(false);
    openDetail=instant=>{
      const info=scenes.lesson.info;
      $('board-class').textContent='Class '+info.room+' board · Bảng lớp '+info.room;
      setBoardScale(true);if(instant)detail.showModal();else focusFlight(false,()=>detail.showModal());
    };
    $('board-close').onclick=()=>detail.close();
    $('board-pottery').onclick=e=>goClay(e,true);
    detail.addEventListener('close',()=>{if(!flying)focusFlight(true,()=>{})});
    const close=goalsPanel.lastElementChild;
    close.onclick=()=>goalsPanel.close();
    goals.forEach((text,i)=>{
      const button=document.createElement('button');
      button.type='button';button.textContent=text;
      button.onclick=()=>{goalsPanel.close();goalRows[i]?.caption.click()};
      goalsPanel.insertBefore(button,close);
    });
    for(const btn of roomChoice.querySelectorAll('[data-room]'))btn.onclick=async()=>{
      if(!ready||current!=='lesson')return;
      const turn=++selection;endFlight(false);finishTrip();stopIntro();aim=null;
      const from=scenes.lesson;
      if(from.info.room===btn.dataset.room){moveTo(...home(from),500);return}
      const to=scenes.annex;
      if(!to.surface)await loadScene(to);
      if(turn!==selection||current!=='lesson')return;
      scenes.annex=from;scenes.lesson=to;resetView(to);
      if(moving()){
        trip={from,zoom:to.zoom,start:performance.now(),ms:1100,travel:to.info.room==='9/6'?1:-1};
        skip.hidden=false;sceneMix=0;stage.classList.add('in-passage');pins.inert=true;
      }
      sceneUI();makePins();request();
    };
  }
  goalsBtn.onclick=()=>{
    finishTrip();
    if(goalsPanel){goalsPanel.showModal();return}
    const s=scenes.lesson,back=s.cx>.796;
    moveTo(back?home(s)[0]:.851,.505,550);
  };
  for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>activate(b.dataset.view);
  const lights={morning:'clear',noon:'soft',golden:'gold'};
  function light(mode){
    stage.dataset.light=mode;
    for(const b of document.querySelectorAll('.lightSwitch button'))b.setAttribute('aria-pressed',String(b.dataset.light===mode));
    document.documentElement.dataset.light=lights[mode];
  }
  for(const b of document.querySelectorAll('.lightSwitch button'))b.onclick=()=>light(b.dataset.light);
  light(Object.keys(lights).find(k=>lights[k]===document.documentElement.dataset.light)||'morning');
  $('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await stage.requestFullscreen()}catch{}};
  document.addEventListener('fullscreenchange',()=>{$('expand').setAttribute('aria-pressed',String(Boolean(document.fullscreenElement)));dirty=true;request()});
  window.addEventListener('school:motion',()=>{
    if(!ready)return;
    stopGuidedTour();
    if(SchoolRoom.reduced){depth.x=depth.y=depth.toX=depth.toY=0;if(drift?.intro)resetView(scenes.campus);stopIntro();aim=null;finishTrip();pinDirty=true}
    clearTimeout(wake);wake=0;sceneUI();request();
  });
  new ResizeObserver(()=>{
    if(!ready)return;
    const before=compact(),s=scenes[current],nearHome=Math.abs(s.cx-home(s)[0])<.002;
    dirty=true;
    if(before!==(surface.clientWidth/surface.clientHeight<.84)&&nearHome&&!trip){size();resetView(s)}
    request();
  }).observe(surface);
  const stationToggle = $('station-toggle');
  const dock = stationToggle.closest('.spatial-dock');
  stationToggle.addEventListener('click', () => {
    const closing = stationToggle.getAttribute('aria-expanded') === 'true';
    for (const id of stationToggle.getAttribute('aria-controls').split(' ')) {
      $(id).hidden = closing;
      $(id).inert = closing;
    }
    dock.classList.toggle('is-collapsed', closing);
    stationToggle.setAttribute('aria-expanded', String(!closing));
    stationToggle.setAttribute('aria-label', closing ? 'Mở rộng bảng trạm · Show stations' : 'Thu gọn bảng trạm · Hide stations');
    stationToggle.querySelector('.station-action').textContent = closing ? 'Mở rộng' : 'Thu gọn';
    pinDirty = true;
    request();
  });
  const hudResize = new ResizeObserver(()=>{pinDirty=true;request()});
  for(const elem of stage.querySelectorAll('.scene-caption,.camera-tools,.spatial-dock,.tour-header'))hudResize.observe(elem);
  document.addEventListener('visibilitychange',()=>{
    clearTimeout(wake);wake=0;
    if(document.hidden){stopGuidedTour();cancelAnimationFrame(frame);frame=0}else request();
  });
  const settings=stage.querySelector('.options');
  document.addEventListener('pointerdown',e=>{if(settings.open&&!settings.contains(e.target))settings.open=false});
  function makeCaption(en, vi) {
    const label = document.createElement('span');
    label.className = 'tour-label';
    for (const [lang, value] of [['en', en], ['vi', vi]]) {
      const line = document.createElement('span');
      line.lang = lang;
      line.textContent = value;
      if (label.childElementCount) label.append(" ");
      label.append(line);
    }
    return label;
  }

  function controlIcon(symbol) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'ui-icon');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const use = document.createElementNS(ns, 'use');
    use.setAttribute('href', '#' + symbol);
    svg.append(use);
    return svg;
  }

  function paintControl(el, en, vi, icon, keepName = false) {
    if (!el) return;
    const label = makeCaption(en, vi);
    const mark = typeof icon === 'string' ? controlIcon(icon) : icon;
    el.replaceChildren(...(mark ? [mark, label] : [label]));
    el.classList.add('tour-control');
    if (!keepName) el.setAttribute('aria-label', en + ' · ' + vi);
  }

  function installControlLabels() {
    const controls = [
      ['.tour-back','Back','Quay lại'], ['.tour-header summary','Settings','Cài đặt'],
      ['button[data-open-qr]','QR code','Mã QR'], ['#turnLeft','Pan left','Xoay trái'],
      ['#turnRight','Pan right','Xoay phải'], ['button[data-view=campus]','Courtyard','Sân trường'],
      ['button[data-view=lesson]',lesson.grade===7?'Class 7/2':'Classroom',lesson.grade===7?'Lớp 7/2':'Lớp học'], ['#close-activity,#closeHelp,.hud-close,.qr-close','Close','Đóng','craft-close'],
      ['#class-toggle','Tools','Công cụ','craft-grid'], ['#vi-toggle','VI','Tiếng Việt','craft-globe'],
      ['button[data-light=morning]','Morning','Buổi sáng'], ['button[data-light=noon]','Noon','Buổi trưa'],
      ['button[data-light=golden]','Sunset','Hoàng hôn'], ['#projectorBtn','Projector','Máy chiếu'],
      ['#help','Guide','Hướng dẫn'], ['#expand','Fullscreen','Toàn màn hình'],
      ['a.qr-local','Open locally','Mở trên máy']
    ];
    for (const [selector, en, vi, symbol] of controls) {
      for (const el of document.querySelectorAll(selector)) {
        paintControl(el, en, vi, symbol || el.querySelector('svg,img'));
      }
    }

    // Learning and language controls replace their own contents when the state changes.
    // Observe only their control containers; camera transforms never trigger this work.
    function labelButton(b) {
      if (b.matches('#vi-toggle')) {
        if (!b.querySelector('.tour-label')) paintControl(b, 'VI', 'Tiếng Việt', 'craft-globe');
        return;
      }
      if (b.matches('#stops .stop')) {
        if (b.querySelector('.tour-label')) return;
        const index = [...b.parentElement.children].indexOf(b);
        const number = document.createElement('span');
        number.className = 'tour-number';
        number.textContent = b.textContent;
        paintControl(b, ...stationLabels[index], number, true);
        return;
      }
      if (b.matches('.tour-control') || b.querySelector(':scope > .tour-action-label')) return;
      let words;
      if (b.matches('.rate52 button,.film52-rates button,.video52-pace button')) words = ['Speed','Tốc độ'];
      else if (b.matches('.review-index')) words = ['Question','Câu hỏi'];
      else if (b.matches('.choice')) words = ['Answer','Trả lời'];
      else if (b.matches('.film52-play')) words = /tạm dừng|pause/i.test(b.getAttribute('aria-label') + ' ' + b.textContent) ? ['Pause','Tạm dừng'] : ['Play','Phát'];
      else if (b.matches('.film52-again')) words = ['Replay','Xem lại'];
      else if (b.matches('.film52-restore,.load52')) words = ['Lesson film','Phim bài học'];
      else if (b.matches('.film52-local summary,.file52 summary') && !b.querySelector('.bi')) words = ['Local video','Video trên máy'];
      else if (b.matches('.film52-transcript summary')) words = ['Transcript','Lời thoại'];
      else if (b.matches('.dialogue-turn,.cue,.cues52 button')) words = ['Listen','Nghe'];
      else if (b.matches('.food52-pick,.memory-card')) words = ['Select','Chọn'];
      if (words) {
        const caption = makeCaption(...words);
        caption.classList.add('tour-action-label');
        // The original answer, rate, progress number or media state stays above its caption.
        b.append(" ",caption);
        if (b.matches('.film52-play,.film52-again,.film52-restore,.load52')) b.setAttribute('aria-label', words.join(' · '));
      } else if (b.querySelector('.bi .en-line') && b.querySelector('.bi .vi-line')) {
        b.classList.add('tour-text-control');
      }
    }
    const selector = 'button,summary,a.qr-local';
    function scan(root) {
      if (!(root instanceof Element)) return;
      if (root.matches(selector)) labelButton(root);
      root.querySelectorAll(selector).forEach(labelButton);
    }
    const observer = new MutationObserver(records => {
      const roots = new Set();
      for (const record of records) {
        const owner = record.target.closest?.(selector);
        if (owner) roots.add(owner);
        for (const added of record.addedNodes) if (added.nodeType === 1 && !added.matches('.tour-label,.tour-number')) roots.add(added);
      }
      for (const root of roots) if (root.isConnected) scan(root);
    });
    for (const region of [document.querySelector('.spatial-dock'), document.querySelector('.options-sheet'),
        $('activity'), $('helpDialog'), $('qr-dialog')]) {
      if (region) { scan(region); observer.observe(region, {childList:true, subtree:true}); }
    }
  }

  document.addEventListener('DOMContentLoaded', installControlLabels, {once:true});
  window.Pano={visitFood,select(index,focus){if(focus)activate('lesson',index)},setCompleted,collapse(){}};
  Promise.all(pending).then(()=>{
    startRenderer();
    if(renderer)stage.dataset.renderer='webgl';else startFlat();
    ready=true;
    const params=new URLSearchParams(location.search);
    if(roomChoice&&params.get('room')==='9/6'&&scenes.annex?.info.room==='9/6'){
      [scenes.lesson,scenes.annex]=[scenes.annex,scenes.lesson];
    }
    if(params.get('returned3d')==='1')window.dispatchEvent(new CustomEvent('edu:v6-bonus',{detail:{source:'dish3d'}}));
    const stParam=params.get('station');
    let stIdx=stParam!==null?(/^\d+$/.test(stParam)?Number(stParam):stops.findIndex(s=>s.id===stParam)):-1;
    if(params.get('view')==='lesson'||(stIdx>=0&&stIdx<stops.length)){
      current='lesson';
      size();resetView(scenes.lesson);sceneUI();makePins();epoch=performance.now();
      autoButton.disabled=false;
      sync25D();request();
      if(stIdx>=0&&stIdx<stops.length){
        const enterStation=()=>window.CourtyardLesson.open(stIdx,true);
        if(window.CourtyardLesson)enterStation();
        else window.addEventListener('courtyard:lesson-ready',enterStation,{once:true});
      }
    }else{
      size();resetView(scenes.campus);sceneUI();makePins();epoch=performance.now();
      autoButton.disabled=false;
      if(moving())intro();
      sync25D();request();
    }
    if(params.has('returned3d')){
      const ticket=selection,complete=()=>{if(params.get('board')==='1'&&current==='lesson'&&openDetail&&!activity.open)openDetail(true)};
      if(!renderer||!moving()||activity.open){if(!activity.open)complete();return}
      // Paint the first pose and upload the cast before starting the returning camera clock.
      arrival=true;stage.classList.add('arrival');
      function enter(){
        arrival=null;stage.classList.remove('arrival');pinDirty=true;
        if(ticket!==selection||activity.open||trip||flying||inBackground()){request();return}
        focusFlight(true,complete,1);
      }
      requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(enter)));
    }
  });
})();