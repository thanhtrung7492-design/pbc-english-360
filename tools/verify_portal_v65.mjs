// Usage: node tools/verify_portal_v65.mjs [--stories-only]. Isolated Chrome, no external hosts.
// Compare the complete annotation box with the drawing surface (a strict superset
// of every visible model pixel). Touch each ingredient, including the two-label step.
import {startBrowser,root,run,newTab,checkLessonBundles,until,observeScene,sceneState,checkSweep,destinations,modelStepOnScreen,noOverflow,localPayload} from './verify_portal_v63.mjs';
import {preview} from './preview_v65.mjs';
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import {setTimeout as delay} from 'node:timers/promises';import assert from 'node:assert/strict';
const local=pathToFileURL(root+path.sep).href;
const quick=process.argv.includes('--stories-only');
const frames=[[360,800],[390,844],[430,932],[844,390],[1440,900]];
const models=destinations.filter(f=>f.includes('3d_lab'));
models.push(models.find(f=>f.includes('PhoBo')).replace('PhoBo_V2_1.html?from=hero','PhoBo_V2.html'));
const rows=[],server=await preview(),cdp=await startBrowser();
const testPage=async (w,h,web,relative,before,probe)=>{
  const t=await newTab(cdp,undefined,web?server.origin:undefined);
  const row={w,h,protocol:web?'http':'file',page:relative.split('/').pop()};
  rows.push(row);
  try{
    await t.viewport(w,h,w<1000);if(before)await before(t);
    await t.go((web?server.base:local)+relative);await probe(t,row);
  }catch(e){row.failure=e.message.slice(0,380)}
  finally{
    row.overflow=!(await t.js(noOverflow).catch(()=>false));
    row.errors=t.errors.map(e=>e.slice(0,210));row.external=t.external.size;
    row.failed=t.failed.map(([url,error])=>[url?.split('/').pop().slice(0,60),error]);
    row.pass=!(row.failure||row.overflow||row.external||row.errors.length||row.failed.length);
    fs.appendFileSync(path.join(run,'matrix.jsonl'),JSON.stringify(row)+'\n');
    if(!row.pass)console.log('FAIL',JSON.stringify(row).slice(0,860));
    await t.close();
  }
};
function areas(){
  const items=[...document.querySelectorAll('#voice-pace select,#speed,#rate,#loadVoice,#replayVoice,#voiceLoad,#replay')].filter(e=>e.offsetWidth&&!e.hidden);
  const overlap=(p,q)=>p.left<q.right&&p.right>q.left&&p.top<q.bottom&&p.bottom>q.top;
  const controls=items.map(e=>e.getBoundingClientRect());
  const labels=[...document.querySelectorAll('#stage :is(#tag,#pin,#anchor,#chilli):not([hidden])')];
  const b=labels.map(e=>e.getBoundingClientRect());
  const canvas=document.querySelector('#stage canvas').getBoundingClientRect();
  const out={count:items.length,overlaps:0,small:0,clip:[],labelOverlaps:0,labelCount:b.length};
  controls.forEach((r,i)=>{
    const el=items[i];
    if(r.width<43.99||r.height<43.99)out.small++;
    if(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1||r.left<-.5||r.right>innerWidth+.5)out.clip.push(el.id||el.tagName);
    if(controls.slice(i+1).some(s=>overlap(s,r)))out.overlaps++;
  });
  b.forEach((r,i)=>{
    if(r.width<1||r.height<1||overlap(r,canvas)||b.slice(i+1).some(q=>overlap(q,r)))out.labelOverlaps++;
  });
  return out;
}
async function model(t,row){
 const ph=row.page.includes('PhoBo'),pot=row.page.includes('Thanh'),legacy=row.page==='PhoBo_V2.html';
 await until(()=>t.js(pot?"document.getElementById('poster')?.hidden":legacy?"!!document.querySelector('#entries button:not([disabled])') && document.querySelector('#canvas').width>100":"window.__recipeStudio?.state().ready"),'model ready',22000);
 row.steps=0;row.spoken=0;row.issues=[];
 for(let i=1;i<=6;i++){
   const selector=ph?'#entries button:nth-child('+i+')':'#steps li:nth-child('+i+') button';
   await t.interact(selector);
   if(ph){
    await until(()=>t.js("Array.from(document.querySelectorAll('audio')).some(a=>a.dataset.step==='"+i+"'&&a.lang==='en-GB'&&a.playbackRate===.85&&!a.paused&&a.currentTime>.055)"),'Voice '+i,4000);
    row.spoken++;
   }
   await until(()=>t.js("("+modelStepOnScreen.toString()+")().label.startsWith('"+i+" / 6')"),'step '+i);
   await t.js('new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))');
   const v=await t.js("("+modelStepOnScreen.toString()+")()"),a=await t.js("("+areas.toString()+")()");
   if(a.count!==(legacy?2:3)||a.small||a.clip.length||a.overlaps||a.labelOverlaps||!v.markerFits||!v.textInside||!v.viewerFits||!await t.js(noOverflow))
     row.issues.push({i,...a,marker:v.markerFits,text:v.textInside,view:v.viewerFits});
   row.steps++;
 }
 assert.equal(row.issues.length,0,'geometry');
}
async function hero(t,row){
 await until(()=>t.js("performance.getEntriesByName('studio-ready').length"),"Hero ready",26000);
 await delay(Math.max(0,3000-await t.js('performance.now()')));
 row.surface=await t.js('('+sceneState.toString()+')()');
 row.paint=await t.js("performance.getEntriesByName('first-paint')[0]?.startTime");
 row.menu=await t.js("document.querySelectorAll('#lesson-menu a').length");
 row.bytes=row.protocol==='file'?localPayload(t.requests).bytes:[...t.requests.values()].filter(x=>x.url.startsWith(server.base)).reduce((sum,x)=>sum+(x.bytes||0),0);
 assert.equal(row.menu,10,'The baseline Lesson menu has ten destination links');
 assert(row.bytes>0&&row.bytes<=15000000&&row.surface.pmrem&&row.surface.lit&&row.surface.shadows&&row.surface.physical,'Cold start and PBR');
 row.rotation=await checkSweep(t);
}
// WCAG 1.4.3, limited to the rendered text on the three cards and their details.
function storyMetrics(){
 const cards=[...document.querySelectorAll('.memory-card')],article=document.querySelector('.memory-detail');
 const nodes=[...cards,article],all=nodes.flatMap(n=>[n,...n.querySelectorAll('*')]);
 const metric={overlap:0,overflow:0,contrastChecks:0,contrastFail:0,minRatio:21};
 const color=s=>s.match(/[\d.]+/g).map(Number);
 function lum(rgb){
   const [r,g,b]=rgb.map(n=>n/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
   return .2126*r+.7152*g+.0722*b;
 }
 for(const e of all){
   if(!e.getClientRects().length||!Array.from(e.childNodes).some(n=>n.nodeType===3&&n.textContent.trim()))continue;
   const style=getComputedStyle(e),size=parseFloat(style.fontSize);
   let p=e,bg;
   for(;p;p=p.parentElement){
     const ps=getComputedStyle(p);
     if(ps.backgroundImage!=='none')throw Error('Check image contrast manually');
     bg=color(ps.backgroundColor);
     if(bg[3]!==0)break;
   }
   const fg=color(style.color);
   if(!p||(bg[3]??1)!==1||(fg[3]??1)!==1)throw Error('Unresolved foreground or background');
   const a=lum(fg),b=lum(bg),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
   metric.minRatio=Math.min(metric.minRatio,ratio);
   metric.contrastChecks++;
   if(ratio<(size>=24||(size>=18.6667&&Number(style.fontWeight)>=700)?3:4.5))metric.contrastFail++;
 }
 for(const e of [...nodes,document.querySelector('#activity'),document.querySelector('.memory-picks')]){
   if(e.scrollWidth>e.clientWidth+1)metric.overflow++;
 }
 for(const group of [nodes,...cards.map(c=>[...c.children]),[...article.children],[...article.querySelectorAll('.story-bar>*')]]){
   const rects=group.map(e=>e.getBoundingClientRect()).filter(r=>r.width&&r.height);
   for(const [i,a] of rects.entries())for(const b of rects.slice(i+1)){
     if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>0&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>0)metric.overlap++;
   }
 }
 return metric;
}
async function tap(t,selector){
 await t.js("document.querySelector("+JSON.stringify(selector)+").scrollIntoView({block:'center',behavior:'instant'})");
 await delay(160);await t.interact(selector);
}
async function hear(t,selector,file){
 await tap(t,selector);
 await until(()=>t.js("(()=>{const a=document.querySelector('#lesson-voice');return a?.currentSrc.endsWith('/"+file+"')&&a.currentTime>.04&&!a.paused})()"),file,4500);
}
async function stories(t,row){
 const names=['School English Club','Vietnamese Culture Day Fashion Show','Our School Folk Culture Festival'];
 const vi=['Sinh hoạt Câu lạc bộ Tiếng Anh','Trình diễn thời trang chào mừng Ngày Văn hóa Việt Nam','Lễ hội văn hóa dân gian ở trường'];
 const covers=['english-club.webp','fashion-show.webp','festival-01.webp'];
 const questions=['Have you ever been to an English club meeting?','Have you ever taken part in a fashion show?','Have you ever taken part in a folk culture festival?'];
 const vocabulary=['go to an English club meeting','take part in a fashion show','take part in a festival'];
 const examples=['I spoke English with a partner','I wore a traditional outfit','I played a folk game'];
 const reads=['Have you ever been to an English club meeting?','Yesterday, I took part in the fashion show.'];
 const titles=await t.js("[...document.querySelectorAll('.memory-card')].map(c=>[c.querySelector('.en-line').textContent,c.querySelector('.vi-line').textContent,c.querySelector('img').src.split('/').pop()])");
 assert.deepEqual(titles,names.map((name,i)=>[name,vi[i],covers[i]]));
 row.cards=[];
 for(const i of [2,0,1]){
   await tap(t,'.memory-card:nth-child('+(i+1)+')');
   await t.js("Promise.all([...document.querySelectorAll('.memory-card img,.memory-detail img')].map(el=>el.decode())).then(()=>true)");
   await delay(390);
   const view=await t.js("("+function(){
     const box=document.querySelector('.memory-detail');
     return {keyword:box.querySelector('.language-key .en-line').textContent,text:box.textContent,all:document.querySelector('#activity').textContent,photos:[...box.querySelectorAll('img')].map(e=>e.alt&&e.src.split('/').pop()),films:box.querySelectorAll('video,.story-play,.story-film').length};
   }.toString()+")()");
   assert.equal(view.films,0);assert.doesNotMatch(view.all,/summer course|camping trip|cắm trại|20(?:25|26)\s*[-–—/]\s*20(?:26|27)/i);
   assert.deepEqual(view.photos,i===2?['festival-01.webp','festival-02.webp','festival-03.webp']:[covers[i]]);
   assert(view.keyword===vocabulary[i]&&view.text.includes(questions[i])&&view.text.includes(examples[i]),names[i]);
   const m=await t.js('('+storyMetrics.toString()+')()');row.cards.push({name:names[i],...m});
   assert(m.contrastChecks>=12&&!m.contrastFail&&!m.overflow&&!m.overlap,JSON.stringify(m));
 }
 assert(await t.js("window.__SCENARIO__.role.model.includes('When did you take part?') && window.__SCENARIO__.role.model.includes('Vietnamese Culture Day')"));
 for(const [j,answer] of ['been','took part'].entries()){
   if(j)await tap(t,'.review-numbers button:nth-child(2)');
   const index=await t.js("[...document.querySelectorAll('.review-quiz .choice')].findIndex(b=>b.textContent.trim().split(' Answer')[0]==="+JSON.stringify(answer)+")");
   assert(index>=0,answer);await tap(t,'.review-quiz .choice:nth-child('+(index+1)+')');
   assert.equal(await t.js("document.querySelector('.tour-model span').textContent"),reads[j]);
   await hear(t,'.tour-listen','story-q'+(j+1)+'.mp3');
 }
 row.tourReads=2;
}
async function rooms(t,row){
 await until(()=>t.js("!!window.CourtyardLesson&&document.querySelector('#viewer')?.dataset.renderer==='webgl'"),"tour ready",24000);
 await t.interact('[data-view=lesson]');
 row.rooms=[];
 for(const room of ['9/4','9/6','9/4']){
   const sel="button[data-room='"+room+"']";
   await until(()=>t.js("document.querySelector('#viewer:not(.in-passage)')?.dataset.scene==='lesson'"),'classroom',8000);
   if(!await t.js("document.querySelector("+JSON.stringify(sel)+").getAttribute('aria-pressed')==='true'"))await t.interact(sel);
   await until(()=>t.js("document.querySelector('#viewer:not(.in-passage)')?.dataset.room==='"+room+"'"),'room '+room);
   await delay(240);
   const result=await t.js("("+function(){
     const view=document.querySelector('#viewer'),stage=view.getBoundingClientRect();
     const canvas=document.querySelector('#panorama-canvas'),gl=canvas.getContext('webgl2');
     const ext=gl.getExtension('EXT_texture_filter_anisotropic');
     const board=document.querySelector('.board-beacon .chalk-panel:not([hidden])').getBoundingClientRect();
     const pins=Array.from(document.querySelectorAll('#pins .board-caption,#pins .spatial-beacon'),e=>e.getBoundingClientRect());
     const ui=Array.from(document.querySelectorAll('.room-choice,.camera-tools,.spatial-dock'),e=>e.getBoundingClientRect());
     const intersects=(a,b)=>a.left<b.right&&a.right>b.left&&a.bottom>b.top&&a.top<b.bottom;
     const overlap=ui.some(r=>intersects(r,board))||pins.some((p,i)=>[board,...ui,...pins.slice(i+1)].some(r=>intersects(p,r)));
     const visible=pins.length===4&&[board,...pins].every(p=>p.width>0&&p.height>0&&p.top>=stage.top-1&&p.bottom<=stage.bottom+1&&p.left>=stage.left-1&&p.right<=stage.right+1);
     const guides=Array.from(view.querySelectorAll('.npc25d-actor'),e=>e.getBoundingClientRect()).filter(r=>r.height>0);
     const wide=stage.width>1100&&stage.width/stage.height>=1.52&&stage.height>=560;
     const offset=Math.max(Math.abs(board.left+board.width/2-stage.left-stage.width/2),Math.abs(board.top+board.height/2-stage.top-stage.height*(wide?326/900:.5)));
     if(wide){
       const h=stage.height*250/900;
       if(guides.length!==3||guides.some((g,i)=>Math.abs(g.height-h)>1||g.height/board.height<1.25||g.height/board.height>1.35||
         g.top<=board.bottom||Math.abs(g.bottom-guides[0].bottom)>1||[...ui,...pins,...guides.slice(i+1)].some(p=>intersects(g,p))))
         throw Error('Classroom guide size, foot line or clearance');
     }
     return {room:view.dataset.room,size:view.dataset.textureSize,aniso:Number(view.dataset.roomAnisotropy),max:ext?Math.min(16,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):0,dpr:canvas.width/canvas.clientWidth,offset,visible,overlap};
   }.toString()+")()");
   row.rooms.push(result);
   assert(result.room===room&&result.visible&&!result.overlap&&result.offset<6&&result.size===(room==='9/4'?'2171x724':'2172x519')&&result.aniso>0&&result.aniso===result.max&&Math.abs(result.dpr-2)<.01,JSON.stringify(result));
   if(row.rooms.length<=2){
     await t.interact('#board-photo');
     await t.js("Promise.all([...document.querySelectorAll('#board-detail img')].map(i=>i.decode())).then(()=>true)");
     await delay(160);
     const zoom=await t.js("(()=>{const d=document.querySelector('#board-detail'),b=d.querySelector('.board-window'),p=d.querySelector('img'),room=document.querySelector('#viewer').dataset.room,expected='room-9-'+room[2]+'-detail.webp';return [d.open&&d.querySelectorAll('img').length===1&&p.naturalWidth===520&&p.naturalHeight===240&&p.src.endsWith('/assets/v6_5/'+expected)&&!window.ApprovedRooms&&!window.Unit5Boards,d.dataset.closeup,b.clientWidth,b.clientHeight,d.scrollWidth<=d.clientWidth+1,d.scrollHeight<=d.clientHeight+1,document.querySelector('#board-class').innerText]})()");
     assert(zoom[0]&&zoom[1]==='true'&&zoom[2]>190&&zoom[3]>130&&zoom[4]&&zoom[5]&&zoom[6].includes(room),JSON.stringify(zoom));
     if(row.w===1440||row.w===390) {
       const shot=await t.call('Page.captureScreenshot',{format:'jpeg',quality:92});
       fs.writeFileSync(path.join(run,'board-'+row.protocol+'-'+row.w+'-'+room[2]+'.jpg'),Buffer.from(shot.data,'base64'),{flag:'wx'});
     }
     await t.interact('#board-size');assert(await t.js("document.querySelector('#board-detail').dataset.closeup==='false'"));
     await t.js("document.querySelector('#board-detail img').decode()");
     assert(await t.js("document.querySelector('#board-detail img').src.endsWith('/room-9-"+room[2]+"-clean.webp')"));
     await t.interact('#board-close');await until(()=>t.js("!document.querySelector('#board-detail').open"),'close board');
   }
 }
 await t.interact('#stops button:nth-child(2)');await delay(430);
 await t.interact('.memory-card:nth-child(3)');await until(()=>t.js("[...document.querySelectorAll('.story-track img')].filter(i=>i.naturalWidth>0).length===3"),'private gallery');
 await t.js("document.querySelector('.story-gallery').scrollIntoView({block:'center',behavior:'instant'})");
 await delay(350);
 await t.interact('.story-bar button:last-child');
 await until(()=>t.js("document.querySelector('.story-track').scrollLeft>document.querySelector('.story-track').clientWidth*.9"),'gallery next');
 row.gallery=true;
 await stories(t,row);
}
async function practice(t,row){
 const nine=row.page.endsWith('9');
 await until(()=>t.js("document.querySelector('#q-prompt')?.textContent.includes('"+(nine?'coral reef':'milk')+"')"),'lab loaded');
 if(nine){
   await tap(t,'#question-numbers button:nth-child(3)');
   assert.match(await t.js("document.querySelector('#q-prompt').textContent"),/member of the English club .*September/);
   const answer=await t.js("[...document.querySelectorAll('#q-opts button')].findIndex(b=>/\\bsince\\b/i.test(b.textContent))");assert(answer>=0);
   await tap(t,'#q-opts button:nth-child('+(answer+1)+')');await hear(t,'#btn-speak','club-since.mp3');row.clubRead=true;
   await tap(t,'#question-numbers button:first-child');
 }
 await t.interact('#q-opts button');
 await t.interact('#btn-speak');await until(()=>t.js("document.querySelector('#lesson-voice').currentTime>.04"),'model recording');
 await t.interact('#btn-next');
 await t.interact(nine?'#btn-g7':'#btn-g9');
 const result=await t.js("[...['st-prog','st-score','st-streak','st-timer'].map(id=>document.getElementById(id).textContent),document.querySelectorAll('#question-numbers [data-status=unanswered]').length,document.querySelector('#take-gain').hidden,document.querySelector('#lesson-voice').paused]");
 assert.deepEqual(result,['1 / 5','0','0','00:00',5,true,true]);
 row.reset=true;
}
async function seven(t,row){
 await until(()=>t.js("!!window.CourtyardLesson&&document.querySelector('#viewer')?.dataset.renderer==='webgl'"),"grade 7",24000);
 await t.interact('[data-view=lesson]');await until(()=>t.js("document.querySelector('#viewer:not(.in-passage)')?.dataset.scene==='lesson'"),'grade 7 room',8000);
 assert(await t.js("document.getElementById('progValue').textContent==='0/3'&&!document.querySelector('.room-choice')"));
 row.grade=7;
}
try{
 console.log(path.basename(run),(await cdp.call('Browser.getVersion')).product);
 checkLessonBundles();
 for(const web of [false,true])for(const [w,h] of frames){
   if(!quick)await testPage(w,h,web,'portal_index.html',t=>t.call('Page.addScriptToEvaluateOnNewDocument',{source:'('+observeScene.toString()+')()'}),hero);
   if(!quick)for(const file of models)await testPage(w,h,web,file,null,model);
   await testPage(w,h,web,destinations.find(x=>x.includes('grade9_our')),null,rooms);
   if(!quick)await testPage(w,h,web,destinations.find(x=>x.includes('grade7_food')),null,seven);
   for(const file of destinations.filter(x=>x.includes('practice_lab')&&(!quick||x.endsWith('9'))))await testPage(w,h,web,file,null,practice);
   console.log(web?'preview':'file',w,rows.length,'failures',rows.filter(r=>!r.pass).length);
 }
}finally{
 fs.writeFileSync(path.join(run,'matrix.json'),JSON.stringify(rows,null,2),{flag:'wx'});
 server.close();await cdp.call('Browser.close').catch(()=>{});cdp.socket.close();
 if(rows.some(r=>!r.pass)||rows.length!==(quick?20:110))process.exitCode=1;
}
