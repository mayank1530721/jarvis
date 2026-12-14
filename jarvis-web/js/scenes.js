// Animated cartoon scenes for the Shorts studio: a small library of backgrounds, characters, actions and props drawn with canvas shapes.
// The story writer may only pick names from this library, so every scene can always be drawn. Original art, no outside files.
(function (root) {
  var J = root.J = root.J || {};
  var BGS = ["street", "room", "forest", "school", "city", "night", "beach", "haunted", "shop", "arena", "rooftop", "lobby", "cave", "space"];
  var BG_ALT = { street: ["city", "shop", "rooftop"], room: ["shop", "lobby", "night"], forest: ["cave", "beach", "street"], school: ["street", "arena", "lobby"], city: ["rooftop", "street", "shop"], night: ["rooftop", "space", "cave"], beach: ["forest", "street", "rooftop"], haunted: ["cave", "night", "room"], shop: ["street", "room", "city"], arena: ["lobby", "city", "space"], rooftop: ["city", "night", "arena"], lobby: ["arena", "space", "room"], cave: ["forest", "haunted", "night"], space: ["lobby", "night", "arena"] };
  var ACTS = ["stand", "talk", "walk", "run", "wave", "scared", "sad", "happy", "fall", "hold_up", "point", "sleep", "sneak", "jump_scare", "look_around", "shrug", "laugh", "angry", "think", "dance", "facepalm"];
  var CAMS = ["push_in", "zoom_in", "zoom_out", "shake", "still", "orbit", "pan_left", "pan_right", "over_shoulder", "wide"];
  var PROPS = ["none", "cat", "dog", "phone", "cup", "key", "box", "heart", "ghost", "coin", "apple", "egg", "glow_egg", "eye", "door", "note", "clock", "lamp", "gift", "rat", "bird", "money_bag", "coin_stack", "trophy", "chat", "screen", "portal", "sword", "necro_sword", "crown", "bomb", "gem", "fire", "star", "question", "exclaim", "rocket", "tire", "balloon", "shoe", "car", "plane", "gun", "dagger", "shield", "map", "flashlight", "backpack"];
  var COLORS = { red: "#e5484d", blue: "#3b82f6", green: "#2fb36d", yellow: "#f5c518", purple: "#8b5cf6", orange: "#f97316", pink: "#ec4899", black: "#2b2b33", white: "#f4f4f4", lavender: "#c9b6f2", mint: "#a8e6cf", peach: "#ffc2a2", babyblue: "#a5d8ff", cream: "#fff1d6", pastelpink: "#ffc2d9" };
  var POS = { left: 0.27, center: 0.5, right: 0.73 };
  // Scene effects drawn on top of any look (so they work for 3D, blocky and stickman): the world reacting, not just characters talking.
  var FX = ["none", "quake", "crowd", "debris", "flash", "burst", "closeup"];
  function inferFx(line) {
    line = String(line || "").toLowerCase();
    if (/\b(pop|pops|popped|burst|bursts|bang|explode|explodes)\b/.test(line)) return "burst";
    if (/\b(crash|crashes|collapse|collapses|falls? apart|destroy|destroyed|wreck|shatter|crumble)/.test(line)) return "debris";
    if (/\b(everyone|everybody|people|crowd|panic|millions|billions|city|streets)\b/.test(line)) return "crowd";
    if (/\b(shake|shakes|quake|rumble|trembl)/.test(line)) return "quake";
    return "none";
  }
  var MOVES = ["none", "enter_left", "enter_right", "exit_left", "exit_right", "cross_left", "cross_right", "jump"];
  var GROUND = 0.6;   // ground line as a share of the height
  var LOOKS = { roblox3d: "3D Roblox-style", stickman: "Stickman cartoon", blocky: "Blocky Roblox-style cartoon (flat)" };

  // Words models use that are not in the library, and nouns in the narration that must show a matching prop (a "pistol" once came out as the wrong picture).
  var PROP_ALIAS = { pistol: "gun", handgun: "gun", revolver: "gun", blaster: "gun", rifle: "gun", firearm: "gun", knife: "dagger", blade: "dagger", torch: "flashlight", bag: "backpack", rucksack: "backpack", treasuremap: "map" };
  var PROP_TEXT = [[/\b(pistols?|handguns?|revolvers?|blasters?|guns?|rifles?|firearms?)\b/, "gun"], [/\b(daggers?|knife|knives|blades?)\b/, "dagger"], [/\bshields?\b/, "shield"], [/\bmaps?\b/, "map"], [/\b(flashlights?|torch)\b/, "flashlight"], [/\b(backpacks?|rucksacks?)\b/, "backpack"]];
  function propFor(raw, line) {
    var k = String(raw || "").toLowerCase().replace(/[^a-z]/g, ""); if (PROP_ALIAS[k]) k = PROP_ALIAS[k];
    var p = pick(k, PROPS, "none");
    if (p === "none") for (var i = 0; i < PROP_TEXT.length; i++) if (PROP_TEXT[i][0].test(line || "")) return PROP_TEXT[i][1];
    return p;
  }
  function pick(v, list, dflt) { v = String(v || "").toLowerCase().replace(/[^a-z_]/g, ""); return list.indexOf(v) >= 0 ? v : dflt; }
  function lib() { return "backgrounds: " + BGS.join(", ") + "\ncamera (per scene): " + CAMS.join(", ") + "\nactions: " + ACTS.join(", ") + "\nprops: " + PROPS.join(", ") + "\ncolors: " + Object.keys(COLORS).join(", ") + "\npositions: left, center, right\neffects (per scene, optional \"fx\"; the world reacting): " + FX.join(", ") + " (quake=ground shakes, crowd=many people run and panic, debris=things fall apart, burst=pop or explosion, closeup=big view of the scene's prop, flash=white flash)\nmovement: " + MOVES.join(", "); }

  function chars(list) {
    var out = [];
    (Array.isArray(list) ? list : []).slice(0, 4).forEach(function (c, i) { out.push({ id: String(c && c.id || ("c" + (i + 1))).slice(0, 20), name: String(c && c.name || ("Hero " + (i + 1))).slice(0, 24), color: pick(c && c.color, Object.keys(COLORS), ["blue", "red", "green", "purple"][i % 4]), accessory: pick(c && c.accessory, ["none", "hat", "glasses", "cap", "hair", "helmet", "pigtails", "longhair", "bunny", "kai", "bandit"], "none") }); });
    return out.length ? out : [{ id: "c1", name: "Hero", color: "blue", accessory: "none" }];
  }
  // Cleans whatever the model returned into scenes that can always be drawn.
  function normalize(j) {
    if (!j || !Array.isArray(j.scenes)) return null;
    var chars = {}, list = [];
    (Array.isArray(j.characters) ? j.characters : []).slice(0, 4).forEach(function (c, i) {
      var id = String(c && c.id || ("c" + (i + 1))).slice(0, 20); chars[id] = { id: id, name: String(c && c.name || id).slice(0, 24), color: pick(c && c.color, Object.keys(COLORS), ["blue", "red", "green", "purple"][i % 4]), accessory: pick(c && c.accessory, ["none", "hat", "glasses", "cap", "hair", "helmet", "pigtails", "longhair", "bunny", "kai", "bandit"], "none") }; list.push(chars[id]);
    });
    if (!list.length) { chars.c1 = { id: "c1", name: "Hero", color: "blue", accessory: "none" }; list.push(chars.c1); }
    var scenes = j.scenes.slice(0, 22).map(function (s, sceneIndex) {
      var text = String(s && s.text || "").replace(/\s+/g, " ").trim(); if (!text) return null;
      var line = text.toLowerCase();
      var acts = (Array.isArray(s.chars) ? s.chars : []).slice(0, 3).map(function (a, i) {
        var id = chars[a && a.id] ? a.id : list[Math.min(i, list.length - 1)].id;
        var act = pick(a && a.act, ACTS, "stand"), move = pick(a && a.move, MOVES, "none");
        // Models often omit movement even when a scene describes an action. Infer
        // a safe physical beat; otherwise add a travelling shot every few scenes
        // so a long story cannot become a row of stationary talking portraits.
        if (move === "none") {
          if (/\b(run|chase|race|escape|rush|sprint)\b/.test(line)) move = "cross_right";
          else if (/\b(jump|leap|hop)\b/.test(line)) move = "jump";
          else if (/\b(leave|exit|walk away)\b/.test(line)) move = "exit_right";
          else if (/\b(enter|arrive|approach)\b/.test(line)) move = "enter_left";
          else if (sceneIndex % 3 === 1) move = Math.floor(sceneIndex / 3) % 2 ? "cross_left" : "cross_right";
          if (move !== "none" && (act === "stand" || act === "talk")) act = move === "jump" ? "happy" : (/\b(run|chase|race|escape|rush|sprint)\b/.test(line) ? "run" : "walk");
        }
        return { id: id, pos: pick(a && a.pos, Object.keys(POS), ["center", "left", "right"][i % 3]), act: act, prop: propFor(a && a.prop, line), move: move };
      });
      if (!acts.length) acts.push({ id: list[0].id, pos: "center", act: "talk", prop: "none" });
      return { text: text, bg: pick(s.bg, BGS, "street"), cam: pick(s.cam, CAMS, "push_in"), fx: pick(s.fx, FX, inferFx(text)), callout: String(s.callout || "").toUpperCase().replace(/[^A-Z0-9 .,:!?'%$+-]/g, "").replace(/\s+/g, " ").trim().slice(0, 26), chars: acts };
    }).filter(Boolean);
    var wi = j.whatif && typeof j.whatif === "object" ? { label: String(j.whatif.label || "").toUpperCase().replace(/[^A-Z0-9 :!?'-]/g, "").slice(0, 22), seconds: Math.max(3, Math.min(60, Math.round(Number(j.whatif.seconds) || 10))) } : null;
    return scenes.length ? (wi && wi.label ? { characters: list, scenes: varyBg(scenes), whatif: wi } : { characters: list, scenes: varyBg(scenes) }) : null;
  }
  // Never three scenes in a row on the same background, and at least 3 different ones in a longer story.
  function varyBg(scenes) {
    var i, seen = {}, n = 0;
    for (i = 2; i < scenes.length; i++) if (scenes[i].bg === scenes[i - 1].bg && scenes[i].bg === scenes[i - 2].bg) scenes[i].bg = (BG_ALT[scenes[i].bg] || BGS)[i % 3];
    scenes.forEach(function (x) { if (!seen[x.bg]) { seen[x.bg] = 1; n++; } });
    if (scenes.length >= 5 && n < 3) { var alt = BG_ALT[scenes[0].bg] || BGS; scenes[Math.floor(scenes.length / 2)].bg = alt[0]; scenes[scenes.length - 2].bg = alt[1]; }
    return scenes;
  }
  // The user edits the narration; keep the scene pictures but re-cut the new text across them in the same proportions.
  // A shot with nobody in it (the writer left chars empty) reads as a broken video: carry the last speaker forward, standing in the middle.
  function ensureCast(scenes, story) {
    var last = null, fallback = story && story.characters && story.characters[0] && story.characters[0].id;
    return (scenes || []).map(function (s) {
      if (s && Array.isArray(s.chars) && s.chars.length) { last = s.chars[0]; return s; }
      var a = last ? Object.assign({}, last, { pos: "center", move: "none", prop: "none" }) : (fallback ? { id: fallback, pos: "center", act: "talk", move: "none", prop: "none" } : null);
      return a ? Object.assign({}, s, { chars: [a] }) : s;
    });
  }
  function rescene(script, scenes) {
    var sent = String(script || "").replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+/).filter(Boolean);
    var wc = function (s) { return (s.match(/\S+/g) || []).length; };
    var same = scenes.map(function (s) { return s.text; }).join(" ").replace(/\s+/g, " ").trim() === String(script || "").replace(/\s+/g, " ").trim();
    if (same || !sent.length) return scenes;   // (the caller applies ensureCast)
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

  // Same, but cuts land on the real spoken words (word timings from Whisper: [{w,start,end}]).
  // Falls back to the estimate when the timings are missing or do not match the script.
  function timeScenesByWords(scenes, words, duration) {
    var counts = scenes.map(function (s) { return (s.text.match(/[A-Za-z0-9\u00C0-\uFFFF']+/g) || []).length; });
    var total = counts.reduce(function (a, b) { return a + b; }, 0);
    if (!words || !words.length || !total || words.length < total * 0.6 || words.length > total * 1.6) return timeScenes(scenes, duration);
    var out = [], cum = 0, prev = 0;
    scenes.forEach(function (s, i) {
      var start = i === 0 ? 0 : Math.min(duration, Math.max(prev, Number(words[Math.min(words.length - 1, Math.round(cum / total * words.length))].start) || prev));
      cum += counts[i];
      out.push({ scene: s, start: start, end: duration });
      if (i > 0) out[i - 1].end = start;
      prev = start;
    });
    return out;
  }

  // ---------------- drawing (browser only) ----------------
  function rr(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
  // a box that looks 3D: light top edge, darker right side, dark outline (Roblox-style parts)
  function box3d(g, x, y, w, h, col) {
    g.fillStyle = col; rr(g, x, y, w, h, 5); g.fill();
    g.fillStyle = "rgba(255,255,255,.24)"; g.fillRect(x + 2, y + 1, w - 4, Math.max(3, h * 0.12));
    g.fillStyle = "rgba(0,0,0,.22)"; g.fillRect(x + w * 0.78, y + 2, w * 0.22 - 1, h - 4);
    g.strokeStyle = "rgba(0,0,0,.5)"; g.lineWidth = 3; rr(g, x, y, w, h, 5); g.stroke();
  }
  // perspective floor lines + depth shading so the flat scene reads as a 3D room / baseplate
  function floor3d(g, W, H, t) {
    var gy = H * GROUND, i, j;
    g.save(); g.beginPath(); g.rect(0, gy, W, H - gy); g.clip();
    g.strokeStyle = "rgba(0,0,0,.16)"; g.lineWidth = 3;
    for (i = -9; i <= 9; i++) { g.beginPath(); g.moveTo(W / 2 + i * 34, gy); g.lineTo(W / 2 + i * 150, H); g.stroke(); }
    for (j = 1; j <= 9; j++) { var y = gy + (H - gy) * Math.pow(j / 9, 1.8); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    var dg = g.createLinearGradient(0, gy, 0, H); dg.addColorStop(0, "rgba(255,255,255,.10)"); dg.addColorStop(1, "rgba(0,0,0,.28)"); g.fillStyle = dg; g.fillRect(0, gy, W, H - gy);
    g.restore();
    g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(0, gy - 6, W, 8);   // wall / floor edge
  }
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
    } else if (bg === "shop") {
      g.fillStyle = "#f3e3c8"; g.fillRect(0, 0, W, gy); g.fillStyle = "#a9733f"; g.fillRect(0, gy, W, H - gy);
      g.fillStyle = "#7a4f2a"; g.fillRect(40, 250, 640, 14); g.fillRect(40, 400, 640, 14); g.fillRect(40, 550, 640, 14);
      var cols = ["#e5484d", "#3b82f6", "#f5c518", "#2fb36d", "#8b5cf6", "#f97316"];
      for (var r = 0; r < 3; r++) for (var c = 0; c < 8; c++) { g.fillStyle = cols[(r * 3 + c) % 6]; g.fillRect(60 + c * 78, 250 + r * 150 - 56 - ((c + r) % 3) * 8, 52, 56 + ((c + r) % 3) * 8); }
      g.fillStyle = "#6b4a2b"; g.fillRect(180, 60, 360, 90); g.fillStyle = "#ffd23f"; g.font = "bold 56px Arial"; g.textAlign = "center"; g.fillText("SHOP", 360, 126);
      g.fillStyle = "#8a5a2e"; g.fillRect(0, gy + 10, W, 40);
    } else if (bg === "arena") {
      g.fillStyle = grad(g, 0, gy, "#150f33", "#2b1f5c"); g.fillRect(0, 0, W, gy);
      for (var k = 0; k < 3; k++) { var sw = Math.sin(t * 0.8 + k * 2) * 90; g.fillStyle = "rgba(255,255,200,.10)"; g.beginPath(); g.moveTo(120 + k * 240, 0); g.lineTo(60 + k * 240 + sw, gy); g.lineTo(240 + k * 240 + sw, gy); g.closePath(); g.fill(); }
      for (var rr2 = 0; rr2 < 3; rr2++) for (var cc = 0; cc < 14; cc++) { g.fillStyle = ["#3b2f6b", "#4b3a82", "#5a4699"][rr2]; g.beginPath(); g.arc(25 + cc * 50 + (rr2 % 2) * 25, gy - 90 - rr2 * 70 + Math.sin(t * 3 + cc) * 3, 20, 0, 6.3); g.fill(); }
      g.fillStyle = "#2b2f4a"; g.fillRect(0, gy, W, H - gy); g.fillStyle = "rgba(255,255,255,.12)"; for (var cx = 0; cx < 12; cx++) for (var cy = 0; cy < 5; cy++) if ((cx + cy) % 2) g.fillRect(cx * 60, gy + cy * 60, 60, 60);
    } else if (bg === "rooftop") {
      g.fillStyle = grad(g, 0, gy, "#ff9966", "#ffd9a0"); g.fillRect(0, 0, W, gy); g.fillStyle = "#fff2c4"; g.beginPath(); g.arc(360, gy - 120, 90, 0, 6.3); g.fill();
      [[0, 300, 90], [90, 430, 110], [200, 340, 80], [280, 220, 100], [380, 400, 120], [500, 320, 90], [590, 450, 130]].forEach(function (b, q) { g.fillStyle = q % 2 ? "#6b4a6e" : "#7d5a80"; g.fillRect(b[0], gy - b[1], b[2], b[1]); });
      g.fillStyle = "#8d8d96"; g.fillRect(0, gy, W, H - gy); g.fillStyle = "#555"; g.fillRect(0, gy, W, 14); g.strokeStyle = "#444"; g.lineWidth = 6; for (var rl = 0; rl < 15; rl++) { g.beginPath(); g.moveTo(rl * 50, gy); g.lineTo(rl * 50, gy - 60); g.stroke(); } g.beginPath(); g.moveTo(0, gy - 60); g.lineTo(W, gy - 60); g.stroke();
    } else if (bg === "lobby") {
      g.fillStyle = grad(g, 0, gy, "#2a1a6e", "#7b4bd6"); g.fillRect(0, 0, W, gy);
      for (var cb = 0; cb < 9; cb++) { var bx = (cb * 97) % W, by = 90 + (cb * 61) % 330 + Math.sin(t * 1.5 + cb) * 14; g.fillStyle = cb % 2 ? "rgba(120,220,255,.55)" : "rgba(255,120,220,.55)"; g.fillRect(bx, by, 40 + cb % 3 * 12, 40 + cb % 3 * 12); }
      g.fillStyle = "#4a4f63"; g.fillRect(0, gy, W, H - gy); g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 3; for (var gx = 0; gx <= W; gx += 60) { g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx, H); g.stroke(); } for (var gz = gy; gz < H; gz += 60) { g.beginPath(); g.moveTo(0, gz); g.lineTo(W, gz); g.stroke(); }
      g.fillStyle = "rgba(120,255,200,.35)"; g.beginPath(); g.ellipse(360, gy + 150, 170, 38, 0, 0, 6.3); g.fill();
    } else if (bg === "cave") {
      g.fillStyle = grad(g, 0, gy, "#2a1f1a", "#4a3a30"); g.fillRect(0, 0, W, gy);
      g.fillStyle = "#1c1410"; for (var st = 0; st < 11; st++) { g.beginPath(); g.moveTo(st * 70 - 20, 0); g.lineTo(st * 70 + 40, 0); g.lineTo(st * 70 + 10, 90 + (st * 37) % 130); g.closePath(); g.fill(); }
      [[110, 0], [560, 1], [420, 2]].forEach(function (cr) { var pu = 0.6 + 0.4 * Math.sin(t * 2 + cr[1]); g.fillStyle = "rgba(90,220,255," + (0.25 * pu) + ")"; g.beginPath(); g.arc(cr[0], gy - 40, 70, 0, 6.3); g.fill(); g.fillStyle = "#7de3ff"; g.beginPath(); g.moveTo(cr[0] - 22, gy); g.lineTo(cr[0], gy - 90); g.lineTo(cr[0] + 22, gy); g.fill(); });
      g.fillStyle = "#3a2c24"; g.fillRect(0, gy, W, H - gy);
    } else if (bg === "space") {
      g.fillStyle = "#070a1f"; g.fillRect(0, 0, W, gy); g.fillStyle = "#fff"; for (var sp = 0; sp < 50; sp++) { var tw = 0.5 + 0.5 * Math.sin(t * 2 + sp); g.globalAlpha = 0.4 + 0.6 * tw; g.fillRect((sp * 83) % W, (sp * 47) % gy, 3, 3); } g.globalAlpha = 1;
      g.fillStyle = "#e8704a"; g.beginPath(); g.arc(520, 230, 100, 0, 6.3); g.fill(); g.fillStyle = "rgba(0,0,0,.18)"; g.beginPath(); g.arc(490, 200, 70, 0, 6.3); g.fill(); g.strokeStyle = "#f1c27a"; g.lineWidth = 8; g.beginPath(); g.ellipse(520, 230, 150, 30, -0.3, 0, 6.3); g.stroke();
      g.fillStyle = "#8f93a8"; g.fillRect(0, gy, W, H - gy); g.fillStyle = "rgba(0,0,0,.2)"; [[100, 60], [380, 120], [560, 40]].forEach(function (cr) { g.beginPath(); g.ellipse(cr[0], gy + cr[1] + 40, 50, 16, 0, 0, 6.3); g.fill(); });
    } else {   // street (default, like the flat reel: pale sky, bunting, small houses)
      g.fillStyle = grad(g, 0, gy, "#fdfaf3", "#f1ebdd"); g.fillRect(0, 0, W, gy); cloud(g, drift - 150, 150, 1);
      g.strokeStyle = "#555"; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 190); g.quadraticCurveTo(W / 2, 250, W, 190); g.stroke();
      for (var p = 0; p < 9; p++) { var px = 40 + p * 80, py = 190 + Math.sin(p / 8 * Math.PI) * 38; g.fillStyle = p % 2 ? "#e5484d" : "#6b4a2b"; g.beginPath(); g.moveTo(px - 12, py); g.lineTo(px + 12, py); g.lineTo(px, py + 30); g.fill(); }
      house(g, 30, gy, 170, 150, "#e6d6bf", "#9a5b3c"); house(g, 250, gy, 190, 190, "#f0e2cd", "#b86f4a"); house(g, 500, gy, 180, 160, "#dccab0", "#8f5638");
      g.fillStyle = "#e8dcc6"; g.fillRect(0, gy, W, H - gy);
    }
  }

  // ---- characters ----
  // Lip-sync: the real voice loudness drives the mouths of speaking characters. envelope() is pure; the renderer sets talkLevel per frame.
  var talk = { level: null }, TALKISH = { talk: 1, point: 1, wave: 1, hold_up: 1, angry: 1 };
  function envelope(samples, rate) {
    var win = Math.max(1, Math.round(rate / 60)), n = Math.floor(samples.length / win), v = new Float32Array(n), i, j, sum;
    for (i = 0; i < n; i++) { sum = 0; for (j = 0; j < win; j++) { var x = samples[i * win + j]; sum += x * x; } v[i] = Math.sqrt(sum / win); }
    var sorted = Array.prototype.slice.call(v).sort(function (a, b) { return a - b; }), ref = sorted[Math.floor(sorted.length * 0.95)] || 1e-6;
    return function (t) { var k = Math.floor(t * 60); if (k < 0 || k >= n) return 0; var m = (v[k] + (v[k + 1] || v[k])) / 2 / ref; return Math.max(0, Math.min(1, m)); };
  }
  function pose(act, t, p) {
    var s = Math.sin, P = pose0(act, t, p);
    if (talk.level != null && TALKISH[act]) P.mouth = talk.level < 0.08 ? 0 : 0.2 + talk.level * 0.8;
    return P;
  }
  function pose0(act, t, p) {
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
    else if (act === "shrug") { P.aL = 1.1 + s(t * 2) * 0.05; P.aR = -1.1 - s(t * 2) * 0.05; P.dy = -Math.max(0, s(t * 3)) * 10; P.tilt = s(t * 1.5) * 0.12; P.mouth = -0.4; P.bob = s(t * 2) * 2; }
    else if (act === "laugh") { P.dy = -Math.abs(s(t * 9)) * 16; P.tilt = s(t * 9) * 0.12; P.mouth = 0.9 + 0.1 * s(t * 18); P.aL = 0.5 + s(t * 9) * 0.3; P.aR = -0.5 - s(t * 9) * 0.3; P.eyes = 0; }
    else if (act === "angry") { P.dx = s(t * 45) * 3; P.aL = 0.45; P.aR = -0.45; P.mouth = 0.6 + 0.2 * s(t * 14); P.eyes = 0.8; P.tilt = 0.06; P.lL = 0.2; P.lR = -0.2; }
    else if (act === "think") { P.aR = -2.35; P.aL = 0.1; P.tilt = 0.14 + s(t * 1.2) * 0.04; P.mouth = 0; P.eyes = 1.1; P.bob = s(t * 1.6) * 2; }
    else if (act === "dance") { P.dy = -Math.abs(s(t * 6)) * 26; P.dx = s(t * 3) * 34; P.aL = 1.2 + s(t * 6) * 1.1; P.aR = -1.2 + s(t * 6 + 3) * 1.1; P.lL = s(t * 6) * 0.4; P.lR = -s(t * 6) * 0.4; P.tilt = s(t * 3) * 0.18; P.mouth = 0.7; }
    else if (act === "facepalm") { P.aR = -2.9; P.aL = 0.1; P.tilt = 0.22; P.mouth = -1; P.eyes = 0; P.bob = s(t * 1.4) * 2; }
    else if (act === "sleep") { P.rot = 1.5; P.eyes = 0; P.mouth = 0; P.aL = 0.4; P.aR = -0.4; }
    else {
      // A neutral/standing character must never look like a frozen cut-out.
      // Small weight shifts, breathing, arm sway and a soft head/torso drift
      // continue even when FRIDAY chooses a quiet reaction shot.
      P.dx = s(t * 1.35) * 7;
      P.bob = s(t * 2.4) * 4;
      P.tilt = s(t * 1.1) * 0.035;
      P.aL = 0.18 + s(t * 2.0) * 0.12;
      P.aR = -0.18 + s(t * 2.0 + 0.9) * 0.12;
      P.lL = s(t * 1.3) * 0.045;
      P.lR = -s(t * 1.3) * 0.045;
    }
    if (P.eyes === 1 && (t % 3.3) < 0.12) P.eyes = 0;   // blink
    return P;
  }
  function limb(g, x, y, len, ang, w, col, blocky) {
    g.save(); g.translate(x, y); g.rotate(ang);
    if (blocky) { box3d(g, -w / 2, 0, w, len, col); } else { g.strokeStyle = col; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, len); g.stroke(); }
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
    var blocky = o.look === "blocky", kai = o.accessory === "kai", bandit = o.accessory === "bandit", s = (o.s || 1.25) * (bandit ? 1.16 : 1), P = pose(o.act, o.t, o.p), col = COLORS[o.color] || COLORS.blue, skin = blocky ? "#f2c94c" : kai ? "#e9dccf" : bandit ? "#d5b394" : "#ffffff";
    var legL = 100, torso = 92, head = 40, armL = 78;
    g.save(); g.translate(o.x + P.dx, o.y + P.dy); g.scale(o.flip ? -s : s, s);
    if (P.rot) { g.translate(0, -8); g.rotate(P.rot * (o.flip ? -1 : 1)); g.translate(0, 8); }
    if (o.act === "fall" || o.act === "sleep") g.translate(0, P.rot ? 0 : 0);
    g.rotate(P.tilt * 0.3);
    var hipY = -legL, shY = hipY - torso + P.bob;
    var lw = blocky ? 24 : 9, aw = blocky ? 20 : 8, ink = blocky ? col : "#1b1b1b";
    limb(g, -10, hipY, legL, P.lL, lw, blocky ? "#37507a" : ink, blocky); limb(g, 10, hipY, legL, P.lR, lw, blocky ? "#37507a" : ink, blocky);
    if (blocky) { box3d(g, -34, shY, 68, torso + 6, col); } else { g.strokeStyle = ink; g.lineWidth = 9; g.lineCap = "round"; g.beginPath(); g.moveTo(0, shY); g.lineTo(0, hipY); g.stroke(); }
    if (!blocky && kai) {   // worn brown cloak behind a faded charcoal tunic
      g.fillStyle = "#5b3f27"; g.strokeStyle = "#1b1b1b"; g.lineWidth = 5; g.beginPath(); g.moveTo(-24, shY + 2); g.quadraticCurveTo(-52, hipY + 6, -34, hipY + 56); g.lineTo(34, hipY + 56); g.quadraticCurveTo(52, hipY + 6, 24, shY + 2); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#4b4b55"; g.beginPath(); g.moveTo(-19, shY + 4); g.lineTo(19, shY + 4); g.lineTo(22, hipY + 24); g.lineTo(-22, hipY + 24); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = "#2c2c33"; g.lineWidth = 3; g.beginPath(); g.moveTo(-8, hipY + 6); g.lineTo(2, hipY + 14); g.stroke();
    } else if (!blocky && bandit) {   // dirty leather armour
      g.fillStyle = "#3a2d24"; g.strokeStyle = "#1b1b1b"; g.lineWidth = 5; g.beginPath(); g.moveTo(-30, shY + 2); g.lineTo(30, shY + 2); g.lineTo(26, hipY + 20); g.lineTo(-26, hipY + 20); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = "#6a553f"; g.lineWidth = 3; g.beginPath(); g.moveTo(-26, shY + 26); g.lineTo(26, shY + 26); g.moveTo(-24, shY + 52); g.lineTo(24, shY + 52); g.stroke();
    }
    limb(g, -(blocky ? 40 : 4), shY + 10, armL, P.aL, aw, blocky ? skin : ink, blocky); limb(g, (blocky ? 40 : 4), shY + 10, armL, P.aR, aw, blocky ? skin : ink, blocky);
    var hy = shY - head - (blocky ? 6 : 2);
    g.save(); g.translate(0, hy); g.rotate(P.tilt);
    if (blocky) { box3d(g, -head, -head, head * 2, head * 2, skin); face(g, 0, 0, head, P, true); }
    else { g.fillStyle = skin; g.strokeStyle = "#1b1b1b"; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, head, 0, 6.3); g.fill(); g.stroke(); face(g, 0, 0, head, P, false); }
    if (!blocky && kai) {   // messy black hair with uneven bangs, brown hood falling around the head
      g.fillStyle = "#6b4a2e"; g.strokeStyle = "#1b1b1b"; g.lineWidth = 5; g.beginPath(); g.arc(0, -2, head * 1.28, Math.PI * 0.82, Math.PI * 2.18); g.arc(0, 4, head * 1.02, Math.PI * 2.1, Math.PI * 0.9, true); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = "#14141a"; g.beginPath(); g.moveTo(-head * 0.95, -head * 0.15); g.lineTo(-head * 0.7, -head * 0.55); g.lineTo(-head * 0.5, -head * 0.25); g.lineTo(-head * 0.3, -head * 0.62); g.lineTo(-head * 0.05, -head * 0.2); g.lineTo(head * 0.2, -head * 0.6); g.lineTo(head * 0.45, -head * 0.22); g.lineTo(head * 0.72, -head * 0.5); g.lineTo(head * 0.95, -head * 0.1); g.arc(0, 0, head * 0.99, -0.1, Math.PI + 0.1, true); g.closePath(); g.fill();
      g.fillStyle = "rgba(60,60,70,.35)"; g.beginPath(); g.ellipse(-head * 0.3, head * 0.05, head * 0.2, head * 0.08, 0, 0, 6.3); g.ellipse(head * 0.3, head * 0.05, head * 0.2, head * 0.08, 0, 0, 6.3); g.fill();   // tired shadows under the eyes
    } else if (!blocky && bandit) {   // scar and a cruel brow
      g.strokeStyle = "#8f2d2d"; g.lineWidth = 5; g.beginPath(); g.moveTo(head * 0.15, -head * 0.62); g.lineTo(head * 0.5, head * 0.18); g.stroke(); g.strokeStyle = "#1b1b1b"; g.lineWidth = 3; for (var sc = 0; sc < 3; sc++) { g.beginPath(); g.moveTo(head * (0.2 + sc * 0.1) - 6, -head * (0.45 - sc * 0.3)); g.lineTo(head * (0.2 + sc * 0.1) + 6, -head * (0.45 - sc * 0.3) + 4); g.stroke(); }
      g.fillStyle = "#2a2018"; g.beginPath(); g.arc(0, -head * 0.12, head * 1.01, Math.PI * 1.08, Math.PI * 1.92); g.closePath(); g.fill();
    }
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
    else if (name === "rat") { var hop = Math.abs(Math.sin(t * 5)) * 10; g.translate(0, -hop); g.fillStyle = "#8a8f9c"; g.strokeStyle = ink; g.lineWidth = 5; g.beginPath(); g.ellipse(0, -30, 44, 26, 0, 0, 6.3); g.fill(); g.stroke(); g.beginPath(); g.ellipse(46, -38, 24, 18, 0.2, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = "#ffb3c1"; g.beginPath(); g.arc(34, -56, 11, 0, 6.3); g.fill(); g.stroke(); g.beginPath(); g.arc(52, -58, 10, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = "#ff6b8b"; g.beginPath(); g.arc(68, -38, 5, 0, 6.3); g.fill(); g.fillStyle = ink; g.beginPath(); g.arc(50, -42, 3.5, 0, 6.3); g.fill(); g.strokeStyle = "#8a8f9c"; g.lineWidth = 4; g.beginPath(); g.moveTo(-42, -26); g.quadraticCurveTo(-90, -10 + Math.sin(t * 6) * 16, -86, -54); g.stroke(); g.strokeStyle = ink; g.lineWidth = 2; g.beginPath(); g.moveTo(62, -36); g.lineTo(88, -42); g.moveTo(62, -32); g.lineTo(88, -30); g.stroke(); }
    else if (name === "bird") { g.translate(0, -90 + Math.sin(t * 3) * 10); g.fillStyle = "#4aa3ff"; g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.ellipse(0, 0, 30, 22, 0, 0, 6.3); g.fill(); g.stroke(); g.beginPath(); g.arc(26, -14, 15, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = "#ffb703"; g.beginPath(); g.moveTo(39, -16); g.lineTo(56, -12); g.lineTo(39, -8); g.fill(); g.fillStyle = "#2f7fd6"; g.beginPath(); g.moveTo(-6, -4); g.lineTo(-34, -26 + Math.sin(t * 14) * 18); g.lineTo(8, -6); g.fill(); g.fillStyle = ink; g.beginPath(); g.arc(28, -17, 3, 0, 6.3); g.fill(); }
    else if (name === "money_bag") { g.fillStyle = "#b98a4e"; g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.moveTo(-18, -78); g.quadraticCurveTo(-60, -40, -42, -4); g.lineTo(42, -4); g.quadraticCurveTo(60, -40, 18, -78); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#d9b26f"; g.fillRect(-20, -84, 40, 12); g.strokeRect(-20, -84, 40, 12); g.fillStyle = "#fff3c4"; g.font = "bold 38px Arial"; g.textAlign = "center"; g.fillText("$", 0, -28); }
    else if (name === "coin_stack") { for (var cs = 0; cs < 5; cs++) { g.fillStyle = "#ffd23f"; g.strokeStyle = "#b8860b"; g.lineWidth = 4; g.beginPath(); g.ellipse(((cs % 2) ? 5 : -3), -12 - cs * 14, 34, 11, 0, 0, 6.3); g.fill(); g.stroke(); } g.fillStyle = "#b8860b"; g.font = "bold 20px Arial"; g.textAlign = "center"; g.fillText("$", 0, -66); }
    else if (name === "trophy") { g.fillStyle = "#ffd23f"; g.strokeStyle = "#b8860b"; g.lineWidth = 5; g.beginPath(); g.moveTo(-34, -96); g.lineTo(34, -96); g.quadraticCurveTo(30, -44, 0, -40); g.quadraticCurveTo(-30, -44, -34, -96); g.fill(); g.stroke(); g.beginPath(); g.arc(-38, -78, 14, 1.6, 4.7); g.stroke(); g.beginPath(); g.arc(38, -78, 14, -1.6, 1.6); g.stroke(); g.fillRect(-6, -40, 12, 24); g.fillRect(-26, -16, 52, 14); var sh = 0.5 + 0.5 * Math.sin(t * 4); g.fillStyle = "rgba(255,255,255," + (0.4 + 0.5 * sh) + ")"; g.fillRect(-18, -88, 7, 28); }
    else if (name === "chat") { g.translate(0, -120 + Math.sin(t * 2) * 6); g.fillStyle = "#ffffff"; g.strokeStyle = ink; g.lineWidth = 5; rr(g, -70, -44, 140, 80, 22); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-30, 36); g.lineTo(-44, 62); g.lineTo(-8, 36); g.fill(); g.fillStyle = ink; for (var dt = 0; dt < 3; dt++) { g.beginPath(); g.arc(-28 + dt * 28, -4 - Math.max(0, Math.sin(t * 6 - dt)) * 10, 8, 0, 6.3); g.fill(); } }
    else if (name === "screen") { g.fillStyle = "#222"; g.strokeStyle = ink; g.lineWidth = 5; rr(g, -64, -120, 128, 90, 8); g.fill(); g.fillStyle = (Math.floor(t * 3) % 2) ? "#ff3b3b" : "#7dffb0"; g.font = "bold 22px monospace"; g.textAlign = "center"; g.fillText((Math.floor(t * 3) % 2) ? "ERROR" : "OK", 0, -68); g.fillStyle = "#555"; g.fillRect(-8, -30, 16, 24); g.fillRect(-36, -8, 72, 8); g.fillStyle = "rgba(125,255,176,.25)"; g.fillRect(-56, -112 + ((t * 40) % 70), 112, 6); }
    else if (name === "portal") { var rot = t * 2; for (var pr = 0; pr < 4; pr++) { g.strokeStyle = ["#7c3aed", "#38bdf8", "#c084fc", "#22d3ee"][pr]; g.lineWidth = 12 - pr * 2; g.globalAlpha = 0.9; g.beginPath(); g.ellipse(0, -90, 58 - pr * 9, 96 - pr * 14, 0, rot + pr, rot + pr + 4.2); g.stroke(); } g.globalAlpha = 1; var pg = g.createRadialGradient(0, -90, 8, 0, -90, 80); pg.addColorStop(0, "rgba(180,120,255,.55)"); pg.addColorStop(1, "rgba(180,120,255,0)"); g.fillStyle = pg; g.fillRect(-90, -190, 180, 200); }
    else if (name === "necro_sword") {   // Ironvale: ancient black blade, jagged edge, skull guard, faint purple glow
      g.rotate(-0.35 + Math.sin(t * 2) * 0.05); var gl = 0.5 + 0.5 * Math.sin(t * 3);
      g.save(); g.shadowColor = "rgba(150,70,255," + (0.5 + 0.4 * gl) + ")"; g.shadowBlur = 26;
      g.fillStyle = "#17141c"; g.strokeStyle = "#8a4bff"; g.lineWidth = 3; g.beginPath(); g.moveTo(-9, -44); g.lineTo(-11, -96); g.lineTo(-7, -120); g.lineTo(-11, -150); g.lineTo(-3, -172); g.lineTo(2, -186); g.lineTo(9, -152); g.lineTo(6, -122); g.lineTo(11, -96); g.lineTo(9, -44); g.closePath(); g.fill(); g.stroke(); g.restore();
      g.strokeStyle = "rgba(170,110,255," + (0.35 + 0.4 * gl) + ")"; g.lineWidth = 2; for (var q = 0; q < 4; q++) { g.beginPath(); g.moveTo(-4, -60 - q * 28); g.lineTo(3, -70 - q * 28); g.stroke(); }
      g.fillStyle = "#2a2430"; g.strokeStyle = ink; g.lineWidth = 4; g.fillRect(-30, -50, 60, 10); g.strokeRect(-30, -50, 60, 10);   // guard
      g.fillStyle = "#d9d4cf"; g.beginPath(); g.arc(0, -52, 12, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = "#17141c"; g.fillRect(-7, -56, 5, 6); g.fillRect(2, -56, 5, 6); g.fillRect(-2, -48, 4, 5);   // skull
      g.fillStyle = "#14110f"; g.fillRect(-6, -40, 12, 40); g.strokeStyle = "#3a2f28"; g.lineWidth = 2; for (var w = 0; w < 5; w++) { g.beginPath(); g.moveTo(-6, -36 + w * 8); g.lineTo(6, -30 + w * 8); g.stroke(); }
    }
    else if (name === "sword") { g.rotate(-0.35 + Math.sin(t * 2) * 0.05); g.fillStyle = "#dfe6ef"; g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.moveTo(-8, -40); g.lineTo(-8, -150); g.lineTo(0, -168); g.lineTo(8, -150); g.lineTo(8, -40); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#b8860b"; g.fillRect(-28, -44, 56, 10); g.fillStyle = "#6b4a2b"; g.fillRect(-6, -34, 12, 34); }
    else if (name === "crown") { g.translate(0, Math.sin(t * 3) * 5); g.fillStyle = "#ffd23f"; g.strokeStyle = "#b8860b"; g.lineWidth = 5; g.beginPath(); g.moveTo(-40, -20); g.lineTo(-46, -76); g.lineTo(-20, -48); g.lineTo(0, -86); g.lineTo(20, -48); g.lineTo(46, -76); g.lineTo(40, -20); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#e5484d"; g.beginPath(); g.arc(0, -36, 7, 0, 6.3); g.fill(); }
    else if (name === "bomb") { g.fillStyle = "#222"; g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.arc(0, -32, 32, 0, 6.3); g.fill(); g.stroke(); g.strokeStyle = "#b98a4e"; g.lineWidth = 6; g.beginPath(); g.moveTo(14, -58); g.quadraticCurveTo(30, -80, 44, -74); g.stroke(); g.fillStyle = (Math.floor(t * 10) % 2) ? "#ffd23f" : "#ff7b00"; g.beginPath(); g.arc(46, -76, 8 + Math.sin(t * 30) * 3, 0, 6.3); g.fill(); g.fillStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.arc(-10, -44, 9, 0, 6.3); g.fill(); }
    else if (name === "gem") { var gp = 0.5 + 0.5 * Math.sin(t * 4); g.translate(0, -40 + Math.sin(t * 2.5) * 6); g.fillStyle = "#35d6f2"; g.strokeStyle = "#0e7490"; g.lineWidth = 4; g.beginPath(); g.moveTo(-34, -14); g.lineTo(-18, -38); g.lineTo(18, -38); g.lineTo(34, -14); g.lineTo(0, 38); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = "rgba(255,255,255,.7)"; g.beginPath(); g.moveTo(-34, -14); g.lineTo(34, -14); g.moveTo(-18, -38); g.lineTo(-8, -14); g.lineTo(0, 38); g.stroke(); g.fillStyle = "rgba(255,255,255," + (0.3 + 0.6 * gp) + ")"; g.beginPath(); g.arc(42, -36, 5 + gp * 4, 0, 6.3); g.fill(); }
    else if (name === "fire") { for (var fl = 0; fl < 3; fl++) { var fh = 70 - fl * 18 + Math.sin(t * 9 + fl * 2) * 10, fw = 34 - fl * 8; g.fillStyle = ["#ff5a1f", "#ff9f1c", "#ffe066"][fl]; g.beginPath(); g.moveTo(-fw, 0); g.quadraticCurveTo(-fw - 8, -fh * 0.6, 0, -fh - 20); g.quadraticCurveTo(fw + 8, -fh * 0.6, fw, 0); g.closePath(); g.fill(); } }
    else if (name === "star") { g.translate(0, -50 + Math.sin(t * 3) * 6); g.rotate(Math.sin(t * 2) * 0.2); g.fillStyle = "#ffd23f"; g.strokeStyle = "#b8860b"; g.lineWidth = 4; g.beginPath(); for (var sk = 0; sk < 10; sk++) { var sa = -1.57 + sk * 0.628, sr = sk % 2 ? 16 : 38; g.lineTo(Math.cos(sa) * sr, Math.sin(sa) * sr); } g.closePath(); g.fill(); g.stroke(); }
    else if (name === "question" || name === "exclaim") { var q = name === "question"; g.translate(0, -150 + Math.sin(t * 4) * 8); g.fillStyle = q ? "#3b82f6" : "#e5484d"; g.strokeStyle = "#fff"; g.lineWidth = 6; g.font = "900 120px Impact, Arial Black, sans-serif"; g.textAlign = "center"; g.strokeText(q ? "?" : "!", 0, 0); g.fillText(q ? "?" : "!", 0, 0); }
    else if (name === "tire") { g.translate(0, -Math.abs(Math.sin(t * 1.5)) * 4); g.rotate(t * 0.8); g.fillStyle = "#23262d"; g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.arc(0, -46, 46, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = "#9aa3b2"; g.beginPath(); g.arc(0, -46, 20, 0, 6.3); g.fill(); g.stroke(); g.strokeStyle = "#4a4f5a"; g.lineWidth = 4; for (var tk = 0; tk < 10; tk++) { var ta = tk * 0.628; g.beginPath(); g.moveTo(Math.cos(ta) * 36, -46 + Math.sin(ta) * 36); g.lineTo(Math.cos(ta) * 44, -46 + Math.sin(ta) * 44); g.stroke(); } }
    else if (name === "balloon") { g.translate(Math.sin(t * 1.5) * 8, -100 + Math.sin(t * 2) * 8); g.fillStyle = "#e5484d"; g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.ellipse(0, 0, 36, 44, 0, 0, 6.3); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-6, 44); g.lineTo(6, 44); g.lineTo(0, 54); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = "#444"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 54); g.quadraticCurveTo(10, 90, -4, 120); g.stroke(); g.fillStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.ellipse(-12, -16, 7, 12, -0.4, 0, 6.3); g.fill(); }
    else if (name === "shoe") { g.fillStyle = "#f4f4f4"; g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.moveTo(-50, -8); g.lineTo(-50, -52); g.quadraticCurveTo(-20, -60, -4, -40); g.quadraticCurveTo(24, -34, 46, -18); g.lineTo(52, -8); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#3b82f6"; g.beginPath(); g.moveTo(-50, -34); g.quadraticCurveTo(-24, -44, -8, -30); g.lineTo(-8, -20); g.lineTo(-50, -20); g.closePath(); g.fill(); g.fillStyle = "#23262d"; g.fillRect(-54, -10, 108, 12); g.strokeRect(-54, -10, 108, 12); }
    else if (name === "car") { g.translate(0, -Math.abs(Math.sin(t * 6)) * 2); g.fillStyle = "#e5484d"; g.strokeStyle = ink; g.lineWidth = 5; rr(g, -92, -62, 184, 40, 12); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-52, -62); g.lineTo(-34, -96); g.lineTo(34, -96); g.lineTo(56, -62); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#cfe8ff"; g.beginPath(); g.moveTo(-40, -64); g.lineTo(-28, -90); g.lineTo(-2, -90); g.lineTo(-2, -64); g.closePath(); g.fill(); g.beginPath(); g.moveTo(6, -64); g.lineTo(6, -90); g.lineTo(30, -90); g.lineTo(46, -64); g.closePath(); g.fill(); [-52, 52].forEach(function (wx) { g.fillStyle = "#23262d"; g.beginPath(); g.arc(wx, -22, 22, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = "#9aa3b2"; g.beginPath(); g.arc(wx, -22, 9, 0, 6.3); g.fill(); }); }
    else if (name === "plane") { g.translate(Math.sin(t * 1.2) * 30, -150 + Math.sin(t * 2) * 8); g.rotate(-0.12); g.fillStyle = "#f4f4f4"; g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.ellipse(0, 0, 90, 20, 0, 0, 6.3); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-8, -4); g.lineTo(-44, -52); g.lineTo(-22, -52); g.lineTo(24, -4); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-8, 4); g.lineTo(-44, 44); g.lineTo(-22, 44); g.lineTo(24, 4); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#e5484d"; g.beginPath(); g.moveTo(-80, -8); g.lineTo(-96, -34); g.lineTo(-70, -10); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#cfe8ff"; g.beginPath(); g.ellipse(58, -4, 14, 8, 0, 0, 6.3); g.fill(); }
    else if (name === "rocket") { g.translate(0, -Math.abs(Math.sin(t * 2)) * 14); g.fillStyle = "#f4f4f4"; g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -150); g.quadraticCurveTo(40, -100, 28, -30); g.lineTo(-28, -30); g.quadraticCurveTo(-40, -100, 0, -150); g.fill(); g.stroke(); g.fillStyle = "#e5484d"; g.beginPath(); g.moveTo(0, -150); g.quadraticCurveTo(22, -126, 24, -112); g.lineTo(-24, -112); g.quadraticCurveTo(-22, -126, 0, -150); g.fill(); g.fillStyle = "#7fd1ff"; g.beginPath(); g.arc(0, -84, 13, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = "#e5484d"; g.beginPath(); g.moveTo(-28, -50); g.lineTo(-52, -20); g.lineTo(-28, -30); g.moveTo(28, -50); g.lineTo(52, -20); g.lineTo(28, -30); g.fill(); g.fillStyle = "#ffb703"; g.beginPath(); g.moveTo(-16, -30); g.lineTo(0, -4 + Math.sin(t * 25) * 14); g.lineTo(16, -30); g.fill(); }
    else if (name === "gun") { g.translate(-12, 0); g.scale(0.85, 0.85); g.rotate(-0.12); g.fillStyle = "#3b4351"; g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.rect(-50, -112, 100, 30); g.fill(); g.stroke(); g.fillStyle = "#2a303b"; g.beginPath(); g.rect(46, -106, 30, 18); g.fill(); g.stroke(); g.fillStyle = "#6b4a2b"; g.beginPath(); g.moveTo(-46, -82); g.lineTo(-16, -82); g.lineTo(-28, -28); g.lineTo(-58, -28); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.arc(-2, -76, 13, 0, 3.14); g.stroke(); }
    else if (name === "dagger") { g.rotate(0.3); g.fillStyle = "#cfd8e3"; g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.moveTo(-9, -50); g.lineTo(-7, -120); g.lineTo(0, -140); g.lineTo(7, -120); g.lineTo(9, -50); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#7a2e2e"; g.fillRect(-22, -54, 44, 9); g.fillStyle = "#2b2b2b"; g.fillRect(-6, -46, 12, 30); g.beginPath(); g.arc(0, -12, 9, 0, 6.3); g.fill(); g.stroke(); }
    else if (name === "shield") { g.fillStyle = "#3b6fd9"; g.strokeStyle = ink; g.lineWidth = 5; g.beginPath(); g.moveTo(-46, -130); g.lineTo(46, -130); g.lineTo(46, -80); g.quadraticCurveTo(46, -28, 0, -8); g.quadraticCurveTo(-46, -28, -46, -80); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#ffd23f"; g.fillRect(-6, -120, 12, 96); g.fillRect(-38, -86, 76, 12); }
    else if (name === "map") { g.rotate(-0.08); g.fillStyle = "#f3e2b3"; g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.moveTo(-60, -120); g.lineTo(-20, -110); g.lineTo(20, -120); g.lineTo(60, -110); g.lineTo(60, -30); g.lineTo(20, -40); g.lineTo(-20, -30); g.lineTo(-60, -40); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = "#c0392b"; g.setLineDash([8, 8]); g.beginPath(); g.moveTo(-42, -52); g.quadraticCurveTo(-10, -110, 20, -72); g.lineTo(42, -96); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(36, -104); g.lineTo(48, -90); g.moveTo(48, -104); g.lineTo(36, -90); g.stroke(); }
    else if (name === "flashlight") { g.translate(-30, 0); g.rotate(-0.35); g.fillStyle = "#444"; g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.rect(-50, -70, 70, 30); g.fill(); g.stroke(); g.fillStyle = "#ffd23f"; g.beginPath(); g.rect(20, -78, 16, 46); g.fill(); g.stroke(); var fb = g.createLinearGradient(36, 0, 150, 0); fb.addColorStop(0, "rgba(255,240,150,0.75)"); fb.addColorStop(1, "rgba(255,240,150,0)"); g.fillStyle = fb; g.beginPath(); g.moveTo(36, -72); g.lineTo(150, -118); g.lineTo(150, 6); g.lineTo(36, -38); g.closePath(); g.fill(); }
    else if (name === "backpack") { g.fillStyle = "#d9534f"; g.strokeStyle = ink; g.lineWidth = 5; g.beginPath(); g.moveTo(-42, -100); g.quadraticCurveTo(0, -132, 42, -100); g.lineTo(42, -14); g.lineTo(-42, -14); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#b23a36"; g.fillRect(-30, -64, 60, 34); g.strokeRect(-30, -64, 60, 34); g.beginPath(); g.arc(0, -112, 10, 3.14, 6.28); g.stroke(); }
    g.restore();
  }

  // little extras that sell the feeling: sweat, sparkles, anger puffs
  function effects(g, act, x, y, t) {
    g.save(); g.lineCap = "round";
    if (act === "scared" || act === "jump_scare") { g.fillStyle = "#8fd3ff"; for (var d = 0; d < 3; d++) { var ph = (t * 2.2 + d / 3) % 1; g.beginPath(); g.ellipse(x + (d - 1) * 46 + (d % 2 ? 30 : -30), y - 20 + ph * 70, 6, 10, 0, 0, 6.3); g.globalAlpha = 1 - ph; g.fill(); } }
    else if (act === "happy" || act === "dance" || act === "laugh") { g.fillStyle = "#ffd23f"; for (var q = 0; q < 5; q++) { var a = t * 2 + q * 1.26, rr3 = 80 + (q % 2) * 24; g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 6 + q); g.beginPath(); g.arc(x + Math.cos(a) * rr3, y + Math.sin(a) * rr3 * 0.6, 5, 0, 6.3); g.fill(); } }
    else if (act === "angry") { g.strokeStyle = "#e5484d"; g.lineWidth = 6; for (var k = 0; k < 3; k++) { var sh = Math.sin(t * 14 + k) * 4; g.beginPath(); g.moveTo(x + 46 + k * 12 + sh, y - 70 - k * 16); g.lineTo(x + 70 + k * 12 + sh, y - 90 - k * 16); g.stroke(); } }
    else if (act === "think") { g.fillStyle = "#fff"; g.strokeStyle = "#1b1b1b"; g.lineWidth = 3; [[58, -40, 7], [84, -70, 11], [122, -112, 22]].forEach(function (c) { g.beginPath(); g.arc(x + c[0], y + c[1], c[2], 0, 6.3); g.fill(); g.stroke(); }); g.fillStyle = "#1b1b1b"; g.font = "bold 26px Arial"; g.textAlign = "center"; g.fillText("?", x + 122, y - 103); }
    g.restore();
  }

  // One frame of a scene. `p` is progress through the scene (0..1), `t` is the video time, `lt` is time since this scene began.
  function drawSceneRaw(g, W, H, look, story, scene, t, p, lt) {
    lt = lt == null ? t : lt;
    if (look === "roblox3d" && J.world3d && typeof document !== "undefined") { J.world3d.drawScene(g, W, H, story, scene, t, p, lt); return; }
    var cam = scene.cam || "push_in", z = 1, sx = 0, sy = 0, tilt = 0;
    if (cam === "push_in") z = 1 + 0.06 * p; else if (cam === "zoom_in") z = 1 + 0.16 * Math.min(1, lt / 1.2); else if (cam === "zoom_out") z = 1.16 - 0.16 * Math.min(1, lt / 1.2);
    else if (cam === "shake") { z = 1.04; sx = Math.sin(t * 61) * 7; sy = Math.cos(t * 53) * 7; }
    else if (cam === "pan_left") sx = Math.sin(p * Math.PI) * 44;
    else if (cam === "pan_right") sx = -Math.sin(p * Math.PI) * 44;
    else if (cam === "orbit") { z = 1.08; tilt = Math.sin(p * Math.PI) * 0.045; }
    else if (cam === "over_shoulder") z = 1.18;
    else if (cam === "wide") z = 0.88;
    g.save(); g.translate(W / 2 + sx, H * 0.45 + sy); if (look === "blocky") { g.rotate(Math.sin(t * 0.7) * 0.012); z *= 1.03; } g.rotate(tilt); g.scale(z, z); g.translate(-W / 2, -H * 0.45);
    background(g, W, H, scene.bg, t); if (look === "blocky") floor3d(g, W, H, t);
    var gy = H * GROUND, n = scene.chars.length, ease = Math.min(1, lt / 0.35); ease = 1 - (1 - ease) * (1 - ease);
    scene.chars.forEach(function (a, i) {
      var c = story.characters.filter(function (x) { return x.id === a.id; })[0] || story.characters[0], x = W * (POS[a.pos] || 0.5);
      var slide = (1 - ease) * (a.pos === "left" ? -260 : a.pos === "right" ? 260 : 0), drop = a.pos === "center" ? (1 - ease) * -80 : 0, travel = 0, lift = 0;
      if (a.move === "enter_left") travel = (1 - ease) * -W * 0.42;
      else if (a.move === "enter_right") travel = (1 - ease) * W * 0.42;
      else if (a.move === "exit_left") travel = -Math.min(1, p * 1.15) * W * 0.38;
      else if (a.move === "exit_right") travel = Math.min(1, p * 1.15) * W * 0.38;
      else if (a.move === "cross_left") travel = (0.5 - p) * W * 0.34;
      else if (a.move === "cross_right") travel = (p - 0.5) * W * 0.34;
      else if (a.move === "jump") lift = -Math.sin(p * Math.PI) * 100;
      x += travel; var flip = x > W / 2 && n > 1;
      g.fillStyle = "rgba(0,0,0,.18)"; g.beginPath(); g.ellipse(x + slide, gy + 156 + lift, 74 * (n > 2 ? 0.8 : 1), 14, 0, 0, 6.3); g.fill();
      var f = figure(g, { look: look, x: x + slide, y: gy + 150 + drop + lift, s: n > 2 ? 1.0 : 1.3, act: a.act, t: a.act === "jump_scare" ? lt : t + i * 0.37, p: p, color: c.color, accessory: c.accessory, flip: flip });
      if (a.act !== "sleep" && a.act !== "fall") effects(g, a.act, f.handX, f.handY - 120, t);
      if (a.prop && a.prop !== "none") { if (a.act === "hold_up") prop(g, a.prop, f.handX, f.handY - 10, 0.8, t); else prop(g, a.prop, a.prop === "eye" ? W / 2 : x + (flip ? -170 : 170), a.prop === "eye" ? gy : gy + 150, a.prop === "eye" ? 1.6 : 1.7, t); }
    });
    g.restore();
    if (J.world3d && J.world3d.atmosphere) { J.world3d.atmosphere(g, W, H, scene.bg, t, 0.8); J.world3d.cinematicGrade(g, W, H, scene.bg, t); }
    else if (scene.bg === "night" || scene.bg === "haunted") { var vg = g.createRadialGradient(W / 2, H * 0.45, H * 0.25, W / 2, H * 0.45, H * 0.75); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.55)"); g.fillStyle = vg; g.fillRect(0, 0, W, H); }
  }

  // Self-healing draw: a bug or odd data in one frame must never kill a whole render. Falls back 3D -> blocky -> stickman -> plain.
  function rnd(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function fxLayer(g, W, H, scene, t, lt) {
    var fx = scene && scene.fx; if (!fx || fx === "none") return;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; var i;
    if (fx === "crowd") {
      var cols = ["#e5484d", "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#ec4899"];
      for (i = 0; i < 18; i++) {
        var dir = i % 2 ? 1 : -1, sp = 70 + rnd(i) * 120, x = (((rnd(i + 9) * W + dir * lt * sp) % (W + 80)) + W + 80) % (W + 80) - 40, row = i % 3, y = H * (0.60 + row * 0.045), sc = 0.8 + row * 0.25, k = lt * 9 + i;
        g.save(); g.translate(x + Math.sin(k * 1.7) * 3, y); g.scale(sc, sc);
        g.strokeStyle = "#1c1c28"; g.lineWidth = 4; g.fillStyle = cols[i % 6]; g.beginPath(); g.moveTo(0, -34); g.lineTo(0, -12); g.stroke();
        g.beginPath(); g.moveTo(0, -12); g.lineTo(-8 * Math.sin(k * 1.3), 8); g.moveTo(0, -12); g.lineTo(8 * Math.sin(k * 1.3), 8); g.stroke();
        g.beginPath(); g.moveTo(0, -28); g.lineTo(-11, -44 + Math.sin(k) * 5); g.moveTo(0, -28); g.lineTo(11, -44 - Math.sin(k) * 5); g.stroke();
        g.beginPath(); g.arc(0, -42, 9, 0, 6.3); g.fill(); g.stroke(); g.restore();
      }
    } else if (fx === "debris") {
      for (i = 0; i < 46; i++) { var h = rnd(i), fall = (lt * (240 + h * 360) + h * H) % (H + 80) - 40, px = rnd(i + 31) * W + Math.sin(lt * 2 + i) * 14, sz = 7 + rnd(i + 5) * 13;
        g.save(); g.translate(px, fall); g.rotate(lt * (2 + h * 5) + i); g.fillStyle = ["#2b2d35", "#4a4f5a", "#6b5a45", "#8a8f9c"][i % 4]; g.fillRect(-sz / 2, -sz / 3, sz, sz * 0.66); g.restore(); }
    } else if (fx === "flash") { g.fillStyle = "rgba(255,255,255," + Math.max(0, 0.75 - lt * 2.2) + ")"; g.fillRect(0, 0, W, H);
    } else if (fx === "burst") {
      var q = Math.min(1, lt / 0.7), cx = W / 2, cy = H * 0.45;
      if (q < 1) { g.strokeStyle = "rgba(255,230,120," + (1 - q) + ")"; g.lineWidth = 16 * (1 - q) + 2; g.beginPath(); g.arc(cx, cy, 40 + q * 380, 0, 6.3); g.stroke();
        for (i = 0; i < 22; i++) { var a = i * 0.2856 + rnd(i) * 0.3, d = 30 + q * (260 + rnd(i + 3) * 220); g.fillStyle = ["#ff5a1f", "#ffd23f", "#ffffff"][i % 3]; g.globalAlpha = 1 - q; g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 12 * (1 - q) + 3, 0, 6.3); g.fill(); }
        g.globalAlpha = 1; g.fillStyle = "rgba(255,255,255," + Math.max(0, 0.6 - lt * 2) + ")"; g.fillRect(0, 0, W, H); }
    } else if (fx === "closeup") {
      var name = null; (scene.chars || []).forEach(function (c) { if (!name && c.prop && c.prop !== "none") name = c.prop; });
      var rg = g.createRadialGradient(W / 2, H * 0.5, H * 0.1, W / 2, H * 0.5, H * 0.7); rg.addColorStop(0, "rgba(0,0,0,0.05)"); rg.addColorStop(1, "rgba(0,0,0,0.72)"); g.fillStyle = rg; g.fillRect(0, 0, W, H);
      if (name) { var e = Math.min(1, lt / 0.35); e = 1 - Math.pow(1 - e, 3); g.save(); g.translate(0, Math.sin(lt * 2) * 6); prop(g, name, W / 2, H * 0.62, (2.4 + 0.8 * e) * (W / 720), lt); g.restore(); }
    }
    g.restore();
  }
  // Big on-screen stamp for the key fact or number of a scene ("1.5 BILLION TIRES"): bounces in at 0.35 s, sits in the upper third.
  function callout(g, W, H, scene, lt) {
    var txt = scene && scene.callout; if (!txt || lt < 0.35) return;
    var q = Math.min(1, (lt - 0.35) / 0.28), sc = q < 1 ? 1 + 0.35 * Math.sin(q * Math.PI) * (1 - q) + (q - 1) * 0.0 : 1, ease = 1 - Math.pow(1 - q, 3), rot = -0.05;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = Math.min(1, ease * 1.4); g.translate(W / 2, H * 0.24); g.rotate(rot * ease); g.scale(sc * (0.6 + 0.4 * ease), sc * (0.6 + 0.4 * ease));
    var size = 74; g.font = "900 " + size + "px Impact, 'Arial Black', sans-serif"; var wdt = g.measureText(txt).width; while (wdt > W - 140 && size > 30) { size -= 4; g.font = "900 " + size + "px Impact, 'Arial Black', sans-serif"; wdt = g.measureText(txt).width; }
    var pw = wdt + 56, ph = size + 36; g.fillStyle = "#ffd400"; g.strokeStyle = "#111"; g.lineWidth = 8; rr(g, -pw / 2, -ph / 2, pw, ph, 18); g.fill(); g.stroke();
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#111"; g.fillText(txt, 0, 4); g.restore();
  }
  // Cuts between scenes. kind: fade | whip | zoom | flash; q 0..1 (linear); A is the outgoing scene canvas, B the incoming one.
  var TRANS_TIME = { fade: 0.24, whip: 0.3, zoom: 0.3, flash: 0.2 };
  function transitionFor(idx, scene, prev) {
    var hard = scene && (scene.cam === "shake" || scene.fx === "quake" || scene.fx === "burst" || (scene.chars || []).some(function (c) { return c.act === "jump_scare"; }));
    if (hard) return "flash"; return ["fade", "whip", "zoom"][idx % 3];
  }
  function transition(g, W, H, A, B, kind, q) {
    q = Math.max(0, Math.min(1, q)); var e = q * q * (3 - 2 * q), i;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W, H);
    if (kind === "whip") {
      var off = e * W * 1.0; for (i = 0; i < 4; i++) { var tr = (3 - i) * 0.05 * W * Math.sin(q * Math.PI); g.globalAlpha = i ? 0.28 : 1; g.drawImage(A, -off - tr, 0); g.drawImage(B, W - off - tr, 0); }
      g.globalAlpha = 1; g.fillStyle = "rgba(255,255,255," + 0.25 * Math.sin(q * Math.PI) + ")"; g.fillRect(0, 0, W, H);
    } else if (kind === "zoom") {
      var s1 = 1 + e * 0.5; g.globalAlpha = 1 - e; g.save(); g.translate(W / 2, H / 2); g.scale(s1, s1); g.drawImage(A, -W / 2, -H / 2); g.restore();
      var s2 = 0.72 + 0.28 * e; g.globalAlpha = e; g.save(); g.translate(W / 2, H / 2); g.scale(s2, s2); g.drawImage(B, -W / 2, -H / 2); g.restore(); g.globalAlpha = 1;
    } else if (kind === "flash") {
      g.drawImage(q < 0.5 ? A : B, 0, 0); g.fillStyle = "rgba(255,255,255," + (1 - Math.abs(q - 0.5) * 2) * 0.9 + ")"; g.fillRect(0, 0, W, H);
    } else { g.drawImage(A, 0, 0); g.globalAlpha = e; g.drawImage(B, 0, 0); }
    g.restore();
  }
  // Countdown clock for "what if" stories: hidden on the hook, counts the seconds through the middle scenes, "BACK TO NORMAL" on the last.
  function clockFor(story, scene) {
    var w = story && story.whatif, sc = story && story.scenes; if (!w || !sc) return null;
    var n = sc.length, i = sc.indexOf(scene); if (i <= 0 || n < 3) return null;
    if (i === n - 1) return { text: "00:00", sub: "BACK TO NORMAL", done: true };
    var sec = 1 + Math.floor((i - 1) * w.seconds / Math.max(1, n - 2)); return { text: "00:" + (sec < 10 ? "0" : "") + sec, sub: w.label, done: false };
  }
  function hud(g, W, H, story, scene, lt) {
    var c = clockFor(story, scene); if (!c) return;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; var x = W / 2, y = H * 0.075, w = 300, h = 96, a = Math.min(1, (lt == null ? 1 : lt) / 0.2);
    g.globalAlpha = a; g.fillStyle = "rgba(10,12,20,.78)"; rr(g, x - w / 2, y - h / 2, w, h, 20); g.fill(); g.lineWidth = 4; g.strokeStyle = c.done ? "#35d07f" : "#ff3b3b"; g.stroke();
    g.textAlign = "center"; g.textBaseline = "middle"; g.font = "900 54px 'Courier New', monospace"; g.fillStyle = c.done ? "#35d07f" : (Math.floor((lt || 0) * 2) % 2 ? "#ff3b3b" : "#ff8a8a"); g.fillText(c.text, x, y - 10);
    g.font = "800 22px Arial, sans-serif"; g.fillStyle = "#fff"; g.fillText(c.sub || "", x, y + 30); g.restore();
  }
  var health = { fallbacks: 0, last: "" };
  function drawScene(g, W, H, look, story, scene, t, p, lt) {
    var order = look === "roblox3d" ? ["roblox3d", "blocky", "stickman"] : look === "blocky" ? ["blocky", "stickman"] : [look || "stickman", "stickman"];
    for (var i = 0; i < order.length; i++) {
      try { g.save(); if (scene && (scene.fx === "quake" || scene.fx === "debris" || scene.fx === "burst")) { var amp = (scene.fx === "quake" ? 11 : 5) * (1 - Math.min(1, (lt == null ? t : lt) / 2.5)) + (scene.fx === "quake" ? 3 : 0); g.translate(Math.sin(t * 47) * amp, Math.cos(t * 41) * amp); } drawSceneRaw(g, W, H, order[i], story, scene, t, p, lt); g.restore(); try { fxLayer(g, W, H, scene, t, lt == null ? t : lt); callout(g, W, H, scene, lt == null ? t : lt); } catch (ef) { /* effects are a bonus */ } try { if (!health.noHud) hud(g, W, H, story, scene, lt); } catch (eh) { /* the clock is a bonus */ } if (i) health.fallbacks++; return order[i]; }
      catch (err) { health.last = String(err && err.message || err); try { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; } catch (e2) { /* ignore */ } }
    }
    try { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = "#1b2433"; g.fillRect(0, 0, W, H); } catch (e3) { /* ignore */ }
    health.fallbacks++; return "plain";
  }
  J.scenes = { ensureCast: ensureCast, hud: hud, transition: transition, transitionFor: transitionFor, TRANS_TIME: TRANS_TIME, FX: FX, inferFx: inferFx, clockFor: clockFor, talk: talk, envelope: envelope, health: health, drawSceneRaw: drawSceneRaw, chars: chars, MOVES: MOVES, CAMS: CAMS, BGS: BGS, ACTS: ACTS, PROPS: PROPS, COLORS: COLORS, LOOKS: LOOKS, GROUND: GROUND, lib: lib, normalize: normalize, rescene: rescene, timeScenes: timeScenes, timeScenesByWords: timeScenesByWords, drawScene: drawScene, drawBackground: background, figure: figure, prop: prop, _i: { pose: pose, face: face, prop: prop, background: background, effects: effects, rr: rr, GROUND: GROUND } };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
