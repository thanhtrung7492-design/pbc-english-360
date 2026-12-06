/* V5.2 · Offline listening and answer feedback. No external voice service. */
(() => {
  'use strict';
  const DEFAULT_RATE = 0.85;
  const rates = [0.75, DEFAULT_RATE, 1];
  const voiceRoot = new URL((document.getElementById('viewer')?'../../':'')+'assets/audio/unit5-en-GB-20261206/',document.baseURI);
  const clip = name => new URL(name + '.mp3',voiceRoot).href;
  let pace = DEFAULT_RATE;
  const label = (el,en,vi) => window.EnglishUI ? EnglishUI.text(el,en,vi) : (el.textContent=en);
  function apply(media) {
    media.preservesPitch = true;
    if ('webkitPreservesPitch' in media) media.webkitPreservesPitch = true;
    media.defaultPlaybackRate = pace;
    media.playbackRate = pace;
  }
  function setRate(rate) {
    if (!rates.includes(rate)) return;
    pace = rate;
    for (const group of document.querySelectorAll('.rate52')) {
      for (const b of group.children) b.setAttribute('aria-pressed',String(Number(b.dataset.rate) === pace));
      group.dispatchEvent(new Event('pace52'));
    }
  }
  function mount(host,{onChange,replay}={}) {
    host.classList.add('pace52');
    const group=document.createElement('div');
    group.className='rate52';group.setAttribute('role','group');
    group.setAttribute('aria-label','Playback speed / Tốc độ phát');
    for (const rate of rates) {
      const b=document.createElement('button');
      b.type='button';b.dataset.rate=String(rate);
      b.textContent=(rate===1?'1.0':String(rate))+'×';
      b.title=rate===DEFAULT_RATE?'Default / Mặc định':b.textContent;
      b.setAttribute('aria-pressed',String(rate===pace));group.append(b);
    }
    group.onclick=e=>{const b=e.target.closest('button[data-rate]');if(b)setRate(Number(b.dataset.rate));};
    group.addEventListener('pace52',()=>onChange?.());host.append(group);
    let again=null;
    if(replay){
      again=document.createElement('button');again.className='replay52';again.type='button';
      label(again,'Replay','Nghe lại');again.onclick=replay;host.append(again);
    }
    return {replay:again,group};
  }
  // Back/forward restoration can retain both button state and a previously changed audio rate.
  window.addEventListener('pageshow',e=>{
    if(!e.persisted)return;
    setRate(DEFAULT_RATE);
    document.querySelector('#film52-player [data-rate="0.85"]')?.click();
  });

  function preferred() {
    try {
      const voices=window.speechSynthesis.getVoices().filter(v=>v.localService===true);
      return voices.find(v=>/^en[-_]GB\b/i.test(v.lang)) || voices.find(v=>/^en[-_]US\b/i.test(v.lang)) || voices.find(v=>/^en\b/i.test(v.lang));
    } catch {return undefined;}
  }
  try { window.speechSynthesis?.getVoices(); } catch {}
  const clean = text => String(text).normalize('NFC').replace(/[‘’ʼ]/g,"'").replace(/\s+/g,' ').trim();
  function localSpeech(text,rate) {
    const voice=preferred();
    if (!voice || !window.SpeechSynthesisUtterance) return null;
    const u=new SpeechSynthesisUtterance(clean(text));
    u.voice=voice;u.lang=voice.lang;u.rate=rate;u.pitch=1;
    return u;
  }

  const praise=['Good job!','Great!','Well done!','Excellent!'];
  let context=null, applause=null, praiseAudio=null, spoken=null, last=-1;
  function stopPraise() {
    if (applause) {try{applause.stop();}catch{} applause=null;}
    if (praiseAudio) {praiseAudio.onerror=null;praiseAudio.pause();}
    if (spoken) {spoken=null;try{window.speechSynthesis.cancel();}catch{}}
  }
  // A soft burst of handclaps. The filtered noise has no pitched melody.
  function clap() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if(!AudioCtx)return;
    try {
      if(!context || context.state==='closed')context = new AudioCtx();
      if(context.state==='suspended')context.resume().catch(()=>{});
      const hz=context.sampleRate;
      const buf=context.createBuffer(1,Math.round(hz*.47),hz);
      const samples=buf.getChannelData(0);
      for(let k=0;k<13;k++){
        const start=Math.floor(hz*(k*.025+Math.random()*.027));
        const level=(.072+.045*Math.random())*(1-.042*k);
        for(let j=0;j<.09*hz && j+start<samples.length;j++){
          const t=j/hz, env=Math.min(1,t/.0016)*Math.exp(-t*65);
          samples[start+j]+=(2*Math.random()-1)*env*level;
        }
      }
      const src=context.createBufferSource(),band=context.createBiquadFilter();
      src.buffer=buf;band.type='bandpass';band.frequency.value=1500;band.Q.value=.63;
      src.connect(band);band.connect(context.destination);
      src.onended=()=>{src.disconnect();band.disconnect();if(applause===src)applause=null;};
      applause=src;src.start();
    } catch { /* Spoken praise still works on devices without Web Audio. */ }
  }
  function reward(enabled=true) {
    if(!enabled || document.hidden || window.__courtyardMuted===true)return;
    stopPraise();clap();
    // Avoid repeating the same response on consecutive correct choices.
    const pick=last<0?Math.floor(Math.random()*praise.length):(last+1+Math.floor(Math.random()*(praise.length-1)))%praise.length;
    last=pick;
    if(!praiseAudio){
      praiseAudio=document.createElement('audio');praiseAudio.id='pbc-praise';
      praiseAudio.hidden=true;praiseAudio.preload='none';document.body.append(praiseAudio);
    }
    const audio=praiseAudio;
    audio.src=clip('praise-'+pick);audio.setAttribute('aria-label',praise[pick]);
    audio.volume=.82;apply(audio);
    const fallback=()=>{
      if(audio.onerror!==fallback || document.hidden)return;
      audio.onerror=null;spoken=localSpeech(praise[pick],pace);
      if(!spoken)return;
      const u=spoken;
      u.onend=u.onerror=()=>{if(spoken===u)spoken=null;};
      try{window.speechSynthesis.speak(u);}catch{spoken=null;}
    };
    audio.onerror=fallback;
    audio.play().catch(e=>{if(e.name!=='AbortError')fallback();});
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPraise();});
  window.addEventListener('pagehide',stopPraise);
  window.addEventListener('courtyard:mute',()=>{if(window.__courtyardMuted)stopPraise();});

  function controller(media,state) {
    let generation=0,utterance=null,kind='idle',gap=0;
    apply(media);
    media.addEventListener('loadedmetadata',()=>apply(media));
    function signal(name,detail=''){kind=name;state(name,detail);}
    function stop(){
      generation++;clearTimeout(gap);
      media.onplaying=media.onended=media.onerror=null;media.pause();
      if(utterance){utterance=null;try{window.speechSynthesis?.cancel();}catch{}}
      signal('idle');
    }
    function play(words,urls=[]) {
      stopPraise();stop();
      const ticket=generation,parts=(Array.isArray(words)?words:[words]).map(clean).filter(Boolean);
      const choices=urls.filter(Boolean),live=()=>ticket===generation;
      // One utterance per turn. Start the next only after the local voice finishes the previous turn.
      function say(i) {
        if(!live())return;
        if(i===parts.length){signal('ended');return;}
        const u=localSpeech(parts[i],pace);
        if(!u){signal('error','No local English voice.');return;}
        utterance=u;
        u.onstart=()=>{if(live() && utterance===u)signal('speech',u.lang);};
        u.onend=()=>{
          if(!live() || utterance!==u)return;
          utterance=null;
          if(i+1<parts.length)gap=setTimeout(()=>say(i+1),i===1?570:350);
          else signal('ended');
        };
        u.onerror=e=>{if(live() && utterance===u){utterance=null;signal('error',e.error);}};
        signal('starting');
        try{window.speechSynthesis.speak(u);}catch(e){if(live())signal('error',e.message);}
      }
      function attempt(i){
        if(!live())return;
        if(i===choices.length){say(0);return;}
        let tried=false;
        const retry=()=>{if(tried||!live())return;tried=true;attempt(i+1);};
        signal('starting');media.muted=false;
        media.onplaying=()=>{if(live()&&!tried)signal('media');};
        media.onended=()=>{if(live()&&!tried)signal('ended');};
        media.onerror=retry;
        try{media.src=choices[i];apply(media);media.play().catch(retry);}catch{retry();}
      }
      attempt(0);
    }
    return {play,stop,rateChanged(){apply(media);},get kind(){return kind;}};
  }
  window.PBCListening=Object.freeze({mount,apply,controller,clip,reward,stopPraise,get rate(){return pace;}});
})();
