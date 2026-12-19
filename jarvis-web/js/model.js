// Talking to the AI model over any OpenAI-compatible API (Gemini by default).
// Handles streaming, retries, backup models and tool calls.
(function (root) {
  "use strict";
  var J = root.J = root.J || {};
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  // Read a streamed (server-sent events) reply, calling onToken with the text so far.
  async function readStream(res, onToken, bump) {
    var reader = res.body.getReader(), dec = new TextDecoder();
    var buf = "", content = "", calls = [], finished = false, cutShort = false;
    while (true) {
      var r = await reader.read();
      if (r.done) break;
      if (bump) bump();
      buf += dec.decode(r.value, { stream: true });
      var i;
      while ((i = buf.indexOf("\n")) >= 0) {
        var line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith("data:")) continue;
        var data = line.slice(5).trim();
        if (data === "[DONE]") { finished = true; continue; }
        var j; try { j = JSON.parse(data); } catch (e) { continue; }
        var fr = j.choices && j.choices[0] && j.choices[0].finish_reason; if (fr) { finished = true; if (fr === "length") cutShort = true; }
        var d = j.choices && j.choices[0] && j.choices[0].delta;
        if (!d) continue;
        if (d.content) { content += d.content; if (onToken) onToken(content); }
        for (var k = 0; k < (d.tool_calls || []).length; k++) {
          var tc = d.tool_calls[k], call;
          var slot = tc.index !== undefined ? calls[tc.index] : undefined;
          // A chunk that arrives with a different id than the call already in its slot is a new
          // call. Some providers number every parallel call 0; without this they get merged.
          var sameCall = slot && !(tc.id && slot.id && tc.id !== slot.id);
          if (sameCall) call = slot;
          else if ((tc.function && tc.function.name) || tc.id) {
            call = { id: tc.id || "", type: "function", function: { name: "", arguments: "" } };
            if (tc.index !== undefined && !slot) calls[tc.index] = call; else calls.push(call);
          } else call = calls[calls.length - 1];
          if (!call) continue;
          if (tc.id) call.id = tc.id;
          if (tc.function && tc.function.name) call.function.name = tc.function.name;
          if (tc.function && tc.function.arguments) call.function.arguments += tc.function.arguments;
          // Gemini 3+ needs Google's opaque thought signature sent back unchanged with the tool call.
          if (tc.extra_content) call.extra_content = Object.assign({}, call.extra_content || {}, tc.extra_content);
        }
      }
    }
    calls = calls.filter(Boolean);
    calls.forEach(function (c, n) { if (!c.id) c.id = "call_" + Date.now() + "_" + n; });
    if (!content && !calls.length) { var e = new Error("Empty reply from the model"); e.parse = true; throw e; }
    // A stream that just stops (no finish marker) lost its ending: a half page or half a tool call. Treat it as a failure so it is retried.
    if (!finished && (content.length > 200 || calls.length)) { var ce = new Error("The reply was cut off before it finished"); ce.parse = true; throw ce; }
    var msg = { role: "assistant", content: content || null };
    if (calls.length) msg.tool_calls = calls;
    if (cutShort) msg.cutShort = true;
    return msg;
  }

  // Gemini 2.5 and 3 refuse a conversation that contains a function call without the "thought signature" it attached to it.
  // Calls made by another model (Groq) or saved from before never have one, so after a fallback to Gemini the whole chat is
  // rejected. Google documents this placeholder for exactly that case; real signatures are always kept.
  var SKIP_SIG = "skip_thought_signature_validator";
  function withSignatures(messages) {
    return messages.map(function (m) {
      if (!m || m.role !== "assistant" || !m.tool_calls || !m.tool_calls.length) return m;
      return Object.assign({}, m, { tool_calls: m.tool_calls.map(function (tc) {
        var g = tc.extra_content && tc.extra_content.google;
        if (g && g.thought_signature) return tc;
        return Object.assign({}, tc, { extra_content: Object.assign({}, tc.extra_content || {}, { google: Object.assign({}, g || {}, { thought_signature: SKIP_SIG }) }) });
      }) });
    });
  }
  // Last resort for Gemini: rewrite earlier function calls and their results as plain text, so no function call is left
  // for it to ask a signature for. The model still sees what was done and what came back.
  function flattenToolHistory(messages) {
    var names = {};
    return messages.map(function (m) {
      if (m && m.role === "assistant" && m.tool_calls && m.tool_calls.length) {
        m.tool_calls.forEach(function (tc) { names[tc.id] = tc.function && tc.function.name; });
        var used = m.tool_calls.map(function (tc) { return (tc.function && tc.function.name || "tool") + "(" + String(tc.function && tc.function.arguments || "").slice(0, 200) + ")"; }).join(", ");
        return { role: "assistant", content: (m.content ? String(m.content) + "\n" : "") + "[I used: " + used + "]" };
      }
      if (m && m.role === "tool") return { role: "user", content: "[Result of " + (names[m.tool_call_id] || "tool") + "]\n" + String(m.content == null ? "" : m.content) };
      return m;
    });
  }
  // When a provider says the request is too big for the model's per-minute limit, send much less: only the latest turns,
  // with old tool output cut short.
  function shrinkMessages(messages) {
    return [messages[0]].concat(compactToolResults(recentHistory(messages.slice(1), 8), 1, 400));
  }
  var noTools = {};   // models that said they cannot call tools; skipped for tool requests for the rest of the session

  // One attempt with one model. Errors are tagged: e.retry = worth trying the same model again,
  // e.next = worth trying the next backup model, e.parse = streaming itself broke (try without it).
  // Mistral only accepts tool-call ids of exactly 9 letters/digits and no extra provider fields (Gemini/Groq ids and
  // thought signatures would be rejected, e.g. after a fallback). Ids are rewritten the same way everywhere so each result still matches its call.
  function mistralSafe(messages) {
    var map = {}, n = 0;
    function id9(id) {
      id = String(id == null ? "" : id);
      if (/^[A-Za-z0-9]{9}$/.test(id)) return id;
      if (!map[id]) { var h = 5381; for (var i = 0; i < id.length; i++) h = ((h * 33) ^ id.charCodeAt(i)) >>> 0; map[id] = ("m" + (h.toString(36) + (n++).toString(36)) + "000000000").replace(/[^A-Za-z0-9]/g, "0").slice(0, 9); }
      return map[id];
    }
    return messages.map(function (m) {
      if (!m) return m;
      if (m.role === "assistant" && m.tool_calls && m.tool_calls.length) return Object.assign({}, m, { tool_calls: m.tool_calls.map(function (tc) { return { id: id9(tc.id), type: "function", function: tc.function }; }) });
      if (m.role === "tool") return Object.assign({}, m, { tool_call_id: id9(m.tool_call_id) });
      return m;
    });
  }
  // Ollama keeps a model in RAM for 5 minutes after use. On a small laptop that memory is needed, so Jarvis asks Ollama to unload it
  // 2.5 minutes after the last call (longer than the 2-minute reply timeout, so it never cuts a reply short). Switch off with jarvis.ollamaFree = false.
  var unloadTimer = null;
  function scheduleUnload(base, model) {
    try {
      if (!/(localhost|127\.0\.0\.1):11434/.test(base) || (root.J && root.J.store && root.J.store.get("jarvis.ollamaFree", true) === false)) return;
      clearTimeout(unloadTimer);
      unloadTimer = setTimeout(function () { try { root.fetch(String(base).replace(/\/v1\/?$/, "") + "/api/generate", { method: "POST", body: JSON.stringify({ model: model, keep_alive: 0 }) }).catch(function () {}); } catch (e) { /* fine */ } }, 150000);
    } catch (e) { /* never break a reply over memory housekeeping */ }
  }
  async function callOnce(c, model, messages, tools, onToken, stream, externalSignal) {
    scheduleUnload(c.base, model);
    if (externalSignal && externalSignal.aborted) { var stopped = new Error("Cancelled by user"); stopped.cancelled = true; throw stopped; }
    var ctl = new AbortController();
    var relayAbort = function () { ctl.abort(); };
    if (externalSignal) externalSignal.addEventListener("abort", relayAbort, { once: true });
    var T = c.timeout || 25000, timer = setTimeout(function () { ctl.abort(); }, T);   // never hang forever on "..."
    var bump = function () { clearTimeout(timer); timer = setTimeout(function () { ctl.abort(); }, T); };
    var timeoutErr = function () { var e = new Error("Timed out waiting for the model"); e.retry = e.next = true; return e; };
    var res;
    try {
      var body = { model: model, messages: /generativelanguage\.googleapis\.com/i.test(c.base) ? withSignatures(messages) : /api\.mistral\.ai/i.test(c.base) ? mistralSafe(messages) : messages, stream: stream };
      if (tools && tools.length) { var seenT = {}; tools = tools.filter(function (t) { var n = t && t.function && t.function.name; if (!n || seenT[n]) return !n; seenT[n] = 1; return true; }); body.tools = tools;   // providers such as Gemini reject two tools with one name
       body.tool_choice = "auto"; }
      if (c.maxTokens) body.max_tokens = c.maxTokens;   // long outputs such as a whole website
      if (c.reasoning && /gpt-oss/i.test(model)) body.reasoning_effort = c.reasoning;   // think harder on code (Groq gpt-oss)
      res = await fetch(c.base.replace(/\/+$/, "") + "/chat/completions", {
        method: "POST", signal: ctl.signal,
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + c.key },
        body: JSON.stringify(body)
      });
    } catch (err) {
      clearTimeout(timer);
      if (externalSignal) externalSignal.removeEventListener("abort", relayAbort);
      if (externalSignal && externalSignal.aborted) { var cancelled = new Error("Cancelled by user"); cancelled.cancelled = true; throw cancelled; }
      if (err.name === "AbortError") throw timeoutErr();
      var ne = new Error("Network problem: " + err.message); ne.retry = ne.next = true; throw ne;
    }
    if (!res.ok) {
      clearTimeout(timer);
      var detail = "";
      try {
        var raw = await res.text();
        if (raw) {
          try { var data = JSON.parse(raw); detail = (data && data.error && (data.error.message || data.error.status)) || (data && data.message) || raw; }
          catch (e2) { detail = raw; }
        }
      } catch (e3) {}
      detail = String(detail || "The provider returned no error details").replace(/\s+/g, " ").slice(0, 700);
      if (res.status === 400 && body.reasoning_effort && /reasoning/i.test(detail)) return callOnce(Object.assign({}, c, { reasoning: "" }), model, messages, tools, onToken, stream, externalSignal);   // this provider does not accept it
      if (res.status === 400 && /thought_signature/i.test(detail) && !c._flat) return callOnce(Object.assign({}, c, { _flat: true }), model, flattenToolHistory(messages), tools, onToken, stream, externalSignal);   // the placeholder was not enough: drop the old function calls instead
      if (res.status === 400 && /tools?\W*array|requires? (?:a )?non.?empty tools|tool.?call(?:ing)? model/i.test(detail) && !(tools && tools.length) && !c._noop) {
        // some free OpenRouter models are tool-call-only and refuse a plain chat request: give them a harmless unused tool and drop any call to it
        var NOOP = [{ type: "function", function: { name: "noop", description: "Unused. Never call this.", parameters: { type: "object", properties: {} } } }];
        var r2 = await callOnce(Object.assign({}, c, { _noop: true }), model, messages, NOOP, onToken, stream, externalSignal);
        if (r2 && r2.tool_calls) r2.tool_calls = r2.tool_calls.filter(function (t) { return !(t.function && t.function.name === "noop"); });
        if (r2 && r2.tool_calls && !r2.tool_calls.length) delete r2.tool_calls;
        return r2;
      }
      if (externalSignal && externalSignal.aborted) { externalSignal.removeEventListener("abort", relayAbort); var cancelledResponse = new Error("Cancelled by user"); cancelledResponse.cancelled = true; throw cancelledResponse; }
      if (externalSignal) externalSignal.removeEventListener("abort", relayAbort);
      var he = new Error("API error " + res.status + ": " + detail);
      he.status = res.status;
      he.quotaDay = res.status === 429 && /per day|daily|quota exceeded|exceeded your current quota/i.test(detail);
      he.tooBig = res.status === 413 || (res.status === 429 && /request too large|tokens per minute|\bTPM\b/i.test(detail));
      if (res.status === 429 || res.status >= 500) he.retry = he.next = true;   // busy or rate limited
      else if (res.status === 403) { he.next = true; he.message += " (403 usually means this model or region is not allowed for this key; trying another)"; }
      else if (res.status === 404 || res.status === 413) { he.next = true; if (res.status === 404 && /support tool|tool use/i.test(detail)) noTools[model] = true; }        // model name not available, or request too big for this model's limit
      else if (res.status === 400 && /tool[ _`]*calling[`]*\s+is\s+not\s+supported|does not support tool|tools? (?:are|is) not supported/i.test(detail)) { noTools[model] = true; he.next = true; }   // this model cannot use tools at all: try the next one
      else if (res.status === 400 && /tool_use_failed|failed to call a function|failed_generation/i.test(detail)) he.next = true;   // the model fumbled a tool call; another model usually does not
      throw he;
    }
    try {
      if (!stream) return (await res.json()).choices[0].message;
      return await readStream(res, onToken, bump);
    } catch (err2) {
      if (externalSignal && externalSignal.aborted) { var cancelledStream = new Error("Cancelled by user"); cancelledStream.cancelled = true; throw cancelledStream; }
      if (err2.retry || err2.next) throw err2;
      if (err2.name === "AbortError") throw timeoutErr();
      err2.parse = true; throw err2;
    } finally { clearTimeout(timer); if (externalSignal) externalSignal.removeEventListener("abort", relayAbort); }
  }

  // Keep the request aligned to a complete conversation turn. Gemini rejects a transcript that
  // starts with an assistant function call, which a blind "last 30 messages" slice can produce.
  function recentHistory(history, limit) {
    limit = limit || 30;
    var start = Math.max(0, history.length - limit);
    while (start < history.length && history[start] && history[start].role !== "user") start++;
    // A long run of tool calls (a build-test-fix loop) can have no user message after the cut. Never send
    // an empty transcript or lose the task itself: step back to the user message that started this run.
    if (start >= history.length) {
      for (var j = history.length - 1; j >= 0; j--) { if (history[j] && history[j].role === "user") { start = j; break; } }
      if (start >= history.length) start = 0;
    }
    return history.slice(start);
  }

  // In a long build-test-fix loop old command output and file text pile up and would overflow the model's
  // context. Keep the newest tool results whole and shorten the older ones. Returns a new array.
  function compactToolResults(messages, keep, max) {
    keep = keep === undefined ? 6 : keep; max = max || 2000;
    var seen = 0, out = messages.slice();
    for (var i = out.length - 1; i >= 0; i--) {
      if (!out[i] || out[i].role !== "tool") continue;
      seen++;
      var text = String(out[i].content == null ? "" : out[i].content);
      if (seen > keep && text.length > max)
        out[i] = Object.assign({}, out[i], { content: text.slice(0, max) + "\n[older result shortened: " + (text.length - max) + " more characters omitted]" });
    }
    return out;
  }

  // opts: { cfg, system, history, tools, status(text), onToken(text) }
  // A provider that just timed out or rate-limited us is skipped for a while, so one slow service cannot add
  // minutes to every message: the request goes straight to the backup instead.
  var cooling = {};
  function hostOf(c) { return String((c && c.base) || "").replace(/^https?:\/\//, "").split("/")[0]; }
  function isCooling(c) { var t = cooling[hostOf(c)]; return !!(t && t > Date.now()); }
  function cool(c, e) { var secs = e && e.quotaDay ? 600 : e && e.status === 429 ? 45 : (e && /Timed out/.test(e.message || "")) ? 120 : 60; cooling[hostOf(c)] = Date.now() + secs * 1000; }
  function warm(c) { delete cooling[hostOf(c)]; }
  async function callProvider(opts) {
    var c = opts.cfg;
    var models = [c.model].concat(String(c.fallbacks || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean))
      .filter(function (m, i, a) { return m && a.indexOf(m) === i; });
    var messages = [{ role: "system", content: opts.system }].concat(compactToolResults(recentHistory(opts.history, 16), 3, 800));
    var lastErr, stream = true, shrunk = false;
    for (var i = 0; i < models.length; i++) {
      if (opts.signal && opts.signal.aborted) { var stopped = new Error("Cancelled by user"); stopped.cancelled = true; throw stopped; }
      if (opts.tools && opts.tools.length && noTools[models[i]] && i < models.length - 1) continue;   // already known not to support tools
      for (var attempt = 0; attempt < 2; attempt++) {
        try { var out = await callOnce(c, models[i], messages, opts.tools, opts.onToken, stream, opts.signal); warm(c); return out; }
        catch (e) {
          lastErr = e;
          if (e.cancelled || (opts.signal && opts.signal.aborted)) throw e;
          if (/Timed out|Network problem/.test(e.message || "") && opts.hasBackup) { cool(c, e); throw e; }   // slow or unreachable: go to the backup now, do not wait through retries
          if (e.parse && stream) { stream = false; attempt--; continue; }   // streaming broke: retry plainly
          if (e.tooBig && !shrunk) {            // free tiers cap tokens per minute: send a much smaller request to the SAME model first
            shrunk = true; messages = shrinkMessages(messages); attempt--;
            if (opts.status) opts.status("That was too much for the model at once, sending less...");
            continue;
          }
          if (!e.next) throw e;                 // e.g. wrong key: retrying will not help
          if (e.retry && attempt === 0 && !(e.status === 429 && opts.hasBackup)) {
            if (opts.status) opts.status("Model busy, retrying...");
            await sleep(1200);
          } else { if (e.status === 429 || e.status >= 500) cool(c, e); if (opts.hasBackup && (e.status === 429 || e.status >= 500)) throw e; break; }
        }
      }
      if (i < models.length - 1 && opts.status) opts.status("Switching to backup model " + models[i + 1] + "...");
    }
    throw lastErr;
  }

  // Same as callProvider, plus an optional second provider (opts.alt = { cfg, label }). If the first one fails for
  // any provider reason (rate limit, outage, network, wrong key or model), the same request goes to the second, so
  // Groq and Gemini back each other up. If both fail, the error says so.
  async function call(opts) {
    if (opts.signal && opts.signal.aborted) { var stopped = new Error("Cancelled by user"); stopped.cancelled = true; throw stopped; }
    var alts = (Array.isArray(opts.alt) ? opts.alt : [opts.alt]).filter(function (a) { return a && a.cfg && a.cfg.key; });
    var live = alts.filter(function (a) { return !isCooling(a.cfg); });
    if (alts.length && isCooling(opts.cfg) && live.length) {   // main provider is struggling: use a healthy backup straight away
      if (opts.status) opts.status("Using " + (live[0].label || "the backup provider") + " (the main one is slow right now)...");
      try { return await callProvider(Object.assign({}, opts, { cfg: live[0].cfg, alt: null, hasBackup: live.length > 1 })); } catch (e0) { /* fall through to the normal order */ }
    }
    try { return await callProvider(Object.assign({}, opts, { hasBackup: alts.length > 0 })); }
    catch (e) {
      if (e.cancelled || (opts.signal && opts.signal.aborted)) throw e;
      // opts.alt is one backup { cfg, label } or a list of them, tried in order.
      if (!alts.length || !(e.next || e.status)) throw e;
      for (var k = 0; k < alts.length; k++) {
        var alt = alts[k];
        if (opts.status) opts.status("That provider failed, trying " + (alt.label || "the backup provider") + "...");
        try { return await callProvider(Object.assign({}, opts, { cfg: alt.cfg, alt: null, hasBackup: k < alts.length - 1 })); }
        catch (e2) { e.message = e.message + " | " + (alt.label || "Backup provider") + " also failed: " + e2.message; if (!(e2.next || e2.status)) break; }
      }
      throw e;
    }
  }

  // Checks a key by asking the provider for its model list (free, no tokens used). Returns { ok, message, models }.
  // The messages are written for a person, because "API error 401" does not say what to do.
  async function testKey(base, key, wantModel, f) {
    key = String(key || "").trim();
    if (!key) return { ok: false, message: "No key is saved. Paste it in the field above first." };
    if (/\s/.test(key)) return { ok: false, message: "The key contains a space or line break. Paste it again without anything around it." };
    var res;
    try { res = await (f || root.fetch)(String(base).replace(/\/+$/, "") + "/models", { headers: { Authorization: "Bearer " + key } }); }
    catch (e) { return { ok: false, message: "Could not reach the service. Check your internet, or an ad blocker or VPN blocking it." }; }
    if (res.status === 401 || res.status === 403) return { ok: false, message: "The service rejected this key (" + res.status + "). Copy it again from the provider's console, with no extra characters, and make sure it is a key for this service." };
    if (res.status === 429) return { ok: true, message: "The key looks valid, but the service says you are being rate limited right now. Try again in a minute." };
    if (!res.ok) return { ok: false, message: "The service answered with an error (" + res.status + "). Try again in a moment." };
    var data = {}; try { data = await res.json(); } catch (e) { /* fine */ }
    var models = ((data && data.data) || []).map(function (m) { return m.id; });
    var has = !wantModel || !models.length || models.indexOf(wantModel) >= 0;
    return { ok: true, models: models, message: "The key works." + (has ? "" : " But the model \"" + wantModel + "\" is not on your account's list, so pick another one (for example " + models.slice(0, 3).join(", ") + ").") };
  }

  J.model = { resetHealth: function () { cooling = {}; }, isCooling: isCooling, cool: cool, mistralSafe: mistralSafe, flattenToolHistory: flattenToolHistory, shrinkMessages: shrinkMessages, withSignatures: withSignatures, noTools: noTools, testKey: testKey, call: call, callProvider: callProvider, readStream: readStream, recentHistory: recentHistory, compactToolResults: compactToolResults };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
