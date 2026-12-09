    (function () {
      'use strict';

      let manualAttempt = null;
      const STORAGE_PREFS = 'edu_portal_prefs_v1';
      const RING_CIRCUMFERENCE = 2 * Math.PI * 50;

      const catalog = Array.isArray(window.CATALOG) ? window.CATALOG : [];
      const state = {
        mode: 'selfstudy',
        sound: true,
        timerTotal: 900,
        timerSec: 900,
        timerRunning: false,
        timerId: null,
        drawerOpen: false
      };

      const $ = (id) => document.getElementById(id);

      function playTone(freq, dur, delaySec) {
        if (state.sound) SchoolRoom.tone(freq, dur, delaySec);
      }

      function playChimeFinish() {
        playTone(523.25, 0.28, 0);
        playTone(659.25, 0.30, 0.12);
        playTone(783.99, 0.45, 0.24);
      }

      function readJson(key, fallback) {
        try {
          const raw = localStorage.getItem(key);
          return raw ? JSON.parse(raw) : fallback;
        } catch (_) {
          return fallback;
        }
      }

      function writeJson(key, value) {
        try {
          localStorage.setItem(key, JSON.stringify(value));
        } catch (_) {}
      }

      function esc(str) {
        return String(str).replace(/[&<>"']/g, (ch) => ({
          '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[ch]));
      }

      function applyPrefsFromQueryAndStorage() {
        const saved = readJson(STORAGE_PREFS, {});
        if (saved.mode === 'projector' || saved.mode === 'selfstudy') state.mode = saved.mode;
        state.sound = SchoolRoom.initialSound();
        window.__courtyardMuted = !state.sound;

        const params = new URLSearchParams(window.location.search);
        const qMode = params.get('mode');
        if (qMode === 'projector' || qMode === 'selfstudy') state.mode = qMode;

        if (params.get('demo') === '1') {
          const sample = [
            { id: 'demo-a', ts: '2026-12-01T08:15:00', code: 'DEMO-A', itemId: 'en7-unit5-food-lab', itemTitle: 'Unit 5 (Lớp 7): Food & Drink — Interactive Practice', score: 9.5, synced: false },
            { id: 'demo-b', ts: '2026-12-01T08:22:00', code: 'DEMO-B', itemId: 'en9-unit5-experiences360', itemTitle: 'Sân trường 360° (Lớp 9) — Unit 5: Our Experiences', score: 8.75, synced: true }
          ];
          EduResults.seed(sample).then(renderResults).catch(reportError);
        }
      }

      function syncModeUI() {
        document.body.setAttribute('data-mode', state.mode);
        const isProj = state.mode === 'projector';
        EnglishUI.text($('mode-label'), 'Projector', isProj ? 'Máy chiếu bật' : 'Máy chiếu tắt');
        $('btn-mode').setAttribute('aria-pressed', String(isProj));
        $('btn-mode').classList.toggle('is-active', isProj);
        SchoolRoom.paintSound($('btn-sound'));
        $('btn-sound').classList.toggle('is-active', state.sound);
      }

      function renderCatalog() {
        const courtyard = document.querySelector('.hero-photo');
        const photos = {
          '7': ['assets/v5_2/preview-7-vi.webp', 'Dãy lớp học nhìn từ sân trường'],
          '9': ['assets/v5_2/preview-9-vi.webp', 'Không gian phòng học với bàn gỗ và bảng xanh']
        };
        for (const grade of ['7', '9']) {
          const tour = catalog.find(entry => entry.grade === grade && entry.demoKind === 'panorama360');
          const lab = catalog.find(entry => entry.grade === grade && entry.demoKind === 'interactive');
          if (!tour || !lab) continue;
          const card = document.createElement('article');
          const name = grade === '7' ? 'Food and Drink' : 'Our Experiences';
          const sub = grade === '7' ? 'Order at the school food fair.' : 'Tell the story of a school memory.';
          const vi = grade === '7' ? 'Gọi món tại hội chợ ẩm thực của trường.' : 'Kể lại một trải nghiệm đáng nhớ ở trường.';
          card.className = 'lesson-spread grade-' + grade;
          const responsive = grade === '7' ? `srcset="${courtyard.srcset}" sizes="${courtyard.sizes}" ` : '';
          card.innerHTML = `<a class="cover-link" href="${tour.href}" aria-label="Enter the tour · ${name}"><img class="school-poster" ${responsive}src="${photos[grade][0]}" loading="eager" decoding="async" fetchpriority="high" alt="${photos[grade][1]}">
            <span class="cover-label"><svg class="ui-icon" aria-hidden="true" focusable="false"><use href="#craft-globe"/></svg> 360° TOUR</span><span class="cover-corner"><svg class="ui-icon" aria-hidden="true" focusable="false"><use href="#craft-diagonal"/></svg></span></a>
            <div class="lesson-meta"><span>GRADE ${grade}</span><i></i><span>UNIT 05</span><i></i><span>${tour.durationMin} MIN</span><span class="portal-progress-badge" data-grade-progress="${grade}">0/4</span></div>
            <h3>${name}</h3><p class="lesson-deck">${EnglishUI.html(sub, vi)}</p>
            <div class="lesson-links"><a class="cta" href="${tour.href}">Enter the tour <svg class="ui-icon" aria-hidden="true" focusable="false"><use href="#craft-arrow"/></svg></a><a class="lab-link" href="${lab.href}"><svg class="ui-icon" aria-hidden="true" focusable="false"><use href="#craft-book"/></svg> Start practice</a></div>
            <details class="lesson-outline"><summary>Learning steps <span aria-hidden="true">+</span></summary><ol>${tour.steps.map((v,i)=>'<li>'+EnglishUI.html(tour.stepsEn[i],v)+'</li>').join('')}</ol><strong>Practice Lab</strong><ol>${lab.steps.map((v,i)=>'<li>'+EnglishUI.html(lab.stepsEn[i],v)+'</li>').join('')}</ol></details>`;
          for (const link of card.querySelectorAll('a')) {
            link.addEventListener('click', () => { link.href = SchoolRoom.localLink(link.getAttribute('href')); });
          }
          $('catalog-grid').append(card);
        }
        for (const item of catalog) $('r-item').add(new Option(item.titleEn || item.title, item.id));
      }

      function initHeroMotion() {
        const hero=$('hero-stage'), figure=hero.querySelector('.hero-figure');
        const light=hero.querySelector('.hero-light'),canopy=hero.querySelector('.hero-canopy');
        const copy=hero.querySelector('.hero-content'),caption=hero.querySelector('.photo-note');
        // Exact critically damped step. Keep velocity when the pointer reverses direction.
        const springs=[], move=(el,x,y)=>el.style.transform='translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0)';
        let frame=0,prev=0,heroVisible=true;
        function tick(now){
          frame=0;
          const dt=Math.min(.05,prev?(now-prev)/1000:1/60);prev=now;
          let running=false;
          for(const s of springs){
            if(!s.awake)continue;
            const w=s.frequency,decay=Math.exp(-w*dt);
            s.awake=false;
            for(let i=0;i<3;i++){
              const diff=s.p[i]-s.to[i],a=s.v[i]+w*diff;
              s.p[i]=s.to[i]+(diff+a*dt)*decay;
              s.v[i]=(s.v[i]-w*a*dt)*decay;
              if(Math.abs(s.p[i]-s.to[i])+Math.abs(s.v[i])/w>.001)s.awake=true;
              else{s.p[i]=s.to[i];s.v[i]=0}
            }
            s.paint(...s.p);running=running||s.awake;
          }
          if(running&&!document.hidden&&SchoolRoom.moving)frame=requestAnimationFrame(tick);else prev=0;
        }
        function spring(target,frequency,paint){
          const s={p:[0,0,0],v:[0,0,0],to:[0,0,0],awake:false,paint,frequency};
          springs.push(s);
          function aim(x,y,active){
            if(!SchoolRoom.moving||document.hidden||(target===hero&&!heroVisible))return;
            s.to=[x,y,active];s.awake=true;if(!frame)frame=requestAnimationFrame(tick);
          }
          target.addEventListener('pointermove',e=>{
            if(!SchoolRoom.moving||e.pointerType!=='mouse')return;
            const b=target.getBoundingClientRect();
            aim(2*(e.clientX-b.left)/b.width-1,2*(e.clientY-b.top)/b.height-1,1);
          },{passive:true});
          target.addEventListener('pointerleave',()=>aim(0,0,0));
          target.addEventListener('pointercancel',()=>aim(0,0,0));
          target.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))aim(0,0,1)});
          target.addEventListener('focusout',e=>{if(!target.contains(e.relatedTarget))aim(0,0,0)});
          if(target!==hero){
            target.addEventListener('pointerdown',e=>{if(e.isPrimary)aim(0,0,-.75)},{passive:true});
            target.addEventListener('pointerup',e=>aim(0,0,e.pointerType==='mouse'?1:0),{passive:true});
          }
          return aim;
        }
        const heroAim=spring(hero,22,(x,y)=>{
          figure.style.transform="perspective(1020px) translate3d("+(-14*x)+"px,"+(-9*y)+"px,28px) rotateY("+(-1.6*x)+"deg)";move(light,26*x,12*y);move(canopy,14*x,9*y);
          move(copy,3.7*x,2*y);move(caption,7*x,3*y);
        });
        window.addEventListener('scroll',()=>{if(heroVisible&&SchoolRoom.moving)heroAim(0,Math.min(1,window.scrollY/Math.max(1,hero.offsetHeight)),1)},{passive:true});
        const watch=new IntersectionObserver(entries=>entries.forEach(entry=>{
          if(entry.target===hero){heroVisible=entry.isIntersecting;hero.classList.toggle('offscreen',!heroVisible);if(!heroVisible)rest();return}
          if(!entry.isIntersecting)return;
          const el=entry.target;
          if(SchoolRoom.moving)el.animate([{transform:'translateY(14px)'},{transform:'none'}],{duration:560,easing:'cubic-bezier(.2,.75,.25,1)'});
          watch.unobserve(el);
        }),{threshold:.035});
        watch.observe(hero);
        for(const card of document.querySelectorAll('.lesson-spread')){
          const cover=card.querySelector('.cover-link');
          SchoolPosters.show(cover,card.classList.contains('grade-7')?7:9);
          const rim=document.createElement('span'),beam=document.createElement('i');
          rim.className='light-rim';rim.setAttribute('aria-hidden','true');rim.append(beam);cover.append(rim);
          watch.observe(card);
          spring(card,18,(x,y,z)=>{
            cover.style.transform='perspective(1050px) translateY('+(-6*z).toFixed(2)+'px) rotateX('+(-3.3*y).toFixed(2)+'deg) rotateY('+(4*x).toFixed(2)+'deg) scale('+(1+.011*z).toFixed(4)+')';
            rim.style.opacity=Math.max(0,z).toFixed(3);
            beam.style.transform='translate3d('+(x*24).toFixed(2)+'%,'+(y*23).toFixed(2)+'%,0)';
          });
        }
        function rest(){
          cancelAnimationFrame(frame);frame=prev=0;
          for(const s of springs){s.awake=false;s.to.fill(0);s.v.fill(0);s.p.fill(0);s.paint(0,0,0)}
          if(SchoolRoom.reduced)document.querySelectorAll('.lesson-spread').forEach(el=>el.getAnimations().forEach(a=>a.cancel()));
        }
        window.addEventListener('school:motion',rest);
        window.addEventListener('blur',rest);
        document.addEventListener('visibilitychange',rest);
      }
      function reportError(error) {
        EnglishUI.text($('result-message'), 'The operation could not be confirmed. Check the gradebook and try again.', EduResults.explain(error));
      }

      function readTourProgress(grade) {
        try {
          const raw = localStorage.getItem('edu_v6_tour_progress_v1_g' + grade);
          if (!raw) return 0;
          const p = JSON.parse(raw);
          const stations = Array.isArray(p?.done) ? p.done.filter(Boolean).length : 0;
          return Math.min(4, stations + (p?.bonus ? 1 : 0));
        } catch (_) { return 0; }
      }

      function refreshTourProgressBadges() {
        document.querySelectorAll('[data-grade-progress]').forEach(el => {
          const n = readTourProgress(el.dataset.gradeProgress);
          EnglishUI.text(el, `Progress ${n}/4`, `Tiến độ ${n}/4`);
        });
      }

      function renderResults() {
        refreshTourProgressBadges();
        let results;
        try { results = EduResults.read(); }
        catch (error) {
          for (const id of ['pending-count', 'results-count-pill', 'drawer-badge-count']) $(id).textContent = '—';
          $('results-body').replaceChildren();
          reportError(error);
          return;
        }
        $('pending-count').textContent = String(results.filter(r => !r.synced).length);
        $('results-count-pill').textContent = String(results.length);
        $('drawer-badge-count').textContent = String(results.length);
        const body = $('results-body');
        body.innerHTML = '';
        if (results.length === 0) {
          body.innerHTML = '<tr><td colspan="5" class="card-sub"><span class="bi"><span class="en-line" lang="en">No saved results yet.</span><span class="vi-line" lang="vi">Chưa có bản ghi nào trong phiên lớp học.</span></span></td></tr>';
          return;
        }
        results.slice().reverse().forEach((r) => {
          const tr = document.createElement('tr');
          tr.innerHTML = `
            <td class="mono">${esc(r.ts.replace('T', ' ').slice(0, 16))}</td>
            <td class="mono">${esc(r.code)}</td>
            <td>${EnglishUI.html(catalog.find(c => c.id === r.itemId)?.titleEn || r.itemTitle,r.itemTitle)}</td>
            <td class="mono">${esc(r.score)}</td>
            <td>${EnglishUI.html(r.synced ? 'Reconciled' : 'Saved locally',r.synced ? 'Đã đối soát' : 'Đã lưu cục bộ')}</td>
          `;
          body.appendChild(tr);
        });
      }

      function toggleDrawer(forceOpen) {
        state.drawerOpen = typeof forceOpen === 'boolean' ? forceOpen : !state.drawerOpen;
        const body = $('progress-drawer-body');
        body.hidden = !state.drawerOpen;
        $('btn-drawer-toggle').setAttribute('aria-expanded', String(state.drawerOpen));
        $('btn-drawer-nav').setAttribute('aria-expanded', String(state.drawerOpen));
        if (state.drawerOpen) {
          body.scrollIntoView({ behavior: SchoolRoom.reduced ? 'instant' : 'smooth', block: 'nearest' });
        }
      }

      function downloadFile(filename, content, mime) {
        const blob = new Blob([content], { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }

      function formatTimer(sec) {
        const m = String(Math.floor(sec / 60)).padStart(2, '0');
        const s = String(sec % 60).padStart(2, '0');
        return `${m}:${s}`;
      }

      function updateTimerUI() {
        $('timer-display').textContent = formatTimer(state.timerSec);
        EnglishUI.text($('btn-timer-toggle'), state.timerRunning ? 'Pause' : 'Start', state.timerRunning ? 'Tạm dừng' : 'Bắt đầu');
        $('timer-status-text').textContent = state.timerRunning ? 'Running' : state.timerSec === 0 ? 'Finished' : 'Ready';
        const ratio = state.timerTotal > 0 ? state.timerSec / state.timerTotal : 0;
        const offset = RING_CIRCUMFERENCE * (1 - ratio);
        $('timer-ring').style.strokeDashoffset = offset.toFixed(2);
        $('timer-ring').style.stroke = state.timerSec <= 60 && state.timerRunning ? 'var(--amber)' : 'var(--accent)';
      }

      function initEvents() {
        $('btn-mode').addEventListener('click', () => {
          state.mode = state.mode === 'projector' ? 'selfstudy' : 'projector';
          writeJson(STORAGE_PREFS, { mode: state.mode });
          syncModeUI();
          playTone(440, 0.09);
        });

        $('btn-sound').addEventListener('click', () => {
          state.sound = !state.sound;
          SchoolRoom.setSound(state.sound);
          window.__courtyardMuted = !state.sound;
          window.dispatchEvent(new Event('courtyard:mute'));
          syncModeUI();
          if (state.sound) playTone(523.25, 0.1);
        });

        $('btn-fullscreen').addEventListener('click', () => {
          if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
            document.documentElement.requestFullscreen().catch(() => {});
          } else if (document.fullscreenElement && document.exitFullscreen) {
            document.exitFullscreen().catch(() => {});
          }
        });

        $('btn-drawer-toggle').addEventListener('click', () => toggleDrawer());
        $('btn-drawer-nav').addEventListener('click', () => toggleDrawer(true));

        $('result-form').addEventListener('submit', async e => {
          e.preventDefault();
          const button = e.currentTarget.querySelector('[type=submit]');
          if (button.disabled) return;
          const code = $('r-code').value.trim();
          const item = catalog.find(c => c.id === $('r-item').value);
          const score = Number($('r-score').value);
          if (!code || !item || !Number.isFinite(score) || score < 0 || score > 10) return;
          button.disabled = true;
          try {
            if (!manualAttempt) manualAttempt = { id: EduResults.newId(), ts: new Date().toISOString() };
            await EduResults.save({ ...manualAttempt, code, itemId: item.id, itemTitle: item.title, score, synced: false });
            manualAttempt = null;
            $('r-code').value = '';
            EnglishUI.text($('result-message'), 'Result saved on this device.', 'Đã lưu kết quả trên máy này.');
            playTone(659.25, 0.14);
            renderResults();
          } catch (error) { reportError(error); }
          finally { button.disabled = false; }
        });

        $('btn-export-json').addEventListener('click', () => {
          try {
            downloadFile('gdpt_portal_results.json', JSON.stringify(EduResults.read(), null, 2), 'application/json;charset=utf-8');
          } catch (error) { reportError(error); }
        });

        $('btn-export-csv').addEventListener('click', () => {
          try {
            const header = ['ThoiDiem', 'MaAnDanh', 'MaHocLieu', 'TenHocLieu', 'Diem', 'TrangThai', 'MaLuot'];
            const rows = EduResults.read().map(r => [
              r.ts, r.code, r.itemId, r.itemTitle, r.score, r.synced ? 'DaDongBo' : 'ChoDongBo', r.id
            ].map(v => '"' + String(v).replace(/"/g, '""') + '"').join(','));
            const csv = '\uFEFF' + [header.join(','), ...rows].join('\r\n');
            downloadFile('gdpt_portal_results.csv', csv, 'text/csv;charset=utf-8');
          } catch (error) { reportError(error); }
        });

        $('btn-sync-queue').addEventListener('click', async e => {
          const button = e.currentTarget;
          if (button.disabled) return;
          button.disabled = true;
          try {
            const count = await EduResults.sync();
            EnglishUI.text($('result-message'), count ? `Reconciled ${count} result(s) on this device.` : 'All results have been reconciled.', count ? 'Đã đối soát ' + count + ' lượt trên máy này.' : 'Tất cả lượt đã được đối soát.');
            renderResults();
          } catch (error) { reportError(error); }
          finally { button.disabled = false; }
        });

        window.addEventListener('storage', e => { if (EduResults.watches(e.key)) renderResults(); });
        window.addEventListener('pageshow', renderResults);
        document.addEventListener('visibilitychange', () => { if (!document.hidden) renderResults(); });


        document.querySelectorAll('[data-timer-sec]').forEach((btn) => {
          btn.addEventListener('click', () => {
            clearInterval(state.timerId);
            state.timerRunning = false;
            const sec = Number(btn.getAttribute('data-timer-sec')) || 900;
            state.timerTotal = sec;
            state.timerSec = sec;
            document.querySelectorAll('[data-timer-sec]').forEach((b) => b.classList.remove('is-active'));
            btn.classList.add('is-active');
            updateTimerUI();
            playTone(587.33, 0.08);
          });
        });

        $('btn-timer-toggle').addEventListener('click', () => {
          if (state.timerRunning) {
            clearInterval(state.timerId);
            state.timerRunning = false;
            playTone(440, 0.08);
          } else {
            if (state.timerSec === 0) state.timerSec = state.timerTotal;
            state.timerRunning = true;
            playTone(659.25, 0.1);
            state.timerId = setInterval(() => {
              if (state.timerSec > 0) {
                state.timerSec -= 1;
                updateTimerUI();
              } else {
                clearInterval(state.timerId);
                state.timerRunning = false;
                updateTimerUI();
                playChimeFinish();
              }
            }, 1000);
          }
          updateTimerUI();
        });

        $('btn-timer-reset').addEventListener('click', () => {
          clearInterval(state.timerId);
          state.timerRunning = false;
          state.timerSec = state.timerTotal;
          updateTimerUI();
          playTone(493.88, 0.08);
        });

        document.addEventListener('keydown', (e) => {
          if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.isContentEditable || e.target.closest?.('input, select, textarea')) return;
          if (e.key === 'p' || e.key === 'P') $('btn-mode').click();
          else if (e.key === 'm' || e.key === 'M') $('btn-sound').click();
          else if (e.key === 'f' || e.key === 'F') $('btn-fullscreen').click();
        });
      }

      applyPrefsFromQueryAndStorage();
      renderCatalog();
      syncModeUI();
      updateTimerUI();
      renderResults();
      initHeroMotion();
      initEvents();
    })();
