import assert from "node:assert/strict";
import { auditFrames } from "./portal_contrast_v63.mjs";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const portal = pathToFileURL(path.join(root, "portal_index.html")).href;
const profiles = path.join(root, "tools", ".v63-browser-test");
if (!fs.existsSync(profiles)) fs.mkdirSync(profiles);
assert(!fs.lstatSync(profiles).isSymbolicLink());
const ignore = path.join(profiles, ".gitignore");
if (!fs.existsSync(ignore)) fs.writeFileSync(ignore, "*\n", { flag: "wx" });
const run = fs.mkdtempSync(path.join(profiles, "run-"));
const userData = path.join(run, "profile");
const candidates = [
  process.env.PORTAL_TEST_BROWSER,
  path.join(process.env.ProgramFiles || "", "Google", "Chrome", "Application", "chrome.exe"),
  path.join(process.env["ProgramFiles(x86)"] || "", "Microsoft", "Edge", "Application", "msedge.exe"),
].filter(Boolean);
const browser = candidates.find(p => fs.existsSync(p));
assert(browser, "A local Chrome or Edge executable is required");
const child = spawn(browser, [
  "--headless=new", "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0",
  "--user-data-dir=" + userData, "--disk-cache-dir=" + path.join(run, "cache"),
  "--crash-dumps-dir=" + path.join(run, "crash"), "--disable-breakpad", "--disable-crash-reporter",
  "--disable-background-networking", "--disable-component-update", "--disable-sync", "--disable-extensions",
  "--disable-gpu-shader-disk-cache", "--no-first-run", "--no-default-browser-check", "--no-pings", "--mute-audio",
  "--metrics-recording-only", "--password-store=basic", "--window-size=1366,768", "about:blank",
], { windowsHide: true, stdio: "ignore", env: { ...process.env, TEMP: run, TMP: run } });

async function until(probe, label, timeout = 6000) {
  const end = Date.now() + timeout;
  let error;
  do {
    try { const value = await probe(); if (value) return value; }
    catch (caught) { error = caught; }
    await delay(55);
  } while (Date.now() < end);
  throw new Error(label + (error ? " (" + error.message + ")" : ""));
}

class Protocol {
  constructor(socket) {
    this.socket = socket;
    this.sequence = 0;
    this.pending = new Map();
    this.sessions = new Map();
    socket.addEventListener("message", ({ data }) => {
      const msg = JSON.parse(data);
      if (msg.id) {
        const pending = this.pending.get(msg.id);
        if (!pending) return;
        clearTimeout(pending.timer);
        this.pending.delete(msg.id);
        if (msg.error) pending.reject(new Error(msg.error.message));
        else pending.resolve(msg.result);
      } else this.sessions.get(msg.sessionId)?.event(msg.method, msg.params);
    });
  }
  call(method, params = {}, sessionId) {
    const id = ++this.sequence;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id); reject(new Error("Protocol timeout: " + method));
      }, 12000);
      this.pending.set(id, { resolve, reject, timer });
      this.socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }
}

