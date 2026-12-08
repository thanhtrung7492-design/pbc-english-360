(() => {
  'use strict';
  const asset = new URL('.', document.currentScript.src);
  const film = new URL('../videos/unit5_roleplay_live_v6_clean_v61a.mp4', asset).href;
  const poster = new URL('../videos/unit5_roleplay_3d.poster.webp', asset).href;
  const filmDigest = '1a8fc38ff69f5ca4bd9e4f1c7cb0485b08e4e2f9b88656a74c3592d7893a5f77';
  // Offline mirror of the UTF-8 JSON sidecar. file:// does not need fetch or a local server.
  const json = document.createElement('script');
  json.type = 'application/json';
  const old = document.getElementById('role52-cues');
  if (old) old.id = 'role52-rehearsal-template';
  json.id = 'role52-cues';
  json.textContent = "{\n  \"version\": 1,\n  \"media\": \"unit5_roleplay_live_v6_clean_v61a.mp4\",\n  \"timebase\": \"media-seconds\",\n  \"languages\": [\n    \"en\",\n    \"vi\"\n  ],\n  \"cues\": [\n    {\n      \"id\": \"order\",\n      \"start\": 0.08,\n      \"end\": 2.24,\n      \"en\": \"How much is a bowl of beef noodle soup?\",\n      \"vi\": \"Một bát phở bò giá bao nhiêu?\",\n      \"focus\": {\n        \"en\": [\n          \"How much\",\n          \"a bowl of beef noodle soup\"\n        ],\n        \"vi\": [\n          \"Một bát phở bò\",\n          \"giá bao nhiêu\"\n        ]\n      }\n    },\n    {\n      \"id\": \"price\",\n      \"start\": 2.46,\n      \"end\": 4.23,\n      \"en\": \"It's 35,000 dong.\",\n      \"vi\": \"Giá là 35.000 đồng.\",\n      \"focus\": {\n        \"en\": [\n          \"35,000 dong\"\n        ],\n        \"vi\": [\n          \"35.000 đồng\"\n        ]\n      }\n    },\n    {\n      \"id\": \"offer\",\n      \"start\": 5.46,\n      \"end\": 7.22,\n      \"en\": \"Would you like some orange juice too?\",\n      \"vi\": \"Bạn có muốn uống thêm chút nước cam không?\",\n      \"focus\": {\n        \"en\": [\n          \"some orange juice\"\n        ],\n        \"vi\": [\n          \"chút nước cam\"\n        ]\n      }\n    }\n  ]\n}\n";
  document.head.append(json);
  const {cues} = JSON.parse(json.textContent);
  function el(tag, cls, value) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (value != null) n.textContent = value;
    return n;
  }
  function line(c, lang) {
    const n = el('span', 'film52-line'); n.lang = lang; let from = 0;
    for (const term of c.focus[lang]) {
      const at = c[lang].indexOf(term, from);
      if (at < 0) continue;
      n.append(document.createTextNode(c[lang].slice(from, at)));
      const m = el('mark', 'film52-focus'); m.append(el('strong', '', term)); n.append(m);
      from = at + term.length;
    }
    n.append(document.createTextNode(c[lang].slice(from)));
    return n;
  }
  const stamp = n => '0:' + String(Math.floor(Math.max(0, n) + 0.000001)).padStart(2, '0');
  function mount(host) {
    const panel = el('section', 'role52 film52-edition'); panel.id = 'film52-player';
    panel.dataset.mode = 'film'; panel.setAttribute('aria-label', 'At the school food fair · Phim hội thoại mẫu');
    panel.innerHTML = '<div class="film52-mast"><div><span class="film52-kicker"><i></i> LISTEN &amp; SPEAK</span><h3>At the school food fair</h3></div><span class="film52-reel">3D <i></i> <span>SHORT FILM</span></span></div>'
      + '<figure class="film52-figure"><div class="film52-picture"><video playsinline preload="auto" aria-label="At the school food fair · Phim hội thoại tại hội chợ ẩm thực"></video></div>'
      + '<figcaption class="film52-caption" aria-label="Phụ đề" aria-live="off"><span class="film52-gap"></span><div class="film52-lines"></div></figcaption></figure>'
      + '<div class="film52-console"><div class="film52-progress"><span class="film52-clock">0:00</span><input type="range" min="0" max="7.85" step="0.01" value="0" class="seek52 film52-seek" aria-label="Vị trí phát" disabled><span class="film52-total">0:08</span></div>'
      + '<div class="film52-controls"><button type="button" class="film52-play video52-play">▶ Phát</button><button type="button" class="film52-again replay52"><span aria-hidden="true">↺</span> Xem lại</button>'
      + '<div class="film52-rates" role="group" aria-label="Tốc độ phát"><span>Tốc độ</span></div><label class="film52-cc"><span>CC</span><select aria-label="Ngôn ngữ phụ đề"><option value="both">EN + VI</option><option value="en">English</option><option value="vi">Tiếng Việt</option><option value="off">Tắt</option></select></label></div>'
      + '<p role="status" class="film52-notice" hidden></p></div><details class="film52-transcript"><summary>Ba lượt lời <span>Dialogue transcript</span></summary><div class="film52-cuelist" role="group" aria-label="Chuyển tới một lượt lời"></div></details>'
      + '<details class="film52-local"><summary>Chọn video trên máy</summary><div><label>Tệp MP4 <input type="file" accept="video/mp4,.mp4" aria-label="Chọn video MP4"></label><button type="button" class="film52-restore">Mở lại phim bài học</button></div></details>';
    host.prepend(panel);
    const q = s => panel.querySelector(s);
    const v = q('video'), play = q('.film52-play'), seek = q('.film52-seek'), cc = q('select');
    const lines = q('.film52-lines'), gap = q('.film52-gap'), notice = q('.film52-notice');
    const rateGroup = q('.film52-rates'), cueList = q('.film52-cuelist');
    const controller = new AbortController();
    const on = (target, event, f) => target.addEventListener(event, f, {signal:controller.signal});
    let rate = 0.85, current = -2, mode = '', disposed = false, matched = true, generation = 0;
    let temp = null, frame = null, wantTime = null, fault = false, speaking = null;
    const limit = PBCListening.segmentEnd(v);
    v.muted = !!window.__courtyardMuted;
    on(window,'courtyard:mute',()=>{v.muted=!!window.__courtyardMuted;});
    v.poster = poster;
    function applyRate() {
      v.defaultPlaybackRate = rate; v.playbackRate = rate; v.preservesPitch = true;
      if ('webkitPreservesPitch' in v) v.webkitPreservesPitch = true;
      for (const b of rateGroup.querySelectorAll('button')) b.setAttribute('aria-pressed', String(Number(b.dataset.rate) === rate));
    }
    for (const value of ['0.75','0.85','1.0']) {
      const b = el('button', '', value+'x'); b.type = 'button'; b.dataset.rate = value;
      b.setAttribute('aria-label', 'Tốc độ '+value+' lần'); rateGroup.append(b);
      on(b, 'click', () => {rate = Number(value); applyRate();});
    }
    function tell(message) {notice.textContent = message; notice.hidden = !message;}
    function display(t = v.currentTime, force = false) {
      if (disposed) return;
      const i = matched && !fault && !v.ended ? cues.findIndex(c=>t>=c.start && t<c.end) : -1;
      const visual = cc.value + (fault ? '-error' : !matched ? '-other' : v.ended ? '-end' : v.paused && t < cues[0].start ? '-start' : '');
      if (current !== i || mode !== visual || force) {
        current = i; mode = visual; panel.dataset.cue = i >= 0 ? cues[i].id : ''; lines.replaceChildren(); gap.textContent = '';
        if (cc.value === 'off') gap.textContent = 'Phụ đề đã tắt';
        else if (!matched) gap.textContent = 'Video tự chọn chưa có phụ đề khớp lời.';
        else if (fault) gap.textContent = 'Chưa mở được phim. Bạn có thể đọc ba lượt lời bên dưới.';
        else if (i >= 0) {
          for (const lang of cc.value === 'both' ? ['en','vi'] : [cc.value]) {
            const row = el('div','film52-captionrow'), badge = el('span','film52-lang',lang.toUpperCase());
            badge.setAttribute('aria-hidden','true'); row.append(badge,line(cues[i],lang)); lines.append(row);
          }
        } else if (v.ended) gap.textContent = 'Hết phim · Chọn Xem lại để luyện nói.';
        else if (v.paused && t < cues[0].start) gap.textContent = 'Nhấn Phát để nghe hội thoại.';
        for (const [j, b] of [...cueList.children].entries()) b.setAttribute('aria-current', i === j ? 'true' : 'false');
      }
      const activeTurn = !v.paused && !v.ended ? cueList.children[i] || null : null;
      if (activeTurn !== speaking) {
        speaking?.classList.remove('is-speaking');
        activeTurn?.classList.add('is-speaking');
        speaking = activeTurn;
      }
      seek.value = String(t); q('.film52-clock').textContent = stamp(t);
      seek.setAttribute('aria-valuetext', t.toFixed(1)+' giây');
    }
    function refresh() {display(v.currentTime);}
    function transport() {
      const playing = !v.paused && !v.ended;
      play.textContent = playing ? 'Ⅱ Tạm dừng' : '▶ Phát';
      play.setAttribute('aria-label', playing ? 'Tạm dừng phim' : 'Phát phim');
      play.setAttribute('aria-pressed', String(playing)); refresh();
    }
    function stopFrames() {if (frame !== null && v.cancelVideoFrameCallback) v.cancelVideoFrameCallback(frame); frame = null;}
    function startFrames() {
      if (disposed || v.paused || v.ended || !v.requestVideoFrameCallback || frame !== null) return;
      frame = v.requestVideoFrameCallback((_, meta)=>{frame=null; display(meta.mediaTime); startFrames();});
    }
    function jump(t) {
      if (!Number.isFinite(v.duration)) {wantTime = t; return;}
      v.currentTime = Math.max(0,Math.min(v.duration,t)); display(v.currentTime,true);
    }
    async function start(at) {
      if (disposed) return;
      if (fault) {tell('Không thể mở phim. Dùng mục Chọn video trên máy để nạp lại tệp MP4.'); return;}
      if (Number.isFinite(at)) jump(at);
      PBCListening.stopPraise();
      applyRate(); try {await v.play();} catch(err) {
        if (!disposed && err.name !== 'AbortError') tell('Chrome chưa phát được phim. Kiểm tra tệp MP4 rồi nhấn Phát.');
      }
    }
    applyRate();
    on(play,'click',()=>{if(v.paused||v.ended)start(v.ended?0:undefined);else v.pause();});
    on(q('.film52-again'),'click',()=>{limit.clear();start(0);});
    on(cc,'change',()=>display(v.currentTime,true));
    on(seek,'input',()=>{limit.clear();jump(Number(seek.value));});
    const track = v.addTextTrack('captions','English / Tiếng Việt','en'); track.mode='hidden';
    for (const c of cues) {
      const cue = new VTTCue(c.start,c.end,c.en+'\n'+c.vi); cue.id=c.id; track.addCue(cue);
      const b=el('button','film52-cueturn dialogue-turn'); b.type='button';
      const n=el('span','film52-index'); n.innerHTML=PBCListening.speakerIcon;
      const pair=el('span','film52-pair'); pair.append(line(c,'en'),line(c,'vi')); b.append(n,pair); cueList.append(b);
      on(b,'click',()=>{
        if(!matched || fault)return;
        limit.clear();
        jump(c.start);
        limit.at(c.end);
        start();
      });
    }
    on(track,'cuechange',refresh);
    on(v,'loadedmetadata',()=>{
      applyRate();seek.max=String(v.duration);seek.disabled=false;q('.film52-total').textContent=stamp(Math.ceil(v.duration));
      if(wantTime!==null){const t=wantTime;wantTime=null;jump(t);} transport();
    });
    for(const event of ['timeupdate','seeking','seeked'])on(v,event,refresh);
    on(v,'play',()=>{transport();startFrames();});on(v,'playing',startFrames);
    for(const event of ['pause','ended'])on(v,event,()=>{stopFrames();transport();});
    on(v,'error',()=>{fault=true;seek.disabled=true;stopFrames();transport();tell('Chrome không thể đọc tệp phim. Hãy mở mục Chọn video trên máy.');});
    on(document,'visibilitychange',()=>{if(document.hidden)v.pause();});
    function setSource(url,isLesson) {
      limit.clear();v.pause();stopFrames();fault=false;matched=isLesson;wantTime=null;current=-2;
      v.poster=isLesson?poster:'';track.mode=isLesson?'hidden':'disabled';
      for(const b of cueList.children)b.disabled=!isLesson; v.src=url;applyRate();transport();
      tell(isLesson?'':'Đang phát video tự chọn. Phụ đề của bài học chỉ dùng với đúng bản phim.');
    }
    function revoke() {if(temp){URL.revokeObjectURL(temp);temp=null;}}
    async function choose(file) {
      if(!file)return;
      if(!/\.mp4$/i.test(file.name) && file.type!=='video/mp4'){tell('Vui lòng chọn tệp MP4.');return;}
      const request=++generation; let same=false;
      if (file.size === 16692744 && globalThis.crypto?.subtle) {
        try {const hash=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());same=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')===filmDigest;} catch {}
      }
      if(disposed || request!==generation)return;v.pause();revoke();temp=URL.createObjectURL(file);setSource(temp,same);start(0);
    }
    on(q('input[type=file]'),'change',event=>choose(event.target.files[0]));
    on(q('.film52-picture'),'dragover',event=>event.preventDefault());
    on(q('.film52-picture'),'drop',event=>{event.preventDefault();choose(event.dataTransfer?.files[0]);});
    on(q('.film52-restore'),'click',()=>{generation++;v.pause();revoke();setSource(film,true);start(0);});
    setSource(film,true);
    return () => {disposed=true;generation++;controller.abort();limit.dispose();stopFrames();v.pause();v.removeAttribute('src');v.load();revoke();};
  }
  window.PBCRoleFilm52 = Object.freeze({mount});
})();
