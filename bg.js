/* FounderTrail background: one soft band of live dots winding down the page.
   Faithful port of LaunchVault motion.js background() (itself a port of bgpage.make2), self-contained.
   Load with <script src="bg.js"></script>. API: window.FTBg.start() / .stop(). Auto-starts.
   <body data-bg="off"> disables it, data-bg-dim=".75" dims it.
   Differences from LaunchVault: parallax follows whichever element scrolls (window or an inner scroller, since
   FounderTrail's body does not scroll); CSS is injected here instead of motion.css. */
(function () {
  'use strict';
  var d = document, html = d.documentElement, w = window;
  var CSS =
    'canvas.ftbg{position:fixed;inset:0 0 auto 0;z-index:-1;display:block;width:100%;max-width:none;height:100vh;height:100lvh;pointer-events:none}' +
    '.ftbg-l0,.ftbg-l1,.ftbg-l2,.ftbg-l3{transform:scale(1.04)}' +
    '@media (prefers-reduced-motion:no-preference){' +
    '.ftbg-l0{animation:ftbg-sway 24s ease-in-out infinite;--sx:5px;--sy:3px}' +
    '.ftbg-l1{animation:ftbg-sway 13s ease-in-out infinite,ftbg-glint 9s ease-in-out infinite;--sx:-7px;--sy:3px}' +
    '.ftbg-l2{animation:ftbg-sway 16s ease-in-out -5s infinite,ftbg-glint 11s ease-in-out -4s infinite;--sx:7px;--sy:-4px}' +
    '.ftbg-l3{animation:ftbg-sway 19s ease-in-out -9s infinite,ftbg-glint 13s ease-in-out -7s infinite;--sx:-6px;--sy:-4px}}' +
    '@media (min-width:600px){.ftbg-l0,.ftbg-l1,.ftbg-l2,.ftbg-l3{animation:none}}' +
    '@keyframes ftbg-sway{0%,100%{transform:scale(1.04) translate3d(calc(var(--sx) * -1),calc(var(--sy) * -1),0)}50%{transform:scale(1.04) translate3d(var(--sx),var(--sy),0)}}' +
    '@keyframes ftbg-glint{0%,100%{opacity:1}50%{opacity:.7}}';

  var mqReduce = w.matchMedia('(prefers-reduced-motion: reduce)');
  var running = null;   /* teardown function while started */

  function start() {
    if (running || !d.body || d.body.dataset.bg === 'off') return;
    var body = d.body, offs = [];
    function on(t, n, f, o) { t.addEventListener(n, f, o); offs.push(function () { t.removeEventListener(n, f, o); }); }
    var reduced = mqReduce.matches;
    var calm = w.innerWidth < 1100;   /* tablet and phone: pinned, GPU-swayed layers */
    var dim = parseFloat(body.dataset.bgDim) || 1;

    var style = d.getElementById('ftbg-style');
    if (!style) { style = d.createElement('style'); style.id = 'ftbg-style'; style.textContent = CSS; d.head.appendChild(style); }

    var cv = d.createElement('canvas'); cv.className = 'ftbg'; cv.setAttribute('aria-hidden', 'true');
    body.insertBefore(cv, body.firstChild);
    var ctx = cv.getContext('2d'), TILE = 512, PAR = 0.7;   /* band scrolls at 70% of the page: a slow parallax drift */
    var STOPS = [[123, 92, 255], [255, 77, 31], [255, 95, 162], [123, 92, 255]];
    var W, VH, dpr, band, hero, segs, tiles, lastY = -1, lastT = 0, raf = 0, layers = [cv];

    /* the page may scroll on window or on an inner box (FounderTrail's body is overflow:hidden) */
    var scroller = null;
    function scrollY() { return scroller && scroller !== d && scroller !== html && scroller !== body ? scroller.scrollTop : w.scrollY; }

    function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    function build() {
      W = w.innerWidth; VH = Math.max(cv.clientHeight, w.innerHeight); dpr = Math.min(w.devicePixelRatio || 1, 1.5);
      cv.width = Math.round(W * dpr); cv.height = Math.round(VH * dpr);
      band = Math.min(190, Math.round(W * 0.32)); hero = W >= 600 ? 700 : 560;
      var P, step;
      if (W >= 1200) { P = [[W + 80, 160], [W * .78, 480], [W * .45, 760], [W * .16, 1080]]; step = 1400; }
      else if (W >= 600) { P = [[W + 60, 420], [W * .7, 820], [W * .3, 1220], [W * .12, 1560]]; step = 1200; }
      else { P = [[W + 40, 180], [W * .6, 560], [W * .14, 1000]]; step = 1000; }
      for (var yy = P[P.length - 1][1], right = true; yy < 60000; right = !right) { yy += step; P.push([W * (right ? .86 : .14), yy]); }
      P.unshift(P[0]); P.push(P[P.length - 1]);
      var C = [], K = 24;
      for (var i = 1; i < P.length - 2; i++) for (var k = 0; k < K; k++) {
        var t = k / K, t2 = t * t, t3 = t2 * t, o = [];
        for (var a = 0; a < 2; a++) o[a] = .5 * (2 * P[i][a] + (-P[i - 1][a] + P[i + 1][a]) * t + (2 * P[i - 1][a] - 5 * P[i][a] + 4 * P[i + 1][a] - P[i + 2][a]) * t2 + (-P[i - 1][a] + 3 * P[i][a] - 3 * P[i + 1][a] + P[i + 2][a]) * t3);
        C.push(o);
      }
      segs = []; var s = 0;
      for (i = 0; i < C.length - 1; i++) {
        var dx = C[i + 1][0] - C[i][0], dy = C[i + 1][1] - C[i][1], len = Math.hypot(dx, dy) || 1e-6;
        segs.push({ x: C[i][0], y: C[i][1], dx: dx, dy: dy, len: len, s: s, y0: Math.min(C[i][1], C[i + 1][1]) - band * 1.2, y1: Math.max(C[i][1], C[i + 1][1]) + band * 1.2 });
        s += len;
      }
      tiles = new Map(); lastY = -1;
    }
    function colour(s) {
      var t = (s / 2000) % 3, i = t | 0, f = t - i, a = STOPS[i], b = STOPS[i + 1];
      return [a[0] + (b[0] - a[0]) * f | 0, a[1] + (b[1] - a[1]) * f | 0, a[2] + (b[2] - a[2]) * f | 0];
    }
    function tile(n) {   /* the soft glow, pre-rendered in 512px strips, LRU of 5 */
      var c = tiles.get(n);
      if (c) { tiles.delete(n); tiles.set(n, c); return c; }
      c = d.createElement('canvas'); c.width = cv.width; c.height = Math.round(TILE * dpr);
      var g = c.getContext('2d'), top = n * TILE, bot = top + TILE;
      g.setTransform(dpr, 0, 0, dpr, 0, -top * dpr);
      g.globalCompositeOperation = 'lighter';
      segs.forEach(function (sg, idx) {
        if (idx % 3 || sg.y1 < top - band || sg.y0 > bot + band) return;
        var col = colour(sg.s), R = band * 1.25, gr = g.createRadialGradient(sg.x, sg.y, 0, sg.x, sg.y, R);
        var a = (sg.y < hero ? .075 : .05) * dim;
        gr.addColorStop(0, 'rgba(' + col + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + col + ',0)');
        g.fillStyle = gr; g.fillRect(sg.x - R, sg.y - R, 2 * R, 2 * R);
      });
      tiles.set(n, c);
      if (tiles.size > 5) tiles.delete(tiles.keys().next().value);
      return c;
    }
    /* Live dots: each rides a slow wave down the band and wobbles on its own; the pointer pushes them apart.
       ponytail: canvas 2D, ~20k dots a frame on desktop (same as LaunchVault); WebGL points if a profile ever asks. */
    var mx = 0, my = 0, ex = 0, ey = 0, has = false, LV = 5;
    function dotsOf(sg, idx) {
      var r = rng(idx * 7919 + 7), n_ = Math.round(sg.len * (W < 600 ? .09 : .11) * band), nx = -sg.dy / sg.len, ny = sg.dx / sg.len, B = [];
      for (var k = 0; k < LV; k++) B.push([]);
      for (var j = 0; j < n_; j++) {
        var f = r(), off = Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.2832 * r()) * band / 3, u = r();
        var px = sg.x + sg.dx * f + nx * off, py = sg.y + sg.dy * f + ny * off;
        var a = Math.pow(Math.max(0, 1 - Math.abs(off) / band), 1.5) * (.25 + .75 * u);
        a *= (.58 + .42 * Math.pow(Math.min(1, Math.max(0, (hero + 260 - py) / 620)), 1.6)) * dim;
        if (a < .03) continue;
        B[Math.min(LV - 1, a * LV | 0)].push(px, py, u * 6.2832);
      }
      var col = colour(sg.s);
      sg.nx = nx; sg.ny = ny;
      sg.f = B.map(function (_, k) { return 'rgba(' + col + ',' + ((k + .6) / LV).toFixed(2) + ')'; });
      return (sg.d = B.map(function (v) { return new Float32Array(v); }));
    }
    function draw(now, grp) {   /* grp (phone layers): -1 = glow only, 0-2 = one third of the dots; undefined = everything */
      var still = reduced, sy = calm ? 0 : scrollY() * (still ? 1 : PAR), sx = 0, t = still ? 0 : now / 1000;
      if (!still) { sx = Math.cos(now / 9000) * 10; sy += Math.sin(now / 7000) * 12 + 12; }
      if (has) { ex += (mx - ex) * 0.12; ey += (my - ey) * 0.12; sx += (ex / W - 0.5) * -24; sy += (ey / VH - 0.5) * -16 + 8; }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (grp === undefined || grp < 0) for (var n = Math.max(0, Math.floor(sy / TILE)); n * TILE < sy + VH; n++) ctx.drawImage(tile(n), Math.round(sx * dpr), Math.round((n * TILE - sy) * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (grp < 0) return;
      var R = 150, R2 = R * R, top = sy - band * 1.4, bot = sy + VH + band * 1.4, amp = still ? 0 : 1;
      for (var i = 0; i < segs.length; i++) {
        var sg = segs[i];
        if (sg.y1 < top || sg.y0 > bot) continue;
        var D = sg.d || dotsOf(sg, i), nx = sg.nx, ny = sg.ny;
        var wave = amp * Math.sin(sg.s / 150 - t * 0.9) * 13, slide = amp * Math.sin(sg.s / 420 + t * 0.35) * 9;
        for (var k = 0; k < LV; k++) {
          var v = D[k], m = v.length;
          if (!m) continue;
          ctx.fillStyle = sg.f[k]; ctx.beginPath();
          for (var j = 0; j < m; j += 3) {
            if (grp >= 0 && (j / 3) % 3 !== grp) continue;
            var ph = v[j + 2], o = wave + amp * Math.sin(t * 1.3 + ph) * 3.5;
            var x = v[j] + sx + nx * o - ny * slide + amp * Math.cos(t * 0.8 + ph * 1.7) * 2.5, y = v[j + 1] - sy + ny * o + nx * slide;
            if (has) {
              var dx = x - ex, dy = y - ey, d2 = dx * dx + dy * dy;
              if (d2 < R2) { var dd = Math.sqrt(d2) || 1, q = 1 - dd / R; q = q * q * 54 / dd; x += dx * q; y += dy * q; }
            }
            ctx.rect(x, y, 2, 2);
          }
          ctx.fill();
        }
      }
    }

    if (calm && !reduced) {   /* tablet and phone: glow + three dot layers painted once; CSS sways each layer, nothing tied to scroll */
      for (var li = 1; li < 4; li++) { var c2 = cv.cloneNode(); body.insertBefore(c2, layers[li - 1].nextSibling); layers.push(c2); }
      layers.forEach(function (c, i) { c.className = 'ftbg ftbg-l' + i; });
      var paint = function () {
        build(); var keep = ctx;
        layers.forEach(function (c, i) { c.width = cv.width; c.height = cv.height; ctx = c.getContext('2d'); draw(14137 + (i - 1) * 1700, i - 1); });
        ctx = keep;
      };
      paint();
      var rp; on(w, 'resize', function () { clearTimeout(rp); rp = setTimeout(function () { if (w.innerWidth !== W) paint(); }, 150); });
    } else {
      var point = function (e) {
        if (reduced || calm) return;
        mx = e.clientX; my = e.clientY;
        if (!has) { has = true; ex = mx; ey = my; }
      };
      on(d, 'pointermove', point, { passive: true });
      on(d, 'pointerdown', point, { passive: true });
      on(html, 'mouseleave', function () { has = false; });
      ['pointerup', 'pointercancel'].forEach(function (n) { on(d, n, function (e) { if (e.pointerType !== 'mouse') has = false; }, { passive: true }); });
      var clock = 0;
      var frame = function (now) {
        raf = 0;
        if (reduced) { var y = calm ? 0 : scrollY(); if (y !== lastY) { lastY = y; draw(0); } return; }
        var dt = now - lastT;
        if (dt > (calm ? 33 : 15) || lastY < 0) { clock += Math.min(dt, 50); lastT = now; lastY = 0; draw(clock); }   /* ~60fps cap */
        if (!d.hidden) raf = requestAnimationFrame(frame);   /* pauses in background tabs */
      };
      var kick = function () { if (!raf && !d.hidden) raf = requestAnimationFrame(frame); };
      build(); kick();
      on(d, 'scroll', function (e) { scroller = e.target; kick(); }, { passive: true, capture: true });
      on(d, 'visibilitychange', kick);
      var rt;
      on(w, 'resize', function () {
        clearTimeout(rt);
        rt = setTimeout(function () {
          if (w.innerWidth !== W) build(); else { VH = Math.max(cv.clientHeight, w.innerHeight); cv.height = Math.round(VH * dpr); lastY = -1; }
          kick();
        }, 120);
      });
      on(mqReduce, 'change', function (e) { reduced = e.matches; lastY = -1; kick(); });
    }

    running = function () {
      if (raf) cancelAnimationFrame(raf); raf = 0;
      offs.forEach(function (f) { f(); });
      layers.forEach(function (c) { c.remove(); });
    };
  }
  function stop() { if (running) { running(); running = null; } }

  w.FTBg = { start: start, stop: stop };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
})();