class Tab {
  constructor(cdp, targetId, sessionId) {
    Object.assign(this, { cdp, targetId, sessionId });
    this.reset();
    cdp.sessions.set(sessionId, this);
  }
  reset() {
    this.requests = new Map(); this.errors = []; this.external = new Set(); this.failed = [];
  }
  event(method, p) {
    if (method === "Network.requestWillBeSent") {
      this.requests.set(p.requestId, { url: p.request.url, bytes: null, offset:p.wallTime-p.timestamp });
      if (/^(https?|wss?):/i.test(p.request.url) && !p.request.url.startsWith(this.previewOrigin || "file:")) this.external.add(p.request.url);
    }
    if (method === "Network.loadingFinished") {
      const req = this.requests.get(p.requestId); if (req) {req.bytes=p.encodedDataLength;req.finishedMs=(req.offset+p.timestamp)*1000;}
    }
    if (method === "Network.loadingFailed" && !p.canceled && p.errorText !== "net::ERR_ABORTED")
      this.failed.push([this.requests.get(p.requestId)?.url, p.errorText]);
    if (method === "Runtime.exceptionThrown") this.errors.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text);
    if (method === "Runtime.consoleAPICalled" && ["error", "assert"].includes(p.type))
      this.errors.push(p.args.map(a => a.description || a.value || a.type).join(" "));
    if (method === "Log.entryAdded" && p.entry.level === "error") this.errors.push(p.entry.text);
    if (method === "Fetch.requestPaused") {
      if (this.previewOrigin && p.request.url.startsWith(this.previewOrigin)) {
        this.call("Fetch.continueRequest", {requestId:p.requestId}).catch(()=>{}); return;
      }
      this.external.add(p.request.url);
      this.call("Fetch.failRequest", { requestId: p.requestId, errorReason: "BlockedByClient" }).catch(() => {});
    }
  }
  call(method, params = {}) { return this.cdp.call(method, params, this.sessionId); }
  async js(expression) {
    const r = await this.call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  }
  async go(url) {
    const nav = await this.call("Page.navigate", { url });
    assert(!nav.errorText, nav.errorText);
    await this.loaded(url);
  }
  async loaded(url) {
    await until(() => this.js("location.href === " + JSON.stringify(url) + " && document.readyState === 'complete'"), "Navigation: " + url, 18000);
  }
  async media(reduced) {
    await this.call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: reduced ? "reduce" : "no-preference" }] });
  }
  async viewport(w, h, mobile) {
    this.mobile = mobile;
    const dpr = mobile ? ([390,430].includes(w) ? 3 : 2.625) : 1;
    await this.call("Emulation.setDeviceMetricsOverride", { width: w, height: h, screenWidth: w,
      screenHeight: h, deviceScaleFactor: dpr, mobile });
    await this.call("Emulation.setTouchEmulationEnabled", mobile ? { enabled: true, maxTouchPoints: 5 } : { enabled: false });
  }
  async scroll(selector) {
    await this.js("document.querySelector(" + JSON.stringify(selector) + ").scrollIntoView({block:'center',behavior:'instant'})");
    await delay(140);
  }
  async interact(selector) {
    const point = await this.js("("+ (function (selector) {
      const el = document.querySelector(selector);
      el.scrollIntoView({block:"nearest",behavior:"instant"});
      const r = el.getBoundingClientRect();
      return {x: Math.round(r.left + r.width/2), y: Math.round(r.top + r.height/2)};
    }).toString()+")("+JSON.stringify(selector)+")");
    await delay(100);
    assert(await this.js("document.querySelector("+JSON.stringify(selector)+").contains(document.elementFromPoint("+point.x+","+point.y+"))"),"Obstructed control: "+selector);
    if (this.mobile) {
      await this.call("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[point]});
      await this.call("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    } else {
      for (const type of ["mousePressed","mouseReleased"]) await this.call("Input.dispatchMouseEvent",{type,button:"left",clickCount:1,...point});
    }
  }
  async close() { await this.cdp.call("Target.closeTarget", { targetId: this.targetId }); this.cdp.sessions.delete(this.sessionId); if(this.contextId) await this.cdp.call("Target.disposeBrowserContext",{browserContextId:this.contextId}); }
}

async function newTab(cdp,sharedContext,previewOrigin) {
  if (previewOrigin) assert(/^http:\/\/127\.0\.0\.1:\d+\/$/.test(previewOrigin));
  const browserContextId=sharedContext || (await cdp.call("Target.createBrowserContext")).browserContextId;
  const { targetId } = await cdp.call("Target.createTarget", { url: "about:blank",browserContextId });
  const { sessionId } = await cdp.call("Target.attachToTarget", { targetId, flatten: true });
  const t = new Tab(cdp, targetId, sessionId); t.previewOrigin=previewOrigin; t.contextId=sharedContext ? null : browserContextId;
  await Promise.all(["Page.enable", "Network.enable", "Runtime.enable", "Log.enable"].map(m => t.call(m)));
  await t.call("Network.setCacheDisabled", { cacheDisabled: true });
  // Record and stop any attempted outbound request before it can leave the machine.
  await t.call("Fetch.enable", { patterns: ["http://*", "https://*"].map(urlPattern => ({ urlPattern })) });
  await t.call("Page.bringToFront");
  return t;
}

function localPayload(requests, deadline=Infinity) {
  const files = [];
  let total = 0;
  for (const req of requests.values()) {
    if (!req.url.startsWith("file:") || req.finishedMs>deadline) continue;
    const filename = fileURLToPath(req.url);
    assert(filename.startsWith(root + path.sep), "Unexpected local resource");
    const bytes = fs.statSync(filename).size;
    assert(req.bytes !== null, "First-screen request is incomplete");
    total += bytes;
    files.push({ file: path.relative(root, filename), bytes, cdpBytes: req.bytes });
  }
  return { bytes: total, files };
}

const identityFits = "(" + (function () {
  const rect = selector => document.querySelector(selector).getBoundingClientRect();
  const mast = rect(".mast"), qr = rect(".qr-open");
  if (rect(".brand").right >= qr.left || rect(".ward").left <= qr.right) return false;
  const labels = [...document.querySelectorAll(".wordmark b,.wordmark small")];
  return labels.length === 4 && labels.every(el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const ink = [...range.getClientRects()].filter(r => r.width && r.height);
    const badge = el.closest(".identity").getBoundingClientRect();
    return ink.length > 0 && ink.every(r => Math.abs(r.top - ink[0].top) < 1 &&
      r.left >= badge.left - 1 && r.right <= badge.right + 1 && r.top >= mast.top && r.bottom <= mast.bottom);
  });
}).toString() + ")()";
const noOverflow = "document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth";
const report = {protocol:"file://", bytesPerMB:1000000, viewports:[], links:[], reducedLinks:[], failures:[]};
const sizes = [[360,800],[390,844],[430,932],[844,390],[1440,900],[412,915],[1366,768]];
function observeScene() {
  const sample=window.__daylightAudit={frames:0};
  let factory;
  Object.defineProperty(window,"createDaylightModel",{configurable:true,get:()=>factory,set(original){
    factory=function(T) {
      const model=original(T);sample.model=model;
      const Renderer=T.WebGLRenderer;
      T.WebGLRenderer=class extends Renderer {
        constructor(...args){
          super(...args);sample.renderer=this;
          const render=this.render.bind(this);
          this.render=(scene,camera)=>{render(scene,camera);sample.scene=scene;sample.camera=camera;sample.frames++;};
        }
      };
      return model;
    };
  }});
}
function sceneState() {
  const q=window.__daylightAudit, renderer=q.renderer,points=q.scene.children.find(o=>o.isPoints);
  return {revision:THREE.REVISION,version:renderer.getContext().getParameter(renderer.getContext().VERSION),
    frames:q.frames,yaw:q.model.group.rotation.y,camera:q.camera.position.toArray(),z:points.geometry.attributes.position.getZ(0),
    particles:points.geometry.drawRange.count,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
    ratio:renderer.getPixelRatio(),shadows:renderer.shadowMap.enabled,
    pmrem:q.scene.environment?.mapping===THREE.CubeUVReflectionMapping,
    lit:q.scene.children.some(l=>l.isDirectionalLight && l.castShadow && l.shadow.map),
    physical:q.model.group.children.every(m=>m.name==="contact"||m.material.isMeshPhysicalMaterial)};
}
const signature="JSON.stringify([window.__daylightAudit.model.group.rotation.y,...window.__daylightAudit.camera.position.toArray(),"+
  "...Array.from(document.querySelectorAll('.anchor-dot'),d=>d.style.transform)])";
