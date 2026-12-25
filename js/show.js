/* Binacore — the feature showcase, the films with their curves, the material explorer.
   Every curve here is drawn from numbers in js/data.js: the cyclic response of the library's materials, computed
   by OpenSees through Binacore Desktop's own material test, and the two runs of the films. Nothing is sketched. */
(function () {
  'use strict';
  var D = window.BinaData;
  if (!D || !document.querySelector) return;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var still = /[?&]still\b/.test(location.search), calm = reduced || still;
  var MONO = '"JetBrains Mono", ui-monospace, monospace', SANS = '"Instrument Sans", system-ui, sans-serif';
  var LINE = '#EAF4FC', DIM = 'rgba(190, 215, 236, .3)', AXIS = 'rgba(160, 200, 235, .2)', TEXT = 'rgba(214, 229, 241, .78)', AMBER = '#FFB813';
  function all(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ease(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function fit(c) {                                                  // the canvas at the pixels of its box
    var k = Math.min(window.devicePixelRatio || 1, 2), r = c.getBoundingClientRect(), w = Math.round(r.width * k), h = Math.round(r.height * k);
    if (w && h && (c.width !== w || c.height !== h)) { c.width = w; c.height = h; }
    return k;
  }
  function seen(el, on) {                                            // on(true / false) as the element enters and leaves the screen
    if (!('IntersectionObserver' in window)) { on(true); return; }
    new IntersectionObserver(function (en) { on(en.some(function (x) { return x.isIntersecting; })); }, { threshold: 0.12 }).observe(el);
  }

  // ---- the materials: points and the length along each curve ----
  var G = D.curves.groups, AX = D.curves.axes || {};
  var MATS = D.curves.materials.map(function (m) {
    var n = m.p.length / 2, x = new Float32Array(n), y = new Float32Array(n), s = new Float32Array(n), i;
    for (i = 0; i < n; i++) { x[i] = m.p[2 * i] / 1000; y[i] = m.p[2 * i + 1] / 1000; s[i] = i ? s[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]) : 0; }
    return { name: m.n, g: m.g, n: n, x: x, y: y, s: s, len: s[n - 1] || 1, axes: AX[m.g] || ['strain', 'stress'] };
  });
  // the curve of one material inside a box, drawn up to the fraction f of its length; the head gets a dot
  function loop(ctx, m, bx, by, bw, bh, f, k, o) {
    o = o || {};
    var cx = bx + bw / 2, cy = by + bh / 2, sx = bw / 2, sy = -bh / 2, i, to = f * m.len, hx, hy;
    ctx.lineWidth = k; ctx.strokeStyle = AXIS; ctx.beginPath(); ctx.moveTo(bx, cy); ctx.lineTo(bx + bw, cy); ctx.moveTo(cx, by); ctx.lineTo(cx, by + bh); ctx.stroke();
    if (f <= 0) return;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = o.colour || LINE; ctx.lineWidth = (o.width || 1.6) * k;
    ctx.shadowColor = 'rgba(90, 170, 255, .75)'; ctx.shadowBlur = (o.glow === undefined ? 9 : o.glow) * k;
    ctx.beginPath(); ctx.moveTo(hx = cx + m.x[0] * sx, hy = cy + m.y[0] * sy);
    for (i = 1; i < m.n; i++) {
      if (m.s[i] <= to) { ctx.lineTo(hx = cx + m.x[i] * sx, hy = cy + m.y[i] * sy); continue; }
      var u = (to - m.s[i - 1]) / ((m.s[i] - m.s[i - 1]) || 1);
      ctx.lineTo(hx = cx + (m.x[i - 1] + (m.x[i] - m.x[i - 1]) * u) * sx, hy = cy + (m.y[i - 1] + (m.y[i] - m.y[i - 1]) * u) * sy); break;
    }
    ctx.stroke(); ctx.shadowBlur = 0;
    if (f < 1) { ctx.fillStyle = AMBER; ctx.beginPath(); ctx.arc(hx, hy, 3.2 * k, 0, 6.2832); ctx.fill(); }
  }

  // ---- the wall of loops: nine materials at a time, each tracing its own response, then making room for the next ----
  var FIRST = ['Steel02', 'Concrete02', 'Pinching4', 'PySimple1', 'ViscousDamper', 'ModIMKPeakOriented', 'SelfCentering', 'ReinforcingSteel', 'BoucWen',
    'ConcreteCM', 'Hysteretic', 'TzSimple1', 'BilinearOilDamper', 'ModIMKPinching', 'Cast', 'ElasticPPGap', 'Dodd_Restrepo', 'HyperbolicGapMaterial'];
  var ORDER = FIRST.map(function (n) { return MATS.filter(function (m) { return m.name === n; })[0]; }).filter(Boolean);
  MATS.forEach(function (m) { if (ORDER.indexOf(m) < 0) ORDER.push(m); });
  function wall(c) {
    var ctx = c.getContext('2d'), on = false, raf = 0, t0 = performance.now(), T = 7.2;
    function draw(now) {
      var k = fit(c), w = c.width, h = c.height, cols = w / k < 430 ? 2 : 3, rows = h / k < 300 ? 2 : 3, cw = w / cols, ch = h / rows, i, n = cols * rows;
      var time = calm ? 0 : (now - t0) / 1000;
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(160, 200, 235, .1)'; ctx.lineWidth = k; ctx.beginPath();
      for (i = 1; i < cols; i++) { ctx.moveTo(Math.round(i * cw) + 0.5, 0); ctx.lineTo(Math.round(i * cw) + 0.5, h); }
      for (i = 1; i < rows; i++) { ctx.moveTo(0, Math.round(i * ch) + 0.5); ctx.lineTo(w, Math.round(i * ch) + 0.5); }
      ctx.stroke();
      for (i = 0; i < n; i++) {
        var local = time + T - i * (T / n), turn = Math.floor(local / T), f = (local % T) / T, m = ORDER[(i + turn * n) % ORDER.length];
        var x = (i % cols) * cw, y = Math.floor(i / cols) * ch, pad = Math.min(cw, ch) * 0.16, top = 30 * k;
        var a = calm ? 1 : ease(f / 0.06) * (1 - ease((f - 0.93) / 0.07)), drawn = calm ? 1 : ease(f / 0.6);
        ctx.globalAlpha = a;
        loop(ctx, m, x + pad, y + top + pad * 0.3, cw - 2 * pad, ch - top - pad * 1.1, drawn, k, { glow: 7 });
        ctx.fillStyle = TEXT; ctx.font = '500 ' + Math.round(11.5 * k) + 'px ' + MONO; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
        ctx.fillText(m.name, x + 14 * k, y + 13 * k);
        ctx.globalAlpha = 1;
      }
    }
    function tick(now) { if (!on) return; draw(now); raf = requestAnimationFrame(tick); }
    c._run = function (go) { go = go && !calm; if (go === on) { if (!go) draw(performance.now()); return; } on = go; cancelAnimationFrame(raf); if (on) raf = requestAnimationFrame(tick); else draw(performance.now()); };
    draw(performance.now());
  }

  // ---- the curves beside a film: drawn from the run of the film, at the moment the film shows ----
  var TO_PEAK = false, RUN = D.run, TH0 = 0.54, THK = 0.8, PUSH_FPS = 16;             // the film: 2.0 s to 7.56 s of the motion at 0.8 x; sixteen steps a second
  function fmt(v, d) { return (v < 0 ? '−' : '') + Math.abs(v).toFixed(d); }
  function kn(v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function label(ctx, text, x, y, k, align, mono, size) { ctx.font = (mono ? '500 ' : '500 ') + Math.round((size || 11.5) * k) + 'px ' + (mono ? MONO : SANS); ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = TEXT; ctx.fillText(text, x, y); }
  var PLOTS = {
    // roof displacement against time, the whole record; the cursor is where the film is
    trace: function (ctx, w, h, k, tv) {
      var u = RUN.th.u, n = u.length, dt = RUN.th.dt, T = (n - 1) * dt, t = tv === null ? T : clamp(TH0 + THK * tv, 0, T), i, um = 0;
      for (i = 0; i < n; i++) um = Math.max(um, Math.abs(u[i]));
      var x0 = 14 * k, x1 = w - 14 * k, y0 = 24 * k, y1 = h - 10 * k, ym = (y0 + y1) / 2, sy = (y1 - y0) / 2 / um;
      function X(j) { return x0 + (x1 - x0) * j / (n - 1); }
      ctx.strokeStyle = AXIS; ctx.lineWidth = k; ctx.beginPath(); ctx.moveTo(x0, ym); ctx.lineTo(x1, ym); ctx.stroke();
      ctx.lineJoin = 'round'; ctx.strokeStyle = DIM; ctx.lineWidth = 1.3 * k; ctx.beginPath();
      for (i = 0; i < n; i++) { if (i) ctx.lineTo(X(i), ym - u[i] * sy); else ctx.moveTo(X(i), ym - u[i] * sy); }
      ctx.stroke();
      var jt = t / dt, j1 = Math.floor(jt), uc = u[j1] + ((u[Math.min(n - 1, j1 + 1)] - u[j1]) * (jt - j1));
      ctx.strokeStyle = LINE; ctx.lineWidth = 1.7 * k; ctx.shadowColor = 'rgba(90, 170, 255, .8)'; ctx.shadowBlur = 8 * k; ctx.beginPath();
      for (i = 0; i <= j1; i++) { if (i) ctx.lineTo(X(i), ym - u[i] * sy); else ctx.moveTo(X(i), ym - u[i] * sy); }
      ctx.lineTo(X(jt), ym - uc * sy); ctx.stroke(); ctx.shadowBlur = 0;
      if (tv !== null) { ctx.strokeStyle = 'rgba(255, 184, 19, .5)'; ctx.lineWidth = k; ctx.beginPath(); ctx.moveTo(X(jt), y0 - 4 * k); ctx.lineTo(X(jt), y1); ctx.stroke(); ctx.fillStyle = AMBER; ctx.beginPath(); ctx.arc(X(jt), ym - uc * sy, 3.6 * k, 0, 6.2832); ctx.fill(); }
      label(ctx, 'Roof displacement', x0, 15 * k, k);
      label(ctx, tv === null ? 'peak ' + um.toFixed(3) + ' m' : fmt(uc, 3) + ' m   ' + t.toFixed(2) + ' s', x1, 15 * k, k, 'right', true);
    },
    // the capacity curve: base shear against roof displacement, up to the step the film shows
    drop: function (ctx, w, h, k, tv) {                                 // a column is removed: the point above it against time
      var u = RUN.pc.u, n = u.length, dt = RUN.pc.dt, jt = tv === null ? n - 1 : clamp(tv * 20, 0, n - 1), i, lo = 0, hi = 0;
      for (i = 0; i < n; i++) { lo = Math.min(lo, u[i]); hi = Math.max(hi, u[i]); }
      var x0 = 14 * k, x1 = w - 14 * k, y0 = 30 * k, y1 = h - 12 * k, span = (hi - lo) || 1;
      function X(j) { return x0 + (x1 - x0) * j / (n - 1); } function Y(v) { return y0 + (y1 - y0) * (hi - v) / span; }
      ctx.strokeStyle = AXIS; ctx.lineWidth = k; ctx.beginPath(); ctx.moveTo(x0, Y(0)); ctx.lineTo(x1, Y(0)); ctx.stroke();
      ctx.lineJoin = 'round'; ctx.strokeStyle = DIM; ctx.lineWidth = 1.3 * k; ctx.beginPath();
      for (i = 0; i < n; i++) { if (i) ctx.lineTo(X(i), Y(u[i])); else ctx.moveTo(X(i), Y(u[i])); }
      ctx.stroke();
      var j1 = Math.floor(jt), uc = u[j1] + (u[Math.min(n - 1, j1 + 1)] - u[j1]) * (jt - j1);
      ctx.strokeStyle = LINE; ctx.lineWidth = 1.7 * k; ctx.shadowColor = 'rgba(90, 170, 255, .8)'; ctx.shadowBlur = 8 * k; ctx.beginPath();
      for (i = 0; i <= j1; i++) { if (i) ctx.lineTo(X(i), Y(u[i])); else ctx.moveTo(X(i), Y(u[i])); }
      ctx.lineTo(X(jt), Y(uc)); ctx.stroke(); ctx.shadowBlur = 0;
      if (tv !== null) { ctx.fillStyle = AMBER; ctx.beginPath(); ctx.arc(X(jt), Y(uc), 3.6 * k, 0, 6.2832); ctx.fill(); }
      label(ctx, 'Vertical displacement above the column', x0, 15 * k, k);
      label(ctx, (uc * 1000).toFixed(1) + ' mm   ' + (jt * dt).toFixed(2) + ' s', x1, 15 * k, k, 'right', true);
    },
    curve: function (ctx, w, h, k, tv) {
      var u = RUN.push.u, v = RUN.push.v, n = u.length, i, vm = 0, ip = 0;
      for (i = 0; i < n; i++) if (v[i] > vm) { vm = v[i]; ip = i; }
      if (TO_PEAK) n = ip + 1;                                                       // a tile that shows the curve up to its peak
      var s = tv === null ? n - 1 : clamp(tv * PUSH_FPS, 0, n - 1), um = u[n - 1];
      var x0 = 16 * k, x1 = w - 18 * k, bh = Math.min(h, w * 0.86), top = (h - bh) / 2, y0 = top + 34 * k, y1 = top + bh - 30 * k;      // never taller than it is wide
      function X(a) { return x0 + (x1 - x0) * a / um; } function Y(b) { return y1 - (y1 - y0) * b / (vm * 1.06); }
      ctx.strokeStyle = AXIS; ctx.lineWidth = k; ctx.beginPath(); ctx.moveTo(x0, y0 - 8 * k); ctx.lineTo(x0, y1); ctx.lineTo(x1 + 6 * k, y1); ctx.stroke();
      ctx.lineJoin = 'round'; ctx.strokeStyle = DIM; ctx.lineWidth = 1.3 * k; ctx.beginPath();
      for (i = 0; i < n; i++) { if (i) ctx.lineTo(X(u[i]), Y(v[i])); else ctx.moveTo(X(u[i]), Y(v[i])); }
      ctx.stroke();
      var j = Math.floor(s), f = s - j, j2 = Math.min(n - 1, j + 1), uc = u[j] + (u[j2] - u[j]) * f, vc = v[j] + (v[j2] - v[j]) * f;
      ctx.strokeStyle = LINE; ctx.lineWidth = 1.8 * k; ctx.shadowColor = 'rgba(90, 170, 255, .8)'; ctx.shadowBlur = 8 * k; ctx.beginPath();
      for (i = 0; i <= j; i++) { if (i) ctx.lineTo(X(u[i]), Y(v[i])); else ctx.moveTo(X(u[i]), Y(v[i])); }
      ctx.lineTo(X(uc), Y(vc)); ctx.stroke(); ctx.shadowBlur = 0;
      ctx.fillStyle = AMBER; ctx.beginPath(); ctx.arc(X(uc), Y(vc), 3.8 * k, 0, 6.2832); ctx.fill();
      label(ctx, 'Base shear', x0, top + 18 * k, k);
      label(ctx, kn(vc) + ' kN', x1, top + 18 * k, k, 'right', true);
      label(ctx, 'Roof displacement', x0, top + bh - 10 * k, k);
      label(ctx, fmt(uc, 3) + ' m', x1, top + bh - 10 * k, k, 'right', true);
    },
    // a response spectrum from the code: spectral acceleration against period
    spectrum: function (ctx, w, h, k) {
      var T = RUN.spec.T, S = RUN.spec.Sa, n = T.length, i, sm = 0, x0 = 16 * k, x1 = w - 18 * k, y0 = 36 * k, y1 = h - 30 * k;
      for (i = 0; i < n; i++) sm = Math.max(sm, S[i]);
      function X(a) { return x0 + (x1 - x0) * a / T[n - 1]; } function Y(b) { return y1 - (y1 - y0) * b / (sm * 1.08); }
      ctx.strokeStyle = AXIS; ctx.lineWidth = k; ctx.beginPath(); ctx.moveTo(x0, y0 - 10 * k); ctx.lineTo(x0, y1); ctx.lineTo(x1 + 6 * k, y1);
      RUN.spec.corners.forEach(function (c) { ctx.moveTo(X(c), y1); ctx.lineTo(X(c), Y(S[Math.round(c / (T[1] - T[0]))])); });
      ctx.stroke();
      ctx.lineJoin = 'round'; ctx.strokeStyle = LINE; ctx.lineWidth = 1.8 * k; ctx.shadowColor = 'rgba(90, 170, 255, .8)'; ctx.shadowBlur = 8 * k; ctx.beginPath();
      for (i = 0; i < n; i++) { if (i) ctx.lineTo(X(T[i]), Y(S[i])); else ctx.moveTo(X(T[i]), Y(S[i])); }
      ctx.stroke(); ctx.shadowBlur = 0;
      label(ctx, 'Spectral acceleration', x0, 18 * k, k);
      label(ctx, fmt(sm, 2) + ' g', x1, 18 * k, k, 'right', true);
      label(ctx, 'Period', x0, h - 10 * k, k);
      label(ctx, T[n - 1].toFixed(0) + ' s', x1, h - 10 * k, k, 'right', true);
    },
    // the loop of the whole frame: base shear against roof displacement while the ground moves
    hyst: function (ctx, w, h, k, tv) {
      var u = RUN.th.u, v = RUN.th.v, n = u.length, dt = RUN.th.dt, T = (n - 1) * dt, t = tv === null ? T : clamp(TH0 + THK * tv, 0, T), i, um = 0, vm = 0;
      for (i = 0; i < n; i++) { um = Math.max(um, Math.abs(u[i])); vm = Math.max(vm, Math.abs(v[i])); }
      var cx = w / 2, cy = (34 * k + h - 30 * k) / 2, sx = (w / 2 - 18 * k) / um, sy = ((h - 64 * k) / 2) / vm, jt = t / dt, j1 = Math.floor(jt), j0 = tv === null ? 0 : Math.round(TH0 / dt);
      ctx.strokeStyle = AXIS; ctx.lineWidth = k; ctx.beginPath(); ctx.moveTo(16 * k, cy); ctx.lineTo(w - 16 * k, cy); ctx.moveTo(cx, 30 * k); ctx.lineTo(cx, h - 26 * k); ctx.stroke();
      ctx.lineJoin = 'round'; ctx.strokeStyle = LINE; ctx.lineWidth = 1.5 * k; ctx.shadowColor = 'rgba(90, 170, 255, .8)'; ctx.shadowBlur = 7 * k; ctx.beginPath();
      for (i = j0; i <= j1; i++) { if (i > j0) ctx.lineTo(cx + u[i] * sx, cy - v[i] * sy); else ctx.moveTo(cx + u[i] * sx, cy - v[i] * sy); }
      ctx.stroke(); ctx.shadowBlur = 0;
      if (tv !== null) { ctx.fillStyle = AMBER; ctx.beginPath(); ctx.arc(cx + u[j1] * sx, cy - v[j1] * sy, 3.6 * k, 0, 6.2832); ctx.fill(); }
      label(ctx, 'Base shear', 16 * k, 18 * k, k);
      label(ctx, kn(v[j1]) + ' kN', w - 16 * k, 18 * k, k, 'right', true);
      label(ctx, 'Roof displacement', 16 * k, h - 10 * k, k);
    },
  };
  function plot(c) {
    var kind = c.getAttribute('data-plot'), ctx = c.getContext('2d'), box = c.closest('[data-film]'), v = box && box.querySelector('video'), raf = 0, on = false;
    var light = !!c.closest('.screen, .views__pic--paper');                                // beside a film the curve is drawn dark on light
    function draw() {
      var k = fit(c), keep = [LINE, DIM, AXIS, TEXT]; ctx.clearRect(0, 0, c.width, c.height);
      TO_PEAK = c.hasAttribute('data-peak');
      if (light) { LINE = '#1C5FB0'; DIM = 'rgba(30, 60, 95, .26)'; AXIS = 'rgba(30, 60, 95, .22)'; TEXT = 'rgba(22, 36, 52, .82)'; }
      PLOTS[kind](ctx, c.width, c.height, k, v && !still ? v.currentTime : null);
      LINE = keep[0]; DIM = keep[1]; AXIS = keep[2]; TEXT = keep[3];
    }
    function tick() { if (!on) return; draw(); raf = requestAnimationFrame(tick); }
    c._run = function (go) { go = go && !!v && !calm; if (go !== on) { on = go; cancelAnimationFrame(raf); if (on) raf = requestAnimationFrame(tick); } if (!on) draw(); };
    if (v) ['timeupdate', 'seeked', 'loadeddata'].forEach(function (e) { v.addEventListener(e, function () { if (!on) draw(); }); });
    draw();
  }

  // ---- start every canvas; each runs only while it is on the screen (and, inside the showcase, while its panel is shown) ----
  var canvases = all('canvas[data-plot]');
  canvases.forEach(function (c) { if (c.getAttribute('data-plot') === 'wall') wall(c); else if (PLOTS[c.getAttribute('data-plot')]) plot(c); c._seen = false; });
  function live(c) { var p = c.closest('.feat__panel'); return c._seen && (!p || p.classList.contains('is-on')); }
  function refresh() { canvases.forEach(function (c) { if (c._run) c._run(live(c)); }); }
  canvases.forEach(function (c) { seen(c, function (s) { c._seen = s; if (c._run) c._run(live(c)); }); });
  var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(refresh, 150); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);

  // ---- the showcase: one feature on the stage at a time; it moves on by itself until the reader picks one ----
  all('[data-feat]').forEach(function (feat) {
    var tabs = all('[role="tab"]', feat), panels = all('[role="tabpanel"]', feat), at = 0, auto = !calm, inView = false;
    feat.classList.add('is-tabs');
    if (calm) all('video', feat).forEach(function (v) { v.controls = !still; });
    function films(i) {
      panels.forEach(function (p, j) { all('video', p).forEach(function (v) {
        if (j === i && inView && !calm) { var pl = v.play(); if (pl && pl.catch) pl.catch(function () { v.controls = true; }); } else v.pause();
      }); });
    }
    function show(i, byHand) {
      at = (i + tabs.length) % tabs.length;
      tabs.forEach(function (t, j) { var on = j === at; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; t.classList.remove('is-timed'); });
      panels.forEach(function (p, j) { p.classList.toggle('is-on', j === at); });
      if (byHand) { auto = false; feat.classList.add('is-held'); }
      if (auto) { void tabs[at].offsetWidth; tabs[at].classList.add('is-timed'); }
      films(at); refresh();
    }
    tabs.forEach(function (t, j) {
      t.addEventListener('click', function () { show(j, true); });
      t.addEventListener('keydown', function (e) { var d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); show(at + d, true); tabs[at].focus(); } });
      t.addEventListener('animationend', function (e) { if (e.animationName === 'feat-time' && auto && j === at) show(at + 1); });
    });
    seen(feat, function (s) { inView = s; feat.classList.toggle('is-away', !s); films(at); });
    show(0);
  });
  // a film outside the showcase plays while it is on the screen (site.js), and its curve follows it
  all('[data-film]').forEach(function (box) {
    if (box.closest('[data-feat]')) return;
    var v = box.querySelector('video'); if (!v) return;
    v.addEventListener('play', refresh); v.addEventListener('pause', refresh);
  });

  // ---- the material explorer: pick a family, pick a material, watch its response being traced ----
  all('[data-lib]').forEach(function (lib) {
    var fams = all('.lib__fam', lib), sets = all('.lib__set', lib), chips = all('.lib__m', lib), c = lib.querySelector('.lib__plot'), ctx = c.getContext('2d');
    var name = lib.querySelector('.lib__name'), ax = lib.querySelector('.lib__x'), ay = lib.querySelector('.lib__y');
    var cur = null, t0 = 0, raf = 0, auto = !calm, vis = false, wait = 0;
    lib.classList.add('is-live');
    function draw(now) {
      var k = fit(c), w = c.width, h = c.height, f = calm ? 1 : ease((now - t0) / 2600);
      ctx.clearRect(0, 0, w, h);
      if (cur) loop(ctx, cur, 26 * k, 22 * k, w - 52 * k, h - 44 * k, f, k, { width: 2, glow: 12 });
      return f;
    }
    function tick(now) {
      var f = draw(now);
      if (f < 1 && vis) { raf = requestAnimationFrame(tick); return; }
      if (auto && vis) { clearTimeout(wait); wait = setTimeout(function () { if (auto && vis) pick(chips[(chips.indexOf(lib.querySelector('.lib__m[aria-pressed="true"]')) + 1) % chips.length]); }, 2200); }
    }
    function pick(chip, byHand) {
      if (!chip) return;
      var m = MATS[+chip.getAttribute('data-i')]; cur = m;
      if (byHand) { auto = false; clearTimeout(wait); }
      chips.forEach(function (x) { x.setAttribute('aria-pressed', x === chip); });
      fams.forEach(function (x) { x.setAttribute('aria-pressed', +x.getAttribute('data-g') === m.g); });
      sets.forEach(function (x) { x.hidden = +x.getAttribute('data-g') !== m.g; });
      name.textContent = m.name; ax.textContent = m.axes[0]; ay.textContent = m.axes[1];
      t0 = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
    }
    chips.forEach(function (x) { x.addEventListener('click', function () { pick(x, true); }); });
    fams.forEach(function (x) { x.addEventListener('click', function () { pick(lib.querySelector('.lib__set[data-g="' + x.getAttribute('data-g') + '"] .lib__m'), true); }); });
    seen(lib, function (s) { vis = s; if (s && cur) { t0 = performance.now() - (auto ? 0 : 1e5); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); } else clearTimeout(wait); });
    window.addEventListener('resize', function () { if (cur) draw(performance.now()); });
    pick(lib.querySelector('.lib__m[data-first]') || chips[0]);
  });
})();
