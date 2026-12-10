import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const helper = fileURLToPath(new URL("./portal_contrast_v63.py", import.meta.url));
const ticks = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

function sessionProbe() {
  const state = window.frameAudit = { phase: 1, effects: [], count: 0, moves: [] };
  const register = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (type, ...args) {
    if (["pointermove", "mousemove", "deviceorientation"].includes(type)) state.moves.push(type);
    return register.call(this, type, ...args);
  };
  const original = Element.prototype.animate;
  Element.prototype.animate = function (...args) {
    const effect = original.apply(this, args);
    // Pin only real page entry animations, at a specified time in their own timeline.
    effect.pause();
    effect.currentTime = Number(effect.effect.getTiming().duration) * state.phase;
    state.effects.push(effect);
    state.count++;
    return effect;
  };
}

function planShots() {
  const sections = [...document.querySelectorAll("main > section")];
  const height = innerHeight, head = document.querySelector(".bar").offsetHeight;
  const limit = document.documentElement.scrollHeight - height;
  const clamp = v => Math.max(0, Math.min(1, v));
  const top = el => el.getBoundingClientRect().top + scrollY;
  const shots = [];
  const add = (name, pos, phase = 1) => shots.push({ name, progress: clamp(pos), y: Math.round(clamp(pos) * limit), phase });
  sections.forEach((s, i) => add("chapter-" + (i+1), (top(s)-head)/limit));
  for (let i=1; i<sections.length; i++) {
    const start = clamp((top(sections[i])-height)/limit);
    const end = clamp((top(sections[i])-head)/limit);
    const prefix = "transition-" + i + "-";
    add(prefix+"before", Math.max(0,start-.001), 0);
    for (const fraction of [0,.25,.50,.95]) add(prefix+Math.round(100*fraction), start+(end-start)*fraction, fraction);
  }
  // Longer mobile chapters contain copy that cannot fit in a single viewport.
  for (const [i, el] of [...document.querySelectorAll(".lesson-copy,.objects,.practice-card img,.classroom-gallery figure,.classroom-gallery h3,.steps li,.teach-actions,footer")].entries()) {
    const centre = top(el)+el.getBoundingClientRect().height/2;
    add("detail-"+i,(centre-(height+head)/2)/limit);
  }
  return shots.sort((a,b)=>a.y-b.y);
}

function getRuns() {
  const bar = document.querySelector(".bar").getBoundingClientRect().bottom;
  const runs = [];
  const clip = (r, header) => {
    const l=Math.max(r.left,0), t=Math.max(r.top,header?0:bar);
    const w=Math.min(r.right,innerWidth)-l, h=Math.min(r.bottom,innerHeight)-t;
    if(w<2 || h<2) return null;
    return { rect:[l,t,w,h], visible:w*h/(r.width*r.height) };
  };
  const tree=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  let node, index=0;
  while((node=tree.nextNode())) {
    const value=node.nodeValue, el=node.parentElement, n=index++;
    if(!value.trim() || !el || el.closest('script,style,noscript,[hidden],[aria-hidden="true"],.sr')) continue;
    const s=getComputedStyle(el);
    if(s.visibility!=="visible") continue;
    const range=new Range();
    range.setStart(node,value.length-value.trimStart().length);
    range.setEnd(node,value.trimEnd().length);
    const rgba=s.color.match(/[\d.]+/g).map(Number);
    if(rgba.length===3) rgba.push(1);
    let opacity=1;
    for(let p=el;p;p=p.parentElement) opacity*=Number(getComputedStyle(p).opacity);
    if(opacity===0) continue;
    const px=parseFloat(s.fontSize), bold=parseInt(s.fontWeight,10)>=700;
    const threshold=px>=24 || (bold && px>=56/3) ? 3 : 4.5;
    for(const [index,r] of [...range.getClientRects()].entries()) {
      const pos=clip(r,!!el.closest(".bar,.skip"));
      if(pos) runs.push({key:n+"."+index+" "+value.trim().slice(0,60),...pos,rgba,opacity,threshold});
    }
  }

  // These two V6.2 question previews contain text in the raster. Coordinates are in
  // their original 768 × 424 card, and are projected into the real displayed frame.
  const boxes=[["topic",48,40,530,40,22,true],["counter",636,39,83,40,22,false],
    ["question",48,96,670,137,34,true]];
  for(let i=0;i<4;i++) {
    const x=49+(i%2)*342,y=246+Math.floor(i/2)*65;
    boxes.push(["letter-"+i,x+10,y+5,30,41,22,true],["option-"+i,x+46,y+4,275,42,23,false]);
  }
  for(const [i,img] of [...document.querySelectorAll(".practice-card img")].entries()) {
    if(!img.complete || !img.naturalWidth) continue;
    const r=img.getBoundingClientRect(), k=r.width/768;
    for(const [label,x,y,w,h,size,bold] of boxes) {
      const pos=clip(new DOMRect(r.left+x*k,r.top+y*k,w*k,h*k),false);
      if(!pos) continue;
      const px=size*k, threshold=px>=24 || (bold && px>=56/3) ? 3 : 4.5;
      runs.push({key:"practice-"+i+" "+label,...pos,threshold,imageText:true});
    }
  }
  return runs;
}