async function paintedCenter(tab) {
  const clip=await tab.js("(()=>{const r=document.querySelector('#daylight-canvas').getBoundingClientRect();return {x:Math.floor(scrollX+r.left+r.width*.32),y:Math.floor(scrollY+r.top+r.height*.40),width:Math.floor(r.width*.35),height:Math.floor(r.height*.27),scale:1};})()");
  const image=await tab.call("Page.captureScreenshot",{format:"png",clip,captureBeyondViewport:false});
  return image.data;
}
const stationLinks={
  food:["assets/models_3d_lab/PhoBo_3D_V2_Interactive/PhoBo_V2_1.html?from=hero","courtyard_360/unit5_grade7_food_and_drink_360/index.html"],
  pottery:["assets/models_3d_lab/ThanhHaPottery_3D_Interactive/ThanhHaPottery_V1.html?from=hero","courtyard_360/unit5_grade9_our_experiences_360/index.html"],
  classrooms:["#teaching"],
  practice:["en_unit5_practice_lab.html?grade=7","en_unit5_practice_lab.html?grade=9"]
};
function readPins() {
    const q=window.__daylightAudit,r=document.querySelector("#daylight-canvas").getBoundingClientRect(),boxes=[];
    const ray=new THREE.Raycaster();
    const ds=[...document.querySelectorAll(".station-pin")].map(pin=>{
      const key=pin.dataset.station,v=q.model.anchors[key].clone().applyMatrix4(q.model.group.matrixWorld).project(q.camera);
      const dot=pin.parentElement.querySelector(".anchor-dot").getBoundingClientRect();
      const wantX=r.left+(v.x/2+.5)*r.width,wantY=r.top+(.5-v.y/2)*r.height;
      const b=pin.getBoundingClientRect(); boxes.push({left:b.left,right:b.right,top:b.top,bottom:b.bottom});
      const x=dot.left+dot.width/2,y=dot.top+dot.height/2;
      ray.setFromCamera({x:2*(x-r.left)/r.width-1,y:1-2*(y-r.top)/r.height},q.camera);
      const hit=ray.intersectObjects(q.model.group.children,false)[0]?.object.userData.station;
      const buttonHit=pin.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2));
      const dotHit=Boolean(document.elementFromPoint(x,y)?.closest(".anchor-dot"));
      return {key,hit,error:Math.hypot(x-wantX,y-wantY),w:Math.min(b.width,dot.width),h:Math.min(b.height,dot.height),buttonHit,dotHit};
    });
    const overlaps=boxes.some((a,i)=>boxes.slice(i+1).some(b=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top));
    return {ds,overlaps};
}
function assertPins({ds,overlaps}){
  assert(!overlaps && ds.length===4 && ds.every(b=>b.hit===b.key && b.error<.5 &&
    b.w>=46 && b.h>=46 && b.buttonHit && b.dotHit),JSON.stringify({ds,overlaps}));
}
// Project every solid vertex, not just its anchor. Skip the soft shadow and light particles.
async function sweep(read) {
  const stage=document.querySelector(".flight-stage"),q=window.__daylightAudit;
  stage.focus({preventScroll:true});
  const key=key=>stage.dispatchEvent(new KeyboardEvent("keydown",{key,bubbles:true}));
  const frames=[],v=new THREE.Vector3(),matrix=new THREE.Matrix4();
  for(let i=0;i<45;i++){
    const before=q.frames;
    key(i ? "ArrowRight" : "Home");
    if([13,15,28,29].includes(i))key("ArrowUp");
    if([32,33,34].includes(i))key("ArrowDown");
    for(let n=0;n<12 && before===q.frames;n++)await new Promise(requestAnimationFrame);
    if(q.frames===before)throw Error("No render after keyboard rotation "+i+" "+JSON.stringify([document.hidden,document.activeElement.className,document.documentElement.dataset.motion,scrollY]));
    matrix.multiplyMatrices(q.camera.projectionMatrix,q.camera.matrixWorldInverse).multiply(q.model.group.matrixWorld);
    let bound=0,x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
    const canvas=document.querySelector("#daylight-canvas").getBoundingClientRect();
    for(const mesh of q.model.group.children){
      if(mesh.name==="contact")continue;
      const positions=mesh.geometry.attributes.position;
      for(let j=0;j<positions.count;j++){
        v.fromBufferAttribute(positions,j).applyMatrix4(matrix);
        bound=Math.max(bound,Math.abs(v.x),Math.abs(v.y),Math.abs(v.z));
        x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);
        y0=Math.min(y0,v.y);y1=Math.max(y1,v.y);
      }
    }
    const left=canvas.left+(1+x0)*canvas.width/2,right=canvas.left+(1+x1)*canvas.width/2;
    const top=canvas.top+(1-y1)*canvas.height/2,bottom=canvas.top+(1-y0)*canvas.height/2;
    const gap=Math.min(...[...document.querySelectorAll(".station-pin")].map(pin=>{
      const b=pin.getBoundingClientRect();
      return Math.max(left-b.right,b.left-right,top-b.bottom,b.top-bottom);
    }));
    frames.push({...read(),yaw:q.model.group.rotation.y,bound,gap});
  }
  stage.blur();
  return frames;
}
async function checkSweep(t) {
  const frames=await t.js("("+sweep.toString()+")("+readPins.toString()+")");
  assert(frames.at(-1).yaw-frames[0].yaw>=2*Math.PI,"A full manual turn");
  for(const frame of frames){
    assertPins(frame);
    assert(frame.bound<1,"Solid clipped at yaw "+frame.yaw);
    assert(frame.gap>=0,"Station label covers the model at yaw "+frame.yaw);
  }
  const rays=frames.flatMap(f=>f.ds);
  assert.equal(rays.length,180);
  return {poses:frames.length,rays:rays.length,minLabelGap:Math.min(...frames.map(f=>f.gap)),
    maxProjectionError:Math.max(...rays.map(r=>r.error)),
    minHit:Math.min(...rays.map(r=>Math.min(r.w,r.h))),maxClipCoordinate:Math.max(...frames.map(f=>f.bound))};
}
async function checkPins(t) {
  const errors=await t.js("("+readPins.toString()+")()");
  assertPins(errors);
  for(const [key,links] of Object.entries(stationLinks)){
    const s=".station-pin[data-station="+key+"]";
    await t.interact(s);await until(()=>t.js("document.querySelector('#station-card').open"),"Open "+key);
    const actual=await t.js("Array.from(document.querySelectorAll('#station-card article:not([hidden]) a'),a=>a.getAttribute('href'))");
    assert.deepEqual(actual,links);
    assert.equal(await t.js("document.querySelector('#station-card article:not([hidden])').dataset.card"),key);
    await t.interact("#station-card .close");
    // close() clears .open synchronously; the close event restores keyboard control later.
    await until(()=>t.js("!document.querySelector('#station-card').open && !document.querySelector('.station-pin[aria-expanded=true]')"),"Close station and release the camera");
    assert(await t.js("document.activeElement.matches("+JSON.stringify(s)+")"));
  }
  await t.js("document.activeElement.blur()");
  return errors.ds;
}
const photos = ["class-9-6-board.webp","class-9-6-rear.webp","class-9-4-board.webp","class-9-4-rear.webp","panorama-9-4.webp","panorama-9-6-v2.webp"];
const dims = [[960,720],[960,720],[960,720],[960,720],[1024,241],[1024,226]];
const stable = "document.documentElement.dataset.motion==='paused' && !document.documentElement.classList.contains('lenis') && ScrollTrigger.getAll().length===0 && [...document.querySelectorAll('video')].every(v=>v.paused)";

