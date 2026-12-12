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


  // ---- real 3D scenery: buildings, trees, lamp posts, walls and props placed in the world, so the background has depth and
  // parallax when the camera moves (the painted backdrop stays behind it as the sky). Everything is boxes, in the same blocky style as the avatars.
  var ID = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  function rnd(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function hexN(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function mix(a, b, k) { var A = hexN(a), B = hexN(b); return "#" + [0, 1, 2].map(function (i) { return ("0" + Math.round(A[i] + (B[i] - A[i]) * k).toString(16)).slice(-2); }).join(""); }
  var FOG = { city: "#b6c0d4", street: "#d9d2c0", night: "#101a38", forest: "#c9e8c4", school: "#cfe6c8", beach: "#cfe8f5", haunted: "#2b2145", shop: "#d8c3a0", room: "#d8c3a0", arena: "#2f3454", rooftop: "#b6c0d4", lobby: "#565b72", cave: "#3d2f27", space: "#1a1f3f" };
  function scenery(list, cam, bg, t) {
    var fog = FOG[bg] || FOG.street;
    function B(x, y0, z, w, h, d, col, noFog) {
      var k = noFog ? 0 : Math.max(0, Math.min(0.62, (-z - 250) / 2600));
      box(list, cam, [x, y0 + h / 2, z], ID, w, h, d, k ? mix(col, fog, k) : col);
    }
    function windows(x, z, w, h, d, lit, inward) {   // a few lit windows on the front (and the side facing the street)
      var cols = w > 200 ? 3 : 2, rows = Math.max(1, Math.min(3, Math.floor(h / 150)));
      for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
        var wx = x - w / 2 + (c + 0.5) * (w / cols), wy = 70 + r * 130;
        if (rnd(x * 0.013 + r * 7 + c * 3 + z * 0.002) > 0.72) continue;
        B(wx, wy, z + d / 2 + 1, 34, 52, 2, lit);
      }
      if (inward) for (var r2 = 0; r2 < rows; r2++) B(x + (inward > 0 ? w / 2 + 1 : -w / 2 - 1), 70 + r2 * 130, z, 2, 52, 34, lit);
    }
    function building(x, z, w, h, d, col, lit, side) { B(x, 0, z, w, h, d, col); B(x, h, z, w + 14, 14, d + 14, mix(col, "#000000", 0.25)); windows(x, z, w, h, d, lit, side); }
    function lamp(x, z, on) { B(x, 0, z, 14, 250, 14, "#3b3f4a"); B(x, 250, z, 54, 22, 54, on ? "#ffe08a" : "#e8e2c0"); }
    function tree(x, z, h0, leaf) { var h = h0 || 150; B(x, 0, z, 36, h, 36, "#7a4b2a"); B(x, h, z, 150, 100, 150, leaf || "#3f9d4a"); B(x, h + 100, z, 96, 70, 96, mix(leaf || "#3f9d4a", "#ffffff", 0.12)); }
    function crate(x, z, s, col) { B(x, 0, z, s, s, s, col || "#b9854f"); }
    var i, side, z, x, w, h;
    if (bg === "city" || bg === "street" || bg === "night" || bg === "rooftop") {
      var pal = bg === "night" ? ["#27325c", "#2f3b6b", "#222b50"] : bg === "street" ? ["#d9a273", "#c98d6b", "#e3c08d"] : ["#8d9bb8", "#a3adc4", "#7b89a8"], lit = bg === "night" ? "#ffe9a0" : "#dbe9ff";
      if (bg === "rooftop") {
        B(0, 0, -330, 1700, 70, 40, "#9aa0b4"); B(0, 70, -330, 1700, 14, 54, "#b8bed0");
        for (i = 0; i < 9; i++) { x = -1100 + i * 280 + rnd(i) * 80; h = 260 + rnd(i + 20) * 520; building(x, -1100 - (i % 3) * 360, 220 + rnd(i + 9) * 120, h, 180, pal[i % 3], lit, 0); }
        return;
      }
      for (i = 0; i < 6; i++) for (side = -1; side <= 1; side += 2) {
        x = side * (610 + rnd(i * 3 + side) * 90); z = -140 - i * 340; w = 250 + rnd(i * 5 + side) * 110; h = 320 + rnd(i * 11 + side * 2) * 420;
        building(x, z, w, h, 220, pal[(i + (side > 0 ? 1 : 0)) % 3], lit, -side);
      }
      for (i = 0; i < 4; i++) building(-500 + i * 340, -2300, 300, 520 + rnd(i + 40) * 360, 200, pal[i % 3], lit, 0);
      for (i = 0; i < 5; i++) for (side = -1; side <= 1; side += 2) lamp(side * 360, -100 - i * 480, bg === "night");
      B(0, 0, -1400, 60, 6, 1800, "#6f7380", true);   // road line
    } else if (bg === "forest") {
      for (i = 0; i < 14; i++) { side = i % 2 ? 1 : -1; x = side * (300 + rnd(i) * 560); z = 80 - i * 150 - rnd(i + 5) * 70; tree(x, z, 120 + rnd(i + 9) * 110, rnd(i + 3) > 0.5 ? "#3f9d4a" : "#2f8a45"); }
      for (i = 0; i < 6; i++) B(-500 + i * 200 + rnd(i + 30) * 60, 0, -300 - rnd(i + 7) * 700, 60 + rnd(i + 2) * 40, 40, 50, "#8c8f99");
    } else if (bg === "school") {
      B(0, 0, -950, 1250, 380, 200, "#c9684a"); B(0, 380, -950, 1290, 26, 230, "#8f4a36"); windows(-300, -950, 500, 380, 200, "#cfe9ff", 0); windows(300, -950, 500, 380, 200, "#cfe9ff", 0); B(0, 0, -840, 120, 190, 14, "#6b4a2a");
      for (side = -1; side <= 1; side += 2) { tree(side * 640, -520, 150); tree(side * 880, -980, 180); }
      B(0, 0, -520, 1100, 26, 14, "#7a5b3a"); B(-480, 26, -520, 14, 70, 14, "#7a5b3a"); B(480, 26, -520, 14, 70, 14, "#7a5b3a");
    } else if (bg === "beach") {
      for (i = 0; i < 4; i++) { side = i % 2 ? 1 : -1; x = side * (360 + i * 130); z = -150 - i * 300; B(x, 0, z, 26, 250 + i * 20, 26, "#8a6a3a"); B(x, 250 + i * 20, z, 190, 20, 40, "#2f9a55"); B(x, 250 + i * 20, z, 40, 20, 190, "#3fae63"); B(x, 270 + i * 20, z, 70, 24, 70, "#2a8a4a"); }
      B(430, 0, -260, 12, 170, 12, "#e8e2d0"); B(430, 170, -260, 210, 18, 210, "#e85a5a"); B(-470, 0, -420, 220, 130, 170, "#b99863"); B(-470, 130, -420, 250, 24, 200, "#8a6a3a");
      for (i = 0; i < 5; i++) B(-700 + i * 350, 0, -1500 - (i % 2) * 300, 420, 50 + rnd(i) * 40, 260, "#eddba0");
    } else if (bg === "haunted") {
      for (i = 0; i < 9; i++) { side = i % 2 ? 1 : -1; x = side * (280 + rnd(i) * 520); z = 60 - i * 190; h = 190 + rnd(i + 4) * 120; B(x, 0, z, 26, h, 26, "#1a1226"); B(x + side * 40, h * 0.62, z, 90, 14, 14, "#1a1226"); B(x - side * 30, h * 0.8, z, 70, 12, 12, "#1a1226"); }
      for (i = 0; i < 7; i++) { x = -520 + i * 175 + rnd(i + 12) * 50; z = -120 - rnd(i + 2) * 260; B(x, 0, z, 54, 84 + rnd(i) * 30, 14, "#6d6a80"); B(x, 84 + rnd(i) * 30, z, 40, 14, 14, "#6d6a80"); }
      B(0, 0, -1100, 760, 420, 220, "#2b2040"); B(0, 420, -1100, 560, 200, 190, "#352753"); B(0, 600, -1100, 220, 130, 150, "#3d2d5e"); B(-60, 130, -985, 40, 60, 2, "#ffd36b"); B(70, 300, -985, 40, 60, 2, "#ffd36b");
      for (i = 0; i < 12; i++) B(-660 + i * 120, 0, -80, 14, 80, 14, "#241a38");
    } else if (bg === "shop" || bg === "room" || bg === "lobby") {
      var wall = bg === "lobby" ? "#6a7090" : bg === "shop" ? "#e8d3a8" : "#e4cba9";
      B(0, 0, -720, 1700, 560, 30, wall, true); B(-860, 0, -330, 30, 560, 780, mix(wall, "#000000", 0.08), true); B(860, 0, -330, 30, 560, 780, mix(wall, "#000000", 0.12), true); B(0, 0, -706, 1700, 22, 6, "#6b4a2a", true);
      if (bg === "shop") { B(-330, 0, -430, 560, 120, 110, "#8a5a34", true); B(-330, 120, -430, 600, 16, 130, "#b9855a", true); for (i = 0; i < 3; i++) { B(430, 100 + i * 120, -660, 360, 14, 50, "#8a5a34", true); for (var j = 0; j < 4; j++) B(300 + j * 80, 114 + i * 120, -660, 44, 56, 40, ["#e86a6a", "#6ab0e8", "#f0c850", "#7ad08a"][(i + j) % 4], true); } B(-330, 140, -430, 70, 50, 60, "#d9d9e6", true); }
      else if (bg === "lobby") { B(-420, 0, -400, 360, 90, 140, "#383c52", true); B(-420, 90, -400, 380, 14, 160, "#5a5f7c", true); B(380, 0, -520, 90, 160, 90, "#2f9a6a", true); B(380, 160, -520, 140, 90, 140, "#3fae80", true); B(0, 300, -704, 400, 90, 6, "#f0c850", true); }
      else { B(-480, 0, -520, 260, 160, 120, "#7a5b9a", true); B(-480, 160, -570, 260, 120, 30, "#8a6bb0", true); B(420, 0, -560, 200, 110, 90, "#8a5a34", true); B(420, 110, -560, 230, 14, 110, "#b9855a", true); B(-120, 260, -704, 220, 170, 6, "#bfe3ff", true); B(-120, 260, -702, 240, 190, 2, "#6b4a2a", true); }
    } else if (bg === "arena") {
      for (i = 0; i < 6; i++) { B(-1000, 0, -150 - i * 330, 120, 420, 120, "#4a4f78"); B(1000, 0, -150 - i * 330, 120, 420, 120, "#4a4f78"); B(-1000, 420, -150 - i * 330, 150, 26, 150, "#ffd36b"); B(1000, 420, -150 - i * 330, 150, 26, 150, "#ffd36b"); }
      for (i = 0; i < 4; i++) B(0, i * 70, -1400 - i * 150, 1900 - i * 120, 70, 140, mix("#3a3f66", "#6a70a8", i / 4));
      B(-480, 0, -560, 90, 200, 90, "#6a70a8"); B(480, 0, -560, 90, 200, 90, "#6a70a8");
    } else if (bg === "cave") {
      for (i = 0; i < 10; i++) { side = i % 2 ? 1 : -1; x = side * (260 + rnd(i) * 520); z = 60 - i * 170; h = 150 + rnd(i + 3) * 240; B(x, 0, z, 110, h * 0.5, 110, "#4a3a30"); B(x, h * 0.5, z, 76, h * 0.3, 76, "#56443a"); B(x, h * 0.8, z, 42, h * 0.2, 42, "#625046"); }
      for (i = 0; i < 6; i++) B(-420 + i * 170, 0, -400 - rnd(i + 8) * 500, 70 + rnd(i) * 50, 50 + rnd(i + 1) * 40, 60, "#5a4a40"); B(-520, 0, -300, 16, 30, 16, "#7ad0ff"); B(540, 0, -240, 16, 40, 16, "#7ad0ff");
    } else if (bg === "space") {
      for (i = 0; i < 9; i++) { x = -820 + i * 205 + rnd(i) * 40; z = -200 - rnd(i + 6) * 1100; B(x, 40 + rnd(i + 2) * 420 + Math.sin(t * 0.7 + i) * 14, z, 70 + rnd(i + 4) * 90, 50 + rnd(i + 8) * 60, 70 + rnd(i) * 60, i % 3 ? "#7a7fa8" : "#6a8ac8", true); }
      B(-560, 0, -300, 60, 220, 60, "#9aa0c8", true); B(-560, 220, -300, 140, 14, 14, "#c8d0ff", true); B(560, 0, -420, 120, 80, 120, "#5a6090", true); B(560, 80, -420, 70, 70, 70, "#7a82b8", true);
    }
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
    dist = Math.max(dist, 660);   // closer than this crops the character at the frame edge
    if (n > 2) dist += 140;
    theta += Math.sin(t * 0.9) * 0.012;
    var focusX = 0;
    scene.chars.forEach(function (a) { focusX += (POSX[a.pos] != null ? POSX[a.pos] : 0); });
    focusX = scene.chars.length ? focusX / scene.chars.length : 0;
    var camZ = Math.cos(theta) * dist, pos = [Math.sin(theta) * dist + shx + focusX * 0.4, hgt + shy, camZ], cam = camera(W, H, pos, [focusX * 0.45, 104, 0]);
    // backdrop (the 2D scene painted far away), aligned to the horizon of the 3D floor
    if (!bgCv) { bgCv = document.createElement("canvas"); bgCv.width = W; bgCv.height = H; }
    var bg = bgCv.getContext("2d"); bg.setTransform(1, 0, 0, 1, 0, 0); bg.clearRect(0, 0, W, H); I.background(bg, W, H, scene.bg, t);
    var hz = cam.to([0, 0, -2600]), yh = hz ? hz.y : H * 0.45, gy = H * I.GROUND;
    g.save(); g.fillStyle = "#222"; g.fillRect(0, 0, W, H);
    var bsc = Math.min(2.2, 1.28 + Math.abs(theta) * 520 / W); g.translate(W / 2 - theta * 260, yh); g.scale(bsc, bsc); g.translate(-W / 2, -gy); g.drawImage(bgCv, 0, 0); g.restore();
    drawFloor(g, W, H, cam, scene.bg, camZ);
    var list = [], marks = [];
    scenery(list, cam, scene.bg, t);
    scene.chars.forEach(function (a, i) {
      var c = story.characters.filter(function (x) { return x.id === a.id; })[0] || story.characters[0], x = (POSX[a.pos] != null ? POSX[a.pos] : 0) * (n > 2 ? 1.25 : 1);
      var ease = Math.min(1, lt / 0.35); ease = 1 - (1 - ease) * (1 - ease); var travel = 0;
      if (a.move === "enter_left") travel = (1 - ease) * -480;
      else if (a.move === "enter_right") travel = (1 - ease) * 480;
      else if (a.move === "exit_left") travel = -Math.min(1, p * 1.15) * 430;
      else if (a.move === "exit_right") travel = Math.min(1, p * 1.15) * 430;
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
