// Speech output: picking a voice for each agent, and speaking.
// A browser can only use the voices installed on the computer, so "deep male" is a best effort:
// voices are scored, and the user can always pick one by hand in Settings.
(function (root) {
  "use strict";
  var J = root.J = root.J || {};

  // Word-boundary matching matters: the old check looked for the letters "male", which are
  // also inside "Female", so female voices were being picked as male ones.
  var FEMALE = /\b(female|woman|girl|zira|hazel|susan|libby|sonia|maisie|aria|jenny|emma|amy|michelle|ana|eva|heera|neerja|swara|samantha|victoria|karen|moira|tessa|fiona|serena|kate|catherine|ava|ivy|joanna|salli|kendra|kimberly|nicole|olivia|sara|clara|natasha|isabella|ayanda|kalpana)\b/i;
  var MALE = /\b(male|ryan|thomas|george|alfie|oliver|arthur|daniel|james|brian|david|mark|guy|christopher|eric|davis|andrew|roger|steffan|jason|tony|william|ravi|prabhat|rishi|liam|connor|mitchell|aaron|fred|alex|tom|lee|hemant|steven|ronald|ollie)\b/i;

  function isFemale(name) { return FEMALE.test(name || ""); }
  function isMale(name) { return !isFemale(name) && MALE.test(name || ""); }

  // Higher is better. Gender dominates, then language, then a preferred name, then voice quality.
  function scoreVoice(v, hint) {
    var s = 0, name = v.name || "", lang = v.lang || "";
    if (hint && hint.gender === "female") s += isFemale(name) ? 180 : (isMale(name) ? -180 : 0);
    else if (hint && hint.gender === "male") s += isMale(name) ? 180 : (isFemale(name) ? -180 : 0);
    else s += isMale(name) ? 100 : (isFemale(name) ? -100 : 0);
    if (hint && hint.lang && lang.toLowerCase().replace("_", "-").indexOf(hint.lang.toLowerCase()) === 0) s += 40;
    else if (/^en([-_]|$)/i.test(lang)) s += 20;
    if (hint && hint.names) {
      var lower = name.toLowerCase();
      for (var i = 0; i < hint.names.length; i++) if (new RegExp("\\b" + hint.names[i] + "\\b").test(lower)) { s += 25; break; }
    }
    if (/natural|neural|online/i.test(name)) s += 15;
    else if (/google/i.test(name)) s += 10;
    else if (/microsoft/i.test(name)) s += 8;
    return s;
  }

  // The user's explicit choice wins; otherwise the best-scoring voice; otherwise whatever exists.
  function pickVoice(voices, voiceURI, hint) {
    if (!voices || !voices.length) return null;
    if (voiceURI) {
      for (var i = 0; i < voices.length; i++) if (voices[i].voiceURI === voiceURI) return voices[i];
    }
    var best = null, bestScore = -Infinity;
    for (var j = 0; j < voices.length; j++) {
      var sc = scoreVoice(voices[j], hint);
      if (sc > bestScore) { best = voices[j]; bestScore = sc; }
    }
    return best;
  }

  // Voices in the order shown in Settings: likely-male English first, then everything else.
  function orderVoices(voices, hint) {
    return voices.slice().sort(function (a, b) { return scoreVoice(b, hint) - scoreVoice(a, hint); });
  }

  J.voice = { isMale: isMale, isFemale: isFemale, scoreVoice: scoreVoice, pickVoice: pickVoice, orderVoices: orderVoices };

  // ---- everything below needs a browser ----
  var synth = root.speechSynthesis;
  var current = null;

  // What is actually read aloud. Code is not read out, and a council verdict block (VERDICT / CONDITIONS /
  // RISKS / NEXT) is shown on screen instead of being read as labels and symbols, which sounds like a script.
  var VERDICT_BLOCK = /^[ \t>*_#-]*VERDICT[ \t*_]*:[ \t*_]*(APPROVED|CONDITIONAL|REJECTED)\b/im;
  function speakable(text) {
    var t = String(text == null ? "" : text).replace(/```[\s\S]*?```/g, " code block. ");
    var m = VERDICT_BLOCK.exec(t);
    if (m) {
      var before = t.slice(0, m.index).replace(/[*_`#>\s]+/g, " ").trim();
      t = before.length > 20 ? before + " The full verdict is on screen." : "My verdict is " + m[1].toLowerCase() + ". The conditions and risks are on screen.";
    }
    return cleanForSpeech(t);
  }
  // Spoken text is what a person would say. Stage directions (*smiles*, (laughs), [pauses]) and narrated machine metaphors
  // ("my screen is flickering") read like a script, so they are dropped; "..." and dashes become a normal pause; emoji and links are not read.
  var META = /\b(my|the|this)\s+(screen|interface|display|hud|orb|circuits?|code|processors?|systems?|software|hardware|cpu|gpu|memory banks?)\b[^.!?\n]*\b(flicker\w*|glitch\w*|warm(?:s|ed|er|ing)?|overheat\w*|blush\w*|short[- ]?circuit\w*|stutter\w*|lag(?:s|ged|ging)?|skips? a beat|fluster\w*|tingl\w*|buzz\w*|hum(?:s|ming)?)\b[^.!?\n]*[.!?]?/gi;
  function cleanForSpeech(text) {
    var t = String(text == null ? "" : text);
    t = t.replace(/\*\*([^*\n]+)\*\*/g, "$1").replace(/(^|\s)\*[^*\n]{1,80}\*(?=\s|[.,!?]|$)/g, " ").replace(/\[[^\]\n]{1,80}\]/g, " ").replace(/\((?:[^()\n]{1,60})\)/g, function (m) { return /^\((?:smil|laugh|blush|giggl|sigh|pause|wink|grin|nod|shrug|chuckl|whisper|softly|warmly|shyly|beat|flicker|glitch|clears throat)/i.test(m) ? " " : m; });
    t = t.replace(META, " ").replace(/https?:\/\/\S+/g, " link ").replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "");
    t = t.replace(/\.{2,}|\u2026/g, ", ").replace(/\s*[\u2014\u2013]\s*/g, ", ").replace(/,\s*,/g, ",").replace(/[*_`#>]/g, "");
    return t.replace(/\s+([,.!?])/g, "$1").replace(/\s{2,}/g, " ").replace(/^[,\s]+/, "").trim();
  }
  // Feelings are acted, not narrated: *blushes*, (laughs) and "my screen is flickering" are not read out. They become cues the
  // interface really performs (the core flickers, warms, pulses) while the spoken line stays plain.
  var CUES = [["flicker", /flicker\w*|glitch\w*|short[- ]?circuit\w*|static/i], ["warm", /blush\w*|warm(?:s|ed|er|ing)?|flush\w*|heat\w*|overheat\w*|smil\w*|giggl\w*|grin\w*/i], ["pulse", /laugh\w*|chuckl\w*|gasp\w*|excit\w*|bounc\w*|sparkl\w*/i], ["dim", /sigh\w*|sad\w*|dim\w*|frown\w*|pause\w*|hesitat\w*|fidget\w*/i]];
  function cueScan(text) {
    var t = String(text == null ? "" : text), found = [], bits = [];
    (t.match(/(^|\s)\*[^*\n]{1,80}\*(?=\s|[.,!?]|$)/g) || []).forEach(function (m) { bits.push(m); });
    (t.match(/\[[^\]\n]{1,80}\]|\([^()\n]{1,60}\)/g) || []).forEach(function (m) { bits.push(m); });
    var mm = t.match(META); if (mm) bits.push(mm[0]);
    bits.forEach(function (b) { CUES.forEach(function (c) { if (c[1].test(b) && found.indexOf(c[0]) < 0) found.push(c[0]); }); });
    return found;
  }
  J.cueScan = cueScan;
  J.cleanForSpeech = cleanForSpeech;
  J.speakable = speakable;

  J.voices = function () { return synth ? synth.getVoices() : []; };

  // Voice energy for the Talk-mode visual: kicks on each spoken word, decays; a gentle swell while speaking when the voice gives no word events.
  var kick = 0, kickAt = 0, speakingNow = false;
  J.speechLevel = function () {
    var now = Date.now(), k = kick * Math.exp(-(now - kickAt) / 140);
    return speakingNow ? Math.min(1, Math.max(k, .22 + .12 * Math.sin(now / 95) * Math.sin(now / 230))) : k;
  };
  J.stopSpeaking = function () {
    if (!synth) return;
    speakingNow = false;
    var u = current;
    if (u && u._finish) u._finish();
    current = null;
    synth.cancel();
  };

  // Speak as one agent. Returns a promise that resolves when speech ends (or after maxMs),
  // so a caller can wait for a line to finish before doing the next thing.
  J.speak = function (text, agentId, hooks, maxMs, override) {
    hooks = hooks || {};
    if (!synth) return Promise.resolve();
    var clean = speakable(text);
    if (!clean) return Promise.resolve();
    synth.cancel();
    var agent = J.AGENTS[agentId], prefs = override ? { voice: override } : J.prefs.get(agentId);
    var u = new root.SpeechSynthesisUtterance(clean);
    var voice = pickVoice(J.voices(), prefs.voice.voiceURI, agent.voice);
    if (voice) u.voice = voice;
    u.rate = prefs.voice.rate; u.pitch = prefs.voice.pitch; u.volume = 1;
    current = u;
    return new Promise(function (resolve) {
      var finished = false;
      var timer = setTimeout(function () { u._finish(); }, maxMs || 15000);
      u._finish = function () {
        if (finished) return; finished = true; clearTimeout(timer); if (u === current || !current) speakingNow = false;
        if (hooks.onEnd) hooks.onEnd(u === current);
        resolve();
      };
      u.onstart = function () { speakingNow = true; if (current === u && hooks.onStart) hooks.onStart(); };
      u.onboundary = function () { kick = .85 + Math.random() * .15; kickAt = Date.now(); };
      u.onend = u._finish; u.onerror = u._finish;
      synth.speak(u);
    });
  };

  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
