// Procedural music bed + sound effects for the Shorts studio. No audio files: everything is synthesised with Web Audio,
// so it works offline and has no copyright problems. plan() is pure (tested); add() needs a Web Audio context.
(function (root) {
  "use strict";
  var J = root.J = root.J || {};
  var MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10];
  // style -> tempo, scale, root note (MIDI), chord loop (scale degrees), pulse (hat/kick), arp, loudness
  var PLANS = {
    funny:     { bpm: 124, scale: MAJ, root: 60, prog: [0, 4, 5, 3], pulse: true,  arp: true,  vol: 1.0 },
    adventure: { bpm: 112, scale: MAJ, root: 57, prog: [0, 5, 3, 4], pulse: true,  arp: true,  vol: 1.0 },
    pet:       { bpm: 100, scale: MAJ, root: 62, prog: [0, 3, 4, 0], pulse: false, arp: true,  vol: 0.9 },
    emotional: { bpm: 72,  scale: MIN, root: 57, prog: [0, 5, 2, 6], pulse: false, arp: false, vol: 0.85 },
    mystery:   { bpm: 64,  scale: MIN, root: 50, prog: [0, 0, 5, 4], pulse: false, arp: false, vol: 0.8 },
    scary:     { bpm: 58,  scale: MIN, root: 45, prog: [0, 1, 0, 6], pulse: false, arp: false, vol: 0.8 },
    rule:      { bpm: 96,  scale: MIN, root: 55, prog: [0, 5, 3, 6], pulse: true,  arp: true,  vol: 0.9 }
  };
  function plan(style) {
    var k = /funny/.test(style) ? "funny" : /adventure/.test(style) ? "adventure" : /pet/.test(style) ? "pet" : /emotional/.test(style) ? "emotional" : /mystery/.test(style) ? "mystery" : /scary/.test(style) ? "scary" : "rule";
    var p = PLANS[k]; return { name: k, bpm: p.bpm, scale: p.scale, root: p.root, prog: p.prog, pulse: p.pulse, arp: p.arp, vol: p.vol, beat: 60 / p.bpm };
  }
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  // chord (3 notes, MIDI) for scale degree d
  function chord(p, d) { var n = p.scale.length; function at(i) { return p.root + p.scale[i % n] + 12 * Math.floor(i / n); } return [at(d), at(d + 2), at(d + 4)]; }
  // The whole score as a list of note events [{t, dur, midi, kind}] so tests can check it without audio.
  function score(style, dur) {
    var p = plan(style), ev = [], bar = p.beat * 4, nBars = Math.ceil(dur / bar), b, i;
    for (b = 0; b < nBars; b++) {
      var c = chord(p, p.prog[b % p.prog.length]), t0 = b * bar;
      c.forEach(function (m) { ev.push({ t: t0, dur: bar * 0.98, midi: m, kind: "pad" }); });
      ev.push({ t: t0, dur: p.beat * 0.9, midi: c[0] - 24, kind: "bass" });
      ev.push({ t: t0 + p.beat * 2, dur: p.beat * 0.9, midi: c[0] - 24 + (p.scale === MAJ ? 7 : 0), kind: "bass" });
      if (p.arp) for (i = 0; i < 8; i++) ev.push({ t: t0 + i * p.beat / 2, dur: p.beat * 0.4, midi: c[i % 3] + 12, kind: "arp" });
      if (p.pulse) for (i = 0; i < 4; i++) { ev.push({ t: t0 + i * p.beat, dur: 0.12, midi: 0, kind: "kick" }); ev.push({ t: t0 + i * p.beat + p.beat / 2, dur: 0.05, midi: 0, kind: "hat" }); }
    }
    return ev.filter(function (e) { return e.t < dur; });
  }
  function noiseBuf(ac, secs) { var n = Math.floor(ac.sampleRate * secs), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0), s = 12345, i; for (i = 0; i < n; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = (s / 4294967296) * 2 - 1; } return b; }
  function add(ac, dest, timeline, dur, t0, style, opt) {
    opt = opt || {}; var p = plan(style), master = ac.createGain(); master.gain.value = (opt.level == null ? 0.5 : opt.level) * p.vol; master.connect(dest);
    var nb = noiseBuf(ac, 0.5);
    score(style, dur).forEach(function (e) {
      var at = t0 + e.t, o, g;
      if (e.kind === "kick") { o = ac.createOscillator(); g = ac.createGain(); o.type = "sine"; o.frequency.setValueAtTime(130, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.11); g.gain.setValueAtTime(0.16, at); g.gain.exponentialRampToValueAtTime(0.001, at + e.dur); o.connect(g); g.connect(master); o.start(at); o.stop(at + e.dur + 0.02); return; }
      if (e.kind === "hat") { var s = ac.createBufferSource(), h = ac.createBiquadFilter(); g = ac.createGain(); s.buffer = nb; h.type = "highpass"; h.frequency.value = 7000; g.gain.setValueAtTime(0.05, at); g.gain.exponentialRampToValueAtTime(0.001, at + e.dur); s.connect(h); h.connect(g); g.connect(master); s.start(at, 0, e.dur + 0.02); return; }
      o = ac.createOscillator(); g = ac.createGain(); o.frequency.value = hz(e.midi);
      var v = e.kind === "pad" ? 0.028 : e.kind === "bass" ? 0.11 : 0.04; o.type = e.kind === "pad" ? "sine" : e.kind === "bass" ? "triangle" : "square";
      if (e.kind === "arp") { var lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2400; o.connect(lp); lp.connect(g); } else o.connect(g);
      g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(v, at + Math.min(0.08, e.dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, at + e.dur); g.connect(master); o.start(at); o.stop(at + e.dur + 0.03);
    });
    // fade the whole bed out over the last second
    master.gain.setValueAtTime(master.gain.value, t0 + Math.max(0, dur - 1)); master.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    // sound effects: a whoosh into every cut, a pop when a scene brings in a prop
    (timeline || []).forEach(function (k, i) {
      if (i) { var at = t0 + k.start - 0.16, s = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; bp.type = "bandpass"; bp.Q.value = 1.2; bp.frequency.setValueAtTime(500, at); bp.frequency.exponentialRampToValueAtTime(3500, at + 0.22); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(0.09, at + 0.12); g.gain.exponentialRampToValueAtTime(0.001, at + 0.24); s.connect(bp); bp.connect(g); g.connect(dest); s.start(at, 0, 0.3); }
      if ((k.scene.chars || []).some(function (c) { return c.prop && c.prop !== "none"; })) { var pa = t0 + k.start + 0.18, po = ac.createOscillator(), pg = ac.createGain(); po.type = "sine"; po.frequency.setValueAtTime(620, pa); po.frequency.exponentialRampToValueAtTime(1000, pa + 0.08); pg.gain.setValueAtTime(0.0001, pa); pg.gain.linearRampToValueAtTime(0.1, pa + 0.01); pg.gain.exponentialRampToValueAtTime(0.001, pa + 0.16); po.connect(pg); pg.connect(dest); po.start(pa); po.stop(pa + 0.2); }
    });
  }
  J.music = { plan: plan, score: score, add: add };
  if (typeof module !== "undefined" && module.exports) module.exports = J.music;
})(typeof globalThis !== "undefined" ? globalThis : this);
