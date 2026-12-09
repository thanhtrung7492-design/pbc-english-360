/* One gesture-unlocked output for narration and film soundtracks. */
(() => {
  'use strict';
  const base = new URL('.', document.currentScript.src);
  const cast = window.PBCVoiceCast;
  const output = document.createElement('audio');
  output.id = 'lesson-voice';
  output.hidden = true;
  output.lang = 'en-GB';
  output.setAttribute('playsinline', '');
  document.addEventListener('DOMContentLoaded', () => document.body.append(output), {once:true});
  const silence = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQIAAAAAAA==';
  let active = null, primed = false, speed = .85;
  function rate(value) {
    if (![.75,.85,1].includes(value)) return;
    speed = value;
    output.preservesPitch = true;
    output.defaultPlaybackRate = output.playbackRate = value;
  }
  function prime(event) {
    if (!event.isTrusted || primed || active) return;
    output.src = silence; rate(speed);
    output.play().then(() => {primed = true;}, () => {});
  }
  for (const event of ['pointerup','touchend','click','keydown'])
    document.addEventListener(event, prime, {capture:true,passive:true});
  const url = key => cast[key] && new URL(cast[key].src, base).href;
  function mark(key, local=false) {
    const row = cast[key];
    output.dataset.cue = key || '';
    output.dataset.voiceId = local ? 'local' : row?.voice_id || '';
    output.dataset.speakerGender = local ? '' : row?.speaker_gender || '';
    output.dataset.character = local ? '' : row?.character || '';
  }
  function stop(owner, keepClock=false) {
    if (!active || (owner && active.owner !== owner)) return;
    const old = active;
    active = null;
    output.onplaying = output.onended = output.onerror = output.onloadedmetadata = null;
    output.pause(); mark('');
    old.stopped?.(keepClock);
  }
  function play(owner, key, source, options={}) {
    if (!source || document.hidden || window.__courtyardMuted) return false;
    stop(undefined,active?.owner===owner);
    const turn = active = {owner,stopped:options.stopped};
    const live = () => active === turn;
    const failed = () => {if (live()) {stop(owner); options.error?.();}};
    output.onplaying = () => {if(live()){primed=true;options.playing?.();}};
    output.onended = () => {if(live() && output.ended){stop(owner);options.ended?.();}};
    output.onerror = failed;
    output.onloadedmetadata = () => {
      if (!live()) return;
      if(options.clock) output.currentTime = options.clock.currentTime;
      rate(options.clock?.playbackRate || speed);
    };
    mark(key,source.startsWith('blob:'));
    output.src=source; output.volume=options.clock?.volume ?? 1;
    rate(options.clock?.playbackRate || speed);
    output.play().catch(e=>{if(e.name!=='AbortError')failed()});
    return true;
  }
  function controller(report, resolveKey) {
    const owner = {}; let kind='idle';
    const signal = state => {kind=state;report(state, state==='speech'?'en-GB':'');};
    return {
      play(words, sources=[], key) {
        key ||= resolveKey?.(words);
        const local = sources.find(s=>s?.startsWith('blob:'));
        const src = local || (key && url(key)) || sources.find(Boolean);
        if(!src){signal('error');return}
        signal('starting');
        play(owner,key,src,{playing:()=>signal('speech'),ended:()=>signal('ended'),stopped:()=>signal('idle'),error:()=>signal('error')});
      },
      stop(){stop(owner);signal('idle')},
      rateChanged(){rate(window.PBCListening?.rate || speed)},
      get kind(){return kind}
    };
  }
  // The native video owns captions, seeking and pictures. The same audio output
  // used by the guides follows its media clock, including native scrub and replay.
  function link(media, group) {
    media.defaultMuted = media.muted = true;
    const handles = new AbortController();
    const on=(name,fn)=>media.addEventListener(name,fn,{signal:handles.signal});
    const keyAt=()=>Object.keys(cast).find(key=>key.startsWith((typeof group==='function'?group():group)+'-') &&
      media.currentTime >= cast[key].start && media.currentTime < cast[key].end);
    const sync=()=>{
      if(active?.owner!==media)return;
      const key=keyAt();
      if(key!==output.dataset.cue)mark(key,media.currentSrc.startsWith('blob:'));
      if(!media.seeking && output.readyState>=2 && Math.abs(output.currentTime-media.currentTime)>.19)
        output.currentTime=media.currentTime;
      if(output.playbackRate!==media.playbackRate)rate(media.playbackRate);
      output.volume=media.volume;
    };
    const start=()=>{
      if(media.paused||window.__courtyardMuted||document.hidden)return;
      if(active?.owner===media && output.src===media.currentSrc){sync();return}
      play(media,keyAt(),media.currentSrc,{clock:media,stopped:keepClock=>{if(!keepClock&&!media.paused&&!media.ended)media.pause()}});
    };
    on('emptied',()=>{if(active?.owner===media && output.src!==media.currentSrc)stop(media,true)});
    on('playing',start);on('timeupdate',sync);on('seeked',sync);on('ratechange',sync);
    on('pause',()=>{if(media.paused)stop(media)});on('ended',()=>stop(media));
    on('waiting',()=>{if(active?.owner===media)output.pause()});
    on('playing',()=>{if(active?.owner===media && output.paused)output.play().catch(()=>{})});
    on('volumechange',()=>{if(!media.muted)media.muted=true;sync()});
    return ()=>{handles.abort();stop(media)};
  }
  function portrait(node,who) {
    const img=document.createElement('img');
    const pose=window.StudentGuide25D?.poses[who+'_wave'];
    if(!pose)return;
    img.alt=who==='boy'?'Nam sinh':'Nữ sinh';
    img.className='speaking-portrait';img.dataset.character=who;img.src=pose;
    node.prepend(img);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  window.addEventListener('pagehide',()=>stop());
  window.addEventListener('courtyard:mute',()=>{if(window.__courtyardMuted)stop()});
  window.LessonVoice=Object.freeze({output,play,stop,url,rate,controller,link,portrait,cast,
    isOwner:owner=>active?.owner===owner,busy:()=>!!active,get speed(){return speed}});
})();