async function viewportShot(t, name) {
  const s=await t.call("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
  fs.writeFileSync(path.join(run,name+".png"),Buffer.from(s.data,"base64"),{flag:"wx"});
}
async function drag(t, xDistance, yDistance, selector=".flight-stage") {
  const point=await t.js("(()=>{const r=document.querySelector("+JSON.stringify(selector)+").getBoundingClientRect();return {x:Math.round(r.left+r.width*.53),y:Math.round(r.top+r.height*.55)}})()");
  if (t.mobile) await t.call("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[point]});
  else await t.call("Input.dispatchMouseEvent",{type:"mousePressed",button:"left",buttons:1,...point});
  for(let i=1;i<=8;i++) {
    const target={x:Math.round(point.x + xDistance*i/8),y:Math.round(point.y + yDistance*i/8)};
    if(t.mobile) await t.call("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[target]});
    else await t.call("Input.dispatchMouseEvent",{type:"mouseMoved",button:"left",buttons:1,...target});
    await delay(16);
  }
  if(t.mobile) await t.call("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  else await t.call("Input.dispatchMouseEvent",{type:"mouseReleased",button:"left",x:point.x+xDistance,y:point.y+yDistance});
}
async function measureFlight(t) {
  return t.js("("+ (async function() {
    const samples=[], pane=document.querySelector(".hero-run"), camera=window.__daylightAudit.camera;
    const span=(pane.offsetHeight-innerHeight)*.72;
    let previous=null, first=null, last=null;
    for(let i=0;i<=100;i++) {
      const time=await new Promise(requestAnimationFrame);
      scrollTo({top:Math.round(span*i/100),behavior:"instant"});
      if(i===14) first=camera.position.toArray().join(",");
      if(i>14) samples.push(time-previous);
      previous=time; last=camera.position.toArray().join(",");
    }
    const sorted=[...samples].sort((a,b)=>a-b);
    return {fps:+(1000*samples.length/samples.reduce((a,b)=>a+b,0)).toFixed(1),
      p95ms:+sorted[Math.floor((sorted.length-1)*.95)].toFixed(2),over25ms:samples.filter(n=>n>25).length,
      frames:samples.length,cameraMoved:first!==last};
  }).toString()+")()");
}
async function waitHome(t) {
  let previous = await t.js("scrollY");
  await until(async () => {
    await delay(140);
    const next = await t.js("scrollY"), settled = Math.abs(next - previous) < 1;
    previous = next;
    return settled;
  }, "Native scroll must settle");
  await t.js("scrollTo({top:0,behavior:'instant'})");
  await until(()=>t.js("scrollY < 2"),"Return to hero");
  await delay(160);
}
async function checkViewport(cdp,w,h) {
  const mobile=w<1000, t=await newTab(cdp);
  const row={viewport:w+"×"+h};
  report.viewports.push(row);
  try {
    await t.call("Page.addScriptToEvaluateOnNewDocument",{source:"("+observeScene.toString()+")()"});
    await t.viewport(w,h,mobile); await t.media(false); await t.go(portal);
    await t.js("document.fonts.ready.then(()=>document.querySelector('.campus-strip img').decode()).then(()=>true)");
    await until(()=>t.js("document.documentElement.classList.contains('lenis') && ScrollTrigger.getAll().length===2"),"Local scroll runtime");
    await delay(250);
    assert.deepEqual(await t.js("[innerWidth,innerHeight]"),[w,h]);
    await until(()=>t.js("performance.getEntriesByName('studio-ready').length && performance.getEntriesByName('first-paint').length"),"Paint and interactive milestones");
    const times=await t.js("({origin:performance.timeOrigin,paint:performance.getEntriesByName('first-paint')[0].startTime,ready:performance.getEntriesByName('studio-ready')[0].startTime})");
    // Completed local files only; no guessed network compression or double-counted inline CSS.
    const usable=Math.max(times.paint,times.ready);
    await delay(Math.max(0,3000-await t.js("performance.now()")));
    row.milestones={paintMs:times.paint,usableMs:usable,coldMs:await t.js("performance.now()"),
      paintBytes:localPayload(t.requests,times.origin+times.paint).bytes,
      usableBytes:localPayload(t.requests,times.origin+usable).bytes};
    row.firstScreen=localPayload(t.requests);
    assert(row.milestones.paintBytes>0 && row.milestones.paintBytes<=row.milestones.usableBytes && row.milestones.usableBytes<=row.firstScreen.bytes);
    assert(row.firstScreen.bytes>=1500000 && row.firstScreen.bytes<=15 * report.bytesPerMB);
    assert(row.firstScreen.files.some(f=>f.file.endsWith("three.min.js")) && row.firstScreen.files.every(f=>!f.file.endsWith("daylight-still.webp")));
    assert(row.firstScreen.files.every(f=>!/(practice-[79]|class-9-|panorama-9-|pho-still|pottery-still|object-|\.mp4$)/.test(f.file)),"Later chapters loaded at the start");
    assert.equal(await t.js("document.querySelectorAll('.room-shot img[data-src]').length"),6);
    const previewFiles=await t.js("[...document.querySelectorAll('.preview video')].flatMap(v=>[v.dataset.clip,v.dataset.poster])");
    assert(row.firstScreen.files.every(f=>!previewFiles.includes(f.file.split(path.sep).join("/"))),"Preview media must remain lazy");
    row.firstScreen.classroomBytes=0;
    assert(await t.js(noOverflow));
    assert.equal(await t.js("getComputedStyle(document.querySelector('.flight-stage')).touchAction"),"pan-y");
    const state=()=>t.js("("+sceneState.toString()+")()");
    const first=await state(),y=await t.js("scrollY");const imageA=await paintedCenter(t);
    await delay(360);const second=await state();
    assert.equal(first.revision,"147");assert(first.version.includes("WebGL"));
    assert(second.frames>first.frames && Math.abs(second.yaw-first.yaw)>.006 && Math.abs(second.z-first.z)>.01,"Model and Z particles animate at rest");
    assert(second.calls>0 && second.calls<=14 && second.triangles>500 && second.shadows && second.lit && second.pmrem && second.physical);
    assert.equal(second.particles,mobile?13:38);
    assert.notEqual(await paintedCenter(t),imageA,"The actual rendered surface must change");
    row.world=second;
    row.badges=await t.js("Promise.all([...document.querySelectorAll('.mast .badge-face img')].map(async i=>{await i.decode();const r=i.closest('a').getBoundingClientRect();return {src:i.src.split('/').pop(),size:i.naturalWidth,width:r.width,height:r.height,left:r.left,right:r.right,glint:getComputedStyle(i.parentElement,'::after').animationDuration};}))");
    assert.deepEqual(row.badges.map(b=>b.size),[392,447]);assert(row.badges.every(b=>b.width>=44&&b.height>=44&&b.glint==="4s"));
    assert(row.badges[0].left<32 && (await t.js('document.documentElement.clientWidth'))-row.badges[1].right<32 && await t.js("!document.querySelector('#motion') && document.querySelector('.brand').getBoundingClientRect().right<=document.querySelector('.ward').getBoundingClientRect().left"));
    assert(await t.js(identityFits),"The school identity must fit the running header");
    const guide=await t.js("("+ (function(){
      const frame=document.querySelector(".flight-stage"), caption=frame.nextElementSibling;
      const labels=[...caption.querySelectorAll(".drag-hint")];
      return {gap:caption.getBoundingClientRect().top-frame.getBoundingClientRect().bottom,
        associated:frame.getAttribute("aria-describedby")===caption.id && caption.matches("figcaption"),
        bilingual:labels.length===2 && labels[1].lang==="vi" && labels.every(s=>s.innerText.trim() && s.offsetHeight>0)};
    }).toString()+")()");
    assert(guide.associated && guide.bilingual && guide.gap>=-.5 && guide.gap<=12,"Bilingual instructions directly beneath the interactive model");
    assert(await t.js("[...document.querySelectorAll('.station-pin span')].every(e=>getComputedStyle(e,'::before').content==='none')"));
    const yardPos=()=>t.js("document.querySelector('.campus-window img').style.transform");
    const initialYard=await yardPos();await delay(400);assert.notEqual(await yardPos(),initialYard,"Courtyard pans on entry");
    const yardLeft=()=>t.js("document.querySelector('.campus-window img').getBoundingClientRect().left");
    const beforePan=await yardLeft();await drag(t,-64,1,".campus-window");
    assert(beforePan-await yardLeft()>40,"Horizontal drag moves the courtyard photograph");
    await t.js("document.querySelector('.campus-window').focus({preventScroll:true})");
    await t.call("Input.dispatchKeyEvent",{type:"keyDown",key:"End",code:"End",windowsVirtualKeyCode:35});
    await t.call("Input.dispatchKeyEvent",{type:"keyUp",key:"End",code:"End",windowsVirtualKeyCode:35});
    assert(await t.js("(()=>{const c=document.querySelector('.campus-window'),i=c.querySelector('img');return i.offsetWidth>c.clientWidth && Math.abs(i.getBoundingClientRect().right-c.getBoundingClientRect().right)<1;})()"),"The far edge of the courtyard is reachable");
    row.courtyardPan=true;
    const beforeYaw=(await state()).yaw;
    await drag(t,65,3);
    assert(Math.abs((await state()).yaw-beforeYaw)>.18,"Direct drag must change the 3D orientation");
    assert(Math.abs(await t.js("scrollY")-y)<4);
    row.pins=await checkPins(t);
    row.rotation=await checkSweep(t);
    row.drag=true;
    if (mobile) {
      const hold=await t.js("scrollY");
      await drag(t,2,-85);
      await until(async()=>await t.js("scrollY")>hold+35,"Native vertical swipe on the stage");
    } else {
      await t.call("Input.dispatchMouseEvent",{type:"mouseWheel",x:130,y:240,deltaY:180,deltaX:0});
      await until(()=>t.js("scrollY>50"),"Lenis wheel scroll");
    }
    await waitHome(t);
    if(w===390 || w===1440 || w===1366) await viewportShot(t,"hero-start-"+w);
    await t.call("Performance.enable");
    const metrics=async()=>Object.fromEntries((await t.call("Performance.getMetrics")).metrics.map(m=>[m.name,m.value]));
    const initial=await metrics();
    row.flight=await measureFlight(t);
    row.flight.layouts=(await metrics()).LayoutCount-initial.LayoutCount;
    await t.call("Performance.disable");
    const sticky=await t.js("(()=>{const r=document.querySelector('.hero-pin').getBoundingClientRect();return [r.top,r.height]})()");
    assert(Math.abs(sticky[0])<1 && Math.abs(sticky[1]-h)<1,"Viewport-height sticky stage");
    assert(row.flight.cameraMoved && row.flight.frames>=80, "Frame sample must exercise the camera");
    if(w===390 || w===1440 || w===1366) await viewportShot(t,"hero-travel-"+w);
    await waitHome(t);
    await t.media(true);
    await until(()=>t.js(stable),"System reduced motion");
    await t.js("new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))");
    assert(await t.js(identityFits),"The school identity must fit in reduced motion");
    const frozen=await t.js(signature);
    const frozenPixels=await paintedCenter(t);
    await drag(t,67,2);await delay(190);
    assert.equal(await paintedCenter(t),frozenPixels,"Stage pixels are stationary while paused");
    await t.js("scrollTo(0,100)");await delay(200);
    assert.equal(await t.js(signature),frozen);
    const idle=(await state()).frames;
    await delay(220);assert.equal((await state()).frames,idle,"The stopped renderer must go idle");
    assert(await t.js("[...document.querySelectorAll('.badge-face')].every(e=>getComputedStyle(e,'::after').animationName==='none'&&getComputedStyle(e).transform==='none')"));
    await t.media(false);
    await until(()=>t.js("ScrollTrigger.getAll().length===2"),"System resumes motion");
    for(const id of ["pho","pottery"]) {
      const v="document.querySelector('#"+id+"-video')", btn="button[aria-controls='"+id+"-video']";
      await t.scroll("#"+id+"-video");
      await until(()=>t.js(v+".poster===new URL("+v+".dataset.poster,document.baseURI).href"),"Poster "+id);
      assert(await t.js(v+".muted && "+v+".hasAttribute('playsinline') && "+v+".hasAttribute('webkit-playsinline')"));
      await until(()=>t.js("!"+v+".paused && "+v+".currentTime>.10"),"Video plays "+id);
      if(id==="pottery") {
        const frame=await t.js("("+ (function(){
          const video=document.getElementById("pottery-video"), box=video.getBoundingClientRect();
          return {width:video.videoWidth,height:video.videoHeight,displayError:Math.abs(box.width-box.height*16/9),
            fit:getComputedStyle(video).objectFit};
        }).toString()+")()");
        assert(frame.width===960 && frame.height===540 && frame.displayError<1 && frame.fit==="contain","Full 16:9 pottery preview");
      }
      await t.interact(btn); assert(await t.js(v+".paused"),"Inline video pause");
      await t.interact(btn); await until(()=>t.js("!"+v+".paused"),"Video resume");
      await t.scroll("#studio-title"); await until(()=>t.js(v+".paused"),"Offscreen video pause");
    }
    row.video=true;
    await t.scroll(".rail"); await delay(250);
    await t.call("Input.dispatchMouseEvent",{type:"mouseMoved",x:1,y:1});
    const railX=()=>t.js("document.querySelector('.rail').scrollLeft");
    const sample=await t.js("("+ (async function() {
      const rail=document.querySelector(".rail");
      await new Promise(requestAnimationFrame);
      const start=rail.scrollLeft, clock=performance.now();
      await new Promise(resolve=>setTimeout(resolve,1250));
      await new Promise(requestAnimationFrame);
      const r=rail.getBoundingClientRect();
      return {speed:1000*(rail.scrollLeft-start)/(performance.now()-clock),
        visible:!document.hidden && r.bottom>0 && r.top<innerHeight};
    }).toString()+")()");
    assert(sample.visible,"The timed strip must be on screen");
    row.railSpeed=+sample.speed.toFixed(2);
    assert(row.railSpeed>=10 && row.railSpeed<=14, "Object strip speed "+row.railSpeed);
    await t.interact(".dock");
    await until(()=>t.js("document.querySelector('#lesson-menu').open"),"Open drawer");
    await delay(250);
    row.targets=await t.js("[...document.querySelectorAll('#lesson-menu nav a')].map(a=>{const r=a.getBoundingClientRect();return {path:a.getAttribute('href'),w:r.width,h:r.height}})");
    assert.deepEqual(row.targets.map(t=>t.path).sort(),destinations);
    assert(row.targets.every(t=>t.w>=44 && t.h>=44));
    await t.interact("#lesson-menu .close"); await until(()=>t.js("!document.querySelector('#lesson-menu').open"),"Close drawer");
    assert(await t.js("document.activeElement.matches('.dock')"),"Restore focus");
    const frames=[];
    for(let i=0;i<photos.length;i++) {
      await t.js("(()=>{const el=document.querySelector('.gallery-run');scrollTo({top:el.getBoundingClientRect().top+scrollY+(el.offsetHeight-innerHeight)*"+Math.min(1,(i+.18)/5)+",behavior:'instant'})})()");
      const nth=".room-shot:nth-child("+(i+1)+")";
      await until(()=>t.js("document.querySelector("+JSON.stringify(nth)+").getAttribute('aria-hidden')==='false'"),"Active classroom "+i);
      const frame=await t.js("("+ (async function(sel) {
        const fig=document.querySelector(sel), img=fig.querySelector("img"), win=fig.querySelector(".room-window").getBoundingClientRect();
        await img.decode(); const r=img.getBoundingClientRect();
        return {file:img.currentSrc.split("/").pop(),pixels:[img.naturalWidth,img.naturalHeight],fit:getComputedStyle(img).objectFit,
          contained:r.left>=win.left-.2 && r.right<=win.right+.2 && r.top>=win.top-.2 && r.bottom<=win.bottom+.2,
          languages:[...fig.querySelectorAll("figcaption [lang]")].map(e=>e.lang)};
      }).toString()+")("+JSON.stringify(nth)+")");
      assert.equal(frame.file,photos[i]); assert.deepEqual(frame.pixels,dims[i]); assert.deepEqual(frame.languages,["vi","en"]);
      assert(frame.contained && frame.fit==="contain" && await t.js(noOverflow));
      if(w===412) await viewportShot(t,"classroom-"+(i+1));
      frames.push(frame);
    }
    row.photos=frames;
    await t.interact("button[data-step='-1']");
    await until(()=>t.js("document.querySelector('output').textContent==='5 / 6'"),"Previous camera stop");
    await t.media(true); await until(()=>t.js(stable),"Reduced motion");
    assert(await t.js("[...document.querySelectorAll('.room-shot')].every(s=>getComputedStyle(s).position==='static' && getComputedStyle(s.querySelector('img')).transform==='none')"));
    await t.scroll(".rail"); const pausedRail=await railX(); await delay(320); assert.equal(await railX(),pausedRail);
    await t.go(portal+"?reduced-test=1"); await until(()=>t.js(stable),"Reduced first paint");
    assert(await t.js(identityFits),"The school identity must fit in reduced motion");
    await until(()=>t.js("performance.getEntriesByName('studio-ready').length"),"First interactive frame in reduced mode");
    const firstReduced=await t.js(signature);await delay(230);assert.equal(await t.js(signature),firstReduced);
    row.reducedPins=await checkPins(t);
    for(const id of ["pho","pottery"]){
      const v="document.getElementById('"+id+"-video')",button="button[aria-controls='"+id+"-video']";
      await t.scroll("#"+id+"-video");assert(await t.js(v+".paused && !"+v+".getAttribute('src')"));
      await t.interact(button);await until(()=>t.js("!"+v+".paused && "+v+".currentTime>.1"),"Manual preview in reduced motion");
      await t.interact(button);assert(await t.js(v+".paused"));
    }
    assert(await t.js("[...document.querySelectorAll('.badge-face')].every(e=>getComputedStyle(e,'::after').animationName==='none')"));
    assert(await t.js("document.querySelector('.teach-actions .demo-status')?.textContent.includes('Coming soon') && !document.querySelector('.teach-actions button')"));
    assert(await t.js("[...document.querySelectorAll('.room-shot img')].every(img=>img.alt.trim().length>20)"));
    assert.equal(await t.js("document.querySelector('footer').textContent"),"Giáo viên: Nguyễn Thành Trung – Tổ Ngoại ngữ – Trường THCS Phan Bội Châu");
    for(const sel of ["#studio-title","#title-7","#title-9","#models-title","#practice-title","#teaching-title","footer"]) {
      await t.scroll(sel); assert(await t.js(noOverflow),"Overflow at "+sel);
    }
    row.overflowX=false; row.reducedPlayback=true; row.reduced=true;
  } finally {
    row.consoleErrors=t.errors; row.externalRequests=[...t.external]; row.failedLocalLoads=t.failed;
    if(t.errors.length||t.external.size||t.failed.length) report.failures.push({viewport:row.viewport,console:t.errors,http:[...t.external],local:t.failed});
    await t.close();
  }
}
async function checkVisibility(cdp) {
  const t=await newTab(cdp);
  let cover;
  try {
    await t.viewport(1366,768,false);
    await t.go(portal);
    await t.scroll("#pho-video");
    await until(()=>t.js("!document.querySelector('video').paused"),"Initial visibility playback");
    cover=await newTab(cdp,t.contextId);
    await cover.call("Page.bringToFront");
    await until(()=>t.js("document.hidden && document.querySelector('video').paused"),"Actual hidden-tab pause");
    await t.call("Page.bringToFront");
    await until(()=>t.js("!document.hidden"),"Visible tab returns");
    report.hiddenTabPause=true;
  } finally { if (cover) await cover.close(); await t.close(); }
}

const destinations = [
  "courtyard_360/unit5_grade7_food_and_drink_360/index.html",
  "courtyard_360/unit5_grade9_our_experiences_360/index.html",
  "en_unit5_practice_lab.html?grade=7", "en_unit5_practice_lab.html?grade=9", "teacher_review.html",
  "assets/models_3d_lab/PhoBo_3D_V2_Interactive/PhoBo_V2_1.html?from=hero",
  "assets/models_3d_lab/SpringRolls_3D_Interactive/SpringRolls_V1_1.html?from=portal",
  "assets/models_3d_lab/OrangeJuice_3D_Interactive/OrangeJuice_V1_1.html?from=portal",
  "assets/models_3d_lab/Lemonade_3D_Interactive/Lemonade_V1_1.html?from=portal",
  "assets/models_3d_lab/ThanhHaPottery_3D_Interactive/ThanhHaPottery_V1.html?from=hero"
].sort();

// These standalone lessons intentionally inline their dependencies for file: and their CSP.
function checkLessonBundles() {
  const entries=destinations.filter(u=>u.includes("models_3d_lab")).map(u=>u.split("?")[0]);
  entries.push("assets/models_3d_lab/PhoBo_3D_V2_Interactive/PhoBo_V2.html");
  for(const entry of entries){
    const page=fs.readFileSync(path.join(root,entry),"utf8").replaceAll("\r\n","\n");
    for(const leaf of ["model-frame.css","daylight.js","model-frame.js"]){
      const source=fs.readFileSync(path.join(root,"assets/v6_5",leaf),"utf8").replaceAll("\r\n","\n").trim();
      assert(page.includes('data-studio="'+leaf+'">\n'+source+'\n</'),entry+" out of sync with "+leaf);
    }
    if(!entry.includes("PhoBo"))continue;
    const voices=JSON.parse(page.match(/const embeddedVoice=(\{[^\n]+\});/)[1]);
    assert.equal(Object.keys(voices).length,6);
    for(const [key,uri] of Object.entries(voices)){
      assert.match(key,/^step[1-6]_[a-z_]+$/);
      const track=fs.readFileSync(path.join(root,path.dirname(entry),"audio",key+".mp3"));
      assert(track.length && uri==="data:audio/mpeg;base64,"+track.toString("base64"),"File voice differs from embedded "+key);
    }
  }
}
function modelStepOnScreen() {
  const get=id=>document.getElementById(id);
  const read=document.querySelector(".model-reading").getBoundingClientRect();
  const stage=get("stage").getBoundingClientRect();
  const english=get("english"), vietnamese=get("vietnamese");
  const marker=get("tag")||get("pin")||get("anchor"), box=marker.getBoundingClientRect();
  const visible=box.width>0 && box.height>0 && getComputedStyle(marker).visibility==="visible";
  const canvas=get("stage").querySelector("canvas:not(#steam)").getBoundingClientRect();
  const clear=[...get("stage").querySelectorAll(":is(#tag,#chilli,#pin,#anchor):not([hidden])")].every(label=>{
    const b=label.getBoundingClientRect();
    return (b.right<=canvas.left || b.bottom<=canvas.top) && b.left>=stage.left-1 &&
      b.top>=stage.top-1 && b.right<=stage.right+1 && b.bottom<=stage.bottom+1;
  });
  const markerFits=visible && clear && box.left>=stage.left-1 && box.right<=stage.right+1 &&
    box.top>=stage.top-1 && box.bottom<=stage.bottom+1 && parseFloat(getComputedStyle(marker,"::before").width)>3;
  return {label:(get("step")||get("lessonId")||get("lesson-label")).textContent,
    markerFits, viewerFits:innerWidth>768 || (stage.top>=-1 && stage.bottom<=innerHeight+1 &&
      get("stage").contains(document.elementFromPoint(stage.left+stage.width/2,stage.top+stage.height/2))),
    gap:read.top-stage.bottom, english:english.innerText.trim(), vietnamese:vietnamese.innerText.trim(),
    textInside:english.getBoundingClientRect().top>=read.top-1 && vietnamese.getBoundingClientRect().bottom<=read.bottom+1};
}
async function checkModelStep(t, relative) {
  const pottery=relative.includes("ThanhHaPottery"), pho=relative.includes("PhoBo");
  const item=n=>pho ? "#entries button:nth-child("+n+")" : "#steps li:nth-child("+n+") button";
  for (const n of [1,2,3,4,5,6,0]) {
    const index=n || 1, button=item(index);
    if(!n) await t.interact(pottery?"#make":"#build");
    await t.interact(button);
    const getStep=()=>t.js("("+modelStepOnScreen.toString()+")()");
    await until(async()=>{const s=await getStep();return s.label.startsWith(index+" / 6") && s.markerFits;},
      "Selected bilingual step and projected label "+index+" in "+relative);
    if(pho && n){
      await until(()=>t.js("((a)=>a.dataset.step==='"+n+"' && a.lang==='en-GB' && a.playbackRate===.85 && !a.paused && a.currentTime>.08)(document.querySelector('audio'))"),
        "Recorded step "+n+" must actually play on selection");
      const spacing=await t.js("("+ (function(){
        const tools=[...document.querySelectorAll("#voice-pace select,#replayVoice,#loadVoice")];
        return tools.length===3 && tools.every((tool,i)=>{
          const r=tool.getBoundingClientRect();
          return r.width>=44 && r.height>=44 && tool.scrollWidth<=tool.clientWidth+1 &&
            tools.slice(0,i).every(other=>{
              const s=other.getBoundingClientRect();
              return r.right<=s.left || r.left>=s.right || r.bottom<=s.top || r.top>=s.bottom;
            });
        });
      }).toString()+")()");
      assert(spacing,"Listening controls must fit without overlap");
    }
    const step=await getStep();
    assert(step.viewerFits,"Selected model must remain visible: "+relative);
    assert(step.gap>=-1 && step.gap<=12 && step.english && step.vietnamese && step.textInside,"Model instructions next to canvas: "+relative);
  }
}

async function checkLinks(cdp, reduced=false) {
  const t=await newTab(cdp);
  try {
    if (reduced) await t.viewport(390,844,true);
    else await t.viewport(1366,768,false);
    await t.media(reduced); await t.go(portal);
    const edges=await t.js("[...document.querySelectorAll('#lesson-menu a[href],a[href^=\\\"#\\\"]')].map(a=>[a.getAttribute('href'),a.href])");
    const targets=new Map(edges.filter(e=>!e[0].startsWith("#")));
    report.anchorCount=edges.length;
    for (const [relative] of edges.filter(e=>e[0].startsWith("#")))
      assert(await t.js("!!document.getElementById("+JSON.stringify(relative.slice(1))+")"),"Missing in-page anchor");
    assert.deepEqual([...targets.keys()].sort(),destinations);
    for (const [relative,absolute] of targets) {
      await t.go(portal); await t.interact(".dock"); await delay(230); t.reset();
      await t.interact("#lesson-menu a[href="+JSON.stringify(relative)+"]");
      await t.loaded(absolute);
      const title=await t.js("document.title"); assert(title,"Destination title");
      if(relative.includes("practice_lab")) {
        const prefix=relative.endsWith("=9") ? "coral reef" : "milk";
        await until(()=>t.js("document.querySelector('#q-prompt')?.innerText.toLowerCase().includes("+JSON.stringify(prefix)+")"),"Grade-specific question");
        assert(await t.js("[...document.querySelectorAll('audio')].every(a=>a.paused)"),"No unsolicited practice audio");
        const recording = "g" + relative.slice(-1) + "-q1.mp3";
        const expected = new URL("assets/audio/unit5-lab-en-GB-20261206/" + recording, portal).href;
        const voice = "document.querySelector('#lesson-voice')";
        await t.interact("#q-opts button");
        assert(await t.js("!document.querySelector('#btn-speak').hidden && " + voice + ".currentSrc !== " + JSON.stringify(expected)));
        await t.interact("#btn-speak");
        await until(() => t.js("((a,src)=>a.currentSrc === src && !a.paused && a.currentTime > 0)(" +
          voice + "," + JSON.stringify(expected) + ")"), "Requested local recording " + recording);
        await t.interact("#btn-next");
        assert(await t.js(voice + ".paused"), "Practice audio stops on the next question");
        assert(await t.js("document.querySelector('#btn-record')?.getClientRects().length>0"),"Recorder survives Next");
        const other=relative.endsWith("=9")?"7":"9";
        await t.interact("#btn-g"+other);
        const reset=await t.js("("+ (function(){
          const url=new URL(location.href);
          return [url.searchParams.get('grade'),url.hash,...['st-prog','st-score','st-streak','st-timer'].map(id=>document.getElementById(id).textContent),
            document.querySelectorAll('#question-numbers [data-status=unanswered]').length];
        }).toString()+")()");
        assert.deepEqual(reset,[other,"#grade="+other,"1 / 5","0","0","00:00",5],"Switching grades starts a fresh attempt");
        (report.practiceAudio ??= []).push({mode:reduced ? "reduced" : "normal", recording});
      }
      if(relative.startsWith("courtyard_360/")) {
        await until(()=>t.js("!!window.CourtyardLesson"),"Tour stations ready");
        const total=await t.js("document.querySelectorAll('#stops button').length");
        assert.equal(await t.js("document.getElementById('progValue').textContent"),"0/"+total);
        const trail="document.querySelector('[data-trail-count]').textContent";
        const before=await t.js(trail);
        await t.interact("#stops button:first-child");
        const explored=await t.js(trail);
        assert.equal(explored,"Explored "+(Number(before.match(/\d+/)[0])+1)+"/6");
        await delay(350);
        await t.interact("#close-activity");
        await until(()=>t.js("!document.getElementById('activity').open"),"Station closed");
        await t.interact("#stops button:first-child");
        assert.equal(await t.js(trail),explored,"A repeat visit counts once");
        await delay(350);
        await t.interact("#close-activity");
        await until(()=>t.js("!document.getElementById('activity').open"),"Station closed");
      }
      if(relative.includes("grade9_our")) {
        await t.interact("[data-view=lesson]");
        for(const [room,size] of [["9/4","4096x2048"],["9/6","4096x2048"],["9/4","4096x2048"]]){
          const selector="button[data-room="+JSON.stringify(room)+"]";
          await until(()=>t.js("document.querySelector('#viewer:not(.in-passage)')?.dataset.scene==='lesson'"),"Arrive at the classroom");
          if(!await t.js("document.querySelector("+JSON.stringify(selector)+").getAttribute('aria-pressed')==='true'"))
            await t.interact(selector);
          await until(()=>t.js("((s)=>s?.dataset.room==='"+room+"' && s.dataset.textureSize==='"+size+"')(document.querySelector('#viewer:not(.in-passage)'))"),"Show the real classroom "+room);
          assert(await t.js("document.querySelector("+JSON.stringify(selector)+").getAttribute('aria-pressed')==='true'"));
        }
      }
      if(relative.includes("grade7_food")) {
        await t.interact("#stops button:nth-child(3)");
        const lines=await t.js("[...document.querySelectorAll('.roleBlock > .model-line .en-line .reading-turn')].map(e=>e.innerText.trim())");
        assert.deepEqual(lines,["How much is a bowl of beef noodle soup?","— It’s thirty-five thousand dong.","How many bottles of water would you like?","— One, please."]);
      }
      if(relative.includes("3d_lab")) {
        const ready=relative.includes("ThanhHaPottery") ? "document.getElementById('poster')?.hidden" : "window.__recipeStudio?.state().ready";
        await until(()=>t.js("!!document.querySelector('canvas') && "+ready),"Decoded classroom model "+relative,20000);
        await checkModelStep(t,relative);
      }
      await delay(240);
      (reduced ? report.reducedLinks : report.links).push({path:relative,title,loaded:true,consoleErrors:t.errors.length,externalRequests:t.external.size,
        failedLocalLoads:t.failed.map(([url,reason])=>[url?.split("/").slice(-2).join("/"),reason])});
      if(t.errors.length || t.failed.length || t.external.size)
        report.failures.push({target:relative,reduced,errors:t.errors,failed:t.failed,external:[...t.external]});
    }
    await t.go(portal);
    await t.scroll(".teach-actions .primary"); await t.interact(".teach-actions .primary");
    await until(()=>t.js("location.hash==='#showcase'"),"Back to lessons");
    await t.call("Page.navigate",{url:portal+"?teacher=1"});
    await t.loaded(new URL("teacher_review.html",portal).href);
    report.teacherShortcut=true;
  } finally { await t.close(); }
}

export async function startBrowser() {
  const active=path.join(userData,"DevToolsActivePort");
  await until(()=>fs.existsSync(active),"Isolated browser startup",20000);
  const [port,endpoint]=fs.readFileSync(active,"utf8").trim().split(/\r?\n/);
  const socket=new WebSocket("ws://127.0.0.1:"+port+endpoint);
  await new Promise((resolve,reject)=>{socket.addEventListener("open",resolve,{once:true});socket.addEventListener("error",reject,{once:true});});
  return new Protocol(socket);
}
export { root, run, newTab, until, checkLessonBundles, observeScene, sceneState, checkSweep, destinations, modelStepOnScreen, noOverflow, localPayload, checkLinks, report };
if (path.resolve(process.argv[1] || "") === fileURLToPath(import.meta.url)) {
let cdp;
try {
  cdp=await startBrowser();
  const version=await cdp.call("Browser.getVersion");
  report.browser=version.product;
  checkLessonBundles();
  const framesOnly=process.argv.includes("--frames-only");
  const raysOnly=process.argv.includes("--rays-only");
  const controlsOnly=process.argv.includes("--controls-only");
  const widthArg=process.argv.find(a=>a.startsWith("--width="));
  report.scope=raysOnly ? "rotations only" : framesOnly ? "selected contrast frames" : controlsOnly ? "interaction checks only" :
    widthArg ? "selected viewport acceptance" : "cinematic acceptance";
  report.contrastMethod={
    positions:["max(0, start - 0.001)","start","25%","50%","95%"],
    interval:"The incoming chapter edge travels from the viewport bottom to the bottom of the sticky header. Progress is normalized to total scroll travel.",
    checks:"6 chapter anchors, 25 transition positions, 6 classrooms, four station cards, the lesson drawer and additional content in normal and reduced motion",
    pixels:"Paired Chromium screenshots compare rendered ink with its actual backdrop. Measured foregrounds include reading text, controls and the printed question previews. Only decorative artwork and inert or occluded text are excluded.",
    thresholds:{ordinary:4.5,large:3,reviewBgStdAbove:.20},
    media:"Fonts are ready. Normal mode uses decoded frames after seeking. Reduced mode uses decoded still posters."
  };
  const selected=widthArg ? sizes.filter(([w])=>w===Number(widthArg.slice(8))) : sizes;
  assert(selected.length,"Unknown viewport");
  if(raysOnly){
    for(const [w,h] of selected){
      const t=await newTab(cdp);
      try{
        await t.call("Page.addScriptToEvaluateOnNewDocument",{source:"("+observeScene.toString()+")()"});
        await t.viewport(w,h,w<1000);await t.media(false);await t.go(portal);
        await until(()=>t.js("performance.getEntriesByName('studio-ready').length"),"Scene ready");
        const rotation=await checkSweep(t);
        assert(await t.js(noOverflow) && !t.errors.length && !t.external.size && !t.failed.length);
        report.viewports.push({viewport:w+"×"+h,rotation,consoleErrors:t.errors,externalRequests:[...t.external],failedLocalLoads:t.failed});
        console.log(w,h,rotation);
      }catch(e){report.failures.push({viewport:w+"×"+h,reason:e.message});}
      finally{await t.close();}
    }
  }else if(!framesOnly) {
    for(const [w,h] of selected) {
      try { await checkViewport(cdp,w,h); }
      catch(e){report.failures.push({ viewport:w+"×"+h,reason:e.message });}
      const row=report.viewports.at(-1);
      console.log(row?.viewport,row?.firstScreen?.bytes,"bytes",JSON.stringify(report.failures.filter(f=>f.viewport===row?.viewport)));
    }
    try { await checkVisibility(cdp); } catch(e){report.failures.push({check:"visibilitychange",reason:e.message});}
    report.reducedLinks=[];
    for(const reduced of [false,true]) {
      try { await checkLinks(cdp,reduced); }
      catch(e){report.failures.push({check:"links",reduced,reason:e.message});}
      console.log("V6.2", reduced ? "reduced" : "normal", (reduced ? report.reducedLinks : report.links).length, "destinations",
        JSON.stringify(report.failures.filter(f=>f.check==="links" && f.reduced===reduced)));
    }
  }
  report.contrast=controlsOnly || raysOnly ? [] : await auditFrames({cdp,newTab,portal,run,sizes:selected});
  for(const row of report.contrast) if(row.status!=="PASS")
    report.failures.push({wcag:row.viewport,mode:row.mode,review:row.reviewAt,fail:row.failedAt});
} catch(e) {
  report.failures.push({check:"browser",reason:e.message});
} finally {
  const output=path.join(run,"report.json");
  fs.writeFileSync(output,JSON.stringify(report,null,2)+"\n",{flag:"wx"});
  console.log("Report",output,JSON.stringify(report.failures));
  if(cdp) { await cdp.call("Browser.close").catch(()=>{}); cdp.socket.close(); }
  else if(child.exitCode===null) child.kill();
  if(report.failures.length) process.exitCode=1;
}
}
