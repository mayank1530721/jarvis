// Settings shared by every agent: which AI provider and model each agent uses (Gemini, Groq, or its own).
// The app-*.js files form one program: they share a scope and load in the order listed in index.html.
"use strict";
  const { store, sleep, clock24 } = J;
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const reduce = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

  // ---------- settings shared by every agent ----------
  const DEFAULTS = {
    key: "",
    model: "gemini-3.8-flash",
    base: "https://generativelanguage.googleapis.com/v1beta/openai",
    fallbacks: "gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-3.6-flash",
    name: ""
  };
  const cfg = () => ({ ...DEFAULTS, ...store.get("jarvis.cfg", {}) });
  // The connection one agent uses: the shared settings, unless that agent has its own model/endpoint/key.
  // An agent with its own endpoint never receives the shared key (it could be a different service).
  const groqKey = () => String(store.get("jarvis.groqKey", "") || "");
  // Groq renames and retires models, so the model is chosen from the list of models YOUR account really has
  // (saved when the key is tested or saved). The names below are only a preference order.
  const GROQ_PREFER = ["openai/gpt-oss-120b", "llama-3.3-70b-versatile", "openai/gpt-oss-20b", "llama-3.1-8b-instant"];
  const GROQ_WEAK = /compound|allam|saba|gemma/i;
  const GROQ_NOT_CHAT = /whisper|tts|guard|distil|orpheus|playai|safeguard|embed|transcri|speech/i;
  const groqModels = () => (store.get("jarvis.groqModels", []) || []).filter(x => typeof x === "string" && !GROQ_NOT_CHAT.test(x));
  function groqChoices() {
    const have = groqModels();
    if (!have.length) return GROQ_PREFER.slice();
    const first = GROQ_PREFER.filter(x => have.includes(x)), rest = have.filter(x => !first.includes(x));
    // Some Groq models cannot call tools at all (the agents need tools), so they go to the back of the queue.
    return first.concat(rest.filter(x => !GROQ_WEAK.test(x)), rest.filter(x => GROQ_WEAK.test(x)));
  }
  const groqCfg = (model, effort) => {
    const have = groqModels(), list = groqChoices();
    const m = model && (!have.length || have.includes(model)) ? model : list[0];
    // Groq limits each model separately, so when one is busy or missing the next is tried automatically.
    return { ...cfg(), model: m, base: "https://api.groq.com/openai/v1", key: groqKey(), fallbacks: list.filter(x => x !== m).slice(0, 3).join(","), reasoning: effort };
  };
  async function refreshGroqModels(key) {
    key = String(key || groqKey()).trim();
    if (!key) return null;
    const r = await J.model.testKey("https://api.groq.com/openai/v1", key, "");
    if (r.ok && r.models && r.models.length) store.set("jarvis.groqModels", r.models);
    return r;
  }
  // OpenRouter is a free backup that serves many open models (ones whose name ends in ":free"). It only ever steps in
  // when the main provider fails, so it costs nothing until it is needed. "openrouter/free" lets OpenRouter pick a free model.
  const orKey = () => String(store.get("jarvis.orKey", "") || "");
  const OR_BASE = "https://openrouter.ai/api/v1";
  const orModels = () => (store.get("jarvis.orModels", []) || []).filter(x => typeof x === "string" && /:free$/.test(x));
  const OR_PREFER = /gpt-oss-120b|llama-3\.3-70b|qwen3?.*(coder|235|80b)|deepseek|glm|gemma-3-27b|mistral/i;
  const orCfg = () => {
    const have = orModels(), list = have.filter(x => OR_PREFER.test(x)).concat(have.filter(x => !OR_PREFER.test(x))).slice(0, 3);
    return { ...cfg(), model: "openrouter/free", base: OR_BASE, key: orKey(), fallbacks: list.join(","), reasoning: "" };
  };
  async function refreshOrModels(key) {
    key = String(key || orKey()).trim();
    if (!key) return { ok: false, message: "No key is saved. Paste it in the field above first." };
    let res;
    try { res = await fetch(OR_BASE + "/key", { headers: { Authorization: "Bearer " + key } }); }
    catch (e) { return { ok: false, message: "Could not reach OpenRouter. Check your internet, or an ad blocker or VPN blocking it." }; }
    if (res.status === 401 || res.status === 403) return { ok: false, message: "OpenRouter rejected this key (" + res.status + "). Copy it again from openrouter.ai/keys, with nothing extra around it." };
    if (!res.ok) return { ok: false, message: "OpenRouter answered with an error (" + res.status + "). Try again in a moment." };
    let list = [];
    try { const m = await (await fetch(OR_BASE + "/models")).json(); list = ((m && m.data) || []).filter(x => /:free$/.test(x.id) && (x.supported_parameters || []).includes("tools")).map(x => x.id); } catch (e) { /* the key still works without the list */ }
    if (list.length) store.set("jarvis.orModels", list);
    return { ok: true, models: list, message: "OK: the key works." + (list.length ? " " + list.length + " free models can use tools; OpenRouter will pick one automatically." : " OpenRouter will pick a free model automatically.") };
  }
  // Groq is the main brain whenever a Groq key is saved (unless the agent has its own endpoint). Gemini is the backup.
  const GROQ_AGENTS = ["ultron"];   // Groq has tight free limits, so only ULTRON (the heavy coder) uses it; everyone else runs on Gemini
  const usesGroq = id => { if (!GROQ_AGENTS.includes(id)) return false; const p = J.prefs.get(id); return p.provider === "groq" || (!!groqKey() && !p.base && !p.key && !p.model); };
  // Mistral's free "Experiment" plan is generous (about 1 request a second, 1 billion tokens a month, all models), so it carries
  // JARVIS, FRIDAY and VISION. Gemini then keeps KHONSHU, and Groq keeps ULTRON, so no single free limit is shared by everyone.
  // Note: free Mistral usage may be used by Mistral to improve its models, so private chat mode never uses it.
  const MISTRAL_BASE = "https://api.mistral.ai/v1", MISTRAL_AGENTS = ["jarvis", "friday", "vision"];
  const mistralKey = () => String(store.get("jarvis.mistralKey", "") || "");
  const mistralCfg = () => ({ ...cfg(), model: "mistral-large-latest", base: MISTRAL_BASE, key: mistralKey(), fallbacks: "mistral-small-latest", reasoning: "", timeout: 15000 });
  const usesMistral = id => { if (!MISTRAL_AGENTS.includes(id) || !mistralKey() || S.privateChat) return false; const p = J.prefs.get(id); return !p.base && !p.key && !p.model; };
  function cfgFor(id, cloudOnly) {
    const c = cfg(), p0 = J.prefs.get(id);
    if (p0.provider === "ollama" || (!cloudOnly && store.get("jarvis.ollamaAll", false) && p0.provider !== "groq")) return { ...c, model: String(p0.model || store.get("jarvis.ollamaModel", "") || "qwen2.5:1.5b").trim(), base: "http://localhost:11434/v1", key: "ollama", fallbacks: "", reasoning: "", timeout: 120000 };
    if (usesMistral(id)) return mistralCfg();
    if (usesGroq(id)) return groqCfg(p0.model && !/^gemini/i.test(p0.model) ? p0.model : "", id === "ultron" ? "high" : "");
    // An agent that used to be set to Groq (a Groq model name saved in its settings) but no longer may use it goes back to the shared Gemini setup.
    const p = p0.provider === "groq" ? { ...p0, model: /^gemini/i.test(p0.model || "") ? p0.model : "" } : p0;
    if (!p.model && !p.base && !p.key) return c;
    const base = p.base || c.base, local = /localhost|127\.0\.0\.1/.test(base);
    return { ...c, model: p.model || c.model, base,
      key: p.key || (p.base ? (local ? "ollama" : "") : c.key),
      fallbacks: (p.model || p.base) ? "" : c.fallbacks };
  }

  // One-time move of data saved by the older single-agent version into the new per-agent keys.
  (function migrate() {
    const OLD_PERSONA = "You are Jarvis, a loyal, quick-witted personal AI assistant. Be concise, warm and a little dry-humoured. Prefer short answers, especially since replies may be spoken aloud.";
    const saved = store.get("jarvis.cfg", null);
    const prefs = store.get("jarvis.agentprefs", null);
    if (saved && saved.persona !== undefined) {
      const rest = { ...saved }; delete rest.persona;
      store.set("jarvis.cfg", rest);
      if (saved.persona && saved.persona !== OLD_PERSONA && !prefs) store.set("jarvis.agentprefs", { jarvis: { persona: saved.persona } });
    }
    const oldVoice = store.get("jarvis.voice", null);
    if (oldVoice) {
      const all = store.get("jarvis.agentprefs", {});
      all.jarvis = { ...(all.jarvis || {}), voice: { voiceURI: oldVoice.voiceURI || "", rate: oldVoice.rate, pitch: oldVoice.pitch } };
      store.set("jarvis.agentprefs", all); store.remove("jarvis.voice");
    }
    const oldHist = store.get("jarvis.history", null);
    if (oldHist && store.get("jarvis.history.jarvis", null) === null) store.set("jarvis.history.jarvis", oldHist);
    if (oldHist) store.remove("jarvis.history");
    // DAREDEVIL was renamed KHONSHU: carry over his chat and his model/voice settings. His saved personality is left
    // behind on purpose, so he picks up the new conversational default instead of the old scripted one.
    const ddHist = store.get("jarvis.history.daredevil", null);
    if (ddHist && store.get("jarvis.history.khonshu", null) === null) store.set("jarvis.history.khonshu", ddHist);
    if (ddHist) store.remove("jarvis.history.daredevil");
    const allPrefs = store.get("jarvis.agentprefs", null);
    if (allPrefs && allPrefs.daredevil) {
      if (!allPrefs.khonshu) { const old = { ...allPrefs.daredevil }; delete old.persona; allPrefs.khonshu = old; }
      delete allPrefs.daredevil;
      store.set("jarvis.agentprefs", allPrefs);
    }
  })();

