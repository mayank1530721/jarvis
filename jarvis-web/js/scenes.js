// Animated cartoon scenes for the Shorts studio: a small library of backgrounds, characters, actions and props drawn with canvas shapes.
// The story writer may only pick names from this library, so every scene can always be drawn. Original art, no outside files.
(function (root) {
  var J = root.J = root.J || {};
  var BGS = ["street", "room", "forest", "school", "city", "night", "beach", "haunted"];
  var ACTS = ["stand", "talk", "walk", "run", "wave", "scared", "sad", "happy", "fall", "hold_up", "point", "sleep", "sneak", "jump_scare", "look_around"];
  var CAMS = ["push_in", "zoom_in", "zoom_out", "shake", "still"];
  var PROPS = ["none", "cat", "dog", "phone", "cup", "key", "box", "heart", "ghost", "coin", "apple", "egg", "glow_egg", "eye", "door", "note", "clock", "lamp", "gift"];
  var COLORS = { red: "#e5484d", blue: "#3b82f6", green: "#2fb36d", yellow: "#f5c518", purple: "#8b5cf6", orange: "#f97316", pink: "#ec4899", black: "#2b2b33", white: "#f4f4f4" };
  var POS = { left: 0.27, center: 0.5, right: 0.73 };
  var GROUND = 0.6;   // ground line as a share of the height
  var LOOKS = { stickman: "Stickman cartoon", blocky: "Blocky Roblox-style cartoon" };

  function pick(v, list, dflt) { v = String(v || "").toLowerCase().replace(/[^a-z_]/g, ""); return list.indexOf(v) >= 0 ? v : dflt; }
  function lib() { return "backgrounds: " + BGS.join(", ") + "\ncamera (per scene): " + CAMS.join(", ") + "\nactions: " + ACTS.join(", ") + "\nprops: " + PROPS.join(", ") + "\ncolors: " + Object.keys(COLORS).join(", ") + "\npositions: left, center, right"; }

  function chars(list) {
    var out = [];
    (Array.isArray(list) ? list : []).slice(0, 4).forEach(function (c, i) { out.push({ id: String(c && c.id || ("c" + (i + 1))).slice(0, 20), name: String(c && c.name || ("Hero " + (i + 1))).slice(0, 24), color: pick(c && c.color, Object.keys(COLORS), ["blue", "red", "green", "purple"][i % 4]), accessory: pick(c && c.accessory, ["none", "hat", "glasses", "cap"], "none") }); });
    return out.length ? out : [{ id: "c1", name: "Hero", color: "blue", accessory: "none" }];
  }
  // Cleans whatever the model returned into scenes that can always be drawn.
  function normalize(j) {
    if (!j || !Array.isArray(j.scenes)) return null;
    var chars = {}, list = [];
    (Array.isArray(j.characters) ? j.characters : []).slice(0, 4).forEach(function (c, i) {
      var id = String(c && c.id || ("c" + (i + 1))).slice(0, 20); chars[id] = { id: id, name: String(c && c.name || id).slice(0, 24), color: pick(c && c.color, Object.keys(COLORS), ["blue", "red", "green", "purple"][i % 4]), accessory: pick(c && c.accessory, ["none", "hat", "glasses", "cap"], "none") }; list.push(chars[id]);
    });
    if (!list.length) { chars.c1 = { id: "c1", name: "Hero", color: "blue", accessory: "none" }; list.push(chars.c1); }
    var scenes = j.scenes.slice(0, 10).map(function (s) {
      var text = String(s && s.text || "").replace(/\s+/g, " ").trim(); if (!text) return null;
      var acts = (Array.isArray(s.chars) ? s.chars : []).slice(0, 3).map(function (a, i) {
        var id = chars[a && a.id] ? a.id : list[Math.min(i, list.length - 1)].id;
        return { id: id, pos: pick(a && a.pos, Object.keys(POS), ["center", "left", "right"][i % 3]), act: pick(a && a.act, ACTS, "stand"), prop: pick(a && a.prop, PROPS, "none") };
      });
      if (!acts.length) acts.push({ id: list[0].id, pos: "center", act: "talk", prop: "none" });
      return { text: text, bg: pick(s.bg, BGS, "street"), cam: pick(s.cam, CAMS, "push_in"), chars: acts };
    }).filter(Boolean);
    return scenes.length ? { characters: list, scenes: scenes } : null;
  }
  // The user edits the narration; keep the scene pictures but re-cut the new text across them in the same proportions.
  function rescene(script, scenes) {
    var sent = String(script || "").replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+/).filter(Boolean);
    var wc = function (s) { return (s.match(/\S+/g) || []).length; };
    var same = scenes.map(function (s) { return s.text; }).join(" ").replace(/\s+/g, " ").trim() === String(script || "").replace(/\s+/g, " ").trim();
    if (same || !sent.length) return scenes;
    var total = wc(script) || 1, orig = scenes.reduce(function (a, s) { return a + wc(s.text); }, 0) || 1, out = [], i = 0, done = 0;
    scenes.forEach(function (s, k) {
      var target = (k === scenes.length - 1) ? total : done + total * wc(s.text) / orig, text = [];
      while (i < sent.length && (done < target - 0.5 * wc(sent[i]) || (k === scenes.length - 1))) { text.push(sent[i]); done += wc(sent[i]); i++; }
      out.push(Object.assign({}, s, { text: text.join(" ") }));
    });
    return out.filter(function (s) { return s.text; });
  }
  // Start/end time of each scene inside the audio, by how long its text takes to say.
  function timeScenes(scenes, duration) {
    var w = scenes.map(function (s) { return s.text.replace(/[^\w]/g, "").length + 6 * (s.text.match(/[.!?]/g) || []).length + 4; });
    var total = w.reduce(function (a, b) { return a + b; }, 0) || 1, t = 0;
    return scenes.map(function (s, i) { var d = duration * w[i] / total, r = { scene: s, start: t, end: t + d }; t += d; return r; });
  }

  // ---------------- drawing (browser only) ----------------
  function rr(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
  function grad(g, y0, y1, a, b) { var q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, a); q.addColorStop(1, b); return q; }
  function house(g, x, y, w, h, wall, roof) {
    g.fillStyle = wall; g.fillRect(x, y - h, w, h); g.fillStyle = roof; g.beginPath(); g.moveTo(x - 8, y - h); g.lineTo(x + w / 2, y - h - h * 0.55); g.lineTo(x + w + 8, y - h); g.closePath(); g.fill();
    g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(x + w * 0.38, y - h * 0.55, w * 0.24, h * 0.55); g.fillStyle = "#fff8c6"; g.fillRect(x + w * 0.1, y - h * 0.8, w * 0.2, h * 0.22); g.fillRect(x + w * 0.7, y - h * 0.8, w * 0.2, h * 0.22);
  }
  function cloud(g, x, y, s) { g.fillStyle = "rgba(255,255,255,.85)"; [[0, 0, 30], [28, -12, 36], [62, 0, 30], [30, 8, 34]].forEach(function (c) { g.beginPath(); g.arc(x + c[0] * s, y + c[1] * s, c[2] * s, 0, 6.3); g.fill(); }); }
  function tree(g, x, y, h, c) { g.fillStyle = "#6b4a2b"; g.fillRect(x - 12, y - h * 0.4, 24, h * 0.4); g.fillStyle = c; g.beginPath(); g.arc(x, y - h * 0.62, h * 0.3, 0, 6.3); g.arc(x - h * 0.2, y - h * 0.45, h * 0.22, 0, 6.3); g.arc(x + h * 0.2, y - h * 0.45, h * 0.22, 0, 6.3); g.fill(); }

  function background(g, W, H, bg, t) {
    var gy = H * GROUND, drift = (t * 8) % (W + 200);
    if (bg === "room") {
      g.fillStyle = "#e8d8c3"; g.fillRect(0, 0, W, gy); g.fillStyle = "#b98e5e"; g.fillRect(0, gy, W, H - gy);
      g.fillStyle = "#9fd3f5"; g.fillRect(70, 160, 220, 260); g.strokeStyle = "#fff"; g.lineWidth = 10; g.strokeRect(70, 160, 220, 260); g.beginPath(); g.moveTo(180, 160); g.lineTo(180, 420); g.moveTo(70, 290); g.lineTo(290, 290); g.stroke();
      g.fillStyle = "#c0764a"; g.fillRect(470, 200, 170, 120); g.fillStyle = "#f6e4b9"; g.fillRect(482, 212, 146, 96);
    } else if (bg === "night" || bg === "haunted") {
      g.fillStyle = grad(g, 0, gy, bg === "haunted" ? "#1b1430" : "#0b1230", bg === "haunted" ? "#3a2a55" : "#27386b"); g.fillRect(0, 0, W, gy);
      g.fillStyle = "#fffbe0"; g.beginPath(); g.arc(560, 170, 56, 0, 6.3); g.fill(); g.fillStyle = "rgba(255,255,255,.8)";
      for (var i = 0; i < 22; i++) g.fillRect((i * 97) % W, (i * 53) % 330, 3, 3);
      if (bg === "haunted") { g.strokeStyle = "#0d0818"; g.lineWidth = 12; g.beginPath(); g.moveTo(120, gy); g.lineTo(130, gy - 260); g.lineTo(80, gy - 340); g.moveTo(130, gy - 260); g.lineTo(190, gy - 330); g.stroke(); for (var f = 0; f < 9; f++) g.fillRect(300 + f * 45, gy - 90, 12, 90); }
      else { house(g, 30, gy, 150, 130, "#2a3155", "#171d3a"); house(g, 500, gy, 170, 160, "#2a3155", "#171d3a"); }
      g.fillStyle = bg === "haunted" ? "#241a38" : "#1c2646"; g.fillRect(0, gy, W, H - gy);
    } else if (bg === "forest") {
      g.fillStyle = grad(g, 0, gy, "#bfe7ff", "#e9f8e5"); g.fillRect(0, 0, W, gy); cloud(g, drift - 120, 130, 1.2);
      tree(g, 90, gy, 360, "#2e8b57"); tree(g, 600, gy, 400, "#2a7f50"); tree(g, 330, gy, 250, "#3a9d63"); g.fillStyle = "#6cbf6c"; g.fillRect(0, gy, W, H - gy);
    } else if (bg === "beach") {
      g.fillStyle = grad(g, 0, gy * 0.6, "#9ad9ff", "#d8f1ff"); g.fillRect(0, 0, W, gy * 0.6); g.fillStyle = "#35a7d8"; g.fillRect(0, gy * 0.6, W, gy * 0.4);
      g.fillStyle = "#ffd93d"; g.beginPath(); g.arc(580, 150, 60, 0, 6.3); g.fill(); g.fillStyle = "#f3dfa2"; g.fillRect(0, gy, W, H - gy);
      g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 5; g.beginPath(); for (var x = 0; x < W; x += 40) { g.moveTo(x, gy * 0.8 + Math.sin(t * 2 + x) * 4); g.lineTo(x + 24, gy * 0.8 + Math.sin(t * 2 + x) * 4); } g.stroke();
    } else if (bg === "city") {
      g.fillStyle = grad(g, 0, gy, "#cfe4f7", "#f1f6fb"); g.fillRect(0, 0, W, gy);
      [[20, 380, 110], [140, 520, 120], [275, 330, 100], [390, 460, 130], [535, 400, 110], [655, 300, 80]].forEach(function (b, k) { g.fillStyle = k % 2 ? "#8fa3bd" : "#a9bbd1"; g.fillRect(b[0], gy - b[1], b[2], b[1]); g.fillStyle = "#e8f2ff"; for (var r = 0; r < b[1] / 60 - 1; r++) for (var c = 0; c < 2; c++) g.fillRect(b[0] + 18 + c * 44, gy - b[1] + 24 + r * 60, 22, 28); });
      g.fillStyle = "#8d8d96"; g.fillRect(0, gy, W, H - gy); g.fillStyle = "#fff"; for (var d = 0; d < 8; d++) g.fillRect(d * 100 + 20, gy + 150, 54, 8);
    } else if (bg === "school") {
      g.fillStyle = grad(g, 0, gy, "#bfe3ff", "#eaf6ff"); g.fillRect(0, 0, W, gy); cloud(g, drift - 100, 110, 1);
      g.fillStyle = "#d95f4b"; g.fillRect(90, gy - 330, 540, 330); g.fillStyle = "#8a2f22"; g.fillRect(90, gy - 350, 540, 28); g.fillStyle = "#fff6d6"; for (var q = 0; q < 4; q++) { g.fillRect(130 + q * 125, gy - 270, 70, 80); g.fillRect(130 + q * 125, gy - 150, 70, 60); }
      g.fillStyle = "#5a3a22"; g.fillRect(320, gy - 120, 80, 120); g.fillStyle = "#7ac76f"; g.fillRect(0, gy, W, H - gy);
    } else {   // street (default, like the flat reel: pale sky, bunting, small houses)
      g.fillStyle = grad(g, 0, gy, "#fdfaf3", "#f1ebdd"); g.fillRect(0, 0, W, gy); cloud(g, drift - 150, 150, 1);
      g.strokeStyle = "#555"; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 190); g.quadraticCurveTo(W / 2, 250, W, 190); g.stroke();
      for (var p = 0; p < 9; p++) { var px = 40 + p * 80, py = 190 + Math.sin(p / 8 * Math.PI) * 38; g.fillStyle = p % 2 ? "#e5484d" : "#6b4a2b"; g.beginPath(); g.moveTo(px - 12, py); g.lineTo(px + 12, py); g.lineTo(px, py + 30); g.fill(); }
      house(g, 30, gy, 170, 150, "#e6d6bf", "#9a5b3c"); house(g, 250, gy, 190, 190, "#f0e2cd", "#b86f4a"); house(g, 500, gy, 180, 160, "#dccab0", "#8f5638");
      g.fillStyle = "#e8dcc6"; g.fillRect(0, gy, W, H - gy);
    }
  }

  // ---- characters ----
  function pose(act, t, p) {
    var s = Math.sin, P = { bob: 0, dx: 0, dy: 0, rot: 0, aL: 0.15, aR: -0.15, lL: 0.08, lR: -0.08, tilt: 0, mouth: 0, eyes: 1 };
    if (act === "talk") { P.mouth = Math.abs(s(t * 11)); P.aR = -0.5 + s(t * 3) * 0.3; P.aL = 0.2; P.bob = s(t * 2) * 2; }
    else if (act === "walk" || act === "run") { var f = act === "run" ? 11 : 6.5, k = act === "run" ? 0.95 : 0.6; P.lL = s(t * f) * k; P.lR = -s(t * f) * k; P.aL = -s(t * f) * k * 0.9; P.aR = s(t * f) * k * 0.9; P.bob = Math.abs(s(t * f)) * -8; P.dx = (p - 0.5) * (act === "run" ? 320 : 170); P.tilt = act === "run" ? 0.12 : 0.02; }
    else if (act === "wave") { P.aR = -2.7 + s(t * 9) * 0.5; P.aL = 0.15; P.mouth = 0.4; P.bob = s(t * 2) * 2; }
    else if (act === "scared") { P.aL = 2.5 + s(t * 30) * 0.15; P.aR = -2.5 - s(t * 30) * 0.15; P.dx = s(t * 38) * 4; P.mouth = 1; P.eyes = 1.5; P.lL = 0.25; P.lR = -0.25; }
    else if (act === "sad") { P.tilt = 0.18; P.aL = 0.05; P.aR = -0.05; P.bob = s(t * 1.5) * 2; P.mouth = -1; }
    else if (act === "happy") { P.dy = -Math.abs(s(t * 5)) * 55; P.aL = 2.6; P.aR = -2.6; P.mouth = 0.8; }
    else if (act === "fall") { P.rot = Math.min(1, p * 2.5) * 1.45; P.aL = 1.2; P.aR = -1.2; P.mouth = 1; P.eyes = 1.4; }
    else if (act === "hold_up") { P.aL = 1.7; P.aR = -1.7; P.mouth = 0.2; P.bob = s(t * 2) * 2; }
    else if (act === "point") { P.aR = -1.55; P.aL = 0.15; P.mouth = Math.abs(s(t * 9)) * 0.7; }
    else if (act === "sneak") { P.tilt = 0.14; P.lL = s(t * 3) * 0.35; P.lR = -s(t * 3) * 0.35; P.aL = 0.5; P.aR = -0.5; P.dx = (p - 0.5) * 60; P.bob = 6 + s(t * 3) * 3; P.eyes = 1.2; }
    else if (act === "jump_scare") { var j = Math.min(1, t / 0.25); P.dx = -90 * (1 - (1 - j) * (1 - j)); P.dy = -Math.abs(s(Math.min(t, 0.5) * 6.3)) * 40; P.aL = 2.7; P.aR = -2.7; P.mouth = 1; P.eyes = 1.7; P.tilt = -0.2; if (t > 0.5) P.dx += s(t * 40) * 3; }
    else if (act === "look_around") { P.tilt = s(t * 2.2) * 0.22; P.aL = 0.12; P.aR = -0.12; P.eyes = 1.2; P.bob = s(t * 2) * 2; }
    else if (act === "sleep") { P.rot = 1.5; P.eyes = 0; P.mouth = 0; P.aL = 0.4; P.aR = -0.4; }
    else { P.bob = s(t * 2) * 2.5; P.aL = 0.16 + s(t * 2) * 0.03; P.aR = -0.16 - s(t * 2) * 0.03; }
    if (P.eyes === 1 && (t % 3.3) < 0.12) P.eyes = 0;   // blink
    return P;
  }
  function limb(g, x, y, len, ang, w, col, blocky) {
    g.save(); g.translate(x, y); g.rotate(ang);
    if (blocky) { g.fillStyle = col; rr(g, -w / 2, 0, w, len, 5); g.fill(); } else { g.strokeStyle = col; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, len); g.stroke(); }
    g.restore();
  }
  function face(g, cx, cy, r, P, blocky) {
    g.fillStyle = "#1b1b1b"; var ey = r * 0.12, ex = r * 0.38, er = r * 0.11 * P.eyes;
    if (P.eyes === 0) { g.strokeStyle = "#1b1b1b"; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - ex - 6, cy - ey); g.lineTo(cx - ex + 6, cy - ey); g.moveTo(cx + ex - 6, cy - ey); g.lineTo(cx + ex + 6, cy - ey); g.stroke(); }
    else { g.beginPath(); g.arc(cx - ex, cy - ey, er + 2, 0, 6.3); g.arc(cx + ex, cy - ey, er + 2, 0, 6.3); g.fill(); }
    var my = cy + r * 0.42; g.strokeStyle = "#1b1b1b"; g.lineWidth = 4; g.lineCap = "round";
    if (P.mouth < 0) { g.beginPath(); g.arc(cx, my + 12, r * 0.28, 3.5, 5.9); g.stroke(); }
    else if (P.mouth > 0.15) { g.fillStyle = "#3a1212"; g.beginPath(); g.ellipse(cx, my, r * 0.22, r * (0.08 + 0.2 * P.mouth), 0, 0, 6.3); g.fill(); }
    else { g.beginPath(); g.arc(cx, my - 6, r * 0.3, 0.25, 2.9); g.stroke(); }
  }
  function figure(g, o) {
    var blocky = o.look === "blocky", s = o.s || 1.25, P = pose(o.act, o.t, o.p), col = COLORS[o.color] || COLORS.blue, skin = blocky ? "#f2c94c" : "#ffffff";
    var legL = 100, torso = 92, head = 40, armL = 78;
    g.save(); g.translate(o.x + P.dx, o.y + P.dy); g.scale(o.flip ? -s : s, s);
    if (P.rot) { g.translate(0, -8); g.rotate(P.rot * (o.flip ? -1 : 1)); g.translate(0, 8); }
    if (o.act === "fall" || o.act === "sleep") g.translate(0, P.rot ? 0 : 0);
    g.rotate(P.tilt * 0.3);
    var hipY = -legL, shY = hipY - torso + P.bob;
    var lw = blocky ? 24 : 9, aw = blocky ? 20 : 8, ink = blocky ? col : "#1b1b1b";
    limb(g, -10, hipY, legL, P.lL, lw, blocky ? "#37507a" : ink, blocky); limb(g, 10, hipY, legL, P.lR, lw, blocky ? "#37507a" : ink, blocky);
    if (blocky) { g.fillStyle = col; rr(g, -34, shY, 68, torso + 6, 8); g.fill(); } else { g.strokeStyle = ink; g.lineWidth = 9; g.lineCap = "round"; g.beginPath(); g.moveTo(0, shY); g.lineTo(0, hipY); g.stroke(); }
    limb(g, -(blocky ? 40 : 4), shY + 10, armL, P.aL, aw, blocky ? skin : ink, blocky); limb(g, (blocky ? 40 : 4), shY + 10, armL, P.aR, aw, blocky ? skin : ink, blocky);
    var hy = shY - head - (blocky ? 6 : 2);
    g.save(); g.translate(0, hy); g.rotate(P.tilt);
    if (blocky) { g.fillStyle = skin; rr(g, -head, -head, head * 2, head * 2, 12); g.fill(); face(g, 0, 0, head, P, true); }
    else { g.fillStyle = skin; g.strokeStyle = "#1b1b1b"; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, head, 0, 6.3); g.fill(); g.stroke(); face(g, 0, 0, head, P, false); }
    if (o.accessory === "hat") { g.fillStyle = "#3b2a1a"; g.fillRect(-head - 12, -head - 4, head * 2 + 24, 10); g.fillRect(-head * 0.6, -head - 44, head * 1.2, 42); }
    else if (o.accessory === "cap") { g.fillStyle = col; g.beginPath(); g.arc(0, -head * 0.3, head * 1.02, 3.2, 6.2); g.fill(); g.fillRect(0, -head * 0.5, head * 1.5, 10); }
    else if (o.accessory === "glasses") { g.strokeStyle = "#1b1b1b"; g.lineWidth = 4; g.strokeRect(-head * 0.7, -head * 0.3, head * 0.55, head * 0.4); g.strokeRect(head * 0.15, -head * 0.3, head * 0.55, head * 0.4); }
    g.restore(); g.restore();
    return { handX: o.x + P.dx, handY: o.y + P.dy - (legL + torso) * s + 30 * s };
  }

  // ---- props ----
  function prop(g, name, x, y, s, t) {
    g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = "round"; g.lineCap = "round";
    var ink = "#1b1b1b";
    if (name === "cat" || name === "dog") {
      var body = name === "cat" ? "#f0a35e" : "#c89a6a"; g.fillStyle = body; g.strokeStyle = ink; g.lineWidth = 5;
      g.beginPath(); g.ellipse(0, -34, 46, 30, 0, 0, 6.3); g.fill(); g.stroke(); g.beginPath(); g.arc(46, -62, 28, 0, 6.3); g.fill(); g.stroke();
      g.beginPath(); if (name === "cat") { g.moveTo(30, -82); g.lineTo(36, -108); g.lineTo(50, -86); g.moveTo(52, -86); g.lineTo(64, -106); g.lineTo(70, -78); } else { g.moveTo(30, -76); g.lineTo(24, -52); g.lineTo(38, -60); } g.fill(); g.stroke();
      g.beginPath(); g.moveTo(-44, -40); g.quadraticCurveTo(-76, -50 + Math.sin(t * 5) * 14, -70, -86); g.stroke();
      g.fillStyle = ink; g.beginPath(); g.arc(40, -66, 3.5, 0, 6.3); g.arc(56, -66, 3.5, 0, 6.3); g.fill(); g.fillRect(-26, -10, 10, 12); g.fillRect(14, -10, 10, 12);
    } else if (name === "phone") { g.fillStyle = "#222"; rr(g, -18, -70, 36, 66, 6); g.fill(); g.fillStyle = "#7fd1ff"; g.fillRect(-14, -64, 28, 52); }
    else if (name === "cup") { g.fillStyle = "#fff"; g.strokeStyle = ink; g.lineWidth = 4; rr(g, -20, -44, 40, 44, 6); g.fill(); g.stroke(); g.beginPath(); g.arc(24, -24, 12, -1.5, 1.5); g.stroke(); g.strokeStyle = "rgba(120,120,120,.6)"; g.beginPath(); g.moveTo(-6, -52); g.quadraticCurveTo(-14, -66 - Math.sin(t * 4) * 4, -4, -80); g.stroke(); }
    else if (name === "key") { g.strokeStyle = "#e0a800"; g.lineWidth = 8; g.beginPath(); g.arc(-18, -30, 14, 0, 6.3); g.moveTo(-4, -30); g.lineTo(36, -30); g.moveTo(26, -30); g.lineTo(26, -16); g.moveTo(36, -30); g.lineTo(36, -18); g.stroke(); }
    else if (name === "box") { g.fillStyle = "#c68a4e"; g.strokeStyle = ink; g.lineWidth = 4; g.fillRect(-36, -56, 72, 56); g.strokeRect(-36, -56, 72, 56); g.fillStyle = "#e8c07a"; g.fillRect(-6, -56, 12, 56); }
    else if (name === "heart") { g.fillStyle = "#ff4d6d"; var b = 1 + Math.sin(t * 6) * 0.08; g.scale(b, b); g.beginPath(); g.moveTo(0, -20); g.bezierCurveTo(-46, -64, -20, -96, 0, -66); g.bezierCurveTo(20, -96, 46, -64, 0, -20); g.fill(); }
    else if (name === "ghost") { g.fillStyle = "rgba(255,255,255,.92)"; g.strokeStyle = "#cfd8e6"; g.lineWidth = 3; g.translate(0, Math.sin(t * 3) * 10); g.beginPath(); g.arc(0, -66, 34, 3.14, 0); g.lineTo(34, -10); g.lineTo(17, -22); g.lineTo(0, -10); g.lineTo(-17, -22); g.lineTo(-34, -10); g.closePath(); g.fill(); g.stroke(); g.fillStyle = ink; g.beginPath(); g.arc(-12, -66, 5, 0, 6.3); g.arc(12, -66, 5, 0, 6.3); g.fill(); g.beginPath(); g.ellipse(0, -48, 7, 10, 0, 0, 6.3); g.fill(); }
    else if (name === "coin") { g.fillStyle = "#ffd23f"; g.strokeStyle = "#b8860b"; g.lineWidth = 5; g.beginPath(); g.arc(0, -30, 26, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = "#b8860b"; g.font = "bold 30px Arial"; g.textAlign = "center"; g.fillText("$", 0, -20); }
    else if (name === "egg" || name === "glow_egg") {
      var glow = name === "glow_egg", pulse = 0.5 + 0.5 * Math.sin(t * 4); g.translate(0, glow ? Math.sin(t * 2.5) * 8 : 0);
      if (glow) { var rg = g.createRadialGradient(0, -48, 6, 0, -48, 90 + pulse * 20); rg.addColorStop(0, "rgba(255,215,64,.75)"); rg.addColorStop(1, "rgba(255,215,64,0)"); g.fillStyle = rg; g.fillRect(-130, -160, 260, 220); }
      g.fillStyle = glow ? "#ffd23f" : "#f6f1e4"; g.strokeStyle = glow ? "#b8860b" : "#bdb39b"; g.lineWidth = 5; g.beginPath(); g.ellipse(0, -48, 32, 44, 0, 0, 6.3); g.fill(); g.stroke();
      g.fillStyle = glow ? "rgba(184,134,11,.5)" : "rgba(150,140,120,.45)"; [[-10, -62, 5], [12, -40, 4], [-4, -30, 3], [8, -70, 3]].forEach(function (d) { g.beginPath(); g.arc(d[0], d[1], d[2], 0, 6.3); g.fill(); });
      if (glow) { g.strokeStyle = "#7a4a00"; g.lineWidth = 3; g.beginPath(); g.moveTo(-6, -90); g.lineTo(2, -74); g.lineTo(-8, -62); g.stroke(); }
    }
    else if (name === "eye") { g.translate(0, -200 + Math.sin(t * 2) * 6); var er2 = 0.5 + 0.5 * Math.sin(t * 5); var gl = g.createRadialGradient(0, 0, 10, 0, 0, 120); gl.addColorStop(0, "rgba(255,40,40," + (0.5 + er2 * 0.3) + ")"); gl.addColorStop(1, "rgba(255,40,40,0)"); g.fillStyle = gl; g.fillRect(-130, -130, 260, 260); g.fillStyle = "#fff"; g.beginPath(); g.ellipse(0, 0, 62, 34, 0, 0, 6.3); g.fill(); g.fillStyle = "#d10000"; g.beginPath(); g.arc(Math.sin(t * 1.5) * 12, 0, 26, 0, 6.3); g.fill(); g.fillStyle = "#000"; g.beginPath(); g.ellipse(Math.sin(t * 1.5) * 12, 0, 5, 20, 0, 0, 6.3); g.fill(); }
    else if (name === "door") { g.fillStyle = "#6b4a2b"; g.strokeStyle = ink; g.lineWidth = 5; g.fillRect(-46, -170, 92, 170); g.strokeRect(-46, -170, 92, 170); g.fillStyle = "#4b3320"; g.fillRect(-32, -150, 64, 56); g.fillRect(-32, -80, 64, 56); g.fillStyle = "#ffd23f"; g.beginPath(); g.arc(28, -84, 6, 0, 6.3); g.fill(); }
    else if (name === "note") { g.rotate(-0.08); g.fillStyle = "#fffdf2"; g.strokeStyle = "#cfc7a5"; g.lineWidth = 3; g.fillRect(-34, -80, 68, 80); g.strokeRect(-34, -80, 68, 80); g.fillStyle = "#8d8d8d"; for (var ln = 0; ln < 5; ln++) g.fillRect(-24, -66 + ln * 13, 48 - (ln % 2) * 12, 4); }
    else if (name === "clock") { g.fillStyle = "#fff"; g.strokeStyle = ink; g.lineWidth = 6; g.beginPath(); g.arc(0, -50, 42, 0, 6.3); g.fill(); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(0, -50); g.lineTo(0, -80); g.moveTo(0, -50); g.lineTo(Math.cos(t * 3) * 26, -50 + Math.sin(t * 3) * 26); g.stroke(); }
    else if (name === "lamp") { var lg = g.createRadialGradient(0, -120, 6, 0, -120, 120); lg.addColorStop(0, "rgba(255,230,140,.6)"); lg.addColorStop(1, "rgba(255,230,140,0)"); g.fillStyle = lg; g.fillRect(-130, -250, 260, 260); g.fillStyle = "#555"; g.fillRect(-4, -110, 8, 110); g.fillRect(-26, -6, 52, 8); g.fillStyle = "#ffd96b"; g.beginPath(); g.moveTo(-34, -110); g.lineTo(34, -110); g.lineTo(20, -150); g.lineTo(-20, -150); g.fill(); }
    else if (name === "gift") { g.fillStyle = "#e5484d"; g.fillRect(-34, -56, 68, 56); g.fillStyle = "#ffd23f"; g.fillRect(-6, -56, 12, 56); g.fillRect(-34, -34, 68, 10); g.beginPath(); g.arc(-12, -66, 12, 0, 6.3); g.arc(12, -66, 12, 0, 6.3); g.fill(); }
    else if (name === "apple") { g.fillStyle = "#e5484d"; g.beginPath(); g.arc(0, -28, 24, 0, 6.3); g.fill(); g.strokeStyle = "#5a3a22"; g.lineWidth = 5; g.beginPath(); g.moveTo(0, -52); g.lineTo(4, -64); g.stroke(); g.fillStyle = "#3a9d63"; g.fillRect(6, -62, 16, 8); }
    g.restore();
  }

  // One frame of a scene. `p` is progress through the scene (0..1), `t` is the video time, `lt` is time since this scene began.
  function drawScene(g, W, H, look, story, scene, t, p, lt) {
    lt = lt == null ? t : lt;
    var cam = scene.cam || "push_in", z = 1, sx = 0, sy = 0;
    if (cam === "push_in") z = 1 + 0.06 * p; else if (cam === "zoom_in") z = 1 + 0.16 * Math.min(1, lt / 1.2); else if (cam === "zoom_out") z = 1.16 - 0.16 * Math.min(1, lt / 1.2);
    else if (cam === "shake") { z = 1.04; sx = Math.sin(t * 61) * 7; sy = Math.cos(t * 53) * 7; }
    g.save(); g.translate(W / 2 + sx, H * 0.45 + sy); g.scale(z, z); g.translate(-W / 2, -H * 0.45);
    background(g, W, H, scene.bg, t);
    var gy = H * GROUND, n = scene.chars.length, ease = Math.min(1, lt / 0.35); ease = 1 - (1 - ease) * (1 - ease);
    scene.chars.forEach(function (a, i) {
      var c = story.characters.filter(function (x) { return x.id === a.id; })[0] || story.characters[0], x = W * (POS[a.pos] || 0.5), flip = x > W / 2 && n > 1;
      var slide = (1 - ease) * (a.pos === "left" ? -260 : a.pos === "right" ? 260 : 0), drop = a.pos === "center" ? (1 - ease) * -80 : 0;
      var f = figure(g, { look: look, x: x + slide, y: gy + 150 + drop, s: n > 2 ? 1.0 : 1.3, act: a.act, t: a.act === "jump_scare" ? lt : t + i * 0.37, p: p, color: c.color, accessory: c.accessory, flip: flip });
      if (a.prop && a.prop !== "none") { if (a.act === "hold_up") prop(g, a.prop, f.handX, f.handY - 10, 0.8, t); else prop(g, a.prop, a.prop === "eye" ? W / 2 : x + (flip ? -170 : 170), a.prop === "eye" ? gy : gy + 150, a.prop === "eye" ? 1.6 : 1.3, t); }
    });
    g.restore();
    if (scene.bg === "night" || scene.bg === "haunted") { var vg = g.createRadialGradient(W / 2, H * 0.45, H * 0.25, W / 2, H * 0.45, H * 0.75); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.55)"); g.fillStyle = vg; g.fillRect(0, 0, W, H); }
  }

  J.scenes = { chars: chars, CAMS: CAMS, BGS: BGS, ACTS: ACTS, PROPS: PROPS, COLORS: COLORS, LOOKS: LOOKS, GROUND: GROUND, lib: lib, normalize: normalize, rescene: rescene, timeScenes: timeScenes, drawScene: drawScene, drawBackground: background, figure: figure, prop: prop };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
