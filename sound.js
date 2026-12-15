/* QueryLens sound + voice. Sounds are generated in the browser (Web Audio), nothing is downloaded.
   Voice uses the browser's built-in speech synthesis, so the voice depends on the visitor's device. */
(function () {
  var on = false, ctx = null;
  try { on = localStorage.getItem('ql-sound') === '1'; } catch (e) {}
  function ac() {
    if (!ctx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; try { ctx = new C(); } catch (e) { return null; } }
    if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
    return ctx;
  }
  function tone(freq, start, dur, type, vol) {
    var c = ac(); if (!c) return;
    var o = c.createOscillator(), g = c.createGain(), t = c.currentTime + start;
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  var SFX = {
    click: function () { tone(660, 0, 0.06, 'triangle', 0.08); },
    run: function () { tone(440, 0, 0.07, 'triangle', 0.09); tone(660, 0.07, 0.09, 'triangle', 0.09); },
    ok: function () { tone(523.25, 0, 0.12, 'sine', 0.12); tone(783.99, 0.1, 0.18, 'sine', 0.12); },
    pass: function () { tone(523.25, 0, 0.14, 'sine', 0.13); tone(659.25, 0.12, 0.14, 'sine', 0.13); tone(783.99, 0.24, 0.14, 'sine', 0.13); tone(1046.5, 0.36, 0.3, 'sine', 0.13); },
    err: function () { tone(196, 0, 0.18, 'sawtooth', 0.07); tone(155.56, 0.14, 0.22, 'sawtooth', 0.07); },
    nope: function () { tone(330, 0, 0.12, 'square', 0.05); tone(262, 0.11, 0.18, 'square', 0.05); },
    step: function () { tone(587.33, 0, 0.05, 'sine', 0.06); },
    done: function () { [523.25, 659.25, 783.99, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(f, i * 0.09, 0.16, 'triangle', 0.12); }); }
  };
  function play(n) { if (on && SFX[n]) { try { SFX[n](); } catch (e) {} } }
  function setOn(v) {
    on = !!v; try { localStorage.setItem('ql-sound', on ? '1' : '0'); } catch (e) {}
    var b = document.getElementById('snd');
    if (b) { b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.title = on ? 'Sound effects on (click to mute)' : 'Sound effects off (click to turn on)'; }
    if (on) { ac(); SFX.ok(); }
  }
  /* voice */
  var canSpeak = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  function stop() { if (canSpeak) { try { window.speechSynthesis.cancel(); } catch (e) {} } }
  /* Browsers do not say whether a voice is male or female, so "auto" guesses from the voice name. */
  var FEMALE = /female|woman|veena|heera|neerja|samantha|karen|moira|tessa|fiona|serena|victoria|allison|ava|susan|zira|hazel|aria|jenny|libby|sonia|natasha|catherine|kate|linda|emma|nova|sara|siri|zoe|google uk english female|google us english/i;
  var MALE = /\bmale\b|rishi|ravi|prabhat|david|mark|daniel|alex|fred|oliver|aaron|guy|eric|ryan|george|james|thomas|arthur|gordon|lee|rocko|reed|ethan|liam|brian|christopher|roger|steffan|male/i;
  function englishVoices() { try { return (window.speechSynthesis.getVoices() || []).filter(function (v) { return /^en/i.test(v.lang); }); } catch (e) { return []; } }
  function score(v) {
    var n = v.name || '', sc = 0;
    if (/\bfemale\b/i.test(n)) sc += 12; else if (/\bmale\b/i.test(n)) sc -= 12;
    if (FEMALE.test(n)) sc += 10; if (MALE.test(n) && !/female/i.test(n)) sc -= 10;
    if (/^en[-_]IN/i.test(v.lang)) sc += 3; else if (/^en[-_](GB|AU|US)/i.test(v.lang)) sc += 1;
    return sc;
  }
  function voices() { return englishVoices().sort(function (a, b) { return score(b) - score(a) || (a.name < b.name ? -1 : 1); }); }
  function savedVoice() { try { return localStorage.getItem('ql-voice') || ''; } catch (e) { return ''; } }
  function setVoice(name) { try { if (name) localStorage.setItem('ql-voice', name); else localStorage.removeItem('ql-voice'); } catch (e) {} }
  function pickVoice() {
    var vs = voices(), want = savedVoice();
    if (want) { var hit = vs.filter(function (v) { return v.name === want; })[0]; if (hit) return hit; }
    return vs[0] || null;
  }
  function speak(text, onend) {
    if (!canSpeak) return false;
    stop();
    var u = new SpeechSynthesisUtterance(text);
    u.rate = 0.97; u.lang = 'en-IN';
    try { var v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; } } catch (e) {}
    u.onend = u.onerror = function () { if (onend) onend(); };
    window.speechSynthesis.speak(u);
    return true;
  }
  function speaking() { return canSpeak && window.speechSynthesis.speaking; }
  window.QLSound = { voices: voices, pickVoice: pickVoice, setVoice: setVoice, savedVoice: savedVoice, play: play, setOn: setOn, isOn: function () { return on; }, speak: speak, stop: stop, speaking: speaking, canSpeak: canSpeak };
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('snd');
    if (b) { setOn(on); if (on) { /* avoid a sound on page load */ } b.onclick = function () { setOn(!on); }; }
  });
})();
