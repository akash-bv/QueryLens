(function () {
  'use strict';
  var D = window.QLData, E = window.QL;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var view = $('#view');
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('ql-' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('ql-' + k, JSON.stringify(v)); } catch (e) {} }
  };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(s) { return esc(s).replace(/`([^`]+)`/g, '<code class="inl">$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>'); }
  function hl(sql) {
    return esc(sql).replace(/('[^']*')/g, '<span class="str">$1</span>')
      .replace(/\b(SELECT|DISTINCT|FROM|WHERE|GROUP BY|ORDER BY|LIMIT|OFFSET|HAVING|INNER|LEFT|OUTER|JOIN|ON|AND|OR|NOT|IN|LIKE|BETWEEN|IS|NULL|AS|DESC|ASC|COUNT|SUM|AVG|MIN|MAX)\b/gi, '<span class="kw">$1</span>')
      .replace(/\b(\d+(\.\d+)?)\b(?![^<]*>)/g, '<span class="num">$1</span>');
  }
  function cell(v) { return v === null || v === undefined ? '<span class="nul">NULL</span>' : esc(v); }

  /* theme */
  $('#theme').onclick = function () {
    var n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = n; try { localStorage.setItem('ql-theme', n); } catch (e) {}
  };

  /* progress */
  function done() { return store.get('done', {}); }
  function markDone(l, s) { var d = done(); d[l + ':' + s] = 1; store.set('done', d); }
  function lessonDone(l) { var d = done(); return l.steps.every(function (_, i) { return d[l.id + ':' + i]; }); }
  function chalDone() { return store.get('chal', {}); }

  /* ---------- shared renderers ---------- */
  function renderTables(db, res, names, prevSnap, withCols) {
    return names.map(function (name) {
      var t = db[name], used = res && res.picked && res.picked[name] ? res.picked[name] : null, changed = {};
      if (prevSnap && name === 'products') t.rows.forEach(function (r) { var o = prevSnap.filter(function (x) { return x.id === r.id; })[0]; if (!o) changed[r.id] = 'new'; else if (o.price !== r.price) changed[r.id] = 'price'; });
      var h = (names.length > 1 ? '<div class="tcap">' + esc(name) + (withCols ? ' <small>' + t.columns.join(', ') + '</small>' : '') + '</div>' : '') +
        '<table class="t"><tr>' + t.columns.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr>';
      t.rows.forEach(function (r) {
        var cls = used ? (used[r.id] ? 'hit' : 'miss') : ''; if (changed[r.id] === 'new') cls += ' new';
        h += '<tr class="' + cls + '">' + t.columns.map(function (c) { return '<td' + (changed[r.id] === 'price' && c === 'price' ? ' class="chg"' : '') + '>' + cell(r[c]) + '</td>'; }).join('') + '</tr>';
      });
      return h + '</table>';
    }).join('');
  }
  function renderResult(res) {
    if (!res) return '<div class="empty">No query has run yet.</div>';
    if (res.error) return '<div class="err">' + esc(res.error) + '</div>';
    if (!res.rows.length) return '<div class="empty">0 rows. The query ran, nothing matched.</div>';
    return '<table class="t"><tr>' + res.columns.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr>' +
      res.rows.map(function (r) { return '<tr class="hit">' + res.columns.map(function (c) { return '<td>' + cell(r[c]) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
  }
  function renderTrace(res) {
    if (!res || res.error || !res.trace) return '';
    var max = Math.max.apply(null, res.trace.map(function (s) { return s.n; }).concat([1]));
    return '<ol class="trace">' + res.trace.map(function (s, i) {
      var unit = s.n === 1 ? s.unit.replace(/s$/, '') : s.unit;
      return '<li style="--d:' + (i * 90) + 'ms"><span class="n">' + (i + 1) + '</span><b>' + esc(s.step) + '</b><span class="tb"><i style="width:' + Math.max(4, s.n / max * 100) + '%"></i></span><em>' + s.n + ' ' + unit + '</em></li>';
    }).join('') + '</ol>';
  }


  function overall() {
    var d = done(), cd = chalDone(), total = 0, got = 0;
    D.LESSONS.forEach(function (l) { l.steps.forEach(function (_, i) { total++; if (d[l.id + ':' + i]) got++; }); });
    var cs = D.CHALLENGES.filter(function (c) { return cd[c.id]; }).length;
    return { pct: Math.round((got + cs) / (total + D.CHALLENGES.length) * 100), steps: total, got: got, cs: cs };
  }
  function hero() {
    var o = overall(), rec = store.get('recent', []), r0 = rec[0], C = 2 * Math.PI * 34;
    var cont = r0 && o.got > 1 ? '<a class="btn light" href="#/learn/' + r0.l + '/' + (r0.s + 1) + '">Continue learning →</a>' : '<a class="btn light" href="#/learn/1/2">Start learning →</a>';
    return '<section class="hero"><div class="hero-t"><span class="eyebrow">Interactive SQL · visual · hands-on</span><h1>See every query <em>run</em>.</h1>' +
      '<p>Watch a query travel from an app to a database and back, then practise and get answers checked instantly.</p>' +
      '<div class="hero-cta">' + cont + '<button class="btn glass" data-open-search>Search <kbd><span class="kbd-mod">⌘</span> K</kbd></button></div></div>' +
      '<div class="hero-r"><div class="ring"><svg viewBox="0 0 80 80" width="76" height="76"><circle cx="40" cy="40" r="34" class="rb"/><circle cx="40" cy="40" r="34" class="rf" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - o.pct / 100)).toFixed(1) + '"/></svg><b>' + o.pct + '%</b><small>complete</small></div>' +
      '<div class="stats"><span><b>' + D.LESSONS.length + '</b> lessons</span><span><b>' + o.steps + '</b> steps</span><span><b>' + D.CHALLENGES.length + '</b> challenges</span></div></div></section>';
  }


  /* ---------- motion helpers ---------- */
  var lastKey = null, lastTrack = null;
  var reduce = function () { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; };
  function goTo(hash) { location.hash = hash; }
  /* SQL with line numbers; lines that are new since the previous step of the same lesson are highlighted */
  var lastSql = '', lastSqlLesson = null;
  function sqlLines(sql, lessonId) {
    var prev = lastSqlLesson === lessonId ? lastSql.split('\n') : [], plain = sql.split('\n'), h = hl(sql).split('\n');
    lastSql = sql; lastSqlLesson = lessonId;
    return h.map(function (l, i) {
      return '<div class="ln' + (prev.indexOf(plain[i]) < 0 ? ' chg' : '') + '" style="--d:' + (i * 80) + 'ms"><i>' + (i + 1) + '</i><code>' + (l || ' ') + '</code></div>';
    }).join('');
  }
  function countUps(root) {
    if (reduce()) return;
    root.querySelectorAll('.trace em').forEach(function (el) {
      var m = /^(\d+)(.*)$/.exec(el.textContent); if (!m) return;
      var end = +m[1], rest = m[2], t0 = null;
      function tick(t) { if (t0 === null) t0 = t; var p = Math.min(1, (t - t0) / 600), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(end * e) + rest; if (p < 1) requestAnimationFrame(tick); }
      el.textContent = '0' + rest; requestAnimationFrame(tick);
    });
  }
  /* press ripple on buttons and pills */
  document.addEventListener('pointerdown', function (e) {
    var b = e.target.closest && e.target.closest('.btn, .pill'); if (!b || b.disabled || reduce()) return;
    var r = b.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2, sp = document.createElement('span');
    sp.className = 'ripple'; sp.style.cssText = 'width:' + s + 'px;height:' + s + 'px;left:' + (e.clientX - r.left - s / 2) + 'px;top:' + (e.clientY - r.top - s / 2) + 'px';
    b.appendChild(sp); setTimeout(function () { sp.remove(); }, 650);
  });
  /* arrow keys move between lesson steps */
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || document.body.classList.contains('cmdk-lock')) return;
    var tag = (document.activeElement && document.activeElement.tagName) || ''; if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
    var id = e.key === 'ArrowRight' ? '#next' : (e.key === 'ArrowLeft' ? '#prev' : ''); if (!id) return;
    var b = document.querySelector(id); if (b && !b.disabled) { e.preventDefault(); b.click(); }
  });

  /* ---------- LEARN: the canvas stage ---------- */
  var HUE = { products: 'a', customers: 'b', orders: 'c' };
  var ICO = {
    table: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 9.5v10"/>',
    result: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 12.5h8M8 16h5"/>',
    code: '<path d="M9 8l-4 4 4 4M15 8l4 4-4 4"/>',
    trace: '<path d="M4 19V5M4 19h16"/><path d="M8 15l3-4 3 2 4-6"/>',
    panel: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M9.5 4.5v15"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
    pause: '<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="2.8"/>',
    replay: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/>',
    minus: '<path d="M6 12h12"/>', plus: '<path d="M6 12h12M12 6v12"/>',
    fit: '<path d="M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15"/>',
    right: '<path d="M5 12h14M13 6l6 6-6 6"/>', left: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    speaker: '<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5H4z" fill="currentColor" stroke="none"/><path d="M15.5 9a4 4 0 0 1 0 6"/>'
  };
  function ico(name, size) { return '<svg viewBox="0 0 24 24" width="' + (size || 16) + '" height="' + (size || 16) + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICO[name] + '</svg>'; }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  /* fixed column widths so every row of a table, and its header, line up */
  function gridCols(cols, rows) {
    return cols.map(function (c) {
      var m = String(c).length;
      rows.forEach(function (r) { var v = r[c], s = v === null || v === undefined ? 'NULL' : String(v); if (s.length > m) m = s.length; });
      return Math.ceil(Math.min(m, 16) * 8.8 + 20) + 'px'; /* 8.8px is about one character of the 14.5px monospace font */
    }).join(' ');
  }
  function cellsHtml(cols, r, chg) { return cols.map(function (c) { return '<span' + (chg && chg[c] ? ' class="chg"' : '') + '>' + cell(r[c]) + '</span>'; }).join(''); }
  function headHtml(cols) { return '<div class="r h">' + cols.map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') + '</div>'; }

  function tableCard(name, t, prevSnap) {
    var changed = {};
    if (prevSnap && name === 'products') t.rows.forEach(function (r) { var o = prevSnap.filter(function (x) { return x.id === r.id; })[0]; if (!o) changed[r.id] = 'new'; else if (o.price !== r.price) changed[r.id] = 'price'; });
    return '<div class="tcard" data-hue="' + (HUE[name] || 'a') + '" data-t="' + esc(name) + '">' +
      '<div class="th"><span class="ti">' + ico('table', 14) + '</span><b>' + esc(name) + '</b><span class="badge">' + t.rows.length + ' rows</span></div>' +
      '<div class="tg" style="--gt:' + gridCols(t.columns, t.rows) + '">' + headHtml(t.columns) +
      t.rows.map(function (r) { var ch = changed[r.id]; return '<div class="r' + (ch === 'new' ? ' new' : '') + '" data-k="' + esc(name + ':' + r.id) + '">' + cellsHtml(t.columns, r, ch === 'price' ? { price: 1 } : null) + '</div>'; }).join('') +
      '</div><i class="scan"></i></div>';
  }
  function resultCard(res, st) {
    var ok = res && !res.error, n = ok ? res.rows.length : 0;
    var head = '<div class="th"><span class="ti">' + ico('result', 14) + '</span><b>result</b>' + (st.stale ? '<span class="badge warn">old snapshot</span>' : '') + '<span class="badge">' + (ok ? n + ' row' + (n === 1 ? '' : 's') : '…') + '</span></div>', body;
    if (!st.sql) body = '<div class="r0 idle">No query yet. The page has not asked for anything.</div>';
    else if (st.run === false) body = '<div class="r0 idle"><span class="dots"><i></i><i></i><i></i></span>Waiting for the database…</div>';
    else if (!ok) body = '<div class="err">' + esc(res.error) + '</div>';
    else if (!n) body = '<div class="tg" style="--gt:' + gridCols(res.columns, []) + '">' + headHtml(res.columns) + '</div><div class="r0">0 rows. The query ran, nothing matched.</div>';
    else body = '<div class="tg" style="--gt:' + gridCols(res.columns, res.rows) + '">' + headHtml(res.columns) +
      res.rows.map(function (r, i) {
        var o = (res.origins && res.origins[i] || []).map(function (x) { return x.t + ':' + x.id; }).join(' ');
        return '<div class="r" data-i="' + i + '" data-o="' + esc(o) + '">' + cellsHtml(res.columns, r) + '</div>';
      }).join('') + '</div>';
    return '<div class="rcard" data-hue="r">' + head + body + '</div>';
  }
  function appCard(kind, res, st) {
    var body, page = kind === 'list' ? 'report' : (kind === 'stat' ? 'dashboard' : 'products');
    var title = kind === 'list' ? 'Report' : (kind === 'stat' ? 'Dashboard' : 'Our products');
    if (kind === 'loading' || !res || res.error) body = '<div class="cards"><div class="skel"></div><div class="skel"></div><div class="skel"></div><div class="skel"></div></div>';
    else if (kind === 'stat') {
      var r0 = res.rows[0] || {};
      body = '<div class="statbox" data-ai="0">' + res.columns.slice(0, 3).map(function (k) { return '<div class="st"><b' + (typeof r0[k] === 'number' ? ' data-n' : '') + '>' + cell(r0[k]) + '</b><small>' + esc(k) + '</small></div>'; }).join('') + '</div>';
    } else if (kind === 'list') {
      body = res.rows.length ? '<div class="lst">' + res.rows.map(function (r, i) { return '<div class="li" data-ai="' + i + '">' + res.columns.map(function (c) { return '<span>' + cell(r[c]) + '</span>'; }).join('') + '</div>'; }).join('') + '</div>' : '<div class="empty">Nothing to show.</div>';
    } else {
      var nameCol = res.columns.indexOf('name') >= 0 ? 'name' : (res.columns.indexOf('product') >= 0 ? 'product' : res.columns[0]);
      var priceCol = res.columns.indexOf('price') >= 0 ? 'price' : (res.columns.indexOf('cost') >= 0 ? 'cost' : (res.columns.filter(function (c) { return c !== nameCol; })[0] || null));
      body = res.rows.length ? '<div class="cards">' + res.rows.map(function (r, i) {
        var nm = r[nameCol] === null || r[nameCol] === undefined ? '?' : String(r[nameCol]);
        return '<div class="card" data-ai="' + i + '"><div class="img" data-hue="' + 'abcd'.charAt(i % 4) + '"><span>' + esc(nm.charAt(0)) + '</span></div><b>' + cell(r[nameCol]) + '</b>' +
          (priceCol ? '<span class="p">' + (priceCol === 'price' || priceCol === 'cost' ? '$' : '') + cell(r[priceCol]) + '</span>' : '') + '</div>';
      }).join('') + '</div>' : '<div class="empty">Nothing to show.</div>';
    }
    return '<div class="appcard"><div class="browser"><div class="bar"><i></i><i></i><i></i><span>shop.example/' + page + '</span><button id="refresh" ' + (st.stale ? '' : 'disabled') + '>Refresh</button></div>' +
      '<div class="shop"><h5>' + title + '</h5>' + body + (st.stale ? '<div class="stale-note">Showing an older snapshot. The database has moved on.</div>' : '') + '</div></div></div>';
  }

  var KIND = { concept: 'Concept', query: 'Query', result: 'Result', change: 'Data change' };
  var stage = null;
  function learn(lid, sidx) {
    var lesson = D.LESSONS.filter(function (l) { return l.id === lid; })[0] || D.LESSONS[0];
    sidx = Math.max(0, Math.min(lesson.steps.length - 1, sidx || 0));
    var st = lesson.steps[sidx], last = sidx === lesson.steps.length - 1;
    markDone(lesson.id, sidx);
    (function () { var r = store.get('recent', []).filter(function (x) { return x.l !== lesson.id; }); r.unshift({ l: lesson.id, s: sidx }); store.set('recent', r.slice(0, 4)); })();
    var names = st.tables || lesson.tables || ['products'];
    var dbNow = D.freshDb(), snapDb = D.freshDb();
    if (st.mutate) st.mutate(dbNow);
    var res = null, snapRes = null;
    if (st.sql && st.run !== false) { try { res = E.run(st.sql, dbNow); snapRes = E.run(st.sql, snapDb); } catch (e) { res = { error: e.message }; } }
    var prevSnap = st.stale || st.fresh ? snapDb.products.rows : null;
    var tableRes = st.stale ? null : res;
    if (st.stale && snapRes) res = snapRes; /* the page only holds the older answer */
    var mode = !st.sql ? 'none' : (st.run === false ? 'waiting' : (st.stale ? 'stale' : (res && res.error ? 'error' : 'run')));

    var key = lesson.id * 100 + sidx, dir = lastKey === null ? 'in' : (key >= lastKey ? 'next' : 'back');
    var sameLesson = lastKey !== null && Math.floor(lastKey / 100) === lesson.id;
    lastKey = key;
    var oldTrack = view.querySelector('.sp-track'), trackFrom = sameLesson && oldTrack ? oldTrack.scrollLeft : null;

    var opts = D.LESSONS.map(function (l) { return '<option value="' + l.id + '"' + (l.id === lesson.id ? ' selected' : '') + '>' + esc(l.title) + (lessonDone(l) ? ' ✓' : '') + '</option>'; }).join('');
    var d0 = done();
    var steps = lesson.steps.map(function (s, i) {
      var cls = i === sidx ? 'on' : (d0[lesson.id + ':' + i] ? 'done' : '');
      return (i ? '<i class="sp-line' + (i <= sidx ? ' on' : '') + '" style="--d:' + (i * 40) + 'ms"></i>' : '') +
        '<button class="sp ' + cls + '" data-s="' + i + '" aria-current="' + (i === sidx ? 'step' : 'false') + '"><span class="sp-n">' + (cls === 'done' ? '✓' : i + 1) + '</span><span class="sp-t">' + esc(s.title) + '</span></button>';
    }).join('');
    var legend = names.map(function (n) { return '<span><i data-hue="' + (HUE[n] || 'a') + '"></i>' + esc(n) + '</span>'; }).join('') + '<span><i class="pk"></i>picked by query</span>';

    var nextLabel = !last ? 'Next: ' + lesson.steps[sidx + 1].title : (lesson.id < D.LESSONS.length ? 'Next lesson: ' + D.LESSONS[lesson.id].title : 'Try the challenges');
    var rsHtml, rsCount = '';
    if (res && !res.error && st.sql && st.run !== false) {
      rsCount = '<span class="badge dark">' + res.rows.length + ' row' + (res.rows.length === 1 ? '' : 's') + '</span>';
      rsHtml = res.rows.length ? '<div class="srs" style="--gt:repeat(' + res.columns.length + ',minmax(0,1fr))">' + headHtml(res.columns) +
        res.rows.slice(0, 8).map(function (r, i) { return '<div class="r" data-si="' + i + '">' + cellsHtml(res.columns, r) + '</div>'; }).join('') +
        (res.rows.length > 8 ? '<div class="more">+ ' + (res.rows.length - 8) + ' more rows on the canvas</div>' : '') + '</div>' : '<div class="empty sm">0 rows. Nothing matched.</div>';
    } else if (res && res.error) rsHtml = '<div class="err">' + esc(res.error) + '</div>';
    else rsHtml = '<div class="empty sm">' + (st.sql && st.run === false ? 'Waiting for the database…' : 'No query in this step.') + '</div>';
    var traceHtml = (res && !res.error && st.sql && !st.stale && res.trace) ? '<div class="box tracebox"><div class="bx-h"><span class="bx-i">' + ico('trace') + '</span><b>How it ran</b><small>rows left after each stage</small></div>' + renderTrace(res) + '</div>' : '';

    view.className = dir === 'in' ? 'v-in' : 'v-flip v-' + dir;
    view.innerHTML = '<div class="ql-learn"><div class="ql-learn-main">' +
      '<div class="cv" id="cv"><div class="cv-head">' +
        '<label class="crumb"><span class="crumb-ix">' + ico('panel', 15) + '</span><span class="crumb-n">' + pad2(lesson.id) + '</span><span class="crumb-g">' + esc(lesson.group) + '</span><span class="crumb-sep">›</span><select id="lsel" aria-label="Choose lesson">' + opts + '</select></label>' +
        '<div class="legend">' + legend + '</div></div>' +
      '<div class="world"><svg class="wires" aria-hidden="true"></svg><div class="zones">' +
        '<section class="zone z-db"><span class="zl">Database</span><div class="zc' + (names.length > 2 ? ' two' : '') + '">' + names.map(function (n) { return tableCard(n, dbNow[n], prevSnap); }).join('') + '</div></section>' +
        '<section class="zone z-rs"><span class="zl">Query result</span>' + resultCard(res, st) + '</section>' +
        '<section class="zone z-app"><span class="zl">App</span>' + appCard(st.app, res, st) + '</section>' +
      '</div></div>' +
      '<div class="cv-hint">drag to pan · scroll to zoom · double-click to fit</div>' +
      '<div class="cv-zones" role="group" aria-label="Show part of the canvas"><button data-zone="db">Database</button><button data-zone="rs">Result</button><button data-zone="app">App</button></div>' +
      '<div class="cv-ctrl"><button data-act="auto" aria-label="Autoplay">' + '<span class="i-play">' + ico('play') + '</span><span class="i-pause">' + ico('pause') + '</span></button>' +
        '<button data-act="replay" aria-label="Replay this step" title="Replay this step">' + ico('replay') + '</button><span class="sep"></span>' +
        '<button data-cam="out" aria-label="Zoom out" title="Zoom out">' + ico('minus') + '</button><span class="zoom" data-zoom>100%</span>' +
        '<button data-cam="in" aria-label="Zoom in" title="Zoom in">' + ico('plus') + '</button><button data-cam="fit" aria-label="Fit to screen" title="Fit to screen">' + ico('fit') + '</button></div>' +
      '</div>' +
      '<nav class="stepper" aria-label="Steps"><div class="sp-track">' + steps + '</div><button class="sp-next" id="spn" aria-label="Next step">' + ico('right') + '</button></nav>' +
      '</div>' +
      '<aside class="side">' +
        '<div class="box stepcard"><div class="sc-top"><span class="sc-n">Step ' + (sidx + 1) + ' / ' + lesson.steps.length + '</span><span class="kind k-' + esc(st.kind || 'concept') + '">' + (KIND[st.kind] || 'Step') + '</span></div>' +
          '<h3>' + esc(st.title) + '</h3><p>' + fmt(st.text) + '</p>' +
          (window.QLSound && QLSound.canSpeak ? '<div class="listen-row"><button class="btn ghost listen" id="listen" aria-label="Read this step aloud">' + ico('speaker') + ' <span>Listen</span></button><select id="vsel" class="vsel" aria-label="Choose voice" title="Choose voice"></select></div>' : '') +
          '<div class="nav"><button class="btn ghost" id="prev"' + (sidx === 0 && lesson.id === 1 ? ' disabled' : '') + '>' + ico('left') + ' Back</button>' +
          '<button class="btn next" id="next" title="' + esc(nextLabel) + '"><span class="nx-t">' + esc(nextLabel) + '</span><span class="arr">' + ico('right') + '</span></button></div></div>' +
        '<div class="box rsbox"><div class="bx-h"><span class="bx-i">' + ico('result') + '</span><b>Result set</b>' + rsCount + '</div>' + rsHtml + '</div>' +
        (st.sql ? '<div class="box sqlbox"><div class="bx-h"><span class="bx-i">' + ico('code') + '</span><b>SQL</b><a href="#/practice" id="try">Try it ' + ico('right', 13) + '</a></div><pre class="sql2">' + sqlLines(st.sql, lesson.id) + '</pre></div>' : '') +
        traceHtml +
      '</aside></div>';

    if (window.QLSound) QLSound.play('step');
    var vs = $('#vsel');
    function fillVoices() {
      if (!vs) return; var list = QLSound.voices(), cur = QLSound.savedVoice();
      vs.innerHTML = '<option value="">Auto (female voice preferred)</option>' + list.map(function (v) { return '<option value="' + esc(v.name) + '"' + (v.name === cur ? ' selected' : '') + '>' + esc(v.name) + ' (' + esc(v.lang) + ')</option>'; }).join('');
    }
    if (vs) { fillVoices(); try { window.speechSynthesis.onvoiceschanged = fillVoices; } catch (e) {} vs.onchange = function () { QLSound.setVoice(vs.value); QLSound.stop(); }; }
    var lb = $('#listen');
    if (lb) lb.onclick = function () {
      var lt = $('span', lb);
      if (QLSound.speaking()) { QLSound.stop(); lb.classList.remove('speaking'); lt.textContent = 'Listen'; return; }
      var plain = st.title + '. ' + st.text.replace(/`/g, '').replace(/\*\*/g, '');
      lb.classList.add('speaking'); lt.textContent = 'Stop';
      QLSound.speak(plain, function () { lb.classList.remove('speaking'); lt.textContent = 'Listen'; });
    };
    $('#lsel').onchange = function () { location.hash = '#/learn/' + this.value; };
    view.querySelectorAll('.sp').forEach(function (b) { b.onclick = function () { goTo('#/learn/' + lesson.id + '/' + (+b.dataset.s + 1)); }; });
    function next() {
      if (!last) goTo('#/learn/' + lesson.id + '/' + (sidx + 2));
      else if (lesson.id < D.LESSONS.length) goTo('#/learn/' + (lesson.id + 1));
      else { if (window.QLSound) QLSound.play('done'); goTo('#/challenges'); }
    }
    $('#prev').onclick = function () {
      if (sidx > 0) goTo('#/learn/' + lesson.id + '/' + sidx);
      else { var pl = D.LESSONS[lesson.id - 2]; goTo('#/learn/' + pl.id + '/' + pl.steps.length); }
    };
    $('#next').onclick = next; $('#spn').onclick = next;
    var tr = $('#try'); if (tr) tr.onclick = function () { store.set('draft', st.sql); };
    var rf = $('#refresh'); if (rf) rf.onclick = function () { if (!last) goTo('#/learn/' + lesson.id + '/' + (sidx + 2)); };
    countUps(view);

    /* keep the active step in view, gliding from where the stepper was */
    var track = $('.sp-track'), on = $('.sp.on');
    if (track && on) {
      var target = on.offsetLeft - (track.clientWidth - on.offsetWidth) / 2;
      if (trackFrom !== null && !reduce()) { track.scrollLeft = trackFrom; requestAnimationFrame(function () { track.scrollTo({ left: target, behavior: 'smooth' }); }); }
      else track.scrollLeft = target;
    }

    var words = (st.title + ' ' + st.text).split(/\s+/).length;
    stage = QLStage.create($('#cv'), {
      key: lesson.id, mode: mode, picked: tableRes && !tableRes.error ? tableRes.picked : null,
      label: st.sql ? (function (q) { q = q.replace(/\s+/g, ' ').replace(/;\s*$/, ''); return q.length > 26 ? q.slice(0, 24) + '…' : q; })(st.sql) : '',
      readMs: Math.min(12000, 2600 + words * 230),
      onNext: function () { if (!(last && lesson.id === D.LESSONS.length)) next(); }
    });
    stage.play();
  }
  /* ---------- PRACTICE ---------- */
  function practice() {
    var draft = store.get('draft', D.PRACTICE_IDEAS[0].sql);
    view.innerHTML = '<h2 class="pg">Practice</h2><div class="practice"><div>' +
      '<textarea class="ed" id="ed" spellcheck="false" aria-label="SQL editor">' + esc(draft) + '</textarea>' +
      '<div style="display:flex;gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap"><button class="btn" id="run">Run query ▶</button><span style="color:var(--muted);font-size:12.5px">Ctrl/⌘ + Enter to run</span></div>' +
      '<div class="ideas">' + D.PRACTICE_IDEAS.map(function (p, i) { return '<button class="pill" data-i="' + i + '">' + esc(p.label) + '</button>'; }).join('') + '</div>' +
      '<div class="box"><div class="lab"><span>Result</span><span id="meta"></span></div><div id="out"></div></div>' +
      '<div class="box" style="margin-top:14px" id="tracebox"><div class="lab"><span>How it ran</span><span>rows left after each stage</span></div><div id="trace"><div class="empty" style="padding:12px">Run a query to see it.</div></div></div>' +
      '<div class="box" style="margin-top:14px"><div class="lab"><span>Recent queries</span><button class="btn ghost" id="clr" style="padding:3px 10px;font-size:12px">Clear</button></div><div class="hist" id="hist"></div></div>' +
      '</div>' +
      '<div><div class="box"><div class="lab"><span>Tables you can query</span></div><div id="tbl"></div></div></div></div>';
    var db = D.freshDb();
    function history() {
      var h = store.get('hist', []);
      $('#hist').innerHTML = h.length ? h.map(function (q, i) { return '<button class="pill" data-h="' + i + '" title="' + esc(q) + '">' + esc(q.replace(/\s+/g, ' ').slice(0, 46)) + (q.replace(/\s+/g, ' ').length > 46 ? '…' : '') + '</button>'; }).join('') : '<span style="color:var(--muted);font-size:13px">Your last queries appear here.</span>';
      view.querySelectorAll('#hist .pill').forEach(function (b) { b.onclick = function () { $('#ed').value = h[+b.dataset.h]; run(true); }; });
    }
    function run(skipHist) {
      var sql = $('#ed').value; store.set('draft', sql);
      var res;
      try {
        res = E.run(sql, db); if (window.QLSound && skipHist !== true) QLSound.play('ok'); $('#meta').textContent = res.rows.length + ' row' + (res.rows.length === 1 ? '' : 's');
        $('#out').innerHTML = renderResult(res); $('#tbl').innerHTML = renderTables(db, res, Object.keys(db), null, true); $('#trace').innerHTML = renderTrace(res);
        if (skipHist !== true) { var h = store.get('hist', []).filter(function (x) { return x !== sql; }); h.unshift(sql); store.set('hist', h.slice(0, 6)); history(); }
      } catch (e) {
        res = { error: e.message }; if (window.QLSound && skipHist !== true) QLSound.play('err'); $('#meta').textContent = 'error'; $('#out').innerHTML = renderResult(res); $('#tbl').innerHTML = renderTables(db, null, Object.keys(db), null, true); $('#trace').innerHTML = '<div class="empty" style="padding:12px">Fix the error to see how it runs.</div>';
      }
    }
    $('#run').onclick = function () { if (window.QLSound) QLSound.play('run'); run(); };
    $('#clr').onclick = function () { store.set('hist', []); history(); };
    $('#ed').addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); } });
    view.querySelectorAll('.ideas .pill').forEach(function (b) { b.onclick = function () { $('#ed').value = D.PRACTICE_IDEAS[+b.dataset.i].sql; run(); }; });
    history(); run(true);
  }

  /* ---------- CHALLENGES ---------- */
  function norm(v) { if (typeof v === 'number') return Math.round(v * 100) / 100; if (typeof v === 'string') return v.toLowerCase(); return v; }
  function rowKeys(r) { return r.rows.map(function (o) { return JSON.stringify(r.columns.map(function (c) { return norm(o[c]); })); }); }
  function checkChallenge(ch, sql) {
    var db = D.freshDb(), want = E.run(ch.sql, db), got;
    try { got = E.run(sql, db); } catch (e) { return { ok: false, error: true, msg: e.message }; }
    if (got.columns.length !== want.columns.length) return { ok: false, res: got, msg: 'Your result has ' + got.columns.length + ' column' + (got.columns.length === 1 ? '' : 's') + ' but the answer has ' + want.columns.length + '. Check what you SELECT.' };
    if (got.rows.length !== want.rows.length) return { ok: false, res: got, msg: 'Your query returned ' + got.rows.length + ' row' + (got.rows.length === 1 ? '' : 's') + ' but the answer has ' + want.rows.length + '. Check your WHERE, JOIN, HAVING or LIMIT.' };
    var a = rowKeys(got), b = rowKeys(want);
    if (ch.ordered ? JSON.stringify(a) === JSON.stringify(b) : JSON.stringify(a.slice().sort()) === JSON.stringify(b.slice().sort())) return { ok: true, res: got };
    if (ch.ordered && JSON.stringify(a.slice().sort()) === JSON.stringify(b.slice().sort())) return { ok: false, res: got, msg: 'Right rows, wrong order. Check ORDER BY (and DESC).' };
    return { ok: false, res: got, msg: 'The number of rows is right but some values differ. Re-read the question and check your conditions.' };
  }
  function challenges() {
    var solved = chalDone(), drafts = store.get('cdraft', {});
    var n = D.CHALLENGES.filter(function (c) { return solved[c.id]; }).length;
    var levels = ['Easy', 'Medium', 'Hard'];
    view.innerHTML = '<h2 class="pg">Challenges</h2><p class="sub">Write the query that answers each question. Your result is compared with the correct one on the same data. Open <a href="#/cheatsheet">the cheatsheet</a> if you get stuck. <b>' + n + ' / ' + D.CHALLENGES.length + ' solved</b></p>' +
      levels.map(function (lv) {
        return '<h3 class="lvl-h"><span class="lvl ' + lv.toLowerCase() + '">' + lv + '</span></h3><div class="chal-grid">' + D.CHALLENGES.filter(function (c) { return c.level === lv; }).map(function (c) {
          return '<div class="box chal" data-id="' + c.id + '"><div class="lab"><span>#' + c.id + '</span><span class="solved" ' + (solved[c.id] ? '' : 'hidden') + '>✓ Solved</span></div><h3>' + esc(c.title) + '</h3><p>' + esc(c.ask) + '</p>' +
            '<textarea class="ed sm" spellcheck="false" aria-label="Your SQL for challenge ' + c.id + '" placeholder="SELECT ...">' + esc(drafts[c.id] || '') + '</textarea>' +
            '<div class="nav" style="margin-top:8px"><button class="btn" data-act="check">Check answer</button><button class="btn ghost" data-act="hint">Hint</button><button class="btn ghost" data-act="sol">Show answer</button></div>' +
            '<div class="fb"></div></div>';
        }).join('') + '</div>';
      }).join('');
    view.querySelectorAll('.chal').forEach(function (card) {
      var id = +card.dataset.id, ch = D.CHALLENGES.filter(function (c) { return c.id === id; })[0], ta = $('textarea', card), fb = $('.fb', card);
      function save() { var d = store.get('cdraft', {}); d[id] = ta.value; store.set('cdraft', d); }
      ta.addEventListener('input', save);
      function check() {
        save();
        if (!ta.value.trim()) { fb.innerHTML = '<div class="warnmsg">Type a query first.</div>'; return; }
        var r = checkChallenge(ch, ta.value);
        if (r.ok) { if (window.QLSound) QLSound.play('pass'); var s = chalDone(); s[id] = 1; store.set('chal', s); $('.solved', card).hidden = false; fb.innerHTML = '<div class="okmsg">✓ Correct! Your query returns the right answer.</div>' + renderResult(r.res); var cnt = Object.keys(chalDone()).length; $('.sub b').textContent = cnt + ' / ' + D.CHALLENGES.length + ' solved'; }
        else { if (window.QLSound) QLSound.play(r.error ? 'err' : 'nope'); fb.innerHTML = (r.error ? '<div class="err">' + esc(r.msg) + '</div>' : '<div class="warnmsg">' + esc(r.msg) + '</div>' + renderResult(r.res)); }
      }
      card.querySelectorAll('[data-act]').forEach(function (b) {
        b.onclick = function () {
          if (b.dataset.act === 'check') check();
          else if (b.dataset.act === 'hint') fb.innerHTML = '<div class="hintmsg">💡 ' + esc(ch.hint) + '</div>';
          else fb.innerHTML = '<div class="hintmsg">Answer (try the hint first!)<pre class="sql">' + hl(ch.sql.replace(/ (FROM|WHERE|GROUP BY|HAVING|ORDER BY|LIMIT|JOIN|LEFT JOIN) /g, '\n$1 ')) + '</pre></div>';
        };
      });
      ta.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); check(); } });
    });
  }

  /* ---------- CHEATSHEET ---------- */
  function cheat() {
    view.innerHTML = '<h2 class="pg">Cheatsheet</h2><div class="cs-grid">' + D.CHEATS.map(function (c) {
      return '<div class="box cs"><h3>' + esc(c.t) + '</h3><p>' + esc(c.d) + '</p><pre class="sql">' + hl(c.c) + '</pre><div class="nav" style="margin-top:10px"><button class="btn ghost" data-c="' + esc(c.c) + '">Try in Practice</button></div></div>';
    }).join('') + '</div>';
    view.querySelectorAll('[data-c]').forEach(function (b) { b.onclick = function () { store.set('draft', b.dataset.c); location.hash = '#/practice'; }; });
  }

  /* ---------- PROGRESS ---------- */
  function progress() {
    var d = done(), cd = chalDone(), total = 0, got = 0;
    D.LESSONS.forEach(function (l) { l.steps.forEach(function (_, i) { total++; if (d[l.id + ':' + i]) got++; }); });
    var cs = D.CHALLENGES.filter(function (c) { return cd[c.id]; }).length, ct = D.CHALLENGES.length;
    var all = total + ct, allGot = got + cs, pct = Math.round(allGot / all * 100);
    view.innerHTML = '<h2 class="pg">Your progress</h2><div class="box"><div class="lab"><span>Overall</span><span>' + allGot + ' / ' + all + ' · ' + pct + '%</span></div><div class="bar-wrap"><div class="bar-fill" style="width:' + pct + '%"></div></div>' +
      D.LESSONS.map(function (l) {
        var n = l.steps.filter(function (_, i) { return d[l.id + ':' + i]; }).length, ok = n === l.steps.length;
        return '<div class="pl"><span class="tick ' + (ok ? 'y' : '') + '">' + (ok ? '✓' : '') + '</span><div class="grow"><b>' + l.id + '. ' + esc(l.title) + '</b><br><small>' + n + ' / ' + l.steps.length + ' steps</small></div><a class="btn ghost" style="text-decoration:none" href="#/learn/' + l.id + '">' + (n ? 'Continue' : 'Start') + '</a></div>';
      }).join('') +
      '<div class="pl"><span class="tick ' + (cs === ct ? 'y' : '') + '">' + (cs === ct ? '✓' : '') + '</span><div class="grow"><b>Challenges</b><br><small>' + cs + ' / ' + ct + ' solved</small></div><a class="btn ghost" style="text-decoration:none" href="#/challenges">' + (cs ? 'Continue' : 'Start') + '</a></div>' +
      '<div class="nav" style="margin-top:12px"><button class="btn ghost" id="reset">Reset progress</button></div></div>' + certBox(d, cd);
    bindCert();
    $('#reset').onclick = function () { if (confirm('Reset all progress on this device?')) { store.set('done', {}); store.set('chal', {}); store.set('cdraft', {}); progress(); } };
  }

  /* ---------- overview popover ---------- */
  var pops = [['#ov', '#ovp']];
  function closePops(except) { pops.forEach(function (p) { if (p[0] !== except) { $(p[0]).setAttribute('aria-expanded', 'false'); $(p[1]).classList.remove('open'); } }); }
  pops.forEach(function (p) {
    $(p[0]).onclick = function (e) {
      e.stopPropagation(); var box = $(p[1]), willOpen = !box.classList.contains('open');
      closePops(willOpen ? p[0] : null);
      if (willOpen && p[0] === '#ov') box.innerHTML = hero();
      if (willOpen) document.documentElement.style.setProperty('--pop-top', Math.round(document.querySelector('.top').getBoundingClientRect().bottom + 8) + 'px');
      box.classList.toggle('open', willOpen); this.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    };
  });
  document.addEventListener('click', function (e) {
    if (e.target.closest('.pop')) { if (e.target.closest('#ovp a, #ovp button')) closePops(null); return; }
    closePops(null);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePops(null); });


  /* ---------- CERTIFICATE ---------- */
  var certTpl = 'rosette';
  function certBox(d, cd) {
    var left = 0, stepsLeft = 0;
    D.LESSONS.forEach(function (l) { l.steps.forEach(function (_, i) { if (!d[l.id + ':' + i]) stepsLeft++; }); });
    var chLeft = D.CHALLENGES.filter(function (c) { return !cd[c.id]; }).length;
    if (stepsLeft || chLeft) {
      return '<div class="box cert locked"><div class="lab"><span>Certificate</span><span>🔒 locked</span></div><h3>Finish 100% to earn your certificate</h3><p>' +
        (stepsLeft ? stepsLeft + ' lesson step' + (stepsLeft === 1 ? '' : 's') : '') + (stepsLeft && chLeft ? ' and ' : '') + (chLeft ? chLeft + ' challenge' + (chLeft === 1 ? '' : 's') : '') + ' to go. Your certificate has your name and the date, and you can download it as an image or PDF.</p></div>';
    }
    var nm = store.get('certname', '');
    return '<div class="box cert"><div class="lab"><span>Certificate</span><span>🎉 100% complete</span></div><h3>You did it! Get your certificate</h3>' +
      '<p>Type your name exactly as you want it to appear.</p>' +
      '<div class="cert-row"><input id="cname" type="text" maxlength="40" placeholder="Your full name" value="' + esc(nm) + '" aria-label="Name on certificate"><button class="btn" id="cgen">Create certificate</button></div>' +
      '<div class="cert-msg" id="cmsg" role="status"></div>' +
      '<div class="cert-out" id="cout" hidden><div class="ideas" id="ctpl">' + Object.keys(QLCert.TEMPLATES).map(function (k) { return '<button class="pill' + (k === certTpl ? ' on' : '') + '" data-t="' + k + '">' + QLCert.TEMPLATES[k].label + '</button>'; }).join('') + '</div>' +
      '<canvas id="ccv" class="cert-cv"></canvas><div class="nav" style="margin-top:12px"><button class="btn" id="cpng">Download PNG</button><button class="btn ghost" id="cpdf">Download PDF</button></div></div></div>';
  }
  function bindCert() {
    var gen = $('#cgen'); if (!gen) return;
    var cv = $('#ccv'), cur = null;
    function draw() { if (cur) QLCert.render(cv, { name: cur.name, date: cur.date, creator: 'Akash B V', template: certTpl }); }
    function file(ext) { return 'QueryLens-Certificate-' + (cur.name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'Learner') + '.' + ext; }
    gen.onclick = function () {
      var name = $('#cname').value.replace(/\s+/g, ' ').trim(), msg = $('#cmsg');
      if (name.length < 2) { msg.className = 'cert-msg warnmsg'; msg.textContent = 'Please type your name first.'; return; }
      store.set('certname', name); gen.disabled = true;
      var date = store.get('certdate', null); if (!date) { date = QLCert.today(); store.set('certdate', date); }
      cur = { name: name, date: date }; draw(); $('#cout').hidden = false; msg.className = 'cert-msg okmsg'; msg.textContent = 'Your certificate is ready. Pick a design and download it.';
      if (window.QLSound) QLSound.play('done'); gen.disabled = false;
    };
    document.querySelectorAll('#ctpl .pill').forEach(function (b) { b.onclick = function () { certTpl = b.dataset.t; document.querySelectorAll('#ctpl .pill').forEach(function (x) { x.classList.toggle('on', x === b); }); draw(); }; });
    $('#cpng').onclick = function () { if (cur) QLCert.png(cv, file('png')); };
    $('#cpdf').onclick = function () { if (cur) QLCert.save(QLCert.pdf(cv), file('pdf')); };
  }

  /* ---------- ROUTER ---------- */
  /* a highlight that slides under the active tab */
  var tabInd = document.createElement('span'); tabInd.className = 'tab-ind'; tabInd.setAttribute('aria-hidden', 'true'); $('#tabs').appendChild(tabInd);
  function moveTabInd() {
    var a = $('#tabs a.on'); if (!a) { tabInd.style.opacity = 0; return; }
    tabInd.style.opacity = 1; tabInd.style.width = a.offsetWidth + 'px'; tabInd.style.transform = 'translateX(' + a.offsetLeft + 'px)';
    var tb = $('#tabs'); if (tb.scrollWidth > tb.clientWidth) tb.scrollTo({ left: a.offsetLeft - (tb.clientWidth - a.offsetWidth) / 2, behavior: tabInd.classList.contains('ready') ? 'smooth' : 'auto' });
    if (!tabInd.classList.contains('ready')) requestAnimationFrame(function () { tabInd.classList.add('ready'); });
  }
  window.addEventListener('resize', moveTabInd);
  function route() {
    if (window.QLSound) QLSound.stop();
    if (!/^#\/learn/.test(location.hash) && location.hash !== '') { lastKey = null; view.className = 'v-page'; if (stage) { stage.stop(); stage = null; } }
    var p = (location.hash || '#/learn/1').replace(/^#\/?/, '').split('/');
    var tab = p[0] || 'learn';
    document.querySelectorAll('#tabs a').forEach(function (a) { a.classList.toggle('on', a.dataset.tab === tab); });
    moveTabInd();
    try {
      if (tab === 'practice') practice();
      else if (tab === 'challenges') challenges();
      else if (tab === 'cheatsheet') cheat();
      else if (tab === 'progress') progress();
      else learn(parseInt(p[1], 10) || 1, (parseInt(p[2], 10) || 1) - 1);
    } catch (e) { view.innerHTML = '<div class="err">Something went wrong: ' + esc(e.message) + '</div>'; }
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  route();
})();