function pixelWorker() {
  const child=spawn(process.env.PORTAL_TEST_PYTHON || "python",["-B","-u",helper],
    {windowsHide:true,stdio:["pipe","pipe","inherit"]});
  const replies=createInterface({input:child.stdout})[Symbol.asyncIterator]();
  const exited=new Promise((resolve,reject)=>{
    child.once("error",reject);
    child.once("close",code=>code===0?resolve():reject(new Error("Contrast worker exit "+code)));
  });
  // Both streams are local and each response belongs to exactly one pair of screenshots.
  return {
    async sample(message) {
      await new Promise((ok,fail)=>child.stdin.write(JSON.stringify(message)+"\n",error=>error?fail(error):ok()));
      const line=await replies.next();
      assert(!line.done,"Contrast worker stopped prematurely");
      const result=JSON.parse(line.value);
      assert(!result.error,result.error);
      return result.rows;
    },
    async close() { child.stdin.end(); await exited; }
  };
}

async function raster(tab) {
  return (await tab.call("Page.captureScreenshot",{
    format:"png",fromSurface:true,captureBeyondViewport:false
  })).data;
}

async function picturePair(tab, worker, width) {
  const runs=await tab.js("("+getRuns.toString()+")()");
  const dpr=await tab.js("devicePixelRatio");
  const signature="JSON.stringify([scrollY,document.fonts.status,...[...document.querySelectorAll('video')].map(v=>[v.currentTime,v.paused])])";
  const before=await tab.js(signature);
  const ink=await raster(tab);
  await tab.js("document.getElementById('audit-clear').disabled=false; ("+ticks.toString()+")()");
  let clear;
  try { clear=await raster(tab); }
  finally { await tab.js("document.getElementById('audit-clear').disabled=true; ("+ticks.toString()+")()"); }
  assert.equal(await tab.js(signature),before,"Font, scroll or presentation time changed between paired frames");
  return { rows:await worker.sample({width,dpr,runs,ink,clear}), ink, clear };
}

async function primeVideo(tab,id,reduced) {
  const selector="#"+id+"-video";
  await tab.scroll(selector);
  const state=await tab.js("("+ (async function(id,reduced) {
    const v=document.getElementById(id+"-video");
    const p=new Image(); p.src=v.poster; await p.decode();
    if(reduced) return {mode:"poster",width:p.naturalWidth,height:p.naturalHeight,paused:v.paused,src:v.hasAttribute("src")};
    const button=v.parentElement.querySelector("button");
    function frameAt(check,action) {
      return new Promise((resolve,reject)=>{
        let token;
        const timeout=setTimeout(()=>{v.cancelVideoFrameCallback(token);reject(Error("No decoded video frame: "+id));},4500);
        const frame=(_,f)=>{
          if(check(f)){clearTimeout(timeout);resolve(f.mediaTime);}
          else token=v.requestVideoFrameCallback(frame);
        };
        token=v.requestVideoFrameCallback(frame); action();
      });
    }
    await frameAt(f=>f.presentedFrames>0,()=>button.click());
    button.click();
    const seeked=new Promise((ok,fail)=>{
      const timeout=setTimeout(()=>fail(Error("Seek did not settle: "+id)),4500);
      v.addEventListener("seeked",()=>{clearTimeout(timeout);ok();},{once:true});
    });
    const [time]=await Promise.all([frameAt(f=>Math.abs(f.mediaTime-1)<.052,()=>{v.currentTime=1}),seeked]);
    return {mode:"decoded",width:v.videoWidth,height:v.videoHeight,ready:v.readyState,time,paused:v.paused,seeking:v.seeking};
  }).toString()+")("+JSON.stringify(id)+","+reduced+")");
  assert(state.width===800 && state.height===500 && state.paused);
  if(reduced) assert.equal(state.src,false);
  else assert(!state.seeking && state.ready>=2 && Math.abs(state.time-1)<.052,JSON.stringify(state));
  return state;
}

