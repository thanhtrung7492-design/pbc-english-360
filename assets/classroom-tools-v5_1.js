(function schoolClassroomTools() {
  'use strict';
  const root = document.documentElement;
  const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const prefix = 'pbc_classroom_';
  function read(key) {
    try { return localStorage.getItem(prefix + key); } catch { return null; }
  }
  function remember(key, value) {
    try { localStorage.setItem(prefix + key, String(value)); } catch {}
  }
  const lightNames = {
    clear: ['Clear morning', 'Sáng trong trẻo'],
    soft: ['Soft sunlight', 'Nắng dịu'],
    gold: ['Golden afternoon', 'Chiều nắng vàng']
  };
  const passed = new URLSearchParams(location.search);
  let light = passed.get('light') || read('light');
  if (!Object.hasOwn(lightNames, light)) light = 'clear';
  let less = passed.has('still') ? passed.get('still') === '1' : read('still') === '1';
  let soundEnabled = true;
  const reduced = () => less || systemMotion.matches;
  const canMove = () => !reduced() && !document.hidden;
  function applyEffects() {
    root.dataset.light = light;
    root.dataset.effects = reduced() ? 'still' : 'full';
    root.toggleAttribute('data-page-hidden', document.hidden);
  }
  applyEffects();

  let context, master, unlocked = false;
  const notes = new Set();
  function audioContext() {
    if (!unlocked || !soundEnabled || document.hidden) return null;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return null;
    try {
      if (!context || context.state === 'closed') {
        context = new Audio();
        master = context.createGain();
        master.connect(context.destination);
      }
      if (context.state !== 'running') context.resume().catch(() => {});
      return context;
    } catch { return null; }
  }
  function unlock(event) {
    if (!event.isTrusted || navigator.userActivation?.hasBeenActive === false) return;
    unlocked = true;
    audioContext();
  }
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
    window.addEventListener(type, unlock, {capture: true, passive: true});
  }
  function stopTones() {
    for (const oscillator of notes) { try { oscillator.stop(); } catch {} }
    notes.clear();
  }
  function setSound(enabled) {
    soundEnabled = Boolean(enabled);
    if (master) master.gain.value = soundEnabled ? 1 : 0;
    if (!soundEnabled) stopTones();
  }
  function paintSound(button, shortcut = false) {
    button.setAttribute('aria-pressed', String(soundEnabled));
    const icon = button.querySelector('[data-audio-icon]');
    if (icon) icon.textContent = soundEnabled ? '🔊' : '🔇';
    const en = (soundEnabled ? 'Audio: On' : 'Audio: Off') + (shortcut ? ' (M)' : '');
    EnglishUI.text(button.querySelector('[data-audio-label]') || button, en, soundEnabled ? 'Âm thanh bật' : 'Âm thanh tắt');
  }
  function tone(hz, length, delay = 0, shape = 'sine', level = .048, pan = 0) {
    if (window.LessonVoice?.busy() || !audioContext()) return;
    try {
      const at = context.currentTime + delay;
      const oscillator = context.createOscillator(), envelope = context.createGain();
      oscillator.type = shape;
      oscillator.frequency.setValueAtTime(hz, at);
      envelope.gain.setValueAtTime(.0001, at);
      envelope.gain.exponentialRampToValueAtTime(level, at + .008);
      envelope.gain.exponentialRampToValueAtTime(.0001, at + length);
      oscillator.connect(envelope);
      const position = pan && context.createStereoPanner ? context.createStereoPanner() : null;
      if (position) { position.pan.value = pan; envelope.connect(position); position.connect(master); }
      else envelope.connect(master);
      notes.add(oscillator);
      oscillator.onended = () => {
        notes.delete(oscillator); oscillator.disconnect(); envelope.disconnect(); position?.disconnect();
      };
      oscillator.start(at); oscillator.stop(at + length + .01);
    } catch {}
  }
  function cue(kind, pan = 0) {
    if (kind === 'tap') { tone(285, .043, 0, 'triangle', .033, pan); tone(550, .034, .009, 'sine', .012, pan); }
    if (kind === 'bell') { tone(660, .24, 0, 'sine', .047, pan); tone(990, .32, .085, 'sine', .029, pan); }
    if (kind === 'star') { [523.25, 659.25, 783.99].forEach((hz, i) => tone(hz, .23, i * .075, 'sine', .042, pan)); }
  }

  // Three distinct stations in each course. The mask also travels with local links
  // because browsers may give each file its own storage area.
  function mask(value) {
    const n = Number(value);
    return Number.isInteger(n) && n >= 0 && n < 64 ? n : 0;
  }
  let visited = mask(passed.get('trail')) | mask(read('trail'));
  function paintTrail() {
    const count = visited.toString(2).replace(/0/g, '').length;
    for (const el of document.querySelectorAll('[data-trail-count]')) {
      const label = 'Explored ' + count + '/6';
      if (el.textContent !== label) el.textContent = label;
    }
    for (const el of document.querySelectorAll('[data-explored]')) {
      EnglishUI.text(el, `Explored ${count}/6 stations`, `Đã khám phá ${count}/6 trạm`);
    }
    document.querySelectorAll('.journey-ticks i').forEach((tick, i) => tick.classList.toggle('seen', !!(visited & (1 << i))));
  }
  function visit(grade, index) {
    if (![7, 9].includes(grade) || !Number.isInteger(index) || index < 0 || index > 2) return;
    visited |= mask(read('trail')) | (1 << (index + (grade === 9 ? 3 : 0)));
    remember('trail', visited); paintTrail();
  }
  function localLink(href) {
    const url = new URL(href, location.href);
    if (visited) url.searchParams.set('trail', visited);
    if (light !== 'clear') url.searchParams.set('light', light);
    if (less) url.searchParams.set('still', '1');
    url.searchParams.delete('sound');
    return url.href;
  }
  document.addEventListener('click', e => {
    const a = e.target.closest?.('a[href]');
    const raw = a?.getAttribute('href');
    if (raw && /^(?:\.\.?\/)*(?:portal_index|en_unit5_practice_lab)(?:_v5_1_final)?\.html(?:[?#]|$)/.test(raw)) a.href = localLink(raw);
  }, true);
  function refreshTrail() {
    visited |= mask(read('trail'));
    if (visited) remember('trail', visited);
    paintTrail();
  }
  window.addEventListener('pageshow', refreshTrail);
  window.addEventListener('focus', refreshTrail);
  window.addEventListener('storage', e => { if (e.key === prefix + 'trail') refreshTrail(); });

  let tiltOn = false, origin = null, lookFrame = 0, targetX = 0, targetY = 0;
  function aim(x, y) {
    targetX = Math.max(-1, Math.min(1, x)); targetY = Math.max(-1, Math.min(1, y));
    if (lookFrame || !canMove()) return;
    lookFrame = requestAnimationFrame(() => {
      lookFrame = 0;
      const stage = document.querySelector('[data-look]');
      if (!stage || !canMove()) return;
      stage.style.setProperty('--look-x', (targetX * 4).toFixed(2) + 'px');
      stage.style.setProperty('--look-y', (targetY * 3).toFixed(2) + 'px');
      stage.style.setProperty('--glint', (50 + targetX * 30).toFixed(1) + '%');
    });
  }
  function resetLook() {
    cancelAnimationFrame(lookFrame); lookFrame = 0; origin = null;
    const stage = document.querySelector('[data-look]');
    for (const prop of ['--look-x', '--look-y', '--glint']) stage?.style.removeProperty(prop);
  }
  function orient(e) {
    if (!tiltOn || !canMove() || !Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return;
    if (!origin) origin = [e.beta, e.gamma];
    const x = (e.gamma - origin[1]) / 16, y = (e.beta - origin[0]) / 18;
    const angle = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180;
    aim(x * Math.cos(angle) + y * Math.sin(angle), y * Math.cos(angle) - x * Math.sin(angle));
  }
  function changedMotion() {
    applyEffects(); resetLook();
    window.dispatchEvent(new Event('school:motion'));
  }
  systemMotion.addEventListener('change', changedMotion);
  document.addEventListener('visibilitychange', () => {
    changedMotion();
    if (!document.hidden) {
      refreshTrail();
      if (context && context.state !== 'closed') audioContext();
    }
  });
  window.SchoolRoom = Object.freeze({
    tone, cue, stopTones, setSound, paintSound, audioContext, initialSound: () => soundEnabled,
    visit, localLink, aim, resetLook, get reduced() { return reduced(); }, get moving() { return canMove(); }
  });

  function mount() {
    const {html, text} = EnglishUI;
    const strip = document.querySelector('[data-school-strip]');
    if (!strip) return;
    const $ = id => document.getElementById(id);
    strip.className = 'school-strip';
    const hasLightSwitch = !!document.querySelector('.lightSwitch');
    strip.innerHTML =
      (hasLightSwitch ? '' : '<label class="sun-picker"><i class="sun-mark" aria-hidden="true"></i><span id="school-light-label">' + html('Light', 'Ánh sáng') + '</span>' +
      '<select id="school-light"></select></label>') +
      '<button type="button" id="school-still" aria-pressed="false"></button>' +
      '<button type="button" id="school-tilt" aria-pressed="false" hidden></button>' +
      '<span class="journey"><span class="journey-ticks" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>' +
      '<span data-explored role="status"></span></span>';
    const settings = strip.closest('details.options');
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !settings?.open || event.defaultPrevented ||
          document.querySelector('dialog[open]')) return;
      event.preventDefault();
      settings.open = false;
      settings.querySelector('summary').focus({preventScroll:true});
    });
    const picker = $('school-light'), still = $('school-still'), tilt = $('school-tilt');
    if (picker) {
      for (const [value, names] of Object.entries(lightNames)) {
        const option = new Option(names[0], value);
        option.title = names[1]; picker.add(option);
      }
      picker.value = light;
      const lightCaption = $('school-light-label');
      text(lightCaption, 'Light', lightNames[light][1]);
      picker.onchange = () => {
        light = picker.value; remember('light', light); applyEffects();
        text(lightCaption, 'Light', lightNames[light][1]); cue('tap');
      };
    }
    text(still, 'Less motion', 'Giảm chuyển động');
    text(tilt, 'Tilt view', 'Nghiêng máy');
    function motionUI() {
      still.setAttribute('aria-pressed', String(reduced()));
      still.disabled = systemMotion.matches;
      tilt.disabled = reduced();
    }
    still.onclick = () => { less = !less; remember('still', less ? '1' : '0'); changedMotion(); cue('tap'); };
    tilt.hidden = !document.querySelector('[data-look]') || !matchMedia('(pointer: coarse)').matches || !('DeviceOrientationEvent' in window);
    tilt.onclick = async () => {
      if (tiltOn) { tiltOn = false; window.removeEventListener('deviceorientation', orient); resetLook(); }
      else {
        try {
          const api = window.DeviceOrientationEvent;
          if (typeof api.requestPermission === 'function' && await api.requestPermission() !== 'granted') throw Error();
          tiltOn = true; origin = null; window.addEventListener('deviceorientation', orient);
        } catch { text(tilt, 'Use touch to look', 'Vuốt để nhìn quanh'); tilt.disabled = true; }
      }
      tilt.setAttribute('aria-pressed', String(tiltOn));
    };
    window.addEventListener('school:motion', motionUI);
    motionUI(); refreshTrail();

    const hud = document.createElement('aside');
    hud.className = 'class-tools';
    hud.setAttribute('aria-label', 'Classroom tools');
    hud.innerHTML =
      '<section id="class-panel" aria-labelledby="class-title" hidden>' +
        '<header><h2 id="class-title">' + html('Classroom tools', 'Công cụ lớp học') + '</h2>' +
        '<button type="button" class="hud-close" aria-label="Close classroom tools">×</button></header>' +
        '<div class="class-clock"><div><strong id="class-phase" role="status"></strong><output id="class-time" role="timer"></output></div>' +
        '<div class="v6-clock-pills" role="group" aria-label="Quick countdown">' +
          '<button type="button" class="v6-pill" data-quick-sec="30" aria-pressed="false">30s</button>' +
          '<button type="button" class="v6-pill" data-quick-sec="45" aria-pressed="false">45s</button>' +
          '<button type="button" class="v6-pill" data-quick-sec="60" aria-pressed="false">60s</button>' +
        '</div>' +
        '<label>' + html('Think / discuss', 'Suy nghĩ / thảo luận') + '<select id="class-length"><option value="15,30">15 s + 30 s</option><option value="30,90" selected>30 s + 90 s</option><option value="60,120">1 min + 2 min</option></select></label>' +
        '<div class="hud-row"><button type="button" id="class-start"></button><button type="button" id="class-reset">' + html('Reset', 'Đặt lại') + '</button></div></div>' +
        '<div class="group-tools"><div class="hud-row"><label>' + html('Choose from', 'Chọn trong') +
        '<select id="class-kind"><option value="group" selected>Groups</option><option value="pair">Pairs</option></select></label>' +
        '<label>' + html('How many?', 'Số nhóm / cặp') + '<input id="class-count" type="number" inputmode="numeric" min="1" max="60" value="8"></label></div>' +
        '<div class="v6-group-pills" role="group" aria-label="Group presets">' +
          '<button type="button" class="v6-pill" data-group-preset="4">1–4</button>' +
          '<button type="button" class="v6-pill" data-group-preset="6">1–6</button>' +
          '<button type="button" class="v6-pill" data-group-preset="8" aria-pressed="true">1–8</button>' +
        '</div>' +
        '<div class="hud-row"><button type="button" id="class-pick">' + html('Pick at random', 'Chọn ngẫu nhiên') + '</button>' +
        '<button type="button" id="class-star"><span aria-hidden="true">★</span> ' + html('Give a star', 'Tặng sao') + '</button></div>' +
        '<output id="class-result" aria-live="polite"></output>' +
        '<div class="v6-proj-row"><button type="button" id="v6-dock-projector" class="v6-pill" aria-pressed="false">' + html('Projector (P)', 'Chế độ Máy chiếu · P') + '</button></div></div></section>' +
      '<button type="button" id="class-toggle" aria-controls="class-panel" aria-expanded="false">' +
        '<span class="tool-glyph" aria-hidden="true">☷</span><span>' + html('Class tools', 'Công cụ lớp học') + '</span></button>';
    (document.querySelector('[data-class-tools-host]') || document.body).append(hud);
    const panel = $('class-panel'), toggle = $('class-toggle');
    function open(show, returnFocus) {
      panel.hidden = !show; toggle.setAttribute('aria-expanded', String(show));
      if (show) panel.querySelector('.hud-close').focus({preventScroll:true});
      else if (returnFocus) toggle.focus({preventScroll:true});
    }
    toggle.onclick = () => { open(panel.hidden, true); cue('tap'); };
    panel.querySelector('.hud-close').onclick = () => open(false, true);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !panel.hidden) { e.preventDefault(); e.stopPropagation(); open(false, true); }
    }, true);
    document.addEventListener('pointerdown', e => { if (!panel.hidden && !hud.contains(e.target)) open(false, false); });

    const lengths = $('class-length'), start = $('class-start'), phaseText = $('class-phase'), clock = $('class-time');
    const labels = [['Individual thinking','Suy nghĩ cá nhân'],['Pair / group discussion','Thảo luận cặp / nhóm'],['Time is up','Hết giờ']];
    let singleSec = 0;
    const durations = () => singleSec ? [singleSec * 1000, 0] : lengths.value.split(',').map(n => 1000 * Number(n));
    let phase = 0, remaining = durations()[0], deadline = 0, timer = 0;
    function paintClock() {
      const sec = Math.ceil(remaining / 1000), display = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
      if (clock.textContent !== display) clock.textContent = display;
      const phaseKey = singleSec && phase === 0 ? 'countdown' : String(phase);
      if (phaseText.dataset.phase !== phaseKey) {
        phaseText.dataset.phase = phaseKey;
        if (singleSec && phase === 0) text(phaseText, 'Class timer (' + singleSec + 's)', 'Đếm ngược nhanh (' + singleSec + 's)');
        else text(phaseText, ...labels[phase]);
      }
      const mode = deadline ? 'Pause' : phase === 2 ? 'Start again' : remaining < durations()[phase] ? 'Resume' : 'Start';
      if (start.dataset.mode !== mode) {
        start.dataset.mode = mode; text(start, mode, {Pause:'Tạm dừng','Start again':'Chạy lại',Resume:'Tiếp tục',Start:'Bắt đầu'}[mode]);
      }
      lengths.disabled = !singleSec && (!!deadline || phase === 1 || (phase === 0 && remaining < durations()[0]));
    }
    function tick() {
      clearTimeout(timer);
      if (deadline) {
        const now = performance.now(), old = phase;
        if (phase === 0 && now >= deadline) {
          const nextDur = durations()[1];
          if (nextDur > 0) { phase = 1; deadline += nextDur; }
          else { phase = 2; deadline = 0; remaining = 0; }
        }
        if (phase !== 2) {
          remaining = Math.max(0, deadline - now);
          if (remaining === 0) { phase = 2; deadline = 0; }
        }
        if (phase !== old && !document.hidden) cue('bell');
        if (deadline && !document.hidden) timer = setTimeout(tick, Math.min(remaining, (remaining % 1000) || 1000) + 2);
      }
      paintClock();
    }
    function reset() { clearTimeout(timer); phase = 0; deadline = 0; remaining = durations()[0]; paintClock(); }
    start.onclick = () => {
      if (deadline) { tick(); clearTimeout(timer); deadline = 0; paintClock(); }
      else { if (phase === 2) reset(); deadline = performance.now() + remaining; tick(); }
      cue('tap');
    };
    const quickButtons = [...panel.querySelectorAll('[data-quick-sec]')];
    quickButtons.forEach(btn => {
      btn.onclick = () => {
        singleSec = Number(btn.dataset.quickSec) || 0;
        quickButtons.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
        reset();
        cue('tap');
      };
    });
    lengths.onchange = () => {
      singleSec = 0;
      quickButtons.forEach(b => b.setAttribute('aria-pressed', 'false'));
      reset();
    };
    $('class-reset').onclick = reset;
    document.addEventListener('visibilitychange', tick); paintClock();

    const count = $('class-count'), kind = $('class-kind'), picked = $('class-result'), stars = new Map();
    const groupButtons = [...panel.querySelectorAll('[data-group-preset]')];
    groupButtons.forEach(btn => {
      btn.onclick = () => {
        count.value = btn.dataset.groupPreset;
        groupButtons.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
        last = 0;
        announce();
        cue('tap');
      };
    });
    const projBtn = $('v6-dock-projector');
    function syncProjDock() {
      if (!projBtn) return;
      const isP = document.body.classList.contains('projector') || document.body.getAttribute('data-mode') === 'projector';
      projBtn.setAttribute('aria-pressed', String(isP));
    }
    if (projBtn) {
      projBtn.onclick = () => {
        const hostBtn = $('projectorBtn') || $('btn-mode');
        if (hostBtn) hostBtn.click();
        else {
          const isP = document.body.classList.toggle('projector');
          document.body.setAttribute('data-mode', isP ? 'projector' : 'selfstudy');
        }
        syncProjDock();
        cue('tap');
      };
      new MutationObserver(syncProjDock).observe(document.body, { attributes: true, attributeFilter: ['class', 'data-mode'] });
      syncProjDock();
    }
    let last = 0;
    function announce() {
      const group = kind.value === 'group', key = last ? kind.value + last : 'class';
      const n = stars.get(key) || 0;
      text(picked, (last ? (group ? 'Group ' : 'Pair ') + last : 'Class') + ' · ' + n + (n === 1 ? ' star' : ' stars'),
        (last ? (group ? 'Nhóm ' : 'Cặp ') + last : 'Cả lớp') + ' · ' + n + ' sao');
    }
    kind.onchange = count.oninput = () => {
      groupButtons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.groupPreset === count.value)));
      last = 0; announce();
    };
    $('class-pick').onclick = () => {
      if (!count.reportValidity() || !count.value) { count.focus(); return; }
      const n = Number(count.value);
      let choice = 1 + Math.floor(Math.random() * (last && n > 1 ? n - 1 : n));
      if (last && n > 1 && choice >= last) choice++;
      last = choice; announce(); cue('tap');
    };
    $('class-star').onclick = () => {
      const key = last ? kind.value + last : 'class';
      stars.set(key, (stars.get(key) || 0) + 1); announce(); cue('star');
      if (canMove()) picked.animate([{transform:'scale(.96)'},{transform:'scale(1.035)'},{transform:'scale(1)'}], {duration:260});
    };
    announce();
    document.addEventListener('click', e => {
      const b = e.target.closest?.('button');
      if (b && !e.defaultPrevented && b.matches('.guide:not(#muteBtn), .glass, #vi-toggle, .secondary, .qr-trigger')) cue('tap');
    });
  }
  document.addEventListener('DOMContentLoaded', mount, {once:true});
})();
