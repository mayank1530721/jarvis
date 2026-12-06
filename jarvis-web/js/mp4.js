// Minimal MP4 writer (H.264 video + AAC audio) so the browser can build the finished video itself, frame by frame,
// without recording live. Pure functions, no DOM. The result has the index (moov) first so Instagram/YouTube can read it.
(function (root) {
  "use strict";
  var J = root.J = root.J || {};
  function cat(parts) { var n = 0, i; for (i = 0; i < parts.length; i++) n += parts[i].length; var o = new Uint8Array(n), p = 0; for (i = 0; i < parts.length; i++) { o.set(parts[i], p); p += parts[i].length; } return o; }
  function u8() { return new Uint8Array(Array.prototype.slice.call(arguments)); }
  function u16(n) { return u8(n >> 8 & 255, n & 255); }
  function u32(n) { return u8(n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255); }
  function str(s) { var a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  function zeros(n) { return new Uint8Array(n); }
  function box(type, parts) { var body = cat(parts); return cat([u32(8 + body.length), str(type), body]); }
  function full(type, ver, flags, parts) { return box(type, [u8(ver, flags >> 16 & 255, flags >> 8 & 255, flags & 255)].concat(parts)); }
  var MATRIX = cat([u32(0x10000), u32(0), u32(0), u32(0), u32(0x10000), u32(0), u32(0), u32(0), u32(0x40000000)]);

  function stts(samples) { var runs = [], i; for (i = 0; i < samples.length; i++) { var d = samples[i].dur, l = runs[runs.length - 1]; if (l && l[1] === d) l[0]++; else runs.push([1, d]); } var p = [u32(runs.length)]; runs.forEach(function (r) { p.push(u32(r[0]), u32(r[1])); }); return full("stts", 0, 0, p); }
  function stsz(samples) { var p = [u32(0), u32(samples.length)]; samples.forEach(function (s) { p.push(u32(s.data.length)); }); return full("stsz", 0, 0, p); }
  function stsc(n, per) { var full1 = Math.floor(n / per), rest = n % per, p = []; var cnt = 0; if (full1) { p.push(u32(1), u32(per), u32(1)); cnt++; } if (rest) { p.push(u32(full1 + 1), u32(rest), u32(1)); cnt++; } return full("stsc", 0, 0, [u32(cnt)].concat(p)); }
  function stco(offsets) { var p = [u32(offsets.length)]; offsets.forEach(function (o) { p.push(u32(o)); }); return full("stco", 0, 0, p); }
  function stss(samples) { var k = []; samples.forEach(function (s, i) { if (s.key) k.push(i + 1); }); var p = [u32(k.length)]; k.forEach(function (x) { p.push(u32(x)); }); return full("stss", 0, 0, p); }
  function sum(samples) { var t = 0; samples.forEach(function (s) { t += s.dur; }); return t; }
  function desc(tag, parts) { var b = cat(parts); return cat([u8(tag, b.length), b]); }

  function videoEntry(v) {
    return box("avc1", [zeros(6), u16(1), zeros(16), u16(v.width), u16(v.height), u32(0x480000), u32(0x480000), u32(0), u16(1), zeros(32), u16(0x18), u16(0xffff), box("avcC", [v.avcC])]);
  }
  function audioEntry(a) {
    var es = full("esds", 0, 0, [desc(3, [u16(1), u8(0), desc(4, [u8(0x40, 0x15), u8(0, 0, 0), u32(0), u32(0), desc(5, [a.asc])]), desc(6, [u8(2)])])]);
    return box("mp4a", [zeros(6), u16(1), zeros(8), u16(a.channels), u16(16), u16(0), u16(0), u32(a.sampleRate * 65536), es]);
  }
  function trak(id, kind, o, samples, offsets, per, durMs) {
    var video = kind === "vide", ts = o.timescale, dur = sum(samples);
    var tkhd = full("tkhd", 0, 3, [u32(0), u32(0), u32(id), u32(0), u32(durMs), zeros(8), u16(0), u16(0), u16(video ? 0 : 0x100), u16(0), MATRIX, u32(video ? o.width * 65536 : 0), u32(video ? o.height * 65536 : 0)]);
    var mdhd = full("mdhd", 0, 0, [u32(0), u32(0), u32(ts), u32(dur), u16(0x55c4), u16(0)]);
    var hdlr = full("hdlr", 0, 0, [u32(0), str(kind), zeros(12), str(video ? "VideoHandler" : "SoundHandler"), u8(0)]);
    var head = video ? full("vmhd", 0, 1, [zeros(8)]) : full("smhd", 0, 0, [zeros(4)]);
    var dinf = box("dinf", [full("dref", 0, 0, [u32(1), full("url ", 0, 1, [])])]);
    var stbl = box("stbl", [full("stsd", 0, 0, [u32(1), video ? videoEntry(o) : audioEntry(o)]), stts(samples)].concat(video ? [stss(samples)] : [], [stsc(samples.length, per), stsz(samples), stco(offsets)]));
    return box("trak", [tkhd, box("mdia", [mdhd, hdlr, box("minf", [head, dinf, stbl])])]);
  }

  // o = { video: { width, height, timescale, avcC, samples:[{data, dur, key}] }, audio: { sampleRate, channels, timescale, asc, samples:[{data, dur}] } (optional) }
  function build(o) {
    var v = o.video, a = o.audio || null, vPer = 30, aPer = a ? Math.max(1, Math.round(a.sampleRate / 1024)) : 0;
    var nChunks = Math.max(Math.ceil(v.samples.length / vPer), a ? Math.ceil(a.samples.length / aPer) : 0);
    var vDurMs = Math.round(sum(v.samples) * 1000 / v.timescale), aDurMs = a ? Math.round(sum(a.samples) * 1000 / a.timescale) : 0, movMs = Math.max(vDurMs, aDurMs);
    var ftyp = box("ftyp", [str("isom"), u32(512), str("isom"), str("iso2"), str("avc1"), str("mp41")]);
    function moov(vOff, aOff) {
      var parts = [full("mvhd", 0, 0, [u32(0), u32(0), u32(1000), u32(movMs), u32(0x10000), u16(0x100), zeros(10), MATRIX, zeros(24), u32(a ? 3 : 2)]), trak(1, "vide", v, v.samples, vOff, vPer, vDurMs)];
      if (a) parts.push(trak(2, "soun", a, a.samples, aOff, aPer, aDurMs));
      return box("moov", parts);
    }
    // layout pass: how big is moov (offsets do not change its size), then real offsets
    var dummyV = [], dummyA = [], i;
    for (i = 0; i < Math.ceil(v.samples.length / vPer); i++) dummyV.push(0);
    if (a) for (i = 0; i < Math.ceil(a.samples.length / aPer); i++) dummyA.push(0);
    var base = ftyp.length + moov(dummyV, dummyA).length + 8, pos = base, vOff = [], aOff = [], data = [];
    for (i = 0; i < nChunks; i++) {
      if (i * vPer < v.samples.length) { vOff.push(pos); v.samples.slice(i * vPer, (i + 1) * vPer).forEach(function (s) { data.push(s.data); pos += s.data.length; }); }
      if (a && i * aPer < a.samples.length) { aOff.push(pos); a.samples.slice(i * aPer, (i + 1) * aPer).forEach(function (s) { data.push(s.data); pos += s.data.length; }); }
    }
    var mdatHead = cat([u32(pos - base + 8), str("mdat")]);
    return cat([ftyp, moov(vOff, aOff), mdatHead].concat(data));
  }

  // WebCodecs gives H.264 in AVCC form already (length-prefixed) when avc.format is "avc". These helpers cut an Annex-B stream (used by the tests).
  function annexB(bytes) {
    var nals = [], i = 0, start = -1, n = bytes.length;
    while (i + 3 <= n) {
      if (bytes[i] === 0 && bytes[i + 1] === 0 && (bytes[i + 2] === 1 || (bytes[i + 2] === 0 && bytes[i + 3] === 1))) {
        var sc = bytes[i + 2] === 1 ? 3 : 4; if (start >= 0) nals.push(bytes.subarray(start, i)); start = i + sc; i += sc;
      } else i++;
    }
    if (start >= 0) nals.push(bytes.subarray(start, n));
    return nals;
  }
  function avcCFrom(sps, pps) { return cat([u8(1, sps[1], sps[2], sps[3], 0xff, 0xe1), u16(sps.length), sps, u8(1), u16(pps.length), pps]); }

  J.mp4 = { build: build, annexB: annexB, avcCFrom: avcCFrom, cat: cat, u32: u32 };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