const classroomPhotos = [
  ["class-9-6-board.webp", 960, 720, "Lớp 9/6 · Bảng và tivi", "Class 9/6 · Board and TV"],
  ["class-9-6-rear.webp", 960, 720, "Lớp 9/6 · Góc nhìn từ cuối lớp", "Class 9/6 · View from the back"],
  ["class-9-4-board.webp", 960, 720, "Lớp 9/4 · Bảng và tivi", "Class 9/4 · Board and TV"],
  ["class-9-4-rear.webp", 960, 720, "Lớp 9/4 · Góc nhìn từ cuối lớp", "Class 9/4 · View from the back"],
  ["panorama-9-4.webp", 1024, 241, "Lớp 9/4 · Toàn cảnh phòng học", "Class 9/4 · Classroom panorama"],
  ["panorama-9-6-v2.webp", 1024, 226, "Lớp 9/6 · Toàn cảnh phòng học", "Class 9/6 · Classroom panorama"]
];

async function inspectPhoto(selector) {
  const img = document.querySelector(selector);
  await img.decode();
  const bitmap = await createImageBitmap(img);
  const raw = [bitmap.width, bitmap.height];
  bitmap.close();
  const r = img.getBoundingClientRect();
  const fig = img.closest("figure"), frame = fig.getBoundingClientRect();
  const caption = fig.querySelector("figcaption");
  const screenPixels = [Math.round(r.width * devicePixelRatio), Math.round(r.height * devicePixelRatio)];
  return {
    file: img.currentSrc.split("/").pop(), raw, css: [r.width, r.height], screenPixels, dpr: devicePixelRatio,
    density: Math.min(raw[0] / screenPixels[0], raw[1] / screenPixels[1]),
    caption: [...caption.querySelectorAll("[lang]")].map(el => [el.lang, el.textContent]),
    contained: r.width > 0 && r.height > 0 && getComputedStyle(img).objectFit === "contain" &&
      Math.abs(r.height - r.width * raw[1] / raw[0]) < .1 && r.left >= frame.left && r.right <= frame.right &&
      r.top >= frame.top && r.bottom <= caption.getBoundingClientRect().top + .1 &&
      frame.left >= 0 && frame.right <= innerWidth && fig.scrollWidth <= fig.clientWidth &&
      document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth
  };
}

function galleryGeometry() {
  const gallery = document.querySelector(".classroom-gallery");
  const figures = [...gallery.querySelectorAll("figure")].map(el => el.getBoundingClientRect());
  const [a, b, c, d, p, q] = figures;
  const title = gallery.querySelector("h3").getBoundingClientRect();
  const near = (x, y) => Math.abs(x - y) < .1;
  return figures.length === 6 && near(a.top, b.top) && near(c.top, d.top) &&
    near(a.left, c.left) && near(b.left, d.left) && near(a.width, b.width) && near(c.width, d.width) &&
    a.right < b.left && a.bottom < c.top && c.bottom < title.top && title.bottom < p.top &&
    p.bottom < q.top && near(p.left, q.left) && near(p.width, q.width);
}

