/* One audible owner: shared narration or the visible player’s own soundtrack. */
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
  let active = null, primed = false, speed = /^(g7|g9)$/.test(document.documentElement.dataset.craft) ? 1 : .85;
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
  function mark(key, local=false, target=output) {
    const row = cast[key];
    target.dataset.cue = key || '';
    target.dataset.voiceId = local ? 'local' : row?.voice_id || '';
    target.dataset.speakerGender = local ? '' : row?.speaker_gender || '';
    target.dataset.character = local ? '' : row?.character || '';
  }
  function stop(owner, keepClock=false) {
    if (!active || (owner && active.owner !== owner)) return;
    const old = active;
    active = null;
    if (old.native) {
      old.native.pause();
      mark('', false, old.native);
      return;
    }
    output.onplaying = output.onended = output.onerror = output.onloadedmetadata = null;
    output.pause(); mark('');
    old.stopped?.(keepClock);
  }
  function play(owner, key, source, options={}) {
    if (!source || document.hidden || window.__courtyardMuted) return false;
    stop(undefined,active?.owner===owner);
    window.SchoolRoom?.stopTones?.();
    const turn = active = {owner,stopped:options.stopped};
    const live = () => active === turn;
    const failed = () => {if (live()) {stop(owner); options.error?.();}};
    output.onplaying = () => {if(live()){primed=true;options.playing?.();}};
    output.onended = () => {if(live() && output.ended){stop(owner);options.ended?.();}};
    output.onerror = failed;
    output.onloadedmetadata = () => {
      if (!live()) return;
      rate(speed);
    };
    mark(key,source.startsWith('blob:'));
    output.src=source; output.volume=1;
    rate(speed);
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
  function claimMedia(media) {
    if (active?.native === media) return;
    stop();
    window.SchoolRoom?.stopTones?.();
    output.pause();
    active = {owner: media, native: media};
  }
  function playMedia(media) {
    claimMedia(media);
    return media.play().catch(error => {
      if (media.paused) stop(media);
      throw error;
    });
  }
  // Android keeps video, sound and subtitles on one native clock, even after a seek.
  function link(media, group) {
    const handles = new AbortController();
    const listen = (target, name, handler) =>
      target.addEventListener(name, handler, {signal: handles.signal});
    const prefix = () => (typeof group === 'function' ? group() : group) + '-';
    const syncMute = () => { media.muted = Boolean(window.__courtyardMuted); };
    function updateCue() {
      if (active?.owner !== media) return;
      const groupKey = prefix();
      const key = Object.keys(cast).find(k => k.startsWith(groupKey) &&
        media.currentTime >= cast[k].start && media.currentTime < cast[k].end);
      mark(key, media.currentSrc.startsWith('blob:'), media);
    }
    function claim() {
      if (media.paused) return;
      if (document.hidden) { media.pause(); return; }
      claimMedia(media);
      updateCue();
    }
    function release() {
      if (media.paused && active?.owner === media) stop(media);
    }
    syncMute();
    listen(media, 'pointerdown', () => { if (active && active.owner !== media) stop(); });
    listen(media, 'play', claim);
    listen(media, 'playing', claim);
    for (const name of ['timeupdate', 'seeked']) listen(media, name, updateCue);
    for (const name of ['pause', 'ended', 'emptied', 'error']) listen(media, name, release);
    listen(window, 'courtyard:mute', syncMute);
    return () => { handles.abort(); stop(media); };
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
  window.addEventListener('courtyard:mute',()=>{if(window.__courtyardMuted && !active?.native)stop()});
  window.LessonVoice=Object.freeze({output,play,playMedia,stop,url,rate,controller,link,portrait,cast,
    isOwner:owner=>active?.owner===owner,busy:()=>!!active,get speed(){return speed}});
})();
