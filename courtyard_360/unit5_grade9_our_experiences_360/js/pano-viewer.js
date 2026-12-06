(function () {
  'use strict';
  const rad = Math.PI / 180;
  const viewer = document.getElementById('viewer');
  const surface = document.getElementById('viewSurface');
  const stack = document.getElementById('layers');
  const pins = document.getElementById('pins');
  const activity = document.getElementById('activity');
  const tourBtn = document.getElementById('tourBtn');
  const lightButtons = Array.from(viewer.querySelectorAll('[data-light]'));
  const sceneData = window.__PANORAMAS__;
  const course = window.__SCENARIO__;
  const reduced = () => Boolean(window.SchoolRoom && window.SchoolRoom.reduced);
  const gate = { name: 'Enter the classroom', yaw: sceneData.campus.gateYaw, pitch: sceneData.campus.gatePitch };
  const scenes = {};
  const sceneButtons = Array.from(viewer.querySelectorAll('[data-view]'));

  let active = null;
  let wanted = 'campus';
  let generation = 0;
  let selected = 0;
  let raf = 0;
  let drag = null;
  let completed = [false, false, false];
  let lightMode = 'morning';
  let tourTween = null;
  let tourDone = false;
  let isZooming = false;

  const LIGHT_PRESETS = {
    morning: { tint: 0xfef3c7, beamColor: '#fffbeb', beamAlpha: 0.14, dustColor: 0xfde68a, exposure: 1.04 },
    noon: { tint: 0xffffff, beamColor: '#e0f2fe', beamAlpha: 0.08, dustColor: 0xe0f2fe, exposure: 1.08 },
    golden: { tint: 0xfdba74, beamColor: '#fed7aa', beamAlpha: 0.22, dustColor: 0xfbbf24, exposure: 1.00 }
  };

  function imageFrom(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      const inlineMap = window.__INLINE_TEXTURES__;
      image.src = (inlineMap && inlineMap[src]) ? inlineMap[src] : src;
    });
  }

  function makeBeamMaterial(preset) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(preset.beamColor) },
        uOpacity: { value: preset.beamAlpha },
        uTime: { value: 0 }
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'varying vec2 vUv; uniform vec3 uColor; uniform float uOpacity; uniform float uTime;',
        'void main(){',
        '  float shaft = smoothstep(0.0, 0.45, vUv.x) * (1.0 - smoothstep(0.55, 1.0, vUv.x));',
        '  float fadeY = smoothstep(0.0, 0.25, vUv.y) * pow(vUv.y, 0.85);',
        '  float pulse = 0.88 + 0.12 * sin(uTime * 0.9 + vUv.x * 4.0);',
        '  gl_FragColor = vec4(uColor, shaft * fadeY * uOpacity * pulse);',
        '}'
      ].join('\n'),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
  }

  function buildCylinder3D(scene, img) {
    const canvas = document.createElement('canvas');
    canvas.className = 'pano3d';
    const fallbackImg = document.createElement('img');
    fallbackImg.className = 'scenePhotoFallback';
    fallbackImg.src = img.src;
    fallbackImg.alt = scene.spec.alt || '';
    fallbackImg.draggable = false;
    fallbackImg.setAttribute('aria-hidden', 'true');

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, reduced() ? 1 : 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = LIGHT_PRESETS[lightMode].exposure;

    const threeScene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(54, 16 / 9, 0.1, 100);
    camera.rotation.order = 'YXZ';

    const R = 12;
    const arcRad = (scene.spec.arcDeg || 205) * rad;
    const thetaStart = Math.PI - arcRad / 2;
    const H = R * arcRad * (img.naturalHeight / Math.max(1, img.naturalWidth));

    const tex = new THREE.Texture(img);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.x = -1;
    tex.offset.x = 1;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;

    const cylGeo = new THREE.CylinderGeometry(R, R, H, 96, 1, true, thetaStart, arcRad);
    const cylMat = new THREE.MeshBasicMaterial({
      map: tex,
      side: THREE.BackSide,
      color: new THREE.Color(LIGHT_PRESETS[lightMode].tint)
    });
    const cylMesh = new THREE.Mesh(cylGeo, cylMat);
    threeScene.add(cylMesh);

    const beamMat = makeBeamMaterial(LIGHT_PRESETS[lightMode]);
    const beamMesh = new THREE.Mesh(new THREE.PlaneGeometry(9, H * 1.1), beamMat);
    beamMesh.position.set(2.5, 0.4, -R * 0.72);
    beamMesh.rotation.z = -0.28;
    beamMesh.rotation.y = -0.22;
    threeScene.add(beamMesh);

    const dustCount = 85;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const a = thetaStart + Math.random() * arcRad;
      const dist = R * (0.45 + Math.random() * 0.42);
      dustPos[i * 3] = dist * Math.sin(a);
      dustPos[i * 3 + 1] = (Math.random() - 0.5) * H * 0.8;
      dustPos[i * 3 + 2] = dist * Math.cos(a);
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: LIGHT_PRESETS[lightMode].dustColor,
      size: 0.085,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const dust = new THREE.Points(dustGeo, dustMat);
    threeScene.add(dust);

    const clock = new THREE.Clock();
    const tmpVec = new THREE.Vector3();

    scene.layer.replaceChildren(fallbackImg, canvas);
    if (scene.key === 'lesson') {
      const board = document.createElement('button');
      board.type = 'button';
      board.setAttribute('aria-controls', 'activity');
      const boardStation = course.stops.findIndex((stop) => stop.id === course.wallId);
      board.setAttribute('aria-label', 'Open the chalkboard · ' + course.stops[boardStation].name);
      board.onclick = () => window.CourtyardLesson.open(boardStation, true);
      board.className = 'classroom-3d-board';
      const isG7 = Number(course.grade) === 7;
      const enSub = isG7
        ? 'How much / How many · Could I have…, please?'
        : 'Have you ever…? · Present Perfect · Since / For';
      const viSub = isG7
        ? 'Lượng từ & gọi món lịch sự tại gian hàng'
        : 'Thì Hiện tại hoàn thành & chia sẻ trải nghiệm';
      board.innerHTML =
        '<span class="board-tag">' + EnglishUI.html('Open chalkboard ↗', 'Mở bảng học') + '</span>' +
        '<strong>' + EnglishUI.escape(course.stops[boardStation].name) + '</strong>' +
        '<span class="board-sub">' + EnglishUI.html(enSub, viSub) + '</span>';
      scene.layer.append(board);
      scene.board = board;
    }

    scene.renderer = 'webgl';
    scene.cyl = { R, H, arcRad, thetaStart, renderer, threeScene, camera, cylMat, beamMat, dustMat, dust, clock, tmpVec, canvas };

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      flat(scene);
      if (active === scene) {
        viewer.dataset.renderer = scene.renderer;
        request();
      }
    });

    scene.applyLight = (mode) => {
      const p = LIGHT_PRESETS[mode] || LIGHT_PRESETS.morning;
      renderer.toneMappingExposure = p.exposure;
      cylMat.color.setHex(p.tint);
      beamMat.uniforms.uColor.value.set(p.beamColor);
      beamMat.uniforms.uOpacity.value = p.beamAlpha;
      dustMat.color.setHex(p.dustColor);
      request();
    };

    scene.projectPoint = (u, v, w, h) => {
      const phi = thetaStart + (1 - u) * arcRad;
      tmpVec.set(R * Math.sin(phi), (0.5 - v) * H, R * Math.cos(phi));
      tmpVec.project(camera);
      return {
        x: (tmpVec.x * 0.5 + 0.5) * w,
        y: (-tmpVec.y * 0.5 + 0.5) * h,
        behind: tmpVec.z > 1
      };
    };

    scene.draw3D = (w, h) => {
      const ratio = Math.min(window.devicePixelRatio || 1, reduced() ? 1 : 2);
      renderer.setPixelRatio(ratio);
      if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
        renderer.setSize(w, h, false);
      }
      const aspect = w / Math.max(1, h);
      const vFov = H <= 0 ? 52 : Math.min(54, Math.max(32, (2 * Math.atan((H * 0.44) / R)) / rad));
      if (!isZooming) {
        camera.fov = vFov;
      }
      camera.aspect = aspect;
      camera.updateProjectionMatrix();

      const hFov = 2 * Math.atan(Math.tan((camera.fov * rad) / 2) * aspect);
      const halfArcFrac = Math.min(0.42, (hFov * 0.48) / arcRad);
      const boundU = (val) => Math.max(halfArcFrac, Math.min(1 - halfArcFrac, val));
      const boundV = (val) => Math.max(0.42, Math.min(0.58, val));

      scene.toX = boundU(scene.toX);
      scene.toY = boundV(scene.toY);
      const mix = reduced() || tourTween ? 1 : 0.24;
      scene.x = boundU(scene.x + (scene.toX - scene.x) * mix);
      scene.y = boundV(scene.y + (scene.toY - scene.y) * mix);

      camera.rotation.y = -(scene.x - 0.5) * arcRad;
      camera.rotation.x = -(scene.y - 0.5) * 0.42;

      const fbScale = Math.max(w / Math.max(1, img.naturalWidth), h / Math.max(1, img.naturalHeight));
      const fbW = img.naturalWidth * fbScale;
      const fbH = img.naturalHeight * fbScale;
      const fbLeft = Math.min(0, Math.max(w - fbW, w / 2 - scene.x * fbW));
      const fbTop = Math.min(0, Math.max(h - fbH, h / 2 - scene.y * fbH));
      fallbackImg.style.width = fbW + 'px';
      fallbackImg.style.height = fbH + 'px';
      fallbackImg.style.transform = 'translate3d(' + fbLeft.toFixed(1) + 'px,' + fbTop.toFixed(1) + 'px,0)';

      const t = clock.getElapsedTime();
      beamMat.uniforms.uTime.value = t;
      dust.rotation.y = Math.sin(t * 0.12) * 0.03;
      dust.position.y = Math.sin(t * 0.35) * 0.08;

      renderer.render(threeScene, camera);

      if (scene.board) {
        const bp = scene.spec.boardPoint || [0.745, 0.44];
        const pt = scene.projectPoint(bp[0], bp[1], w, h);
        const ry = Math.max(-14, Math.min(10, (scene.x - bp[0]) * 42));
        scene.board.hidden = pt.behind || pt.x < -120 || pt.x > w + 120;
        scene.board.style.left = pt.x + 'px';
        scene.board.style.top = pt.y + 'px';
        scene.board.style.transform = reduced()
          ? 'translate(-50%,-50%)'
          : `translate(-50%,-50%) perspective(900px) rotateY(${ry.toFixed(2)}deg) rotateX(1.5deg)`;
      }

      scene.stops.forEach((stop, i) => {
        const pin = pins.children[i];
        if (!pin || !stop.point) return;
        const pt = scene.projectPoint(stop.point[0], stop.point[1], w, h);
        pin.hidden = pt.behind || pt.x < 26 || pt.x > w - 26 || pt.y < 26 || pt.y > h - 26;
        pin.style.setProperty('--pin-left', pt.x + 'px');
        pin.style.setProperty('--pin-right', (w - pt.x) + 'px');
        pin.style.left = pt.x + 'px';
        pin.style.top = pt.y + 'px';
      });

      if (!reduced() || Math.abs(scene.toX - scene.x) + Math.abs(scene.toY - scene.y) > 0.0005) {
        request();
      }
    };
  }

  function flat(scene) {
    scene.layer.replaceChildren();
    scene.layer.style.background = 'center / cover url("' + scene.spec.file + '")';
    scene.renderer = 'poster';
    scene.draw = () => {};
  }

  function drawPhotograph(scene, w, h) {
    const photo = scene.image;
    const scale = Math.max(w * (scene.spec.minWidth || 1) / photo.naturalWidth, h / photo.naturalHeight);
    const width = photo.naturalWidth * scale;
    const height = photo.naturalHeight * scale;
    const halfX = w / (2 * width);
    const halfY = h / (2 * height);
    const bound = (value, half) => Math.max(half, Math.min(1 - half, value));
    scene.toX = bound(scene.toX, halfX);
    scene.toY = bound(scene.toY, halfY);
    const mix = reduced() ? 1 : 0.32;
    scene.x = bound(scene.x + (scene.toX - scene.x) * mix, halfX);
    scene.y = bound(scene.y + (scene.toY - scene.y) * mix, halfY);
    const left = w / 2 - scene.x * width;
    const top = h / 2 - scene.y * height;
    photo.style.width = width + 'px';
    photo.style.transform = 'translate3d(' + left + 'px,' + top + 'px,0)';
    scene.photoWidth = width;
    scene.photoHeight = height;
    if (scene.board) {
      const bp = scene.spec.boardPoint || [0.745, 0.44];
      const bx = left + bp[0] * width;
      const by = Math.max(76, Math.min(h - 110, top + bp[1] * height));
      scene.board.hidden = bx < -140 || bx > w + 140;
      scene.board.style.left = bx + 'px';
      scene.board.style.top = by + 'px';
      scene.board.style.transform = 'translate(-50%,-50%)';
    }
    scene.stops.forEach((stop, i) => {
      const pin = pins.children[i];
      const x = left + stop.point[0] * width;
      const y = top + stop.point[1] * height;
      pin.hidden = x < 26 || x > w - 26 || y < 26 || y > h - 26;
      pin.style.setProperty('--pin-left', x + 'px');
      pin.style.setProperty('--pin-right', (w - x) + 'px');
      pin.style.left = x + 'px';
      pin.style.top = y + 'px';
    });
    if (Math.abs(scene.toX - scene.x) * width + Math.abs(scene.toY - scene.y) * height > 0.15) request();
  }

  function initialise(scene) {
    if (scene.ready) return scene.ready;
    scene.ready = (async () => {
      try {
        const img = await imageFrom(scene.spec.file);
        await img.decode();
        if (scene.spec.projection === 'cylinder3d' && typeof window.THREE !== 'undefined') {
          try {
            buildCylinder3D(scene, img);
            return scene;
          } catch (_) {
            // Fallback gracefully to 2D photograph if WebGL fails
          }
        }
        img.className = 'scenePhoto';
        img.alt = scene.spec.alt;
        img.draggable = false;
        scene.layer.replaceChildren(img);
        scene.image = img;
        scene.renderer = 'photograph';
      } catch (_) {
        flat(scene);
      }
      return scene;
    })();
    return scene.ready;
  }

  for (const key of ['campus', 'lesson']) {
    const layer = document.createElement('div');
    layer.className = 'panoLayer';
    layer.setAttribute('aria-hidden', 'true');
    layer.inert = true;
    stack.append(layer);
    const spec = sceneData[key];
    const yaw = (spec.startYaw || 0) * rad;
    const [x, y] = spec.start || [0.5, 0.5];
    const entries = key === 'campus' ? [{ id: 'entry', ...gate }] : course.stops;
    const stops = entries.map((p) => ({ ...p, point: spec.points[p.id] }));
    scenes[key] = { key, spec, layer, stops, x, y, toX: x, toY: y, yaw, pitch: 0, targetYaw: yaw, targetPitch: 0, draw: () => {} };
  }

  function stopTour(showReplay) {
    if (tourTween) {
      tourTween.kill();
      tourTween = null;
    }
    tourDone = true;
    if (tourBtn) {
      tourBtn.hidden = active?.key !== 'campus';
      tourBtn.textContent = showReplay === false ? 'Skip Tour' : 'Replay Tour';
    }
  }

  function startDirectorTour(scene) {
    if (!scene || scene.key !== 'campus' || reduced() || typeof window.gsap === 'undefined') {
      if (tourBtn) tourBtn.hidden = true;
      return;
    }
    const from = scene.spec.tourFrom || [0.28, 0.50];
    const to = scene.spec.tourTo || scene.spec.start || [0.55, 0.52];
    scene.x = from[0];
    scene.y = from[1];
    scene.toX = from[0];
    scene.toY = from[1];
    tourDone = false;
    if (tourBtn) {
      tourBtn.hidden = false;
      tourBtn.textContent = 'Skip Tour';
    }
    if (tourTween) tourTween.kill();
    tourTween = gsap.to(scene, {
      toX: to[0],
      toY: to[1],
      x: to[0],
      y: to[1],
      duration: 2.5,
      ease: 'power2.inOut',
      onUpdate: () => request(),
      onComplete: () => stopTour(true)
    });
  }

  function setCompleted(values) {
    completed = values.slice();
    if (active?.key !== 'lesson') return;
    [...pins.children].forEach((b, i) => {
      b.classList.toggle('completed', !!completed[i]);
      b.querySelector('.pinDot').textContent = completed[i] ? '✓' : String(i + 1).padStart(2, '0');
      b.setAttribute('aria-label', 'Station ' + (i + 1) + ' · ' + active.stops[i].name + (completed[i] ? ' · Complete' : ''));
    });
  }

  function enterClassroomWithZoom() {
    if (isZooming) return;
    const campusScene = scenes.campus;
    const entryPt = campusScene.spec.points.entry || [0.59, 0.57];
    stopTour(true);
    if (!campusScene.cyl || reduced() || typeof window.gsap === 'undefined') {
      activate('lesson', true);
      return;
    }
    isZooming = true;
    const cam = campusScene.cyl.camera;
    const baseFov = cam.fov;
    gsap.timeline({
      onUpdate: () => request(),
      onComplete: () => {
        isZooming = false;
        cam.fov = baseFov;
        cam.updateProjectionMatrix();
        activate('lesson', true);
      }
    })
      .to(campusScene, {
        toX: entryPt[0],
        toY: entryPt[1],
        x: entryPt[0],
        y: entryPt[1],
        duration: 0.58,
        ease: 'power2.inOut'
      }, 0)
      .to(cam, {
        fov: 26,
        duration: 0.62,
        ease: 'power3.in'
      }, 0);
  }

  function makePins(scene) {
    pins.replaceChildren();
    scene.stops.forEach((stop, i) => {
      const b = document.createElement('button');
      const dot = document.createElement('span');
      const label = document.createElement('span');
      const entry = scene.key === 'campus';
      b.className = 'pin' + (entry ? ' entryPin' : selected === i ? ' on' : '');
      dot.className = 'pinDot';
      dot.textContent = entry ? '→' : String(i + 1).padStart(2, '0');
      label.className = 'pinLabel';
      label.textContent = stop.name;
      b.setAttribute('aria-label', entry ? 'Enter the classroom' : 'Open station ' + (i + 1) + ' · ' + stop.name);
      b.append(dot, label);
      pins.append(b);
      b.onclick = () => {
        if (entry) enterClassroomWithZoom();
        else window.CourtyardLesson.open(i, true);
      };
    });
    setCompleted(completed);
  }

  function setLessonVisible(visible) {
    activity.hidden = !visible;
    if (!visible) {
      const media = activity.querySelector('audio, video');
      if (media) media.pause();
      const toggle = activity.querySelector('.clockActions .action');
      if (toggle?.dataset.mode === 'pause') toggle.click();
    }
  }

  async function activate(key, focus) {
    const token = ++generation;
    wanted = key;
    stopTour(true);
    setLessonVisible(key === 'lesson');
    sceneButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === key)));
    viewer.setAttribute('aria-busy', 'true');
    const next = await initialise(scenes[key]);
    if (token !== generation) return;
    const before = active;
    active = next;
    if (before && before !== next) {
      viewer.dataset.crossing = key;
      const door = pins.querySelector('.entryPin');
      if (door) {
        before.layer.style.setProperty('--door-x', door.style.left);
        before.layer.style.setProperty('--door-y', door.style.top);
      }
      before.layer.inert = true;
      before.layer.setAttribute('aria-hidden', 'true');
      SchoolRoom.cue('bell', key === 'lesson' ? 0.18 : -0.18);
    }
    next.layer.inert = false;
    next.layer.removeAttribute('aria-hidden');
    if (before !== next) {
      if (before) {
        before.layer.classList.remove('current');
        before.layer.classList.add('outgoing');
        const oldLayer = before.layer;
        setTimeout(() => {
          if (oldLayer.classList.contains('outgoing') && active !== before) oldLayer.classList.remove('outgoing');
        }, 520);
      }
      next.layer.classList.remove('outgoing');
      next.layer.getBoundingClientRect();
      makePins(next);
    }
    if (next.applyLight) next.applyLight(lightMode);
    viewer.dataset.scene = key;
    viewer.dataset.renderer = next.renderer;
    const campus = key === 'campus';
    const title = campus ? 'School courtyard' : 'Classroom';
    viewer.setAttribute('aria-label', title);
    EnglishUI.text(viewer.querySelector('.sceneName'), title, campus ? 'Sân trường' : 'Phòng học');
    EnglishUI.text(
      document.getElementById('sceneHint'),
      campus ? 'Drag to explore · enter at the classroom doorway.' : 'Touch the chalkboard or a 3D station badge.',
      campus ? 'Kéo để ngắm sân trường · bấm vào cửa lớp để bước vào.' : 'Chạm vào bảng xanh hoặc huy hiệu trạm học.'
    );
    if (tourBtn) tourBtn.hidden = !campus;
    if (campus && !before && !tourDone) {
      startDirectorTour(next);
    }
    frame();
    next.layer.classList.add('current');
    viewer.setAttribute('aria-busy', 'false');
    if (focus) surface.focus({ preventScroll: true });
    if (key === 'campus') initialise(scenes.lesson);
  }

  function frame() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    const s = active;
    if (!s || document.hidden) return;
    const w = surface.clientWidth;
    const h = surface.clientHeight;
    if (!w || !h) return;
    if (s.draw3D) { s.draw3D(w, h); return; }
    if (s.image) { drawPhotograph(s, w, h); }
  }

  function request() {
    if (!raf && !document.hidden) raf = requestAnimationFrame(frame);
  }

  window.addEventListener('school:motion', () => {
    cancelAnimationFrame(raf);
    raf = 0;
    if (!document.hidden) request();
  });

  function shift(dx, dy) {
    if (!active) return;
    stopTour(true);
    if (active.draw3D) {
      active.toX += dx * 0.28;
      active.toY -= dy * 0.14;
      request();
      return;
    }
    if (active.image) {
      const factor = surface.clientWidth / 1.6;
      active.toX += dx * factor / active.photoWidth;
      active.toY -= dy * factor / active.photoHeight;
      request();
    }
  }

  function select(index, focus) {
    selected = index;
    if (focus) {
      const scene = scenes.lesson;
      const stop = scene.stops[index];
      if (stop.point) {
        [scene.toX, scene.toY] = stop.point;
        request();
      }
      if (wanted !== 'lesson') activate('lesson', false);
    }
    if (active === scenes.lesson) Array.from(pins.children).forEach((b, i) => b.classList.toggle('on', i === index));
  }

  surface.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || drag || e.target.closest('button')) return;
    stopTour(true);
    SchoolRoom.resetLook();
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, vx: 0, vy: 0 };
    surface.setPointerCapture(e.pointerId);
    surface.classList.add('dragging');
  });

  surface.addEventListener('pointermove', (e) => {
    if (!drag && SchoolRoom.moving && e.pointerType !== 'touch') {
      const rect = surface.getBoundingClientRect();
      if (rect.width && rect.height) {
        SchoolRoom.aim(2 * (e.clientX - rect.left) / rect.width - 1, 2 * (e.clientY - rect.top) / rect.height - 1);
      }
    }
    if (!drag || drag.id !== e.pointerId) return;
    const k = 1.6 / surface.clientWidth;
    const dx = (drag.x - e.clientX) * k;
    const dy = (e.clientY - drag.y) * k;
    const dt = Math.max(8, e.timeStamp - drag.t);
    drag.vx = 0.5 * drag.vx + 0.5 * dx / dt;
    drag.vy = 0.5 * drag.vy + 0.5 * dy / dt;
    shift(dx, dy);
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.t = e.timeStamp;
  });

  surface.addEventListener('pointerleave', () => {
    if (!drag) SchoolRoom.resetLook();
  });

  function release(e) {
    if (drag && drag.id === e.pointerId) {
      if (e.type === 'pointerup' && !reduced() && e.timeStamp - drag.t < 90) {
        const glide = (v) => Math.max(-0.17, Math.min(0.17, v * 70));
        shift(glide(drag.vx), glide(drag.vy));
      }
      drag = null;
      surface.classList.remove('dragging');
    }
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) surface.addEventListener(event, release);

  surface.addEventListener('keydown', (e) => {
    const delta = { ArrowLeft: [-0.16, 0], ArrowRight: [0.16, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] }[e.key];
    if (delta) {
      e.preventDefault();
      shift(...delta);
    }
    if (active && (e.key === 'Home' || e.key === 'End')) {
      e.preventDefault();
      stopTour(true);
      [active.toX, active.toY] = e.key === 'Home' ? active.spec.start : [0.85, active.spec.start[1]];
      request();
    }
  });

  document.getElementById('turnLeft').onclick = () => shift(-0.29, 0);
  document.getElementById('turnRight').onclick = () => shift(0.29, 0);

  if (tourBtn) {
    tourBtn.onclick = () => {
      if (tourTween) {
        stopTour(true);
      } else if (active?.key === 'campus') {
        startDirectorTour(active);
      }
    };
  }

  lightButtons.forEach((btn) => {
    btn.onclick = () => {
      lightMode = btn.dataset.light || 'morning';
      lightButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      const mapLight = { morning: 'clear', noon: 'soft', golden: 'gold' };
      document.documentElement.dataset.light = mapLight[lightMode] || 'clear';
      if (active?.applyLight) active.applyLight(lightMode);
    };
  });

  function expand(on) {
    viewer.classList.toggle('large', on);
    document.body.style.overflow = on ? 'hidden' : '';
    const b = document.getElementById('expand');
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', on ? 'Exit expanded view' : 'Expand panorama');
    request();
  }
  document.getElementById('expand').onclick = () => expand(!viewer.classList.contains('large'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && viewer.classList.contains('large')) expand(false);
  });
  sceneButtons.forEach((b) => (b.onclick = () => activate(b.dataset.view, false)));
  window.Pano = { select, setCompleted, collapse: () => expand(false) };
  if (window.ResizeObserver) new ResizeObserver(request).observe(surface);
  window.addEventListener('resize', request);
  activate('campus', false);
})();
