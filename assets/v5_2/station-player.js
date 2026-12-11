(() => {
  'use strict';
  const {html, text} = EnglishUI;
  const {apply, mount, segmentEnd, controller, speakerIcon, stopPraise} = PBCListening;
  const keyPhrase = /\b(how much|beef noodle soup|spring rolls|sold out|orange juice|fresh lemonade|a little sugar|a little ice|lots of ice)\b/gi;

  function englishSubtitle(target, words) {
    target.replaceChildren();
    target.classList.toggle('learning-question', words.includes('?'));
    let offset = 0;
    for (const match of words.matchAll(keyPhrase)) {
      const term = document.createElement('mark');
      term.textContent = match[0];
      target.append(words.slice(offset, match.index), term);
      offset = match.index + match[0].length;
    }
    target.append(words.slice(offset));
  }

  window.LessonVideo = function(host, data, showBranch) {
    const audio = /\.(wav|mp3)$/i.test(data.src);
    host.innerHTML = '<div class="videoGrid"><div><div class="screen"></div><p class="caption model-line" hidden></p><p class="status" role="status"></p></div><details open class="transcript"><summary>'
      + html('Transcript', 'Lời thoại') + '</summary><div class="cueList"></div></details></div><button type="button" class="action continue"></button>';
    const screen = host.querySelector('.screen');
    const caption = host.querySelector('.caption');
    const notice = host.querySelector('.status');
    const media = document.createElement(audio ? 'audio' : 'video');
    media.setAttribute('playsinline', '');
    const group=audio?'restaurant':'presentation';
    const unlink=LessonVoice.link(media,group);
    media.hidden = audio;
    media.tabIndex = -1;
    media.preload = 'auto';
    media.setAttribute('aria-label', audio ? 'Restaurant dialogue in British English' : 'Presentation dialogue');
    const people = [];
    const bars = [];
    if (audio) {
      const meter = document.createElement('div');
      meter.className = 'listening-desk';
      const slot = document.createElement('div');
      slot.className = 'station-media-slot is-compact';
      const slotImg = document.createElement('img');
      slotImg.className = 'station-media-img';
      slotImg.alt = 'Beef noodle soup';
      slotImg.decoding = 'async';
      const fallbackKey = 'San_truong_1_clean.jpg';
      const inlineImage = window.__INLINE_TEXTURES__?.[fallbackKey];
      const fallback = inlineImage || 'assets/images/' + fallbackKey;
      const candidates = ['webp', 'gif', 'png', 'jpg'].map(ext => '../../assets/stations/g7_food_stall.' + ext);
      if (window.PBC_FOOD_PHOTOS?.[1]) slotImg.src = window.PBC_FOOD_PHOTOS[1];
      else if (location.protocol === 'file:' && inlineImage) slotImg.src = inlineImage;
      else {
        let next = 0;
        const tryImage = () => {
          if (next === candidates.length) slotImg.onerror = null;
          slotImg.src = candidates[next++] || fallback;
        };
        slotImg.onerror = tryImage;
        tryImage();
      }
      const hud = document.createElement('div');
      hud.className = 'station-media-hud';
      const badges = document.createElement('div');
      badges.className = 'speaker-pair';
      for (const name of ['Waiter', 'Customer']) {
        const badge = document.createElement('span');
        badge.className = 'speaker-face';
        badge.dataset.who = name;
        badge.innerHTML = '<b>' + name + '</b>';
        LessonVoice.portrait(badge,name==='Waiter'?'boy':'girl');
        badges.append(badge);
        people.push(badge);
      }
      const cap = document.createElement('div');
      cap.className = 'station-media-caption';
      cap.innerHTML = html('At the restaurant', 'Hội thoại tại nhà hàng');
      hud.append(badges, cap);
      slot.append(slotImg, hud);
      const wave = document.createElement('div');
      wave.className = 'waveform';
      wave.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 35; i++) {
        const bar = document.createElement('i');
        wave.append(bar);
        bars.push(bar);
      }
      meter.append(slot, wave);
      screen.append(meter);
      caption.lang = 'en-GB';
      caption.classList.add('station-subtitles');
      caption.setAttribute('aria-live', 'off');
      caption.hidden = false;
    } else {
      media.playsInline = true;
      media.poster = data.poster;
      const marker=document.createElement('span');marker.className='dialogue-avatar';screen.append(marker);
      const update=()=>{const cue=data.cues.find(c=>media.currentTime>=c.start&&media.currentTime<c.end);const who=cue?.who;if(marker.dataset.who===who)return;marker.replaceChildren();marker.hidden=!who;marker.dataset.who=who||'';if(who){LessonVoice.portrait(marker,who==='You'?'boy':'girl');marker.append(who)}};
      for(const ev of ['loadedmetadata','timeupdate','seeked'])media.addEventListener(ev,update);
    }
    screen.append(media);

    // Native controls capture the tour's keyboard shortcuts in desktop Chromium.
    const transport = document.createElement('div');
    transport.className = 'media-transport';
    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'action play-media';
    const seek = document.createElement('input');
    seek.type = 'range';
    seek.min = '0';
    seek.max = '0';
    seek.step = '.05';
    seek.value = '0';
    seek.setAttribute('aria-label', 'Dialogue playback position');
    const clock = document.createElement('span');
    clock.className = 'media-time';
    const volume = document.createElement('input');
    volume.type = 'range';
    volume.min = '0';
    volume.max = '1';
    volume.step = '.05';
    volume.value = '1';
    volume.setAttribute('aria-label', 'Playback volume');
    const volumeLabel = document.createElement('label');
    volumeLabel.className = 'media-volume';
    volumeLabel.innerHTML = html('Volume', 'Âm lượng');
    volumeLabel.append(volume);
    transport.append(play, seek, clock, volumeLabel);
    screen.after(transport);
    const pace = document.createElement('div');
    (audio ? caption : transport).after(pace);

    const limit = segmentEnd(media);
    const events = new AbortController();
    const on = (target, event, action) => target.addEventListener(event, action, {signal: events.signal});
    let active = -1, raf = 0, disposed = false, fault = false;
    let waveSample, waveStill, marked = null, spokenLine = false, reportLine = null;
    const speech = controller(null, phase => {
      if (!spokenLine) return;
      reportLine?.(phase === 'speech');
      if (phase === 'error') text(notice, 'Read this line aloud.', 'Hãy đọc thành tiếng lượt lời này.');
    });

    function stopLineVoice() {
      spokenLine = false;
      reportLine?.(false);
      reportLine = null;
      speech.stop();
    }

    async function start() {
      stopPraise();
      apply(media);
      try {
        await LessonVoice.playMedia(media);
        if (!disposed && fault) {
          fault = false;
          notice.replaceChildren();
          restart();
        }
      } catch (error) {
        if (!disposed && error.name !== 'AbortError') onError();
      }
    }

    function playOrPause() {
      stopLineVoice();
      if (!media.paused) { media.pause(); return; }
      if (media.ended) media.currentTime = 0;
      start();
    }

    function playLine(words, report = null) {
      stopLineVoice();
      limit.clear();
      const cue = data.cues.find(item => item.en === words);
      if (cue && Number.isFinite(cue.start) && Number.isFinite(cue.end) && cue.start < cue.end) {
        reportLine = report;
        media.currentTime = cue.start;
        limit.at(cue.end);
        start();
      } else {
        media.pause();
        if (window.__courtyardMuted) return;
        reportLine = report;
        spokenLine = true;
        notice.replaceChildren();
        speech.play(words);
      }
    }

    mount(pace, {
      onChange: () => apply(media),
      replay: () => {
        if (disposed || !Number.isFinite(media.duration)) return;
        stopLineVoice();
        limit.clear();
        media.currentTime = 0;
        start();
      }
    });
    play.onclick = playOrPause;
    seek.oninput = () => {
      if (!Number.isFinite(media.duration)) return;
      stopLineVoice();
      limit.clear();
      media.currentTime = Number(seek.value);
      restart();
    };
    volume.oninput = () => { media.volume = Number(volume.value); };
    if (!audio) {
      media.onclick = playOrPause;
      if (document.fullscreenEnabled) {
        const expand = document.createElement('button');
        expand.type = 'button';
        expand.className = 'secondary';
        text(expand, 'Full screen', 'Toàn màn hình');
        expand.onclick = async () => {
          try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await screen.parentElement.requestFullscreen();
          } catch {}
        };
        transport.append(expand);
      }
    }

    const cueList = host.querySelector('.cueList');
    const rows = data.cues.map(cue => {
      const row = document.createElement('button');
      row.className = 'cue dialogue-turn';
      row.type = 'button';
      row.innerHTML = '<span class="cue-who">' + speakerIcon + EnglishUI.escape(cue.who) + '</span>' + html(cue.en, cue.vi);
      row.onclick = () => playLine(cue.en, speaking => row.classList.toggle('is-speaking', speaking));
      cueList.append(row);
      return row;
    });

    const format = time => Math.floor(time / 60) + ':' + String(Math.floor(time % 60)).padStart(2, '0');
    function sync() {
      const time = media.currentTime;
      const length = Number.isFinite(media.duration) ? media.duration : 0;
      if (seek.max !== String(length)) seek.max = String(length);
      seek.disabled = !length;
      seek.value = String(time);
      const timeLabel = format(time) + ' / ' + format(length);
      if (clock.textContent !== timeLabel) {
        clock.textContent = timeLabel;
        seek.setAttribute('aria-valuetext', timeLabel);
      }
      const playing = !fault && !media.paused && !media.ended;
      if (play.getAttribute('aria-pressed') !== String(playing)) {
        play.setAttribute('aria-pressed', String(playing));
        text(play, playing ? 'Pause' : 'Play dialogue', playing ? 'Tạm dừng' : 'Phát hội thoại');
      }

      const index = length && !fault && !media.ended ? data.cues.findIndex(cue => time >= cue.start && time < cue.end) : -1;
      const cue = data.cues[index];
      if (index !== active) {
        active = index;
        rows.forEach((row, i) => {
          row.classList.toggle('active', i === index);
          row.setAttribute('aria-current', String(i === index));
        });
        if (audio) englishSubtitle(caption, cue?.en || '');
        else {
          caption.hidden = !cue;
          if (cue) text(caption, cue.en, cue.vi);
          else caption.replaceChildren();
        }
      }

      const currentRow = playing ? rows[index] || null : null;
      if (marked !== currentRow) {
        marked?.classList.remove('is-speaking');
        currentRow?.classList.add('is-speaking');
        marked = currentRow;
        if (!spokenLine) reportLine?.(!!currentRow);
        for (const person of people) {
          const speaking = !!currentRow && person.dataset.who === cue.who;
          person.classList.toggle('speaking', speaking);
          person.setAttribute('aria-current', String(speaking));
        }
      }

      if (audio) {
        const sample = Math.floor(time / .05);
        const still = SchoolRoom.reduced;
        if (sample !== waveSample || still !== waveStill) {
          waveSample = sample;
          waveStill = still;
          const levels = window.RestaurantWaveform;
          bars.forEach((bar, i) => {
            const value = still ? (i % 4 === 0 ? .52 : .3) : .10 + .9 * (levels?.[sample + i - 17] || 0) / 100;
            bar.style.transform = 'scaleY(' + value.toFixed(3) + ')';
          });
        }
      }
    }

    function frame() {
      raf = 0;
      if (disposed || document.hidden) return;
      sync();
      if (audio && !media.paused && !media.ended && SchoolRoom.moving) raf = requestAnimationFrame(frame);
    }
    function restart() { cancelAnimationFrame(raf); frame(); }
    function pause() { limit.clear(); media.pause(); stopLineVoice(); }
    function onError() {
      if (disposed) return;
      fault = true;
      limit.clear();
      host.querySelector('.transcript').open = true;
      text(notice, 'Read the transcript, then choose a response.', 'Đọc lời thoại rồi chọn cách đáp.');
      restart();
    }
    for (const event of ['loadedmetadata', 'loadeddata', 'play', 'playing', 'pause', 'seeked', 'timeupdate', 'ended']) on(media, event, restart);
    on(media, 'error', onError);
    on(window, 'school:motion', restart);
    on(window, 'courtyard:mute', () => {
      if (window.__courtyardMuted && spokenLine) stopLineVoice();
    });
    on(document, 'visibilitychange', () => { if (document.hidden) pause(); else restart(); });

    const next = host.querySelector('.continue');
    text(next, audio ? 'Choose your order →' : 'Choose a reply →', data.continueLabel);
    next.onclick = () => { pause(); showBranch(); };
    media.src = LessonVoice.url(group+'-1');
    apply(media);
    sync();
    return {
      playLine,
      dispose() {
        disposed = true;
        events.abort();unlink();
        limit.dispose();
        cancelAnimationFrame(raf);
        pause();
        media.removeAttribute('src');
        media.load();
      }
    };
  };
})();