export async function checkClassroomPhotos(tab, run, w, save = false) {
  const photos = [];
  for (const [i, [file, width, height, vi, en]] of classroomPhotos.entries()) {
    const selector = ".classroom-gallery > figure:nth-of-type(" + (i + 1) + ") img";
    await tab.scroll(selector);
    const detail = await tab.js("(" + inspectPhoto.toString() + ")(" + JSON.stringify(selector) + ")");
    assert.equal(detail.file, file);
    assert.deepEqual(detail.raw, [width, height]);
    assert.deepEqual(detail.caption, [["vi", vi], ["en", en]]);
    assert(detail.contained && detail.density >= 1, "Photo fit or source pixel density: " + JSON.stringify(detail));
    if (save) fs.writeFileSync(path.join(run, "classroom-" + w + "-" + (i+1) + ".png"), Buffer.from(await raster(tab), "base64"), {flag:"wx"});
    photos.push(detail);
  }
  assert(await tab.js("(" + galleryGeometry.toString() + ")()"), "Expected a 2×2 grid followed by two stacked panoramas");
  return photos;
}

async function touchScenes(tab) {
  const selector=".cover picture,.cover img,.frame video,.strip img,.classroom-gallery img";
  const signature="JSON.stringify([...document.querySelectorAll("+JSON.stringify(selector)+")].map(e=>{const s=getComputedStyle(e);return [s.transform,s.translate,e.style.transform]}))";
  assert(await tab.js("matchMedia('(pointer: coarse)').matches"));
  const before=await tab.js(signature);
  const values=JSON.parse(before);
  assert(values.every(([matrix,shift])=>matrix==="none" && shift==="none"));
  await tab.js("for(const e of document.querySelectorAll("+JSON.stringify(selector)+")) for(const x of [14,210]) e.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'touch',clientX:x,clientY:155}));");
  await tab.js("("+ticks.toString()+")()");
  assert.equal(await tab.js(signature),before);
  assert.deepEqual(await tab.js("frameAudit.moves"),[]);
  assert.equal(await tab.js("document.querySelectorAll('img[decoding=async]').length"),0);
}

