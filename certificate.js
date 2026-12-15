/* QueryLens certificate: drawn on a canvas in the browser, exported as PNG or PDF. No libraries, no uploads. */
(function () {
  'use strict';
  var W = 1200, H = 850, SCALE = 2;
  var SERIF = 'Georgia,"Times New Roman",serif', SANS = 'Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif', MONO = 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace';

  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function spaced(c, t, x, y, sp, align) {
    var w = 0, i, ws = []; for (i = 0; i < t.length; i++) { ws[i] = c.measureText(t[i]).width; w += ws[i] + (i < t.length - 1 ? sp : 0); }
    var sx = align === 'center' ? x - w / 2 : (align === 'right' ? x - w : x), old = c.textAlign; c.textAlign = 'left';
    for (i = 0; i < t.length; i++) { c.fillText(t[i], sx, y); sx += ws[i] + sp; }
    c.textAlign = old;
  }
  function fit(c, text, font, maxW, size) { for (; size > 18; size -= 2) { c.font = font.replace('{s}', size); if (c.measureText(text).width <= maxW) break; } return size; }
  function wrap(c, text, maxW) {
    var words = text.split(' '), lines = [], line = '';
    words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (c.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; });
    if (line) lines.push(line); return lines;
  }
  function dots(c, x, y, w, h, col, step) { c.fillStyle = col; for (var i = x; i < x + w; i += step) for (var j = y; j < y + h; j += step) { c.beginPath(); c.arc(i, j, 1.3, 0, 7); c.fill(); } }

  var TEXT = 'in recognition of completing every lesson and challenge, from SELECT and WHERE to joins, grouping and NULL handling.';

  function rosette(c, o) {
    c.fillStyle = '#f4f8ff'; c.fillRect(0, 0, W, H);
    var g = c.createRadialGradient(600, 0, 0, 600, 0, 520); g.addColorStop(0, '#e0ecff'); g.addColorStop(1, 'rgba(224,236,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    rr(c, 30, 30, 1140, 790, 18); c.fillStyle = 'rgba(255,255,255,.65)'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#bcd0f5'; c.stroke();
    [[-1, 14], [1, -14]].forEach(function (r) {
      c.save(); c.translate(600 + r[0] * 24, 150); c.rotate(r[1] * Math.PI / 180); c.beginPath(); c.moveTo(-23, 0); c.lineTo(23, 0); c.lineTo(23, 92); c.lineTo(0, 74); c.lineTo(-23, 92); c.closePath();
      var gg = c.createLinearGradient(0, 0, 0, 90); gg.addColorStop(0, '#2563eb'); gg.addColorStop(1, '#1d4ed8'); c.fillStyle = gg; c.fill(); c.restore();
    });
    var rg = c.createRadialGradient(575, 90, 5, 600, 120, 75); rg.addColorStop(0, '#3b82f6'); rg.addColorStop(.65, '#1d4ed8'); rg.addColorStop(1, '#1e40af');
    c.beginPath(); c.arc(600, 118, 78, 0, 7); c.strokeStyle = '#93b4ef'; c.lineWidth = 3; c.stroke();
    c.beginPath(); c.arc(600, 118, 72, 0, 7); c.fillStyle = '#fff'; c.fill(); c.beginPath(); c.arc(600, 118, 68, 0, 7); c.fillStyle = rg; c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '800 13px ' + SANS; spaced(c, 'SQL', 600, 92, 2, 'center');
    c.font = '800 40px ' + SANS; c.fillText('100', 600, 134); c.font = '800 13px ' + SANS; c.fillText('%', 600, 154);
    c.fillStyle = '#1b2a4a'; c.font = '400 54px ' + SERIF; c.fillText('Certificate of Achievement', 600, 300);
    c.fillStyle = '#2563eb'; c.font = '700 14px ' + SANS; spaced(c, 'QUERYLENS INTERACTIVE SQL', 600, 332, 5, 'center');
    c.fillStyle = '#51608a'; c.font = 'italic 21px ' + SERIF; c.fillText('Presented to', 600, 395);
    var s = fit(c, o.name, 'italic {s}px ' + SERIF, 820, 58); c.fillStyle = '#1d4ed8'; c.font = 'italic ' + s + 'px ' + SERIF; c.fillText(o.name, 600, 468);
    c.fillStyle = '#33415f'; c.font = '19px ' + SERIF; wrap(c, TEXT, 720).forEach(function (l, i) { c.fillText(l, 600, 525 + i * 30); });
    footer(c, o, { dark: false, serif: true, x0: 110, x1: 1090, y: 740 });
  }
  function footer(c, o, p) {
    var ink = p.dark ? '#e6eeff' : '#1b2a4a', mut = p.dark ? '#8fa3cc' : '#51608a', line = p.dark ? 'rgba(143,163,204,.5)' : '#1b2a4a';
    c.textAlign = 'left'; c.font = '13px ' + SANS; c.fillStyle = mut; c.fillText('Date', p.x0, p.y);
    c.strokeStyle = line; c.lineWidth = 1; c.beginPath(); c.moveTo(p.x0, p.y + 10); c.lineTo(p.x0 + 210, p.y + 10); c.stroke();
    c.fillStyle = ink; c.font = 'italic 26px ' + SERIF; c.fillText(o.date, p.x0, p.y + 42);
    c.textAlign = 'right'; c.font = '13px ' + SANS; c.fillStyle = mut; c.fillText('Course creator', p.x1, p.y);
    c.beginPath(); c.moveTo(p.x1 - 210, p.y + 10); c.lineTo(p.x1, p.y + 10); c.stroke();
    c.fillStyle = ink; c.font = 'italic 26px ' + SERIF; c.fillText(o.creator, p.x1, p.y + 42);
  }

  function modern(c, o) {
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
    var g = c.createLinearGradient(0, 0, 300, H); g.addColorStop(0, '#1d4ed8'); g.addColorStop(.55, '#2563eb'); g.addColorStop(1, '#4f46e5'); c.fillStyle = g; c.fillRect(0, 0, 300, H);
    dots(c, 10, 10, 290, H, 'rgba(255,255,255,.18)', 20);
    rr(c, 36, 56, 38, 38, 11); c.fillStyle = 'rgba(255,255,255,.22)'; c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); c.arc(53, 73, 7, 0, 7); c.stroke(); c.beginPath(); c.moveTo(58, 78); c.lineTo(65, 85); c.stroke();
    c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = '800 22px ' + SANS; c.fillText('QueryLens', 84, 82);
    c.font = '13px ' + SANS; c.globalAlpha = .85; spaced(c, 'COURSE COMPLETED', 36, 402, 2, 'left'); c.globalAlpha = 1;
    c.font = '800 96px ' + SANS; c.fillText('100', 32, 498); c.font = '800 34px ' + SANS; c.fillText('%', 214, 498);
    c.font = '15px ' + SANS; c.globalAlpha = .9; c.fillText('10 lessons · 42 steps', 36, 538); c.fillText('12 challenges', 36, 560); c.globalAlpha = 1;
    c.fillStyle = '#2563eb'; c.font = '700 14px ' + SANS; spaced(c, 'CERTIFICATE OF COMPLETION', 380, 98, 3, 'left');
    c.fillStyle = '#0f1b33'; c.font = '800 58px ' + SANS; c.fillText('SQL Fundamentals', 378, 170); c.fillText('with QueryLens', 378, 232);
    c.fillStyle = '#5b6b88'; c.font = '18px ' + SANS; c.fillText('Awarded to', 380, 285);
    var s = fit(c, o.name, '800 {s}px ' + SANS, 720, 54); c.font = '800 ' + s + 'px ' + SANS; var nw = c.measureText(o.name).width;
    var gg = c.createLinearGradient(380, 0, 380 + nw, 0); gg.addColorStop(0, '#1d4ed8'); gg.addColorStop(1, '#4f46e5'); c.fillStyle = gg; c.fillText(o.name, 380, 350);
    c.fillStyle = '#33415f'; c.font = '19px ' + SANS; wrap(c, 'for completing every lesson and solving all 12 hands-on challenges, including joins, grouping with HAVING and NULL handling.', 660).forEach(function (l, i) { c.fillText(l, 380, 398 + i * 30); });
    var x = 380; ['SELECT', 'WHERE', 'GROUP BY', 'JOIN', 'HAVING'].forEach(function (t) {
      c.font = '700 14px ' + SANS; var w = c.measureText(t).width + 28; rr(c, x, 456, w, 34, 17); c.fillStyle = '#eff6ff'; c.fill(); c.strokeStyle = '#dbeafe'; c.lineWidth = 1; c.stroke(); c.fillStyle = '#1d4ed8'; c.fillText(t, x + 14, 478); x += w + 10;
    });
    c.fillStyle = '#5b6b88'; c.font = '13px ' + SANS; c.fillText(o.date, 380, 730);
    c.strokeStyle = '#cbd5e8'; c.beginPath(); c.moveTo(380, 740); c.lineTo(600, 740); c.stroke();
    c.fillStyle = '#0f1b33'; c.font = 'italic 28px ' + SERIF; c.fillText(o.creator, 380, 776); c.fillStyle = '#5b6b88'; c.font = '13px ' + SANS; c.fillText('Course creator', 380, 796);
  }

  function sql(c, o) {
    var g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#eaf1ff'); g.addColorStop(1, '#f6f9ff'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.save(); c.shadowColor = 'rgba(29,78,216,.28)'; c.shadowBlur = 50; c.shadowOffsetY = 24; rr(c, 60, 60, 1080, 730, 22); c.fillStyle = '#0b1b3d'; c.fill(); c.restore();
    c.save(); rr(c, 60, 60, 1080, 730, 22); c.clip(); c.fillStyle = '#0a1634'; c.fillRect(60, 60, 1080, 48); c.fillStyle = '#1f3166'; c.fillRect(60, 108, 1080, 1); c.restore();
    [['#ff5f57', 82], ['#febc2e', 103], ['#28c840', 124]].forEach(function (d) { c.beginPath(); c.arc(d[1], 84, 6.5, 0, 7); c.fillStyle = d[0]; c.fill(); });
    c.textAlign = 'left'; c.fillStyle = '#8fa3cc'; c.font = '14px ' + MONO; c.fillText('querylens.sql', 159, 89);
    var nm = o.name.replace(/'/g, "''"); c.font = '25px ' + MONO;
    function line(y, parts) { var x = 114; parts.forEach(function (p) { c.fillStyle = p[1]; c.font = (p[2] ? '700 ' : '') + '25px ' + MONO; c.fillText(p[0], x, y); x += c.measureText(p[0]).width; }); }
    var K = '#60a5fa', T = '#dbeafe', S = '#7dd3a0', C = '#5f77a8';
    line(178, [['-- certificate of completion', C]]);
    line(222, [['SELECT', K, 1], [' learner, lessons_done, challenges_solved, status', T]]);
    line(266, [['FROM', K, 1], [' querylens', T]]);
    var wx = "'" + nm + "'"; c.font = '25px ' + MONO; var maxq = 1090 - 114 - c.measureText('WHERE learner = ;').width; if (c.measureText(wx).width > maxq) { while (wx.length > 6 && c.measureText(wx + "…'").width > maxq) wx = wx.slice(0, -1); wx += "…'"; }
    line(310, [['WHERE', K, 1], [' learner = ', T], [wx, S], [';', T]]);
    c.font = '600 15px ' + MONO; c.fillStyle = '#8fa3cc'; [['LEARNER', 132], ['LESSONS', 420], ['CHALLENGES', 612], ['STATUS', 830]].forEach(function (h) { spaced(c, h[0], h[1], 378, 1, 'left'); });
    c.fillStyle = '#1f3166'; c.fillRect(114, 392, 972, 1);
    rr(c, 114, 404, 972, 56, 12); c.fillStyle = '#102553'; c.fill();
    c.fillStyle = '#dbeafe'; c.font = '20px ' + MONO; var sh = o.name; while (sh.length > 3 && c.measureText(sh).width > 270) sh = sh.slice(0, -1); if (sh !== o.name) sh += '…';
    c.fillText(sh, 132, 440); c.fillText('10 / 10', 420, 440); c.fillText('12 / 12', 612, 440);
    rr(c, 830, 418, 150, 30, 15); c.fillStyle = 'rgba(34,197,94,.18)'; c.fill(); c.strokeStyle = 'rgba(74,222,128,.45)'; c.lineWidth = 1; c.stroke();
    c.fillStyle = '#4ade80'; c.font = '700 15px ' + MONO; c.textAlign = 'center'; c.fillText('COMPLETED ✓', 905, 439); c.textAlign = 'left';
    c.fillStyle = '#fff'; c.font = '800 44px ' + SANS; c.fillText('Certificate of Completion', 114, 548);
    var gg = c.createLinearGradient(114, 0, 700, 0); gg.addColorStop(0, '#60a5fa'); gg.addColorStop(1, '#a5b4fc'); c.fillStyle = gg; c.fillText('SQL Fundamentals · 100%', 114, 606);
    c.fillStyle = '#8fa3cc'; c.font = '14px ' + SANS; c.fillText('Issued ' + o.date, 114, 752); c.textAlign = 'right'; c.fillText('Course creator: ' + o.creator, 1086, 752);
  }

  var TEMPLATES = { rosette: { label: 'Rosette', draw: rosette }, sql: { label: 'SQL Query', draw: sql }, modern: { label: 'Modern', draw: modern } };

  function render(canvas, o) {
    canvas.width = W * SCALE; canvas.height = H * SCALE; var c = canvas.getContext('2d'); c.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.lineCap = 'butt'; c.globalAlpha = 1;
    (TEMPLATES[o.template] || TEMPLATES.rosette).draw(c, o);
  }

  /* minimal single-page PDF holding the certificate as a JPEG */
  function pdf(canvas) {
    var b64 = canvas.toDataURL('image/jpeg', 0.92).split(',')[1], bin = atob(b64), jpg = new Uint8Array(bin.length), i;
    for (i = 0; i < bin.length; i++) jpg[i] = bin.charCodeAt(i);
    var enc = new TextEncoder(), parts = [], offs = [], len = 0, PW = 842, PH = Math.round(842 * H / W * 10) / 10;
    function add(x) { var b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; }
    function obj(n, head, stream) { offs[n] = len; add(n + ' 0 obj\n' + head + '\n'); if (stream) { add('stream\n'); add(stream); add('\nendstream\n'); } add('endobj\n'); }
    var content = 'q ' + PW + ' 0 0 ' + PH + ' 0 0 cm /Im0 Do Q';
    add('%PDF-1.4\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH + '] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
    obj(4, '<< /Type /XObject /Subtype /Image /Width ' + canvas.width + ' /Height ' + canvas.height + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>', jpg);
    obj(5, '<< /Length ' + content.length + ' >>', content);
    var xref = len, x = 'xref\n0 6\n0000000000 65535 f \n'; for (i = 1; i <= 5; i++) x += ('0000000000' + offs[i]).slice(-10) + ' 00000 n \n';
    add(x + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
    return new Blob(parts, { type: 'application/pdf' });
  }
  function save(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  function png(canvas, name) { canvas.toBlob(function (b) { save(b, name); }, 'image/png'); }

  function today() { return new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); }
  window.QLCert = { render: render, pdf: pdf, png: png, save: save, today: today, TEMPLATES: TEMPLATES };
})();
