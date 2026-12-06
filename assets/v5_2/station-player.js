(() => {
  'use strict';
  const {html,text} = EnglishUI;
  window.LessonVideo = function(host,data,showBranch) {
    const audio = /\.(wav|mp3)$/i.test(data.src);
    host.innerHTML='<div class="videoGrid"><div><div class="screen"></div><p class="caption model-line" hidden></p><p class="status" role="status"></p></div><details open class="transcript"><summary>'+html('Transcript','Lời thoại')+'</summary><div class="cueList"></div></details></div><button type="button" class="action continue"></button>';
    const screen=host.querySelector('.screen'),caption=host.querySelector('.caption'),notice=host.querySelector('.status');
    const media=document.createElement(audio?'audio':'video');media.controls=false;media.hidden=audio;media.tabIndex=-1;media.preload='auto';media.muted=!!window.__courtyardMuted;
    media.setAttribute('aria-label',audio?'Restaurant dialogue in British English':'Presentation dialogue');
    const people=[];
    let bars=[];
    if(audio){
      const meter=document.createElement('div');meter.className='listening-desk';
      const slot=document.createElement('div');slot.className='station-media-slot is-compact';
      const slotImg=document.createElement('img');slotImg.className='station-media-img';slotImg.alt='';slotImg.decoding='async';
      const inlineMap=window.__INLINE_TEXTURES__;
      const fallbackSrc=(inlineMap&&inlineMap['assets/images/San_truong_1_v2.webp'])||'assets/images/San_truong_1_v2.webp';
      const candidates=['webp','gif','png','jpg'].map(ext=>'../../assets/stations/g7_food_stall.'+ext);
      let idx=0;
      const tryNext=()=>{if(idx<candidates.length){slotImg.src=candidates[idx++];}else{slotImg.onerror=null;slotImg.src=fallbackSrc;}};
      if(window.PBC_FOOD_PHOTOS){slotImg.src=window.PBC_FOOD_PHOTOS[1];slotImg.alt="Beef noodle soup";}else{slotImg.onerror=tryNext;tryNext();}
      const hud=document.createElement('div');hud.className='station-media-hud';
      const badges=document.createElement('div');badges.className='speaker-pair';
      for(const name of ['Waiter','Customer']){
        const b=document.createElement('span');b.className='speaker-face';b.dataset.who=name;
        b.innerHTML='<b>'+name+'</b>';badges.append(b);people.push(b);
      }
      const cap=document.createElement('div');cap.className='station-media-caption';cap.innerHTML=html('At the restaurant','Hội thoại tại nhà hàng');
      hud.append(badges,cap);slot.append(slotImg,hud);
      const wave=document.createElement('div');wave.className='waveform';wave.setAttribute('aria-hidden','true');
      for(let i=0;i<35;i++){const bar=document.createElement('i');wave.append(bar);bars.push(bar);}
      meter.append(slot,wave);screen.append(meter);
    }else{media.playsInline=true;media.poster=data.poster;}
    screen.append(media);
    // Native media shadow controls consume page shortcuts in desktop Chromium.
    // Standard buttons and range inputs keep the lesson shortcuts and keyboard seeking available.
    const transport=document.createElement('div');transport.className='media-transport';
    const play=document.createElement('button');play.type='button';play.className='action play-media';
    const seek=document.createElement('input');seek.type='range';seek.min='0';seek.max='0';seek.step='.05';seek.value='0';seek.setAttribute('aria-label','Dialogue playback position');
    const clock=document.createElement('span');clock.className='media-time';
    const volume=document.createElement('input');volume.type='range';volume.min='0';volume.max='1';volume.step='.05';volume.value='1';volume.setAttribute('aria-label','Playback volume');
    const volumeLabel=document.createElement('label');volumeLabel.className='media-volume';volumeLabel.innerHTML=html('Volume','Âm lượng');volumeLabel.append(volume);
    transport.append(play,seek,clock,volumeLabel);screen.after(transport);
    const format=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
    async function playOrPause(){
      if(!media.paused){media.pause();return;}
      try{await media.play();}catch(error){if(!disposed&&error.name!=='AbortError')onError();}
    }
    const pace = document.createElement('div');
    transport.after(pace);
    PBCListening.mount(pace, {
      onChange: () => PBCListening.apply(media),
      replay: async () => {
        if (disposed || !Number.isFinite(media.duration)) return;
        media.currentTime = 0;
        PBCListening.apply(media);
        try { await media.play(); }
        catch (error) { if (!disposed && error.name !== 'AbortError') onError(); }
      }
    });
    play.onclick=playOrPause;
    seek.oninput=()=>{if(Number.isFinite(media.duration))media.currentTime=Number(seek.value);};
    volume.oninput=()=>{media.volume=Number(volume.value);};
    if(!audio){
      media.onclick=playOrPause;
      if(document.fullscreenEnabled){
        const expand=document.createElement('button');expand.type='button';expand.className='secondary';text(expand,'Full screen','Toàn màn hình');
        expand.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await screen.parentElement.requestFullscreen();}catch{}};
        transport.append(expand);
      }
    }
    const rows=data.cues.map(c=>{
      const row=document.createElement('div');row.className='cue';
      const who=document.createElement('b');who.className='cue-who';who.textContent=c.who;
      row.append(who);row.insertAdjacentHTML('beforeend',html(c.en,c.vi));host.querySelector('.cueList').append(row);return row;
    });
    let active=-1,raf=0,disposed=false;

    function sync() {
      if(disposed)return;
      const t=media.currentTime;
      const length=Number.isFinite(media.duration)?media.duration:0;
      seek.disabled=!length;seek.max=String(length);seek.value=String(t);
      const timeLabel=format(t)+' / '+format(length);
      if(clock.textContent!==timeLabel){clock.textContent=timeLabel;seek.setAttribute('aria-valuetext',timeLabel);}
      const playing=!media.paused&&!media.ended;
      if(play.getAttribute('aria-pressed')!==String(playing)){play.setAttribute('aria-pressed',String(playing));text(play,playing?'Pause':'Play dialogue',playing?'Tạm dừng':'Phát hội thoại');}

      const index=media.ended?-1:data.cues.findIndex(c=>t>=c.start&&t<c.end);
      if(index!==active){
        active=index;rows.forEach((el,i)=>el.classList.toggle('active',i===index));
        const cue=data.cues[index];caption.hidden=!cue;
        if(cue)text(caption,cue.en,cue.vi);else caption.replaceChildren();
        for(const b of people){const lit=b.dataset.who===cue?.who;b.classList.toggle('speaking',lit);b.setAttribute('aria-current',String(lit));}
      }
      if(audio){
        const sample=Math.floor(t/.05),levels=window.RestaurantWaveform;
        bars.forEach((b,i)=>{
          const value=SchoolRoom.reduced ? (i%4===0?.52:.3) : .10+.9*(levels[sample+i-17]||0)/100;
          b.style.transform='scaleY('+value.toFixed(3)+')';
        });
      }
    }
    function frame(){raf=0;if(disposed || document.hidden)return;sync();if(audio && !media.paused && !media.ended && SchoolRoom.moving)raf=requestAnimationFrame(frame);}
    function restart(){if(raf)cancelAnimationFrame(raf);frame();}
    function onMute(){media.muted=!!window.__courtyardMuted;}
    function onError(){if(disposed)return;host.querySelector('.transcript').open=true;text(notice,'Read the transcript, then choose a response.','Đọc lời thoại rồi chọn cách đáp.');}
    for(const event of ['loadedmetadata','loadeddata','play','playing','pause','seeked','timeupdate','ended'])media.addEventListener(event,restart);
    media.addEventListener('error',onError);window.addEventListener('school:motion',restart);window.addEventListener('courtyard:mute',onMute);
    const next=host.querySelector('.continue');text(next,audio?'Choose your order →':'Choose a reply →',data.continueLabel);next.onclick=()=>{media.pause();showBranch();};
    media.src=data.src;PBCListening.apply(media);sync();
    return ()=>{disposed=true;cancelAnimationFrame(raf);window.removeEventListener('school:motion',restart);window.removeEventListener('courtyard:mute',onMute);
      media.removeEventListener('error',onError);for(const event of ['loadedmetadata','loadeddata','play','playing','pause','seeked','timeupdate','ended'])media.removeEventListener(event,restart);
      media.pause();media.removeAttribute('src');media.load();};
  };
})();
