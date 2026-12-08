/* V6.0 2.5D Real-Human Student NPCs + Auto Guide Overlay
   Synchronizes cleanly with viewer.js project(s,u,v) at 60 FPS GPU transforms. */
(() => {
  'use strict';

  const CAST = {
    7: {
      campus: [
        {
          id: 'guide-yard',
          char: 'girl',
          point: 'entry',
          u: 0.312,
          v: 0.798,
          spanV: 0.22,
          en: 'Welcome! Tap the door to enter.',
          vi: 'Chào bạn! Chọn cửa để vào lớp nhé.',
          action: 'enter',
        },
      ],
      lesson: [
        {
          id: 'stall',
          station: 1,
          char: 'girl',
          u: 0.638,
          v: 0.840,
          spanV: 0.270,
          en: 'Food Stall · Order in 50,000đ',
          vi: 'Quầy ăn · Gọi món trong 50.000đ',
          action: 'station',
        },
        {
          id: 'menu',
          station: 0,
          char: 'boy',
          u: 0.735,
          v: 0.918,
          spanV: 0.258,
          en: 'Menu Board · Count & prices',
          vi: 'Bảng thực đơn · Hỏi lượng & giá',
          action: 'station',
        },
        {
          id: 'role',
          station: 2,
          char: 'girl',
          u: 0.878,
          v: 0.812,
          spanV: 0.235,
          en: 'Role-play · Customer & Waiter',
          vi: 'Đóng vai · Khách & người bán',
          action: 'station',
        },
      ],
    },
    9: {
      campus: [
        {
          id: 'guide-yard',
          char: 'boy',
          point: 'entry',
          u: 0.312,
          v: 0.798,
          spanV: 0.22,
          en: 'Welcome! Step inside our classroom.',
          vi: 'Chào bạn! Cùng vào lớp khám phá nhé.',
          action: 'enter',
        },
      ],
      lesson: [
        {
          id: 'apology',
          station: 0,
          char: 'boy',
          u: 0.638,
          v: 0.840,
          spanV: 0.270,
          en: 'Apology Corner · Fix the slides',
          vi: 'Góc xin lỗi · Đề xuất cách khắc phục',
          action: 'station',
        },
        {
          id: 'wall',
          station: 1,
          char: 'girl',
          u: 0.735,
          v: 0.918,
          spanV: 0.258,
          en: 'Experience Wall · Share a memory',
          vi: 'Tường kỷ niệm · Kể trải nghiệm đáng nhớ',
          action: 'station',
        },
        {
          id: 'desk',
          station: 2,
          char: 'boy',
          u: 0.878,
          v: 0.812,
          spanV: 0.235,
          en: 'Interview Desk · Groups of 2–3',
          vi: 'Bàn phỏng vấn · Cặp hoặc nhóm ba',
          action: 'station',
        },
      ],
    },
  };

  let mounted = false;
  let layer = null;
  let guideStage = null;
  let guideImg = null;
  let guideVideo = null;
  let guideBubble = null;
  let guideChip = null;
  let guideChipImg = null;
  const actorNodes = new Map();
  let lastCtx = null;

  const videoBase = document.currentScript?.src
    ? new URL('../models_3d_lab/Student_Guide_Video/processed/', document.currentScript.src).href
    : '';
  let webmFailed = false;
  let pendingPlay = null;

  function showGuideImage(failed = false) {
    if (failed) webmFailed = true;
    pendingPlay = null;
    if (guideVideo) {
      if (!guideVideo.paused) guideVideo.pause();
      guideVideo.hidden = true;
    }
    if (guideImg) guideImg.hidden = false;
  }

  function playGuideVideo() {
    guideVideo.hidden = false;
    guideImg.hidden = true;
    if (!guideVideo.paused || pendingPlay) return;
    try {
      const attempt = Promise.resolve(guideVideo.play());
      pendingPlay = attempt;
      attempt.then(() => {
        if (pendingPlay === attempt) pendingPlay = null;
      }).catch(() => {
        // Ignore a stale rejection after hiding the guide or switching sources.
        if (pendingPlay === attempt) showGuideImage(true);
      });
    } catch {
      showGuideImage(true);
    }
  }

  function supportsWebmAlpha() {
    if (webmFailed || !videoBase) return false;
    const ua = navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isSafari = /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(ua);
    if (isIOS || isSafari) return false;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
    return !!guideVideo?.canPlayType?.('video/webm; codecs="vp9"');
  }

  function poseSrc(char, pose) {
    return window.StudentGuide25D?.poses?.[char + '_' + pose] || '';
  }

  function guideCharacter(grade) {
    return grade === 7 ? 'boy' : 'girl';
  }

  function guidePosterSrc(char, pose) {
    return poseSrc(char, pose) || (videoBase ? videoBase + char + '_intro_en_poster.png' : '');
  }

  function makeBubble(en, vi) {
    const b = document.createElement('span');
    b.className = 'npc25d-bubble';
    const e = document.createElement('span');
    e.lang = 'en';
    e.textContent = en;
    const v = document.createElement('span');
    v.className = 'vi-line';
    v.lang = 'vi';
    v.textContent = vi;
    b.append(e, v);
    return b;
  }

  function ensureDOM(grade) {
    const surface = document.getElementById('viewSurface');
    const pins = document.getElementById('pins');
    const stage = document.getElementById('viewer');
    if (!surface || !pins || !stage || !window.StudentGuide25D) return;
    if (!layer) {
      layer = document.createElement('div');
      layer.className = 'npc25d-layer';
      layer.setAttribute('aria-label', 'Classroom 2.5D student guides');
    }
    if (!layer.isConnected) {
      surface.insertBefore(layer, pins);
    }
    if (mounted) return;
    mounted = true;

    guideStage = document.createElement('div');
    guideStage.className = 'guide25d-stage';
    guideStage.hidden = true;

    guideBubble = document.createElement('div');
    guideBubble.className = 'guide25d-bubble';
    guideBubble.setAttribute('aria-live', 'polite');

    const fig = document.createElement('button');
    fig.type = 'button';
    fig.className = 'guide25d-figure';
    fig.setAttribute('aria-label', 'Guide character · Nhân vật dẫn đường (bấm để dừng Tự động)');
    const gBreath = document.createElement('span');
    gBreath.className = 'guide25d-breath';
    guideImg = document.createElement('img');
    guideImg.alt = '';
    guideImg.draggable = false;
    guideVideo = document.createElement('video');
    guideVideo.className = 'guide25d-video';
    guideVideo.autoplay = true;
    guideVideo.loop = true;
    guideVideo.muted = true;
    guideVideo.playsInline = true;
    guideVideo.hidden = true;
    guideVideo.setAttribute('aria-hidden', 'true');
    guideVideo.addEventListener('error', () => showGuideImage(true));
    gBreath.append(guideVideo, guideImg);
    fig.append(gBreath);
    fig.addEventListener('click', () => lastCtx?.onStopAuto?.());
    guideStage.append(guideBubble, fig);

    guideChip = document.createElement('button');
    guideChip.type = 'button';
    guideChip.className = 'guide25d-chip';
    guideChip.hidden = true;
    guideChip.setAttribute('aria-label', 'Guide character · Nhân vật dẫn đường (chạm để dừng Tự động)');
    guideChipImg = document.createElement('img');
    guideChipImg.alt = '';
    guideChipImg.src = guidePosterSrc(guideCharacter(grade), 'wave');
    guideChip.append(guideChipImg);
    guideChip.addEventListener('click', () => lastCtx?.onStopAuto?.());

    stage.append(guideStage, guideChip);
  }

  function buildActorsForScene(grade, sceneKey) {
    const spec = CAST[grade]?.[sceneKey] || [];
    const wantedIds = new Set(spec.map(item => sceneKey + ':' + item.id));
    for (const [k, rec] of actorNodes.entries()) {
      if (!wantedIds.has(k)) {
        rec.el.remove();
        actorNodes.delete(k);
      }
    }
    const meta = window.StudentGuide25D?.meta || { height: 820, boyWidth: 419, girlWidth: 407, boyAnchorX: 0.3732, girlAnchorX: 0.6683 };
    for (const item of spec) {
      const key = sceneKey + ':' + item.id;
      if (actorNodes.has(key)) continue;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'npc25d-actor';
      btn.dataset.npcId = item.id;
      btn.setAttribute('aria-label', item.en + ' · ' + item.vi);
      if (typeof item.station === 'number') {
        btn.setAttribute('aria-controls', 'activity');
        btn.setAttribute('aria-haspopup', 'dialog');
      }

      const shadow = document.createElement('span');
      shadow.className = 'npc25d-shadow';
      shadow.setAttribute('aria-hidden', 'true');

      const breath = document.createElement('span');
      breath.className = 'npc25d-breath';

      const img = document.createElement('img');
      img.className = 'npc25d-img';
      img.alt = '';
      img.draggable = false;
      img.src = poseSrc(item.char, 'wave');
      breath.append(img);

      const bubble = makeBubble(item.en, item.vi);
      btn.append(bubble, shadow, breath);

      const charWidth = item.char === 'boy' ? meta.boyWidth : meta.girlWidth;
      const anchorX = (item.char === 'boy' ? meta.boyAnchorX : meta.girlAnchorX) * 100;
      const ratio = charWidth / meta.height;

      const setPose = (pointing) => {
        const nextSrc = poseSrc(item.char, pointing ? 'point' : 'wave');
        if (img.dataset.pose !== (pointing ? 'point' : 'wave')) {
          img.dataset.pose = pointing ? 'point' : 'wave';
          img.src = nextSrc;
        }
        btn.classList.toggle('is-pointing', pointing);
      };

      let hovered = false;
      btn.addEventListener('pointerenter', () => { hovered = true; setPose(true); });
      btn.addEventListener('pointerleave', () => { hovered = false; if (!btn.dataset.tourActive) setPose(false); });
      btn.addEventListener('focus', () => setPose(true));
      btn.addEventListener('blur', () => { if (!hovered && !btn.dataset.tourActive) setPose(false); });
      btn.addEventListener('click', (e) => {
        if (e.detail && lastCtx?.suppressClick?.()) return;
        if (item.action === 'enter') lastCtx?.onEnterClass?.();
        else if (typeof item.station === 'number') lastCtx?.onOpenStation?.(item.station);
      });

      layer.append(btn);
      actorNodes.set(key, { item, el: btn, img, ratio, anchorX, setPose, isHovered: () => hovered });
    }
  }

  function updateGuideOverlay(ctx) {
    // Prepare the chip before Auto starts. The viewer sets data-tour-phase
    // in the click handler, before the camera's next layout can run sync().
    const compactGuide = ctx.compact || ctx.width <= 1040;
    guideChip.toggleAttribute('hidden', !compactGuide);
    if (!ctx.guided) {
      showGuideImage();
      if (guideStage) {
        guideStage.classList.remove('is-visible');
        guideStage.hidden = true;
      }
      return;
    }

    const g = ctx.guided;
    const gradeChar = guideCharacter(ctx.grade);
    const targetPose = g.stepKey === 'entry' ? 'wave' : 'point';
    const fallbackSrc = guidePosterSrc(gradeChar, targetPose);
    if (guideImg && guideImg.src !== fallbackSrc) guideImg.src = fallbackSrc;
    if (guideChipImg && guideChipImg.src !== fallbackSrc) guideChipImg.src = fallbackSrc;

    if (guideVideo && guideImg) {
      if (!compactGuide && supportsWebmAlpha()) {
        const nextWebm = videoBase + gradeChar + '_intro_en.webm';
        const nextPoster = videoBase + gradeChar + '_intro_en_poster.png';
        if (guideVideo.dataset.src !== nextWebm) {
          showGuideImage();
          guideVideo.dataset.src = nextWebm;
          guideVideo.poster = nextPoster;
          guideVideo.src = nextWebm;
        }
        playGuideVideo();
      } else {
        showGuideImage();
      }
    }

    if (guideBubble) {
      guideBubble.replaceChildren();
      const en = document.createElement('span');
      en.lang = 'en';
      en.textContent = g.en || 'Auto guided tour';
      const vi = document.createElement('span');
      vi.className = 'vi-line';
      vi.lang = 'vi';
      vi.textContent = g.vi || 'Tự động dẫn khám phá lớp học';
      guideBubble.append(en, vi);
    }

    if (compactGuide) {
      if (guideStage) { guideStage.hidden = true; guideStage.classList.remove('is-visible'); }
    } else if (guideStage) {
      guideStage.hidden = false;
      guideStage.classList.add('is-visible');
    }
  }

  function sync(ctx) {
    if (!ctx || !window.StudentGuide25D) return;
    lastCtx = ctx;
    ensureDOM(ctx.grade);
    if (!layer) return;

    buildActorsForScene(ctx.grade, ctx.scene);
    const s = ctx.view;
    const scaleYPerV = s.flat ? s.flat.h : (s.rise * ctx.height * 0.5 / s.tan);

    for (const [key, rec] of actorNodes.entries()) {
      const activeScene = key.startsWith(ctx.scene + ':');
      if (!activeScene) {
        rec.el.hidden = true;
        continue;
      }
      const { item, el, ratio, anchorX, setPose, isHovered } = rec;
      const [px, py, front] = ctx.project(item.u, item.v);
      const angle = (item.u - s.cx) * s.arc;
      const cos = Math.max(0.45, Math.cos(angle));

      let charH = (item.spanV * scaleYPerV) / cos;
      const maxH = ctx.compact ? Math.min(220, ctx.height * 0.31) : Math.min(350, ctx.height * 0.42);
      const minH = ctx.compact ? 96 : 124;
      charH = Math.max(minH, Math.min(maxH, charH));
      const charW = charH * ratio;

      const offscreen = !front || px < -charW * 0.6 || px > ctx.width + charW * 0.6 || py < 85 || py > ctx.height + charH * 0.45;
      if (el.hidden !== offscreen) el.hidden = offscreen;

      const tourHighlighted = Boolean(
        ctx.guided && (
          (item.point && ctx.guided.stepKey === item.point) ||
          (typeof item.station === 'number' && ctx.guided.station === item.station)
        )
      );
      if (tourHighlighted) el.dataset.tourActive = '1';
      else delete el.dataset.tourActive;

      if (tourHighlighted || isHovered() || document.activeElement === el) setPose(true);
      else setPose(false);

      if (offscreen) continue;
      el.style.width = charW.toFixed(1) + 'px';
      el.style.height = charH.toFixed(1) + 'px';
      el.style.transformOrigin = anchorX.toFixed(2) + '% 100%';
      el.style.transform = `translate3d(${(px - charW * (anchorX / 100)).toFixed(1)}px, ${(py - charH).toFixed(1)}px, 0)`;
    }

    updateGuideOverlay(ctx);
  }

  window.Pano25D = Object.freeze({ sync });
})();
