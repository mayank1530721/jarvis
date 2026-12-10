// Shot spec: turns a finished Jarvis story (scenes, characters, props, cameras) into the shots a text-to-video model needs.
// Step 0 of docs/TEXT-TO-VIDEO-DESIGN.md. Pure logic, no GPU and no network: it only builds text and JSON.
// The same spec feeds a future local ComfyUI backend, or is exported as shots.md for the free "paste a prompt into a website" route.
(function (root) {
  "use strict";
  var J = root.J = root.J || {};

  // Short name -> the wording a video model understands. Models follow camera words unreliably, so every preset is one plain phrase.
  var CAMERA = {
    slow_push_in:    { label: "Slow push-in",    prompt: "slow steady push-in toward the subject" },
    crash_zoom:      { label: "Crash zoom",      prompt: "sudden fast crash zoom into the subject" },
    pull_back:       { label: "Pull back",       prompt: "camera pulls back to reveal the whole scene" },
    handheld:        { label: "Handheld shake",  prompt: "handheld camera with a strong shake, as if something just hit" },
    locked_off:      { label: "Locked off",      prompt: "static locked-off camera, no movement" },
    orbit:           { label: "Orbit",           prompt: "camera slowly orbits around the subject" },
    whip_pan_left:   { label: "Whip pan left",   prompt: "fast whip pan to the left with motion blur" },
    whip_pan_right:  { label: "Whip pan right",  prompt: "fast whip pan to the right with motion blur" },
    over_shoulder:   { label: "Over the shoulder", prompt: "over-the-shoulder shot looking past one character at what they see" },
    wide_establishing: { label: "Wide establishing", prompt: "wide establishing shot showing the whole place" },
    dolly_zoom:      { label: "Dolly zoom",      prompt: "dolly zoom (vertigo effect): background stretches while the subject stays the same size" },
    fpv_fly:         { label: "FPV fly-through", prompt: "fast first-person fly-through following the action" },
    low_angle_hero:  { label: "Low-angle hero",  prompt: "low-angle heroic shot looking up at the subject" }
  };
  // The app's own camera names (scenes.js) mapped to presets.
  var CAM_FROM_SCENE = { push_in: "slow_push_in", zoom_in: "crash_zoom", zoom_out: "pull_back", shake: "handheld", still: "locked_off", orbit: "orbit",
    pan_left: "whip_pan_left", pan_right: "whip_pan_right", over_shoulder: "over_shoulder", wide: "wide_establishing" };

  var BG_WORDS = { street: "a city street", room: "a cosy room", forest: "a forest", school: "a school hallway", city: "a busy city", night: "a street at night", beach: "a sunny beach", haunted: "an abandoned dark building", shop: "a shop interior", arena: "a game arena", rooftop: "a rooftop", lobby: "a lobby", cave: "a cave", space: "outer space" };
  var ACT_WORDS = { stand: "standing", talk: "talking", walk: "walking", run: "running", wave: "waving", scared: "looking scared", sad: "looking sad", happy: "looking happy", fall: "falling", hold_up: "holding something up", point: "pointing", sleep: "sleeping", sneak: "sneaking", jump_scare: "jumping back in shock", look_around: "looking around", shrug: "shrugging", laugh: "laughing", angry: "looking angry", think: "thinking", dance: "dancing", facepalm: "facepalming" };
  var PROP_WORDS = { cat: "a cat", dog: "a dog", phone: "a phone", cup: "a cup", key: "a key", box: "a box", heart: "a heart", ghost: "a ghost", coin: "a coin", apple: "an apple", egg: "an egg", glow_egg: "a glowing egg", eye: "a giant eye", door: "a door", note: "a note", clock: "a clock", lamp: "a lamp", gift: "a gift", rat: "a rat", bird: "a bird", money_bag: "a money bag", coin_stack: "a stack of coins", trophy: "a trophy", chat: "a chat window", screen: "a screen", portal: "a portal", sword: "a sword", crown: "a crown", bomb: "a bomb", gem: "a gem", fire: "fire", star: "a star", question: "a question mark", exclaim: "an exclamation mark", rocket: "a rocket", tire: "a tire", balloon: "a balloon", shoe: "a shoe", car: "a car", plane: "a plane", gun: "a toy blaster", dagger: "a dagger", shield: "a shield", map: "a map", flashlight: "a flashlight", backpack: "a backpack" };
  var STYLES = {
    roblox3d: "stylised 3D animation of blocky Roblox-style characters, bright colours, soft cinematic lighting",
    blocky: "blocky voxel-style animation, bright flat colours",
    stickman: "simple hand-drawn stickman cartoon, clean white background lines",
    footage: "realistic handheld video footage"
  };
  // Words that must never be drawn on screen (captions and the callout stamp are added later by the renderer).
  var NEGATIVE = "text, subtitles, captions, watermark, logo, blurry, distorted faces, extra fingers, deformed hands, flicker";

  function words(t) { return String(t || "").trim().split(/\s+/).filter(Boolean); }
  function hash(str) { var h = 2166136261, i; str = String(str); for (i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % 2147483647; }

  // One fixed description per character, repeated verbatim in every shot so clips look like the same person.
  function characterSheet(chars) {
    return (chars || []).map(function (c) {
      var acc = c.accessory && c.accessory !== "none" ? " wearing a " + c.accessory.replace("longhair", "long-hair wig").replace("pigtails", "pigtails hairstyle").replace("bunny", "bunny-ear headband") : "";
      return { id: c.id, name: c.name || c.id, text: (c.name || c.id) + ": a blocky Roblox-style character with a " + (c.color || "blue") + " body" + acc };
    });
  }

  // Our scene camera, with three upgrades that the model can show better than the 2D renderer: shock, chase and (rarely) a hero beat.
  function cameraFor(scene, index, total) {
    var cam = CAM_FROM_SCENE[scene.cam] || "slow_push_in", chars = scene.chars || [], i, c;
    for (i = 0; i < chars.length; i++) {
      c = chars[i];
      if (c.act === "jump_scare") return "crash_zoom";
      if ((c.act === "run" || /^cross_/.test(c.move || "")) && (cam === "slow_push_in" || cam === "locked_off")) return /left/.test(c.move || "") ? "whip_pan_left" : (c.act === "run" ? "fpv_fly" : "whip_pan_right");
    }
    if (index === total - 1 && cam === "slow_push_in") return "low_angle_hero";
    return cam;
  }

  function actionLine(scene, sheet) {
    var byId = {}; sheet.forEach(function (s) { byId[s.id] = s; });
    return (scene.chars || []).map(function (c) {
      var who = (byId[c.id] || {}).name || c.id, act = ACT_WORDS[c.act] || "standing", prop = c.prop && c.prop !== "none" ? (PROP_WORDS[c.prop] || "") : "";
      return who + " " + act + (prop ? ", with " + prop + " in view" : "");
    }).join("; ");
  }

  // story: the normalized story ({characters, scenes}) from J.scenes.normalize. opts: {title, look, seed}
  function buildShots(story, opts) {
    opts = opts || {};
    if (!story || !Array.isArray(story.scenes) || !story.scenes.length) return null;
    var sheet = characterSheet(story.characters), style = STYLES[opts.look] || STYLES.roblox3d, total = story.scenes.length, base = hash(opts.seed || opts.title || "short");
    var shots = story.scenes.map(function (s, i) {
      var cam = cameraFor(s, i, total), seconds = Math.max(2, Math.min(5, Math.round(words(s.text).length / 3 * 10) / 10)), place = BG_WORDS[s.bg] || "a street";
      var action = actionLine(s, sheet), view = (CAMERA[cam] || CAMERA.slow_push_in).prompt;
      var keyframe = style + ". " + sheet.map(function (x) { return x.text; }).join(". ") + ". Setting: " + place + ". " + action + ".";
      return { n: i + 1, text: String(s.text || ""), seconds: seconds, camera: cam, bg: s.bg, callout: s.callout || "",
        keyframePrompt: keyframe, prompt: keyframe + " Camera: " + view + ". Smooth natural motion.", negative: NEGATIVE, seed: (base + i * 7919) % 2147483647 };
    });
    return { version: 1, title: String(opts.title || ""), look: opts.look || "roblox3d", style: style, characters: sheet, clipSecondsMax: 5, shots: shots };
  }

  function toJson(spec) { return JSON.stringify(spec, null, 2); }

  // The free route: paste each prompt into a website's free daily allowance, save clips as 01.mp4, 02.mp4..., then ULTRON joins them.
  function toMarkdown(spec) {
    if (!spec) return "";
    var total = spec.shots.reduce(function (a, s) { return a + s.seconds; }, 0), out = [];
    out.push("# Shot list: " + (spec.title || "untitled"));
    out.push("");
    out.push("Make one clip per shot, name the files `01.mp4`, `02.mp4` ... in this order, then tell ULTRON the clips are in the folder. About " + spec.shots.length + " shots, " + Math.round(total) + " seconds of footage.");
    out.push("Keep the same character description in every prompt (already included) so the clips match. Check each site's terms about commercial use and watermarks before you publish, and mark the video as AI-made when you upload it.");
    out.push("");
    out.push("## Style");
    out.push(spec.style);
    out.push("");
    out.push("## Characters");
    spec.characters.forEach(function (c) { out.push("- " + c.text); });
    out.push("");
    out.push("## Avoid (negative prompt)");
    out.push(spec.shots[0].negative);
    spec.shots.forEach(function (s) {
      out.push("");
      out.push("## Shot " + (s.n < 10 ? "0" : "") + s.n + " · " + s.seconds + " s · " + (CAMERA[s.camera] || {}).label);
      out.push("Narration: " + s.text);
      if (s.callout) out.push("On-screen stamp added later by Jarvis (do not draw it): " + s.callout);
      out.push("");
      out.push("Prompt:");
      out.push("```");
      out.push(s.prompt);
      out.push("```");
      out.push("Seed: " + s.seed);
    });
    return out.join("\n") + "\n";
  }

  J.shotspec = { CAMERA: CAMERA, CAM_FROM_SCENE: CAM_FROM_SCENE, STYLES: STYLES, NEGATIVE: NEGATIVE, characterSheet: characterSheet, cameraFor: cameraFor, buildShots: buildShots, toJson: toJson, toMarkdown: toMarkdown };
})(typeof globalThis !== "undefined" ? globalThis : this);
