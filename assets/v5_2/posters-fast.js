/* Prepared from the same photo surfaces and bilingual board artwork as the school tours. */
(() => {
 'use strict';
 const base=new URL('.',document.currentScript.src),active=new Map();
 function show(el,grade){
   grade=Number(grade);active.set(el,grade);
   const vi=grade===7||document.documentElement.dataset.vi!=='off',src=new URL('../images/en'+grade+'_unit5_'+(grade===7?'courtyard360':'experiences360')+'_still.webp',base).href;
   const cover=el.classList.contains('cover-link');
   const image=el.querySelector(cover?'img':'.school-poster')||new Image();
   image.className='school-poster';image.decoding='async';
   if(cover){
     image.loading='eager';image.fetchPriority='high';image.removeAttribute('aria-hidden');
     if(!image.alt)image.alt=grade===7?'School courtyard':'English classroom';
   }else{image.alt='';image.setAttribute('aria-hidden','true');}
   if(el.id==='bg-photo'){image.style.cssText='width:100%;height:100%;display:block;object-fit:cover;object-position:'+(grade===7?'28%':'86.5%')+' center';el.setAttribute('aria-label',grade===7?'School courtyard · Sân trường':'English classroom · Lớp học tiếng Anh');}
   if(image.src!==src)image.src=src;
   if(!image.isConnected)el.append(image);
   // Only the hero needs data-poster to hide a separate fallback. Each lesson has just one real image.
   if(cover)el.removeAttribute('data-poster');else el.dataset.poster=String(grade);
 }
 new MutationObserver(()=>{for(const [el,grade] of active)if(el.isConnected)show(el,grade);else active.delete(el);}).observe(document.documentElement,{attributes:true,attributeFilter:['data-vi']});
 window.SchoolPosters=Object.freeze({show});
})();