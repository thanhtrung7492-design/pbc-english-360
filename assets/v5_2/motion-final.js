(() => {
'use strict';
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),root=document.documentElement,watched=new Map();
const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('vi',{granularity:'grapheme'}):null;
const nfc=t=>segmenter?[...segmenter.segment(t)].map(x=>x.segment.normalize('NFC')).join(''):t.normalize('NFC');
const moving=()=>!reduced.matches&&root.dataset.effects!=='still'&&window.SchoolRoom?.moving!==false;
const targets='.hero-title-line,#showcase-title,.lesson-spread h3,.tour-identity h1,.sceneName,#page-title .en-line,.food52-head h3,#activityTitle .en-line,.role52 h3';
if(!window.gsap||!window.SplitText)return;gsap.registerPlugin(SplitText);
function reveal(el){if(!el.isConnected||watched.has(el)||!moving())return;
 const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);for(let t=walk.nextNode();t;t=walk.nextNode()){if(!t.parentElement.closest('[aria-hidden=true]'))t.data=nfc(t.data);}
 const raw=el.textContent;el.dataset.titleRevealed='';el.closest('#hero-title')?.setAttribute('data-title-revealed','');
 const parts=SplitText.create(el,{type:'words,lines',mask:'lines',autoSplit:true,tag:'span',linesClass:'kinetic-line',wordsClass:'kinetic-word',
   onSplit(p){return gsap.from(p.words,{yPercent:94,opacity:.28,duration:.59,stagger:.048,ease:'back.out(1.32)',clearProps:'transform,opacity'});}});
 watched.set(el,{parts,raw});
}
const io=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){io.unobserve(e.target);reveal(e.target);}},{threshold:.13});
function scan(){
 const enabled=moving();root.dataset.kineticMotion=enabled?'on':'off';
 for(const [el,s] of watched){
   if(!el.isConnected){s.parts.revert();watched.delete(el);continue;}
   const now=el.textContent;
   if(!enabled||(!el.querySelector('.kinetic-word')&&now!==s.raw)){s.parts.revert();if(now!==s.raw)el.textContent=now;watched.delete(el);}
 }
 io.disconnect();if(enabled)document.querySelectorAll(targets).forEach(el=>{if(!watched.has(el))io.observe(el);});
}
async function init(){await document.fonts.ready;let raf=0;const queue=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;scan();});};
 scan();reduced.addEventListener('change',queue);window.addEventListener('school:motion',queue);
 const changes=new MutationObserver(queue);for(const id of ['catalog-grid','activityHead','activityBody']){const e=document.getElementById(id);if(e)changes.observe(e,{childList:true});}
 const viewer=document.getElementById('viewer');if(viewer)changes.observe(viewer,{attributes:true,attributeFilter:['data-scene']});
 const activity=document.getElementById('activity');if(activity)changes.observe(activity,{attributes:true,attributeFilter:['open']});
 for(const b of document.querySelectorAll('.grade-switch button'))b.addEventListener('click',queue);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();