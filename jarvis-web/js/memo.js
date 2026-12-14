// Workspace memory: each agent keeps its own chat. The model only reads the last 16 messages, so older chat is
// turned into notes (a memo) that rides along in the system prompt, and the full old messages are archived so
// nothing is lost: recall() searches them. Pure logic here; the model call lives in app-memo.js.
(function (root) {
  "use strict";
  var J = root.J = root.J || {};
  var KEEP = 16, TRIGGER = 28, MEMO_MAX = 7000, ARCH_MAX = 300000, ITEM_MAX = 1500;
  function store() { return J.store; }
  function text(m) {
    if (!m) return "";
    var c = m.content;
    if (Array.isArray(c)) c = c.map(function (p) { return typeof p === "string" ? p : (p && p.text) || ""; }).join(" ");
    return String(c == null ? "" : c);
  }
  // Index where the "recent" part starts: a user message, so no tool answer is cut off from its call.
  function cutPoint(h, keep) {
    keep = keep || KEEP;
    var start = Math.max(0, h.length - keep);
    while (start < h.length && h[start] && h[start].role !== "user") start++;
    return start >= h.length ? 0 : start;
  }
  function shouldCompact(h) { return Array.isArray(h) && h.length > TRIGGER && cutPoint(h) > 4; }
  function clip(s, n) { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n) + "..." : s; }
  // A readable transcript of old messages for the summariser.
  function digest(msgs, maxChars) {
    var out = [], total = 0, limit = maxChars || 16000;
    msgs.forEach(function (m) {
      var t = text(m), line;
      if (m.role === "user") line = "USER: " + clip(t, 900);
      else if (m.role === "assistant" && m.tool_calls && m.tool_calls.length) line = "ASSISTANT used tools: " + m.tool_calls.map(function (c) { return c.function && c.function.name; }).join(", ") + (t ? " | " + clip(t, 300) : "");
      else if (m.role === "assistant") line = "ASSISTANT: " + clip(t, 1100);
      else if (m.role === "tool") line = "TOOL RESULT: " + clip(t, 350);
      else return;
      if (total + line.length > limit) return;
      total += line.length + 1; out.push(line);
    });
    return out.join("\n");
  }
  // Used when the model cannot be reached: still keeps what was asked and the start of each answer.
  function extractive(msgs) {
    var out = [], lastUser = "";
    msgs.forEach(function (m) {
      if (m.role === "user") lastUser = clip(text(m), 220);
      else if (m.role === "assistant" && !m.tool_calls && text(m)) { out.push("- Asked: " + lastUser + " | Answer: " + clip(text(m), 260)); lastUser = ""; }
    });
    return out.join("\n");
  }
  function mergePrompt(oldMemo, transcript) {
    return "You keep the long-term notes of one workspace in an assistant app. Update the notes by merging the NEW CHAT into the CURRENT NOTES.\n" +
      "Rules: keep EVERY concrete detail that could matter later: names, numbers, prices, dates, links, file and lead names, decisions and the reason for them, the user's preferences and rules, what was tried and failed, what is finished, and every open task. " +
      "Drop only greetings, filler and exact repeats. Never invent anything. Do not shorten a fact into a vague phrase.\n" +
      "Format: plain text, headings FACTS, DECISIONS, DONE, OPEN, each with short bullet lines. At most 1000 words. Output only the notes.\n\n" +
      "CURRENT NOTES:\n" + (oldMemo || "(none yet)") + "\n\nNEW CHAT:\n" + transcript;
  }
  function getMemo(id) { var m = store() ? store().get("jarvis.memo." + id, "") : ""; return typeof m === "string" ? m : ""; }
  function setMemo(id, t) { if (store()) store().set("jarvis.memo." + id, String(t || "").slice(0, MEMO_MAX)); }
  function archive(id, msgs) {
    if (!store()) return;
    var a = store().get("jarvis.archive." + id, []), now = Date.now(), total = 0;
    if (!Array.isArray(a)) a = [];
    msgs.forEach(function (m) {
      var t = text(m); if (!t || (m.role !== "user" && m.role !== "assistant" && m.role !== "tool")) return;
      a.push({ r: m.role === "user" ? "u" : m.role === "tool" ? "t" : "a", c: t.slice(0, ITEM_MAX), t: now });
    });
    for (var i = a.length - 1; i >= 0; i--) { total += a[i].c.length; if (total > ARCH_MAX) { a = a.slice(i + 1); break; } }
    store().set("jarvis.archive." + id, a);
  }
  function words(q) { return String(q || "").toLowerCase().split(/[^a-z0-9À-￿]+/).filter(function (w) { return w.length >= 3; }); }
  // Search the memo and the archived messages of one workspace.
  function recall(id, query, n) {
    var ws = words(query); if (!ws.length) return [];
    var hits = [], a = store() ? store().get("jarvis.archive." + id, []) : [];
    function score(s) { var l = s.toLowerCase(), k = 0; ws.forEach(function (w) { if (l.indexOf(w) >= 0) k++; }); return k; }
    getMemo(id).split("\n").forEach(function (line) { var k = score(line); if (k) hits.push({ k: k + 0.5, s: "[notes] " + clip(line, 400) }); });
    (Array.isArray(a) ? a : []).forEach(function (m) { var k = score(m.c); if (k) hits.push({ k: k, s: "[" + (m.r === "u" ? "you said" : m.r === "t" ? "tool" : "agent said") + ", " + new Date(m.t).toISOString().slice(0, 10) + "] " + clip(m.c, 500) }); });
    hits.sort(function (x, y) { return y.k - x.k; });
    return hits.slice(0, n || 6).map(function (h) { return h.s; });
  }
  function prompt(id) {
    var m = getMemo(id);
    return m ? "\n\nWORKSPACE MEMORY (notes from earlier chat in this workspace; the chat window only shows the latest messages, so trust these notes for older facts, and use recall_memory to find exact wording):\n" + m : "";
  }
  J.memo = { KEEP: KEEP, TRIGGER: TRIGGER, MEMO_MAX: MEMO_MAX, text: text, cutPoint: cutPoint, shouldCompact: shouldCompact, digest: digest, extractive: extractive, mergePrompt: mergePrompt, get: getMemo, set: setMemo, archive: archive, recall: recall, prompt: prompt };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
