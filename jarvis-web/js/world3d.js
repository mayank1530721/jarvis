// A small 3D engine for the "3D Roblox-style" look: real perspective, boxes with shading, blocky avatars with jointed limbs,
// a floor in perspective and a moving camera. Pure canvas 2D (no libraries), so it runs on any laptop and in the offline renderer.
(function (root) {
  "use strict";
  var J = root.J = root.J || {};
  var S = function () { return J.scenes; };

  // ---- tiny vector / rotation helpers (rotation = 3x3 array, row-major) ----
  function rotX(a) { var c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; }
  function rotY(a) { var c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; }
  function rotZ(a) { var c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; }
  function mul(A, B) { var R = [], i, j; for (i = 0; i < 3; i++) for (j = 0; j < 3; j++) R.push(A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]); return R; }
  function app(R, v) { return [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function shade(hex, k) { var n = parseInt(hex.slice(1), 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255; return "rgb(" + Math.min(255, Math.round(r * k)) + "," + Math.min(255, Math.round(g * k)) + "," + Math.min(255, Math.round(b * k)) + ")"; }

  var LIGHT = norm([0.35, 0.9, 0.55]);
  var FACES = [   // normal, 4 corner signs (counter-clockwise seen from outside)
    { n: [0, 0, 1], c: [[-1, 1, 1], [1, 1, 1], [1, -1, 1], [-1, -1, 1]], front: true },
    { n: [0, 0, -1], c: [[1, 1, -1], [-1, 1, -1], [-1, -1, -1], [1, -1, -1]] },
    { n: [1, 0, 0], c: [[1, 1, 1], [1, 1, -1], [1, -1, -1], [1, -1, 1]] },
    { n: [-1, 0, 0], c: [[-1, 1, -1], [-1, 1, 1], [-1, -1, 1], [-1, -1, -1]] },
    { n: [0, 1, 0], c: [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]] },
    { n: [0, -1, 0], c: [[-1, -1, 1], [1, -1, 1], [1, -1, -1], [-1, -1, -1]] }
  ];

  function camera(W, H, pos, target) {
    var f = norm(sub(target, pos)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), focal = (H / 2) / Math.tan(0.5 * 50 * Math.PI / 180);
    return {
      pos: pos, focal: focal, f: f,
      to: function (p) { var d = sub(p, pos), z = dot(d, f); if (z < 8) return null; return { x: W / 2 + dot(d, r) / z * focal, y: H / 2 - dot(d, u) / z * focal, z: z, k: focal / z }; }
    };
  }

  // a box part. `at` = joint position in world, `R` = rotation, box spans from the joint down `h` (limbs) or is centered (torso/head)
  function box(list, cam, at, R, w, h, d, color, topPivot, tag) {
    var cy = topPivot ? -h / 2 : 0, i, j;
    FACES.forEach(function (F) {
      var n = app(R, F.n);
      var pts = [], zs = 0, ok = true;
      for (i = 0; i < 4; i++) { var cs = F.c[i], loc = [cs[0] * w / 2, cy + cs[1] * h / 2, cs[2] * d / 2], wp = add(at, app(R, loc)), q = cam.to(wp); if (!q) { ok = false; break; } pts.push(q); zs += q.z; }
      if (!ok) return;
      var area = 0; for (i = 0; i < 4; i++) { j = (i + 1) % 4; area += pts[i].x * pts[j].y - pts[j].x * pts[i].y; }
      if (area <= 0) return;   // back face (screen winding)
      list.push({ z: zs / 4, kind: "face", pts: pts, color: shade(color, 0.55 + 0.5 * Math.max(0, dot(n, LIGHT))), tag: F.front ? tag : null });
    });
  }

  var GROUND = {
    street: ["#e8dcc6", "#dccfb6"], room: ["#b98e5e", "#a9803f"], forest: ["#6cbf6c", "#62b362"], school: ["#7ac76f", "#70bb65"], city: ["#8d8d96", "#85858e"], night: ["#1c2646", "#18203d"],
    beach: ["#f3dfa2", "#ead590"], haunted: ["#241a38", "#1f1630"], shop: ["#a9733f", "#9a6836"], arena: ["#2b2f4a", "#262a43"], rooftop: ["#8d8d96", "#84848d"], lobby: ["#4a4f63", "#444960"], cave: ["#3a2c24", "#33261f"], space: ["#8f93a8", "#868aa0"]
  };
  var bgCv = null;

  function drawFloor(g, W, H, cam, bg, camZ) {
    var cols = GROUND[bg] || GROUND.street, yh = cam.to([0, 0, -2600]);
    var yTop = yh ? yh.y : H * 0.45;
    g.fillStyle = cols[0]; g.fillRect(0, yTop, W, H - yTop);
    var i, j, TS = 180, plank = bg === "room" || bg === "shop";
    // Keep the visible floor tessellation dense enough for perspective, but avoid
    // projecting more than a thousand mostly off-screen tiles on every video frame.
    for (i = -13; i < 13; i++) for (j = -15; j < 4; j++) {
      var x0 = i * TS, z0 = j * TS, zc = z0 + TS; if (zc > camZ - 130) continue;
      if (!plank && (i + j) % 2 === 0) continue;
      var c = [cam.to([x0, 0, z0]), cam.to([x0 + TS, 0, z0]), cam.to([x0 + TS, 0, zc]), cam.to([x0, 0, zc])]; if (!c[0] || !c[1] || !c[2] || !c[3]) continue;
      if (plank) { g.fillStyle = i % 2 ? cols[0] : cols[1]; } else g.fillStyle = cols[1];
      g.beginPath(); g.moveTo(c[0].x, c[0].y); for (var q = 1; q < 4; q++) g.lineTo(c[q].x, c[q].y); g.closePath(); g.fill();
      if (plank) { g.strokeStyle = "rgba(0,0,0,.18)"; g.lineWidth = 2; g.stroke(); }
    }
    var dg = g.createLinearGradient(0, yTop, 0, H); dg.addColorStop(0, "rgba(255,255,255,.12)"); dg.addColorStop(1, "rgba(0,0,0,.22)"); g.fillStyle = dg; g.fillRect(0, yTop, W, H - yTop);
    return yTop;
  }

  function shade2(hex) { var n = parseInt(hex.slice(1), 16); return "#" + [n >> 16 & 255, n >> 8 & 255, n & 255].map(function (v) { return ("0" + Math.min(255, Math.round(v * 1.08 + 8)).toString(16)).slice(-2); }).join(""); }
  var POSX = { left: -92, center: 0, right: 92 };
  function avatar(list, cam, o) {
    var P = S()._i.pose(o.act, o.t, o.p), look = o.color, skin = "#f2c94c", pants = (o.accessory === "none" || !o.accessory) ? "#4b974b" : o.accessory === "helmet" ? "#6b6f7a" : "#37507a";
    var yaw = o.yaw, Ry = rotY(yaw), base = [o.x + P.dx * 0.55, P.dy * -0.6 * -1, o.z];
    base[1] = -P.dy * 0.5 + (o.jump || 0);   // action pose plus scene-level jump arc
    var lying = P.rot ? P.rot : 0, Rb = lying ? mul(Ry, rotZ(lying * (o.flip ? -1 : 1))) : Ry;
    if (lying) { base[1] += 42; base[0] += 110 * (o.flip ? -1 : 1); }
    var swing = (o.act === "walk" || o.act === "run" || o.act === "sneak"), bob = P.bob * 0.5;
    function at(v) { return add(base, app(Rb, v)); }
    var hipY = 80, shY = 160 + bob, tilt = P.tilt * 0.35;
    // Articulated block rig: upper/lower limbs, joint caps and chunky shoes read much closer to a game avatar.
    var legL = swing ? rotX(P.lL) : rotZ(-P.lL * 0.6), legR = swing ? rotX(P.lR) : rotZ(-P.lR * 0.6);
    var hipL = at([-20, hipY, 0]), hipR = at([20, hipY, 0]), kneeL = add(hipL, app(mul(Rb, legL), [0, -38, 0])), kneeR = add(hipR, app(mul(Rb, legR), [0, -38, 0]));
    box(list, cam, hipL, mul(Rb, legL), 38, 80, 38, pants, true);
    box(list, cam, hipR, mul(Rb, legR), 38, 80, 38, pants, true);
    box(list, cam, kneeL, mul(Rb, legL), 39, 12, 39, shade2(pants), false);
    box(list, cam, kneeR, mul(Rb, legR), 39, 12, 39, shade2(pants), false);
    var footL = add(kneeL, app(mul(Rb, legL), [0, -42, 12])), footR = add(kneeR, app(mul(Rb, legR), [0, -42, 12]));
    box(list, cam, footL, mul(Rb, legL), 42, 22, 62, "#252b38", false);
    box(list, cam, footR, mul(Rb, legR), 42, 22, 62, "#252b38", false);
    // layered torso, neck and a subtle shirt panel
    var torsoR = mul(Rb, rotZ(tilt * 0.4)), torsoC = at([0, (hipY + shY) / 2, 0]);
    box(list, cam, torsoC, torsoR, 80, shY - hipY, 40, look, false);
    box(list, cam, at([0, shY - 4, 0]), Rb, 26, 16, 28, skin, false);
    box(list, cam, at([0, (hipY + shY) / 2 - 4, 21]), Rb, 42, 44, 5, shade2(look), false);
    // two-part arms with elbows and palms; gesture arcs are more readable in close shots
    var armL = swing ? rotX(P.aL) : rotZ(-P.aL), armR = swing ? rotX(P.aR) : rotZ(-P.aR);
    var shoulderL = at([-60, shY - 6, 0]), shoulderR = at([60, shY - 6, 0]), armRL = mul(Rb, armL), armRR = mul(Rb, armR);
    var elbowL = add(shoulderL, app(armRL, [0, -38, 0])), elbowR = add(shoulderR, app(armRR, [0, -38, 0]));
    box(list, cam, shoulderL, armRL, 34, 43, 34, skin, true);
    box(list, cam, shoulderR, armRR, 34, 43, 34, skin, true);
    box(list, cam, elbowL, armRL, 30, 39, 30, skin, true);
    box(list, cam, elbowR, armRR, 30, 39, 30, skin, true);
    box(list, cam, add(elbowL, app(armRL, [0, -40, 0])), armRL, 32, 18, 32, skin, false);
    box(list, cam, add(elbowR, app(armRR, [0, -40, 0])), armRR, 32, 18, 32, skin, false);
    // head (front face carries the face decal)
    var lookTurn = o.act === "look_around" ? Math.sin(o.t * 2.2) * 0.22 : o.act === "think" ? Math.sin(o.t * 1.2) * 0.08 : Math.sin(o.t * 0.7) * 0.025;
    var Rh = mul(Rb, mul(rotY(lookTurn), mul(rotZ(-tilt), rotX(Math.sin(o.t * 1.3) * 0.04 + (P.mouth < 0 ? 0.08 : 0)))));
    var headC = at([0, shY + 34 + 4, 0]);
    box(list, cam, headC, Rh, 64, 64, 64, skin, false, { P: P, acc: o.accessory, color: look });
    if (o.accessory === "cap") { box(list, cam, add(headC, app(Rh, [0, 36, 0])), Rh, 68, 14, 68, look, false); box(list, cam, add(headC, app(Rh, [0, 30, 40])), Rh, 60, 6, 30, look, false); }
    else if (o.accessory === "hair") { var hc = "#6b3f1d"; box(list, cam, add(headC, app(Rh, [0, 36, -4])), Rh, 68, 14, 62, hc, false); box(list, cam, add(headC, app(Rh, [0, 6, -34])), Rh, 66, 60, 8, hc, false); box(list, cam, add(headC, app(Rh, [-33, 14, 0])), Rh, 6, 36, 60, hc, false); box(list, cam, add(headC, app(Rh, [33, 14, 0])), Rh, 6, 36, 60, hc, false); box(list, cam, add(headC, app(Rh, [0, 38, 22])), Rh, 62, 10, 20, hc, false); }
    else if (o.accessory === "pigtails" || o.accessory === "longhair" || o.accessory === "bunny") {
      var pc = o.hairColor || "#f3b6cf";
      box(list, cam, add(headC, app(Rh, [0, 36, -2])), Rh, 68, 14, 64, pc, false); box(list, cam, add(headC, app(Rh, [0, 4, -34])), Rh, 66, 66, 8, pc, false); box(list, cam, add(headC, app(Rh, [0, 36, 26])), Rh, 62, 10, 14, pc, false);
      if (o.accessory === "longhair") { box(list, cam, add(headC, app(Rh, [-33, -20, 0])), Rh, 8, 110, 56, pc, false); box(list, cam, add(headC, app(Rh, [33, -20, 0])), Rh, 8, 110, 56, pc, false); box(list, cam, add(headC, app(Rh, [0, -30, -36])), Rh, 66, 100, 8, pc, false); }
      else if (o.accessory === "pigtails") { box(list, cam, add(headC, app(Rh, [-46, -6, 0])), mul(Rh, rotZ(0.12)), 18, 100, 18, pc, false); box(list, cam, add(headC, app(Rh, [46, -6, 0])), mul(Rh, rotZ(-0.12)), 18, 100, 18, pc, false); }
      else { box(list, cam, add(headC, app(Rh, [-18, 62, 0])), mul(Rh, rotZ(0.1)), 14, 44, 10, pc, false); box(list, cam, add(headC, app(Rh, [18, 62, 0])), mul(Rh, rotZ(-0.1)), 14, 44, 10, pc, false); }
      box(list, cam, add(headC, app(Rh, [-28, 42, 4])), Rh, 10, 16, 10, "#e8e8f4", false); box(list, cam, add(headC, app(Rh, [28, 42, 4])), Rh, 10, 16, 10, "#e8e8f4", false);   // little horns/ears
      box(list, cam, at([0, hipY + 6, 0]), mul(Rb, rotY(0)), 104, 10, 56, look, false); box(list, cam, at([0, hipY - 8, 0]), mul(Rb, rotY(0)), 112, 18, 60, shade2(look), false);   // skirt
    }
    else if (o.accessory === "helmet") { box(list, cam, add(headC, app(Rh, [0, 14, 0])), Rh, 72, 44, 72, "#8b8f9c", false); box(list, cam, add(headC, app(Rh, [0, 44, 0])), Rh, 20, 22, 60, "#c0392b", false); }
    else if (o.accessory === "hat") { box(list, cam, add(headC, app(Rh, [0, 34, 0])), Rh, 84, 8, 84, "#3b2a1a", false); box(list, cam, add(headC, app(Rh, [0, 58, 0])), Rh, 50, 40, 50, "#3b2a1a", false); }
    var hp = cam.to(add(headC, [0, 86, 0])), foot = cam.to([base[0], 0, base[2]]), hand = cam.to(at([o.side * -60, shY - 80, 0]));
    return { head: hp, foot: foot, hand: hand };
  }

  function drawFaces(g, list) {
    list.sort(function (a, b) { return b.z - a.z; });
    var rr = S()._i, i;
    for (i = 0; i < list.length; i++) {
      var f = list[i];
      if (f.kind === "sprite") { g.save(); g.globalAlpha = f.alpha == null ? 1 : f.alpha; g.drawImage(f.img, f.x, f.y, f.w, f.h); g.restore(); continue; }
      if (f.kind === "shadow") { g.fillStyle = "rgba(0,0,0,.22)"; g.beginPath(); g.ellipse(f.x, f.y, f.rx, f.ry, 0, 0, 6.3); g.fill(); continue; }
      g.beginPath(); g.moveTo(f.pts[0].x, f.pts[0].y); g.lineTo(f.pts[1].x, f.pts[1].y); g.lineTo(f.pts[2].x, f.pts[2].y); g.lineTo(f.pts[3].x, f.pts[3].y); g.closePath();
      g.fillStyle = f.color; g.fill(); g.strokeStyle = "rgba(0,0,0,.45)"; g.lineWidth = 2.5; g.lineJoin = "round"; g.stroke();
      if (f.tag && f.tag.P) {   // the face: drawn in a 80x80 box mapped onto the front of the head
        var p0 = f.pts[0], p1 = f.pts[1], p3 = f.pts[3], ax = (p1.x - p0.x) / 80, ay = (p1.y - p0.y) / 80, bx = (p3.x - p0.x) / 80, by = (p3.y - p0.y) / 80;
        g.save(); g.setTransform(ax, ay, bx, by, p0.x + 40 * ax + 40 * bx, p0.y + 40 * ay + 40 * by); g.scale(1.05, 1.05);
        rr.face(g, 0, 4, 40, f.tag.P, true);
        if (f.tag.acc === "glasses") { g.strokeStyle = "#1b1b1b"; g.lineWidth = 4; g.strokeRect(-30, -18, 22, 16); g.strokeRect(8, -18, 22, 16); }
        g.restore();
      }
    }
  }

  // Cache prop sprites instead of allocating and copying a 420px canvas for every
  // prop on every frame. Animated props refresh at 8fps; static props are cached once.
  var propCache = Object.create(null), propCacheOrder = [], animatedProps = { cat:1, dog:1, cup:1, heart:1, ghost:1, glow_egg:1, eye:1, clock:1 };
  function propSprite(name, t) {
    var frame = animatedProps[name] ? Math.floor(t * 8) : 0, key = name + ":" + frame;
    if (propCache[key]) return propCache[key];
    var c = document.createElement("canvas"); c.width = 420; c.height = 420;
    var g = c.getContext("2d"); S()._i.prop(g, name, 210, 380, 1.5, animatedProps[name] ? frame / 8 : 0);
    propCache[key] = c; propCacheOrder.push(key);
    while (propCacheOrder.length > 40) { var expired = propCacheOrder.shift(); delete propCache[expired]; }
    return c;
  }

  function atmosphere(g, W, H, bg, t, intensity) {
    var count = bg === "space" ? 72 : bg === "forest" || bg === "haunted" ? 38 : bg === "cave" || bg === "night" ? 26 : bg === "beach" ? 16 : 0;
    if (!count) return;
    g.save(); g.globalCompositeOperation = bg === "space" || bg === "night" ? "screen" : "source-over";
    for (var i = 0; i < count; i++) {
      var seed = i * 127.1 + 19.7, x = ((seed * 13.37 + Math.sin(t * (0.18 + (i % 5) * 0.04) + i) * 34) % W + W) % W;
      var y = ((seed * 7.91 + t * (bg === "forest" ? -8 : 4 + i % 7) * (0.4 + (i % 4) * 0.2)) % H + H) % H;
      var r = bg === "space" ? 1 + (i % 3) * 0.7 : bg === "forest" ? 2 + (i % 2) : 1.2 + (i % 3) * 0.7;
      var alpha = (0.18 + 0.22 * (0.5 + 0.5 * Math.sin(t * 1.7 + i * 2))) * (intensity || 1);
      g.globalAlpha = alpha; g.fillStyle = bg === "forest" ? "#caff78" : bg === "space" ? "#c5dfff" : bg === "beach" ? "#fff2c4" : "#d7eaff";
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      if (bg === "space" && i % 9 === 0) { g.globalAlpha = alpha * 0.3; g.beginPath(); g.arc(x, y, r * 4, 0, Math.PI * 2); g.fill(); }
    }
    g.restore();
  }
  function cinematicGrade(g, W, H, bg, t) {
    g.save();
    var top = g.createLinearGradient(0, 0, 0, H); top.addColorStop(0, "rgba(8,14,28,.10)"); top.addColorStop(0.55, "rgba(8,14,28,0)"); top.addColorStop(1, "rgba(4,8,18,.24)"); g.fillStyle = top; g.fillRect(0, 0, W, H);
    var vignette = g.createRadialGradient(W / 2, H * 0.48, H * 0.28, W / 2, H * 0.48, H * 0.78); vignette.addColorStop(0, "rgba(0,0,0,0)"); vignette.addColorStop(1, bg === "haunted" || bg === "night" ? "rgba(0,0,0,.38)" : "rgba(0,0,0,.20)"); g.fillStyle = vignette; g.fillRect(0, 0, W, H);
    g.restore();
  }
  function drawScene(g, W, H, story, scene, t, p, lt, idx) {
    lt = lt == null ? t : lt; var I = S()._i, cam0 = scene.cam || "push_in", n = scene.chars.length, dir = (scene.text.length % 2) ? 1 : -1;
    var dist = 800, theta = dir * 0.30, hgt = 185, shx = 0, shy = 0;
    if (cam0 === "push_in") { dist = 860 - 120 * p; theta = dir * (0.28 - 0.12 * p); }
    else if (cam0 === "zoom_in") { dist = 880 - 300 * Math.min(1, lt / 1.2); theta = dir * 0.18; hgt = 160; }
    else if (cam0 === "zoom_out") { dist = 560 + 260 * Math.min(1, lt / 1.2); theta = -dir * 0.22; }
    else if (cam0 === "shake") { dist = 700; theta = dir * 0.12; shx = Math.sin(t * 61) * 5; shy = Math.cos(t * 53) * 5; }
    else if (cam0 === "orbit") { dist = 760; theta = dir * (0.12 + 0.62 * p); hgt = 190 + 24 * Math.sin(p * Math.PI); }
    else if (cam0 === "pan_left") { dist = 820; theta = dir * (0.58 - 0.72 * p); }
    else if (cam0 === "pan_right") { dist = 820; theta = dir * (-0.14 + 0.72 * p); }
    else if (cam0 === "over_shoulder") { dist = 520; theta = dir * 0.48; hgt = 145; }
    else if (cam0 === "wide") { dist = 1120; theta = dir * 0.12; hgt = 250; }
    else { dist = 800; theta = dir * 0.2 + Math.sin(t * 0.8) * 0.05; }
    if (n > 2) dist += 140;
    theta += Math.sin(t * 0.9) * 0.012;
    var focusX = 0;
    scene.chars.forEach(function (a) { focusX += (POSX[a.pos] != null ? POSX[a.pos] : 0); });
    focusX = scene.chars.length ? focusX / scene.chars.length : 0;
    var camZ = Math.cos(theta) * dist, pos = [Math.sin(theta) * dist + shx + focusX * 0.12, hgt + shy, camZ], cam = camera(W, H, pos, [focusX * 0.18, 104, 0]);
    // backdrop (the 2D scene painted far away), aligned to the horizon of the 3D floor
    if (!bgCv) { bgCv = document.createElement("canvas"); bgCv.width = W; bgCv.height = H; }
    var bg = bgCv.getContext("2d"); bg.setTransform(1, 0, 0, 1, 0, 0); bg.clearRect(0, 0, W, H); I.background(bg, W, H, scene.bg, t);
    var hz = cam.to([0, 0, -2600]), yh = hz ? hz.y : H * 0.45, gy = H * I.GROUND;
    g.save(); g.fillStyle = "#222"; g.fillRect(0, 0, W, H);
    g.translate(W / 2 - theta * 260, yh); g.scale(1.28, 1.28); g.translate(-W / 2, -gy); g.drawImage(bgCv, 0, 0); g.restore();
    drawFloor(g, W, H, cam, scene.bg, camZ);
    var list = [], marks = [];
    scene.chars.forEach(function (a, i) {
      var c = story.characters.filter(function (x) { return x.id === a.id; })[0] || story.characters[0], x = (POSX[a.pos] != null ? POSX[a.pos] : 0) * (n > 2 ? 1.25 : 1);
      var ease = Math.min(1, lt / 0.35); ease = 1 - (1 - ease) * (1 - ease); var travel = 0;
      if (a.move === "enter_left") travel = (1 - ease) * -480;
      else if (a.move === "enter_right") travel = (1 - ease) * 480;
      else if (a.move === "exit_left") travel = -ease * 480;
      else if (a.move === "exit_right") travel = ease * 480;
      else if (a.move === "cross_left") travel = (0.5 - p) * 420;
      else if (a.move === "cross_right") travel = (p - 0.5) * 420;
      x += travel; var flip = x > 10 && n > 1;
      var slide = (1 - ease) * (a.pos === "left" ? -260 : a.pos === "right" ? 260 : 0), drop = a.pos === "center" ? (1 - ease) * 60 : 0;
      var yaw = n > 1 ? (x < 0 ? 0.5 : x > 0 ? -0.5 : 0) : 0.15, z = (a.pos === "center" ? 20 : 0) - (i % 2) * 20;
      var m = avatar(list, cam, { x: x + slide, z: z, jump: a.move === "jump" ? Math.sin(p * Math.PI) * 150 : 0, act: a.act, t: a.act === "jump_scare" ? lt : t + i * 0.37, p: p, color: S().COLORS[c.color] || "#3b82f6", hairColor: (/pig|long|bunny/.test(c.accessory || "") ? (c.color === "pink" || c.color === "pastelpink" ? "#ffd1e3" : c.color === "lavender" || c.color === "purple" ? "#e9dcff" : "#f3e6ee") : null), name: c.name, accessory: c.accessory, yaw: yaw, flip: flip, side: flip ? -1 : 1 });
      var jumpHeight = a.move === "jump" ? Math.sin(p * Math.PI) * 150 : 0;
      var sp = cam.to([x + slide, 0, z]); if (sp) { var shadowScale = Math.max(0.38, 1 - jumpHeight / 220); list.push({ z: sp.z + 60, kind: "shadow", x: sp.x, y: sp.y, rx: 62 * sp.k * shadowScale, ry: 15 * sp.k * shadowScale }); }
      marks.push({ a: a, m: m, x: x, z: z, flip: flip });
    });
    marks.forEach(function (mk) {
      var a = mk.a; if (!a.prop || a.prop === "none") return;
      var big = { eye: 1, door: 1, portal: 1, rocket: 1, lamp: 1 }, spr = propSprite(a.prop, t), wp, sc = 1.0;
      if (a.act === "hold_up" && mk.m.hand) { var q = mk.m.hand; list.push({ z: 1, kind: "sprite", img: spr, x: q.x - 210 * q.k * 0.6, y: q.y - 380 * q.k * 0.6 - 20, w: 420 * q.k * 0.6, h: 420 * q.k * 0.6 }); return; }
      wp = a.prop === "eye" ? [0, 0, -120] : [mk.x + (mk.flip ? -1 : 1) * 120, 0, mk.z + 40]; var q2 = cam.to(wp); if (!q2) return; sc = (a.prop === "eye" ? 1.0 : 0.62);
      list.push({ z: q2.z, kind: "sprite", img: spr, x: q2.x - 210 * q2.k * sc, y: q2.y - 380 * q2.k * sc, w: 420 * q2.k * sc, h: 420 * q2.k * sc });
    });
    drawFaces(g, list);
    marks.forEach(function (mk) { if (mk.a.act !== "sleep" && mk.a.act !== "fall" && mk.m.head) I.effects(g, mk.a.act, mk.m.head.x, mk.m.head.y + 40 * mk.m.head.k, t); });
    marks.forEach(function (mk) { var nm = mk.a && story.characters.filter(function (x) { return x.id === mk.a.id; })[0]; if (!nm || !mk.m.head || !nm.name || mk.a.act === "sleep") return; var k = Math.max(0.6, mk.m.head.k * 0.5); g.save(); g.font = "bold " + Math.round(34 * k) + "px 'Arial Rounded MT Bold', Arial, sans-serif"; g.textAlign = "center"; g.lineWidth = 6 * k; g.strokeStyle = "rgba(0,0,0,.55)"; g.lineJoin = "round"; g.strokeText(nm.name, mk.m.head.x, mk.m.head.y - 6); g.fillStyle = "#fff"; g.fillText(nm.name, mk.m.head.x, mk.m.head.y - 6); g.restore(); });
    atmosphere(g, W, H, scene.bg, t, 1);
    cinematicGrade(g, W, H, scene.bg, t);
  }
  J.world3d = { drawScene: drawScene, camera: camera, atmosphere: atmosphere, cinematicGrade: cinematicGrade };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
