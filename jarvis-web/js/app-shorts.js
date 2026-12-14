// Roblox Shorts studio: idea > script > voice > video, all in this browser (nothing is uploaded anywhere but the AI calls).
// The app-*.js files form one program: they share a scope and load in the order listed in index.html.
"use strict";
  let shortBlob = null, shortUrl = "", shortBusy = false, curStory = null, curEp = null, shortJobController = null;   // curEp = { sid, n } while an episode of a series is being written or shown
  const shMsg = t => { $("shMsg").textContent = t || ""; };
  // Shows "<text> (12 s)" and keeps counting, so a slow step never looks like a frozen one.
  const bar = v => { const b = $("shBar"); if (!b) return; if (v === false) { b.hidden = true; return; } b.hidden = false; if (v == null) b.removeAttribute("value"); else b.value = Math.max(0, Math.min(100, v)); };   // v: false = hide, null = working (moving), number = percent
  function ticking(text) { const t0 = Date.now(), id = setInterval(() => shMsg("⏳ " + text + " (" + Math.round((Date.now() - t0) / 1000) + " s)"), 1000); shMsg("⏳ " + text); bar(null); return () => { clearInterval(id); bar(false); }; }
  function beginShortJob(label) {
    const controller = new AbortController(); shortJobController = controller;
    const cancel = $("shCancel"); if (cancel) { cancel.hidden = false; cancel.disabled = false; cancel.textContent = "Cancel"; }
    if (label) shMsg("⏳ " + label);
    return controller;
  }
  function finishShortJob(controller) {
    if (shortJobController !== controller) return;
    shortJobController = null;
    const cancel = $("shCancel"); if (cancel) { cancel.hidden = true; cancel.disabled = false; }
  }
  function cancelShortJob() {
    if (!shortJobController) return;
    const cancel = $("shCancel"); if (cancel) { cancel.disabled = true; cancel.textContent = "Cancelling…"; }
    shortJobController.abort();
    shMsg("Cancelling… waiting for the current request to stop. No new steps will start.");
  }
  const isCancelled = e => !!(e && (e.cancelled || e.name === "AbortError" || /cancelled by user/i.test(e.message || "")));
  const geminiKey = () => { const c = cfg(); return J.storyforge.isGoogleApiEndpoint(c) ? c.key : ""; };

  function updateStoryforgeFreeStatus() {
    const box = $("shFreeStatus"); if (!box) return;
    const options = [cfgFor("khonshu", true), cfg(), orKey() ? orCfg() : null];
    const active = options.find(c => c && c.key && J.storyforge.isFreeProvider(c));
    box.classList.toggle("is-blocked", !active);
    if (!active) {
      box.textContent = "FREE MODE · SETUP NEEDED — connect Gemini Flash on Google AI Studio Free Tier (billing disabled), an OpenRouter :free model, or local Ollama. Paid providers and paid fallbacks are blocked.";
      return;
    }
    const base = String(active.base || "").toLowerCase(), model = String(active.model || "");
    const provider = /localhost|127\.0\.0\.1/.test(base) ? "LOCAL OLLAMA · no API billing"
      : /openrouter\.ai/.test(base) ? "OPENROUTER FREE · " + model
      : "GOOGLE AI STUDIO FREE-TIER · " + model;
    const voice = geminiKey()
      ? "Gemini free-tier TTS key detected; keep billing disabled on that Google project."
      : "Video voice needs a Gemini AI Studio Free-Tier key too.";
    box.textContent = "FREE MODE READY · " + provider + " · " + voice + " Quota limits stop the job; there is no paid upgrade or fallback.";
  }

  // Free Microsoft Edge voices, made on this laptop by the desktop agent (needs: pip install edge-tts, ffmpeg).
  const EDGE_VOICES = [["edge:en-GB-RyanNeural", "Edge Ryan (UK man, free, local)"], ["edge:en-US-GuyNeural", "Edge Guy (US man, free, local)"], ["edge:en-US-AriaNeural", "Edge Aria (US woman, free, local)"], ["edge:en-GB-SoniaNeural", "Edge Sonia (UK woman, free, local)"], ["edge:en-IN-PrabhatNeural", "Edge Prabhat (Indian man, free, local)"], ["edge:en-IN-NeerjaNeural", "Edge Neerja (Indian woman, free, local)"]];
  const b64ToBytes = b => { const bin = atob(b), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  const bytesToB64 = u => { let bin = ""; for (let i = 0; i < u.length; i += 8192) bin += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(bin); };
  async function makeVoice(d, signal) {
    const v = $("shVoice").value;
    if (!v.startsWith("edge:")) return J.shorts.speak(geminiKey(), d.script, v, $("shVoiceStyle").value.trim(), undefined, signal);
    if (!store.get("jarvis.agentToken", "")) throw new Error("Edge voices run on your laptop through the desktop agent. Start agent.py and paste its token in Settings, or pick a different voice.");
    const r = await J.hands.tts(String(store.get("jarvis.agentBase", "") || "") || J.hands.DEFAULT_BASE, store.get("jarvis.agentToken", ""), d.script, v.slice(5), "-4%");
    return b64ToBytes(r.wav_b64);
  }
  // Real word times from Whisper when the desktop agent has it; otherwise null and the cuts are estimated as before.
  async function wordTimes(wav) {
    const tok = store.get("jarvis.agentToken", ""); if (!tok || wav.length > 17 * 1024 * 1024) return null;
    try { const r = await J.hands.words(String(store.get("jarvis.agentBase", "") || "") || J.hands.DEFAULT_BASE, tok, bytesToB64(wav), "tiny"); return r.words && r.words.length ? r.words : null; } catch (e) { return null; }
  }
  function showShorts() {
    const d = store.get("jarvis.shortsDraft", null);
    if (d && !$("shScript").value) fillScript(d);
    if (!$("shVoice").options.length) J.shorts.VOICES.concat(EDGE_VOICES.map(e => e[0])).forEach(v => { const o = el("option", "", v.startsWith("edge:") ? (EDGE_VOICES.find(e => e[0] === v) || [0, v])[1] : v); o.value = v; $("shVoice").appendChild(o); });
    if (!$("shStyle").options.length) Object.keys(J.shorts.STYLES).forEach(k => { const o = el("option", "", { rule: "\"In this world...\" rule story (recommended)", emotional: "Emotional twist", pet: "Pet / animal fantasy", mystery: "Mystery", funny: "Funny", adventure: "Adventure", scary: "Scary (original, no ghosts)", whatif: "What if... countdown (e.g. rubber gone for 10 s)" }[k] || k); o.value = k; $("shStyle").appendChild(o); });
    renderSeries(); updateStoryforgeFreeStatus();
    shMsg(geminiKey() ? "" : "Free voice setup needed: add a Google AI Studio Free-Tier Gemini key in Settings."); $("shortsDlg").showModal();
  }
  function fillScript(d) {
    curStory = d.story || null; $("shTitle").value = d.title || ""; $("shScript").value = d.script || ""; $("shDesc").value = d.description || ""; $("shTags").value = (d.tags || []).join(" ");
    $("shScenes").textContent = (d.scenes || []).length ? "Background footage ideas: " + d.scenes.join(" / ") : "";
    updateCount();
  }
  function updateCount() { const n = (($("shScript").value.match(/\S+/g)) || []).length; $("shCount").textContent = n + " words, about " + Math.round(n / 2.6) + " seconds"; }
  function readDraft() { return { story: curStory, title: $("shTitle").value.trim(), script: $("shScript").value.trim(), description: $("shDesc").value.trim(), tags: $("shTags").value.split(/[\s,#]+/).filter(Boolean) }; }

  // StoryForge is $0-only: free-tier Gemini Flash, OpenRouter :free, or local Ollama.
  // It deliberately has no paid-provider fallback, even when the general Jarvis chat has one configured.
  // KHONSHU runs the whole video studio. His council persona is for reviewing plans; for writing and research he is just the studio's head: plain, precise, no roasting.
  const STUDIO_PERSONA = "You are KHONSHU, head of this video studio: research, series planning, hooks and scripts for original animated Shorts. Be precise and practical. Follow the output format you are given exactly. No jokes, roasts or slang inside scripts or JSON.";
  async function storyforgeAsk(agentId, rules, userContent, over) {
    const shared = cfg();
    const rawCandidates = [cfgFor(agentId, true), shared, orKey() ? orCfg() : null];
    const candidates = [], seen = new Set();
    rawCandidates.forEach(c => {
      if (!c || !c.key || !J.storyforge.isFreeProvider(c)) return;
      const identity = String(c.base || "").replace(/\/+$/, "").toLowerCase() + "|" + c.key;
      if (seen.has(identity)) return;
      seen.add(identity);
      // Agent-specific settings may intentionally clear fallbacks. Rebuild a safe list from
      // the agent and shared settings, then allow only models on this exact free provider.
      const sameSharedEndpoint = String(c.base || "").replace(/\/+$/, "").toLowerCase() === String(shared.base || "").replace(/\/+$/, "").toLowerCase();
      const sharedModels = sameSharedEndpoint ? [shared.model || "", shared.fallbacks || ""] : [];
      const configured = [c.fallbacks || ""].concat(sharedModels).filter(Boolean).join(",");
      candidates.push({ ...c, fallbacks: J.storyforge.freeFallbacks(c, configured) });
    });
    if (!candidates.length) throw new Error("StoryForge Free Mode: choose Google AI Studio Free Tier (Gemini Flash, with billing disabled), an OpenRouter :free model, or local Ollama. Paid APIs and paid fallbacks are blocked.");
    const system = (agentId === "khonshu" ? STUDIO_PERSONA : J.prefs.get(agentId).persona) + "\n" + rules +
      (shared.name ? "\nThe user's name is " + shared.name + "." : "") + memoryBlock(agentId);
    let lastError;
    // Try each configured free provider in order. Keep the model-level free fallbacks
    // enabled before moving to a different provider, so a Gemini daily quota can fail over
    // to another allowed Flash model and then to OpenRouter Free / local Ollama if configured.
    for (let i = 0; i < candidates.length; i++) {
      try {
        if (over && over.signal && over.signal.aborted) { const cancelled = new Error("Cancelled by user"); cancelled.cancelled = true; throw cancelled; }
        const config = { ...candidates[i], ...(over || {}), fallbacks: candidates[i].fallbacks };
        const msg = await J.model.call({ cfg: config, signal: config.signal,
          alt: null, system, tools: [], status: () => {},
          history: [{ role: "user", content: String(userContent || "") }] });
        return msg.content;
      } catch (e) {
        lastError = e;
        if (i === candidates.length - 1 || !(e.next || e.status)) break;
      }
    }
    if (lastError && lastError.quotaDay) {
      throw new Error("Google AI Studio's free daily request quota is exhausted. StoryForge tried the other configured free models/providers, but none were available. Wait for Google's quota reset, add an OpenRouter :free key, or use local Ollama. No paid API was used.");
    }
    if (lastError) throw lastError;
    throw new Error("No configured free AI provider could complete this request.");
  }

  // ---- STORYFORGE / KHONSHU: evidence-led topic, hook and series intelligence ----
  async function researchBrief(force, topic, style, options) {
    topic = String(topic || $("shTopic").value || "").trim(); style = style || $("shStyle").value;
    const signal = options && options.signal;
    if (signal && signal.aborted) { const cancelled = new Error("Cancelled by user"); cancelled.cancelled = true; throw cancelled; }
    const key = J.storyforge.cacheKey(topic, style), cached = store.get("jarvis.shortsResearch", null);
    if (!force && cached && cached.version === 4 && cached.key === key && cached.text && Date.now() - cached.t < 6 * 3600 * 1000) return cached.text;
    const qs = J.storyforge.researchQueries(topic, style), stop = ticking("KHONSHU is hunting topics, proven hook mechanics, viewer signals and series opportunities");
    try {
      const found = await Promise.all(qs.map(async q => { if (signal && signal.aborted) { const cancelled = new Error("Cancelled by user"); cancelled.cancelled = true; throw cancelled; } try { return await J.build.webSearchDetailed(q, undefined, signal); } catch (e) { if (isCancelled(e) || (signal && signal.aborted)) throw e; return { results: [], diagnostics: ["search failed"] }; } }));
      const byUrl = new Map();
      found.forEach((batch, qi) => (batch.results || []).slice(0, 5).forEach(r => {
        if (!r || !r.url) return;
        const prior = byUrl.get(r.url);
        if (prior) { prior.queries.push(qs[qi]); prior.engines = [...new Set((prior.engines || [prior.engine]).concat(r.engines || [r.engine || "web"]))]; if (!prior.title && r.title) prior.title = r.title; if (!prior.snippet && r.snippet) prior.snippet = r.snippet; }
        else byUrl.set(r.url, { url: r.url, title: r.title || "", snippet: r.snippet || "", engine: r.engine || "web", engines: r.engines || [r.engine || "web"], queries: [qs[qi]] });
      }));
      const sources = [...byUrl.values()].slice(0, 14);
      if (!sources.length) return "";
      const pages = await Promise.all(sources.map(async source => {
        if (signal && signal.aborted) { const cancelled = new Error("Cancelled by user"); cancelled.cancelled = true; throw cancelled; }
        try {
          const body = String(await J.build.readUrl(source.url, undefined, signal) || "").trim();
          if (body.length <= 100) return "SOURCE URL: " + source.url + "\nSEARCH TITLE: " + source.title + "\nSEARCH SNIPPET: " + source.snippet + "\nFOUND BY: " + source.engines.join(", ");
          return "SOURCE URL: " + source.url + "\nSEARCH TITLE: " + source.title + "\nSEARCH SNIPPET: " + source.snippet + "\nFOUND BY: " + source.engines.join(", ") + "\nMATCHED QUERIES: " + source.queries.join(" | ") + "\nSOURCE TEXT:\n" + body.slice(0, 3400);
        } catch (e) { if (isCancelled(e) || (signal && signal.aborted)) throw e; return "SOURCE URL: " + source.url + "\nSEARCH TITLE: " + source.title + "\nSEARCH SNIPPET: " + source.snippet + "\nPAGE EXTRACTION FAILED; snippet only."; }
      }));
      const notes = pages.join("\n\n---\n\n");
      if (notes.length < 450) return "";
      const raw = String(await storyforgeAsk("khonshu", J.storyforge.researchPrompt(topic, style), "RESEARCH DATE: " + new Date().toISOString() + "\nSEARCH QUERIES:\n" + qs.join("\n") + "\n\nINDEPENDENT SOURCE NOTES:\n" + notes, { maxTokens: 4200, timeout: 90000, signal }) || "").trim();
      if (signal && signal.aborted) { const cancelled = new Error("Cancelled by user"); cancelled.cancelled = true; throw cancelled; }
      const parsed = J.shorts.jsonOf(raw), text = parsed ? J.storyforge.researchText(parsed) : raw.slice(0, 6000);
      if (text.length > 100) store.set("jarvis.shortsResearch", { t: Date.now(), key, text, dossier: parsed || null, sources: sources.map(x => x.url), version: 4 });
      return text;
    } catch (e) {
      console.warn("StoryForge research unavailable:", e);
      // Do not silently launch a second AI request after Google's daily quota is exhausted.
      if (isCancelled(e) || (signal && signal.aborted)) throw e;
      if (/free daily request quota is exhausted/i.test(String(e && e.message || e))) throw e;
      return "";
    } finally { stop(); }
  }

  // ---- series: plan N connected episodes, then write them one at a time with the same characters ----
  const allSeries = () => store.get("jarvis.shortsSeries", []) || [];
  const saveSeries = l => store.set("jarvis.shortsSeries", l.slice(0, 12));
  const activeSeries = () => allSeries().find(s => s.id === $("shSeriesPick").value) || null;
  function renderSeries(keepId) {
    const l = allSeries(), pick = $("shSeriesPick"), prev = keepId || pick.value; pick.innerHTML = "";
    const none = el("option", "", l.length ? "Choose a series..." : "No series yet"); none.value = ""; pick.appendChild(none);
    l.forEach(s => { const o = el("option", "", s.title + " (" + s.episodes.filter(e => e.done).length + "/" + s.episodes.length + " made)"); o.value = s.id; pick.appendChild(o); });
    if (prev && l.some(s => s.id === prev)) pick.value = prev;
    renderEpisodes();
  }
  function renderEpisodes() {
    const s = activeSeries(), pick = $("shEpPick"); pick.innerHTML = "";
    const bible = s ? [
      s.logline || s.premise,
      s.centralQuestion ? "SEASON QUESTION: " + s.centralQuestion : "",
      s.theme ? "THEME: " + s.theme + " | TONE: " + (s.tone || "") : "",
      s.world ? "WORLD: " + s.world : "",
      s.rules && s.rules.length ? "RULES: " + s.rules.join(" • ") : "",
      (s.characterBible || []).length ? "CAST: " + s.characterBible.map(c => c.name + " — wants " + (c.want || "…") + "; fear " + (c.fear || "…") + "; arc " + (c.arc || "…")).join(" | ") : "",
      s.mysteries && s.mysteries.length ? "MYSTERY PAYOFFS: " + s.mysteries.map(m => m.question + " (Ep " + m.plantedIn + " → " + m.revealedIn + ")").join(" | ") : "",
      s.seasonArc && s.seasonArc.midpoint ? "MIDPOINT: " + s.seasonArc.midpoint : "",
      s.seasonArc && s.seasonArc.finale ? "FINALE: " + s.seasonArc.finale : "",
      s.episodes && s.episodes.length ? "CINEMATIC MOTIFS: " + [...new Set(s.episodes.map(e => e.visualMotif).filter(Boolean))].join(" → ") : "",
      s.audit ? "STORYFORGE STRUCTURE AUDIT: " + s.audit.score + "/100" : ""
    ].filter(Boolean).join("\n") : "";
    $("shSeriesInfo").textContent = bible; $("shEpRow").hidden = !s;
    if (!s) return;
    s.episodes.forEach(e => { const o = el("option", "", (e.done ? "✓ " : e.draft ? "• " : "") + "Ep " + e.n + ": " + e.title); o.value = String(e.n); pick.appendChild(o); });
    const next = s.episodes.find(e => !e.done); if (next) pick.value = String(next.n);
  }
  async function planSeries(options) {
    options = options || {};
    if (shortBusy) return;
    const seed = $("shTopic").value.trim();
    shortBusy = true; const job = beginShortJob("KHONSHU is preparing your series plan…");
    try {
      const n = Number($("shEps").value) || 12, sec = $("shLen").value, style = $("shStyle").value;
      let research = String(options.researchNotes || "");
      if (!options.skipResearch) {
        try { research = await researchBrief(false, seed, style, { signal: job.signal }); }
        catch (researchError) {
          if (J.storyforge.isResearchCancellation(researchError) || job.signal.aborted) throw researchError;
          console.warn("StoryForge series planning will continue without a research dossier:", researchError);
          shMsg("KHONSHU research is unavailable right now. KHONSHU will still build the series from an original concept…");
        }
      }
      if (job.signal.aborted) throw Object.assign(new Error("Cancelled by user"), { cancelled: true });
      const stop = ticking("KHONSHU is planning " + n + " connected episodes (series bible, character arcs, mysteries and cliffhangers)");
      let out;
      try {
        let seedBrief;
        if (options.idea) {
          const i = options.idea;
          seedBrief = "Selected Series Idea Lab concept — preserve and expand this original concept, do not replace it with a generic premise:\n" +
            JSON.stringify({title:i.title,premise:i.premise,hook:i.hook,worldRule:i.worldRule,heroWant:i.heroWant,episodeEngine:i.episodeEngine,emotion:i.emotion,visualSignature:i.visualSignature,seasonArc:i.seasonArc,evidenceNote:i.evidenceNote});
        } else {
          seedBrief = seed ? "Series seed: "+seed+"\nBuild a distinctive season with a binge-worthy episode-to-episode question chain." : "No story seed was supplied. Invent an original, highly clickable Roblox animated series concept from scratch. Use the research dossier for audience opportunity only; do not copy existing stories. Choose a strong premise, world rule, protagonist desire and serial engine, then plan the full connected season.";
        }
        out = await storyforgeAsk("khonshu", J.storyforge.seasonPrompt(n,sec,style,research), seedBrief, {maxTokens:12000,timeout:110000,signal:job.signal});
      } finally { stop(); }
      if (job.signal.aborted) throw Object.assign(new Error("Cancelled by user"), {cancelled:true});
      let season = J.storyforge.parseSeason(out,n);
      if (!season) {
        shMsg("KHONSHU's first season draft missed the required format. Asking it to rebuild the complete season…");
        const fixedFormat = await storyforgeAsk("khonshu",J.storyforge.seasonFormatRepairPrompt(out,n,sec,style),"Return a complete corrected season JSON with exactly "+n+" episodes. Do not omit any episode or required field.",{maxTokens:12000,timeout:110000,signal:job.signal});
        season = J.storyforge.parseSeason(fixedFormat,n);
      }
      if (!season) { shMsg("The season draft was incomplete after a format retry. Nothing was saved. Try again with 10 episodes or a shorter story seed."); return; }
      season.style=style; season.sec=sec; season.research=research; season.ideaSource=options.idea?(options.ideaMode==="research"?"research":"original"):"planner"; season.audit=J.storyforge.auditFullSeason(season);
      if (season.audit.issues.length) {
        try {
          const repair=await storyforgeAsk("khonshu",J.storyforge.seasonRepairPrompt(season,season.audit),"Repair the season plan. Return the full JSON.",{maxTokens:12000,timeout:110000,signal:job.signal});
          const fixed=J.storyforge.parseSeason(repair,n);
          if (fixed) { fixed.style=style; fixed.sec=sec; fixed.research=research; fixed.ideaSource=season.ideaSource; fixed.audit=J.storyforge.auditFullSeason(fixed); if(fixed.audit.score>season.audit.score)season=fixed; }
        } catch(repairError) { if(isCancelled(repairError))throw repairError; console.warn("StoryForge quality repair unavailable; keeping first valid draft",repairError); }
      }
      if (job.signal.aborted) throw Object.assign(new Error("Cancelled by user"), {cancelled:true});
      if (season.audit.score<70) { shMsg("Season draft needs another pass ("+season.audit.score+"/100): "+season.audit.issues.join("; ")+". Nothing was saved."); return; }
      saveSeries([season].concat(allSeries())); renderSeries(season.id);
      shMsg("Series planned: \""+season.title+"\" — "+season.episodes.length+" connected episodes, series bible, recurring cast, mysteries and payoff map. Quality gate: "+season.audit.score+"/100.");
    } catch(e) { shMsg(isCancelled(e)?"Cancelled. The incomplete series was not saved.":"Could not plan the series: "+e.message); }
    finally { shortBusy=false; finishShortJob(job); }
  }
  async function writeEpisode() {
    const s = activeSeries(), n = Number($("shEpPick").value); if (!s || !n) { shMsg("Choose a series and an episode first."); return; }
    const ep = s.episodes.find(e => e.n === n); if (!ep) return;
    if (s.style && $("shStyle").querySelector('option[value="' + s.style + '"]')) $("shStyle").value = s.style;
    curEp = { sid: s.id, n }; $("shTopic").value = ep.beat;
    await writeScript({ series: s, ep });
  }
  function saveEpisode(patch) {
    if (!curEp) return; const l = allSeries(), s = l.find(x => x.id === curEp.sid); if (!s) return; const ep = s.episodes.find(e => e.n === curEp.n); if (!ep) return;
    Object.assign(ep, patch); saveSeries(l); renderSeries(s.id); $("shEpPick").value = String(curEp.n);
  }

  function seriesIdeaSeed(i) {
    return [i.title,i.premise,i.hook?"Opening hook: "+i.hook:"",i.worldRule?"World rule: "+i.worldRule:"",i.heroWant?"Hero wants: "+i.heroWant:"",i.episodeEngine?"Episode engine: "+i.episodeEngine:"",i.visualSignature?"Visual signature: "+i.visualSignature:""].filter(Boolean).join("\n");
  }
  function renderSeriesIdeas(ideas,notes,mode) {
    const host=$("shIdeas"); host.innerHTML="";
    host.appendChild(el("p","sf-ideas-note",mode==="research"?(notes?"Research-informed opportunities. Evidence is a clue, not a guarantee of views.":"Live research was unavailable, so these are original concepts with no trend claims."):"Original concepts generated from scratch — no trend chasing, no copied plots."));
    ideas.forEach(i=>{
      const card=el("article","sf-idea-card",""),head=el("div","sf-idea-card-head","");
      head.appendChild(el("h5","",i.title)); head.appendChild(el("span","sf-idea-score",i.score+"/100 series fit")); card.appendChild(head);
      card.appendChild(el("p","sf-idea-premise",i.premise));
      [["HOOK",i.hook],["WORLD RULE",i.worldRule],["HERO",i.heroWant],["EPISODE ENGINE",i.episodeEngine],["SEASON PAYOFF",i.seasonArc],["VISUAL SIGNATURE",i.visualSignature],["EMOTION",i.emotion]].filter(x=>x[1]).forEach(x=>{
        const line=el("p","sf-idea-detail",""); line.appendChild(el("b","",x[0]+" · ")); line.appendChild(document.createTextNode(x[1])); card.appendChild(line);
      });
      card.appendChild(el("p","sf-idea-scores","Curiosity "+i.scores.curiosity+"/5 · Serial depth "+i.scores.serial+"/5 · Originality "+i.scores.originality+"/5 · Visual "+i.scores.visual+"/5"));
      if(i.evidenceNote)card.appendChild(el("p","sf-idea-evidence",(mode==="research"?"RESEARCH NOTE · ":"CREATIVE NOTE · ")+i.evidenceNote));
      const actions=el("div","sf-idea-card-actions",""),use=el("button","sf-button","Use as seed"),make=el("button","sf-button sf-button-primary","Plan this series →");
      use.type="button"; make.type="button";
      use.onclick=()=>{$("shTopic").value=seriesIdeaSeed(i);shMsg("Idea loaded into the seed box. Edit it or press Plan a series.");$("shTopic").scrollIntoView({behavior:"smooth",block:"center"});};
      make.onclick=async()=>{$("shTopic").value=seriesIdeaSeed(i);await planSeries({skipResearch:true,researchNotes:notes,idea:i,ideaMode:mode});};
      actions.appendChild(use);actions.appendChild(make);card.appendChild(actions);host.appendChild(card);
    });
  }
  async function findIdeas(mode) {
    if(shortBusy)return; mode=mode==="research"?"research":"original";
    shortBusy=true; const job=beginShortJob(mode==="research"?"KHONSHU is researching series opportunities…":"KHONSHU is inventing original Roblox series concepts…");bar(null);$("shIdeas").innerHTML="";
    try {
      let notes="";
      if(mode==="research"){
        try{notes=await researchBrief(true,$("shTopic").value,$("shStyle").value,{signal:job.signal});}
        catch(err){if(isCancelled(err)||job.signal.aborted)throw err;console.warn("Series opportunity research unavailable; continuing without trend claims:",err);}
      }
      if(job.signal.aborted)throw Object.assign(new Error("Cancelled by user"),{cancelled:true});
      const out=await storyforgeAsk("khonshu",J.storyforge.seriesIdeaPrompt($("shStyle").value,notes,6),
        mode==="research"?(notes?"Find 6 differentiated research-informed series opportunities.":"Research was unavailable. Generate 6 original concepts and do not claim they are trending."):"Invent 6 original Roblox series concepts from scratch. Prioritize serial depth and originality over trendiness.",
        {signal:job.signal,maxTokens:6500,timeout:90000});
      if(job.signal.aborted)throw Object.assign(new Error("Cancelled by user"),{cancelled:true});
      const results=J.storyforge.parseSeriesIdeas(out,8);
      if(!results.length){shMsg("KHONSHU did not return complete series concepts. Try again, or type your own idea.");return;}
      renderSeriesIdeas(results,notes,mode);
      shMsg("Found "+results.length+" series concepts. Compare serial depth and originality, then plan the strongest one.");
    } catch(e){shMsg(isCancelled(e)?"Cancelled. No ideas were added.":"Could not generate series ideas: "+e.message);}
    finally{shortBusy=false;finishShortJob(job);bar(false);}
  }
  async function writeScript(extra) {
    extra = extra && extra.series ? extra : null; if (!extra) curEp = null;
    if (shortBusy) return; const topic = $("shTopic").value.trim(); if (!topic) { shMsg("Type or pick a story idea first."); return; }
    shortBusy = true; const job = beginShortJob("KHONSHU is writing the script…"); bar(null);
    try {
      const research = extra && extra.series.research || await researchBrief(false, topic, $("shStyle").value, { signal: job.signal }), ctx = { research };
      if (extra) { ctx.series = extra.series; ctx.episode = { n: extra.ep.n, beat: extra.ep.beat }; ctx.prev = extra.series.episodes.filter(e => e.n < extra.ep.n && e.summary).slice(-5).map(e => ({ n: e.n, summary: e.summary, hook: e.actualHook || e.hook })); }
      const anim = $("shLook").value !== "footage"; let rules = anim ? J.shorts.animatedRules($("shStyle").value, $("shLen").value, ctx) : J.shorts.writerRules($("shStyle").value, $("shLen").value, ctx);
      rules += "\nFULL KHONSHU RESEARCH DOSSIER (evidence and interpretation; use for topic/hook taste, never copy):\n" + String(research || "").slice(0, 5200) + "\n";
      const prior = extra ? extra.series.episodes.filter(e => e.n < extra.ep.n && e.draft && e.draft.story).slice(-4) : [], recentFp = prior.map(e => J.variety.fingerprint(e.draft.story, e.draft.script));
      const vOpts = { shapes: prior.map(e => e.shape).filter(Boolean), endings: prior.map((e, i) => recentFp[i].ending) }, vSeed = (extra ? extra.series.id + ":" + extra.ep.n : topic) + ":" + (extra && extra.ep.redo || 0);
      if (anim) rules += J.variety.brief(recentFp, vSeed, vOpts);
      const vCheck = c => { if (!(anim && c && c.story)) return []; const r = J.variety.check(c.story, c.script, recentFp); return r.hard.map(x => "VARIETY: " + x); };
      if (extra && extra.series.engine === "storyforge-v1") rules += J.storyforge.episodeRules({ series: extra.series, episode: extra.ep, prev: ctx.prev });
      const parse = anim ? (t => J.shorts.parseStory(t, extra ? extra.series.characters : null)) : J.shorts.parseScript;
      // Step 1: eight distinct StoryForge hooks are generated and judged, step 2: the story is written around the winner.
      let hook = ""; const sec = $("shLen").value;
      try {
        shMsg("Step 1 of 2: StoryForge is testing 8 different hook angles...");
        hook = ((J.storyforge.parseHookLab(await storyforgeAsk("khonshu", J.storyforge.hookPrompt(topic, research, extra ? extra.ep : { title: topic, beat: topic }, ctx.prev || []), "Generate 8 distinct cold opens and select the strongest.", { signal: job.signal })) || {}).best || "");
      } catch (e) { if (isCancelled(e)) throw e; hook = ""; }
      if (job.signal.aborted) throw Object.assign(new Error("Cancelled by user"), { cancelled: true });
      shMsg(hook ? "Hook chosen: \"" + hook + "\". Step 2 of 2: writing the story..." : "KHONSHU is writing the script...");
      const brief = "Story idea: " + topic + (hook ? "\n\nThe FIRST sentence must be exactly this hook: \"" + hook + "\"" : "");
      let s = parse(await storyforgeAsk("khonshu", rules, brief, { signal: job.signal }));
      const hookMismatch = candidate => !!(hook && candidate && !J.storyforge.hookMatches(candidate.script, hook));
      let bad = s ? J.shorts.check(s, $("shLen").value) : ["the reply was not valid"];
      if (hookMismatch(s)) bad.push("the script did not preserve the selected StoryForge hook as its exact first spoken line");
      bad = bad.concat(vCheck(s));
      // Independent editor pass catches story weaknesses that deterministic checks cannot understand.
      if (s && anim) {
        try {
          const review = J.shorts.parseStoryJudge(await storyforgeAsk("khonshu", J.shorts.storyJudgeRules(), JSON.stringify({ topic, title: s.title, script: s.script, characters: s.story.characters, scenes: s.story.scenes }), { signal: job.signal }));
          if (review && (review.score < 70 || review.stock)) {
            const notes = review.fixes.concat(review.problems).slice(0, 6);
            bad.push("KHONSHU story review " + review.score + "/100" + (review.stock ? " (reads as a stock game plot)" : "") + ": " + notes.join("; "));
          }
        } catch (e) { if (isCancelled(e)) throw e; console.warn("KHONSHU story review unavailable; using deterministic checks:", e); }
      }
      let episodeAudit = s && extra && extra.series.engine === "storyforge-v1" ? J.storyforge.auditEpisode(s, $("shLen").value, extra.ep, ctx.prev) : null;
      if (episodeAudit && episodeAudit.issues.length) bad = bad.concat(episodeAudit.issues);
      let bestScore = episodeAudit ? episodeAudit.score : (s && s.story ? J.shorts.quality(s, $("shLen").value).score : (s ? Math.max(0, 100 - bad.length * 12) : 0));
      if (hookMismatch(s)) bestScore = Math.max(0, bestScore - 12);
      // Two bounded editor passes: keep the strongest complete draft, never replace it with a weaker rewrite.
      for (let pass = 0; bad.length && pass < 2; pass++) {
        const critique = bad.slice(0, 10).join("; ");
        shMsg("Editor pass " + (pass + 1) + "/2: improving " + critique);
        const repairBrief = brief + "\n\nEDITOR NOTES: " + critique + ". Rewrite the complete story, not just the notes. Strengthen cause and effect, character choices, escalation, twist setup/payoff and visual specificity. Keep the premise and series continuity. Do not pad the word count.";
        if (job.signal.aborted) throw Object.assign(new Error("Cancelled by user"), { cancelled: true });
        const candidate = parse(await storyforgeAsk("khonshu", rules, repairBrief, { signal: job.signal }));
        if (job.signal.aborted) throw Object.assign(new Error("Cancelled by user"), { cancelled: true });
        if (!candidate) continue;
        const candidateBad = J.shorts.check(candidate, $("shLen").value);
        if (hookMismatch(candidate)) candidateBad.push("the script did not preserve the selected StoryForge hook as its exact first spoken line");
        candidateBad.push.apply(candidateBad, vCheck(candidate));
        const candidateAudit = extra && extra.series.engine === "storyforge-v1" ? J.storyforge.auditEpisode(candidate, $("shLen").value, extra.ep, ctx.prev) : null;
        if (candidateAudit && candidateAudit.issues.length) candidateBad.push.apply(candidateBad, candidateAudit.issues);
        const candidateBaseScore = candidateAudit ? candidateAudit.score : (candidate.story ? J.shorts.quality(candidate, $("shLen").value).score : Math.max(0, 100 - candidateBad.length * 12));
        const candidateScore = Math.max(0, candidateBaseScore - (hookMismatch(candidate) ? 12 : 0));
        if (candidateScore > bestScore || (candidateScore === bestScore && candidateBad.length < bad.length)) { s = candidate; bad = candidateBad; bestScore = candidateScore; }
      }
      if (job.signal.aborted) throw Object.assign(new Error("Cancelled by user"), { cancelled: true });
      if (!s) { shMsg("KHONSHU did not return a usable script. Press Write script again."); return; }
      if (extra) { const tag = " (Ep " + extra.ep.n + ")"; if (s.title && !/\(Ep \d+\)/.test(s.title)) s.title = s.title.slice(0, 90 - tag.length) + tag; s.description = (s.description + " " + J.variety.cta(extra.ep.n, extra.series.episodes.length, extra.series.id)).trim(); if (Array.isArray(s.tags)) s.tags = J.variety.tags(extra.ep.n, extra.series.id, s.tags.slice(0, 2)); }
      fillScript(s); store.set("jarvis.shortsDraft", s);
      if (extra) saveEpisode({ shape: J.variety.plan(vSeed, vOpts).shape[0], draft: s, summary: s.summary || s.script.slice(0, 160), actualHook: s.script.split(/(?<=[.!?])\\s+/)[0] || "" });
      const qualityNote = anim && s.story ? " Storyboard quality: " + J.shorts.quality(s, $("shLen").value).score + "/100." : "";
      if (anim && s.story) { const vs = J.variety.check(s.story, s.script, recentFp).soft; if (vs.length) bad = bad.concat(vs.map(x => "variety note: " + x)); }
      shMsg(bad.length ? "Script ready, but check this: " + bad.join("; ") + "." + qualityNote + " You can edit it below." : "Script ready." + qualityNote + " Edit anything you like, then press Make video.");
    } catch (e) { shMsg(isCancelled(e) ? "Cancelled. The unfinished script was not saved." : "Could not write the script: " + e.message); } finally { shortBusy = false; finishShortJob(job); bar(false); }
  }

  // ---- recording the video in the browser ----
  function pickMime() { const l = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]; return l.find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || ""; }
  function wrapText(ctx, text, maxW) { const w = text.split(" "), lines = []; let cur = ""; w.forEach(x => { const t = cur ? cur + " " + x : x; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = x; } else cur = t; }); if (cur) lines.push(cur); return lines; }
  // Synthesised sound under the voice: a low tension drone and a thump at every scene cut (bigger on scary scenes). No files needed.
  function addSound(ac, dest, timeline, dur, t0, dark) {
    const mix = ac.createGain(); mix.gain.value = 1; mix.connect(dest);
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), lp = ac.createBiquadFilter(), dg = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
    o1.type = "sawtooth"; o2.type = "sawtooth"; o1.frequency.value = dark ? 55 : 110; o2.frequency.value = dark ? 58.5 : 110 * 1.006; lp.type = "lowpass"; lp.frequency.value = 220; dg.gain.value = 0.0001;
    lfo.frequency.value = 0.25; lg.gain.value = 0.012; lfo.connect(lg); lg.connect(dg.gain); dg.gain.setValueAtTime(0.0001, t0); dg.gain.linearRampToValueAtTime(dark ? 0.04 : 0.02, t0 + 1.5);
    o1.connect(lp); o2.connect(lp); lp.connect(dg); dg.connect(mix); [o1, o2, lfo].forEach(o => { o.start(t0); o.stop(t0 + dur + 0.6); });
    const len = Math.floor(ac.sampleRate * 0.3), nb = ac.createBuffer(1, len, ac.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < len; i++) nd[i] = (Math.random() * 2 - 1) * (1 - i / len);
    timeline.forEach((k, i) => {
      const big = k.scene.chars.some(c => c.act === "scared" || c.act === "jump_scare" || c.act === "fall") || k.scene.cam === "shake", at = t0 + k.start, v = big ? 0.32 : (i ? 0.1 : 0.2);
      const th = ac.createOscillator(), tg = ac.createGain(); th.type = "sine"; th.frequency.setValueAtTime(big ? 110 : 85, at); th.frequency.exponentialRampToValueAtTime(38, at + 0.4); tg.gain.setValueAtTime(v, at); tg.gain.exponentialRampToValueAtTime(0.001, at + 0.45); th.connect(tg); tg.connect(mix); th.start(at); th.stop(at + 0.5);
      if (big) { const ns = ac.createBufferSource(), ng = ac.createGain(), hp = ac.createBiquadFilter(); ns.buffer = nb; hp.type = "highpass"; hp.frequency.value = 1500; ng.gain.setValueAtTime(0.18, at); ng.gain.exponentialRampToValueAtTime(0.001, at + 0.25); ns.connect(hp); hp.connect(ng); ng.connect(mix); ns.start(at); }
    });
  }
  // Everything under the voice: tension drone (dark styles), cut thumps, then the style's music bed plus whooshes and pops.
  function addBed(ac, dest, timeline, dur, t0, style) { addSound(ac, dest, timeline, dur, t0, /scary|mystery/.test(style || "")); try { J.music.add(ac, dest, timeline, dur, t0, style || ""); } catch (e) { console.warn("music skipped", e); } }
  // Frame-by-frame renderer: exact 30 fps, H.264 + AAC in an MP4 (what Instagram and YouTube want). Returns null if this browser cannot do it.
  const yieldNow = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  let offlineWhy = "", renderPath = "";
  async function renderOffline(buf, dur, timeline, opt, drawAt, cv, onProgress) {
    const signal = opt && opt.signal;
    const checkCancelled = () => { if (signal && signal.aborted) { const e = new Error("Cancelled by user"); e.cancelled = true; throw e; } };
    checkCancelled();
    offlineWhy = "";
    if (!window.VideoEncoder || !window.AudioEncoder || !window.VideoFrame || !window.AudioData || !window.OfflineAudioContext || !(J.mp4 && J.mp4.build)) { offlineWhy = "this browser has no WebCodecs video/audio encoder"; return null; }
    const W = cv.width, H = cv.height, FPS = 30, total = dur + 0.4, N = Math.ceil(total * FPS), SR = 48000;
    let vcfg = null;
    for (const codec of ["avc1.640028", "avc1.4d0028", "avc1.42001f"]) { const c = { codec, width: W, height: H, bitrate: 3500000, framerate: FPS, avc: { format: "avc" }, latencyMode: "quality" }; try { const r = await VideoEncoder.isConfigSupported(c); if (r && r.supported) { vcfg = c; break; } } catch (e) { /* next */ } }
    const acfg = { codec: "mp4a.40.2", sampleRate: SR, numberOfChannels: 1, bitrate: 96000 };
    let aok = false; try { const r = await AudioEncoder.isConfigSupported(acfg); aok = !!(r && r.supported); } catch (e) { /* no */ }
    if (!vcfg || !aok) { offlineWhy = !vcfg ? "this browser cannot encode H.264 video" : "this browser cannot encode AAC audio (common on Chrome for Linux and some Windows setups)"; return null; }
    if (onProgress) onProgress(0, "audio");
    const oc = new OfflineAudioContext(1, Math.ceil(total * SR), SR), vs = oc.createBufferSource(); vs.buffer = buf; vs.connect(oc.destination); vs.start(0);
    if (timeline && opt.sfx) addBed(oc, oc.destination, timeline, dur, 0, opt.style);
    const renderedAudio = await oc.startRendering(); checkCancelled(); const mixed = renderedAudio.getChannelData(0);
    let err = null, avcC = null, asc = null; const vsamples = [], asamples = [];
    const venc = new VideoEncoder({ output: (c, m) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); vsamples.push({ data: d, dur: 3000, key: c.type === "key" }); if (m && m.decoderConfig && m.decoderConfig.description) avcC = new Uint8Array(m.decoderConfig.description.buffer ? m.decoderConfig.description.buffer.slice(m.decoderConfig.description.byteOffset, m.decoderConfig.description.byteOffset + m.decoderConfig.description.byteLength) : m.decoderConfig.description); }, error: e => { err = e; } });
    const aenc = new AudioEncoder({ output: (c, m) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); asamples.push({ data: d, dur: 1024 }); if (m && m.decoderConfig && m.decoderConfig.description) asc = new Uint8Array(m.decoderConfig.description.buffer ? m.decoderConfig.description.buffer.slice(m.decoderConfig.description.byteOffset, m.decoderConfig.description.byteOffset + m.decoderConfig.description.byteLength) : m.decoderConfig.description); }, error: e => { err = e; } });
    venc.configure(vcfg); aenc.configure(acfg);
    for (let o = 0; o < mixed.length; o += 4800) { const part = mixed.slice(o, Math.min(mixed.length, o + 4800)); const ad = new AudioData({ format: "f32-planar", sampleRate: SR, numberOfFrames: part.length, numberOfChannels: 1, timestamp: Math.round(o * 1e6 / SR), data: part }); aenc.encode(ad); ad.close(); }
    for (let i = 0; i < N; i++) {
      checkCancelled(); if (err) throw err;
      drawAt(Math.min(i / FPS, dur + 0.3));
      const vf = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); venc.encode(vf, { keyFrame: i % 60 === 0 }); vf.close();
      while (venc.encodeQueueSize > 6) { await new Promise(r => { const t = setTimeout(r, 50); venc.addEventListener("dequeue", () => { clearTimeout(t); r(); }, { once: true }); }); if (err) throw err; }
      if (i % 3 === 0) { if (onProgress) onProgress(i / N, "offline"); await yieldNow(); }
    }
    await venc.flush(); await aenc.flush(); venc.close(); aenc.close();
    if (err) throw err; if (!avcC || !asc || vsamples.length < N / 2) throw new Error("the encoder gave no usable data");
    const bytes = J.mp4.build({ video: { width: W, height: H, timescale: 90000, avcC, samples: vsamples }, audio: { sampleRate: SR, channels: 1, timescale: SR, asc, samples: asamples } });
    return new Blob([bytes], { type: "video/mp4" });
  }
  async function renderShort(wav, script, footage, onProgress, opt) {
    opt = opt || {}; const signal = opt.signal, checkCancelled = () => { if (signal && signal.aborted) { const e = new Error("Cancelled by user"); e.cancelled = true; throw e; } }; checkCancelled(); const story = opt.story || null;
    const AC = window.AudioContext || window.webkitAudioContext, ac = new AC();
    const buf = await ac.decodeAudioData(wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.byteLength)); checkCancelled(); const dur = buf.duration;
    const caps = J.shorts.timeCaptions(J.shorts.splitCaptions(script), dur);
    const timeline = story ? (opt.words ? J.scenes.timeScenesByWords : J.scenes.timeScenes)(J.scenes.ensureCast(J.scenes.rescene(script, story.scenes), story), opt.words || dur, opt.words ? dur : undefined) : null, capY = story ? 0.86 : 0.62;
    const W = 720, H = 1280, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d");
    // Offscreen scene buffers allow a real cross-dissolve between story shots without fading through black.
    const sceneA = document.createElement("canvas"), sceneB = document.createElement("canvas");
    sceneA.width = sceneB.width = W; sceneA.height = sceneB.height = H;
    const ga = sceneA.getContext("2d"), gb = sceneB.getContext("2d");
    let vid = null, vurl = "";
    if (footage) { vid = document.createElement("video"); vurl = URL.createObjectURL(footage); vid.src = vurl; vid.muted = true; vid.loop = true; vid.playsInline = true; await new Promise((res, rej) => { vid.onloadeddata = res; vid.onerror = () => rej(new Error("That video file could not be opened.")); }); try { await vid.play(); } catch (e) { /* drawn anyway */ } }
    let env = null; try { env = J.scenes.envelope(buf.getChannelData(0), buf.sampleRate); } catch (e) { env = null; }
    const drawAt = t => {
      J.scenes.talk.level = env && t < dur ? env(t) : null;
      if (timeline) {
        const k = timeline.find(x => t >= x.start && t < x.end) || timeline[timeline.length - 1], idx = timeline.indexOf(k), lt = Math.max(0, t - k.start), p = Math.min(1, lt / Math.max(0.1, k.end - k.start));
        const kind = idx > 0 ? J.scenes.transitionFor(idx, k.scene) : "fade", tt = J.scenes.TRANS_TIME[kind] || 0.24;
        if (idx > 0 && lt < tt) {
          const blend = Math.max(0, Math.min(1, lt / tt)), prev = timeline[idx - 1], prevDur = Math.max(0.1, prev.end - prev.start);
          ga.clearRect(0, 0, W, H); gb.clearRect(0, 0, W, H); J.scenes.health.noHud = true;
          try { J.scenes.drawScene(ga, W, H, opt.look, story, prev.scene, t, 1, prevDur); J.scenes.drawScene(gb, W, H, opt.look, story, k.scene, t, p, lt); } finally { J.scenes.health.noHud = false; }
          J.scenes.transition(g, W, H, sceneA, sceneB, kind, blend); try { J.scenes.hud(g, W, H, story, k.scene, lt); } catch (eh) { /* clock is a bonus */ }
        } else J.scenes.drawScene(g, W, H, opt.look, story, k.scene, t, p, lt);
      } else if (vid && vid.videoWidth) { const s = Math.max(W / vid.videoWidth, H / vid.videoHeight), w = vid.videoWidth * s, h = vid.videoHeight * s; g.drawImage(vid, (W - w) / 2, (H - h) / 2, w, h); g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(0, 0, W, H); }
      else { const hue = (t * 12) % 360, gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, "hsl(" + hue + ",60%,22%)"); gr.addColorStop(1, "hsl(" + ((hue + 70) % 360) + ",65%,12%)"); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
      const c = caps.find(x => t >= x.start && t < x.end) || caps[caps.length - 1];
      if (c && t < dur) {
        const pop = Math.min(1, (t - c.start) / 0.12), hookBig = story && t < 2.4, sz = Math.round((hookBig ? 98 : 78) * (0.9 + 0.1 * pop));
        const rob = story && opt.look === "blocky"; g.font = rob ? "800 " + Math.round(sz * 0.8) + "px 'Arial Rounded MT Bold', 'Trebuchet MS', Verdana, system-ui, sans-serif" : "900 " + sz + "px Impact, 'Arial Black', system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
        const lines = wrapText(g, c.text.toUpperCase(), W - 100), lh = sz * 1.15, y0 = H * capY - (lines.length - 1) * lh / 2, key = opt.caps === "highlight" ? c.text.toUpperCase().split(" ").reduce((m, w) => w.replace(/\W/g, "").length > m.replace(/\W/g, "").length ? w : m, "") : "";
        let lineStart = 0;
        lines.forEach((ln, i) => {
          const y = y0 + i * lh, ws = ln.split(" "), ls0 = lineStart, sp = g.measureText(" ").width, wd = ws.map(x => g.measureText(x).width), tot = wd.reduce((x, y2) => x + y2, 0) + sp * (ws.length - 1); let x = W / 2 - tot / 2; g.textAlign = "left";
          lineStart += ws.length; ws.forEach((wrd, j) => { g.lineWidth = rob ? 12 : 14; g.strokeStyle = "#000"; g.strokeText(wrd, x, y); const spoken = opt.caps === "highlight" && wrd.replace(/\W/g, "") && J.shorts.wordAt(c.text.toUpperCase().split(" "), (t - c.start) / Math.max(0.1, c.end - c.start)) === ls0 + j; g.fillStyle = spoken ? "#ffd400" : key && wrd === key ? "#ff9f1c" : "#fff"; g.fillText(wrd, x, y); x += wd[j] + sp; });
          g.textAlign = "center";
        });
      }
      if (story && t < 0.14) { g.fillStyle = "rgba(255,255,255," + (0.8 * (1 - t / 0.14)) + ")"; g.fillRect(0, 0, W, H); }   // opening flash
      g.fillStyle = "rgba(255,255,255,.85)"; g.fillRect(0, H - 10, W * Math.min(1, t / dur), 10);
    };
    if (window.__cloudFrames) {   // cloud renderer (tools/cloud-render): hand the frame painter and the mixed sound to the outside script instead of encoding here
      window.__cloud = { drawAt, W, H, dur, fps: 30, cv, mix: async () => {
        const SR = 44100, oc = new OfflineAudioContext(1, Math.ceil((dur + 0.5) * SR), SR), vs = oc.createBufferSource(); vs.buffer = buf; vs.connect(oc.destination); vs.start(0);
        if (timeline && opt.sfx) addBed(oc, oc.destination, timeline, dur, 0, opt.style);
        const out = (await oc.startRendering()).getChannelData(0), pcm = new Uint8Array(out.length * 2), dv = new DataView(pcm.buffer);
        for (let i = 0; i < out.length; i++) dv.setInt16(i * 2, Math.max(-1, Math.min(1, out[i])) * 32767, true);
        const wavBytes = J.shorts.pcmToWav(pcm, SR); let bin = ""; for (let i = 0; i < wavBytes.length; i += 8192) bin += String.fromCharCode.apply(null, wavBytes.subarray(i, i + 8192)); return btoa(bin);
      } };
      try { await ac.close(); } catch (e) { /* fine */ } return new Blob([], { type: "video/mp4" });
    }
    if (!vid) {   // cartoon / plain: build the video frame by frame at an exact 30 fps (smooth, MP4, not tied to the computer speed)
      J.scenes.health.fallbacks = 0; try { const out = await renderOffline(buf, dur, timeline, opt, drawAt, cv, onProgress); if (out) { renderPath = "offline"; try { await ac.close(); } catch (e) { /* fine */ } return out; } } catch (e) { console.warn("offline render failed, recording live instead:", e); if (onProgress) onProgress(0, "fallback", e); }
    }
    renderPath = "live"; const stream = cv.captureStream(30), dest = ac.createMediaStreamDestination(); stream.addTrack(dest.stream.getAudioTracks()[0]);
    const src = ac.createBufferSource(); src.buffer = buf; src.connect(dest);
    let t0 = 0;
    const mime = pickMime(), rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 2500000 } : undefined), chunks = [];
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    const done = new Promise(res => { rec.onstop = () => res(new Blob(chunks, { type: rec.mimeType || "video/webm" })); });
    let stop = false, abortLive = null;
    const frame = () => {
      if (stop || (signal && signal.aborted)) return; const t = Math.max(0, ac.currentTime - t0);
      drawAt(t); if (onProgress) onProgress(Math.min(1, t / dur), "live");
      requestAnimationFrame(frame);
    };
    await ac.resume(); checkCancelled(); rec.start(250); t0 = ac.currentTime + 0.05; src.start(t0); if (timeline && opt.sfx) addBed(ac, dest, timeline, dur, t0, opt.style); requestAnimationFrame(frame);
    if (signal) { abortLive = () => { stop = true; try { src.stop(); } catch (e) {} if (rec.state !== "inactive") try { rec.stop(); } catch (e) {} }; signal.addEventListener("abort", abortLive, { once: true }); }
    await new Promise(res => { src.onended = res; });
    if (!(signal && signal.aborted)) await sleep(500); stop = true; if (rec.state !== "inactive") rec.stop(); const blob = await done;
    if (signal && abortLive) signal.removeEventListener("abort", abortLive);
    if (vid) { vid.pause(); URL.revokeObjectURL(vurl); } try { await ac.close(); } catch (e) { /* fine */ }
    checkCancelled(); return blob;
  }

  async function makeVideo() {
    if (shortBusy) return false; const d = readDraft(); if (d.story && Array.isArray(d.story.scenes)) d.story.scenes = J.scenes.rescene(d.script, d.story.scenes); const bad = J.shorts.check(d, undefined, true).filter(x => !/too short|too long|animated story needs/.test(x)), look = $("shLook").value;
    if (!d.script) { shMsg("Write or paste a script first."); return false; }
    if (look !== "footage" && !d.story) { shMsg("Press Write script first: the cartoon needs the scenes it creates (or choose the own-footage look)."); return false; }
    if (bad.length) { shMsg("Fix this first: " + bad.join("; ")); return false; }
    if (!window.MediaRecorder && !window.VideoEncoder) { shMsg("This browser cannot make video. Use Chrome or Edge."); return; }
    let madeOk = false; shortBusy = true; const job = beginShortJob("Making your Roblox Short…"); $("shMake").disabled = true; $("shMake").textContent = "Making video..."; $("shResult").hidden = true; store.set("jarvis.shortsDraft", d);
    const checkJob = () => { if (job.signal.aborted) { const e = new Error("Cancelled by user"); e.cancelled = true; throw e; } };
    try {
      const stopTick = ticking("Step 1 of 2: making the voice (usually 10 to 20 seconds, gives up at 45)");
      let wav, vs; const spoken = d.script.split(/\s+/).filter(Boolean).length, voiceOk = w => { const st = J.shorts.wavStats(w); return st.peak >= 0.02 && st.sec >= Math.max(3, spoken / 6); };
      try { wav = await makeVoice(d, job.signal); checkJob(); if (!voiceOk(wav)) { shMsg("The voice came back silent or cut short, trying once more..."); wav = await makeVoice(d, job.signal); checkJob(); } } finally { stopTick(); }
      shMsg("Listening to the voice to time the cuts..."); const words = await wordTimes(wav); checkJob();
      checkJob(); vs = J.shorts.wavStats(wav); if (!voiceOk(wav)) throw new Error("The voice came back silent or too short (" + vs.sec.toFixed(1) + " s of sound, loudness " + Math.round(vs.peak * 100) + "%, expected about " + Math.round(spoken / 3) + " s). Try Make video again or pick another voice.");
      shMsg("Building the video...");
      const opts = { story: look !== "footage" ? d.story : null, look, caps: $("shCaps").value, sfx: $("shSfx").checked, style: $("shStyle").value, words, signal: job.signal }; let how = "", cloudBlob = null;
      if ($("shCloud") && $("shCloud").checked && look !== "footage" && ghToken()) {
        try { cloudBlob = await J.cloud.render(ghToken(), store.get("jarvis.cloudRepo", "mayank1530721/jarvis"), { script: d.script, title: d.title, story: d.story, look, caps: opts.caps, sfx: opts.sfx, style: opts.style, words }, wav, { status: m => { $("shMsg").textContent = "⏳ " + m; }, signal: job.signal }); checkJob(); how = "built in the cloud, smooth 30 fps"; }
        catch (ce) { if (isCancelled(ce) || job.signal.aborted) throw ce; shMsg("The cloud render did not work (" + ce.message + "). Building it in this browser instead..."); await sleep(2500); checkJob(); }
      }
      const blob = cloudBlob || await renderShort(wav, d.script, look === "footage" ? ($("shFootage").files[0] || null) : null, (p, mode) => { bar(mode === "audio" ? null : p * 100); $("shMsg").textContent = "⏳ " + (mode === "offline" ? "Step 2 of 2: building the video frame by frame, " + Math.round(p * 100) + "% (smooth 30 fps)." : mode === "audio" ? "Step 2 of 2: mixing the sound..." : mode === "fallback" ? "This browser cannot build the video frame by frame, so it records live instead (can look choppy on a slow computer)." : "Step 2 of 2: recording live, " + Math.round(p * 100) + "% (takes as long as the video). Keep this tab open and visible.") ; }, { story: look !== "footage" ? d.story : null, look, caps: $("shCaps").value, sfx: $("shSfx").checked, style: $("shStyle").value, signal: job.signal });
      if (shortUrl) URL.revokeObjectURL(shortUrl); shortBlob = blob; shortUrl = URL.createObjectURL(blob);
      $("shVideo").src = shortUrl; $("shResult").hidden = false; if (curEp) saveEpisode({ done: true }); madeOk = true; logEv("made", { title: $("shTitle").value, series: curEp ? curEp.sid : "", ep: curEp ? curEp.n : 0 }); shMsg("✅ Video is READY (" + (blob.size / 1048576).toFixed(1) + " MB, " + (/mp4/.test(blob.type) ? "MP4" : "WebM") + ", voice " + vs.sec.toFixed(0) + " s). " + (how || (renderPath === "offline" ? "Built in this browser frame by frame, smooth 30 fps." : "Recorded LIVE, so it can look choppy: " + (offlineWhy || "unknown reason") + ". Turn on the cloud option for smooth video.")) + " Scroll down: watch it, then download or post." + (J.scenes.health.fallbacks ? " (" + J.scenes.health.fallbacks + " frame(s) used a simpler look after a drawing problem: " + J.scenes.health.last + ")" : "")); try { $("shResult").scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) { /* fine */ }
    } catch (e) { if (isCancelled(e) || job.signal.aborted) shMsg("Cancelled. The unfinished video was discarded."); else { shMsg("Could not make the video: " + e.message); logEv("failed", { title: $("shTitle").value, note: "video: " + e.message }); } } finally { shortBusy = false; finishShortJob(job); $("shMake").disabled = false; $("shMake").textContent = "Make video"; bar(false); }
    return madeOk;
  }
  // FRIDAY posts the finished video through Uplika (you approve the caption and channels first)
  async function postShort(opt) {
    const auto = !!(opt && opt.auto);   // autopilot: YouTube only, no dialog (the user turned autopilot on)
    if (shortBusy) return false; if (!shortBlob) { shMsg("Make the video first."); return false; }
    const key = uplikaKey(); if (!key) { shMsg("Add your Uplika API key in Settings first."); return false; }
    if (!/mp4|quicktime/.test(shortBlob.type)) { shMsg("This browser recorded a " + (shortBlob.type || "webm") + " video, but Instagram and YouTube need MP4. Make the video in desktop Chrome or Edge (they record MP4), or convert the download to MP4 first."); logEv("failed", { title: $("shTitle").value, note: "video is not MP4 (use desktop Chrome or Edge)" }); return false; }
    const want = auto ? ["youtube"] : [$("shPostIg").checked && "instagram", $("shPostYt").checked && "youtube"].filter(Boolean); if (!want.length) { shMsg("Tick Instagram and/or YouTube."); return false; }
    const at = !auto && $("shPostAt").value ? new Date($("shPostAt").value) : null; if (at && at.getTime() < Date.now() + 120000) { shMsg("Pick a time at least a few minutes from now, or leave it empty to post now."); return false; }
    let postOk = false; shortBusy = true; $("shPost").disabled = true;
    try {
      const targets = J.uplika.resolve(await J.uplika.accounts(key), want); if (!targets.length) { shMsg("No connected " + want.join(" / ") + " channel is active in Uplika. Reconnect at https://uplika.com/dashboard/connections."); logEv("failed", { title: $("shTitle").value, note: "YouTube is not connected in Uplika" }); return false; }
      const tags = ($("shTags").value || "").split(/[\s,]+/).map(t => t.replace(/^#/, "")).filter(Boolean).slice(0, 8).map(t => "#" + t).join(" ");
      const caption = (($("shDesc").value || "").trim() + (tags ? "\n\n" + tags : "")).slice(0, 2000), title = ($("shTitle").value || "Roblox story").slice(0, 100);
      const ok = auto ? "[Video: " + title + "]\n\n" + caption : await askApproval("[Video: " + title + "]\n\n" + caption + (/vp9|vp8|av01/.test(shortBlob.type) ? "\n\n(Note: this video was recorded with the " + shortBlob.type.replace(/.*codecs=/, "") + " codec. Instagram may reject it; if it fails, post an H.264 MP4 instead.)" : ""), targets.map(a => a.platform + " " + a.handle).join(", ") + (at ? " at " + at.toLocaleString() : " now"));
      if (!ok) { shMsg("Cancelled. Nothing was posted."); return false; }
      const text = String(ok).replace(/^\[Video: [^\]]*\]\s*/, "");
      const type = /quicktime/.test(shortBlob.type) ? "video/quicktime" : "video/mp4";
      shMsg("FRIDAY is uploading the video to Uplika...");
      const res = await J.uplika.publishVideo(key, { fileName: "short.mp4", bytes: shortBlob.size, content: text, title, accountIds: targets.map(a => a.id), platforms: targets.map(a => a.platform.toLowerCase()), scheduledAt: at ? at.toISOString() : "",
        putFile: async (url, t) => { let r; try { r = await fetch(url, { method: "PUT", headers: { "content-type": t || type }, body: shortBlob }); } catch (e) { throw new Error("The upload was blocked by the browser (CORS) or went offline. " + e.message); } if (!r.ok) throw new Error("Upload failed (" + r.status + ")."); } });
      logActivity("Posted Short via Uplika" + (auto ? " (autopilot)" : ""), "friday"); if (curEp) saveEpisode({ posted: true }); postOk = true; logEv("posted", { title, series: curEp ? curEp.sid : "", ep: curEp ? curEp.n : 0, note: want.join("+") });
      shMsg((at ? "Scheduled" : "Submitted") + " to " + targets.map(a => a.platform + " " + a.handle).join(", ") + ". Check Uplika for the live link. " + JSON.stringify(res).slice(0, 160));
    } catch (e) { shMsg("Could not post: " + e.message); logEv("failed", { title: $("shTitle").value, note: "post: " + e.message }); } finally { shortBusy = false; $("shPost").disabled = false; }
    return postOk;
  }
  function downloadShort() { if (!shortBlob) return; const a = el("a"); a.href = shortUrl; a.download = (($("shTitle").value || "short").replace(/[^\w]+/g, "-").slice(0, 40) || "short") + (/mp4/.test(shortBlob.type) ? ".mp4" : ".webm"); a.click(); }
  function exportShots() {
    const d = readDraft(), spec = d.story && J.shotspec ? J.shotspec.buildShots(d.story, { title: d.title, look: $("shLook").value, seed: d.title }) : null;
    if (!spec) { shMsg("Write the animated story first (3D, blocky or stickman style); the shot list is built from its scenes."); return; }
    const blob = new Blob([J.shotspec.toMarkdown(spec)], { type: "text/markdown" }), a = el("a");
    a.href = URL.createObjectURL(blob); a.download = ((d.title || "short").replace(/[^\w]+/g, "-").slice(0, 40) || "short") + "-shots.md"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    shMsg("Shot list saved: " + spec.shots.length + " shots. Paste each prompt into a video tool, or use it later with a local video model.");
  }
  async function copyShortDetails() { const d = readDraft(); try { await navigator.clipboard.writeText(d.title + "\n\n" + d.description + "\n\n" + d.tags.map(t => "#" + t).join(" ") + " #shorts"); shMsg("Title, description and tags copied."); } catch (e) { shMsg("Could not copy. Select the text and copy it yourself."); } }

  // every button is wired on its own and any error shows on screen (one missing element can no longer break the others)
  const wire = (id, ev, fn) => { const e = $(id); if (!e) { console.warn("Shorts: missing element " + id); return; } e[ev] = async (...args) => { try { await fn(...args); } catch (err) { shMsg("Something broke: " + (err && err.message || err) + ". Press Ctrl+Shift+R and try again; if it repeats, tell me this exact line."); shortBusy = false; } }; };
  wire("shCancel", "onclick", cancelShortJob); wire("shSeriesPick", "onchange", renderEpisodes); wire("shSeriesNew", "onclick", planSeries); wire("shEpWrite", "onclick", writeEpisode);
  wire("shEpOpen", "onclick", () => { const s = activeSeries(), e = s && s.episodes.find(x => x.n === Number($("shEpPick").value)); if (e && e.draft) { curEp = { sid: s.id, n: e.n }; fillScript(e.draft); $("shTopic").value = e.beat; shMsg("Episode " + e.n + " opened. Press Make video."); } else shMsg("That episode has no script yet. Press Write this episode."); });
  wire("shIdeasBtn", "onclick", () => findIdeas("research")); wire("shOriginalIdeasBtn", "onclick", () => findIdeas("original")); wire("shWrite", "onclick", () => writeScript()); wire("shMake", "onclick", makeVideo); wire("shDownload", "onclick", downloadShort); wire("shShots", "onclick", exportShots); wire("shPost", "onclick", () => postShort()); wire("shCopy", "onclick", copyShortDetails);
  wire("shScript", "oninput", updateCount); wire("shClose", "onclick", () => $("shortsDlg").close());
