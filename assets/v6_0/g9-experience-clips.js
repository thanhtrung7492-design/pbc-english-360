/* V6.0 Wave 3 — Grade 9 Experience Clips, Highlighted Bilingual Subtitles, A/B/C Quiz & Thanh Hà Pottery 3D Link */
(() => {
  'use strict';

  const scriptBase = new URL('.', document.currentScript.src);
  const videosBase = new URL('../videos/', scriptBase);
  const potteryHref = new URL('../models_3d_lab/ThanhHaPottery_3D_Interactive/ThanhHaPottery_V1.html?from=tour', scriptBase).href;

  const CLIPS = [
    {
      file: 'unit5_g9_exp_ecotour.mp4',
      source: 'unit5_g9_exp_ecotour_clean_v61a.mp4',
      labelEn: 'Eco-tour',
      labelVi: 'Du lịch sinh thái',
      badge: 'CLIP 01'
    },
    {
      file: 'unit5_g9_exp_coral_reef.mp4',
      source: 'unit5_g9_exp_coral_reef_clean_v61a.mp4',
      labelEn: 'Coral Reef',
      labelVi: 'Rạn san hô',
      badge: 'CLIP 02'
    },
    {
      file: 'unit5_g9_exp_pottery.mp4',
      source: 'unit5_g9_exp_pottery_clean_v61a.mp4',
      labelEn: 'Thanh Hà Pottery Village',
      labelVi: 'Làng gốm Thanh Hà',
      badge: 'CLIP 03'
    }
  ];

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function renderHighlightedEn(text, highlights) {
    const frag = document.createDocumentFragment();
    if (!Array.isArray(highlights) || !highlights.length) {
      frag.append(document.createTextNode(text));
      return frag;
    }
    const sorted = highlights
      .filter(Boolean)
      .map(term => ({ term, idx: text.toLowerCase().indexOf(term.toLowerCase()) }))
      .filter(item => item.idx >= 0)
      .sort((a, b) => a.idx - b.idx);

    let cursor = 0;
    for (const item of sorted) {
      if (item.idx < cursor) continue;
      if (item.idx > cursor) {
        frag.append(document.createTextNode(text.slice(cursor, item.idx)));
      }
      const mark = el('mark', 'g9-sub-hl', text.slice(item.idx, item.idx + item.term.length));
      frag.append(mark);
      cursor = item.idx + item.term.length;
    }
    if (cursor < text.length) {
      frag.append(document.createTextNode(text.slice(cursor)));
    }
    return frag;
  }

  function mount(parent) {
    const subsMap = globalThis.UNIT5_G9_SUBTITLES || {};
    const wrap = el('section', 'g9-exp-lab');
    wrap.setAttribute('aria-label', 'Grade 9 Experience Clips and Listening Questions');

    const head = el('div', 'g9-exp-head');
    const titleWrap = el('div', 'g9-exp-titlewrap');
    titleWrap.append(
      el('span', 'eyebrow', '3 EXPERIENCE CLIPS · 3 VIDEO TRẢI NGHIỆM'),
      el('h3', '', 'Watch, read highlighted subtitles & answer A/B/C')
    );
    const potteryBtn = el('a', 'g9-pottery-btn');
    potteryBtn.href = potteryHref;
    potteryBtn.innerHTML = '<span aria-hidden="true">🏺</span><span><strong>Gốm Thanh Hà 3D</strong> <small>Thanh Hà Pottery 3D</small></span>';
    head.append(titleWrap, potteryBtn);

    const tabs = el('div', 'g9-exp-tabs');
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'Choose an experience clip');

    const stage = el('div', 'g9-exp-stage');
    const video = document.createElement('video');
    video.className = 'g9-exp-video';
    video.width=640;video.height=360;
    video.playsInline = true;
    video.preload = 'auto';
    video.controls = true;
    video.setAttribute('aria-label', 'Experience clip video');

    const subBox = el('div', 'g9-exp-subbox');
    subBox.setAttribute('aria-live', 'polite');

    const controls = el('div', 'g9-exp-controls');
    const playBtn = el('button', 'g9-exp-play', '▶ Play · Phát');
    playBtn.type = 'button';

    const rateGroup = el('div', 'g9-exp-rates');
    rateGroup.setAttribute('role', 'group');
    rateGroup.setAttribute('aria-label', 'Playback speed');

    const quizBox = el('div', 'g9-exp-quiz');
    const statusLine = el('p', 'g9-exp-status');
    statusLine.setAttribute('role', 'status');

    stage.append(video, subBox);
    LessonVoice.portrait(head,'girl');
    controls.append(playBtn, rateGroup);
    wrap.append(head, tabs, stage, controls, quizBox, statusLine);

    const controller = new AbortController();
    const on = (target, ev, fn) => target.addEventListener(ev, fn, { signal: controller.signal });

    let activeIndex = 0;
    const groups=['ecotour','coral_reef','pottery'];
    const unlink=LessonVoice.link(video,()=>groups[activeIndex]);
    let rate = 1;
    let disposed = false;
    let lastCueIdx = -2;
    const solved = new Set();

    function applyRate() {
      video.defaultPlaybackRate = rate;
      video.playbackRate = rate;
      video.preservesPitch = true;
      if ('webkitPreservesPitch' in video) video.webkitPreservesPitch = true;
      showRate();
    }
    function showRate() {
      for (const b of rateGroup.querySelectorAll('button')) {
        b.setAttribute('aria-pressed', String(Number(b.dataset.rate) === rate));
      }
    }

    for (const val of ['0.75', '0.85', '1.0']) {
      const rb = el('button', 'g9-rate-btn', val + '×');
      rb.type = 'button';
      rb.dataset.rate = val;
      rb.setAttribute('aria-label', 'Speed ' + val + 'x');
      on(rb, 'click', () => {
        rate = Number(val);
        applyRate();
      });
      rateGroup.append(rb);
    }

    // Follow the media clock through pauses, native scrubbing and speed changes.
    let callback = null;
    function cancelFrame() {
      if (callback !== null) video.cancelVideoFrameCallback(callback);
      callback = null;
    }
    function queueFrame() {
      if (callback !== null || disposed || video.paused || !video.requestVideoFrameCallback) return;
      callback = video.requestVideoFrameCallback((_, frame) => {
        callback = null;
        if (!video.seeking) paintSubtitles(false, frame.mediaTime);
        queueFrame();
      });
    }
    function paintSubtitles(force = false, t = video.currentTime) {
      if (disposed) return;
      const clip = CLIPS[activeIndex];
      const entry = subsMap[clip.file];
      const cues = entry?.cues || [];
      const idx = cues.findIndex(c => t >= c.start && t < c.end);
      if (idx === lastCueIdx && !force) return;
      lastCueIdx = idx;
      subBox.replaceChildren();
      if (idx >= 0) {
        const cue = cues[idx];
        const enP = el('p', 'g9-sub-en');
        enP.lang = 'en';
        enP.append(renderHighlightedEn(cue.en, cue.highlights));
        const viP = el('p', 'g9-sub-vi', cue.vi);
        viP.lang = 'vi';
        subBox.append(enP, viP);
      } else {
        const hint = el('p', 'g9-sub-idle', video.ended
          ? 'Clip finished. Choose A, B or C below or replay the clip. · Hết phim. Chọn A, B hoặc C bên dưới hoặc xem lại.'
          : video.paused
            ? 'Press Play · Nhấn Phát để xem phụ đề song ngữ (' + (rate === 1 ? '1.0' : rate) + '×).'
            : '');
        subBox.append(hint);
      }
    }

    function renderQuiz() {
      quizBox.replaceChildren();
      const clip = CLIPS[activeIndex];
      const q = subsMap[clip.file]?.question;
      if (!q) return;

      const qTitle = el('h4', 'g9-quiz-prompt', EnglishUI.joinEnding(q.prompt));
      const optWrap = el('div', 'g9-quiz-options');
      const fb = el('p', 'g9-quiz-fb');
      fb.setAttribute('role', 'status');

      for (const key of ['A', 'B', 'C']) {
        const text = q.options?.[key];
        if (!text) continue;
        const btn = el('button', 'g9-quiz-opt');
        btn.type = 'button';
        btn.dataset.opt = key;
        btn.innerHTML = '<strong>' + key + '</strong> <span>' + text + '</span>';
        on(btn, 'click', () => {
          for (const sib of optWrap.children) sib.setAttribute('aria-pressed', 'false');
          btn.setAttribute('aria-pressed', 'true');
          const ok = key === q.answer;
          fb.className = 'g9-quiz-fb ' + (ok ? 'is-ok' : 'is-retry');
          fb.textContent = ok
            ? 'Correct! Chính xác (' + key + ': ' + text + ').'
            : 'Try again · Thử lại nhé (' + key + ' ✗)';
          if (ok) {
            solved.add(clip.file);
            window.dispatchEvent(new Event('edu:v6-bonus'));
          }
          statusLine.textContent = 'Listening check: ' + solved.size + '/3 clips completed.';
        });
        optWrap.append(btn);
      }

      quizBox.append(qTitle, optWrap, fb);
      statusLine.textContent = 'Listening check: ' + solved.size + '/3 clips completed.';
    }

    function startVideo() {
      LessonVoice.playMedia(video).catch(error => {
        if (!disposed && error.name !== 'AbortError')
          statusLine.textContent = 'Tap Play to retry · Chạm Phát để thử lại.';
      });
    }
    function selectClip(idx, autoplay = false) {
      LessonVoice.stop(video);
      activeIndex = idx;
      wrap.dataset.palette=['food','sea','clay'][idx];
      lastCueIdx = -2;
      for (const [i, tab] of [...tabs.children].entries()) {
        tab.setAttribute('aria-selected', String(i === idx));
        tab.classList.toggle('is-active', i === idx);
      }
      const clip = CLIPS[idx];
      cancelFrame();
      video.pause();
      // The transcript and quiz use stable lesson IDs, independent of the delivery file.
      // Same AAC and H.264 payloads. Only Eco-tour picture timestamps follow the pupil voice.
      video.src = idx === 0
        ? new URL('../v6_6/ecotour-sync-r3.mp4', scriptBase).href
        : LessonVoice.url(groups[idx]+'-1');
      applyRate();
      paintSubtitles(true);
      renderQuiz();
      playBtn.textContent = '▶ Play · Phát';
      if (autoplay) {
        startVideo();
      }
    }

    CLIPS.forEach((clip, idx) => {
      const tab = el('button', 'g9-exp-tab');
      tab.type = 'button';
      tab.setAttribute('role', 'tab');
      tab.innerHTML = '<small>' + clip.badge + '</small> <strong>' + clip.labelEn + '</strong> <span lang="vi">' + clip.labelVi + '</span>';
      on(tab, 'click', () => selectClip(idx, false));
      tabs.append(tab);
    });

    on(playBtn, 'click', () => {
      if (video.paused || video.ended) {
        applyRate();
        startVideo();
      } else {
        video.pause();
      }
    });
    on(video, 'play', () => {
      applyRate();
      playBtn.textContent = 'Ⅱ Pause · Tạm dừng';
    });
    on(video, 'playing', () => { paintSubtitles(true); queueFrame(); });
    on(video, 'ratechange', () => {
      if (disposed || video.playbackRate <= 0) return;
      rate = video.playbackRate;
      showRate();
      if (video.paused) paintSubtitles(true);
    });
    on(video, 'pause', () => { cancelFrame(); paintSubtitles(true); playBtn.textContent = '▶ Play · Phát'; });
    on(video, 'ended', () => { playBtn.textContent = '↺ Replay · Xem lại'; paintSubtitles(true); });
    on(video, 'loadedmetadata', applyRate);
    if (!video.requestVideoFrameCallback) on(video, 'timeupdate', () => paintSubtitles(false));
    on(video, 'seeked', () => paintSubtitles(true));
    on(document, 'visibilitychange', () => { if (document.hidden) video.pause(); });

    selectClip(0, false);
    parent.append(wrap);

    return () => {
      disposed = true;
      cancelFrame();
      controller.abort();unlink();
      video.pause();
      if (video.networkState !== 2) {
        video.removeAttribute('src');
        video.load();
      }
      wrap.remove();
    };
  }

  window.PBCG9Experiences = Object.freeze({ mount });
})();
