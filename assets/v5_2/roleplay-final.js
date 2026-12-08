(() => {
'use strict';
const here=new URL('.',document.currentScript.src),clip=new URL('../videos/unit5_roleplay_live_v6_clean_v61a.mp4',here).href;
const cues=JSON.parse(document.getElementById('role52-cues').textContent);
function mount(parent){
 const box=document.createElement('section');box.className='role52';box.setAttribute('aria-label','Role-play film and rehearsal');
 box.innerHTML='<header><span class="eyebrow52">SPEAKING STUDIO <i></i> 03</span><h3>At the school food fair</h3><p class="vi-line" lang="vi">Gọi món theo cặp tại hội chợ ẩm thực.</p></header><div class="stage52"><video playsinline preload="none" aria-label="Role-play video"></video><span class="stage52-label">ROLE-PLAY CORNER</span><div class="subtitle52" aria-live="off"></div></div><div class="transport52"><button type="button" class="video52-play"></button><div class="video52-pace"></div><label class="lang52">CC <select aria-label="Subtitle language"><option value="both">EN + VI</option><option value="en">English</option><option value="vi">Tiếng Việt</option><option value="off">Off / Tắt</option></select></label></div><input class="seek52" type="range" min="0" max="1" step=".05" value="0" aria-label="Video position" disabled><p class="video52-status" role="status"></p><div class="file52"><button type="button" class="replay52 load52">Load lesson film · Nạp phim bài học</button></div><details class="file52"><summary>Chọn video trên máy</summary><label>Tệp MP4 <input type="file" accept="video/mp4,.mp4" aria-label="Choose a local MP4"></label></details><div class="cue52-head"><h4>Rehearse the dialogue</h4><span lang="vi" class="vi-line">Chọn một lượt lời để luyện theo vai.</span></div><div class="cues52" role="group" aria-label="Dialogue turns"></div>';
 parent.append(box);const q=s=>box.querySelector(s),video=q('video'),stage=q('.stage52'),status=q('.video52-status'),btn=q('.video52-play'),seek=q('.seek52'),cc=q('select'),capt=q('.subtitle52'),rows=q('.cues52');video.poster=new URL('roleplay-poster.svg',here).href;
 let index=-1,objectUrl=null,disposed=false,have=false,requested='',pending=0;
 const pair=(el,en,vi)=>EnglishUI.text(el,en,vi);
 const track=video.addTextTrack('captions','English / Tiếng Việt','en');track.mode='hidden';
 function buildTrack(){for(const c of Array.from(track.cues||[]))track.removeCue(c);if(cc.value==='off')return;
   for(const c of cues){const t=cc.value==='both'?c.en+'\n'+c.vi:c[cc.value];const cue=new VTTCue(c.start,c.end,c.who+' · '+t);track.addCue(cue);}}
 function paint(i){
  index=i;const c=cues[i];capt.replaceChildren();capt.hidden=!c||cc.value==='off';
  if(c&&!capt.hidden){const who=document.createElement('b');who.textContent=c.who;capt.append(who);
   for(const k of (cc.value==='both'?['en','vi']:[cc.value])){const s=document.createElement('span');s.lang=k;s.textContent=c[k];capt.append(s);}}
  [...rows.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
 }
 function sync(){if(!have)return;const t=video.currentTime,i=cues.findIndex(c=>t>=c.start&&t<c.end);if(i!==index)paint(i);seek.value=String(t);}
 function button(){if(!have){pair(btn,'Next line','Luyện lượt tiếp');return;}pair(btn,video.paused?'Play video':'Pause video',video.paused?'Phát video':'Tạm dừng');}
 function message(en,vi){pair(status,en,vi);}
 function missing(){have=false;seek.disabled=true;stage.dataset.mode='poster';video.removeAttribute('controls');button();paint(0);
   message('The lesson film was not found. Select a local MP4 or rehearse the dialogue.','Chưa tìm thấy phim trong thư mục bài học. Bạn có thể chọn tệp MP4 hoặc luyện theo kịch bản.');}
 function playFrom(url,start=0){
  if(disposed)return;pending=start;
  if(requested!==url||video.error){requested=url;have=false;video.src=url;video.load();}
  else if(have&&Math.abs(video.currentTime-start)>.02)video.currentTime=Math.min(start,video.duration);
  PBCListening.apply(video);video.play().catch(e=>{if(!disposed&&e.name!=='AbortError'){if(video.error)missing();else message('Press Play to start.','Nhấn Phát video để bắt đầu.');}});
 }
 q('.load52').onclick=()=>playFrom(clip,0);
 btn.onclick=()=>{if(!have){paint((index+1)%cues.length);return;}if(!video.paused){video.pause();return;}playFrom(requested||clip,have&&!video.ended?video.currentTime:0);};
 PBCListening.mount(q('.video52-pace'),{onChange:()=>PBCListening.apply(video),replay:()=>have?playFrom(requested||clip,0):paint(0)});
 seek.oninput=()=>{if(have){video.currentTime=Number(seek.value);sync();}};
 video.onloadedmetadata=()=>{if(disposed)return;have=true;seek.max=String(video.duration);seek.disabled=false;PBCListening.apply(video);if(pending)video.currentTime=Math.min(pending,video.duration);stage.dataset.mode='film';button();message('Video ready. Select a line to jump to it.','Video đã sẵn sàng. Chọn một lượt lời để chuyển đến đoạn đó.');sync();};
 video.ontimeupdate=video.onseeked=sync;video.onplay=video.onpause=()=>{if(!disposed)button();};
 video.onended=()=>{button();paint(-1);};video.onerror=()=>{if(!disposed)missing();};
 cc.onchange=()=>{buildTrack();paint(index);};
 const choose=file=>{if(!file)return;if(!/\.mp4$/i.test(file.name)&&file.type!=='video/mp4'){message('Choose an MP4 file.','Hãy chọn tệp MP4.');return;}
   video.pause();if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=URL.createObjectURL(file);playFrom(objectUrl,0);};
 q('input[type=file]').onchange=e=>choose(e.target.files[0]);
 stage.ondragover=e=>{e.preventDefault();};stage.ondrop=e=>{e.preventDefault();choose(e.dataTransfer?.files[0]);};
 for(const [i,c] of cues.entries()){const b=document.createElement('button');b.type='button';const s=document.createElement('strong');s.textContent=String(i+1).padStart(2,'0')+' · '+c.who;const line=document.createElement('span');pair(line,c.en,c.vi);b.append(s,line);
  b.onclick=()=>{if(have){video.currentTime=Math.min(c.start,video.duration);sync();}else paint(i);};rows.append(b);}
 buildTrack();missing();message('Take turns reading the six lines. Once the film is in the lesson folder, select Load lesson film.','Luyện sáu lượt lời theo cặp. Khi đã chép phim vào thư mục bài học, chọn Nạp phim bài học.');
 const pauseHidden=()=>{if(document.hidden)video.pause();};document.addEventListener('visibilitychange',pauseHidden);
 return ()=>{disposed=true;document.removeEventListener('visibilitychange',pauseHidden);video.pause();video.onerror=video.onloadedmetadata=null;video.removeAttribute('src');video.load();if(objectUrl)URL.revokeObjectURL(objectUrl);};
}
window.Roleplay52=Object.freeze({mount});
})();
/* Station 03 · local film edition. Keeping the previous implementation above permits an exact prefix check. */
;(() => {
  'use strict';
  const root = new URL('.', document.currentScript.src), pending = new Set();
  let ready = null, unavailable = false;
  const style = document.createElement('link');
  style.rel = 'stylesheet'; style.href = new URL('roleplay-film-20261206.css', root).href;
  document.head.append(style);
  function mount(host) {
    const msg = document.createElement('p'); msg.setAttribute('role','status');
    msg.textContent = 'Đang mở phim hội thoại…'; host.prepend(msg);
    let active = true, dispose = null;
    const launch = () => {
      if (!active) return;
      if (!ready) {msg.textContent = 'Chưa tải được trình phát của trạm 03.'; return;}
      msg.remove(); dispose = ready.mount(host);
    };
    if (ready || unavailable) launch(); else pending.add(launch);
    return () => {active = false; pending.delete(launch); msg.remove(); if (dispose) dispose();};
  }
  window.Roleplay52 = Object.freeze({mount});
  const script = document.createElement('script'); script.src = new URL('roleplay-film-20261206.js', root).href;
  const release = () => {ready = window.PBCRoleFilm52; unavailable = !ready; for (const launch of pending) launch(); pending.clear();};
  script.onload = script.onerror = release; document.head.append(script);
})();
