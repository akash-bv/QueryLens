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
    return '<ol class="trace">' + res.trace.map(function (s, i) {
      var unit = s.n === 1 ? s.unit.replace(/s$/, '') : s.unit;
      return '<li><span class="n">' + (i + 1) + '</span><b>' + esc(s.step) + '</b><em>' + s.n + ' ' + unit + '</em></li>';
    }).join('') + '</ol>';
  }
  function renderApp(kind, res, st, snapRes) {
    var shown = st.stale ? snapRes : res, body;
    if (kind === 'loading' || !shown || shown.error) {
      body = '<div class="cards"><div class="skel"></div><div class="skel"></div><div class="skel"></div><div class="skel"></div></div>';
    } else if (kind === 'stat') {
      var r0 = shown.rows[0] || {}, k = shown.columns[0];
      body = '<div class="statbox"><div class="n">' + cell(r0[k]) + '</div><small>' + esc(k) + '</small></div>';
    } else if (kind === 'list') {
      body = '<div class="lst">' + (shown.rows.length ? shown.rows.map(function (r) { return '<div>' + shown.columns.map(function (c) { return '<span>' + cell(r[c]) + '</span>'; }).join('') + '</div>'; }).join('') : '<div class="empty" style="padding:14px">Nothing to show.</div>') + '</div>';
    } else {
      var nameCol = shown.columns.indexOf('name') >= 0 ? 'name' : shown.columns[0];
      var priceCol = shown.columns.indexOf('price') >= 0 ? 'price' : (shown.columns[1] || null);
      body = '<div class="cards">' + shown.rows.map(function (r, i) {
        return '<div class="card" style="animation-delay:' + i * 60 + 'ms"><div class="img"></div><b>' + cell(r[nameCol]) + '</b>' + (priceCol && priceCol !== nameCol ? '<span class="p">' + (priceCol === 'price' ? '$' : '') + cell(r[priceCol]) + '</span>' : '') + '</div>';
      }).join('') + '</div>';
    }
    return '<div class="browser"><div class="bar"><i></i><i></i><i></i><span>shop.example/' + (kind === 'list' ? 'report' : 'products') + '</span><button id="refresh" ' + (st.stale ? '' : 'disabled') + '>Refresh</button></div><div class="shop"><h5>' + (kind === 'list' ? 'Report' : 'Our products') + '</h5>' + body + (st.stale ? '<div class="stale-note">Showing an older snapshot. The database has moved on.</div>' : '') + '</div></div>';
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
  var lastKey = null, lastLesson = null, lastPct = 0, leaving = false;
  var reduce = function () { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; };
  function goTo(hash) { location.hash = hash; }
  /* FLIP: rows and cards are keyed, remembered before each step, then glide from their old spot to the new one */
  function keyed(root) {
    var out = [], seen = {};
    function add(el, k, mv) { var n = (seen[k] = (seen[k] || 0) + 1); out.push({ el: el, key: k + (n > 1 ? '#' + n : ''), mv: mv }); }
    var panes = root.querySelectorAll('.stage .pane');
    if (panes[0]) panes[0].querySelectorAll('tr').forEach(function (r, i) { if (i) add(r, 'd:' + r.cells[0].textContent, r.querySelectorAll('td')); });
    if (panes[1]) panes[1].querySelectorAll('tr').forEach(function (r, i) { if (i) add(r, 'r:' + r.cells[0].textContent, r.querySelectorAll('td')); });
    if (panes[2]) panes[2].querySelectorAll('.card').forEach(function (c) { add(c, 'a:' + c.textContent, [c]); });
    root.querySelectorAll('.side .rs .row').forEach(function (r) { add(r, 's:' + r.textContent, [r]); });
    return out;
  }
  function snapshot(root) {
    if (!root.querySelector('.stage')) return null;
    var m = {};
    keyed(root).forEach(function (o) { var r = o.el.getBoundingClientRect(); m[o.key] = { x: r.left, y: r.top, w: r.width, h: r.height, tag: o.el.tagName, cls: o.el.className, html: o.el.innerHTML, ghost: o.key.charAt(0) === 'r' || o.key.charAt(0) === 'a' || o.key.charAt(0) === 's' }; });
    return m;
  }
  function flip(root, prev) {
    if (!prev || reduce()) return;
    var BASE = 220, idx = 0, cur = keyed(root), now = {};
    cur.forEach(function (o) {
      now[o.key] = 1;
      var p = prev[o.key], r = o.el.getBoundingClientRect(), d = idx++ * 55 + BASE;
      if (p) {
        var dx = p.x - r.left, dy = p.y - r.top;
        if (Math.abs(dx) + Math.abs(dy) < 1) return;
        o.mv.forEach(function (e) { e.style.transition = 'none'; e.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; e.style.position = 'relative'; e.style.zIndex = 3; });
        void root.offsetWidth;
        o.mv.forEach(function (e) { e.style.transition = 'transform .65s cubic-bezier(.3,.7,.2,1) ' + d + 'ms, box-shadow .3s'; e.style.transform = ''; e.classList.add('flying'); setTimeout(function () { e.classList.remove('flying'); e.style.transition = ''; e.style.position = ''; e.style.zIndex = ''; }, 650 + d + 30); });
      } else {
        o.mv.forEach(function (e) { e.style.animation = 'pop-in .5s cubic-bezier(.3,1.5,.5,1) ' + d + 'ms both'; });
      }
    });
    Object.keys(prev).forEach(function (k) {
      var p = prev[k]; if (now[k] || !p.ghost) return;
      var g = document.createElement('div'); g.className = 'rowghost';
      g.style.cssText = 'left:' + p.x + 'px;top:' + p.y + 'px;width:' + p.w + 'px;height:' + p.h + 'px';
      g.innerHTML = p.tag === 'TR' ? '<table class="t"><tr class="' + p.cls + '">' + p.html + '</tr></table>' : '<div class="' + p.cls + '">' + p.html + '</div>';
      document.body.appendChild(g); setTimeout(function () { g.remove(); }, 560);
    });
  }
  function callout(t) { return t ? '<div class="callout">' + esc(t) + '</div>' : ''; }
  var lastSql = '';
  function sqlHtml(sql) {
    var prevL = lastSql.split('\n'), plain = sql.split('\n'), h = hl(sql).split('\n');
    lastSql = sql;
    return h.map(function (l, i) { return prevL.indexOf(plain[i]) < 0 ? '<span class="nl">' + l + '</span>' : l; }).join('\n');
  }
  function countUps(root) {
    if (reduce()) return;
    root.querySelectorAll('.trace em, .pane h4 em').forEach(function (el) {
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

  /* ---------- LEARN ---------- */
  function learn(lid, sidx) {
    var lesson = D.LESSONS.filter(function (l) { return l.id === lid; })[0] || D.LESSONS[0];
    sidx = Math.max(0, Math.min(lesson.steps.length - 1, sidx || 0));
    var st = lesson.steps[sidx];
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

    var dbTip = '', appTip = '';
    if (st.sql && res && !res.error && !st.stale) {
      if (/order by|limit/i.test(st.sql) && !/where/i.test(st.sql)) dbTip = 'the table never moves';
      else if (res.picked && res.picked[names[0]]) dbTip = 'picked ' + Object.keys(res.picked[names[0]]).length + ' of ' + dbNow[names[0]].rows.length + ' rows';
      if (st.app === 'cards' || st.app === 'grid' || st.app === 'list' || !st.app || st.app === 'cards') appTip = '\u2713 ' + res.rows.length + ' row' + (res.rows.length === 1 ? '' : 's') + ' \u2192 ' + res.rows.length + ' card' + (res.rows.length === 1 ? '' : 's');
    }
    var opts = D.LESSONS.map(function (l) { return '<option value="' + l.id + '"' + (l.id === lesson.id ? ' selected' : '') + '>' + l.id + '. ' + esc(l.title) + (lessonDone(l) ? ' ✓' : '') + '</option>'; }).join('');
    var pills = lesson.steps.map(function (s, i) { return '<button class="pill ' + (i === sidx ? 'on' : (i < sidx ? 'past ' : '') + (done()[lesson.id + ':' + i] ? 'done' : '')) + '" data-s="' + i + '">' + (i + 1) + '. ' + esc(s.title) + '</button>'; }).join('');
    var rsHtml = '';
    if (res && !res.error) rsHtml = '<div class="rs">' + res.rows.slice(0, 5).map(function (r) { return '<div class="row">' + res.columns.map(function (c) { return '<span>' + cell(r[c]) + '</span>'; }).join('') + '</div>'; }).join('') + '<div class="cnt">' + res.rows.length + ' row' + (res.rows.length === 1 ? '' : 's') + (res.rows.length > 5 ? ' (first 5 shown)' : '') + '</div></div>';
    else if (res && res.error) rsHtml = '<div class="err">' + esc(res.error) + '</div>';
    else rsHtml = '<div class="empty" style="padding:10px">' + (st.sql && st.run === false ? 'Waiting for the database…' : 'No query in this step.') + '</div>';
    var traceHtml = (res && !res.error && st.sql && !st.stale && res.trace) ? '<div class="box"><div class="lab"><span>How it ran</span><span>rows left after each stage</span></div>' + renderTrace(res) + '</div>' : '';

    var prevView = snapshot(view);
    var key = lesson.id * 100 + sidx, dir = lastKey === null ? 'in' : (key >= lastKey ? 'next' : 'back');
    var pct = Math.round((sidx + 1) / lesson.steps.length * 100), from = lastLesson === lesson.id ? lastPct : 0;
    lastKey = key; lastLesson = lesson.id; lastPct = pct;
    view.className = dir === 'in' || !prevView ? 'v-in' : 'v-flip';
    view.innerHTML = '<div class="learn-head"><select id="lsel" aria-label="Choose lesson">' + opts + '</select><span class="chip">' + esc(lesson.group) + '</span><span style="color:var(--muted)">' + esc(lesson.blurb) + '</span></div>' +
      '<div class="stepbar" aria-hidden="true"><i style="--from:' + from + '%;--to:' + pct + '%"></i></div>' +
      '<div class="learn-grid"><div><div class="stage">' +
      '<section class="pane"><h4>Database <em>' + esc(names.join(', ')) + '</em></h4><div class="body">' + renderTables(dbNow, tableRes, names, prevSnap, false) + '</div>' + callout(dbTip) + '</section>' +
      '<section class="pane"><h4>Query result <em>' + (res && !res.error ? res.rows.length + ' rows' : '—') + '</em></h4><div class="body">' + (st.sql && st.run === false ? '<div class="empty">The query is on its way…</div>' : renderResult(res)) + '</div></section>' +
      '<section class="pane"><h4>App <em>browser</em></h4><div class="body" style="padding:8px">' + renderApp(st.app, res, st, snapRes) + '</div>' + callout(appTip) + '</section>' +
      '<div class="flow"><span class="dot" id="dot"></span></div></div>' +
      '<div class="steps">' + pills + '</div></div>' +
      '<aside class="side"><div class="box"><div class="lab"><span>Step ' + (sidx + 1) + ' / ' + lesson.steps.length + '</span><span>' + esc(lesson.title) + '</span></div><h3>' + esc(st.title) + '</h3><p>' + fmt(st.text) + '</p>' + (window.QLSound && QLSound.canSpeak ? '<div class="listen-row"><button class="btn ghost listen" id="listen" aria-label="Read this step aloud">🔊 Listen</button><select id="vsel" class="vsel" aria-label="Choose voice" title="Choose voice"></select></div>' : '') +
      '<div class="nav"><button class="btn ghost" id="prev"' + (sidx === 0 && lesson.id === 1 ? ' disabled' : '') + '>← Back</button><button class="btn" id="next">' + (sidx === lesson.steps.length - 1 ? (lesson.id === D.LESSONS.length ? 'Try challenges →' : 'Next lesson →') : 'Next step →') + '</button></div></div>' +
      '<div class="box"><div class="lab"><span>Result set</span></div>' + rsHtml + '</div>' +
      (st.sql ? '<div class="box"><div class="lab"><span>SQL</span><a href="#/practice" data-try="' + esc(st.sql) + '" id="try">Try it →</a></div><pre class="sql">' + sqlHtml(st.sql) + '</pre></div>' : '') +
      traceHtml + '</aside></div>';

    if (window.QLSound) QLSound.play(res && res.error ? 'err' : 'step');
    var vs = $('#vsel');
    function fillVoices() {
      if (!vs) return; var list = QLSound.voices(), cur = QLSound.savedVoice();
      vs.innerHTML = '<option value="">Auto (female voice preferred)</option>' + list.map(function (v) { return '<option value="' + esc(v.name) + '"' + (v.name === cur ? ' selected' : '') + '>' + esc(v.name) + ' (' + esc(v.lang) + ')</option>'; }).join('');
    }
    if (vs) { fillVoices(); try { window.speechSynthesis.onvoiceschanged = fillVoices; } catch (e) {} vs.onchange = function () { QLSound.setVoice(vs.value); QLSound.stop(); }; }
    var lb = $('#listen');
    if (lb) lb.onclick = function () {
      if (QLSound.speaking()) { QLSound.stop(); lb.classList.remove('speaking'); lb.textContent = '🔊 Listen'; return; }
      var plain = st.title + '. ' + st.text.replace(/`/g, '').replace(/\*\*/g, '');
      lb.classList.add('speaking'); lb.textContent = '⏹ Stop';
      QLSound.speak(plain, function () { lb.classList.remove('speaking'); lb.textContent = '🔊 Listen'; });
    };
    $('#lsel').onchange = function () { location.hash = '#/learn/' + this.value; };
    view.querySelectorAll('.pill').forEach(function (b) { b.onclick = function () { var t = +b.dataset.s; goTo('#/learn/' + lesson.id + '/' + (t + 1)); }; });
    $('#prev').onclick = function () {
      if (sidx > 0) goTo('#/learn/' + lesson.id + '/' + sidx);
      else { var pl = D.LESSONS[lesson.id - 2]; goTo('#/learn/' + pl.id + '/' + pl.steps.length); }
    };
    $('#next').onclick = function () {
      if (sidx < lesson.steps.length - 1) goTo('#/learn/' + lesson.id + '/' + (sidx + 2));
      else if (lesson.id < D.LESSONS.length) goTo('#/learn/' + (lesson.id + 1));
      else { if (window.QLSound) QLSound.play('done'); goTo('#/challenges'); }
    };
    var nb = $('#next'); if (nb) { nb.innerHTML = nb.textContent.replace('→', '<span class="arr">→</span>'); nb.classList.add('next'); }
    countUps(view);
    flip(view, prevView);
    var tr = $('#try'); if (tr) tr.onclick = function () { store.set('draft', st.sql); };
    var rf = $('#refresh');
    if (rf) rf.onclick = function () { if (sidx < lesson.steps.length - 1) goTo('#/learn/' + lesson.id + '/' + (sidx + 2)); };
    var dot = $('#dot');
    if (dot && st.sql && matchMedia('(min-width:1101px)').matches) { dot.className = 'dot ' + (st.kind === 'query' || st.kind === 'concept' ? 'go-r' : 'go-l'); }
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
  function route() {
    if (window.QLSound) QLSound.stop();
    if (!/^#\/learn/.test(location.hash) && location.hash !== '') { lastKey = null; view.className = 'v-page'; }
    var p = (location.hash || '#/learn/1').replace(/^#\/?/, '').split('/');
    var tab = p[0] || 'learn';
    document.querySelectorAll('#tabs a').forEach(function (a) { a.classList.toggle('on', a.dataset.tab === tab); });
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
