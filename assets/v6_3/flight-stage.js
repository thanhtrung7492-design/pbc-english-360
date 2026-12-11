/* Perspective projection for the paper aircraft. All geometry is local to the stage. */
(() => {
  "use strict";
  const radians = Math.PI / 180;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  // X runs from the paper's tail to its nose. Z spans the two folded wings.
  const vertices = [
    [1.53, .11, 0], [-1.13, .25, -.91], [-.91, .02, -.14], [-.65, -.35, 0],
    [-.91, .02, .14], [-1.13, .25, .91], [-1.22, .17, -.73], [-1.22, .17, .73],
    [-.99, .085, -.46], [-.99, .085, .46]
  ];
  const panels = [
    { indices: [0, 1, 6, 8], color: [217, 235, 211] },
    { indices: [0, 8, 2], color: [194, 215, 186] },
    { indices: [0, 2, 3], color: [81, 137, 110] },
    { indices: [0, 3, 4], color: [60, 111, 91] },
    { indices: [0, 4, 9], color: [222, 234, 210] },
    { indices: [0, 9, 7, 5], color: [254, 248, 216] }
  ];
  function mixPoint(a, b, fraction) {
    return a.map((v, i) => v + (b[i] - v) * fraction);
  }
  // Ink is painted on the paper surface, so the markings rotate with the folds.
  const markings = [0, 5].map(index => {
    const edge = vertices[index === 0 ? 1 : 5];
    const crease = vertices[index === 0 ? 8 : 9];
    const a = mixPoint(vertices[0], edge, .78);
    const b = mixPoint(vertices[0], crease, .78);
    const c = mixPoint(vertices[0], crease, .82);
    const d = mixPoint(vertices[0], edge, .82);
    return { panel: index, points: [a, b, c, d] };
  });

  window.createFlightStage = function createFlightStage(stage) {
    const canvas = stage.querySelector("canvas");
    const world = stage.querySelector(".flight-world");
    const context = canvas.getContext("2d", { alpha: true });
    const coarse = matchMedia("(pointer: coarse)");
    let width = 0, height = 0, pixelRatio = 1;
    let progress = 0, yaw = -.20, pitch = .10, locked = false, visible = true, pending = 0;
    let pointer = null, dragAxis = "", originX = 0, originY = 0, startYaw = 0, startPitch = 0;
    const motes = Array.from({length: 24}, (_, i) => ({
      x: ((i * 71 + 23) % 113) / 113,
      y: ((i * 29 + 8) % 97) / 97,
      z: .28 + ((i * 19) % 31) / 37
    }));

    function resize() {
      const rect = stage.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      pixelRatio = Math.min(window.devicePixelRatio || 1, coarse.matches ? 1.4 : 2);
      const w = Math.max(1, Math.round(width * pixelRatio));
      const h = Math.max(1, Math.round(height * pixelRatio));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      schedule();
    }

    function fillFace(points, color, line) {
      context.beginPath();
      context.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) context.lineTo(points[i].x, points[i].y);
      context.closePath();
      context.fillStyle = color;
      context.fill();
      if (line) {
        context.lineWidth = .9;
        context.strokeStyle = line;
        context.stroke();
      }
    }

    function drawMotes(amount) {
      const count = coarse.matches ? 7 : motes.length;
      for (let i = 0; i < count; i++) {
        const point = motes[i];
        const x = width * (.04 + point.x * .92) - amount * point.z * width * .08;
        const y = height * (.10 + point.y * .73) + amount * point.z * height * .05;
        const r = .9 + 1.5 * point.z;
        context.fillStyle = i % 3 ? "rgba(170,129,60,.47)" : "rgba(251,252,225,.93)";
        context.beginPath();
        context.arc(x, y, r, 0, Math.PI * 2);
        context.fill();
      }
    }

    function camera() {
      const turn = yaw + progress * .54;
      const lift = pitch + .43 - progress * .16;
      const bank = -.18 - Math.sin(progress * Math.PI) * .12;
      const cy = Math.cos(turn), sy = Math.sin(turn), cx = Math.cos(lift), sx = Math.sin(lift);
      const cz = Math.cos(bank), sz = Math.sin(bank);
      const distance = 4.0 - .98 * progress;
      const focal = Math.min(width * .85, height * 1.55);
      const originX = width * (.58 - .10 * progress);
      const originY = height * (.50 - .06 * progress);
      return ([x, y, z]) => {
        const h = x * cy - z * sy, d = x * sy + z * cy;
        const v = y * cx - d * sx, depth = d * cx + y * sx;
        const perspective = focal / (distance - depth);
        return { x: originX + (h * cz + v * sz) * perspective,
          y: originY + (h * sz - v * cz) * perspective, z: depth, h, v };
      };
    }

    function drawTrail(project) {
      // A single broken line traces the launch path behind the plane.
      const points = [[-2.80,-.45,-.35],[-2.17,.03,-.62],[-1.83,-.63,-.10],[-1.12,-.18,.05]].map(project);
      context.beginPath();
      context.moveTo(points[0].x, points[0].y);
      context.bezierCurveTo(points[1].x, points[1].y, points[2].x, points[2].y, points[3].x, points[3].y);
      context.setLineDash([4, 6]);
      context.lineWidth = 1.2;
      context.strokeStyle = "rgba(43,86,66,.66)";
      context.stroke();
      context.setLineDash([]);
    }

    function render() {
      pending = 0;
      if (!width || !height || !visible || document.hidden) return;
      const turn = yaw * 7 + progress * 9;
      const offset = progress * width * -.075;
      world.style.transform = "translate3d(" + offset.toFixed(2) + "px," +
        (-progress * height * .035).toFixed(2) + "px," + (progress * 110).toFixed(2) + "px) " +
        "rotateX(" + (pitch * 6 - progress * 3).toFixed(2) + "deg) rotateY(" + turn.toFixed(2) + "deg)";
      if (!context) return;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      context.clearRect(0, 0, width, height);
      drawMotes(progress);
      const project = camera();
      const screen = vertices.map(project);
      drawTrail(project);
      if (!coarse.matches) {
        const outline = [0, 5, 7, 3, 6, 1].map(i => ({x: screen[i].x + 8, y: screen[i].y + 14}));
        fillFace(outline, "rgba(37,72,57,.13)");
      }
      const faces = panels.map((panel, index) => {
        const points = panel.indices.map(i => screen[i]);
        return { panel, index, points, depth: points.reduce((sum, p) => sum + p.z, 0) / points.length };
      }).sort((a, b) => a.depth - b.depth);
      for (const face of faces) {
        const [a,b,c] = face.points;
        const normal = (b.h-a.h)*(c.v-a.v) - (b.v-a.v)*(c.h-a.h);
        const light = normal < 0 ? .93 : 1;
        const rgb = face.panel.color.map(v => Math.round(v * light));
        fillFace(face.points, "rgb(" + rgb.join(",") + ")", "#688576");
        const mark = markings.find(row => row.panel === face.index);
        if (mark) fillFace(mark.points.map(project), "#bb8b42");
      }
    }

    function schedule() {
      if (!pending && visible && !document.hidden) pending = requestAnimationFrame(render);
    }
    function release() {
      if (pointer !== null && stage.hasPointerCapture?.(pointer)) stage.releasePointerCapture(pointer);
      pointer = null;
      dragAxis = "";
      stage.classList.remove("dragging");
    }
    stage.addEventListener("pointerdown", event => {
      if (locked || pointer !== null || !event.isPrimary || event.button !== 0) return;
      pointer = event.pointerId;
      originX = event.clientX; originY = event.clientY;
      startYaw = yaw; startPitch = pitch;
      dragAxis = "";
    });
    stage.addEventListener("pointermove", event => {
      if (locked || pointer !== event.pointerId) return;
      const dx = event.clientX - originX, dy = event.clientY - originY;
      if (!dragAxis && Math.max(Math.abs(dx), Math.abs(dy)) > 5) {
        dragAxis = Math.abs(dx) >= Math.abs(dy) ? "rotate" : "scroll";
        if (dragAxis === "rotate") {
          stage.setPointerCapture(event.pointerId);
          stage.classList.add("dragging");
        }
      }
      if (dragAxis !== "rotate") return;
      yaw = startYaw + 3.7 * dx / Math.max(160, width);
      pitch = clamp(startPitch - 2.4 * dy / Math.max(150, height), -.84, .86);
      schedule();
    });
    for (const type of ["pointerup","pointercancel","lostpointercapture"]) {
      window.addEventListener(type, event => { if (event.pointerId === pointer) release(); }, { passive: true });
    }
    stage.addEventListener("keydown", event => {
      if (locked || !["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home"].includes(event.key)) return;
      event.preventDefault();
      if (event.key === "Home") { yaw = -.20; pitch = .10; }
      if (event.key === "ArrowLeft") yaw -= 12 * radians;
      if (event.key === "ArrowRight") yaw += 12 * radians;
      if (event.key === "ArrowUp") pitch = clamp(pitch + .16, -.84, .86);
      if (event.key === "ArrowDown") pitch = clamp(pitch - .16, -.84, .86);
      schedule();
    });

    if ("ResizeObserver" in window) new ResizeObserver(resize).observe(stage);
    else window.addEventListener("resize", resize, {passive: true});
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
      else { cancelAnimationFrame(pending); pending = 0; release(); }
    }).observe(stage);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) { cancelAnimationFrame(pending); pending = 0; release(); }
      else schedule();
    });
    coarse.addEventListener("change", resize);
    resize();
    return {
      travel(value) {
        if (locked || value === progress) return;
        progress = clamp(value, 0, 1);
        schedule();
      },
      pause(value) {
        locked = value;
        if (value) release();
      }
    };
  };
})();
