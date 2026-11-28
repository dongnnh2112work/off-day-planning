/* Off Day demo v6 — static demo (file:// ok). Graph/route helpers reused from demo 5. */
(function () {
  'use strict';
  var CFG = window.OFFDAY_CONFIG, IMG = window.OFFDAY_IMG || {}, MAP_URI = window.OFFDAY_MAP_URI;
  var PATHG = window.OFFDAY_PATH_GRAPH || { nodes: {}, edges: [], animalSnap: {} };
  var WW = 1280, WH = 720; // map world px
  var Q = new URLSearchParams(location.search);
  if (Q.has('reset')) { try { localStorage.removeItem(CFG.STORAGE_KEY); } catch (e) {} }

  /* animals -> demo 5 map slots */
  CFG.ANIMALS.forEach(function (a) {
    var s = PATHG.animalSnap[a.id];
    a.mapX = s.mapX; a.mapY = s.mapY; a.img = IMG[a.id];
    PATHG.animalSnap[a.id] = { mapX: s.mapX, mapY: s.mapY, attach: s.attach };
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
  }
  var phoneScale = 1, IS_PHONE = false;
  function fitPhone() {
    var W = window.innerWidth, H = window.innerHeight;
    IS_PHONE = Math.min(W, H) <= 520;                      // real phone / narrow window: full screen, no mockup
    var root = document.documentElement; root.classList.toggle('phone-mode', IS_PHONE); root.classList.toggle('mock-mode', !IS_PHONE);
    var s, st = $('stage');
    if (IS_PHONE) {
      var cs = getComputedStyle(st), aw = st.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), ah = st.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      s = Math.min(aw / 402, ah / 874);
      $('device').style.transform = 'translate(' + ((parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) / 2) + 'px,' + ((parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)) / 2) + 'px) scale(' + s + ')';
    } else {
      s = Math.min(1.25, W / 480, H / 950); $('device').style.transform = 'scale(' + s + ')';
    }
    phoneScale = s;
  }
  window.addEventListener('resize', fitPhone); window.addEventListener('orientationchange', function () { setTimeout(fitPhone, 120); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fitPhone);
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

  /* ================= DRAW ================= */
  var draw = { animal: null, strokes: [], mode: 'pen', left: CFG.DRAW_SECONDS, timer: null, cur: null, ctx: null, started: 0, running: false };
  var CV_W = 350, CV_H = 470;
  function setupCanvas() {
    var c = $('drawCanvas'), dpr = 2;
    c.width = CV_W * dpr; c.height = CV_H * dpr;
    draw.ctx = c.getContext('2d'); draw.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw.ctx.lineCap = 'round'; draw.ctx.lineJoin = 'round';
  }
  function redraw() {
    var ctx = draw.ctx; ctx.clearRect(0, 0, CV_W, CV_H);
    ctx.strokeStyle = '#111'; ctx.lineWidth = 5.2;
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
    $('toolUndo').classList.remove('sel');
  }
  $('toolPen').onclick = function () { setTool('pen'); };
  $('toolEraser').onclick = function () { setTool('eraser'); };
  $('toolUndo').onclick = function () {
    for (var i = draw.strokes.length - 1; i >= 0; i--) if (!draw.strokes[i].erased) { draw.strokes.splice(i, 1); break; }
    redraw(); var b = $('toolUndo'); b.classList.add('sel'); setTimeout(function () { b.classList.remove('sel'); }, 220);
  };
  $('btnHint').onclick = function () { var on = !$('hintBox').classList.contains('on'); $('hintBox').classList.toggle('on', on); $('btnHint').classList.toggle('on', on); };
  $('btnCheck').onclick = function () { if (draw.running) submitDraw(false); };

  function startDraw(id, withIntro) {
    var a = animalById(id); draw.animal = a; draw.strokes = []; draw.cur = null; draw.left = CFG.DRAW_SECONDS; draw.running = false;
    clearInterval(draw.timer);
    $('drawName').textContent = a.name; $('hintImg').src = a.img;
    $('hintBox').classList.remove('on'); $('btnHint').classList.remove('on');
    var n = drawnCount() + (state.drawings[id] ? 0 : 1); $('drawCount').textContent = nOf45(n);
    setTool('pen'); setupCanvas(); redraw(); updateTimerUi();
    show('scr-draw');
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
    { t: 'Bạn có 60 giây để vẽ con vật ở mỗi chuồng', spot: null, card: [51, 405] },
    { t: 'Thanh đếm ngược:\nThời gian còn lại của bạn', spot: [16, 166, 369, 54, 24], card: [51, 241] },
    { t: 'Bút vẽ\nVật phẩm giúp bạn vẽ', spot: [148, 739, 106, 106, 53], card: [51, 568] },
    { t: 'Hoàn tác\nQuay lại thao tác trước', spot: [13, 739, 106, 106, 53], card: [21, 568] },
    { t: 'Tẩy xóa\nXóa theo từng nét', spot: [283, 739, 106, 106, 53], card: [80, 568] },
    { t: 'Gợi ý\nNét vẽ các con vật', spot: [160, 651, 82, 40, 20], card: [51, 485] },
    { t: 'Hoàn tất\nLưu lại tác phẩm của bạn', spot: [316, 246, 44, 44, 22], card: [81, 312] }
  ];
  var coachI = 0;
  function openCoach(i) {
    coachI = i; var s = COACH[i], co = $('coach'); co.classList.remove('hidden');
    var sp = $('coachSpot');
    if (!s.spot) { sp.className = 'spot full'; sp.style.cssText = ''; }
    else { sp.className = 'spot'; sp.style.left = s.spot[0] + 'px'; sp.style.top = s.spot[1] + 'px'; sp.style.width = s.spot[2] + 'px'; sp.style.height = s.spot[3] + 'px'; sp.style.borderRadius = s.spot[4] + 'px'; }
    var card = $('coachCard'); card.style.left = s.card[0] + 'px'; card.style.top = s.card[1] + 'px';
    $('coachText').textContent = s.t;
    $('coachDots').innerHTML = COACH.map(function (_, k) { return '<i class="' + (k === i ? 'on' : '') + '"></i>'; }).join('');
  }
  function closeCoach() { $('coach').classList.add('hidden'); if (!state.onboarded) { state.onboarded = true; saveState(); } }
  $('coachNext').onclick = function () { if (coachI >= COACH.length - 1) beginTimer(); else openCoach(coachI + 1); };
  $('coachSkip').onclick = function () { beginTimer(); };

  /* ================= RESULT (showcase) ================= */
  /* black line-art celebration: confetti strips, starbursts, sparkles, arcs (reference-style, monochrome) */
  var NSV = 'http://www.w3.org/2000/svg', celebAnims = [];
  function celebClear(svg) { celebAnims.forEach(function (a) { try { a.cancel(); } catch (e) {} }); celebAnims = []; svg.innerHTML = ''; }
  function celebrate(svg) {
    celebClear(svg);
    var CX = 202, CY = 403;
    function mk(tag, attrs, parent) { var e = document.createElementNS(NSV, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); (parent || svg).appendChild(e); return e; }
    function g(x, y, rot) { return mk('g', { transform: 'translate(' + x + ' ' + y + ') rotate(' + (rot || 0) + ')' }); }
    function anim(el, kf, o) { var a = el.animate(kf, o); celebAnims.push(a); return a; }
    var ST = { fill: 'none', stroke: '#111', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
    function inner(parent) { return mk('g', {}, parent); }
    function burst(x, y, rot, n, r0, r1, dly) {
      var o = g(x, y, rot), e = inner(o); for (var i = 0; i < n; i++) { var an = i / n * Math.PI * 2; mk('line', Object.assign({ x1: Math.cos(an) * r0, y1: Math.sin(an) * r0, x2: Math.cos(an) * r1, y2: Math.sin(an) * r1 }, ST), e); }
      e.style.transformBox = 'fill-box'; e.style.transformOrigin = 'center';
      anim(e, [{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1.25)', opacity: 1, offset: .55 }, { transform: 'scale(1)', opacity: 1 }], { duration: 520, delay: dly, fill: 'backwards', easing: 'ease-out' });
      anim(e, [{ transform: 'scale(1) rotate(0deg)' }, { transform: 'scale(1.1) rotate(10deg)' }, { transform: 'scale(1) rotate(0deg)' }], { duration: 2400, delay: dly + 560, iterations: Infinity, easing: 'ease-in-out' });
    }
    function sparkle(x, y, sz, dly) {
      var o = g(x, y, 0), e = inner(o); e.style.transformBox = 'fill-box'; e.style.transformOrigin = 'center';
      mk('path', Object.assign({ d: 'M0 ' + -sz + ' Q0 0 ' + sz + ' 0 Q0 0 0 ' + sz + ' Q0 0 ' + -sz + ' 0 Q0 0 0 ' + -sz + 'Z' }, ST, { 'stroke-width': 2.8 }), e);
      anim(e, [{ transform: 'scale(0) rotate(-40deg)', opacity: 0 }, { transform: 'scale(1) rotate(0deg)', opacity: 1 }], { duration: 480, delay: dly, fill: 'backwards', easing: 'ease-out' });
      anim(e, [{ transform: 'scale(.75) rotate(0deg)', opacity: .7 }, { transform: 'scale(1.05) rotate(15deg)', opacity: 1 }], { duration: 1400, delay: dly + 500, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
    }
    function strip(x, y, rot, len, wavy, dly, kind) {
      var o = g(x, y, rot), e = inner(o), d = wavy ? 'M' + -len / 2 + ' 0 q' + len / 6 + ' -7 ' + len / 4 + ' 0 t' + len / 4 + ' 0 t' + len / 4 + ' 0 t' + len / 4 + ' 0' : (kind === 'ring' ? '' : 'M' + -len / 2 + ' 0 L' + len / 2 + ' 0');
      if (kind === 'ring') mk('circle', Object.assign({ r: 6 }, ST), e); else mk('path', Object.assign({ d: d }, ST, { 'stroke-width': wavy ? 3 : 5 }), e);
      var dx = x - CX, dy = y - CY, k = 1;
      anim(e, [{ transform: 'translate(' + (-dx * .92) + 'px,' + (-dy * .92) + 'px) rotate(-200deg) scale(.2)', opacity: 0 }, { transform: 'translate(' + dx * .08 + 'px,' + dy * .08 + 'px) rotate(20deg) scale(1.1)', opacity: 1, offset: .75 }, { transform: 'translate(0,0) rotate(0deg) scale(1)', opacity: 1 }], { duration: 760, delay: dly, fill: 'backwards', easing: 'cubic-bezier(.2,.7,.2,1)' });
      anim(e, [{ transform: 'translateY(0) rotate(0deg)' }, { transform: 'translateY(' + (3 + (dly % 2)) + 'px) rotate(' + (kind === 'ring' ? 0 : 8) + 'deg)' }], { duration: 1600 + dly % 5 * 90, delay: dly + 800, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
    }
    function arc(side, dly) {
      var x = side < 0 ? 58 : 344, d = side < 0 ? 'M' + (x + 22) + ' 330 Q' + (x - 14) + ' 403 ' + (x + 22) + ' 476' : 'M' + (x - 22) + ' 330 Q' + (x + 14) + ' 403 ' + (x - 22) + ' 476';
      var p = mk('path', Object.assign({ d: d, pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 0 }, ST, { 'stroke-width': 3.4 }));
      anim(p, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 650, delay: dly, fill: 'backwards', easing: 'ease-out' });
      anim(p, [{ transform: 'translateX(0)' }, { transform: 'translateX(' + side * -4 + 'px)' }], { duration: 900, delay: dly + 700, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
    }
    [[50, 300, 12, 6, 14], [350, 512, 20, 6, 14]].forEach(function (b, i) { burst(b[0], b[1], b[2], 8, b[3], b[4] + 3, 250 + i * 150); });
    [[352, 318, 20, 150], [48, 470, 17, 330], [300, 275, 13, 480]].forEach(function (p) { sparkle(p[0], p[1], p[2], p[3]); });
    [[84, 322, -35, 20, 1, 0], [336, 400, 40, 18, 0, 80], [92, 505, -55, 20, 0, 160], [312, 500, 30, 20, 1, 240], [150, 282, 50, 18, 0, 120], [60, 400, 0, 0, 0, 200, 'ring'], [346, 450, 0, 0, 0, 280, 'ring']].forEach(function (c) { strip(c[0], c[1], c[2], c[3], c[4], c[5], c[6]); });
  }
  var resTimers = [];
  var REDRAW_SEC = 2.2;
  function openResult(id) {
    var a = animalById(id), d = state.drawings[id];
    resTimers.forEach(clearTimeout); resTimers = [];
    $('resName').textContent = a.name; $('resCount').textContent = nOf45(drawnCount());
    var art = $('resArt'); art.innerHTML = '';
    var wrap = document.createElement('div'); wrap.className = 'mo-wrap'; wrap.appendChild(drawingEl(a, d, 216, 5.2, isStroke(d) ? REDRAW_SEC : 0)); art.appendChild(wrap);
    var rays = $('rays'); celebClear(rays);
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
  var nav = { mode: 'idle', target: null, route: null, raf: 0 };
  var vp = $('mapVp'), world = $('mapWorld');
  function applyMv(anim) {
    mv.s = Math.min(MAXS, Math.max(MINS, mv.s));
    var mw = WW * mv.s, mh = WH * mv.s;
    mv.x = mw <= VW ? (VW - mw) / 2 : Math.min(0, Math.max(VW - mw, mv.x)); mv.y = mh <= VH ? (VH - mh) / 2 : Math.min(0, Math.max(VH - mh, mv.y));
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
      el.style.left = (a.mapX * WW / 100) + 'px'; el.style.top = (a.mapY * WH / 100) + 'px'; el.dataset.id = a.id;
      var b = document.createElement('div'); b.className = 'fig'; b.style.animationDelay = (-(CFG.ANIMALS.indexOf(a) % 5) * 0.11).toFixed(2) + 's';
      b.appendChild(drawingEl(a, d, 54, 2.9, 0)); if (!d) b.firstChild.className = ''; // faded via CSS
      el.appendChild(b); var em = document.createElement('em'); em.textContent = a.name; el.appendChild(em);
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
    placeUser(locPct(state.loc)); show('scr-map');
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
      var th = document.createElement('div'); th.className = 'th'; th.appendChild(drawingEl(a, d, 72, 2.1, 0)); it.appendChild(th);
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
  function rmView(tour) {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    tour.pts.forEach(function (q) { var p = wpx(q); x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); });
    var pad = 46; x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
    var asp = 352 / 412, w = x1 - x0, h = y1 - y0;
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
    var unit = v.w / 352;
    function mkp(color, w) { var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', color); p.setAttribute('stroke-width', w * unit); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); p.setAttribute('pathLength', '1'); p.setAttribute('stroke-dasharray', '1.001'); p.setAttribute('stroke-dashoffset', '1.001'); svg.appendChild(p); return p; }
    var p1 = mkp('#fff', 5), p2 = mkp('#111', 2.6);
    var AS = 38 * unit, dots = state.order.map(function (id) {
      var a = animalById(id), d = state.drawings[id], el;
      if (isStroke(d)) { el = strokeSvg(d, 38, 2.1, 0); el.setAttribute('width', AS); el.setAttribute('height', AS); el.setAttribute('x', a.mapX * WW / 100 - AS / 2); el.setAttribute('y', a.mapY * WH / 100 - AS * .92); }
      else { el = document.createElementNS(NS, 'image'); el.setAttribute('href', a.img); el.setAttribute('width', AS); el.setAttribute('height', AS); el.setAttribute('x', a.mapX * WW / 100 - AS / 2); el.setAttribute('y', a.mapY * WH / 100 - AS * .92); if (!(d && d.seed)) el.setAttribute('opacity', .35); }
      el.style.transition = 'opacity .35s'; el.dataset.op = (el.getAttribute('opacity') || 1); el.style.opacity = .22; svg.appendChild(el); return el;
    });
    var me = document.createElementNS(NS, 'circle'); me.setAttribute('r', 8 * unit); me.setAttribute('fill', '#2d7ff9'); me.setAttribute('stroke', '#fff'); me.setAttribute('stroke-width', 3 * unit); svg.appendChild(me);
    var t0 = performance.now(), DUR = 7000;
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
  function carMake(i) {
    var a = car.list[i], d = state.drawings[a.id], el = document.createElement('div'); el.className = 'car-item';
    var ca = document.createElement('div'); ca.className = 'ca mo-' + motionOf(a); ca.appendChild(drawingEl(a, d, 260, 5.9, 0)); el.appendChild(ca);
    $('carStage').appendChild(el); return el;
  }
  /* dir=+1: next (enters from the left, leaves to the right — like the autoplay); dir=-1: previous (mirror) */
  function carGo(i, dir, instant) {
    var n = car.list.length; if (!n) return; carStop();
    var old = car.el, from = old ? (old._dx || 0) : 0, el = carMake(i); car.idx = i; car.el = el; car.busy = true; carLabels();
    var W = 400;
    if (old) {
      old.style.pointerEvents = 'none';
      var oa = old.animate([{ transform: 'translateX(' + from + 'px) scale(1)', opacity: 1 }, { transform: 'translateX(' + dir * W + 'px) scale(.25)', opacity: 0 }], { duration: 560, easing: 'ease-in', fill: 'forwards' });
      oa.onfinish = function () { if (old.parentNode) old.parentNode.removeChild(old); };
    }
    el.style.opacity = 0;
    var ea = el.animate([{ transform: 'translateX(' + -dir * W + 'px) scale(.25)', opacity: 0 }, { transform: 'translateX(' + -dir * 120 + 'px) scale(.45)', opacity: 1, offset: .4 }, { transform: 'translateX(0) scale(1)', opacity: 1 }], { duration: 850, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' });
    ea.onfinish = function () { el.style.opacity = 1; ea.cancel(); car.busy = false; };
    car.timers.push(setTimeout(function () { if (n > 1) carGo((car.idx + 1) % n, 1); }, instant === 'manual' ? 3200 : 2850));
  }
  function carPlay() {
    carStop(); var list = car.list = drawnAnimals(), stage = $('carStage'); stage.innerHTML = ''; car.el = null; car.busy = false;
    $('carDots').innerHTML = list.map(function (_, k) { return '<i data-k="' + k + '"></i>'; }).join('');
    $('carName').textContent = ''; $('carCount').textContent = '';
    if (!list.length) return;
    carGo(0, 1);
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
    ctx.font = '700 ' + size + 'px Quicksand, system-ui, sans-serif'; var words = s.split(' '), line = '', yy = y;
    words.forEach(function (wd) { var t = line ? line + ' ' + wd : wd; if (ctx.measureText(t).width > w && line) { txt(ctx, line, x, yy, size, color); yy += lh; line = wd; } else line = t; });
    txt(ctx, line, x, yy, size, color);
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
      var im = imgCache[a.img]; if (im) { ctx.save(); ctx.globalAlpha = (d && d.seed) ? 1 : .35; ctx.drawImage(im, x, y, size, size); ctx.restore(); } return;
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
  function head(ctx, title) {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, CW, CH);
    var lg = imgCache[IMG._logo]; if (lg) ctx.drawImage(lg, 127, 82, 149, 68);
    if (title) txt(ctx, title, CW / 2, 188, 24, '#49454F', 'center', 1);
  }
  var painters = {
    map: function (ctx, t) {
      var tour = rm.tour || computeTour(); rm.tour = tour; head(ctx, 'Hành trình của bạn');
      var u = Math.min(1, t / 6); u = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      ctx.lineWidth = 5; ctx.strokeStyle = '#CAC4D0'; rr(ctx, 23.5, 218.5, 355, 61, 20); ctx.stroke();
      var reached = 0; tour.wps.forEach(function (w, i) { if (tour.cum[w] <= u * tour.len + .5) reached = i + 1; });
      [['Đã đi', (tour.dist * u / 1000).toFixed(2) + ' km'], ['Thời gian', hms(tour.sec * u)], ['Chuồng', nOf45(u >= 1 ? tour.count : reached)]].forEach(function (c, i) {
        var cx = 21 + 60 + i * 120; txt(ctx, c[0], cx, 238, 14, '#79747E', 'center', .3); txt(ctx, c[1], cx, 259, 16, '#49454F', 'center', .4);
        if (i < 2) { ctx.fillStyle = '#CAC4D0'; ctx.fillRect(21 + 120 * (i + 1) - 2, 226, 4, 44); }
      });
      var fx = 26, fy = 302, fw = 352, fh = 412; ctx.save(); rr(ctx, fx, fy, fw, fh, 26); ctx.clip();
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
        ctx.save(); ctx.globalAlpha = hit ? 1 : .22; paintStrokes(ctx, a, d, p[0] - sz / 2, p[1] - sz * .92, sz, 2.1, 1); ctx.restore();
      });
      var me = pp(posAtLen(tour, lim)); ctx.beginPath(); ctx.arc(me[0], me[1], 8, 0, 7); ctx.fillStyle = '#2d7ff9'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
      ctx.restore(); ctx.lineWidth = 5; ctx.strokeStyle = '#CAC4D0'; rr(ctx, 23.5, 299.5, 357, 417, 28); ctx.stroke();
      txt(ctx, 'offday', CW / 2, 760, 16, '#79747E', 'center', 1);
    },
    show: function (ctx, t) {
      head(ctx, 'Bộ sưu tập'); txt(ctx, 'các chuồng bạn đã vẽ', CW / 2, 219, 24, '#49454F', 'center', 1);
      var list = drawnAnimals(), cell = 96, gx = [30, 153, 276], rowH = 150, y0 = 262;
      var rows = Math.ceil(list.length / 3); if (rows > 4) rowH = Math.floor(560 / rows);
      list.forEach(function (a, i) {
        var c = i % 3, r = Math.floor(i / 3), x = gx[c], y = y0 + r * rowH, d = state.drawings[a.id];
        var prog = Math.min(1, t / 2.2), mo = t > 2.4 ? motionXY(motionOf(a), t - 2.4, .55) : { x: 0, y: 0 };
        if (mo.rot) { ctx.save(); ctx.translate(x + cell / 2 + mo.x, y + cell / 2 + mo.y); ctx.rotate(mo.rot); paintStrokes(ctx, a, d, -cell / 2, -cell / 2, cell, 3.4, prog); ctx.restore(); }
        else paintStrokes(ctx, a, d, x + mo.x, y + mo.y, cell, 3.4, prog);
        txt(ctx, a.name, x + cell / 2, y + cell + 20, 13, '#49454F', 'center', .3);
      });
      txt(ctx, 'offday', CW / 2, 856, 16, '#79747E', 'center', 1);
    },
    badge: function (ctx, t) {
      head(ctx, null); txt(ctx, 'Bạn là', CW / 2, 182, 20, '#49454F', 'center', 1);
      txt(ctx, state.name || CFG.DEFAULT_NAME, CW / 2, 217, 20, state.name ? '#49454F' : '#C9C4CE', 'center', 1);
      ctx.fillStyle = '#e1dde4'; rr(ctx, 117, 232, 168, 5, 3); ctx.fill();
      var mo = t > 0.6 ? motionXY('bounce', t - 0.6, .6) : { x: 0, y: 0 }, sc = t < .65 ? .55 + .5 * Math.min(1, t / .39) : 1;
      ctx.save(); ctx.translate(CW / 2 + mo.x, 252 + 169 + mo.y); ctx.scale(sc, sc); ctx.rotate(t > 0.6 ? Math.sin((t - .6) * 4) * .035 : 0);
      ctx.fillStyle = '#d9d9d9'; ctx.fillRect(-148.5, -169, 297, 338); ctx.restore();
      txt(ctx, CFG.TITLE.name, CW / 2, 632, 20, '#1d1b20', 'center', 1);
      wrapTxt(ctx, CFG.TITLE.desc, CW / 2, 674, 290, 20, 30, '#79747E');
      txt(ctx, 'offday', CW / 2, 790, 16, '#79747E', 'center', 1);
    }
  };
  var DURS = { map: 7.5, show: 7, badge: 5 }, NAMES = { map: 'offday-hanh-trinh', show: 'offday-bo-suu-tap', badge: 'offday-huy-hieu' };
  async function prep() {
    await Promise.all([loadImg(IMG._logo), loadImg(MAP_URI)].concat(CFG.ANIMALS.map(function (a) { return loadImg(a.img); })));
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
