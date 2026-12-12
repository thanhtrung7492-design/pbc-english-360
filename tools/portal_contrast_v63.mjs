import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const helper = fileURLToPath(new URL("./portal_contrast_v63.py", import.meta.url));
const ticks = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

function planShots() {
  const sections=[...document.querySelectorAll("main > section")], head=document.querySelector(".mast").offsetHeight;
  const max=document.documentElement.scrollHeight-innerHeight, shots=[];
  const top=el=>el.getBoundingClientRect().top+scrollY, bound=y=>Math.max(0,Math.min(max,y));
  const add=(name,y)=>shots.push({name,y:Math.round(bound(y))});
  sections.forEach((el,i)=>add("chapter-"+(i+1),top(el)-head));
  sections.slice(1).forEach((el,i)=>{
    const start=bound(top(el)-innerHeight), end=bound(top(el)-head);
    add("transition-"+i+"-before",start-.001*max);
    for(const f of [0,.25,.50,.95]) add("transition-"+i+"-"+Math.round(f*100),start+(end-start)*f);
  });
  const run=document.querySelector(".gallery-run"), galleryTop=top(run);
  [...run.querySelectorAll(".room-shot")].forEach((s,i)=>{
    const reduced=document.documentElement.dataset.motion==="paused";
    add("classroom-"+(i+1),reduced?top(s)+s.offsetHeight/2-(innerHeight+head)/2:galleryTop+(run.offsetHeight-innerHeight)*Math.min(1,(i+.18)/5));
  });
  for(const [i,el] of [...document.querySelectorAll(".preview,.rail,.practice-prints img,.teach-actions,footer")].entries())
    add("detail-"+i,top(el)+el.offsetHeight/2-(innerHeight+head)/2);
  return shots.sort((a,b)=>a.y-b.y);
}
function getRuns() {
  const modal=document.querySelector("dialog[open]"), header=document.querySelector(".mast").getBoundingClientRect();
  const dockRect=document.querySelector(".dock").getBoundingClientRect(), runs=[];
  // Chromium rounds the output width to a device pixel. The Python sampler rounds
  // its regions outwards. Keep every sampled pixel on the content side of fixed UI.
  const rasterScale=Math.round(innerWidth*devicePixelRatio)/innerWidth;
  const lower=v=>(Math.floor(v*Math.min(devicePixelRatio,rasterScale))-.01)/rasterScale;
  const upper=v=>(Math.ceil(v*Math.max(devicePixelRatio,rasterScale))+.01)/rasterScale;
  const dock={left:lower(dockRect.left),right:upper(dockRect.right),top:lower(dockRect.top),bottom:upper(dockRect.bottom)};
  const screen={left:0,top:0,right:innerWidth,bottom:innerHeight};
  function intersect(a,b) {
    const left=Math.max(a.left,b.left),top=Math.max(a.top,b.top),right=Math.min(a.right,b.right),bottom=Math.min(a.bottom,b.bottom);
    return right>left && bottom>top ? {left,top,right,bottom}:null;
  }
  function parts(rect,el) {
    let r=intersect(rect,screen); if(!r) return [];
    if(modal) {
      if(!modal.contains(el)) return [];
      r=intersect(r,modal.getBoundingClientRect());
    } else if(!el.closest(".mast,.skip")) r=intersect(r,{...screen,top:upper(header.bottom)});
    const rail=el.closest(".rail");
    if(r && rail) r=intersect(r,rail.getBoundingClientRect());
    if(!r) return [];
    let blocks=[r];
    // Clip the exact rectangle occupied by the foreground dock before testing text behind it.
    if(!modal && !el.closest(".dock") && intersect(r,dock)) {
      blocks=[{...r,bottom:Math.min(r.bottom,dock.top)},{...r,top:Math.max(r.top,dock.bottom)},
        {left:r.left,right:Math.min(r.right,dock.left),top:Math.max(r.top,dock.top),bottom:Math.min(r.bottom,dock.bottom)},
        {left:Math.max(r.left,dock.right),right:r.right,top:Math.max(r.top,dock.top),bottom:Math.min(r.bottom,dock.bottom)}];
    }
    return blocks.filter(b=>b.right-b.left>2 && b.bottom-b.top>2).map(b=>({
      rect:[b.left,b.top,b.right-b.left,b.bottom-b.top],
      visible:(b.right-b.left)*(b.bottom-b.top)/(rect.width*rect.height)}));
  }
  const tree=document.createTreeWalker(modal||document.body,NodeFilter.SHOW_TEXT);
  let node, id=0;
  while((node=tree.nextNode())) {
    const el=node.parentElement, text=node.nodeValue.trim(), n=id++;
    if(!text || el.closest('style,script,noscript,[hidden],[aria-hidden="true"]')) continue;
    const s=getComputedStyle(el); if(s.visibility!=="visible") continue;
    const range=new Range(); range.setStart(node,node.nodeValue.length-node.nodeValue.trimStart().length);
    range.setEnd(node,node.nodeValue.trimEnd().length);
    const rgba=s.color.match(/[\d.]+/g).map(Number); if(rgba.length===3) rgba.push(1);
    let opacity=1; for(let p=el;p;p=p.parentElement) opacity*=Number(getComputedStyle(p).opacity);
    if(opacity===0) continue;
    const px=parseFloat(s.fontSize), threshold=px>=24 || (parseInt(s.fontWeight,10)>=700 && px>=56/3)?3:4.5;
    for(const [line,rect] of [...range.getClientRects()].entries()) for(const [part,pos] of parts(rect,el).entries())
      runs.push({key:n+"."+line+"."+part+" "+text.slice(0,66),...pos,rgba,opacity,threshold});
  }
  if(modal) return runs;
  // Source-pixel bounds of the printed ink plus its antialiasing margin on the two
  // actual 768 × 424 lesson previews. Keep surrounding option borders out of text runs.
  const printed = [
    [
      ["topic",48,47,381,23,22,true],
      ["counter",640,49,45,23,22,false],
      ["question",49,109,550,81,34,true],
      ["letter-0",60,261,19,20,22,true],
      ["option-0",98,261,110,25,23,false],
      ["letter-1",404,261,15,20,22,true],
      ["option-1",440,260,109,21,23,false],
      ["letter-2",61,326,16,20,22,true],
      ["option-2",98,325,98,26,23,false],
      ["letter-3",404,326,17,20,22,true],
      ["option-3",438,325,106,21,23,false]
    ],
    [
      ["topic",48,47,281,21,22,true],
      ["counter",640,49,45,23,22,false],
      ["question",48,109,603,81,34,true],
      ["letter-0",60,261,19,20,22,true],
      ["option-0",98,260,92,24,23,false],
      ["letter-1",404,261,15,20,22,true],
      ["option-1",440,261,107,23,23,false],
      ["letter-2",61,326,16,20,22,true],
      ["option-2",96,325,133,26,23,false],
      ["letter-3",404,326,17,20,22,true],
      ["option-3",440,326,107,23,23,false]
    ]
  ];
  for(const [i,img] of [...document.querySelectorAll(".practice-prints img")].entries()) {
    if(!img.complete || !img.naturalWidth) continue;
    const r=img.getBoundingClientRect(), style=getComputedStyle(img);
    const left=parseFloat(style.borderLeftWidth), top=parseFloat(style.borderTopWidth);
    const kx=(r.width-left-parseFloat(style.borderRightWidth))/img.naturalWidth;
    const ky=(r.height-top-parseFloat(style.borderBottomWidth))/img.naturalHeight;
    for(const [label,x,y,w,h,size,bold] of printed[i]) {
      const rect=new DOMRect(r.left+left+x*kx,r.top+top+y*ky,w*kx,h*ky);
      const px=size*ky, threshold=px>=24 || (bold && px>=56/3) ? 3 : 4.5;
      for(const [j,pos] of parts(rect,img).entries())
        runs.push({key:"practice-"+i+" "+label+"."+j,...pos,threshold,imageText:true});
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
  // Hold the projected annotations through the normal hover interaction so the
  // ink and its backdrop share the same model pose on both raster captures.
  await tab.js("document.querySelector('.station-pin').dispatchEvent(new PointerEvent('pointerenter',{pointerType:'mouse'}));document.getAnimations().filter(a=>a.animationName==='badge-glint').forEach(a=>a.pause()); ("+ticks.toString()+")()");
  await tab.js("document.querySelector('.campus-window').dispatchEvent(new PointerEvent('pointerdown',{isPrimary:true,pointerId:91,button:0,pointerType:'touch'}));Promise.all(document.getAnimations().filter(a=>a.animationName==='heading-arrival').map(a=>a.finished.catch(()=>{}))).then(()=>true)");
  const runs=await tab.js("("+getRuns.toString()+")()");
  const dpr=await tab.js("devicePixelRatio");
  const signature="JSON.stringify([scrollY,document.fonts.status,...[...document.querySelectorAll('video')].map(v=>[v.currentTime,v.paused]),...[...document.querySelectorAll('.anchor-dot')].map(d=>d.style.transform),document.querySelector('.campus-window img').style.transform])";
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
  const [expectedWidth,expectedHeight]=id==="pottery" ? [960,540] : [800,500];
  await tab.scroll(selector);
  const needsSeekEvidence=!reduced && await tab.js("typeof HTMLVideoElement.prototype.requestVideoFrameCallback !== 'function'");
  if(needsSeekEvidence) {
    const button="button[aria-controls='"+id+"-video']";
    if(await tab.js("document.querySelector("+JSON.stringify(selector)+").paused")) await tab.interact(button);
    await tab.js("("+ (async function(selector) {
      const v=document.querySelector(selector), deadline=performance.now()+6000;
      while(v.paused || v.readyState<2 || v.currentTime<=.07) {
        if(performance.now()>deadline) throw Error("No advancing video frame: "+selector);
        await new Promise(resolve=>setTimeout(resolve,35));
      }
    }).toString()+")("+JSON.stringify(selector)+")");
    await tab.interact(button);
    const pixels=await tab.verifySeekedFrames(selector);
    assert(pixels.stationaryChanges===0 && pixels.seekChanges>100,JSON.stringify(pixels));
    const locked=await tab.js("("+ (async function(selector) {
      const v=document.querySelector(selector), poster=new Image();
      poster.src=v.poster; await poster.decode();
      return {mode:"decoded",method:"trusted controls, timed seeks and surface pixels",width:v.videoWidth,
        height:v.videoHeight,posterWidth:poster.naturalWidth,posterHeight:poster.naturalHeight,
        ready:v.readyState,time:v.currentTime,paused:v.paused,seeking:v.seeking};
    }).toString()+")("+JSON.stringify(selector)+")");
    assert(locked.posterWidth===expectedWidth && locked.posterHeight===expectedHeight && locked.width>0 && locked.height>0 &&
      locked.paused && !locked.seeking && locked.ready>=2 && Math.abs(locked.time-1)<.052,JSON.stringify(locked));
    return {...locked,pixels};
  }
  const state=await tab.js("("+ (async function(id,reduced) {
    const v=document.getElementById(id+"-video");
    const deadline=performance.now()+3000;
    while(!v.getAttribute("poster")) {
      if(performance.now()>=deadline) throw Error("Visible preview did not acquire its poster: "+id);
      v.scrollIntoView({block:"center",behavior:"instant"});
      await new Promise(resolve=>setTimeout(resolve,50));
    }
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
    await frameAt(f=>f.presentedFrames>0,()=>{if(v.paused)button.click()});
    button.click();
    const seeked=new Promise((ok,fail)=>{
      const timeout=setTimeout(()=>fail(Error("Seek did not settle: "+id)),4500);
      v.addEventListener("seeked",()=>{clearTimeout(timeout);ok();},{once:true});
    });
    const [time]=await Promise.all([frameAt(f=>Math.abs(f.mediaTime-1)<.052,()=>{v.currentTime=1}),seeked]);
    return {mode:"decoded",width:v.videoWidth,height:v.videoHeight,ready:v.readyState,time,paused:v.paused,seeking:v.seeking};
  }).toString()+")("+JSON.stringify(id)+","+reduced+")");
  assert(state.paused && state.width===expectedWidth && state.height===expectedHeight,JSON.stringify(state));
  if(reduced) assert.equal(state.src,false);
  else assert(!state.seeking && state.ready>=2 && Math.abs(state.time-1)<.052,JSON.stringify(state));
  return state;
}

async function sampleMode(context, w, h, reduced, worker) {
  const {cdp,newTab,run,portal}=context, tab=await newTab(cdp), mode=reduced?"reduced":"normal";
  const result={viewport:w+"×"+h,mode,states:0,chapters:0,transitions:0,rooms:0,cards:0,drawer:0,comparisons:0,
    minNormal:null,minLarge:null,maxBgStd:0,review:0,fail:0,gaps:0,failedAt:[],reviewAt:[]};
  const log=fs.openSync(path.join(run,"contrast-"+w+"-"+mode+".jsonl"),"wx");
  try {
    await tab.viewport(w,h,w!==1366); await tab.media(reduced); await tab.go(portal);
    await tab.js("document.fonts.ready.then(()=>true)");
    assert(await tab.js("document.querySelector('#daylight-canvas').getAttribute('aria-hidden')==='true' && document.querySelectorAll('.station-pin').length===4 && !document.querySelector('h1').closest('[aria-hidden=true]')"));
    result.videoFrames={};
    for(const id of ["pho","pottery"]) result.videoFrames[id]=await primeVideo(tab,id,reduced);
    for(const selector of [".practice-prints a:first-child img",".practice-prints a:last-child img",".rail"]) await tab.scroll(selector);
    // Holding the strip freezes its picture while the reading ink and backdrop are captured.
    await tab.js("document.querySelector('.rail').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch'}))");
    await tab.js("(()=>{const s=document.createElement('style');s.id='audit-clear';s.textContent='body * { -webkit-text-fill-color:transparent !important; text-shadow:none !important }';document.head.append(s);s.disabled=true})()");
    const plan=await tab.js("("+planShots.toString()+")()");
    const keys=new Set();
    async function measure(shot) {
      await tab.js("("+ticks.toString()+")()"); await tab.js("("+ticks.toString()+")()");
      await tab.js("Promise.all([...document.images].filter(i=>i.currentSrc).map(i=>i.decode())).then(()=>true)");
      const observation=await tab.js("({y:scrollY,fonts:document.fonts.status,overflow:document.documentElement.scrollWidth>innerWidth})");
      assert(!observation.overflow && observation.fonts==="loaded",JSON.stringify(observation));
      const pair=await picturePair(tab,worker,w);
      assert(pair.rows.length>0,"No rendered text in "+shot.name);
      const suspect=pair.rows.filter(r=>r.low || r.gap);
      let repeated=new Map();
      if(suspect.length) repeated=new Map((await picturePair(tab,worker,w)).rows.map(r=>[r.key,r]));
      let fail=false,review=false;
      for(const row of pair.rows) {
        keys.add(row.key); result.comparisons++;
        if(row.gap) result.gaps++;
        if(row.ratio!==undefined) {
          const key=row.threshold===3?"minLarge":"minNormal";
          result[key]=result[key]===null?row.ratio:Math.min(result[key],row.ratio);
          result.maxBgStd=Math.max(result.maxBgStd,row.bgStd);
        }
        if(row.low && repeated.get(row.key)?.low) { result.fail++; fail=true; row.status="FAIL"; }
        else if(row.variable || row.low || row.gap) { result.review++; review=true; row.status="REVIEW"; }
        else row.status="PASS";
      }
      if(fail) result.failedAt.push(shot.name); if(review) result.reviewAt.push(shot.name);
      if(fail || review) for(const kind of ["ink","clear"]) fs.writeFileSync(path.join(run,w+"-"+mode+"-"+shot.name+"-"+kind+".png"),Buffer.from(pair[kind],"base64"),{flag:"wx"});
      fs.writeSync(log,JSON.stringify({shot,observation,rows:pair.rows})+"\n");
      result.states++;
    }
    for(const shot of plan) {
      await tab.js("scrollTo({top:"+shot.y+",behavior:'instant'})");
      await measure(shot);
      if(shot.name.startsWith("chapter-")) result.chapters++;
      if(shot.name.startsWith("transition-")) result.transitions++;
      if(shot.name.startsWith("classroom-")) result.rooms++;
    }
    await tab.js("scrollTo({top:0,behavior:'instant'})");
    await tab.js("("+ticks.toString()+")()");
    for(const key of ["food","pottery","classrooms","practice"]) {
      await tab.interact(".station-pin[data-station="+key+"]");
      assert(await tab.js("document.querySelector('#station-card').open"));
      await measure({name:"station-"+key}); result.cards++;
      await tab.interact("#station-card .close");
    }
    await tab.interact(".dock");
    await tab.js("Promise.all(document.querySelector('#lesson-menu').getAnimations().map(a=>a.finished)).then(()=>true)");
    for(const position of [0,1]) {
      await tab.js("document.querySelector('#lesson-menu').scrollTop="+position+"*document.querySelector('#lesson-menu').scrollHeight");
      await measure({name:"drawer-"+position}); result.drawer++;
    }
    assert.equal(result.chapters,6); assert.equal(result.transitions,25); assert.equal(result.rooms,6); assert.equal(result.cards,4);
    const required=await tab.js("("+ (function(){
      const labels=[];
      for(const el of document.querySelectorAll("#lesson-menu nav a,.room-shot figcaption [lang],main .primary,h1,.station-pin span,#station-card article h2,#station-card article p,#station-card article a,.campus-strip figcaption,footer .credit-part")){
        const tree=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
        for(let n=tree.nextNode();n;n=tree.nextNode()){
          if(n.parentElement.closest('[aria-hidden=true]'))continue;
          const text=n.textContent.trim().slice(0,55);if(text)labels.push(text);
        }
      }
      return labels;
    }).toString()+")()");
    for(const label of required) assert([...keys].some(k=>k.includes(label)),"Unsampled text: "+label);
    for(const i of [0,1]) for(const label of ["topic","counter","question",...Array.from({length:4},(_,j)=>["letter-"+j,"option-"+j]).flat()])
      assert([...keys].some(k=>k.startsWith("practice-"+i+" "+label+".")),"Unsampled printed question or option: "+i+" "+label);
    result.console=tab.errors.length; result.http=tab.external.size; result.local=tab.failed.length;
    assert(!result.console && !result.http && !result.local,JSON.stringify({errors:tab.errors,http:[...tab.external],local:tab.failed}));
    result.status=result.fail?"FAIL":result.review?"REVIEW":"PASS";
    return result;
  } finally {fs.closeSync(log); await tab.close();}
}

export async function auditFrames(context) {
  const worker=pixelWorker(), results=[];
  try {
    for(const [w,h] of context.sizes) for(const reduced of [false,true]) {
      const row=await sampleMode(context,w,h,reduced,worker);
      results.push(row);
      console.log("WCAG",row.viewport,row.mode,row.states,row.status,row.minNormal,row.minLarge,"review",row.review,"fail",row.fail);
    }
  } finally {await worker.close();}
  return results;
}
