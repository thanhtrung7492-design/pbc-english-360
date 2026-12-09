(() => {
  'use strict';
  const root=document.documentElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const canMove=()=>!reduced.matches && !document.hidden && window.SchoolRoom?.moving!==false;
  root.dataset.tier=(navigator.hardwareConcurrency||6)<=4 || (navigator.deviceMemory||8)<=4 ? 'economy':'full';
  const split=new Map(), seg=typeof Intl.Segmenter==='function'?new Intl.Segmenter('vi',{granularity:'grapheme'}):null;
  const selectors='.hero-title-line,#showcase-title,.tour-identity h1,.sceneName,#activityTitle .en-line,.mast h1,#stage-title,.food52-head h3';
  function reveal(el,replay=false) {
    if(!el || !el.isConnected)return;
    const prior=split.get(el);
    if(prior && prior.text===el.textContent && el.querySelector('.craft-word')){
      if(replay && canMove()) prior.animation?.restart();
      return;
    }
    if(prior){
      const replacement=Array.from(el.childNodes,node=>node.cloneNode(true));
      prior.animation?.kill();prior.parts.revert();el.replaceChildren(...replacement);split.delete(el);
    }
    if(!canMove() || !window.SplitText || !window.gsap)return;
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    for(let n=walker.nextNode();n;n=walker.nextNode()){
      if(!n.data.trim())continue;
      const text=seg?Array.from(seg.segment(n.data),v=>v.segment.normalize('NFC')).join(''):n.data.normalize('NFC');
      if(text!==n.data)n.data=text;
    }
    const text=el.textContent;
    const parts=SplitText.create(el,{type:'words',tag:'span',wordsClass:'craft-word',aria:'auto'});
    const animation=gsap.fromTo(parts.words,{yPercent:48,clipPath:'inset(0 0 100% 0)'},{yPercent:0,clipPath:'inset(-12% -3% -14% -3%)',duration:.62,stagger:.062,ease:'expo.out',clearProps:'transform,clipPath'});
    split.set(el,{parts,text,animation});
  }
  const io=new IntersectionObserver(list=>list.forEach(e=>{if(e.isIntersecting){reveal(e.target);io.unobserve(e.target)}}));
  const scan=()=>{for(const el of split.keys())if(!el.isConnected){split.get(el).animation?.kill();split.delete(el)}document.querySelectorAll(selectors).forEach(el=>io.observe(el))};
  function init(){
    const speed=document.getElementById('guide-speed');
    speed?.addEventListener('change',()=>PBCListening.setRate(Number(speed.value)));
    if(window.SplitText && window.gsap)gsap.registerPlugin(SplitText);
    scan();
    for(const id of ['activityHead','stage-title','activityBody','home-counter']){
      const box=document.getElementById(id);if(!box)continue;
      new MutationObserver(()=>{if(box.id==='stage-title')reveal(box);else scan()}).observe(box,{childList:true});
    }
    window.addEventListener('craft:arrive',e=>{
      root.dataset.palette=e.detail.palette;
      reveal(document.querySelector('.sceneName'),true);
    });
    const reset=()=>{if(canMove()){scan();return}for(const [el,rec] of split){rec.animation.kill();if(el.isConnected)rec.parts.revert()}split.clear()};
    reduced.addEventListener('change',reset);window.addEventListener('school:motion',reset);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
