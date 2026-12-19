/* QueryLens mini SQL engine (v2). A small, readable subset of SQL that runs fully in the browser.

   Supported:
     SELECT [DISTINCT] items FROM table [alias]
       [INNER | LEFT] JOIN table [alias] ON condition   (repeatable)
       [WHERE cond] [GROUP BY expr, ...] [HAVING cond]
       [ORDER BY expr [ASC|DESC], ...] [LIMIT n [OFFSET m]]
   items: * | alias.* | expression [AS name]
   expressions: columns, numbers, 'text', NULL, + - * /, ( ), COUNT/SUM/AVG/MIN/MAX (COUNT(DISTINCT x) too)
   conditions: = != <> < > <= >=   LIKE   IN (...)   BETWEEN a AND b   IS [NOT] NULL   NOT   AND   OR   ( )

   How a query runs (the same order the "How it ran" panel shows):
     FROM -> JOIN -> WHERE -> GROUP BY -> HAVING -> SELECT -> DISTINCT -> ORDER BY -> LIMIT
*/
(function (root) {
  'use strict';

  var RESERVED = ['SELECT', 'DISTINCT', 'FROM', 'WHERE', 'GROUP', 'BY', 'HAVING', 'ORDER', 'LIMIT', 'OFFSET', 'JOIN', 'INNER', 'LEFT', 'OUTER', 'ON', 'AS', 'AND', 'OR', 'NOT', 'IN', 'LIKE', 'BETWEEN', 'IS', 'NULL', 'ASC', 'DESC'];
  var AGG = ['COUNT', 'SUM', 'AVG', 'MIN', 'MAX'];
  var CMP = ['=', '!=', '<>', '<', '>', '<=', '>='];
  function isReserved(w) { return RESERVED.indexOf(String(w).toUpperCase()) >= 0; }

  /* ---------- 1. tokenizer: text -> list of tokens ---------- */
  function tokenize(sql) {
    var t = [], i = 0, s = sql.replace(/--[^\n]*/g, ' ');
    while (i < s.length) {
      var c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === "'") {
        var j = i + 1, str = '';
        while (j < s.length && !(s[j] === "'" && s[j + 1] !== "'")) { if (s[j] === "'" && s[j + 1] === "'") { str += "'"; j += 2; } else { str += s[j++]; } }
        if (j >= s.length) throw new Error("Text value is missing its closing quote (').");
        t.push({ k: 'str', v: str }); i = j + 1; continue;
      }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(s[i + 1] || ''))) {
        var m = /^[0-9]*\.?[0-9]+/.exec(s.slice(i)); t.push({ k: 'num', v: parseFloat(m[0]) }); i += m[0].length; continue;
      }
      if (/[A-Za-z_]/.test(c)) {
        var w = /^[A-Za-z_][A-Za-z0-9_]*(?:\.(?:[A-Za-z_][A-Za-z0-9_]*|\*))?/.exec(s.slice(i))[0]; t.push({ k: 'id', v: w }); i += w.length; continue;
      }
      var two = s.substr(i, 2);
      if (['<=', '>=', '<>', '!='].indexOf(two) >= 0) { t.push({ k: 'op', v: two }); i += 2; continue; }
      if ('=<>(),*;+-/'.indexOf(c) >= 0) { t.push({ k: 'op', v: c }); i++; continue; }
      throw new Error('Unexpected character "' + c + '".');
    }
    return t;
  }

  function kw(tok, word) { return !!tok && tok.k === 'id' && tok.v.toUpperCase() === word; }
  function show(tok) { return tok ? '"' + tok.v + '"' : 'the end of the query'; }

  /* ---------- 2. parser: tokens -> a tree (AST) ---------- */
  function parse(sql) {
    var t = tokenize(sql), p = 0;
    function peek() { return t[p]; }
    function next() { return t[p++]; }
    function isKw(w) { return kw(peek(), w); }
    function eatKw(w) { if (isKw(w)) { p++; return true; } return false; }
    function needKw(w, hint) { if (!eatKw(w)) throw new Error('Expected ' + w + ' but found ' + show(peek()) + '.' + (hint || '')); }
    function isOp(o) { return !!peek() && peek().k === 'op' && peek().v === o; }
    function needOp(o) { if (!isOp(o)) throw new Error('Expected "' + o + '" but found ' + show(peek()) + '.'); p++; }

    /* arithmetic: + - then * / then unary then atom */
    function parseAdd() {
      var l = parseMul();
      while (isOp('+') || isOp('-')) { var o = next().v; l = { t: 'bin', op: o, l: l, r: parseMul() }; }
      return l;
    }
    function parseMul() {
      var l = parseUnary();
      while (isOp('*') || isOp('/')) { var o = next().v; l = { t: 'bin', op: o, l: l, r: parseUnary() }; }
      return l;
    }
    function parseUnary() { if (isOp('-')) { next(); return { t: 'neg', e: parseUnary() }; } return parseAtom(); }
    function parseAtom() {
      var x = peek();
      if (!x) throw new Error('A value is missing at the end of the query.');
      if (x.k === 'num') { next(); return { t: 'num', v: x.v }; }
      if (x.k === 'str') { next(); return { t: 'str', v: x.v }; }
      if (isOp('(')) { next(); var e = parseAdd(); needOp(')'); return e; }
      if (x.k === 'id') {
        var up = x.v.toUpperCase();
        if (up === 'NULL') { next(); return { t: 'null' }; }
        if (AGG.indexOf(up) >= 0 && t[p + 1] && t[p + 1].k === 'op' && t[p + 1].v === '(') {
          next(); next();
          var dist = eatKw('DISTINCT'), arg = null;
          if (isOp('*')) { if (up !== 'COUNT') throw new Error(up + '(*) is not allowed. Only COUNT(*) works with a star.'); next(); }
          else arg = parseAdd();
          needOp(')');
          return { t: 'agg', f: up, arg: arg, distinct: dist };
        }
        if (isReserved(x.v)) throw new Error('Expected a column or a value but found ' + x.v.toUpperCase() + '.');
        next();
        var dot = x.v.indexOf('.');
        if (dot >= 0) return { t: 'col', q: x.v.slice(0, dot), n: x.v.slice(dot + 1) };
        return { t: 'col', q: null, n: x.v };
      }
      throw new Error('Unexpected ' + show(x) + '.');
    }

    /* conditions: OR, then AND, then NOT, then one test */
    function parseOr() { var l = parseAnd(); while (eatKw('OR')) l = { t: 'or', l: l, r: parseAnd() }; return l; }
    function parseAnd() { var l = parseNot(); while (eatKw('AND')) l = { t: 'and', l: l, r: parseNot() }; return l; }
    function parseNot() { if (isKw('NOT') && !(kw(t[p + 1], 'LIKE') || kw(t[p + 1], 'IN') || kw(t[p + 1], 'BETWEEN'))) { next(); return { t: 'not', e: parseNot() }; } return parsePred(); }
    function parsePred() {
      var firstErr = null;
      if (isOp('(')) {
        var save = p;
        try { next(); var g = parseOr(); needOp(')'); return g; } catch (err) { firstErr = err; p = save; }
      }
      try {
        var l = parseAdd(), neg = false;
        if (eatKw('IS')) { var n = eatKw('NOT'); needKw('NULL'); return { t: 'isnull', e: l, neg: n }; }
        if (isKw('NOT')) { next(); neg = true; }
        if (eatKw('LIKE')) return { t: 'like', l: l, r: parseAdd(), neg: neg };
        if (eatKw('IN')) {
          needOp('('); var list = [parseAdd()];
          while (isOp(',')) { next(); list.push(parseAdd()); }
          needOp(')'); return { t: 'in', l: l, list: list, neg: neg };
        }
        if (eatKw('BETWEEN')) { var a = parseAdd(); needKw('AND'); var b = parseAdd(); return { t: 'between', l: l, a: a, b: b, neg: neg }; }
        var o = peek();
        if (!o || o.k !== 'op' || CMP.indexOf(o.v) < 0) throw new Error('Expected a comparison like = or > (or LIKE, IN, BETWEEN, IS NULL) after "' + label(l) + '" but found ' + show(o) + '.');
        next();
        return { t: 'cmp', op: o.v, l: l, r: parseAdd() };
      } catch (e2) { throw firstErr || e2; }
    }

    /* the statement */
    needKw('SELECT');
    var q = { distinct: false, items: [], from: null, joins: [], where: null, group: [], having: null, order: [], limit: null, offset: 0 };
    if (eatKw('DISTINCT')) q.distinct = true;
    do {
      var item;
      if (isOp('*')) { next(); item = { star: true, table: null }; }
      else if (peek() && peek().k === 'id' && /\.\*$/.test(peek().v)) { item = { star: true, table: next().v.slice(0, -2) }; }
      else {
        item = { expr: parseAdd() };
        if (eatKw('AS')) { var al = next(); if (!al || al.k !== 'id' || isReserved(al.v) || al.v.indexOf('.') >= 0) throw new Error('Expected a name after AS.'); item.alias = al.v; }
      }
      q.items.push(item);
    } while (isOp(',') && next());

    var after = peek();
    needKw('FROM', after && after.k === 'id' && !isReserved(after.v) ? ' Did you forget a comma between columns?' : '');
    function tableRef() {
      var tb = next(); if (!tb || tb.k !== 'id' || isReserved(tb.v) || tb.v.indexOf('.') >= 0) throw new Error('Expected a table name here.');
      var ref = { table: tb.v, alias: null };
      if (eatKw('AS')) { var a = next(); if (!a || a.k !== 'id') throw new Error('Expected an alias after AS.'); ref.alias = a.v; }
      else if (peek() && peek().k === 'id' && !isReserved(peek().v) && peek().v.indexOf('.') < 0) ref.alias = next().v;
      return ref;
    }
    q.from = tableRef();
    for (;;) {
      var kind = null;
      if (isKw('INNER')) { next(); needKw('JOIN'); kind = 'inner'; }
      else if (isKw('LEFT')) { next(); eatKw('OUTER'); needKw('JOIN'); kind = 'left'; }
      else if (isKw('JOIN')) { next(); kind = 'inner'; }
      if (!kind) break;
      var ref = tableRef();
      needKw('ON', ' Every JOIN needs an ON condition that says which columns match, like ON a.id = b.a_id.');
      ref.kind = kind; ref.on = parseOr();
      q.joins.push(ref);
    }
    if (eatKw('WHERE')) q.where = parseOr();
    if (eatKw('GROUP')) { needKw('BY'); do { q.group.push(parseAdd()); } while (isOp(',') && next()); }
    if (eatKw('HAVING')) q.having = parseOr();
    if (eatKw('ORDER')) {
      needKw('BY');
      do { var oe = parseAdd(), desc = false; if (eatKw('DESC')) desc = true; else eatKw('ASC'); q.order.push({ e: oe, desc: desc }); } while (isOp(',') && next());
    }
    if (eatKw('LIMIT')) {
      var n1 = next(); if (!n1 || n1.k !== 'num') throw new Error('LIMIT needs a number, like LIMIT 3.'); q.limit = n1.v;
      if (eatKw('OFFSET')) { var n2 = next(); if (!n2 || n2.k !== 'num') throw new Error('OFFSET needs a number.'); q.offset = n2.v; }
    }
    if (isOp(';')) next();
    if (p < t.length) throw new Error('Unexpected ' + show(peek()) + '. Clauses must come in this order: FROM, JOIN, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT.');
    return q;
  }

  /* ---------- helpers on the tree ---------- */
  function label(e) {
    switch (e.t) {
      case 'col': return e.n;
      case 'num': return String(e.v);
      case 'str': return "'" + e.v + "'";
      case 'null': return 'NULL';
      case 'neg': return '-' + label(e.e);
      case 'bin': return label(e.l) + ' ' + e.op + ' ' + label(e.r);
      case 'agg': return e.f.toLowerCase() + '(' + (e.distinct ? 'distinct ' : '') + (e.arg ? label(e.arg) : '*') + ')';
    }
    return '?';
  }
  function kids(e) {
    switch (e.t) {
      case 'bin': case 'or': case 'and': case 'cmp': case 'like': return [e.l, e.r];
      case 'neg': case 'not': case 'isnull': return [e.e || e.l].filter(Boolean);
      case 'in': return [e.l].concat(e.list);
      case 'between': return [e.l, e.a, e.b];
      case 'agg': return e.arg ? [e.arg] : [];
    }
    return [];
  }
  function hasAgg(e) { if (!e) return false; if (e.t === 'agg') return true; return kids(e).some(hasAgg); }
  function cmpv(a, b) {
    if (typeof a === 'string' && typeof b === 'string') { a = a.toLowerCase(); b = b.toLowerCase(); }
    return a < b ? -1 : a > b ? 1 : 0;
  }
  function like(v, pat) {
    var re = new RegExp('^' + String(pat).replace(/[.+?^${}()|[\]\\*]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$', 'i');
    return re.test(String(v));
  }
  function rnd(x) { return Math.round(x * 1e6) / 1e6; }

  /* ---------- 3. executor ---------- */
  function run(sql, db) {
    var q = parse(sql), trace = [], sources = [];

    function findKey(name) { var k = Object.keys(db).filter(function (x) { return x.toLowerCase() === String(name).toLowerCase(); })[0]; return k; }
    function addSource(ref) {
      var key = findKey(ref.table);
      if (!key) throw new Error('There is no table called "' + ref.table + '". Available tables: ' + Object.keys(db).join(', ') + '.');
      var alias = (ref.alias || key).toLowerCase();
      sources.forEach(function (s) { if (s.alias === alias) throw new Error('The name "' + alias + '" is used twice. Give each table its own alias, like FROM orders o JOIN customers c.'); });
      sources.push({ alias: alias, key: key, table: db[key] });
    }
    function findCol(table, name) { return table.columns.filter(function (c) { return c.toLowerCase() === String(name).toLowerCase(); })[0]; }

    function resolve(ref, n) {
      if (ref.q) {
        var si = -1; sources.forEach(function (s, i) { if (s.alias === ref.q.toLowerCase() && i < n) si = i; });
        if (si < 0) throw new Error('Unknown table name "' + ref.q + '" in ' + ref.q + '.' + ref.n + '. Tables in this query: ' + sources.slice(0, n).map(function (s) { return s.alias; }).join(', ') + '.');
        var col = findCol(sources[si].table, ref.n);
        if (!col) throw new Error('Column "' + ref.n + '" does not exist in ' + sources[si].key + '. Columns: ' + sources[si].table.columns.join(', ') + '.');
        return { si: si, col: col };
      }
      var hits = [];
      sources.slice(0, n).forEach(function (s, i) { var c = findCol(s.table, ref.n); if (c) hits.push({ si: i, col: c }); });
      if (!hits.length && q.items.some(function (it) { return it.alias && it.alias.toLowerCase() === String(ref.n).toLowerCase(); })) throw new Error('"' + ref.n + '" is a name you made with AS in SELECT, but SELECT runs after WHERE and HAVING, so they cannot see it yet. Repeat the full expression there instead (for example HAVING SUM(qty) > 3).');
      if (!hits.length) throw new Error('Column "' + ref.n + '" does not exist. Columns available: ' + sources.slice(0, n).map(function (s) { return s.table.columns.map(function (c) { return sources.length > 1 ? s.alias + '.' + c : c; }).join(', '); }).join(' | ') + '. If "' + ref.n + '" is meant to be text, put it in single quotes: \'' + ref.n + '\'.');
      if (hits.length > 1) throw new Error('Column "' + ref.n + '" is ambiguous: it exists in ' + hits.map(function (h) { return sources[h.si].alias; }).join(' and ') + '. Put the table name in front, like ' + sources[hits[0].si].alias + '.' + ref.n + '.');
      return hits[0];
    }

    /* evaluate an expression. env = { tuple: [row per table], rows: [tuples] | null, n: visible tables } */
    function ev(e, env) {
      switch (e.t) {
        case 'num': case 'str': return e.v;
        case 'null': return null;
        case 'col': { var r = resolve(e, env.n), row = env.tuple[r.si]; return row ? row[r.col] : null; }
        case 'neg': { var v = ev(e.e, env); return v === null ? null : -v; }
        case 'bin': {
          var a = ev(e.l, env), b = ev(e.r, env);
          if (a === null || b === null) return null;
          if (typeof a !== 'number' || typeof b !== 'number') throw new Error('Arithmetic (' + e.op + ') only works on numbers.');
          return e.op === '+' ? a + b : e.op === '-' ? a - b : e.op === '*' ? a * b : (b === 0 ? null : a / b);
        }
        case 'agg': return aggregate(e, env);
        case 'or': { var x = ev(e.l, env), y = ev(e.r, env); if (x === true || y === true) return true; if (x === null || y === null) return null; return false; }
        case 'and': { var x2 = ev(e.l, env), y2 = ev(e.r, env); if (x2 === false || y2 === false) return false; if (x2 === null || y2 === null) return null; return true; }
        case 'not': { var z = ev(e.e, env); return z === null ? null : !z; }
        case 'isnull': { var w = ev(e.e, env) === null; return e.neg ? !w : w; }
        case 'like': { var lv = ev(e.l, env), pv = ev(e.r, env); if (lv === null || pv === null) return null; var lr = like(lv, pv); return e.neg ? !lr : lr; }
        case 'between': {
          var bv = ev(e.l, env), lo = ev(e.a, env), hi = ev(e.b, env);
          if (bv === null || lo === null || hi === null) return null;
          var br = cmpv(bv, lo) >= 0 && cmpv(bv, hi) <= 0; return e.neg ? !br : br;
        }
        case 'in': {
          var iv = ev(e.l, env); if (iv === null) return null;
          var sawNull = false, found = false;
          e.list.forEach(function (it) { var x3 = ev(it, env); if (x3 === null) sawNull = true; else if (cmpv(iv, x3) === 0) found = true; });
          var res = found ? true : (sawNull ? null : false);
          return res === null ? null : (e.neg ? !res : res);
        }
        case 'cmp': {
          var l = ev(e.l, env), rr = ev(e.r, env);
          if (l === null || rr === null) return null;
          var c = cmpv(l, rr);
          switch (e.op) { case '=': return c === 0; case '!=': case '<>': return c !== 0; case '<': return c < 0; case '>': return c > 0; case '<=': return c <= 0; case '>=': return c >= 0; }
        }
      }
      throw new Error('Cannot evaluate this expression.');
    }
    function aggregate(e, env) {
      if (!env.rows) throw new Error(e.f + '() cannot be used here. Aggregates like COUNT and SUM cannot be used in WHERE or ON: use HAVING to filter groups.');
      if (e.f === 'COUNT' && !e.arg) return env.rows.length;
      var vals = env.rows.map(function (tp) { return ev(e.arg, { tuple: tp, rows: null, n: env.n }); }).filter(function (v) { return v !== null; });
      if (e.distinct) { var seen = {}; vals = vals.filter(function (v) { var k = JSON.stringify(v); if (seen[k]) return false; seen[k] = 1; return true; }); }
      if (e.f === 'COUNT') return vals.length;
      if (!vals.length) return null;
      if (e.f === 'MIN') return vals.reduce(function (m, v) { return cmpv(v, m) < 0 ? v : m; });
      if (e.f === 'MAX') return vals.reduce(function (m, v) { return cmpv(v, m) > 0 ? v : m; });
      vals.forEach(function (v) { if (typeof v !== 'number') throw new Error(e.f + '() only works on number columns.'); });
      var sum = vals.reduce(function (s, v) { return s + v; }, 0);
      return e.f === 'SUM' ? rnd(sum) : Math.round(sum / vals.length * 100) / 100;
    }
    function canon(e, n) {
      if (e.t === 'col') { var r = resolve(e, n); return 'c' + r.si + ':' + r.col; }
      if (e.t === 'num') return 'n' + e.v; if (e.t === 'str') return 's' + e.v; if (e.t === 'null') return 'null';
      if (e.t === 'agg') return 'a' + e.f + (e.distinct ? 'd' : '') + '(' + (e.arg ? canon(e.arg, n) : '*') + ')';
      return e.t + (e.op || '') + '(' + kids(e).map(function (k) { return canon(k, n); }).join(',') + ')';
    }
    function keepTrue(tuples, cond, n) { return tuples.filter(function (tp) { return ev(cond, { tuple: tp, rows: null, n: n }) === true; }); }

    /* FROM */
    addSource(q.from);
    var tuples = sources[0].table.rows.map(function (r) { return [r]; });
    trace.push({ step: 'FROM ' + sources[0].key, n: tuples.length, unit: 'rows' });

    /* JOIN */
    q.joins.forEach(function (j, ji) {
      addSource(j); var k = sources.length, right = sources[k - 1].table.rows, out = [];
      tuples.forEach(function (tp) {
        var matched = false;
        right.forEach(function (r2) {
          var cand = tp.concat([r2]);
          if (ev(j.on, { tuple: cand, rows: null, n: k }) === true) { out.push(cand); matched = true; }
        });
        if (!matched && j.kind === 'left') out.push(tp.concat([null]));
      });
      tuples = out;
      trace.push({ step: (j.kind === 'left' ? 'LEFT JOIN ' : 'INNER JOIN ') + sources[k - 1].key, n: tuples.length, unit: 'rows' });
    });
    var N = sources.length;

    /* WHERE */
    if (q.where) { tuples = keepTrue(tuples, q.where, N); trace.push({ step: 'WHERE', n: tuples.length, unit: 'rows' }); }

    /* decide: plain or grouped */
    var grouped = q.group.length > 0 || !!q.having || q.items.some(function (it) { return it.expr && hasAgg(it.expr); }) || q.order.some(function (o) { return hasAgg(o.e); });

    /* build the output columns */
    var specs = [];
    q.items.forEach(function (it) {
      if (it.star) {
        if (grouped) throw new Error('You cannot mix * with GROUP BY, HAVING or COUNT/SUM/AVG. List the columns you want.');
        sources.forEach(function (s, si) {
          if (it.table && s.alias !== it.table.toLowerCase()) return;
          s.table.columns.forEach(function (c) { specs.push({ label: c, star: { si: si, col: c } }); });
        });
        if (it.table && !specs.length) throw new Error('Unknown table name "' + it.table + '" before .*');
      } else specs.push({ label: it.alias || label(it.expr), expr: it.expr });
    });
    var keys = [];
    specs.forEach(function (s) { var k = s.label, i = 2; while (keys.indexOf(k) >= 0) k = s.label + '_' + (i++); keys.push(k); });

    var recs = [];
    if (grouped) {
      var gset = {};
      q.group.forEach(function (g) { if (hasAgg(g)) throw new Error('GROUP BY cannot contain COUNT/SUM/AVG.'); gset[canon(g, N)] = 1; });
      function check(e) {
        if (e.t === 'agg') return;
        if (gset[canon(e, N)]) return;
        if (e.t === 'col') throw new Error('"' + e.n + '" must be in GROUP BY or be wrapped in COUNT / SUM / AVG / MIN / MAX.');
        kids(e).forEach(check);
      }
      specs.forEach(function (s) { check(s.expr); });
      if (q.having) check(q.having);
      q.order.forEach(function (o) { if (!(o.e.t === 'num' || (o.e.t === 'col' && !o.e.q && specs.some(function (s, i) { return (q.items.length && String(s.label).toLowerCase() === o.e.n.toLowerCase()); })))) check(o.e); });

      var groups = {}, order = [];
      tuples.forEach(function (tp) {
        var k = q.group.length ? JSON.stringify(q.group.map(function (g) { return ev(g, { tuple: tp, rows: null, n: N }); })) : '_';
        if (!(k in groups)) { groups[k] = []; order.push(k); }
        groups[k].push(tp);
      });
      if (!q.group.length && !order.length) { groups._ = []; order.push('_'); }
      if (q.group.length) trace.push({ step: 'GROUP BY', n: order.length, unit: 'groups' });
      else trace.push({ step: 'AGGREGATE', n: 1, unit: 'row' });
      order.forEach(function (k) {
        var g = groups[k], env = { tuple: g[0] || new Array(N).fill(null), rows: g, n: N };
        if (q.having && ev(q.having, env) !== true) return;
        recs.push({ env: env, tuples: g });
      });
      if (q.having) trace.push({ step: 'HAVING', n: recs.length, unit: 'groups' });
    } else {
      recs = tuples.map(function (tp) { return { env: { tuple: tp, rows: null, n: N }, tuples: [tp] }; });
    }

    /* SELECT */
    recs.forEach(function (r) {
      r.vals = specs.map(function (s) { return s.star ? (r.env.tuple[s.star.si] ? r.env.tuple[s.star.si][s.star.col] : null) : ev(s.expr, r.env); });
    });
    trace.push({ step: 'SELECT' + (q.distinct ? ' DISTINCT' : ''), n: recs.length, unit: grouped ? 'rows' : 'rows' });

    if (q.distinct) {
      var seenD = {};
      recs = recs.filter(function (r) { var k = JSON.stringify(r.vals); if (seenD[k]) return false; seenD[k] = 1; return true; });
      trace[trace.length - 1].n = recs.length;
    }

    /* ORDER BY */
    if (q.order.length) {
      var labelsLow = specs.map(function (s) { return String(s.label).toLowerCase(); });
      recs.forEach(function (r, idx) {
        r.i = idx;
        r.keys = q.order.map(function (o) {
          if (o.e.t === 'num' && Math.floor(o.e.v) === o.e.v) {
            if (o.e.v < 1 || o.e.v > specs.length) throw new Error('ORDER BY ' + o.e.v + ' is outside the columns (1 to ' + specs.length + ').');
            return r.vals[o.e.v - 1];
          }
          if (o.e.t === 'col' && !o.e.q) { var at = labelsLow.indexOf(o.e.n.toLowerCase()); if (at >= 0) return r.vals[at]; }
          return ev(o.e, r.env);
        });
      });
      recs.sort(function (a, b) {
        for (var i = 0; i < q.order.length; i++) {
          var x = a.keys[i], y = b.keys[i], d;
          if (x === null && y === null) d = 0; else if (x === null) d = -1; else if (y === null) d = 1; else d = cmpv(x, y);
          if (d) return q.order[i].desc ? -d : d;
        }
        return a.i - b.i;
      });
      trace.push({ step: 'ORDER BY', n: recs.length, unit: 'rows' });
    }

    /* LIMIT / OFFSET */
    if (q.limit !== null || q.offset) {
      recs = recs.slice(q.offset || 0, q.limit !== null ? (q.offset || 0) + q.limit : undefined);
      trace.push({ step: 'LIMIT' + (q.limit !== null ? ' ' + q.limit : '') + (q.offset ? ' OFFSET ' + q.offset : ''), n: recs.length, unit: 'rows' });
    }

    /* which source rows lit up (for the highlighted database panes) */
    var picked = {};
    sources.forEach(function (s) { picked[s.key] = picked[s.key] || {}; });
    recs.forEach(function (r) { r.tuples.forEach(function (tp) { tp.forEach(function (row, si) { if (row) picked[sources[si].key][row.id] = 1; }); }); });

    return {
      columns: keys,
      rows: recs.map(function (r) { var o = {}; keys.forEach(function (k, i) { o[k] = r.vals[i]; }); return o; }),
      picked: picked,
      /* for each result row, the source rows it was built from (drives the row-flight animation) */
      origins: recs.map(function (r) {
        var seen = {}, out = [];
        r.tuples.forEach(function (tp) { tp.forEach(function (row, si) { if (!row) return; var k = sources[si].key + ':' + row.id; if (!seen[k]) { seen[k] = 1; out.push({ t: sources[si].key, id: row.id }); } }); });
        return out;
      }),
      aggregated: grouped,
      trace: trace,
      tables: sources.map(function (s) { return s.key; }).filter(function (k, i, a) { return a.indexOf(k) === i; })
    };
  }

  var api = { run: run, parse: parse };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.QL = api;
})(typeof window !== 'undefined' ? window : globalThis);
