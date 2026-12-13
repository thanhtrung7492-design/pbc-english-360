// School photographs are local, compressed and redacted before publication.
(() => {
  'use strict';
  const base = new URL('.',document.currentScript.src);
  const photos=['festival-01.webp','festival-02.webp','festival-03.webp'];
  const el=(tag,cls,text)=>{
    const node=document.createElement(tag);
    if(cls) node.className=cls;
    if(text) node.textContent=text;
    return node;
  };
  function image(index) {
    const photo=el('img','memory-photo');
    photo.src=new URL(photos[index],base).href;
    photo.alt='School folk culture festival, photo '+(index+1)+' · Ngày hội văn hóa dân gian ở trường, ảnh '+(index+1);
    photo.draggable=false;
    return photo;
  }
  function eventPhoto(i) {
    const img=el('img','memory-photo');
    img.src=new URL(i===0?'english-club.webp':'fashion-show.webp',base).href;
    img.alt=i===0?'Students at an English club meeting · Học sinh sinh hoạt câu lạc bộ tiếng Anh':
      'Students in traditional outfits · Học sinh mặc trang phục truyền thống';
    return img;
  }
  function cover(i) {
    const media=el('span','story-cover'),thumb=i===2?image(0):eventPhoto(i);
    thumb.alt='';media.append(thumb);
    if(i===2){
      const stamp=el('span','story-stamp','1 / '+photos.length);
      stamp.setAttribute('aria-hidden','true');media.append(stamp);
    }
    return media;
  }
  function gallery(box) {
    const group=el('section','story-gallery');
    group.setAttribute('aria-label','School folk culture festival · Ngày hội văn hóa dân gian ở trường');
    group.setAttribute('aria-roledescription','carousel');
    const track=el('div','story-track'),bar=el('div','story-bar');
    for(let i=0;i<photos.length;i++)track.append(image(i));
    const back=el('button','','‹'),next=el('button','','›'),count=el('span','story-count');
    count.setAttribute('aria-live','polite');
    for(const [b,title] of [[back,'Previous photo · Ảnh trước'],[next,'Next photo · Ảnh sau']]){
      b.type='button';b.setAttribute('aria-label',title);
    }
    let current=-1;
    function update(i){
      if(i===current)return;
      current=i;count.textContent='Photo · Ảnh '+(i+1)+' / '+photos.length;
      Array.from(track.children).forEach((item,j)=>item.setAttribute('aria-hidden',String(j!==i)));
    }
    function move(delta){
      const i=(current+delta+photos.length)%photos.length;
      track.scrollTo({left:track.clientWidth*i,behavior:SchoolRoom.moving?'smooth':'instant'});
      update(i);
    }
    back.onclick=()=>move(-1);next.onclick=()=>move(1);
    group.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();e.stopPropagation();move(e.key==='ArrowLeft'?-1:1);
    };
    track.addEventListener('scroll',()=>{
      if(track.clientWidth)update(Math.min(photos.length-1,Math.max(0,Math.round(track.scrollLeft/track.clientWidth))));
    },{passive:true});
    bar.append(back,count,next);group.append(track,bar);box.prepend(group);update(0);
    return ()=>{};
  }
  function mount(box,i) {
    if(i===2)return gallery(box);
    const frame=el('figure','story-photo');
    frame.append(eventPhoto(i));box.prepend(frame);
    return ()=>{};
  }
  window.GradeNineMedia=Object.freeze({cover,mount});
})();
