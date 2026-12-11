// Keeps a series from looking mass-produced. YouTube demonetizes channels whose episodes feel templated ("characters repeatedly placed in the
// same situation with the same outcome"), and gives limited or no ads to weapon violence early in a video. This module never calls a model:
// it fingerprints finished episodes, tells the writer what to do differently, and checks the new draft against the last few.
(function (root) {
  "use strict";
  var J = root.J = root.J || {};
  var WEAPONS = ["gun", "dagger", "sword", "bomb"];
  var SHAPES = [
    ["countdown", "a ticking clock: one hard deadline the hero keeps losing time against"],
    ["two-person standoff", "almost all dialogue: two characters, one secret, a conversation that turns on one sentence"],
    ["mystery clue", "the hero follows 3 clues to one wrong answer, then sees the real one"],
    ["chase with a twist", "a chase where the chased one is not who we thought"],
    ["quiet dread", "slow and nearly silent: small wrong details pile up until one is unbearable"],
    ["rule broken", "the world rule is used cleverly to solve a problem, then it costs something"],
    ["flashback reveal", "cut between now and a past moment that changes what the present means"],
    ["comedy of errors", "a plan goes wrong in a chain of funny, escalating mistakes"],
    ["betrayal", "an ally's choice, shown from the other side, changes the hero's goal"],
    ["heist", "a small team, one object, one thing nobody planned for"]
  ];
  var ENDINGS = [["reversal", "the last line flips the meaning of what we just watched"], ["new question", "answers one question and raises a bigger one"], ["bad choice", "the hero makes a choice we can argue about"], ["quiet beat", "a calm last image that carries a cost"], ["reveal", "a fact the hero does not know but we do"]];
  var CTAS = ["Part {n}: tell me what Kai should do next.", "What would you have done? Part {m} next.", "Episode {n} done. Who do you trust in this one?", "Guess the twist in part {m}.", "{n} of {t}. Reply with your theory.", "Not over yet: part {m} is coming.", "Which choice was the mistake? Say it below.", "Part {m} answers one thing and breaks another."];
  var TAG_POOL = ["#robloxstory", "#storytime", "#animatedstory", "#shortfilm", "#mystery", "#cliffhanger", "#robloxanimation", "#originalstory", "#thriller", "#scifi"];

  function words(s) { return (String(s || "").toLowerCase().match(/[a-z']+/g) || []); }
  function grams(s, n) { var w = words(s), out = {}, i; for (i = 0; i + n <= w.length; i++) out[w.slice(i, i + n).join(" ")] = 1; return out; }
  function jaccard(a, b) { var ka = Object.keys(a), kb = b, hit = 0; ka.forEach(function (k) { if (kb[k]) hit++; }); var u = ka.length + Object.keys(kb).length - hit; return u ? hit / u : 0; }
  function hash(s) { var h = 2166136261, i; s = String(s || ""); for (i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  function endingType(script) {
    var last = String(script || "").trim().split(/(?<=[.!?])\s+/).pop() || "";
    return /\?\s*$/.test(last) ? "question" : /\b(but|until|except|wasn't|was not|never|actually|really)\b/i.test(last) ? "reversal" : /!\s*$/.test(last) ? "shout" : "statement";
  }
  // What an episode looked like: enough to compare, small enough to store.
  function fingerprint(story, script) {
    var sc = story && Array.isArray(story.scenes) ? story.scenes : [], props = [], weaponScenes = [];
    sc.forEach(function (s, i) { (s.chars || []).forEach(function (c) { if (c.prop && c.prop !== "none") { props.push(c.prop); if (WEAPONS.indexOf(c.prop) >= 0 && weaponScenes.indexOf(i) < 0) weaponScenes.push(i); } }); });
    return { n: sc.length, bgs: sc.map(function (s) { return s.bg; }), cams: sc.map(function (s) { return s.cam; }), opener: sc[0] ? sc[0].bg + "/" + sc[0].cam : "", props: props, weaponScenes: weaponScenes,
      first: words(script).slice(0, 3).join(" "), ending: endingType(script), grams: Object.keys(grams(script, 3)).slice(0, 120) };
  }
  function toSet(a) { var o = {}; (a || []).forEach(function (k) { o[k] = 1; }); return o; }
  function overlap(a, b) { var A = toSet(a), B = toSet(b), ka = Object.keys(A), hit = 0; ka.forEach(function (k) { if (B[k]) hit++; }); return ka.length ? hit / ka.length : 0; }
  function pickShape(recentShapes, seed) {
    var used = (recentShapes || []).slice(-4), pool = SHAPES.filter(function (s) { return used.indexOf(s[0]) < 0; }); if (!pool.length) pool = SHAPES;
    return pool[hash(seed) % pool.length];
  }
  function pickEnding(recentEndings, seed) {
    var used = (recentEndings || []).slice(-2), pool = ENDINGS.filter(function (s) { return used.indexOf(s[0]) < 0; }); if (!pool.length) pool = ENDINGS;
    return pool[hash("e" + seed) % pool.length];
  }
  // Text added to the writer's instructions. `recent` = fingerprints of the last episodes, oldest first.
  function plan(seed, opts) { opts = opts || {}; return { shape: pickShape(opts.shapes, seed), ending: pickEnding(opts.endings, seed) }; }
  function brief(recent, seed, opts) {
    recent = (recent || []).slice(-3); opts = opts || {};
    var pl = plan(seed, opts), shape = pl.shape, end = pl.ending, lastBgs = [], seenOpen = [], weaponRecent = 0, firsts = [];
    recent.forEach(function (f) { (f.bgs || []).forEach(function (b) { if (lastBgs.indexOf(b) < 0) lastBgs.push(b); }); if (f.opener) seenOpen.push(f.opener); if (f.weaponScenes && f.weaponScenes.length) weaponRecent++; if (f.first) firsts.push('"' + f.first + '"'); });
    return "\nVARIETY (YouTube demonetizes channels whose episodes feel templated, so this episode must NOT feel like the last ones):\n" +
      "- Story shape for this episode: " + shape[0] + " (" + shape[1] + "). Build the whole episode on it.\n" +
      "- Ending type: " + end[0] + " (" + end[1] + "). Do not end like the previous episodes.\n" +
      (lastBgs.length ? "- Recent episodes already used these settings: " + lastBgs.join(", ") + ". Open this episode in a different one and use at most one of them.\n" : "") +
      (seenOpen.length ? "- Do not open with these background/camera pairs again: " + seenOpen.join(", ") + ".\n" : "") +
      (firsts.length ? "- Do not start the first line with: " + firsts.join(", ") + ".\n" : "") +
      "- WEAPONS: avoid weapon props (gun, dagger, sword, bomb) unless the plot truly needs one" + (weaponRecent >= 1 ? " (a recent episode already had one, so use none this time)" : "") + ". Never show a weapon in the first scene: weapon violence in the first seconds loses ad revenue. Show consequences and tension instead of weapons.\n" +
      "- No graphic injury. Danger is shown by reactions, shadows and sound, not gore.\n";
  }
  // Compare a new draft with recent episodes. `hard` = send back for a rewrite, `soft` = tell the user.
  function check(story, script, recent) {
    var hard = [], soft = [], f = fingerprint(story, script), prev = recent || [], last = prev[prev.length - 1];
    if (f.weaponScenes.indexOf(0) >= 0) hard.push("a weapon is shown in the first scene; weapon violence in the first seconds gets no ads on YouTube, so open without one");
    var wr = prev.slice(-2).filter(function (x) { return x.weaponScenes && x.weaponScenes.length; }).length;
    if (f.weaponScenes.length && wr >= 2) hard.push("weapons appeared in each of the last two episodes too; repeating them looks templated and limits ads");
    else if (f.weaponScenes.length > 2) soft.push("weapons appear in " + f.weaponScenes.length + " scenes; fewer would keep more ad revenue");
    if (last) {
      if (f.opener && f.opener === last.opener) hard.push("it opens on the same background and camera as the previous episode (" + f.opener + ")");
      if (overlap(f.bgs, last.bgs) >= 0.8 && f.bgs.length >= 3) hard.push("it uses almost the same settings as the previous episode");
      if (f.first && f.first === last.first) hard.push('its first line starts with the same words as the previous episode ("' + f.first + '")');
    }
    prev.forEach(function (x) { if (x.first && x.first === f.first && x !== last) soft.push('the first line starts like an earlier episode ("' + f.first + '")'); });
    var mine = toSet(f.grams), worst = 0; prev.forEach(function (x) { var j = jaccard(mine, toSet(x.grams)); if (j > worst) worst = j; });
    if (worst >= 0.3) hard.push("the wording is " + Math.round(worst * 100) + "% the same as an earlier episode");
    else if (worst >= 0.18) soft.push("some phrasing repeats an earlier episode");
    if (prev.length >= 2 && prev.slice(-2).every(function (x) { return x.ending === f.ending; }) && f.ending !== "statement") soft.push('three episodes in a row end the same way (' + f.ending + ')');
    return { hard: hard, soft: soft, fingerprint: f };
  }
  // Part line for the description, rotated so every episode does not end with the same sentence.
  function cta(n, total, seed) {
    if (n >= total) return "The final part. Thanks for watching the whole story!";
    return CTAS[hash("c" + seed + n) % CTAS.length].replace(/\{n\}/g, n).replace(/\{m\}/g, n + 1).replace(/\{t\}/g, total);
  }
  function tags(n, seed, base) {
    var b = (base || []).filter(Boolean).slice(0, 3), pool = TAG_POOL.filter(function (t) { return b.indexOf(t) < 0; }), out = b.slice(), i = hash("t" + seed + n);
    while (out.length < 5 && pool.length) { out.push(pool.splice(i % pool.length, 1)[0]); i = (i * 31 + 7) >>> 0; }
    if (out.indexOf("#shorts") < 0) out.push("#shorts");
    return out;
  }
  J.variety = { WEAPONS: WEAPONS, SHAPES: SHAPES, ENDINGS: ENDINGS, fingerprint: fingerprint, plan: plan, brief: brief, check: check, cta: cta, tags: tags, endingType: endingType };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
