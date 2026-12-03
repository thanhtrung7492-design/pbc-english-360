(function(){
  'use strict';
  window.LessonVideo=function(host,data,showBranch){
    host.innerHTML='<div class="videoGrid"><div><div class="screen"></div><div class="caption" hidden></div><p class="status" role="status"></p></div><details open class="transcript"><summary>Transcript · Lời thoại</summary><div class="cueList"></div></details></div><button class="action continue"></button>';
    const screen=host.querySelector('.screen'),caption=host.querySelector('.caption'),status=host.querySelector('.status');
    const transcript=host.querySelector('details'),list=host.querySelector('.cueList'),next=host.querySelector('.continue');
    const alt=document.createElement('div');alt.className='posterSub';alt.hidden=true;alt.textContent=data.offlineText;
    const poster=new Image();poster.alt=data.posterAlt;
    poster.onerror=()=>{poster.hidden=true;alt.hidden=false};
    screen.append(poster,alt);poster.src=data.poster;
    const isAudio=/\.(wav|mp3|ogg|m4a)(\?|$)/i.test(data.src||'');
    const media=document.createElement(isAudio?'audio':'video');
    media.hidden=true;media.controls=true;media.muted=!!window.__courtyardMuted;
    if(!isAudio){media.playsInline=true;media.setAttribute('playsinline','');}
    if(isAudio){media.style.width='100%';media.style.display='block';media.style.marginTop='10px';}
    const onMute=()=>{media.muted=!!window.__courtyardMuted};window.addEventListener('courtyard:mute',onMute);
    media.preload=isAudio?'auto':'metadata';media.setAttribute('aria-label',data.label);
    screen.append(media);
    let active=-1,disposed=false;
    const rows=data.cues.map(cue=>{
      const row=document.createElement('div');row.className='cue';const who=document.createElement('b'),en=document.createElement('span'),vi=document.createElement('small');
      who.textContent=cue.who+' · ';en.lang='en';en.textContent=cue.en;vi.textContent=cue.vi;
      row.append(who,en,vi);list.append(row);return row;
    });
    function highlight(n){
      if(active===n)return;active=n;rows.forEach((row,i)=>row.classList.toggle('active',i===n));
      caption.hidden=n<0;caption.replaceChildren();
      if(n>=0){const en=document.createElement('b'),vi=document.createElement('span');en.lang='en';en.textContent=data.cues[n].en;vi.textContent=data.cues[n].vi;caption.append(en,vi)}
    }
    function sync(){if(!disposed&&!media.hidden)highlight(data.cues.findIndex(c=>c.start<=media.currentTime&&media.currentTime<c.end))}
    media.onloadedmetadata=()=>{if(disposed)return;if(!isAudio){media.poster=data.poster;poster.hidden=true;}alt.hidden=true;media.hidden=false;status.textContent='';sync()};
    media.onerror=()=>{
      if(disposed)return;media.pause();media.hidden=true;highlight(-1);
      poster.hidden=poster.complete&&!poster.naturalWidth;alt.hidden=!poster.hidden;
      transcript.open=true;status.textContent='Đọc lời thoại của hai vai, sau đó chọn cách đáp.';
    };
    ['timeupdate','seeked','loadeddata','play'].forEach(name=>media.addEventListener(name,sync));media.onended=()=>highlight(-1);
    next.textContent=data.continueLabel;next.onclick=()=>{media.pause();showBranch()};
    media.src=data.src;
    return ()=>{window.removeEventListener('courtyard:mute',onMute);disposed=true;media.onerror=media.onloadedmetadata=null;media.pause();media.removeAttribute('src');media.load()};
  };
})();
