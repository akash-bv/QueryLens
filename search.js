/* QueryLens command palette (Cmd/Ctrl + K). Searches lessons, steps, cheatsheet, challenges and pages. All local. */
(function () {
  'use strict';
  var D = window.QLData; if (!D) return;
  function get(k, d) { try { var v = localStorage.getItem('ql-' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function plain(s) { return String(s || '').replace(/`/g, '').replace(/\*\*/g, '').replace(/\s+/g, ' '); }
  var isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  var ICON = { lesson: '<path d="M7 3h7l5 5v13H7z M14 3v5h5" />', step: '<path d="M5 12h14M13 6l6 6-6 6" />', cheat: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />', chal: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" />', page: '<path d="M4 5h16v14H4z M4 10h16" />' };
  function ico(t) { return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICON[t] + '</svg>'; }
  var CHECK = '<svg class="ok" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><path d="M8 12.4l2.8 2.8L16 9.6"/></svg>';

  function lessonDone(l, d) { return l.steps.every(function (_, i) { return d[l.id + ':' + i]; }); }
  function index() {
    var it = [], d = get('done', {}), cd = get('chal', {});
    D.LESSONS.forEach(function (l) {
      it.push({ t: 'lesson', id: l.id, title: l.title, sub: l.blurb, group: l.group, href: '#/learn/' + l.id, meta: l.steps.length + ' steps', done: lessonDone(l, d), hay: '' });
      l.steps.forEach(function (s, i) {
        it.push({ t: 'step', title: s.title, sub: l.title + ' · step ' + (i + 1), href: '#/learn/' + l.id + '/' + (i + 1), done: !!d[l.id + ':' + i], hay: plain(s.text) + ' ' + plain(s.sql) });
      });
    });
    D.CHEATS.forEach(function (c) { it.push({ t: 'cheat', title: c.t, sub: c.d, href: '#/cheatsheet', hay: plain(c.c) }); });
    D.CHALLENGES.forEach(function (c) { it.push({ t: 'chal', title: 'Challenge ' + c.id + ': ' + c.title, sub: c.level + ' · ' + plain(c.ask), href: '#/challenges', done: !!cd[c.id], hay: '' }); });
    [['Practice', 'Run your own queries on all three tables', '#/practice'], ['Challenges', 'Solve questions and get them checked automatically', '#/challenges'], ['Cheatsheet', 'Quick reference for every clause', '#/cheatsheet'], ['Progress', 'See what you have finished', '#/progress']]
      .forEach(function (p) { it.push({ t: 'page', title: p[0], sub: p[1], href: p[2], hay: '' }); });
    return it;
  }
  function score(it, toks) {
    var t = it.title.toLowerCase(), s = it.sub.toLowerCase(), h = (it.hay || '').toLowerCase(), sc = 0;
    for (var i = 0; i < toks.length; i++) {
      var k = toks[i], a = 0;
      if (t.indexOf(k) === 0) a = 6; else if (t.indexOf(k) > -1) a = 4; else if (s.indexOf(k) > -1) a = 2; else if (h.indexOf(k) > -1) a = 1;
      if (!a) return 0; sc += a;
    }
    return sc + (it.t === 'lesson' ? 1 : 0);
  }
  function mark(text, toks) {
    var out = esc(text);
    toks.forEach(function (k) { if (!k) return; var re = new RegExp('(' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'); out = out.replace(re, function (m) { return '<mark>' + m + '</mark>'; }); });
    return out;
  }

  var root, input, list, items = [], sel = 0, open = false, rows = [];
  function build() {
    root = document.createElement('div'); root.className = 'cmdk'; root.hidden = true;
    root.innerHTML = '<div class="cmdk-back" data-close></div><div class="cmdk-box" role="dialog" aria-modal="true" aria-label="Search QueryLens">' +
      '<div class="cmdk-in"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/></svg>' +
      '<input id="cmdk-input" type="text" placeholder="Search lessons, clauses, concepts..." autocomplete="off" spellcheck="false" aria-label="Search"><kbd data-close>esc</kbd></div>' +
      '<div class="cmdk-list" id="cmdk-list" role="listbox"></div>' +
      '<div class="cmdk-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>esc</kbd> close</span><span class="grow"></span><span id="cmdk-count"></span></div></div>';
    document.body.appendChild(root);
    input = root.querySelector('#cmdk-input'); list = root.querySelector('#cmdk-list');
    root.addEventListener('click', function (e) { if (e.target.hasAttribute && e.target.hasAttribute('data-close')) close(); });
    input.addEventListener('input', function () { render(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter') { e.preventDefault(); go(sel); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'Tab') { e.preventDefault(); }
    });
  }
  function rowHtml(it, toks, i, recent) {
    var right = it.t === 'lesson' && !it.done ? '<span class="meta">' + it.meta + '</span>' : (it.done ? CHECK : '');
    var chip = recent && it.group ? '<span class="grp">' + esc(it.group) + '</span>' : '';
    return '<div class="cmdk-row" role="option" data-i="' + i + '"><span class="ico ' + it.t + '">' + ico(it.t) + '</span><span class="tx"><b>' + mark(it.title, toks) + chip + '</b><small>' + mark(it.sub, toks) + '</small></span><span class="rt">' + right + '<kbd class="enter">↵</kbd></span></div>';
  }
  var LABEL = { lesson: 'Lessons', step: 'Steps', cheat: 'Cheatsheet', chal: 'Challenges', page: 'Pages' };
  function render() {
    var q = input.value.trim().toLowerCase(), toks = q.split(/\s+/).filter(Boolean), all = index(), html = '', n = 0; rows = [];
    function sec(label, right) { html += '<div class="cmdk-sec"><span>' + label + '</span><span>' + (right || '') + '</span></div>'; }
    if (!toks.length) {
      var rec = get('recent', []), d = get('done', {}), shown = 0;
      var rl = [];
      rec.forEach(function (r) {
        var l = D.LESSONS.filter(function (x) { return x.id === r.l; })[0]; if (!l) return;
        var s = l.steps[r.s]; if (!s) return;
        rl.push({ t: 'lesson', title: l.title, sub: 'Continue at step ' + (r.s + 1) + ': ' + s.title, group: l.group, href: '#/learn/' + l.id + '/' + (r.s + 1), meta: l.steps.length + ' steps', done: lessonDone(l, d) });
      });
      if (rl.length) { sec('Recent', rl.length); rl.forEach(function (it) { rows.push(it); html += rowHtml(it, [], n++, true); }); }
      var groups = []; D.LESSONS.forEach(function (l) { if (groups.indexOf(l.group) < 0) groups.push(l.group); });
      groups.forEach(function (g) {
        var ls = D.LESSONS.filter(function (l) { return l.group === g; }), dn = ls.filter(function (l) { return lessonDone(l, d); }).length;
        sec(esc(g), dn + '/' + ls.length + ' done');
        ls.forEach(function (l) { var it = { t: 'lesson', title: l.title, sub: l.blurb, href: '#/learn/' + l.id, meta: l.steps.length + ' steps', done: lessonDone(l, d) }; rows.push(it); html += rowHtml(it, [], n++, false); });
      });
      root.querySelector('#cmdk-count').textContent = D.LESSONS.length + ' lessons · ' + D.LESSONS.reduce(function (a, l) { return a + l.steps.length; }, 0) + ' steps';
    } else {
      var sc = all.map(function (it) { return { it: it, s: score(it, toks) }; }).filter(function (x) { return x.s > 0; }).sort(function (a, b) { return b.s - a.s; });
      ['lesson', 'step', 'cheat', 'chal', 'page'].forEach(function (t) {
        var g = sc.filter(function (x) { return x.it.t === t; }).slice(0, t === 'step' ? 7 : 5);
        if (!g.length) return; sec(LABEL[t], g.length);
        g.forEach(function (x) { rows.push(x.it); html += rowHtml(x.it, toks, n++, false); });
      });
      if (!n) html = '<div class="cmdk-empty"><b>No matches for “' + esc(input.value.trim()) + '”</b><small>Try a clause like JOIN, HAVING, LIKE or a word like “sort”.</small></div>';
      root.querySelector('#cmdk-count').textContent = n + ' result' + (n === 1 ? '' : 's');
    }
    list.innerHTML = html; sel = 0; paint();
    list.querySelectorAll('.cmdk-row').forEach(function (r) {
      r.onmousemove = function () { var i = +r.dataset.i; if (i !== sel) { sel = i; paint(true); } };
      r.onclick = function () { go(+r.dataset.i); };
    });
  }
  function paint(noScroll) {
    var rs = list.querySelectorAll('.cmdk-row');
    rs.forEach(function (r) { var on = +r.dataset.i === sel; r.classList.toggle('sel', on); r.setAttribute('aria-selected', on ? 'true' : 'false'); if (on && !noScroll) r.scrollIntoView({ block: 'nearest' }); });
  }
  function move(d) { if (!rows.length) return; sel = (sel + d + rows.length) % rows.length; paint(); }
  function go(i) {
    var it = rows[i]; if (!it) return; close();
    if (location.hash === it.href) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = it.href;
  }
  var lastFocus = null;
  function openP() {
    if (!root) build(); if (open) return; open = true; lastFocus = document.activeElement;
    root.hidden = false; document.body.classList.add('cmdk-lock'); input.value = ''; render();
    requestAnimationFrame(function () { root.classList.add('in'); input.focus(); });
    if (window.QLSound) QLSound.play('click');
  }
  function close() {
    if (!open) return; open = false; root.classList.remove('in'); document.body.classList.remove('cmdk-lock');
    setTimeout(function () { if (!open) root.hidden = true; }, 160);
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
  }
  document.addEventListener('keydown', function (e) {
    var k = (e.key || '').toLowerCase();
    if ((e.metaKey || e.ctrlKey) && k === 'k') { e.preventDefault(); open ? close() : openP(); return; }
    var tag = (document.activeElement && document.activeElement.tagName) || '';
    if (k === '/' && !open && !/INPUT|TEXTAREA|SELECT/.test(tag)) { e.preventDefault(); openP(); }
    else if (k === 'escape' && open) close();
  });
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.kbd-mod').forEach(function (k) { k.textContent = isMac ? '⌘' : 'Ctrl'; });
  });
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-open-search]'); if (b) openP(); });
  window.QLSearch = { open: openP, close: close };
})();
