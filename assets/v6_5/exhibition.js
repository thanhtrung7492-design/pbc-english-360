// Enhancements for the grade 9 tour. Keep input, narration and keyboard focus native.
(() => {
  'use strict';
  const viewer=document.getElementById('viewer'), root=document.documentElement;
  const stops=document.getElementById('stops'),detail=document.getElementById('board-detail');
  const still=()=>!!window.SchoolRoom?.reduced||matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease='cubic-bezier(.2,.78,.18,1)';
  const motion=()=>root.toggleAttribute('data-still',still());
  motion();
  window.addEventListener('school:motion',motion);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',motion);

  // Selection follows the actual lesson, not proximity to the camera.
  function focusStation(){
    const current=[...stops.children].findIndex(b=>b.getAttribute('aria-current')==='step');
    for(const pin of viewer.querySelectorAll('#pins [data-station]')){
      const on=Number(pin.dataset.station)===current;
      pin.toggleAttribute('data-lit',on);
      viewer.querySelector('.npc25d-actor[data-npc-id="'+pin.dataset.point+'"]')?.toggleAttribute('data-lit',on);
    }
  }
  const focusWatch=new MutationObserver(focusStation);
  focusWatch.observe(stops,{subtree:true,attributeFilter:['aria-current']});
  focusWatch.observe(viewer.querySelector('#pins'),{childList:true});
  focusWatch.observe(viewer,{attributeFilter:['data-scene','data-room','class']});
  focusStation();

  // Match the direction of the optical push with the board close-up.
  const surface=document.getElementById('viewSurface');
  let lens;
  function glide(inside){
    if(still())return;
    lens?.cancel();
    lens=surface.animate([{scale:inside?'1':'1.052'},{scale:inside?'1.052':'1'}],
      {duration:460,easing:ease,fill:inside?'forwards':'none'});
  }
  new MutationObserver(()=>glide(detail.open)).observe(detail,{attributeFilter:['open']});
  document.getElementById('board-size').addEventListener('click',()=>{
    if(!still())detail.querySelector('img').animate([{opacity:.48,scale:.97},{opacity:1,scale:1}],{duration:330,easing:ease});
  });
  window.addEventListener('school:motion',()=>{if(still())lens?.cancel()});

  const panel=document.getElementById('activity');
  let photo,frame=0,x=0,y=0,release=0;
  function clearPhoto(){
    cancelAnimationFrame(frame);frame=0;
    photo?.removeAttribute('data-glint');photo=null;
  }
  function tilt(e){
    if(still()||e.buttons>1)return;
    const item=e.target.closest('.memory-card,.story-photo,.story-track');
    const target=item?.querySelector('.story-cover')||item;
    if(target!==photo){clearPhoto();photo=target}
    if(!photo)return;
    x=e.clientX;y=e.clientY;
    if(!frame)frame=requestAnimationFrame(()=>{
      frame=0;
      if(!photo?.isConnected)return;
      const b=photo.getBoundingClientRect();
      const offset=t=>Math.max(-.5,Math.min(.5,t-.5));
      photo.style.setProperty('--ry',(offset((x-b.left)/b.width)*5).toFixed(2)+'deg');
      photo.style.setProperty('--rx',(-offset((y-b.top)/b.height)*4).toFixed(2)+'deg');
      photo.toggleAttribute('data-glint',true);
    });
  }
  panel.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')tilt(e)},{passive:true});
  panel.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse')return;
    tilt(e);clearTimeout(release);release=setTimeout(clearPhoto,550);
  },{passive:true});
  for(const key of ['pointerleave','pointercancel','close'])panel.addEventListener(key,clearPhoto);
  window.addEventListener('school:motion',clearPhoto);

  // Same warm veil on both sides of the local HTML document boundary.
  const link=viewer.querySelector('.g9-tour-pottery-chip');
  let departure;
  link.addEventListener('click',e=>{
    if(still()||e.defaultPrevented||e.button||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
    e.preventDefault();
    if(departure)return;
    const href=link.href;
    departure=viewer.animate([{opacity:1,scale:1},{opacity:0,scale:1.055}],
      {duration:290,easing:'cubic-bezier(.5,0,.88,.52)',fill:'forwards'});
    departure.onfinish=()=>location.assign(href);
  });
  window.addEventListener('pageshow',e=>{
    departure?.cancel();departure=null;
    if(!still()&&(e.persisted||new URLSearchParams(location.search).has('returned3d'))){
      viewer.animate([{opacity:.2,scale:1.04},{opacity:1,scale:1}],{duration:530,easing:ease});
    }
  });
})();
