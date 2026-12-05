// Roblox Shorts studio, the parts that need no screen: script rules and checks, caption timing, voice (Gemini speech) and WAV helpers.
// The picture side (recording the video in the browser) lives in app-shorts.js.
(function (root) {
  var J = root.J = root.J || {};

  var STYLES = {
    story: "a first-person or POV story that happens in a Roblox game (a scary server, a strange player, a trade gone wrong, a secret room). It is clearly fiction.",
    mystery: "a short mystery or creepy-pasta style Roblox story with a twist at the end. It is clearly fiction.",
    funny: "a funny first-person story about a Roblox moment (a noob mistake, a troll, a lucky escape). It is clearly fiction."
  };
  // Words for a target length: about 2.6 spoken words a second.
  function plan(sec) { sec = [30, 45, 60].indexOf(Number(sec)) >= 0 ? Number(sec) : 30; var t = Math.round(sec * 2.6); return { sec: sec, lo: t - 8, hi: t + 8, min: Math.round(t * 0.75), max: Math.round(t * 1.25) }; }
  function writerRules(style, sec) {
    return "You write voice-over scripts for faceless YouTube Shorts about Roblox. Write " + (STYLES[style] || STYLES.story) + "\n" +
      "RULES: " + plan(sec).lo + " to " + plan(sec).hi + " words, about " + plan(sec).sec + " seconds when spoken. The FIRST sentence is the hook: 12 words or fewer, it makes a stranger stop scrolling. Short spoken sentences, simple words, no stage directions, no emojis, no hashtags, no headings inside the script. Build tension, then a twist or a punchy ending that makes people comment. Invent no real usernames, real people or real statistics, never claim Roblox said or did anything, and never present the story as true: it is fiction.\n" +
      "Reply with ONLY a JSON object: {\"title\": \"under 70 characters, curiosity but no lies\", \"script\": \"the full voice-over\", \"description\": \"one line plus a call to comment\", \"tags\": [\"5 to 8 single words without #\"], \"scenes\": [\"4 to 6 short notes on what the background footage should show, in order\"]}";
  }
  function animatedRules(style, sec) {
    return "You write voice-over stories for faceless YouTube Shorts that are ACTED OUT as a cartoon animation. Write " + (STYLES[style] || STYLES.story) + "\n" +
      "The story is a narrator talking while cartoon characters act. Split it into " + (plan(sec).sec <= 30 ? "4 to 6" : "5 to 8") + " SCENES. Together the scene texts are " + plan(sec).lo + " to " + plan(sec).hi + " words (about " + plan(sec).sec + " seconds when spoken, no longer). The FIRST sentence of scene 1 is the hook: 12 words or fewer. Short spoken sentences, simple words, tension, then a twist or a punchy ending that makes people comment. No emojis, no hashtags, no real names or statistics, never claim it is true or that Roblox said anything: it is fiction.\n" +
      "You may ONLY use these names (anything else is replaced):\n" + J.scenes.lib() + "\n" +
      "Give 1 to 3 characters, each {\"id\",\"name\",\"color\",\"accessory\": none|hat|glasses|cap}. For every scene choose a background and what each character on screen does (an action, a position, and optionally a prop they hold or stand next to) so the picture matches the words.\n" +
      "Reply with ONLY a JSON object: {\"title\":\"under 70 characters\",\"description\":\"one line plus a call to comment\",\"tags\":[\"5 to 8 words\"],\"characters\":[...],\"scenes\":[{\"text\":\"what the narrator says in this scene\",\"bg\":\"street\",\"chars\":[{\"id\":\"c1\",\"pos\":\"center\",\"act\":\"talk\",\"prop\":\"none\"}]}]}";
  }
  function parseStory(text) {
    var j = jsonOf(text); if (!j || Array.isArray(j) || !root.J.scenes) return null;
    var n = root.J.scenes.normalize(j); if (!n) return null;
    var tags = Array.isArray(j.tags) ? j.tags : String(j.tags || "").split(/[,\s]+/);
    return { title: String(j.title || "").trim().slice(0, 100), script: n.scenes.map(function (x) { return x.text; }).join(" "), description: String(j.description || "").trim().slice(0, 400),
      tags: tags.map(function (x) { return String(x).replace(/^#/, "").trim(); }).filter(Boolean).slice(0, 10), scenes: [], story: n };
  }
  function ideaRules() {
    return "You suggest ideas for faceless Roblox story Shorts. From the notes below (what is trending in Roblox) and your own sense of what works, give 8 DIFFERENT fictional story ideas. Never state facts or numbers about real games that are not in the notes. Reply with ONLY a JSON array of 8 objects: {\"idea\": \"one sentence story premise\", \"game\": \"the Roblox game or genre it happens in, or empty\"}.";
  }

  function jsonOf(text) {
    var t = String(text || ""), a = t.search(/[\[{]/); if (a < 0) return null;
    var open = t[a], close = open === "{" ? "}" : "]", b = t.lastIndexOf(close);
    if (b <= a) return null;
    try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; }
  }
  function parseScript(text) {
    var j = jsonOf(text); if (!j || Array.isArray(j) || typeof j.script !== "string") return null;
    var tags = Array.isArray(j.tags) ? j.tags : String(j.tags || "").split(/[,\s]+/);
    return { title: String(j.title || "").trim().slice(0, 100), script: String(j.script).replace(/\s+/g, " ").trim(), description: String(j.description || "").trim().slice(0, 400),
      tags: tags.map(function (x) { return String(x).replace(/^#/, "").trim(); }).filter(Boolean).slice(0, 10), scenes: (Array.isArray(j.scenes) ? j.scenes : []).map(String).slice(0, 8) };
  }
  function parseIdeas(text) {
    var j = jsonOf(text); if (!Array.isArray(j)) return [];
    return j.map(function (x) { return typeof x === "string" ? { idea: x, game: "" } : { idea: String(x && x.idea || "").trim(), game: String(x && x.game || "").trim() }; }).filter(function (x) { return x.idea; }).slice(0, 10);
  }
  function words(s) { return (String(s || "").match(/\S+/g) || []); }
  // Plain-English problems with a script (empty list = fine to voice).
  function check(s, sec) {
    var P = plan(sec), bad = [], t = String((s && s.script) || ""), n = words(t).length, first = (t.split(/(?<=[.!?])\s+/)[0] || "");
    if (n < P.min) bad.push("too short (" + n + " words; it should be about " + P.lo + " to " + P.hi + " for " + P.sec + " seconds)");
    if (n > P.max) bad.push("too long (" + n + " words; over about " + Math.round(n / 2.6) + " seconds, the target is " + P.sec + ")");
    if (words(first).length > 16) bad.push("the opening line is too long to work as a hook");
    if (/#\w/.test(t)) bad.push("hashtags inside the script");
    if (/[\u{1F300}-\u{1FAFF}]/u.test(t)) bad.push("emojis inside the script");
    if (/\[[^\]]*\]|\{[^}]*\}|lorem|TODO|\bINSERT\b/i.test(t)) bad.push("placeholder text");
    if (/\b(roblox (said|announced|confirmed|banned)|true story|this really happened|real story)\b/i.test(t)) bad.push("claims something real or official");
    if (!s || !String(s.title || "").trim()) bad.push("no title");
    return bad;
  }
  // Caption chunks of at most 4 words, breaking at punctuation first.
  function splitCaptions(script) {
    var out = [], parts = String(script || "").replace(/\s+/g, " ").trim().split(/(?<=[.!?,;:])\s+/);
    parts.forEach(function (p) {
      var w = words(p); for (var i = 0; i < w.length; i += 4) out.push(w.slice(i, i + 4).join(" "));
    });
    return out.filter(Boolean);
  }
  // Gives each chunk a start and end inside the audio, by how long it takes to say (letters, plus a pause after punctuation).
  function timeCaptions(chunks, duration) {
    var w = chunks.map(function (c) { return c.replace(/[^\w]/g, "").length + 2 + (/[.!?]$/.test(c) ? 4 : /[,;:]$/.test(c) ? 2 : 0); });
    var total = w.reduce(function (a, b) { return a + b; }, 0) || 1, t = 0;
    return chunks.map(function (c, i) { var d = duration * w[i] / total, r = { text: c, start: t, end: t + d }; t += d; return r; });
  }

  // ---- voice: Gemini speech (uses the Gemini key already in Settings) ----
  var VOICES = ["Puck", "Charon", "Kore", "Fenrir", "Leda", "Orus", "Aoede", "Zephyr"];
  function b64bytes(b64) { var s = root.atob(String(b64).replace(/\s+/g, "")), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function pcmToWav(pcm, rate) {
    rate = rate || 24000; var n = pcm.length, b = new Uint8Array(44 + n), v = new DataView(b.buffer);
    function str(o, s) { for (var i = 0; i < s.length; i++) b[o + i] = s.charCodeAt(i); }
    str(0, "RIFF"); v.setUint32(4, 36 + n, true); str(8, "WAVE"); str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, n, true); b.set(pcm, 44);
    return b;
  }
  // Finds the base64 audio anywhere in a reply (the two Gemini request styles answer in different shapes).
  function findAudio(o, depth) {
    if (!o || typeof o !== "object" || (depth || 0) > 8) return null;
    if (typeof o.data === "string" && o.data.length > 200 && (!o.type || /audio/i.test(o.type)) ) return { data: o.data, mime: o.mime_type || o.mimeType || "" };
    if (o.inlineData && o.inlineData.data) return { data: o.inlineData.data, mime: o.inlineData.mimeType || "" };
    for (var k in o) { var r = findAudio(o[k], (depth || 0) + 1); if (r) return r; }
    return null;
  }
  function toWav(found) {
    var bytes = b64bytes(found.data);
    if (bytes.length > 12 && String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) === "RIFF") return bytes;   // already a WAV file
    var m = /rate=(\d+)/.exec(found.mime || ""); return pcmToWav(bytes, m ? Number(m[1]) : 24000);
  }
  async function speak(key, text, voice, style, f) {
    f = f || root.fetch; if (!key) throw new Error("No Gemini key. Add it in Settings first.");
    var errs = [], base = "https://generativelanguage.googleapis.com/v1beta";
    var attempts = [
      { url: base + "/interactions", body: { model: "gemini-3.8-flash-tts", input: [{ type: "user_input", content: [{ type: "text", text: text, annotations: style ? [{ type: "speech_metadata", style: style }] : [] }] }], response_format: { type: "audio" }, generation_config: { speech_config: [{ voice: voice || "Puck" }] } } },
      { url: base + "/models/gemini-2.5-flash-preview-tts:generateContent", body: { contents: [{ parts: [{ text: (style ? style + ": " : "") + text }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice || "Puck" } } } } } }
    ];
    for (var i = 0; i < attempts.length; i++) {
      try {
        var res = await f(attempts[i].url, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(attempts[i].body) });
        var data = await res.json().catch(function () { return {}; });
        if (!res.ok) { errs.push((data && data.error && data.error.message || ("HTTP " + res.status)).slice(0, 160)); if (res.status === 401 || res.status === 403) break; continue; }
        var found = findAudio(data); if (found) return toWav(found);
        errs.push("no audio in the reply");
      } catch (e) { errs.push(e.message); }
    }
    throw new Error("The voice could not be made: " + errs.join(" | "));
  }

  J.shorts = { plan: plan, animatedRules: animatedRules, parseStory: parseStory, STYLES: STYLES, VOICES: VOICES, writerRules: writerRules, ideaRules: ideaRules, parseScript: parseScript, parseIdeas: parseIdeas, check: check, splitCaptions: splitCaptions, timeCaptions: timeCaptions, pcmToWav: pcmToWav, findAudio: findAudio, toWav: toWav, speak: speak, jsonOf: jsonOf };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
