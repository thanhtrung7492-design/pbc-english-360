import assert from "node:assert/strict";
import { auditFrames, checkClassroomPhotos } from "./portal_contrast_v63.mjs";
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
      this.requests.set(p.requestId, { url: p.request.url, bytes: null });
      if (/^(https?|wss?):/i.test(p.request.url)) this.external.add(p.request.url);
    }
    if (method === "Network.loadingFinished") {
      const req = this.requests.get(p.requestId); if (req) req.bytes = p.encodedDataLength;
    }
    if (method === "Network.loadingFailed" && !p.canceled && p.errorText !== "net::ERR_ABORTED")
      this.failed.push([this.requests.get(p.requestId)?.url, p.errorText]);
    if (method === "Runtime.exceptionThrown") this.errors.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text);
    if (method === "Runtime.consoleAPICalled" && ["error", "assert"].includes(p.type))
      this.errors.push(p.args.map(a => a.description || a.value || a.type).join(" "));
    if (method === "Log.entryAdded" && p.entry.level === "error") this.errors.push(p.entry.text);
    if (method === "Fetch.requestPaused") {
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
    await this.call("Emulation.setDeviceMetricsOverride", { width: w, height: h, screenWidth: w,
      screenHeight: h, deviceScaleFactor: mobile ? 2.625 : 1, mobile });
    await this.call("Emulation.setTouchEmulationEnabled", mobile ? { enabled: true, maxTouchPoints: 5 } : { enabled: false });
  }
  async scroll(selector) {
    await this.js("document.querySelector(" + JSON.stringify(selector) + ").scrollIntoView({block:'center',behavior:'instant'})");
    await delay(140);
  }
  async close() { await this.cdp.call("Target.closeTarget", { targetId: this.targetId }); this.cdp.sessions.delete(this.sessionId); }
}

