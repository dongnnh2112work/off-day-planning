/* Off Day demo 7 (UI: WIREFRAME v2) — static demo (file:// ok). Graph/route helpers reused from demo 5. */
(function () {
  'use strict';
  var CFG = window.OFFDAY_CONFIG, IMG = window.OFFDAY_IMG || {}, MAP_URI = window.OFFDAY_MAP_URI;
  var PATHG = window.OFFDAY_PATH_GRAPH || { nodes: {}, edges: [], animalSnap: {} };
  var WW = 1715, WH = 1085; // map world px (Thư's map cropped to its artwork, at 0.5)
  var Q = new URLSearchParams(location.search);
  if (Q.has('reset')) { try { localStorage.removeItem(CFG.STORAGE_KEY); } catch (e) {} }

  /* animals -> demo 5 map slots */
  CFG.ANIMALS.forEach(function (a) {
    var s = PATHG.animalSnap[a.id];
    a.mapX = s.mapX; a.mapY = s.mapY; a.img = IMG[a.id];
    if (s.box) a.box = { x: s.box[0] * WW / 100, y: s.box[1] * WH / 100, w: s.box[2] * WW / 100, h: s.box[3] * WH / 100 };
    PATHG.animalSnap[a.id] = { mapX: s.mapX, mapY: s.mapY, attach: s.attach, box: s.box };
  });
  (CFG.LANDMARKS || []).forEach(function (L) {
    var s = PATHG.animalSnap[L.id]; if (s) { L.mapX = s.mapX; L.mapY = s.mapY; }
  });

  function emptyState() { return { drawings: {}, order: [], onboarded: false, loggedIn: false, name: '', loc: CFG.START_ANIMAL }; }
  function loadState() {
    try { var r = localStorage.getItem(CFG.STORAGE_KEY); if (!r) return emptyState();
      var s = JSON.parse(r); var e = emptyState(); for (var k in e) if (s[k] === undefined) s[k] = e[k]; return s;
    } catch (e) { return emptyState(); }
  }
  var state = loadState();
  function saveState() { try { localStorage.setItem(CFG.STORAGE_KEY, JSON.stringify(state)); } catch (e) {} }
  function $(id) { return document.getElementById(id); }

  /* ---- hand-drawn outlines (WIREFRAME v2 look): wobbly rounded rect drawn as SVG over each .hd element ---- */
  function hdPath(w, h, r, seed) {
    var sw = 1.6, x0 = sw, y0 = sw, x1 = w - sw, y1 = h - sw; r = Math.max(2, Math.min(r, (y1 - y0) / 2, (x1 - x0) / 2));
    var segs = [], st = Math.PI / 2;
    function arc(cx, cy, a0) { for (var k = 0; k <= 6; k++) { var an = a0 + k / 6 * st; segs.push([cx + Math.cos(an) * r, cy + Math.sin(an) * r]); } }
    function line(ax, ay, bx, by) { var L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / 14)); for (var k = 1; k < n; k++) segs.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]); }
    arc(x1 - r, y0 + r, -st); line(x1, y0 + r, x1, y1 - r); arc(x1 - r, y1 - r, 0); line(x1 - r, y1, x0 + r, y1);
    arc(x0 + r, y1 - r, st); line(x0, y1 - r, x0, y0 + r); arc(x0 + r, y0 + r, 2 * st); line(x0 + r, y0, x1 - r, y0);
    var n = segs.length, cx = w / 2, cy = h / 2, ph = seed * 1.7, d = '';
    for (var i = 0; i <= n + 2; i++) {
      var p = segs[i % n], t = i / n * Math.PI * 2, j = 0.9 * Math.sin(t * 3 + ph) + 0.6 * Math.sin(t * 7 + ph * 2.3) + (i > n ? 1.4 : 0);
      var dx = p[0] - cx, dy = p[1] - cy, L = Math.hypot(dx, dy) || 1, q = [p[0] - dx / L * j * .9, p[1] - dy / L * j * .9];
      d += (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1);
    }
    return d;
  }
  var hdSeed = 0;
  function hdDraw(el) {
    var w = el.offsetWidth, h = el.offsetHeight; if (w < 4 || h < 4) return;
    if (el._hdw === w && el._hdh === h) return; el._hdw = w; el._hdh = h;
    var sv = el._hd; if (!sv) { sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); sv.setAttribute('class', 'hd-svg'); el.appendChild(sv); el._hd = sv; el._seed = ++hdSeed; }
    sv.setAttribute('viewBox', '0 0 ' + w + ' ' + h); sv.setAttribute('width', w); sv.setAttribute('height', h);
    var sc = (document.documentElement.classList.contains('phone-mode') ? phoneScale || 1 : 1), r = (+el.dataset.r || 20) * sc;
    sv.innerHTML = '<path d="' + hdPath(w, h, r, el._seed) + '" fill="none" stroke="#111" stroke-width="' + (3.2 * Math.max(.8, Math.min(1.15, sc))).toFixed(2) + '" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  var hdRO = window.ResizeObserver ? new ResizeObserver(function (es) { es.forEach(function (e) { hdDraw(e.target); }); }) : null;
  function hdAll() { return; Array.prototype.forEach.call(document.querySelectorAll('.hd'), function (el) { if (hdRO && !el._hdo) { el._hdo = 1; hdRO.observe(el); } hdDraw(el); }); }
  function animalById(id) { for (var i = 0; i < CFG.ANIMALS.length; i++) if (CFG.ANIMALS[i].id === id) return CFG.ANIMALS[i]; return null; }
  function landmarkById(id) { for (var i = 0; i < CFG.LANDMARKS.length; i++) if (CFG.LANDMARKS[i].id === id) return CFG.LANDMARKS[i]; return null; }
  function nodePos(id) {
    if (PATHG.nodes && PATHG.nodes[id]) return { x: PATHG.nodes[id].x, y: PATHG.nodes[id].y };
    var a = animalById(id); if (a) return { x: a.mapX, y: a.mapY };
    var l = landmarkById(id); if (l) return { x: l.mapX, y: l.mapY };
    return null;
  }
  function drawnCount() { var n = 0; for (var k in state.drawings) if (state.drawings.hasOwnProperty(k)) n++; return n; }
  function drawnAnimals() { var l = []; state.order.forEach(function (id) { var a = animalById(id); if (a && state.drawings[id]) l.push(a); }); return l; }

  function buildGraph() {
    var g = {};
    function add(a, b, w) { if (!g[a]) g[a] = []; g[a].push({ to: b, w: w }); }
    var edges = (PATHG.edges && PATHG.edges.length) ? PATHG.edges : CFG.PATH_EDGES;
    for (var i = 0; i < edges.length; i++) {
      var e = edges[i]; add(e[0], e[1], e[2]); add(e[1], e[0], e[2]);
    }
    return g;
  }
  var GRAPH = buildGraph();

  function attachId(id) {
    var snap = PATHG.animalSnap && PATHG.animalSnap[id];
    return (snap && snap.attach) ? snap.attach : id;
  }
  function routeBetween(fromId, toId) {
    return shortestPath(attachId(fromId), attachId(toId));
  }

  function catmullRomPath(pts, segments) {
    segments = segments || 8;
    if (!pts || pts.length < 2) return pts || [];
    if (pts.length === 2) return pts.slice();
    var out = [];
    var p = pts.slice();
    p.unshift(pts[0]);
    p.push(pts[pts.length - 1]);
    for (var i = 0; i < p.length - 3; i++) {
      var p0 = p[i], p1 = p[i + 1], p2 = p[i + 2], p3 = p[i + 3];
      for (var j = 0; j < segments; j++) {
        var tt = j / segments, t2 = tt * tt, t3 = t2 * tt;
        out.push({
          x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * tt + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
          y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * tt + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
        });
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  function dist2(a, b) {
    var dx = a.x - b.x, dy = a.y - b.y; return dx * dx + dy * dy;
  }
  function dist(a, b) { return Math.sqrt(dist2(a, b)); }

  /* Ramer–Douglas–Peucker; epsilon in map-% units (~6px on 368px world ≈ 1.6) */
  function rdpSimplify(pts, epsilon) {
    if (!pts || pts.length < 3) return pts ? pts.slice() : [];
    epsilon = epsilon == null ? 1.6 : epsilon;
    var keep = new Array(pts.length); keep[0] = true; keep[pts.length - 1] = true;
    function rec(i0, i1) {
      if (i1 <= i0 + 1) return;
      var a = pts[i0], b = pts[i1];
      var abx = b.x - a.x, aby = b.y - a.y;
      var ab2 = abx * abx + aby * aby || 1e-9;
      var maxD = -1, maxI = -1;
      for (var i = i0 + 1; i < i1; i++) {
        var px = pts[i].x - a.x, py = pts[i].y - a.y;
        var t = Math.max(0, Math.min(1, (px * abx + py * aby) / ab2));
        var cx = a.x + t * abx, cy = a.y + t * aby;
        var d = Math.sqrt((pts[i].x - cx) * (pts[i].x - cx) + (pts[i].y - cy) * (pts[i].y - cy));
        if (d > maxD) { maxD = d; maxI = i; }
      }
      if (maxD > epsilon && maxI > 0) {
        keep[maxI] = true;
        rec(i0, maxI); rec(maxI, i1);
      }
    }
    rec(0, pts.length - 1);
    var out = [];
    for (var i = 0; i < pts.length; i++) if (keep[i]) out.push(pts[i]);
    return out;
  }

  /* Drop hairpin / reverse turnbacks: interior angle < 60° (turn > 120°) over short span */
  function removeSharpReversals(pts) {
    if (!pts || pts.length < 3) return pts ? pts.slice() : [];
    var out = [pts[0]];
    for (var i = 1; i < pts.length - 1; i++) {
      var a = out[out.length - 1], b = pts[i], c = pts[i + 1];
      var d1 = dist(a, b), d2 = dist(b, c);
      if (d1 < 0.05) continue;
      var ux = (b.x - a.x) / d1, uy = (b.y - a.y) / d1;
      var vx = c.x - b.x, vy = c.y - b.y;
      var vlen = Math.sqrt(vx * vx + vy * vy) || 1;
      vx /= vlen; vy /= vlen;
      var dot = ux * vx + uy * vy; /* 1=straight, -1=reverse */
      var short = (d1 + d2) < 6.0;
      if (short && dot < -0.5) {
        /* skip b — reverse/hairpin */
        continue;
      }
      out.push(b);
    }
    out.push(pts[pts.length - 1]);
    /* second pass */
    if (out.length >= 3) {
      var out2 = [out[0]];
      for (var i = 1; i < out.length - 1; i++) {
        var a = out2[out2.length - 1], b = out[i], c = out[i + 1];
        var d1 = dist(a, b), d2 = dist(b, c);
        if (d1 < 0.05) continue;
        var ux = (b.x - a.x) / d1, uy = (b.y - a.y) / d1;
        var vx = (c.x - b.x), vy = (c.y - b.y);
        var vlen = Math.sqrt(vx * vx + vy * vy) || 1;
        var dot = ux * (vx / vlen) + uy * (vy / vlen);
        if ((d1 + d2) < 7.0 && dot < -0.35) continue;
        out2.push(b);
      }
      out2.push(out[out.length - 1]);
      out = out2;
    }
    return out;
  }

  function chaikinSmooth(pts, iterations) {
    iterations = iterations == null ? 2 : iterations;
    if (!pts || pts.length < 3) return pts ? pts.slice() : [];
    var cur = pts.slice();
    for (var it = 0; it < iterations; it++) {
      var next = [cur[0]];
      for (var i = 0; i < cur.length - 1; i++) {
        var a = cur[i], b = cur[i + 1];
        next.push({ x: 0.75 * a.x + 0.25 * b.x, y: 0.75 * a.y + 0.25 * b.y });
        next.push({ x: 0.25 * a.x + 0.75 * b.x, y: 0.25 * a.y + 0.75 * b.y });
      }
      next.push(cur[cur.length - 1]);
      cur = next;
    }
    return cur;
  }

  /* Light smoother: RDP then Catmull-Rom only (no Chaikin — keeps route on-road) */
  function smoothRoutePoints(pts) {
    if (!pts || pts.length < 2) return pts ? pts.slice() : [];
    var p = removeSharpReversals(pts);
    p = rdpSimplify(p, 0.85); /* ~3px — light simplify */
    if (p.length < 2) p = pts.slice(0, 2);
    p = catmullRomPath(p, p.length > 40 ? 2 : 3);
    return p;
  }

  function pathPoints(pathIds) {
    var pts = [];
    for (var i = 0; i < pathIds.length; i++) {
      var p = nodePos(pathIds[i]); if (p) pts.push({ x: p.x, y: p.y });
    }
    return smoothRoutePoints(pts);
  }

  function shortestPath(from, to) {
    if (from === to) return { path: [from], dist: 0 };
    var dist = {}, prev = {}, q = [];
    for (var k in GRAPH) { dist[k] = Infinity; q.push(k); }
    if (dist[from] === undefined) return null;
    dist[from] = 0;
    while (q.length) {
      q.sort(function (a, b) { return dist[a] - dist[b]; });
      var u = q.shift();
      if (u === to) break;
      (GRAPH[u] || []).forEach(function (edge) {
        var alt = dist[u] + edge.w;
        if (alt < (dist[edge.to] == null ? Infinity : dist[edge.to])) {
          dist[edge.to] = alt; prev[edge.to] = u;
          if (q.indexOf(edge.to) < 0 && GRAPH[edge.to]) q.push(edge.to);
        }
      });
    }
    if (dist[to] == null || !isFinite(dist[to])) return null;
    var path = [to];
    while (path[0] !== from) {
      if (!prev[path[0]]) return null;
      path.unshift(prev[path[0]]);
    }
    return { path: path, dist: dist[to] };
  }

  function nearestUndrawn(fromId) {
    var best = null, bestD = Infinity;
    for (var i = 0; i < CFG.ANIMALS.length; i++) {
      var a = CFG.ANIMALS[i];
      if (state.drawings[a.id] || a.id === fromId) continue;
      var sp = routeBetween(fromId, a.id);
      var d = sp ? sp.dist : 9999;
      if (d < bestD) { bestD = d; best = { animal: a, route: sp }; }
    }
    return best;
  }


  /* ================= generic ================= */
  var SCREENS = ['scr-draw', 'scr-result', 'scr-login', 'scr-map', 'scr-recap-map', 'scr-recap-show', 'scr-badge'];
  var curScreen = '';
  function show(id) {
    curScreen = id;
    SCREENS.forEach(function (s) { $(s).classList.toggle('active', s === id); });
    if (id !== 'scr-recap-show') carStop();
    if (id !== 'scr-recap-map') rmStop();
    if (id !== 'scr-draw') { clearInterval(draw.timer); }
    if (id === 'scr-map') { syncMapViewport(true); requestAnimationFrame(function () { syncMapViewport(true); }); }
  }
  var phoneScale = 1, IS_PHONE = false;
  function viewportSize() {
    var vv = window.visualViewport;
    if (vv && vv.width && vv.height) return { w: vv.width, h: vv.height, x: vv.offsetLeft || 0, y: vv.offsetTop || 0 };
    return { w: window.innerWidth, h: window.innerHeight, x: 0, y: 0 };
  }
  function clearDeviceInline() {
    var d = $('device').style;
    d.transform = ''; d.width = ''; d.height = ''; d.left = ''; d.top = ''; d.margin = '';
  }
  /* Map viewport: always measured from the real element, re-run on show / resize / visualViewport resize */
  function syncMapViewport(keepView) {
    var vp = $('mapVp'); if (!vp) return;
    var w = vp.clientWidth, h = vp.clientHeight;
    if (w < 2 || h < 2) return;
    var cx = null;
    if (keepView && VW > 2 && mv.s) cx = { x: (VW / 2 - mv.x) / mv.s, y: (VH / 2 - mv.y) / mv.s };
    VW = w; VH = h;
    MINS = Math.max(VW / WW, VH / WH);
    MAXS = Math.max(MINS * 5, 2.2);
    S0 = MINS * 1.15;
    if (typeof applyMv === 'function' && curScreen === 'scr-map') {
      if (cx) { mv.s = Math.max(mv.s, MINS); mv.x = VW / 2 - cx.x * mv.s; mv.y = VH / 2 - cx.y * mv.s; }
      applyMv(false);
    }
  }
  /* Phones: the 402x874 Figma frame (visible part y 48..874) is scaled uniformly to fit the screen and centred;
     nothing is re-laid-out, so every element keeps Thư's proportions. The map viewport is stretched to the screen edges. */
  var FIT = { s: 1, left: 0, top: 0, W: 402, H: 874 };
  function fitPhone() {
    var vp = viewportSize(), W = vp.w, H = vp.h;
    IS_PHONE = Math.min(W, H) <= 520;
    var root = document.documentElement;
    root.classList.remove('phone-mode');
    root.classList.toggle('fit-mode', IS_PHONE);
    root.classList.toggle('mock-mode', !IS_PHONE);
    var st = $('stage'), device = $('device');
    clearDeviceInline();
    if (IS_PHONE) {
      st.style.left = '0'; st.style.top = '0'; st.style.width = W + 'px'; st.style.height = H + 'px';
      var s = Math.min(W / 402, H / 826);
      var left = (W - 402 * s) / 2, top = (H - 826 * s) / 2 - 48 * s;
      device.style.transform = 'translate(' + left.toFixed(2) + 'px,' + top.toFixed(2) + 'px) scale(' + s.toFixed(5) + ')';
      FIT = { s: s, left: left, top: top, W: W, H: H };
      phoneScale = s;
    } else {
      st.style.left = ''; st.style.top = ''; st.style.width = ''; st.style.height = '';
      var s2 = Math.min(1.25, W / 480, H / 950);
      device.style.transform = 'scale(' + s2 + ')';
      FIT = { s: s2, left: 0, top: 0, W: 402 * s2, H: 874 * s2 };
      phoneScale = s2;
    }
    root.style.removeProperty('--s'); root.style.removeProperty('--sn');
    layoutMapVp();
    syncMapViewport(true);
  }
  /* map area: from just under the header (logo) to the bottom of the real screen, full screen width */
  var MAP_TOP = 104;
  function layoutMapVp() {
    var vp = $('mapVp'); if (!vp) return;
    if (IS_PHONE) {
      var s = FIT.s, x0 = -FIT.left / s, y1 = (FIT.H - FIT.top) / s;
      vp.style.left = x0 + 'px'; vp.style.width = (FIT.W / s) + 'px';
      vp.style.top = MAP_TOP + 'px'; vp.style.height = Math.max(100, y1 - MAP_TOP) + 'px';
    } else { vp.style.left = '0'; vp.style.width = '402px'; vp.style.top = MAP_TOP + 'px'; vp.style.height = (874 - MAP_TOP) + 'px'; }
  }
  window.addEventListener('resize', fitPhone);
  window.addEventListener('orientationchange', function () { setTimeout(fitPhone, 160); });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', fitPhone);
    window.visualViewport.addEventListener('scroll', function () {});
  }
  fitPhone();
  /* phone hardening: no page pinch/zoom/scroll/bounce/long-press menu (map pinch + drawing use pointer events) */
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (ev) { document.addEventListener(ev, function (e) { e.preventDefault(); }, { passive: false }); });
  document.addEventListener('touchmove', function (e) {
    if (!IS_PHONE) return; var t = e.target;
    if (e.touches.length > 1 || !(t.closest && t.closest('.lib-grid'))) e.preventDefault();
  }, { passive: false });
  document.addEventListener('dblclick', function (e) { if (IS_PHONE) e.preventDefault(); });
  document.addEventListener('contextmenu', function (e) { if (IS_PHONE && !(e.target.tagName === 'INPUT')) e.preventDefault(); });
  ['drawLogo', 'resLogo', 'mapLogo', 'rmLogo', 'rsLogo', 'bgLogo', 'loginLogo'].forEach(function (id) { $(id).src = IMG._logo; });
  function phonePt(e, el) {
    var r = el.getBoundingClientRect();
    return { x: (e.clientX - r.left) / (r.width / el.offsetWidth), y: (e.clientY - r.top) / (r.height / el.offsetHeight) };
  }
  function toast(msg, ms) {
    var t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toast.h); toast.h = setTimeout(function () { t.classList.add('hidden'); }, ms || 2600);
  }
  function fmtMin(sec) { sec = Math.max(0, Math.ceil(sec)); return Math.floor(sec / 60) + ':' + ('0' + (sec % 60)).slice(-2); }
  function hms(sec) { sec = Math.round(sec); return Math.floor(sec / 3600) + ':' + ('0' + Math.floor(sec % 3600 / 60)).slice(-2) + ':' + ('0' + (sec % 60)).slice(-2); }
  function nOf45(n) { return n + '/' + CFG.TOTAL; }

  /* ================= stroke rendering ================= */
  function strokeLen(pts) { var L = 0; for (var i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; }
  /* d.strokes: arrays of [x,y] in 0..1 box (drawing fitted & centered). */
  function strokeSvg(d, size, lw, redrawSec) {
    var K = 1000, svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 ' + K + ' ' + K); svg.setAttribute('width', size); svg.setAttribute('height', size);
    svg.setAttribute('class', 'stroke-svg' + (redrawSec ? ' redraw' : ''));
    var tot = 0; d.strokes.forEach(function (s) { tot += strokeLen(s) + 0.02; });
    var acc = 0;
    d.strokes.forEach(function (s) {
      var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      var dd = ''; s.forEach(function (q, i) { dd += (i ? 'L' : 'M') + (q[0] * K).toFixed(1) + ' ' + (q[1] * K).toFixed(1); });
      if (s.length === 1) dd += 'l0.1 0';
      p.setAttribute('d', dd); p.setAttribute('pathLength', '1');
      p.setAttribute('stroke-width', (lw * K / size).toFixed(2));
      var share = (strokeLen(s) + 0.02) / tot;
      if (redrawSec) { p.style.setProperty('--d', Math.max(0.06, share * redrawSec).toFixed(3) + 's'); p.style.setProperty('--dl', (acc * redrawSec).toFixed(3) + 's'); }
      acc += share; svg.appendChild(p);
    });
    return svg;
  }
  function isStroke(d) { return d && d.strokes && d.strokes.length && !d.empty; }
  /* element for an animal's drawing: user's strokes, or Thư's art as fallback */
  function drawingEl(a, d, size, lw, redrawSec) {
    if (isStroke(d)) return strokeSvg(d, size, lw, redrawSec);
    var im = document.createElement('img'); im.src = a.img; im.alt = a.name; im.width = size; im.height = size;
    if (!(d && d.seed)) im.className = 'faded-ref';
    im.style.display = 'block'; return im;
  }
  function motionOf(a) { return a.motion || 'bounce'; }
  function LW(size) { return Math.max(1.8, size * CFG.BRUSH / 361 * 1.12); } /* keeps the 8px-brush look at any display size */

  /* ================= DRAW ================= */
  var draw = { animal: null, strokes: [], mode: 'pen', left: CFG.DRAW_SECONDS, timer: null, cur: null, ctx: null, started: 0, running: false };
  var CV_W = 361, CV_H = 469;
  function setupCanvas() {
    var c = $('drawCanvas'), dpr = 2;
    if (c.offsetWidth > 40 && c.offsetHeight > 40) { CV_W = c.offsetWidth; CV_H = c.offsetHeight; }
    c.width = CV_W * dpr; c.height = CV_H * dpr;
    draw.ctx = c.getContext('2d'); draw.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw.ctx.lineCap = 'round'; draw.ctx.lineJoin = 'round';
  }
  function redraw() {
    var ctx = draw.ctx; ctx.clearRect(0, 0, CV_W, CV_H);
    ctx.strokeStyle = '#111'; ctx.lineWidth = CFG.BRUSH * CV_W / 361;
    draw.strokes.forEach(function (s) {
      if (s.erased) return; ctx.beginPath(); ctx.moveTo(s.pts[0].x, s.pts[0].y);
      if (s.pts.length === 1) ctx.lineTo(s.pts[0].x + .1, s.pts[0].y);
      for (var i = 1; i < s.pts.length; i++) ctx.lineTo(s.pts[i].x, s.pts[i].y);
      ctx.stroke();
    });
  }
  function hitStroke(x, y) {
    for (var i = draw.strokes.length - 1; i >= 0; i--) {
      var s = draw.strokes[i]; if (s.erased) continue;
      for (var j = 0; j < s.pts.length; j++) { var dx = s.pts[j].x - x, dy = s.pts[j].y - y; if (dx * dx + dy * dy < 15 * 15) return i; }
    }
    return -1;
  }
  (function bindCanvas() {
    var c = $('drawCanvas');
    function pt(e) { var r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * CV_W, y: (e.clientY - r.top) / r.height * CV_H }; }
    function erase(p) { var i = hitStroke(p.x, p.y); if (i >= 0) { draw.strokes[i].erased = true; redraw(); } }
    c.addEventListener('pointerdown', function (e) {
      if (!draw.running) return; e.preventDefault(); c.setPointerCapture(e.pointerId);
      var p = pt(e);
      if (draw.mode === 'eraser') { draw.erasing = true; erase(p); return; }
      draw.cur = { pts: [p], erased: false }; draw.strokes.push(draw.cur); redraw();
    });
    c.addEventListener('pointermove', function (e) {
      if (!draw.running) return; var p = pt(e);
      if (draw.mode === 'eraser') { if (draw.erasing) erase(p); return; }
      if (!draw.cur) return; var l = draw.cur.pts[draw.cur.pts.length - 1];
      if (Math.hypot(p.x - l.x, p.y - l.y) < 1.5) return; draw.cur.pts.push(p); redraw();
    });
    function up() { draw.cur = null; draw.erasing = false; }
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  })();
  function setTool(m) {
    draw.mode = m; $('toolPen').classList.toggle('sel', m === 'pen'); $('toolEraser').classList.toggle('sel', m === 'eraser');
    $('toolPen').firstChild.src = 'assets/v2/' + (m === 'pen' ? 'pen_sel' : 'pen') + '.svg';
    $('toolEraser').firstChild.src = 'assets/v2/' + (m === 'eraser' ? 'eraser_sel' : 'eraser') + '.svg';
    $('toolUndo').classList.remove('sel');
  }
  $('toolPen').onclick = function () { setTool('pen'); };
  $('toolEraser').onclick = function () { setTool('eraser'); };
  $('toolUndo').onclick = function () {
    for (var i = draw.strokes.length - 1; i >= 0; i--) if (!draw.strokes[i].erased) { draw.strokes.splice(i, 1); break; }
    redraw(); var b = $('toolUndo'); b.classList.add('sel'); setTimeout(function () { b.classList.remove('sel'); }, 220);
  };
  $('btnHint').onclick = function () { var on = !$('hintBox').classList.contains('on'); $('hintBox').classList.toggle('on', on); $('btnHint').classList.toggle('on', on); $('btnHint').firstChild.src = 'assets/v2/' + (on ? 'bulb_on' : 'bulb') + '.svg'; };
  $('btnCheck').onclick = function () { if (draw.running) submitDraw(false); };

  function startDraw(id, withIntro) {
    var a = animalById(id); draw.animal = a; draw.strokes = []; draw.cur = null; draw.left = CFG.DRAW_SECONDS; draw.running = false;
    clearInterval(draw.timer);
    $('drawName').textContent = a.name; $('hintImg').src = a.img;
    $('hintBox').classList.remove('on'); $('btnHint').classList.remove('on'); $('btnHint').firstChild.src = 'assets/v2/bulb.svg';
    var n = drawnCount() + (state.drawings[id] ? 0 : 1); $('drawCount').textContent = nOf45(n);
    setTool('pen');
    show('scr-draw'); setupCanvas(); redraw(); updateTimerUi(); hdAll();
    if (withIntro && !state.onboarded) openCoach(0); else beginTimer();
  }
  function updateTimerUi() {
    $('tbNum').textContent = fmtMin(draw.left);
    $('tbFill').style.transform = 'scaleX(' + Math.max(0, draw.left / CFG.DRAW_SECONDS) + ')';
  }
  function beginTimer() {
    closeCoach(); draw.running = true; draw.started = Date.now(); clearInterval(draw.timer);
    draw.timer = setInterval(function () {
      draw.left = Math.max(0, draw.left - 0.1); updateTimerUi();
      if (draw.left <= 0) submitDraw(true);
    }, 100);
  }
  function normalizeStrokes() {
    var ss = draw.strokes.filter(function (s) { return !s.erased && s.pts.length; });
    if (!ss.length) return [];
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    ss.forEach(function (s) { s.pts.forEach(function (p) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }); });
    var w = Math.max(x1 - x0, 8), h = Math.max(y1 - y0, 8), sc = 0.92 / Math.max(w, h);
    var ox = 0.5 - (x0 + w / 2) * sc, oy = 0.5 - (y0 + h / 2) * sc;
    return ss.map(function (s) { return s.pts.map(function (p) { return [Math.round((p.x * sc + ox) * 1000) / 1000, Math.round((p.y * sc + oy) * 1000) / 1000]; }); });
  }
  function submitDraw(auto) {
    if (!draw.running) return; draw.running = false; clearInterval(draw.timer);
    var strokes = normalizeStrokes(), id = draw.animal.id;
    if (!state.drawings[id]) state.order.push(id);
    state.drawings[id] = { strokes: strokes, empty: !strokes.length, sec: Math.round(CFG.DRAW_SECONDS - draw.left), auto: !!auto, at: Date.now() };
    state.loc = id; saveState(); openResult(id);
  }

  /* ---- coach (Quét mã lần 1 + Hướng dẫn 1–6) ---- */
  var COACH = [
    { t: 'Bạn có 60 giây để vẽ\ncon vật ở mỗi chuồng', spot: null },
    { t: 'Thanh đếm ngược:\nThời gian còn lại của bạn' },
    { t: 'Bút vẽ:\nVật phẩm giúp bạn vẽ' },
    { t: 'Tẩy xóa:\nXóa theo từng nét' },
    { t: 'Hoàn tác\nQuay lại thao tác trước' },
    { t: 'Gợi ý\nNét vẽ các con vật', last: true }
  ];
  var coachI = 0;
  var COACH_TARGET = [null, 'timeBar', 'toolPen', 'toolEraser', 'toolUndo', 'btnHint'];
  function phoneBox() { return $('phone').getBoundingClientRect(); }
  function placeCoachCard(card, avoid) {
    var pb = phoneBox(), ph = $('phone').clientHeight, pw = $('phone').clientWidth;
    var ch = card.offsetHeight || 150, cw = Math.min(card.offsetWidth || 300, pw - 16);
    var left = Math.max(8, (pw - cw) / 2), top;
    if (!avoid) top = Math.max(8, (ph - ch) / 2);
    else {
      var spaceBelow = ph - (avoid.top + avoid.height), spaceAbove = avoid.top;
      if (spaceBelow >= ch + 16) top = avoid.top + avoid.height + 12;
      else if (spaceAbove >= ch + 16) top = avoid.top - ch - 12;
      else top = Math.max(8, (ph - ch) / 2);
    }
    card.style.left = left + 'px';
    card.style.top = Math.max(8, Math.min(ph - ch - 8, top)) + 'px';
  }
  /* v2 coach: Figma positions per step (card, highlight blob, highlighted icon drawn above the dim) */
  var COACH_V2 = [
    { card: [45, 350] },
    { card: [45, 197], lift: 'timeBar' },
    { card: [42, 515], blob: [164, 690], ic: ['pen_coach', 180, 698, 40] },
    { card: [42, 515], blob: [266, 690], ic: ['eraser_coach', 282, 698, 40] },
    { card: [42, 515], blob: [62, 690], ic: ['undo_coach', 78, 698, 40] },
    { card: [43, 273], blob: [297, 195], ic: ['bulb_coach', 321, 211, 24] }
  ];
  function openCoach(i) {
    coachI = i; var s = COACH[i], v = COACH_V2[i], co = $('coach'); co.classList.remove('hidden');
    var card = $('coachCard'), blob = $('coachBlob'), ic = $('coachIcon');
    card.style.left = v.card[0] + 'px'; card.style.top = v.card[1] + 'px'; card.classList.toggle('last', !!s.last);
    blob.classList.toggle('hidden', !v.blob); ic.classList.toggle('hidden', !v.ic);
    if (v.blob) { blob.style.left = v.blob[0] + 'px'; blob.style.top = v.blob[1] + 'px'; }
    if (v.ic) { ic.src = 'assets/v2/' + v.ic[0] + '.svg'; ic.style.left = v.ic[1] + 'px'; ic.style.top = v.ic[2] + 'px'; ic.style.width = ic.style.height = v.ic[3] + 'px'; }
    $('timeBar').classList.toggle('lift', v.lift === 'timeBar');
    $('coachText').textContent = s.t;
    $('coachSkip').classList.toggle('hidden', !!s.last); $('coachNext').textContent = s.last ? 'Bắt đầu' : 'Tiếp tục';
    $('coachDots').innerHTML = COACH.map(function (_, k) { return '<i class="' + (k === i ? 'on' : '') + '"></i>'; }).join('');
  }
  function closeCoach() { $('coach').classList.add('hidden'); $('timeBar').classList.remove('lift'); if (!state.onboarded) { state.onboarded = true; saveState(); } }
  $('coachNext').onclick = function () { if (coachI >= COACH.length - 1) beginTimer(); else openCoach(coachI + 1); };
  $('coachSkip').onclick = function () { beginTimer(); };

  /* ================= RESULT (showcase) ================= */
  /* black line-art celebration: confetti strips, starbursts, sparkles, arcs (reference-style, monochrome) */
  var NSV = 'http://www.w3.org/2000/svg', celebAnims = [];
  function celebClear(svg) { celebAnims.forEach(function (a) { try { a.cancel(); } catch (e) {} }); celebAnims = []; svg.innerHTML = ''; }
  /* Celebration = Thư's own 18 confetti pieces (Figma Showcase, Group 30).
     1) they burst out of the drawing's strokes, overshoot a little, spin and settle on their designed spots;
     2) then, like the reference confetti-burst loop, small pops of the same pieces fly out radially from a
        point on the drawing, decelerate, spin and fade (~0.9 s), one after another. */
  var cfTimers = [];
  function cfClear() { cfTimers.forEach(clearTimeout); cfTimers = []; var c = $('confetti'); if (c) c.innerHTML = ''; }
  function celebrate(svg) {
    celebClear(svg); cfClear();
    var layer = $('confetti'), P = (window.CONFETTI && CONFETTI.pieces) || []; if (!layer || !P.length) return;
    /* source points on the user's strokes, in 402x874 frame coordinates */
    var SRC = [], lr = layer.getBoundingClientRect(), k = lr.width / 402 || 1;
    try {
      Array.prototype.forEach.call($('resArt').querySelectorAll('path'), function (p) {
        var L = p.getTotalLength(), m = p.getScreenCTM(); if (!L || !m) return;
        for (var t = 0; t <= 1.001; t += .125) { var q = p.getPointAtLength(t * L), pt = new DOMPoint(q.x, q.y).matrixTransform(m); SRC.push([(pt.x - lr.left) / k, (pt.y - lr.top) / k]); }
      });
    } catch (e) {}
    if (!SRC.length) { var A = CONFETTI.art; for (var si = 0; si < 12; si++) SRC.push([A[0] + A[2] * (.25 + .5 * ((si * 5) % 12) / 11), A[1] + A[3] * (.3 + .4 * ((si * 7) % 12) / 11)]); }
    var CX = 201, CY = 405;
    function piece(pc) { var e = document.createElement('div'); e.className = 'cf'; e.innerHTML = pc.svg; var b = pc.b; e.style.left = b[0] + 'px'; e.style.top = b[1] + 'px'; e.style.width = b[2] + 'px'; e.style.height = b[3] + 'px'; layer.appendChild(e); return e; }
    function run(e, kf, o) { var a = e.animate(kf, o); celebAnims.push(a); return a; }
    /* 1) main burst: each piece from the nearest stroke point towards its own designed spot */
    P.forEach(function (pc, i) {
      var e = piece(pc), b = pc.b, cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2, best = SRC[0], bd = 1e9;
      SRC.forEach(function (q) { var d = (q[0] - cx) * (q[0] - cx) + (q[1] - cy) * (q[1] - cy); if (d < bd) { bd = d; best = q; } });
      var dx = best[0] - cx, dy = best[1] - cy, ox = -dx * .12, oy = -dy * .12, sp = (i % 2 ? 1 : -1) * (120 + (i * 37) % 120), dly = (i * 23) % 140;
      run(e, [
        { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.2) rotate(' + sp + 'deg)', opacity: 0 },
        { transform: 'translate(' + dx * .9 + 'px,' + dy * .9 + 'px) scale(.45) rotate(' + sp * .8 + 'deg)', opacity: 1, offset: .08 },
        { transform: 'translate(' + ox + 'px,' + oy + 'px) scale(1.12) rotate(' + (-sp * .06) + 'deg)', opacity: 1, offset: .62 },
        { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1 }
      ], { duration: 950, delay: dly, fill: 'backwards', easing: 'cubic-bezier(.12,.8,.25,1)' });
      run(e, [{ transform: 'translate(0,0) rotate(0deg)' }, { transform: 'translate(' + ((i % 3) - 1) * 2 + 'px,' + (2 + i % 3) + 'px) rotate(' + ((i % 2 ? 1 : -1) * (4 + i % 4)) + 'deg)' }],
        { duration: 1500 + (i % 5) * 160, delay: dly + 960, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out', composite: 'add' });
    });
    /* 2) repeating pops (reference: radial burst, fast out, slow down, spin, fade) */
    var popN = 0;
    function pop() {
      if (curScreen !== 'scr-result') return;
      var o = SRC[(popN * 7 + 3) % SRC.length]; popN++;
      for (var j = 0; j < 9; j++) {
        var pc = P[(popN * 5 + j * 2) % P.length], b = pc.b, e = piece({ b: [o[0] - b[2] * .3, o[1] - b[3] * .3, b[2] * .6, b[3] * .6], svg: pc.svg });
        var an = (j / 9) * Math.PI * 2 + popN * .7, R = 55 + ((j * 29 + popN * 13) % 50), rot = (j % 2 ? 1 : -1) * (90 + (j * 41) % 160);
        var a = e.animate([
          { transform: 'translate(0,0) scale(.3) rotate(0deg)', opacity: 0 },
          { transform: 'translate(' + Math.cos(an) * R * .55 + 'px,' + Math.sin(an) * R * .55 + 'px) scale(1) rotate(' + rot * .4 + 'deg)', opacity: 1, offset: .18 },
          { transform: 'translate(' + Math.cos(an) * R + 'px,' + (Math.sin(an) * R + 10) + 'px) scale(.9) rotate(' + rot + 'deg)', opacity: 0 }
        ], { duration: 900, easing: 'cubic-bezier(.05,.7,.3,1)', fill: 'forwards' });
        a.onfinish = (function (el) { return function () { el.remove(); }; })(e);
      }
      cfTimers.push(setTimeout(pop, 1700));
    }
    cfTimers.push(setTimeout(pop, 1300));
  }
  var resTimers = [];
  var REDRAW_SEC = 2.2;
  function openResult(id) {
    var a = animalById(id), d = state.drawings[id];
    resTimers.forEach(clearTimeout); resTimers = [];
    $('resName').textContent = a.name; $('resCount').textContent = nOf45(drawnCount());
    var art = $('resArt'); art.innerHTML = '';
    var wrap = document.createElement('div'); wrap.className = 'mo-wrap';
    var rs = Math.max(96, Math.min(262, Math.floor(Math.min(art.clientWidth || 262, (art.clientHeight || 262) * 0.9))));
    wrap.style.setProperty('--mo', Math.max(10, Math.min(36, Math.round(rs * 0.14))) + 'px');
    wrap.style.setProperty('--mo-slide', Math.max(16, Math.min(56, Math.round(rs * 0.2))) + 'px');
    wrap.appendChild(drawingEl(a, d, rs, LW(rs), isStroke(d) ? REDRAW_SEC : 0)); art.appendChild(wrap);
    var rays = $('rays'); celebClear(rays); cfClear();
    var f = $('resFact'); f.classList.remove('on');
    f.innerHTML = '<span class="t">Tin tức lớn</span>' + (a.fact || CFG.FALLBACK_FACT);
    show('scr-result');
    var t0 = isStroke(d) ? REDRAW_SEC * 1000 + 150 : 300;
    resTimers.push(setTimeout(function () { wrap.classList.add('mo-' + motionOf(a)); celebrate(rays); f.classList.add('on'); }, t0));
  }
  $('resNext').onclick = function () { if (!state.loggedIn) openLogin(); else openMap(); };

  /* ================= LOGIN ================= */
  function openLogin() { show('scr-login'); }
  $('btnGoogle').onclick = function () { state.loggedIn = true; if (!state.name) state.name = ''; saveState(); openMap(); };


  /* ================= MAP (zoom / pan / pinch, full-screen under UI) ================= */
  var VW = 402, VH = 874;
  var mv = { s: 1, x: 0, y: 0 }, MINS = VW / WW, MAXS = 3.6, S0 = 0.75;
  fitPhone();
  var nav = { mode: 'idle', target: null, route: null, raf: 0 };
  var vp = $('mapVp'), world = $('mapWorld');
  function artYLimits(x0, x1) {
    var T = window.MAP_TOP_PROFILE, B = window.MAP_BOT_PROFILE; if (!T || !B) return [0, WH];
    var n = T.length, i0 = Math.max(0, Math.floor(x0 / WW * n)), i1 = Math.min(n - 1, Math.floor(x1 / WW * n)), t = WH, b = 0;
    for (var i = i0; i <= i1; i++) { t = Math.min(t, T[i]); b = Math.max(b, B[i]); }
    return [Math.max(0, t - 6), Math.min(WH, b + 6)];
  }
  function applyMv(anim) {
    mv.s = Math.min(MAXS, Math.max(MINS, mv.s));
    var mw = WW * mv.s, mh = WH * mv.s;
    mv.x = mw <= VW ? (VW - mw) / 2 : Math.min(0, Math.max(VW - mw, mv.x));
    /* vertical limits follow the drawn art in the visible columns, so the map never shows an empty strip under the header */
    var lim = artYLimits(-mv.x / mv.s, (VW - mv.x) / mv.s);
    for (var it = 0; it < 4 && (lim[1] - lim[0]) * mv.s < VH && mv.s < MAXS; it++) {
      /* not enough drawn height in these columns: zoom in just enough (about the view centre) to cover */
      var ns = Math.min(MAXS, VH / (lim[1] - lim[0]) * 1.01), cxw = (VW / 2 - mv.x) / mv.s; mv.s = ns; mw = WW * ns; mh = WH * ns;
      mv.x = Math.min(0, Math.max(VW - mw, VW / 2 - cxw * ns)); lim = artYLimits(-mv.x / mv.s, (VW - mv.x) / mv.s);
    }
    var padB = Math.max(0, VH - (685 - MAP_TOP) + 18); /* white room under the map so its bottom edge can be dragged above the 'Gần bạn nhất' pill */
    var yMax = -lim[0] * mv.s, yMin = VH - lim[1] * mv.s - padB;
    mv.y = (yMin > yMax ? yMax : Math.min(yMax, Math.max(yMin, mv.y)));
    world.style.transition = anim ? 'transform .55s cubic-bezier(.3,.7,.2,1)' : 'none';
    world.style.transform = 'translate(' + mv.x + 'px,' + mv.y + 'px) scale(' + mv.s + ')';
    world.style.setProperty('--inv', (1 / mv.s).toFixed(4));
  }
  function zoomAt(f, cx, cy) {
    var ns = Math.min(MAXS, Math.max(MINS, mv.s * f)); f = ns / mv.s;
    mv.x = cx - (cx - mv.x) * f; mv.y = cy - (cy - mv.y) * f; mv.s = ns; applyMv(false);
  }
  function wpx(pct) { return { x: pct.x * WW / 100, y: pct.y * WH / 100 }; }
  function centerOn(pct, s, sy, anim) {
    var p = wpx(pct); if (s) mv.s = s; mv.s = Math.min(MAXS, Math.max(MINS, mv.s));
    mv.x = VW / 2 - p.x * mv.s; mv.y = (sy || VH / 2) - p.y * mv.s; applyMv(anim);
  }
  function fitPts(pcts, top, bottom, anim) {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    pcts.forEach(function (q) { var p = wpx(q); x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); });
    var w = Math.max(x1 - x0, 60), h = Math.max(y1 - y0, 60), availH = VH - top - bottom;
    mv.s = Math.min((VW - 90) / w, (availH - 70) / h); mv.s = Math.min(MAXS * .6, Math.max(MINS, mv.s));
    mv.x = VW / 2 - (x0 + w / 2) * mv.s; mv.y = top + availH / 2 - (y0 + h / 2) * mv.s; applyMv(anim);
  }
  var dragMoved = false;
  (function bindMapGestures() {
    var ptrs = {}, last = null;
    function vpPt(e) { return phonePt(e, vp); }
    vp.addEventListener('wheel', function (e) { e.preventDefault(); var p = vpPt(e); zoomAt(Math.exp(-e.deltaY * 0.0016), p.x, p.y); }, { passive: false });
    vp.addEventListener('pointerdown', function (e) { ptrs[e.pointerId] = vpPt(e); dragMoved = false; last = null; vp.classList.add('drag'); });
    window.addEventListener('pointermove', function (e) {
      if (!ptrs[e.pointerId]) return; var p = vpPt(e), keys = Object.keys(ptrs);
      if (keys.length >= 2) {
        var o = ptrs[keys[0] == e.pointerId ? keys[1] : keys[0]], prev = ptrs[e.pointerId];
        var d0 = Math.hypot(prev.x - o.x, prev.y - o.y), d1 = Math.hypot(p.x - o.x, p.y - o.y);
        if (d0 > 5) zoomAt(d1 / d0, (p.x + o.x) / 2, (p.y + o.y) / 2);
        dragMoved = true;
      } else {
        var dx = p.x - ptrs[e.pointerId].x, dy = p.y - ptrs[e.pointerId].y;
        if (Math.abs(dx) + Math.abs(dy) > 0 && (dragMoved || Math.abs(dx) + Math.abs(dy) > 3)) { dragMoved = true; nav.follow = false; mv.x += dx; mv.y += dy; applyMv(false); }
        else return;
      }
      ptrs[e.pointerId] = p;
    });
    function end(e) { delete ptrs[e.pointerId]; if (!Object.keys(ptrs).length) { vp.classList.remove('drag'); setTimeout(function () { dragMoved = false; }, 30); } }
    window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
  })();

  /* markers */
  function renderMarkers() {
    var box = $('mapMarkers'); box.innerHTML = '';
    CFG.ANIMALS.forEach(function (a) {
      var d = state.drawings[a.id], el = document.createElement('div');
      el.className = 'mk ' + (d ? 'drawn' : 'undrawn') + (nav.target && nav.target !== a.id ? ' dim' : '') + (nav.target === a.id ? ' target' : '');
      var bx = a.box || { x: a.mapX * WW / 100 - 50, y: a.mapY * WH / 100 - 50, w: 100, h: 100 };
      el.style.left = bx.x + 'px'; el.style.top = bx.y + 'px'; el.style.width = bx.w + 'px'; el.style.height = bx.h + 'px'; el.dataset.id = a.id;
      var b = document.createElement('div'); b.className = 'fig'; b.style.animationDelay = (-(CFG.ANIMALS.indexOf(a) % 5) * 0.23).toFixed(2) + 's';
      /* undrawn: Thư's hint picture at 15%; drawn: the user's drawing in the same slot */
      b.appendChild(drawingEl(a, d, bx.w, LW(bx.w) * 1.15, 0)); if (!d) b.firstChild.className = '';
      el.appendChild(b);
      el.addEventListener('click', function (ev) { if (dragMoved) return; ev.stopPropagation(); if (nav.mode === 'nav') return; openDir(a.id); });
      box.appendChild(el);
    });
    $('libCount').textContent = nOf45(drawnCount());
  }
  function placeUser(pct) { var p = wpx(pct); var u = $('userLoc'); u.style.left = p.x + 'px'; u.style.top = p.y + 'px'; }
  function locPct(id) { var a = animalById(id); return nodePos(attachId(id)) || (a ? { x: a.mapX, y: a.mapY } : { x: 50, y: 93 }); }
  function drawRoute(pts) {
    var svg = $('mapSvg'); svg.innerHTML = ''; if (!pts || pts.length < 2) return;
    var d = pts.map(function (q, i) { var p = wpx(q); return (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1); }).join('');
    ['#ffffff:13', '#111111:6'].forEach(function (c) {
      var p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); p.setAttribute('fill', 'none');
      p.setAttribute('stroke', c.split(':')[0]); p.setAttribute('stroke-width', c.split(':')[1]); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(p);
    });
  }
  function nfcHint() { return IS_PHONE ? 'Chạm để quét NFC' : 'Nhấn Enter để quét NFC'; }
  function nearInfo() { return nearestUndrawn(state.loc); }
  function refreshNear() {
    if (nav.mode === 'nav') return;
    var a = nav.target && animalById(nav.target);
    $('nearPill').classList.toggle('nfc', nav.mode === 'arrived' && !!a);
    if (nav.mode === 'arrived' && a) { $('nearT1').textContent = 'Đã đến nơi!'; $('nearT2').textContent = nfcHint() + ' · ' + a.name; return; }
    var n = nearInfo();
    $('nearT1').textContent = 'Gần bạn nhất';
    $('nearT2').textContent = n ? 'Chuồng ' + n.animal.name + ' - ' + Math.round(n.route ? n.route.dist : 0) + 'm' : 'Đã vẽ hết ' + CFG.ANIMALS.length + ' chuồng';
  }
  function setSheetUi(on) { $('scr-map').classList.toggle('sheet-open', on); ['btnLib', 'btnLocate', 'nearPill', 'btnFinish'].forEach(function (i) { $(i).classList.toggle('hidden', on); }); }

  function openMap() {
    nav.mode = 'idle'; nav.target = null; cancelAnimationFrame(nav.raf); $('nearPill').classList.remove('nfc');
    $('mapBg').src = MAP_URI; renderMarkers(); drawRoute(null); refreshNear(); setSheetUi(false);
    ['libCard', 'libDim', 'dirSheet', 'cfCard', 'cfDim'].forEach(function (i) { $(i).classList.add('hidden'); });
    placeUser(locPct(state.loc)); show('scr-map'); layoutMapVp(); syncMapViewport(false);
    centerOn(locPct(state.loc), S0, VH * 0.45, false);
  }
  $('btnLocate').onclick = function () { nav.follow = false; centerOn(locPct(userNow || state.loc), Math.max(mv.s, 1.3), VH * 0.45, true); };
  var userNow = null;

  /* directions (Map 2) */
  function openDir(id) {
    var a = animalById(id); nav.target = id; nav.mode = 'dir';
    var sp = routeBetween(state.loc, id); nav.route = sp;
    var dist = sp ? sp.dist : 0;
    $('dirName').textContent = 'Chuồng ' + a.name; $('dirDist').textContent = Math.round(dist) + 'm';
    $('dirTime').textContent = Math.max(1, Math.round(dist / 80)) + ' phút';
    $('dirSheet').classList.remove('hidden'); setSheetUi(true); renderMarkers();
    var pts = sp ? pathPoints(sp.path) : [locPct(id)]; nav.pts = pts; drawRoute(pts);
    fitPts(pts.concat([locPct(state.loc)]), 90, 210, true);
  }
  $('dirClose').onclick = function () { nav.mode = 'idle'; nav.target = null; drawRoute(null); $('dirSheet').classList.add('hidden'); setSheetUi(false); renderMarkers(); refreshNear(); };
  $('dirGo').onclick = function () { startNav(); };
  $('nearPill').onclick = function () {
    if (nav.mode === 'arrived') return nfcScan();
    if (nav.mode === 'nav') { return arrive(); }
    var n = nearInfo(); if (n) openDir(n.animal.id);
  };

  /* en route (Map 3) -> arrived (Map 4) */
  function startNav() {
    var a = animalById(nav.target); if (!a) return;
    $('dirSheet').classList.add('hidden'); setSheetUi(false); nav.mode = 'nav'; nav.follow = true;
    var pts = nav.pts && nav.pts.length > 1 ? nav.pts : [locPct(state.loc), locPct(a.id)];
    var cum = [0]; for (var i = 1; i < pts.length; i++) { var p0 = wpx(pts[i - 1]), p1 = wpx(pts[i]); cum.push(cum[i - 1] + Math.hypot(p1.x - p0.x, p1.y - p0.y)); }
    var L = cum[cum.length - 1] || 1, dur = Math.min(11000, Math.max(5000, L * 22)), total = nav.route ? nav.route.dist : 0, t0 = performance.now();
    mv.s = Math.max(mv.s, 1.5);
    nav.run = true; $('nearT1').textContent = 'Trên đường đến';
    function frame(now) {
      if (nav.mode !== 'nav') return;
      var u = Math.min(1, (now - t0) / dur), d = u * L, i = 1; while (i < cum.length - 1 && cum[i] < d) i++;
      var f = (d - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]), A = pts[i - 1], B = pts[i];
      var pos = { x: A.x + (B.x - A.x) * f, y: A.y + (B.y - A.y) * f }; userNow = pos; placeUser(pos);
      $('nearT2').textContent = 'Chuồng ' + a.name + ' - Còn ' + Math.max(0, Math.round(total * (1 - u))) + 'm';
      if (nav.follow) { var p = wpx(pos); mv.x += (VW / 2 - p.x * mv.s - mv.x) * 0.12; mv.y += (VH * .45 - p.y * mv.s - mv.y) * 0.12; applyMv(false); }
      if (u >= 1) { arrive(); return; }
      nav.raf = requestAnimationFrame(frame);
    }
    nav.raf = requestAnimationFrame(frame);
  }
  function arrive() {
    cancelAnimationFrame(nav.raf); var a = animalById(nav.target); if (!a) return;
    nav.mode = 'arrived'; userNow = locPct(a.id); placeUser(userNow); drawRoute(null);
    $('nearPill').classList.add('nfc'); $('nearT1').textContent = 'Đã đến nơi!'; $('nearT2').textContent = nfcHint() + ' · ' + a.name; renderMarkers();
    toast(IS_PHONE ? 'Chạm vào ô tối bên dưới để quét NFC' : 'Nhấn Enter (hoặc chạm vào ô bên dưới) để quét NFC', 4200);
  }
  /* Enter = NFC scan */
  function nfcScan() {
    var id = nav.target; if (!id) { var n = nearInfo(); id = n ? n.animal.id : null; }
    if (!id) { toast('Bạn đã vẽ hết các chuồng có sẵn rồi'); return; }
    cancelAnimationFrame(nav.raf); nav.mode = 'idle'; userNow = null; state.loc = id; saveState();
    startDraw(id, false);
  }

  /* library (Thư viện) */
  function openLib() {
    var g = $('libGrid'); g.innerHTML = '';
    CFG.ANIMALS.forEach(function (a) {
      var d = state.drawings[a.id], it = document.createElement('div'); it.className = 'lib-item ' + (d ? 'drawn' : 'undrawn');
      var th = document.createElement('div'); th.className = 'th'; th.appendChild(drawingEl(a, d, 72, 2.2, 0)); it.appendChild(th);
      var b = document.createElement('b'); b.textContent = a.name; it.appendChild(b);
      var sp = a.id === state.loc ? null : routeBetween(state.loc, a.id), s = document.createElement('small');
      s.textContent = a.id === state.loc ? 'Đang ở đây' : Math.round(sp ? sp.dist : 0) + ' m'; it.appendChild(s);
      it.onclick = function () { closeLib(); openDir(a.id); }; g.appendChild(it);
    });
    $('libHeadCount').textContent = nOf45(drawnCount()); g.scrollTop = 0;
    $('libDim').classList.remove('hidden'); $('libCard').classList.remove('hidden');
  }
  function closeLib() { $('libDim').classList.add('hidden'); $('libCard').classList.add('hidden'); }
  $('btnLib').onclick = openLib; $('libClose').onclick = closeLib; $('libDim').onclick = closeLib;

  /* finish journey */
  $('btnFinish').onclick = function () {
    if (!drawnCount()) { toast('Hãy vẽ ít nhất một chuồng trước nhé'); return; }
    $('cfDim').classList.remove('hidden'); $('cfCard').classList.remove('hidden');
  };
  function closeCf() { $('cfDim').classList.add('hidden'); $('cfCard').classList.add('hidden'); }
  $('cfBack').onclick = closeCf; $('cfDim').onclick = closeCf;
  $('cfOk').onclick = function () { closeCf(); cancelAnimationFrame(nav.raf); openRecapMap(); };

  /* ================= RECAP MAP (Strava style) ================= */
  var rm = { raf: 0, tour: null };
  function computeTour() {
    var ids = ['cong-a'].concat(state.order), all = [], dist = 0, wps = [];
    for (var i = 0; i < ids.length - 1; i++) {
      var sp = routeBetween(ids[i], ids[i + 1]); if (!sp) continue; dist += sp.dist;
      var pts = pathPoints(sp.path); all = all.concat(i ? pts.slice(1) : pts); wps.push(all.length - 1);
    }
    var sec = dist / 1.1; state.order.forEach(function (id) { sec += (state.drawings[id] && state.drawings[id].sec) || 30; });
    var cum = [0]; for (var k = 1; k < all.length; k++) { var a = wpx(all[k - 1]), b = wpx(all[k]); cum.push(cum[k - 1] + Math.hypot(b.x - a.x, b.y - a.y)); }
    return { pts: all, cum: cum, len: cum[cum.length - 1] || 1, dist: dist, sec: sec, wps: wps, count: state.order.length };
  }
  var RMX = 36, RMY = 312, RMW = 331, RMH = 420; /* inner area of Thư's recap frame (design units) */
  function rmView(tour) {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    tour.pts.forEach(function (q) { var p = wpx(q); x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); });
    var pad = 120; x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
    var asp = RMW / RMH;
    var w = x1 - x0, h = y1 - y0;
    if (w / h > asp) { var nh = w / asp; y0 -= (nh - h) / 2; h = nh; } else { var nw = h * asp; x0 -= (nw - w) / 2; w = nw; }
    x0 = w >= WW ? (WW - w) / 2 : Math.max(0, Math.min(WW - w, x0)); y0 = h >= WH ? (WH - h) / 2 : Math.max(0, Math.min(WH - h, y0));
    return { x: x0, y: y0, w: w, h: h };
  }
  function posAtLen(tour, d) {
    var cum = tour.cum, i = 1; while (i < cum.length - 1 && cum[i] < d) i++;
    var f = (d - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]), A = tour.pts[i - 1], B = tour.pts[i];
    return { x: A.x + (B.x - A.x) * f, y: A.y + (B.y - A.y) * f };
  }
  function openRecapMap() {
    rmStop(); var tour = computeTour(); rm.tour = tour; show('scr-recap-map'); rmPlay();
  }
  function rmStop() { cancelAnimationFrame(rm.raf); }
  function rmPlay() {
    rmStop(); var tour = rm.tour || computeTour(), v = rmView(tour), svg = $('rmSvg'); svg.innerHTML = '';
    var NS = 'http://www.w3.org/2000/svg';
    svg.setAttribute('viewBox', [v.x, v.y, v.w, v.h].join(' '));
    var im = document.createElementNS(NS, 'image'); im.setAttribute('href', MAP_URI); im.setAttribute('width', WW); im.setAttribute('height', WH); svg.appendChild(im);
    var wash = document.createElementNS(NS, 'rect'); wash.setAttribute('x', v.x); wash.setAttribute('y', v.y); wash.setAttribute('width', v.w); wash.setAttribute('height', v.h); wash.setAttribute('fill', '#efecf1'); wash.setAttribute('opacity', '0'); svg.appendChild(wash);
    var d = tour.pts.map(function (q, i) { var p = wpx(q); return (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1); }).join('');
    var unit = v.w / RMW;
    function mkp(color, w, drawn) { var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', color); p.setAttribute('stroke-width', w * unit); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); p.setAttribute('pathLength', '1'); p.setAttribute('stroke-dasharray', '1.001'); p.setAttribute('stroke-dashoffset', drawn ? '1.001' : '0'); svg.appendChild(p); return p; }
    mkp('#c8c5cc', 2.4, false).setAttribute('opacity', '0.55');
    var p1 = mkp('#fff', 6.4, true), p2 = mkp('#111', 3.2, true);
    var AS = 38 * unit, dots = state.order.map(function (id) {
      var a = animalById(id), d = state.drawings[id], el;
      var bx = a.box || { x: a.mapX * WW / 100 - AS / 2, y: a.mapY * WH / 100 - AS, w: AS, h: AS };
      if (isStroke(d)) { el = strokeSvg(d, bx.w, LW(bx.w) * 1.15, 0); el.setAttribute('width', bx.w); el.setAttribute('height', bx.h); el.setAttribute('x', bx.x); el.setAttribute('y', bx.y); }
      else { el = document.createElementNS(NS, 'image'); el.setAttribute('href', a.img); el.setAttribute('width', bx.w); el.setAttribute('height', bx.h); el.setAttribute('x', bx.x); el.setAttribute('y', bx.y); if (!(d && d.seed)) el.setAttribute('opacity', CFG.HINT_OPACITY); }
      el.style.transition = 'opacity .35s'; el.dataset.op = (el.getAttribute('opacity') || 1); el.style.opacity = .22; svg.appendChild(el); return el;
    });
    var me = document.createElementNS(NS, 'circle'); me.setAttribute('r', 9 * unit); me.setAttribute('fill', '#2d7ff9'); me.setAttribute('stroke', '#fff'); me.setAttribute('stroke-width', 3.2 * unit); svg.appendChild(me);
    var t0 = performance.now(), DUR = Math.max(7200, 850 * Math.max(1, tour.count));
    function frame(now) {
      var u = Math.min(1, (now - t0) / DUR); u = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      p1.setAttribute('stroke-dashoffset', (1.001 * (1 - u)).toFixed(4)); p2.setAttribute('stroke-dashoffset', (1.001 * (1 - u)).toFixed(4));
      var q = posAtLen(tour, u * tour.len), p = wpx(q); me.setAttribute('cx', p.x); me.setAttribute('cy', p.y);
      var reached = 0; tour.wps.forEach(function (w, i) { if (tour.cum[w] <= u * tour.len + 0.5) { reached = i + 1; dots[i].style.opacity = dots[i].dataset.op; } });
      $('stKm').textContent = (tour.dist * u / 1000).toFixed(2) + ' km'; $('stTime').textContent = hms(tour.sec * u); $('stCount').textContent = nOf45(u >= 1 ? tour.count : reached);
      if (now - t0 < DUR) rm.raf = requestAnimationFrame(frame);
    }
    rm.raf = requestAnimationFrame(frame);
  }
  $('rmReplay').onclick = function () { rmStop(); openMap(); }; $('rmNext').onclick = function () { openRecapShow(); };


  /* ================= RECAP SHOWCASE (carousel only) ================= */
  var car = { timers: [], idx: 0, list: [], el: null, busy: false, drag: null };
  function carStop() { car.timers.forEach(clearTimeout); car.timers = []; }
  function openRecapShow() { show('scr-recap-show'); carPlay(); }
  function carLabels() {
    var a = car.list[car.idx]; if (!a) return;
    $('carName').textContent = a.name; $('carCount').textContent = nOf45(car.idx + 1);
    Array.prototype.forEach.call($('carDots').children, function (n, k) { n.classList.toggle('on', k === car.idx); });
  }
  function carFitSize() {
    var st = $('carStage'), w = (st && st.clientWidth) || 0, h = (st && st.clientHeight) || 0;
    var ph = ($('phone') && $('phone').clientHeight) || 800, pw = ($('phone') && $('phone').clientWidth) || 400;
    if (h < 40) h = Math.round(ph * (ph < pw ? .42 : .4));
    if (w < 40) w = pw;
    var mo = Math.max(8, Math.min(28, Math.round(h * 0.07)));
    var slide = Math.max(12, Math.min(56, Math.round(Math.min(w, h) * 0.14)));
    var size = Math.max(64, Math.min(300, Math.floor(Math.min(w * 0.58, h - mo * 2 - 24))));
    return { size: size, mo: mo, slide: slide, short: h < 240 };
  }
  function carMake(i) {
    var a = car.list[i], d = state.drawings[a.id], el = document.createElement('div'); el.className = 'car-item';
    var fit = carFitSize(), size = fit.size;
    var ca = document.createElement('div'); ca.className = 'ca mo-' + motionOf(a);
    ca.style.setProperty('width', size + 'px', 'important');
    ca.style.setProperty('height', size + 'px', 'important');
    ca.style.setProperty('max-width', size + 'px', 'important');
    ca.style.setProperty('max-height', size + 'px', 'important');
    ca.style.setProperty('--mo', fit.mo + 'px');
    ca.style.setProperty('--mo-slide', fit.slide + 'px');
    el._fit = fit;
    ca.appendChild(drawingEl(a, d, size, LW(size), 0));
    el.appendChild(ca);
    $('carStage').appendChild(el); return el;
  }
  /* dir=+1: next (enters from the left, leaves to the right — like the autoplay); dir=-1: previous (mirror) */
  function carGo(i, dir, instant) {
    var n = car.list.length; if (!n) return; carStop();
    var old = car.el, from = old ? (old._dx || 0) : 0, el = carMake(i); car.idx = i; car.el = el; car.busy = true; carLabels();
    var W = Math.max(280, ($('carStage') && $('carStage').clientWidth) || $('phone').clientWidth || 400);
    if (old) {
      old.style.pointerEvents = 'none';
      var oa = old.animate([{ transform: 'translateX(' + from + 'px) scale(1)', opacity: 1 }, { transform: 'translateX(' + (from + dir * W * .15) + 'px) scale(.6)', opacity: 1, offset: .35 }, { transform: 'translateX(' + dir * W + 'px) scale(.2)', opacity: 0 }], { duration: 650, easing: 'ease-in', fill: 'forwards' });
      oa.onfinish = function () { if (old.parentNode) old.parentNode.removeChild(old); };
    }
    el.style.opacity = 0;
    var peak = (el._fit && el._fit.short) ? 1.06 : 1.14;
    var ea = el.animate([{ transform: 'translateX(' + -dir * W + 'px) scale(.2)', opacity: 0 }, { transform: 'translateX(' + -dir * W * .1 + 'px) scale(.5)', opacity: 1, offset: .45 }, { transform: 'translateX(0) scale(' + peak + ')', opacity: 1, offset: .8 }, { transform: 'translateX(0) scale(1)', opacity: 1 }], { duration: 750, delay: old ? 120 : 0, easing: 'ease-out', fill: 'both' });
    ea.onfinish = function () { el.style.opacity = 1; ea.cancel(); car.busy = false; };
    car.timers.push(setTimeout(function () { if (n > 1) carGo((car.idx + 1) % n, 1); }, instant === 'manual' ? 3200 : 870 + 2000));
  }
  function carPlay() {
    carStop(); var list = car.list = drawnAnimals(), stage = $('carStage'); stage.innerHTML = ''; car.el = null; car.busy = false;
    $('carDots').innerHTML = list.map(function (_, k) { return '<i data-k="' + k + '"></i>'; }).join('');
    $('carName').textContent = ''; $('carCount').textContent = '';
    if (!list.length) return;
    void stage.offsetHeight;
    requestAnimationFrame(function () { requestAnimationFrame(function () { if (car.list !== list) return; carGo(0, 1); }); });
  }
  function carStep(dir) { var n = car.list.length; if (n < 2) return; carGo((car.idx + dir + n) % n, dir, 'manual'); }
  (function bindCar() {
    var st = $('carStage'), scr = $('scr-recap-show');
    function px(e) { return phonePt(e, scr).x; }
    st.addEventListener('pointerdown', function (e) { if (!car.el || car.busy) return; car.drag = { x0: px(e), dx: 0, id: e.pointerId }; carStop(); });
    window.addEventListener('pointermove', function (e) {
      var D = car.drag; if (!D || e.pointerId !== D.id || !car.el) return; D.dx = px(e) - D.x0; car.el._dx = D.dx;
      car.el.style.transform = 'translateX(' + D.dx + 'px) scale(' + Math.max(.6, 1 - Math.abs(D.dx) / 700) + ')';
    });
    function end(e) {
      var D = car.drag; if (!D || e.pointerId !== D.id) return; car.drag = null;
      if (Math.abs(D.dx) > 48) { car.el.style.transform = ''; carStep(D.dx > 0 ? 1 : -1); }
      else if (car.el) { var el = car.el; el.style.transition = 'transform .25s'; el.style.transform = ''; el._dx = 0; setTimeout(function () { el.style.transition = ''; }, 260); car.timers.push(setTimeout(function () { carStep(1); }, 3000)); }
    }
    window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    $('carPrev').onclick = function () { if (!car.busy) carStep(-1); }; $('carNext').onclick = function () { if (!car.busy) carStep(1); };
    $('carDots').addEventListener('click', function (e) { var k = e.target.dataset && e.target.dataset.k; if (k == null || car.busy) return; k = +k; if (k !== car.idx) carGo(k, k > car.idx ? 1 : -1, 'manual'); });
    window.addEventListener('keydown', function (e) {
      if (!scr.classList.contains('active') || car.busy) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); carStep(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); carStep(-1); }
    });
  })();
  $('rsReplay').onclick = function () { carStop(); openMap(); }; $('rsNext').onclick = function () { openBadge(); };

  /* ================= BADGE ================= */
  function openBadge() {
    var inp = $('nameInput'); inp.value = state.name || CFG.DEFAULT_NAME; inp.classList.toggle('edited', !!state.name);
    show('scr-badge'); badgeAnim();
  }
  function badgeAnim() {
    var f = $('badgeFrame'); f.innerHTML = ''; var w = document.createElement('div'); w.className = 'mo-wrap'; f.appendChild(w);
    w.animate([{ transform: 'scale(.55)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: .6 }, { transform: 'scale(1)', opacity: 1 }], { duration: 650, easing: 'ease-out' });
    var b = document.createElement('div'); b.style.cssText = 'width:100%;height:100%;background:#d9d9d9'; w.appendChild(b);
    b.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-2deg)' }, { transform: 'rotate(2deg)' }, { transform: 'rotate(0)' }], { duration: 1600, iterations: 2, delay: 700 });
  }
  $('nameInput').addEventListener('input', function (e) { state.name = e.target.value.trim(); e.target.classList.add('edited'); saveState(); });
  $('bgReplay').onclick = openMap;

  /* ================= DOWNLOADS (image + video, canvas) ================= */
  var dlKind = null;
  function openDl(kind) { dlKind = kind; $('dlDim').classList.remove('hidden'); $('dlCard').classList.remove('hidden'); }
  function closeDl() { $('dlDim').classList.add('hidden'); $('dlCard').classList.add('hidden'); }
  $('rmDl').onclick = function () { openDl('map'); }; $('rsDl').onclick = function () { openDl('show'); }; $('bgDl').onclick = function () { openDl('badge'); };
  $('dlDim').onclick = closeDl;
  var CW = 402, CH = 874, CK = 1.5;
  var imgCache = {};
  function loadImg(src) { return new Promise(function (res) { if (imgCache[src]) return res(imgCache[src]); var i = new Image(); i.onload = function () { imgCache[src] = i; res(i); }; i.onerror = function () { res(null); }; i.src = src; }); }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function txt(ctx, s, x, y, size, color, align, ls) {
    ctx.font = '700 ' + size + 'px Quicksand, system-ui, sans-serif'; ctx.fillStyle = color; ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = (ls == null ? size * 0.05 : ls) + 'px'; ctx.fillText(s, x, y);
  }
  function wrapTxt(ctx, s, x, y, w, size, lh, color) {
    ctx.font = '700 ' + size + 'px Quicksand, system-ui, sans-serif'; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; var words = s.split(' '), line = '', yy = y;
    words.forEach(function (wd) { var t = line ? line + ' ' + wd : wd; if (ctx.measureText(t).width > w && line) { txt(ctx, line, x, yy, size, color, 'center', 0); yy += lh; line = wd; } else line = t; });
    txt(ctx, line, x, yy, size, color, 'center', 0);
  }
  function motionXY(kind, t, amp) {
    amp = amp || 1; var TP = Math.PI * 2;
    if (kind === 'bounce') return { x: 0, y: -Math.abs(Math.sin(Math.PI * t / 0.55)) * 36 * amp, rot: 0 };
    if (kind === 'orbit') { var u = t / 1.5; return { x: 10 * Math.sin(TP * 3 * u) * amp, y: 8 * Math.cos(TP * 4 * u) * amp, rot: TP * 3 * u + 1.1 * Math.sin(TP * 2 * u) + .6 * Math.sin(TP * 5 * u) }; }
    return { x: Math.sin(TP * t / 1.2) * 56 * amp, y: 0, rot: 0 };
  }
  /* draw user strokes (progressively) into box (x,y,size) */
  function paintStrokes(ctx, a, d, x, y, size, lw, prog, alpha) {
    if (!isStroke(d)) {
      var im = imgCache[a.img]; if (im) { ctx.save(); ctx.globalAlpha = (d && d.seed) ? 1 : .15; ctx.drawImage(im, x, y, size, size); ctx.restore(); } return;
    }
    var tot = 0; d.strokes.forEach(function (s) { tot += strokeLen(s); }); var lim = prog * tot, acc = 0;
    ctx.save(); ctx.strokeStyle = '#111'; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    d.strokes.forEach(function (s) {
      if (acc >= lim) return; ctx.beginPath(); ctx.moveTo(x + s[0][0] * size, y + s[0][1] * size); if (s.length === 1) ctx.lineTo(x + s[0][0] * size + .1, y + s[0][1] * size);
      for (var i = 1; i < s.length; i++) {
        var seg = Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
        if (acc + seg > lim) { var f = (lim - acc) / seg; ctx.lineTo(x + (s[i - 1][0] + (s[i][0] - s[i - 1][0]) * f) * size, y + (s[i - 1][1] + (s[i][1] - s[i - 1][1]) * f) * size); acc = lim; break; }
        ctx.lineTo(x + s[i][0] * size, y + s[i][1] * size); acc += seg;
      }
      ctx.stroke();
    });
    ctx.restore();
  }
  /* export render = Thư's wireframe v2 look: v2 logo spot (155,57 92x42), v2 title (y123), her exported stats box and
     hand-drawn recap frame, #1d1b20 text; no lilac boxes, no bottom "offday" text, no UI buttons */
  var INK = '#1d1b20';
  function head(ctx, title, title2) {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, CW, CH);
    var lg = imgCache[IMG._logo];
    if (lg) { var r = Math.min(92 / lg.width, 42 / lg.height), w = lg.width * r, h = lg.height * r; ctx.drawImage(lg, 155 + (92 - w) / 2, 57 + (42 - h) / 2, w, h); }
    if (title) txt(ctx, title, CW / 2, 138, 24, INK, 'center', 0);
    if (title2) txt(ctx, title2, CW / 2, 168, 24, INK, 'center', 0);
  }
  var painters = {
    map: function (ctx, t) {
      var tour = rm.tour || computeTour(); rm.tour = tour; head(ctx, 'Hành trình của bạn');
      var u = Math.min(1, t / 6); u = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      var si = imgCache[V2IMG.stats], fi = imgCache[V2IMG.rm_frame];
      if (si) ctx.drawImage(si, 20, 184, 363, 83);
      var reached = 0; tour.wps.forEach(function (w, i) { if (tour.cum[w] <= u * tour.len + .5) reached = i + 1; });
      [['Đã đi', (tour.dist * u / 1000).toFixed(2) + ' km'], ['Thời gian', hms(tour.sec * u)], ['Chuồng', nOf45(u >= 1 ? tour.count : reached)]].forEach(function (c, i) {
        var cx = [72, 199, 328][i]; txt(ctx, c[0], cx, 211, 14, INK, 'center', 0); txt(ctx, c[1], cx, 231, 14, INK, 'center', 0);
      });
      if (fi) ctx.drawImage(fi, 20, 296, 363, 452);
      var fx = RMX, fy = RMY, fw = RMW, fh = RMH; ctx.save(); rr(ctx, fx, fy, fw, fh, 34); ctx.clip();
      var v = rmView(tour), sc = fw / v.w, mi = imgCache[MAP_URI];
      ctx.fillStyle = '#fff'; ctx.fillRect(fx, fy, fw, fh);
      if (mi) ctx.drawImage(mi, fx + (0 - v.x) * sc, fy + (0 - v.y) * sc, WW * sc, WH * sc);
      function pp(q) { var p = wpx(q); return [fx + (p.x - v.x) * sc, fy + (p.y - v.y) * sc]; }
      var lim = u * tour.len; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      [['#fff', 5], ['#111', 2.6]].forEach(function (st) {
        ctx.beginPath(); ctx.lineWidth = st[1]; ctx.strokeStyle = st[0]; var p0 = pp(tour.pts[0]); ctx.moveTo(p0[0], p0[1]);
        for (var i = 1; i < tour.pts.length; i++) { if (tour.cum[i] > lim) { var q = pp(posAtLen(tour, lim)); ctx.lineTo(q[0], q[1]); break; } var p = pp(tour.pts[i]); ctx.lineTo(p[0], p[1]); }
        ctx.stroke();
      });
      state.order.forEach(function (id, i) {
        var a = animalById(id), d = state.drawings[id], p = pp({ x: a.mapX, y: a.mapY }), sz = 38, hit = tour.wps[i] != null && tour.cum[tour.wps[i]] <= lim + .5;
        ctx.save(); ctx.globalAlpha = hit ? 1 : .15; paintStrokes(ctx, a, d, p[0] - sz / 2, p[1] - sz * .92, sz, sz * CFG.BRUSH / 361 * 1.2, 1); ctx.restore();
      });
      var me = pp(posAtLen(tour, lim)); ctx.beginPath(); ctx.arc(me[0], me[1], 8, 0, 7); ctx.fillStyle = '#2d7ff9'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
      ctx.restore();
    },
    show: function (ctx, t) {
      head(ctx, 'Bộ sưu tập', 'các chuồng bạn đã vẽ');
      var list = drawnAnimals(), cell = 96, gx = [30, 153, 276], rowH = 150, y0 = 207;
      var rows = Math.ceil(list.length / 3); if (rows > 4) rowH = Math.floor(560 / rows);
      list.forEach(function (a, i) {
        var c = i % 3, r = Math.floor(i / 3), x = gx[c], y = y0 + r * rowH, d = state.drawings[a.id], lw = cell * CFG.BRUSH / 361 * 1.12;
        var prog = Math.min(1, t / 2.2), mo = t > 2.4 ? motionXY(motionOf(a), t - 2.4, .55) : { x: 0, y: 0 };
        if (mo.rot) { ctx.save(); ctx.translate(x + cell / 2 + mo.x, y + cell / 2 + mo.y); ctx.rotate(mo.rot); paintStrokes(ctx, a, d, -cell / 2, -cell / 2, cell, lw, prog); ctx.restore(); }
        else paintStrokes(ctx, a, d, x + mo.x, y + mo.y, cell, lw, prog);
        txt(ctx, a.name, x + cell / 2, y + cell + 20, 13, INK, 'center', .3);
      });
    },
    badge: function (ctx, t) {
      head(ctx, null); txt(ctx, 'Bạn là', CW / 2, 138, 24, INK, 'center', 0);
      txt(ctx, state.name || CFG.DEFAULT_NAME, CW / 2, 163, 24, state.name ? INK : '#b9b9b9', 'center', 0);
      ctx.fillStyle = INK; ctx.fillRect(119, 178, 164, 2);
      var mo = t > 0.6 ? motionXY('bounce', t - 0.6, .6) : { x: 0, y: 0 }, sc = t < .65 ? .55 + .5 * Math.min(1, t / .39) : 1;
      ctx.save(); ctx.translate(CW / 2 + mo.x, 207 + 198 + mo.y); ctx.scale(sc, sc); ctx.rotate(t > 0.6 ? Math.sin((t - .6) * 4) * .035 : 0);
      ctx.fillStyle = '#d9d9d9'; ctx.fillRect(-150, -198, 300, 396); ctx.restore();
      txt(ctx, CFG.TITLE.name, CW / 2, 649, 24, INK, 'center', 0);
      wrapTxt(ctx, CFG.TITLE.desc, CW / 2, 691, 298, 24, 30, INK);
    }
  };
  var DURS = { map: 7.5, show: 7, badge: 5 }, NAMES = { map: 'offday-hanh-trinh', show: 'offday-bo-suu-tap', badge: 'offday-huy-hieu' };
  async function prep() {
    await Promise.all([loadImg(IMG._logo), loadImg(MAP_URI), loadImg(V2IMG.stats), loadImg(V2IMG.rm_frame)].concat(CFG.ANIMALS.map(function (a) { return loadImg(a.img); })));
    try { await document.fonts.load('700 20px Quicksand'); await document.fonts.ready; } catch (e) {}
  }
  function mkCanvas() { var c = document.createElement('canvas'); c.width = 604; c.height = 1312; var ctx = c.getContext('2d'); ctx.scale(CK, CK); return { c: c, ctx: ctx }; }
  function dlBlob(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
  async function exportImage(kind) {
    await prep(); var k = mkCanvas(); painters[kind](k.ctx, { map: 99, show: 2.3, badge: 0.62 }[kind]);
    return new Promise(function (res) { k.c.toBlob(function (b) { res(b); }, 'image/jpeg', .92); });
  }
  function recMime() { var t = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']; for (var i = 0; i < t.length; i++) if (window.MediaRecorder && MediaRecorder.isTypeSupported(t[i])) return t[i]; return ''; }
  async function exportVideo(kind) {
    await prep(); var k = mkCanvas(), mime = recMime(), dur = DURS[kind] * 1000;
    var stream = k.c.captureStream(30), chunks = [], rec;
    try { rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 3000000 } : {}); } catch (e) { rec = new MediaRecorder(stream); }
    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    $('vidProg').classList.remove('hidden'); $('vidProgBar').style.width = '0%';
    return new Promise(function (res, rej) {
      var t0 = performance.now(), done = false;
      rec.onstop = function () { $('vidProg').classList.add('hidden'); res({ blob: new Blob(chunks, { type: mime || 'video/webm' }), ext: (mime.indexOf('mp4') >= 0 ? 'mp4' : 'webm') }); };
      rec.onerror = function (e) { $('vidProg').classList.add('hidden'); rej(e.error || e); };
      rec.start(100);
      (function tick() {
        if (done) return; var el = performance.now() - t0; painters[kind](k.ctx, el / 1000);
        $('vidProgBar').style.width = Math.min(100, el / dur * 100) + '%';
        if (el >= dur) { done = true; try { rec.stop(); } catch (e) {} stream.getTracks().forEach(function (t) { t.stop(); }); } else setTimeout(tick, 33);
      })();
    });
  }
  $('dlPhoto').onclick = async function () { var kind = dlKind; closeDl(); try { var b = await exportImage(kind); dlBlob(b, NAMES[kind] + '.jpg'); } catch (e) { alert('Không tạo được ảnh: ' + e); } };
  $('dlVideo').onclick = async function () { var kind = dlKind; closeDl(); try { var r = await exportVideo(kind); if (!r.blob || r.blob.size < 100) throw new Error('video rỗng'); dlBlob(r.blob, NAMES[kind] + '.' + r.ext); } catch (e) { alert('Không tạo được video: ' + (e && e.message || e)); } };

  /* ================= keyboard: Enter = NFC ================= */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT') { document.activeElement.blur(); return; }
    if (!$('dlCard').classList.contains('hidden')) return;
    if (curScreen === 'scr-draw') { if (!$('coach').classList.contains('hidden')) { e.preventDefault(); beginTimer(); } }
    else if (curScreen === 'scr-map') {
      if (!$('libCard').classList.contains('hidden') || !$('cfCard').classList.contains('hidden')) return;
      e.preventDefault(); nfcScan();
    }
    else if (curScreen === 'scr-result') { e.preventDefault(); $('resNext').click(); }
  });

  /* ================= dev helpers / boot ================= */
  function seed(n) {
    state = emptyState(); state.onboarded = true; state.loggedIn = true;
    CFG.ANIMALS.slice(0, n).forEach(function (a) { state.drawings[a.id] = { seed: true, strokes: [], empty: true, sec: 20 + Math.round(Math.random() * 30) }; state.order.push(a.id); });
    state.loc = state.order.length ? state.order[state.order.length - 1] : CFG.START_ANIMAL; saveState();
  }
  window.__OFFDAY__ = { state: function () { return state; }, seed: seed, startDraw: startDraw, openMap: openMap, openLogin: openLogin, openResult: openResult, openRecapMap: openRecapMap, openRecapShow: openRecapShow, openBadge: openBadge, openLib: openLib, openDir: openDir, startNav: startNav, arrive: arrive, nfc: nfcScan, openDl: openDl, closeDl: closeDl, exportImage: exportImage, exportVideo: exportVideo, coach: openCoach, reset: function () { localStorage.removeItem(CFG.STORAGE_KEY); location.search = ''; } };
  function boot() {
    if (Q.has('seed')) seed(parseInt(Q.get('seed'), 10) || 3);
    if (!state.order.length) startDraw(CFG.START_ANIMAL, true);   // opens on "Quét mã lần 1" (first scan already happened)
    else if (!state.loggedIn) openLogin(); else openMap();
  }
  var fontsOk = (document.fonts && document.fonts.load) ? document.fonts.load('700 16px Quicksand') : Promise.resolve();
  fontsOk.then(boot, boot);
})();