async function sampleMode(context,w,h,reduced,worker) {
  const {cdp,newTab,portal,run}=context;
  const mode=reduced?"reduced":"normal", tab=await newTab(cdp);
  const summary={viewport:w+"×"+h,mode,states:0,chapters:0,transitions:0,details:0,comparisons:0,
    minNormal:null,minLarge:null,maxBgStd:0,review:0,fail:0,gaps:0,failedAt:[],reviewAt:[]};
  const keep=(name,body)=>fs.writeFileSync(path.join(run,name),Buffer.from(body,"base64"),{flag:"wx"});
  const detailFile=path.join(run,"contrast-"+w+"-"+mode+".jsonl");
  const log=fs.openSync(detailFile,"wx");
  try {
    await tab.viewport(w,h,true);
    await tab.media(reduced);
    await tab.call("Page.addScriptToEvaluateOnNewDocument",{source:"("+sessionProbe.toString()+")()"});
    await tab.go(portal);
    await tab.js("document.fonts.ready.then(()=>true)");
    assert.deepEqual(await tab.js("[innerWidth,innerHeight,document.documentElement.clientWidth,visualViewport.scale]"),[w,h,w,1]);
    assert.equal(await tab.js("document.fonts.status"),"loaded");
    await touchScenes(tab);
    summary.coarse=true;
    summary.videoFrames={};
    for(const id of ["pho","pottery"]) summary.videoFrames[id]=await primeVideo(tab,id,reduced);
    for(const sel of [".rail",".practice-card:nth-child(1) img",".practice-card:nth-child(2) img"]) await tab.scroll(sel);
    summary.photos=await checkClassroomPhotos(tab,run,w,!reduced&&w===412);
    await tab.js("Promise.all([...document.images].filter(e=>e.currentSrc).map(e=>e.decode())).then(()=>true)");
    await tab.js("("+ (function(){
      // Hold the native strip during paired readbacks. Global motion stays in the mode under test.
      document.querySelector(".rail").dispatchEvent(new PointerEvent("pointerdown",{pointerType:"touch",bubbles:true}));
      const style=document.createElement("style");style.id="audit-clear";
      style.textContent="* { -webkit-text-fill-color: transparent !important; text-shadow: none !important }";
      document.head.append(style);style.disabled=true;
    }).toString()+")()");
    const shots=await tab.js("("+planShots.toString()+")()");
    const keys=new Set();
    for(const shot of shots) {
      await tab.js("for(const a of frameAudit.effects.splice(0)){try{a.finish()}catch{a.cancel()}} frameAudit.phase="+shot.phase+"; scrollTo({top:"+shot.y+",behavior:'instant'});");
      await tab.js("("+ticks.toString()+")()");
      await tab.js("("+ticks.toString()+")()");
      const layout=await tab.js("({y:scrollY,fonts:document.fonts.status,overflow:document.documentElement.scrollWidth>innerWidth, badImg:[...document.images].some(i=>i.currentSrc && (!i.complete||!i.naturalWidth)), motion:document.getAnimations().some(a=>a.playState==='running')})");
      assert(layout.fonts==="loaded" && !layout.overflow && !layout.badImg && !layout.motion,JSON.stringify(layout));
      const pair=await picturePair(tab,worker,w);
      assert(pair.rows.length>0,"Empty sample "+shot.name);
      const flagged=pair.rows.filter(row=>row.low||row.gap);
      let confirmed=new Map();
      if(flagged.length) {
        const rerun=await picturePair(tab,worker,w);
        confirmed=new Map(rerun.rows.map(row=>[row.key,row]));
      }
      let sampleFail=false,sampleReview=false;
      for(const row of pair.rows) {
        keys.add(row.key); summary.comparisons++;
        if(row.gap) summary.gaps++;
        if(row.ratio!==undefined) {
          const key=row.threshold===3?"minLarge":"minNormal";
          summary[key]=summary[key]===null?row.ratio:Math.min(summary[key],row.ratio);
          summary.maxBgStd=Math.max(summary.maxBgStd,row.bgStd);
        }
        const repro=confirmed.get(row.key);
        if(row.low && repro?.low) {
          summary.fail++;sampleFail=true;row.status="FAIL";row.repeatRatio=repro.ratio;
        } else if(row.variable || row.low || row.gap) {
          summary.review++;sampleReview=true;row.status="REVIEW";
        } else row.status="PASS";
      }
      if(sampleFail || sampleReview) {
        const name=w+"-"+mode+"-"+shot.name;
        if(sampleFail) summary.failedAt.push(shot.name);
        if(sampleReview) summary.reviewAt.push(shot.name);
        keep(name+"-ink.png",pair.ink);keep(name+"-backdrop.png",pair.clear);
      }
      fs.writeSync(log,JSON.stringify({shot,scrollY:layout.y,rows:pair.rows})+"\n");
      summary.states++;
      if(shot.name.startsWith("chapter")) summary.chapters++;
      else if(shot.name.startsWith("transition")) summary.transitions++;
      else summary.details++;
    }
    assert.equal(summary.chapters,6);assert.equal(summary.transitions,25);
    assert([...keys].some(k=>k.startsWith("practice-0 option-")) && [...keys].some(k=>k.startsWith("practice-1 option-")));
    const requiredCopy = classroomPhotos.flatMap(([, , , vi, en]) => [vi, en]);
    requiredCopy.push("Toàn cảnh 180° phòng học thực tế", "1. Observe", "2. Speak in pairs", "3. Share");
    for(const label of requiredCopy)
      assert([...keys].some(k=>k.includes(label)),"Unsampled classroom text: "+label);
    if(reduced) {
      assert.equal(await tab.js("frameAudit.count"),0);
      assert(await tab.js("document.querySelector('#motion').getAttribute('aria-pressed')==='true' && [...document.querySelectorAll('video')].every(v=>v.paused&&!v.hasAttribute('src'))"));
    }
    summary.console=tab.errors.length;summary.http=tab.external.size;summary.localErrors=tab.failed.length;
    assert(!summary.console && !summary.http && !summary.localErrors,"Offline frame audit reported errors");
    summary.status=summary.fail?"FAIL":summary.review?"REVIEW":"PASS";
    return summary;
  } finally { fs.closeSync(log);await tab.close(); }
}

export async function auditFrames(context) {
  const worker=pixelWorker(), summaries=[];
  try {
    const sizes=context.sizes||[[360,800],[390,844],[412,915]];
    for(const [w,h] of sizes) for(const reduced of [false,true]) {
      const row=await sampleMode(context,w,h,reduced,worker);
      summaries.push(row);
      console.log("WCAG",row.viewport,row.mode,row.states,row.status,row.minNormal,row.minLarge,"review",row.review,"fail",row.fail);
    }
  } finally { await worker.close(); }
  return summaries;
}
