/* QueryLens stage: the canvas in Learn and the motion that plays a query on it.

   The canvas can be dragged to pan, scrolled to zoom and double-clicked to fit.
   play() runs one step as a short film:
     1. the query travels as a small packet from the app, past the result, to the database
     2. the table is scanned and the rows the query uses light up, the rest fade
     3. a copy of each used row lifts out of the table and flies into its place in the result
        (several rows flying into one result row show grouping or a join)
     4. each result row flies on into the app, which draws it as a card, a list item or a number
   Plain JavaScript, no libraries. Respects prefers-reduced-motion (everything simply appears). */
(function () {
  'use strict';
  var cam = { x: 0, y: 0, s: 1, user: false, key: null };
  var auto = false, current = null;
  var GRID = 24;

  function reduce() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function smooth(a, b, t) { var x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function sfx(n) { if (window.QLSound) QLSound.play(n); }
  /* next animation frame, with a timer fallback: some browsers pause or never fire requestAnimationFrame
     (hidden tabs, some headless setups), and the film must still reach its end */
  function frame(cb) {
    var fired = false, id = requestAnimationFrame(function () { if (!fired) { fired = true; cb(performance.now()); } });
    setTimeout(function () { if (!fired) { fired = true; cancelAnimationFrame(id); cb(performance.now()); } }, 80);
  }

  function Stage(cv, opts) {
    if (current) current.stop();
    current = this;
    this.cv = cv; this.world = cv.querySelector('.world'); this.zones = cv.querySelector('.zones');
    this.opts = opts || {}; this.tok = 0; this.timers = []; this.nextT = null; this.finished = false;
    /* a new lesson resets the camera; on phones every new step does, so a stray swipe never stops the camera following the rows */
    if (cam.key !== this.opts.key || this.narrow()) { cam.user = false; cam.key = this.opts.key; }
    this.bind();
    this.wires();
    if (cam.user) this.apply(); else this.fit(false);
    this.syncAuto();
  }
  var P = Stage.prototype;

  /* ---------- camera ---------- */
  P.apply = function () {
    var s = cam.s, cv = this.cv;
    this.world.style.transform = 'translate(' + cam.x + 'px,' + cam.y + 'px) scale(' + s + ')';
    cv.style.setProperty('--gs', (GRID * s) + 'px');
    cv.style.setProperty('--gx', cam.x + 'px');
    cv.style.setProperty('--gy', cam.y + 'px');
    var z = cv.querySelector('[data-zoom]'); if (z) z.textContent = Math.round(s * 100) + '%';
  };
  P.anim = function () {
    var cv = this.cv; cv.classList.add('cam-anim');
    clearTimeout(this._ca); this._ca = setTimeout(function () { cv.classList.remove('cam-anim'); }, 560);
  };
  P.narrow = function () { return this.cv.clientWidth < 640; };
  /* phones: frame one zone (db, rs or app) at a readable size instead of all three at once */
  P.focus = function (name, animate) {
    var cv = this.cv, z = this.world.querySelector('.z-' + name);
    if (!z || !cv.clientWidth) return;
    var p = this.pos(z), side = 12, top = 58;
    var s = clamp((cv.clientWidth - side * 2) / p.w, 0.3, 1);
    cam.s = s;
    cam.x = (cv.clientWidth - p.w * s) / 2 - p.x * s;
    cam.y = top - p.y * s;
    this.zone = name;
    cv.querySelectorAll('[data-zone]').forEach(function (b) {
      var on = b.dataset.zone === name; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (animate) this.anim();
    this.apply();
  };
  P.fit = function (animate) {
    var cv = this.cv, w = this.zones.offsetWidth, h = this.zones.offsetHeight;
    if (!w || !h) return;
    if (this.narrow()) { this.focus(this.zone || 'db', animate); return; }
    var top = 62, bottom = 62, side = 26;
    var aw = cv.clientWidth - side * 2, ah = cv.clientHeight - top - bottom;
    var s = clamp(Math.min(aw / w, ah / h), 0.3, 1.08);
    cam.s = s;
    cam.x = (cv.clientWidth - w * s) / 2;
    cam.y = top + Math.max(0, (ah - h * s) / 2);
    if (animate) this.anim();
    this.apply();
  };
  P.zoomAt = function (px, py, f, animate) {
    var ns = clamp(cam.s * f, 0.3, 2.5), k = ns / cam.s;
    cam.x = px - (px - cam.x) * k; cam.y = py - (py - cam.y) * k; cam.s = ns; cam.user = true;
    if (animate) this.anim();
    this.apply();
  };
  P.bind = function () {
    var self = this, cv = this.cv, drag = null, pts = {}, pinch = null;
    function two() { var k = Object.keys(pts); return k.length === 2 ? [pts[k[0]], pts[k[1]]] : null; }
    function ui(t) { return t.closest && t.closest('button, select, a, input, .cv-ctrl, .crumb, .legend'); }
    cv.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || ui(e.target)) return;
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      var p2 = two();
      if (p2) { drag = null; pinch = { d: Math.hypot(p2[0].x - p2[1].x, p2[0].y - p2[1].y) || 1 }; try { cv.setPointerCapture(e.pointerId); } catch (er) {} return; }
      drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, id: e.pointerId, moved: false };
    });
    cv.addEventListener('pointermove', function (e) {
      if (pts[e.pointerId]) pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      var p2 = pinch && two();
      if (p2) {
        var d = Math.hypot(p2[0].x - p2[1].x, p2[0].y - p2[1].y) || 1, r = cv.getBoundingClientRect();
        self.zoomAt((p2[0].x + p2[1].x) / 2 - r.left, (p2[0].y + p2[1].y) / 2 - r.top, d / pinch.d, false);
        pinch.d = d; self.apply(); return;
      }
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved) {
        if (Math.abs(dx) + Math.abs(dy) < 4) return;
        drag.moved = true; cv.classList.add('grabbing');
        try { cv.setPointerCapture(e.pointerId); } catch (er) {}
      }
      cam.x = drag.cx + dx; cam.y = drag.cy + dy; cam.user = true; self.apply();
    });
    function end(e) { delete pts[e.pointerId]; if (!two()) pinch = null; drag = null; cv.classList.remove('grabbing'); }
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('wheel', function (e) {
      if (ui(e.target)) return;
      e.preventDefault();
      var r = cv.getBoundingClientRect(), d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      self.zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-d * (e.ctrlKey ? 0.01 : 0.0015)), false);
    }, { passive: false });
    cv.addEventListener('dblclick', function (e) { if (ui(e.target)) return; cam.user = false; self.fit(true); });
    cv.querySelectorAll('[data-cam]').forEach(function (b) {
      b.onclick = function () {
        var a = b.dataset.cam, cx = cv.clientWidth / 2, cy = cv.clientHeight / 2;
        if (a === 'in') self.zoomAt(cx, cy, 1.25, true);
        else if (a === 'out') self.zoomAt(cx, cy, 1 / 1.25, true);
        else { cam.user = false; self.fit(true); }
      };
    });
    cv.querySelectorAll('[data-zone]').forEach(function (b) {
      b.onclick = function () { cam.user = false; self.focus(b.dataset.zone, true); };
    });
    var rp = cv.querySelector('[data-act=replay]');
    if (rp) rp.onclick = function () { rp.classList.remove('spin'); void rp.offsetWidth; rp.classList.add('spin'); if (self.narrow()) cam.user = false; self.play(); };
    var ap = cv.querySelector('[data-act=auto]');
    if (ap) ap.onclick = function () { auto = !auto; self.syncAuto(); if (auto && self.finished) self.queueNext(); };
  };
  P.syncAuto = function () {
    var ap = this.cv.querySelector('[data-act=auto]');
    this.cv.classList.toggle('auto', auto);
    if (ap) { ap.setAttribute('aria-pressed', auto ? 'true' : 'false'); ap.title = auto ? 'Pause autoplay' : 'Autoplay through the steps'; }
    if (!auto) { clearTimeout(this.nextT); this.nextT = null; }
  };
  P.queueNext = function () {
    var self = this; clearTimeout(this.nextT);
    if (!this.opts.onNext) return;
    this.nextT = setTimeout(function () { if (auto && self === current && self.cv.isConnected) self.opts.onNext(); }, this.opts.readMs || 4000);
  };

  /* ---------- geometry (all in world coordinates, so it follows pan and zoom) ---------- */
  P.pos = function (el) {
    var r = el.getBoundingClientRect(), w = this.world.getBoundingClientRect(), s = (w.width / this.world.offsetWidth) || cam.s;
    return { x: (r.left - w.left) / s, y: (r.top - w.top) / s, w: r.width / s, h: r.height / s };
  };
  P.wires = function () {
    var svg = this.world.querySelector('.wires'); if (!svg) return;
    var self = this, rc = this.world.querySelector('.rcard'), ac = this.world.querySelector('.appcard'), h = '';
    svg.setAttribute('width', this.zones.offsetWidth); svg.setAttribute('height', this.zones.offsetHeight);
    function link(a, b, id) {
      var p = self.pos(a), q = self.pos(b), x0 = p.x + p.w, y0 = p.y + 22, x1 = q.x, y1 = q.y + 22, dx = Math.max(36, (x1 - x0) * 0.5);
      h += '<path class="wire" data-w="' + id + '" d="M' + x0 + ' ' + y0 + ' C' + (x0 + dx) + ' ' + y0 + ' ' + (x1 - dx) + ' ' + y1 + ' ' + x1 + ' ' + y1 + '"/>' +
        '<circle class="pin" cx="' + x0 + '" cy="' + y0 + '" r="4"/><circle class="pin" cx="' + x1 + '" cy="' + y1 + '" r="4"/>';
    }
    if (rc) this.world.querySelectorAll('.tcard').forEach(function (t) { link(t, rc, 'db:' + t.dataset.t); });
    if (rc && ac) link(rc, ac, 'app');
    svg.innerHTML = h;
  };

  /* ---------- timing helpers ---------- */
  P.later = function (fn, ms) {
    var self = this, tok = this.tok;
    this.timers.push(setTimeout(function () { if (tok === self.tok && self.cv.isConnected) fn(); }, ms));
  };
  P.stop = function () {
    this.tok++;
    this.timers.forEach(clearTimeout); this.timers = [];
    clearTimeout(this.nextT); this.nextT = null;
    this.world.querySelectorAll('.flyer, .packet').forEach(function (g) { g.remove(); });
    var svg = this.world.querySelector('.wires'); if (svg) svg.classList.remove('live');
  };

  /* ---------- the query packet ---------- */
  P.route = function () {
    var svg = this.world.querySelector('.wires'), pts = [];
    function sample(path) { var L = path.getTotalLength(), n = 40, out = []; for (var i = 0; i <= n; i++) { var p = path.getPointAtLength(L * i / n); out.push({ x: p.x, y: p.y }); } return out.reverse(); }
    if (!svg) return pts;
    var a = svg.querySelector('.wire[data-w=app]'), d = svg.querySelector('.wire[data-w^="db:"]');
    if (a) pts = pts.concat(sample(a));
    if (d) pts = pts.concat(sample(d));
    return pts;
  };
  P.packet = function (label) {
    var self = this, pts = this.route(), tok = this.tok, waiting = this.opts.mode === 'waiting';
    if (pts.length < 2) return 0;
    var cum = [0];
    for (var i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    var L = cum[cum.length - 1], dur = clamp(L * 1.25, 700, 1150);
    var el = document.createElement('div'); el.className = 'packet'; el.innerHTML = '<i></i><span></span>';
    el.lastChild.textContent = label || 'SELECT …';
    this.world.appendChild(el);
    var bw = el.offsetWidth, bh = el.offsetHeight, t0 = null, k = 1;
    function at(d) {
      while (k < cum.length - 1 && cum[k] < d) k++;
      var seg = (cum[k] - cum[k - 1]) || 1, f = clamp((d - cum[k - 1]) / seg, 0, 1);
      return { x: pts[k - 1].x + (pts[k].x - pts[k - 1].x) * f, y: pts[k - 1].y + (pts[k].y - pts[k - 1].y) * f };
    }
    function step(ts) {
      if (tok !== self.tok) { el.remove(); return; }
      if (t0 === null) t0 = ts;
      var p = clamp((ts - t0) / dur, 0, 1), q = at(ease(p) * L);
      el.style.transform = 'translate(' + (q.x - bw / 2) + 'px,' + (q.y - bh / 2) + 'px)';
      if (p < 1) frame(step);
      else if (waiting) { el.classList.add('park'); el.lastChild.textContent = 'waiting for rows…'; }
      else { el.classList.add('out'); setTimeout(function () { el.remove(); }, 320); }
    }
    frame(step);
    sfx('run');
    return dur;
  };

  /* ---------- a row in flight ---------- */
  P.fly = function (from, to, delay, dur, merge, done) {
    var self = this, tok = this.tok;
    this.later(function () {
      var a = self.pos(from), b = self.pos(to), g = document.createElement('div'), hue = from.closest('[data-hue]');
      g.className = 'flyer'; g.dataset.hue = hue ? hue.dataset.hue : 'a';
      var ca = from.cloneNode(true), cb = to.cloneNode(true);
      [ca, cb].forEach(function (c) {
        c.classList.remove('wait', 'land', 'miss');
        ['data-k', 'data-i', 'data-o', 'data-ai', 'data-si'].forEach(function (k) { c.removeAttribute(k); });
      });
      ca.classList.add('g-a'); cb.classList.add('g-b');
      /* the copies leave their table, so carry its column layout with them */
      ca.style.setProperty('--gt', getComputedStyle(from).getPropertyValue('--gt'));
      cb.style.setProperty('--gt', getComputedStyle(to).getPropertyValue('--gt'));
      ca.style.width = a.w + 'px'; ca.style.height = a.h + 'px';
      cb.style.width = b.w + 'px'; cb.style.height = b.h + 'px';
      g.appendChild(ca); g.appendChild(cb); self.world.appendChild(g);
      var lift = 40 + Math.abs(b.x - a.x) * 0.1, cx = (a.x + b.x) / 2, cy = Math.min(a.y, b.y) - lift, t0 = null;
      function step(ts) {
        if (tok !== self.tok) { g.remove(); return; }
        if (t0 === null) t0 = ts;
        var p = clamp((ts - t0) / dur, 0, 1), e = ease(p), u = 1 - e;
        var x = u * u * a.x + 2 * u * e * cx + e * e * b.x, y = u * u * a.y + 2 * u * e * cy + e * e * b.y;
        var sc = 1 + 0.07 * Math.sin(Math.PI * e);
        if (merge) sc *= 1 - 0.3 * smooth(0.72, 1, p);
        g.style.width = (a.w + (b.w - a.w) * e) + 'px';
        g.style.height = (a.h + (b.h - a.h) * e) + 'px';
        g.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + sc + ')';
        var m = smooth(0.3, 0.72, p); ca.style.opacity = 1 - m; cb.style.opacity = m;
        if (merge) g.style.opacity = 1 - smooth(0.86, 1, p);
        if (p < 1) frame(step);
        else { g.remove(); if (done) done(); }
      }
      frame(step);
    }, delay);
  };

  /* ---------- light up the rows the query used ---------- */
  P.light = function (staggered) {
    var self = this, picked = this.opts.picked || {};
    this.world.querySelectorAll('.tcard').forEach(function (card) {
      var t = card.dataset.t, got = picked[t] || {};
      card.querySelectorAll('.r[data-k]').forEach(function (row, i) {
        var id = row.dataset.k.slice(t.length + 1), hit = !!got[id];
        function set() { row.classList.toggle('hit', hit); row.classList.toggle('miss', !hit); }
        if (staggered) self.later(set, i * 34); else set();
      });
    });
  };

  function countUp(el) {
    el.querySelectorAll('[data-n]').forEach(function (n) {
      var end = parseFloat(n.textContent); if (isNaN(end)) return;
      var dec = (String(n.textContent).split('.')[1] || '').length, t0 = null;
      function tick(t) { if (t0 === null) t0 = t; var p = Math.min(1, (t - t0) / 650), e = 1 - Math.pow(1 - p, 3); n.textContent = (end * e).toFixed(dec); if (p < 1) frame(tick); else n.textContent = end.toFixed(dec); }
      frame(tick);
    });
  }
  function land(el) {
    if (!el) return;
    el.classList.remove('wait', 'land'); void el.offsetWidth; el.classList.add('land');
    if (el.querySelector('[data-n]')) countUp(el);
  }

  /* ---------- the film ---------- */
  P.play = function () {
    this.stop();
    var self = this, o = this.opts, w = this.world, cv = this.cv;
    this.finished = false; cv.classList.remove('done');
    var rows = [].slice.call(w.querySelectorAll('.rcard .r[data-i]'));
    var items = [].slice.call(w.querySelectorAll('[data-ai]'));
    var side = [].slice.call(document.querySelectorAll('[data-si]'));
    var extra = [].slice.call(w.querySelectorAll('.rcard .r0, .rcard .err'));
    var svg = w.querySelector('.wires');
    function show(list, on) { list.forEach(function (e) { e.classList.toggle('wait', !on); e.classList.remove('land'); }); }
    w.querySelectorAll('.tcard').forEach(function (c) { c.classList.remove('scanning', 'shake'); });
    w.querySelectorAll('.tcard .r[data-k]').forEach(function (r) { r.classList.remove('hit', 'miss'); });

    if (o.mode === 'none' || o.mode === 'stale' || reduce()) {
      show(rows, true); show(items, true); show(side, true); show(extra, true);
      if (o.mode === 'run') this.light(false);
      if (o.mode === 'run' && this.narrow() && !cam.user) this.focus('rs', false); /* no film: show where the rows ended up */
      this.finish();
      return;
    }
    show(rows, false); show(items, false); show(side, false); show(extra, false);
    if (svg) svg.classList.add('live');
    var follow = this.narrow() && !cam.user;
    function cut(name, at) { if (follow) self.later(function () { self.focus(name, true); }, at); }
    if (follow && this.zone !== 'db') this.focus('db', true);
    var t = this.packet(o.label);
    if (o.mode === 'waiting') { this.finish(); return; }

    if (o.mode === 'error') {
      this.later(function () {
        w.querySelectorAll('.tcard').forEach(function (c) { c.classList.add('shake'); });
        extra.forEach(land); if (svg) svg.classList.remove('live');
        sfx('err'); self.finish();
      }, t);
      return;
    }

    /* scan the table, light the used rows */
    this.later(function () {
      w.querySelectorAll('.tcard').forEach(function (c) { c.classList.add('scanning'); });
      self.light(true);
    }, t);
    t += 560;
    cut('rs', t + 80);

    /* rows fly from the table into the result */
    var end = t, budget = 60;
    rows.forEach(function (row, i) {
      var d = t + i * 95;
      var srcs = (row.dataset.o || '').split(' ').filter(Boolean)
        .map(function (k) { return w.querySelector('.tcard .r[data-k="' + k + '"]'); }).filter(Boolean);
      if (!srcs.length || budget <= 0) { self.later(function () { land(row); land(side[i]); }, d + 320); end = Math.max(end, d + 320); return; }
      srcs = srcs.slice(0, Math.max(1, Math.min(srcs.length, budget, 12))); budget -= srcs.length;
      var merge = srcs.length > 1, left = srcs.length;
      srcs.forEach(function (s, j) {
        var dj = d + j * 40;
        self.fly(s, row, dj, 700, merge, function () { if (--left === 0) { land(row); land(side[i]); } });
        end = Math.max(end, dj + 700);
      });
    });
    if (!rows.length) { this.later(function () { extra.forEach(land); }, t + 200); end = t + 400; }

    /* result rows fly on into the app */
    var t2 = end + 160, end2 = t2;
    if (items.length) cut('app', t2 + 80);
    items.forEach(function (it, i) {
      var src = rows[i];
      if (!src) { self.later(function () { land(it); }, t2); return; }
      var d = t2 + i * 75;
      self.fly(src, it, d, 640, false, function () { land(it); });
      end2 = Math.max(end2, d + 640);
    });
    this.later(function () { if (svg) svg.classList.remove('live'); sfx('ok'); self.finish(); }, end2 + 60);
  };
  P.finish = function () {
    this.finished = true; this.cv.classList.add('done');
    if (auto) this.queueNext();
  };

  window.addEventListener('resize', function () {
    if (!current || !current.cv.isConnected) return;
    current.wires();
    if (!cam.user) current.fit(false);
  });

  window.QLStage = {
    create: function (cv, opts) { return new Stage(cv, opts); },
    autoplay: function () { return auto; }
  };
})();
