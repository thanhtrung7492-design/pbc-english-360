/* V5.2 · Offline listening and answer feedback. No external voice service. */
(() => {
  'use strict';
  const DEFAULT_RATE = 0.85;
  const rates = [0.75, DEFAULT_RATE, 1];
  const audioRoot = new URL('../audio/', document.currentScript.src);
  const clip = name => new URL('unit5-en-GB-20261206/' + name + '.mp3', audioRoot).href;
  const speakerIcon = '<svg class="dialogue-sound" aria-hidden="true" focusable="false"><use href="#craft-sound"/></svg>';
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
  // A single deadline follows the media clock through seeks, buffering and speed changes.
  function segmentEnd(media) {
    const listeners = new AbortController();
    let end = null;
    let timer = 0;
    function clear() {
      end = null;
      clearTimeout(timer);
    }
    function check() {
      clearTimeout(timer);
      if (end === null || media.paused || media.seeking) return;
      const remaining = end - media.currentTime;
      if (remaining <= 0) {
        const position = end;
        clear();
        media.pause();
        if (!media.ended && media.currentTime !== position) media.currentTime = position;
      } else if (media.readyState >= media.HAVE_FUTURE_DATA) {
        timer = setTimeout(check, Math.max(6, 1000 * remaining / media.playbackRate));
      }
    }
    for (const event of ['playing', 'seeking', 'seeked', 'ratechange', 'timeupdate', 'pause']) {
      media.addEventListener(event, check, {signal: listeners.signal});
    }
    media.addEventListener('ended', clear, {signal: listeners.signal});
    return {
      at(seconds) { end = seconds; check(); },
      clear,
      dispose() { clear(); listeners.abort(); }
    };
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
  function localSpeech(text, rate, pitch) {
    const voice = preferred();
    if (!voice || !window.SpeechSynthesisUtterance) return null;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = rate;
    utterance.pitch = pitch;
    return utterance;
  }

  const praise = [
    {text: 'Good job!', pitch: 1.22},
    {text: 'Great!', pitch: 1.29},
    {text: 'Well done!', pitch: 1.19},
    {text: 'Excellent!', pitch: 1.26}
  ];
  let celebration = null, fanfare = null, praiseAudio = null, spoken = null, last = -1;

  function stopPraise() {
    if (celebration) {
      celebration.stop();
      celebration = null;
    }
    if (praiseAudio) {
      praiseAudio.onerror = null;
      praiseAudio.pause();
    }
    if (spoken) {
      spoken = null;
      window.speechSynthesis.cancel();
    }
  }

  function renderFanfare(context) {
    const hz = context.sampleRate;
    const buffer = context.createBuffer(1, Math.ceil(hz * .79), hz);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < 12; i++) {
      const offset = Math.round(hz * (i * .023 + Math.random() * .025));
      const volume = (.09 + Math.random() * .04) * (1 - i * .053);
      let previous = 0;
      for (let j = 0; j < hz * .085; j++) {
        const time = j / hz;
        const noise = 2 * Math.random() - 1;
        const envelope = Math.min(1, time / .0015) * Math.exp(-time * 56);
        samples[offset + j] += (noise - .65 * previous) * envelope * volume;
        previous = noise;
      }
    }

    // C major, with a gentle upper partial and a short, bell-like decay.
    for (const [index, frequency] of [523.25, 659.25, 783.99, 1046.50].entries()) {
      const offset = Math.round(hz * (.055 + index * .098));
      for (let j = 0; j < hz * .42; j++) {
        const time = j / hz;
        const phase = 2 * Math.PI * frequency * time;
        const envelope = Math.min(1, time / .007) * Math.exp(-time * 12) * (1 - time / .42);
        samples[offset + j] += .085 * envelope * (Math.sin(phase) + .22 * Math.sin(phase * 2) + .08 * Math.sin(phase * 3));
      }
    }
    return buffer;
  }

  function celebrate() {
    const context = SchoolRoom.audioContext();
    if (!context) return;
    try {
      if (!fanfare || fanfare.sampleRate !== context.sampleRate) fanfare = renderFanfare(context);
      const source = context.createBufferSource();
      source.buffer = fanfare;
      source.connect(context.destination);
      source.onended = () => {
        source.disconnect();
        if (celebration === source) celebration = null;
      };
      source.start();
      celebration = source;
    } catch { /* Spoken praise can still play without Web Audio. */ }
  }

  function reward(enabled = true) {
    if (!enabled || document.hidden || window.__courtyardMuted === true) return;
    stopPraise();
    celebrate();
    const pick = last < 0
      ? Math.floor(Math.random() * praise.length)
      : (last + 1 + Math.floor(Math.random() * (praise.length - 1))) % praise.length;
    last = pick;
    const phrase = praise[pick];
    if (!praiseAudio) {
      praiseAudio = document.createElement('audio');
      praiseAudio.id = 'pbc-praise';
      praiseAudio.hidden = true;
      praiseAudio.preload = 'none';
      document.body.append(praiseAudio);
    }
    const media = praiseAudio;
    const name = 'praise-' + pick;
    media.setAttribute('aria-label', phrase.text);
    media.volume = .82;

    function useSource(url, next) {
      const fallback = () => {
        if (media.onerror !== fallback || document.hidden) return;
        media.onerror = null;
        next();
      };
      media.onerror = fallback;
      media.src = url;
      apply(media);
      media.play().catch(error => { if (error.name !== 'AbortError') fallback(); });
    }
    function speakPraise() {
      const utterance = localSpeech(phrase.text, pace, phrase.pitch);
      if (!utterance) return;
      spoken = utterance;
      utterance.onend = utterance.onerror = () => {
        if (spoken === utterance) spoken = null;
      };
      try { window.speechSynthesis.speak(utterance); }
      catch { spoken = null; }
    }
    useSource(new URL('praise/' + name + '.mp3', audioRoot).href, () => useSource(clip(name), speakPraise));
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden) stopPraise(); });
  window.addEventListener('pagehide', stopPraise);
  window.addEventListener('courtyard:mute', () => { if (window.__courtyardMuted) stopPraise(); });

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
      const ticket=generation;
      const turns=(Array.isArray(words)?words:[words]).map(clean).filter(Boolean);
      const parts=turns.flatMap(turn=>turn.split(/(?<=[.!?])\s+(?=[A-Z])/u));
      const choices=urls.filter(Boolean),live=()=>ticket===generation;
      // One utterance per turn. Start the next only after the local voice finishes the previous turn.
      function say(i) {
        if(!live())return;
        if(i===parts.length){signal('ended');return;}
        const sentence=parts[i];
        const pitch=/\?$/.test(sentence)?1.12:/!$/.test(sentence)?1.18:1.02;
        const u=localSpeech(sentence,pace,pitch);
        if(!u){signal('error','No local English voice.');return;}
        utterance=u;
        u.onstart=()=>{if(live() && utterance===u)signal('speech',u.lang);};
        u.onend=()=>{
          if(!live() || utterance!==u)return;
          utterance=null;
          if(i+1<parts.length)gap=setTimeout(()=>say(i+1),/[?!]$/.test(sentence)?355:245);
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
  window.PBCListening=Object.freeze({mount,apply,controller,segmentEnd,clip,speakerIcon,reward,stopPraise,get rate(){return pace;}});
})();