async function newTab(cdp) {
  const { targetId } = await cdp.call("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await cdp.call("Target.attachToTarget", { targetId, flatten: true });
  const t = new Tab(cdp, targetId, sessionId);
  await Promise.all(["Page.enable", "Network.enable", "Runtime.enable", "Log.enable"].map(m => t.call(m)));
  await t.call("Network.setCacheDisabled", { cacheDisabled: true });
  // Record and stop any attempted outbound request before it can leave the machine.
  await t.call("Fetch.enable", { patterns: ["http://*", "https://*"].map(urlPattern => ({ urlPattern })) });
  await t.call("Page.bringToFront");
  return t;
}

function localPayload(requests) {
  const files = [];
  let total = 0;
  for (const req of requests.values()) {
    if (!req.url.startsWith("file:")) continue;
    const filename = fileURLToPath(req.url);
    assert(filename.startsWith(root + path.sep), "Unexpected local resource");
    const bytes = fs.statSync(filename).size;
    assert(req.bytes !== null, "First-screen request is incomplete");
    total += bytes;
    files.push({ file: path.relative(root, filename), bytes, cdpBytes: req.bytes });
  }
  return { bytes: total, files };
}

const noOverflow = "document.documentElement.scrollWidth <= document.documentElement.clientWidth && document.body.scrollWidth <= document.documentElement.clientWidth";
const isStill = "document.getAnimations().every(a=>a.playState!=='running') && [...document.querySelectorAll('video')].every(v=>v.paused)";
const paused = "document.documentElement.dataset.motion === 'paused'";
const railPos = "document.querySelector('.rail').scrollLeft";
const report = { protocol: "file://", bytesPerKB: 1000, viewports: [], links: [], failures: [] };
async function checkViewport(cdp, w, h) {
  const mobile = w !== 1366;
  const t = await newTab(cdp);
  const row = { viewport: w + "×" + h };
  report.viewports.push(row);
  try {
    await t.viewport(w, h, mobile);
    await t.media(false);
    await t.go(portal);
    await t.js("document.fonts.ready.then(()=>true)");
    await until(() => t.js("document.querySelector('.cover img').naturalWidth > 0 && document.getAnimations().length === 0"), "Hero completion");
    await delay(250);
    assert.deepEqual(await t.js("[innerWidth,innerHeight]"), [w, h]);
    row.firstScreen = localPayload(t.requests);
    const coldFiles = new Map(row.firstScreen.files.map(({file, bytes}) => [file.split(path.sep).join("/"), bytes]));
    const heroFile = "assets/v6_3/courtyard-" + (w <= 900 ? "mobile" : "wide") + ".webp";
    assert(coldFiles.has(heroFile) && coldFiles.has("portal_index.html"), "The chosen hero and entry page must be included in the budget");
    assert(!row.firstScreen.files.some(f => f.file.endsWith(".mp4")), "Preview media fetched on first paint");
    const deferred = await t.js("[...document.querySelectorAll('.classroom-gallery img')].map(i=>({src:i.currentSrc, pending:i.dataset.src}))");
    assert.equal(deferred.length, 6);
    assert(deferred.every(i => !i.src && i.pending?.startsWith("assets/v6_3/")), "Gallery must wait for scrolling");
    row.firstScreen.classroomBytes = deferred.reduce((sum, img) => sum + (coldFiles.get(img.pending) || 0), 0);
    assert.equal(row.firstScreen.classroomBytes, 0);
    assert(!mobile || row.firstScreen.bytes <= 350000, "Mobile budget");
    row.hero = await t.js("document.querySelector('.cover img').currentSrc.split('/').pop()");
    row.overflowX = !(await t.js(noOverflow));
    assert.equal(row.overflowX, false);
    row.heroControls = await t.js(`(() => {
      function lum(value) {
        const v=value.match(/[\\d.]+/g).slice(0,3).map(s=>+s/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
        return v[0]*.2126+v[1]*.7152+v[2]*.0722;
      }
      return [...document.querySelectorAll('.paths a')].map(a => {
        const r=a.getBoundingClientRect(), s=getComputedStyle(a), x=lum(s.backgroundColor), y=lum(s.color);
        return { width: r.width, height: r.height, contrast: (Math.max(x,y)+.05)/(Math.min(x,y)+.05) };
      })
    })()`);
    assert(row.heroControls.length === 4 && row.heroControls.every(b=>b.width>=44 && b.height>=44 && b.contrast>=4.5));
    assert.equal(await t.js("document.querySelectorAll('main > section').length"),6);
    assert.equal(await t.js("document.querySelector('footer').textContent"),"Giáo viên: Nguyễn Thành Trung – Tổ Ngoại ngữ – Trường THCS Phan Bội Châu");
    assert(await t.js("document.querySelector('.demo').disabled && document.querySelectorAll('audio').length===0"));

    for (const id of ["pho", "pottery"]) {
      const v = "document.querySelector('#" + id + "-video')";
      const btn = v + ".parentElement.querySelector('button')";
      await t.scroll("#" + id + "-video");
      await until(()=>t.js(v+".poster.endsWith('-still.webp')"), "Poster for "+id);
      if (mobile) {
        assert(await t.js(v+".paused && !"+v+".hasAttribute('src')"), "Touch preview must wait");
        await t.js(btn+".click()");
      }
      await until(()=>t.js("!"+v+".paused && "+v+".currentTime > .12"), "Playback for "+id);
      assert(await t.js(v+".muted && "+v+".playsInline"));
      await t.js(btn+".click()");
      assert(await t.js(v+".paused"), "Local preview pause");
      await t.js(btn+".click()");
      await until(()=>t.js("!"+v+".paused"), "Local preview resume");
      await t.scroll("#top");
      await until(()=>t.js(v+".paused"), "Off-screen pause");
    }
    row.posterAndPlayback = true;
    await t.scroll(".rail");
    await t.call("Input.dispatchMouseEvent",{type:"mouseMoved",x:1,y:1});
    await delay(180);
    const before = await t.js("[performance.now(),"+railPos+"]");
    await delay(1100);
    const after = await t.js("[performance.now(),"+railPos+"]");
    row.railPxPerSecond = +(1000*(after[1]-before[1])/(after[0]-before[0])).toFixed(2);
    assert(row.railPxPerSecond >= 10 && row.railPxPerSecond <= 14, "Rail speed: "+row.railPxPerSecond);
    const point = await t.js("(()=>{const r=document.querySelector('.rail').getBoundingClientRect();return {x: Math.round(r.left+r.width*.65),y: Math.round(r.top+r.height*.45)}})()");
    if (mobile) {
      await t.call("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[point]});
      const held = await t.js(railPos); await delay(300);
      assert(Math.abs(await t.js(railPos)-held)<=1,"Touch hold");
      for (let d=15;d<=100;d+=17) {
        await t.call("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:point.x-d,y:point.y}]});
        await delay(26);
      }
      await t.call("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      await until(async()=> Math.abs((await t.js(railPos))-held)>30,"Native horizontal swipe");
    } else {
      await t.call("Input.dispatchMouseEvent",{type:"mouseMoved",...point});
      const held=await t.js(railPos); await delay(350);
      assert(Math.abs((await t.js(railPos))-held)<=1,"Hover pause");
      await t.call("Input.dispatchMouseEvent",{type:"mouseMoved",x:1,y:1});
    }
    row.railInteraction = mobile ? "hold + swipe" : "hover";
    await delay(850);
    await t.js("document.querySelector('#motion').click()");
    await until(()=>t.js(paused+" && "+isStill),"Global pause");
    const stop=await t.js(railPos); await delay(370);
    assert.equal(await t.js(railPos),stop,"Paused rail");
    await t.scroll("#pho-video");
    assert(await t.js("document.querySelector('.play').disabled && "+isStill));
    await t.js("document.querySelector('#motion').click()");
    await until(()=>t.js("document.documentElement.dataset.motion === 'running'"),"Global resume");
    await t.media(true);
    await until(()=>t.js(paused+" && "+isStill),"Live reduced-motion preference");
    await t.scroll(".rail");
    const reduced=await t.js(railPos); await delay(390); assert.equal(await t.js(railPos),reduced);
    await t.scroll(".practice-card");
    assert(await t.js(isStill),"Reduced motion blocks practice slides");
    await t.go(portal+"?reduced-test=1");
    assert(await t.js(paused+" && "+isStill),"Reduced motion on first paint");
    await t.media(false);
    await until(()=>t.js("document.documentElement.dataset.motion === 'running'"),"Preference restored");
    row.pauseMotion = true; row.reducedMotion = true;
    // Check every chapter after real layout, image decoding and native scrolling.
    for (const selector of ["#showcase","#title-7","#title-9","#home-counter","#practice","#teaching"]) {
      await t.scroll(selector);
      assert(await t.js(noOverflow),"Horizontal overflow at "+selector);
    }
    row.photos = await checkClassroomPhotos(t, run, w);
    if (!mobile) assert(await t.js("parseFloat(getComputedStyle(document.querySelector('main')).fontSize)>=24"));
  } finally {
    row.consoleErrors=t.errors.length; row.externalRequests=t.external.size;
    row.failedLocalLoads=t.failed.length;
    if (t.errors.length || t.external.size || t.failed.length)
      report.failures.push({ viewport:row.viewport, errors:t.errors, external:[...t.external], failed:t.failed });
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
    cover=await newTab(cdp);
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

async function checkLinks(cdp, reduced=false) {
  const t=await newTab(cdp);
  try {
    if (reduced) await t.viewport(390,844,true);
    else await t.viewport(1366,768,false);
    await t.media(reduced); await t.go(portal);
    const edges=await t.js("[...document.querySelectorAll('a[href]')].map(a=>[a.getAttribute('href'),a.href])");
    const targets=new Map(edges.filter(e=>!e[0].startsWith("#")));
    report.anchorCount=edges.length;
    for (const [relative] of edges.filter(e=>e[0].startsWith("#")))
      assert(await t.js("!!document.getElementById("+JSON.stringify(relative.slice(1))+")"),"Missing in-page anchor");
    assert.deepEqual([...targets.keys()].sort(),destinations);
    for (const [relative,absolute] of targets) {
      await t.go(portal); t.reset();
      await t.js("document.querySelector('a[href='+CSS.escape("+JSON.stringify(relative)+")+']').click()");
      await t.loaded(absolute);
      const title=await t.js("document.title"); assert(title,"Destination title");
      if(relative.includes("practice_lab")) {
        const prefix=relative.endsWith("=9") ? "coral reef" : "milk";
        await until(()=>t.js("document.querySelector('#q-prompt')?.innerText.toLowerCase().includes("+JSON.stringify(prefix)+")"),"Grade-specific question");
        assert(await t.js("[...document.querySelectorAll('audio')].every(a=>a.paused)"),"No unsolicited practice audio");
        const recording = "g" + relative.slice(-1) + "-q1.mp3";
        const expected = new URL("assets/audio/unit5-lab-en-GB-20261206/" + recording, portal).href;
        const voice = "document.querySelector('#lesson-voice')";
        await t.call("Runtime.evaluate", {expression:"document.querySelector('#q-opts button').click()", userGesture:true});
        assert(await t.js("!document.querySelector('#btn-speak').hidden && " + voice + ".currentSrc !== " + JSON.stringify(expected)));
        await t.call("Runtime.evaluate", {expression:"document.querySelector('#btn-speak').click()", userGesture:true});
        await until(() => t.js("((a,src)=>a.currentSrc === src && !a.paused && a.currentTime > 0)(" +
          voice + "," + JSON.stringify(expected) + ")"), "Requested local recording " + recording);
        await t.js("document.querySelector('#btn-next').click()");
        assert(await t.js(voice + ".paused"), "Practice audio stops on the next question");
        (report.practiceAudio ??= []).push({mode:reduced ? "reduced" : "normal", recording});
      }
      if(relative.includes("3d_lab")) assert(await t.js("!!document.querySelector('canvas')"),"Model surface");
      await delay(240);
      (reduced ? report.reducedLinks : report.links).push({path:relative,title,loaded:true,consoleErrors:t.errors.length,externalRequests:t.external.size,
        failedLocalLoads:t.failed.map(([url,reason])=>[url?.split("/").slice(-2).join("/"),reason])});
      if(t.errors.length || t.failed.length || t.external.size)
        report.failures.push({target:relative,reduced,errors:t.errors,failed:t.failed,external:[...t.external]});
    }
    await t.go(portal);
    await t.js("document.querySelector('.teach-actions .text-link').click()");
    await until(()=>t.js("location.hash==='#showcase'"),"Back to lessons");
    await t.call("Page.navigate",{url:portal+"?teacher=1"});
    await t.loaded(new URL("teacher_review.html",portal).href);
    report.teacherShortcut=true;
  } finally { await t.close(); }
}

let cdp;
try {
  const active=path.join(userData,"DevToolsActivePort");
  await until(()=>fs.existsSync(active),"Isolated browser startup",20000);
  const [port,endpoint]=fs.readFileSync(active,"utf8").trim().split(/\r?\n/);
  const socket=new WebSocket("ws://127.0.0.1:"+port+endpoint);
  await new Promise((resolve,reject)=>{socket.addEventListener("open",resolve,{once:true});socket.addEventListener("error",reject,{once:true});});
  cdp=new Protocol(socket);
  const version=await cdp.call("Browser.getVersion");
  report.browser=version.product;
  const framesOnly=process.argv.includes("--frames-only");
  const sizes=[[360,800],[390,844],[412,915]];
  report.scope=framesOnly ? "selected contrast frames" : "all five gates";
  report.contrastMethod={
    positions:["max(0, start - 0.001)","start","25%","50%","95%"],
    interval:"The incoming chapter edge travels from the viewport bottom to the bottom of the sticky header. Progress is normalized to total scroll travel.",
    checks:"6 chapter anchors, 25 transition positions and additional detail views per size and motion mode",
    pixels:"Paired Chromium screenshots compare rendered ink with its actual backdrop. The audit also measures text in the question previews.",
    thresholds:{ordinary:4.5,large:3,reviewBgStdAbove:.20},
    media:"Fonts are ready. Normal mode uses decoded frames after seeking. Reduced mode uses decoded still posters."
  };
  if(!framesOnly) {
    for(const [w,h] of [...sizes,[844,390],[1366,768]]) {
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
  const widthArg=process.argv.find(a=>a.startsWith("--width="));
  const selected=framesOnly && widthArg ? sizes.filter(([w])=>w===Number(widthArg.slice(8))) : sizes;
  assert(selected.length,"Unknown mobile width");
  report.contrast=await auditFrames({cdp,newTab,portal,run,sizes:selected});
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
