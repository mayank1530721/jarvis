// Chat with the model: the send loop.
// The app-*.js files form one program: they share a scope and load in the order listed in index.html.
"use strict";
  // ---------- chat with the model ----------
  // Spontaneous interjection: now and then another agent adds one short, in-character remark to a conversation they were not asked into.
  // It is occasional on purpose (topic match, a coin flip and a cooldown), costs one extra model call, and never happens in private chat.
  const chimeOn = () => store.get("jarvis.chime", true) !== false;
  let sinceChime = 99;
  async function maybeChime(userText, replyText) {
    if (S.privateChat || !chimeOn() || ++sinceChime < 5 || !replyText) return;
    const from = S.agent, cand = J.AGENT_ORDER.filter(x => x !== from && agent(x).status === "online" && cfgFor(x).key);
    const to = J.chimePick(userText, cand);
    if (!to) return;
    sinceChime = 0;
    try {
      const target = agent(to);
      const sys = J.prefs.get(to).persona + "\n" + J.STYLE + "\nYou are overhearing a conversation between the user and " + agent(from).name + " and may jump in with ONE short, natural remark (at most 40 words, plain text, no lists). Only speak if you have something genuinely useful, funny or in character to add from your own specialty; otherwise reply with exactly: PASS. Do not repeat what " + agent(from).name + " already said, do not give orders, and do not address " + agent(from).name + " by quoting them." + (cfg().name ? "\nThe user's name is " + cfg().name + "." : "");
      const msg = await J.model.call({ cfg: cfgFor(to), alt: altFor(to), system: sys, tools: [], status: () => {},
        history: [{ role: "user", content: "User said: " + userText + "\n\n" + agent(from).name + " replied: " + replyText }] });
      const line = String(msg.content || "").trim();
      if (!line || /^pass\b/i.test(line) || S.agent !== from || S.privateChat) return;
      add("sys", target.name + " jumps in: " + line);
      logActivity(target.name + " jumped in", to);
      const h = hist(from), last = h[h.length - 1];
      if (last && last.role === "assistant" && !last.tool_calls && last.content === replyText) { last.content += "\n\n[" + target.name + " jumped in: " + line + "]"; saveHist(from); }
      say(line, to);
    } catch (e) { /* an interjection is a bonus; if it fails, say nothing */ }
  }
  // A job that stopped partway (a step limit, a provider limit, a closed tab) is remembered, with what was done kept in the chat,
  // so "Resume" carries on instead of starting again.
  const RESUME_TEXT = "Continue the job you were doing, from where you stopped. Do not redo steps that are already done; use the results already in this chat.";
  function addResumeButton(bubble, id, viaOther) {
    const b = el("button", "resume", "Resume");
    b.type = "button";
    b.onclick = () => { b.disabled = true; if (S.busy || S.switching) { b.disabled = false; add("sys", "One moment, still working on the last request."); return; } send(RESUME_TEXT, viaOther ? id : undefined); };
    bubble.appendChild(b);
  }
  function showPausedBanner() {
    const p = store.get("jarvis.paused", null);
    if (!p || !p.agent || !J.AGENTS[p.agent]) return;
    const h = hist(p.agent), last = h[h.length - 1];
    if (!last || last.role !== "assistant") { store.remove("jarvis.paused"); return; }   // the chat moved on; nothing to resume
    const bubble = add("sys", J.AGENTS[p.agent].name + " stopped partway through: \"" + String(p.job || "").slice(0, 120) + "\". What was done is kept.");
    addResumeButton(bubble, p.agent, p.agent !== S.agent);
  }
  async function send(text, as) {   // "as": one agent doing a job inside another's screen (JARVIS hands a job to ULTRON and stays put)
    text = text.trim();
    if (!text || S.switching || (S.busy && !as)) return;
    if (missionRunning) { add("sys", "A mission is running. Wait for it to finish, or stop it first."); return; }
    S.query = text;
    if (S.privateChat && !["jarvis", "friday"].includes(S.agent)) { add("sys", "Private chat is available only with JARVIS and FRIDAY. Return to one of them first."); return; }
    if (!S.privateChat && !as && await handleCommand(text)) return;
    if (!cfgFor(as || S.agent).key) {
      const own = J.prefs.get(as || S.agent);
      add("sys", own.provider === "groq" ? "This agent is set to Groq but no Groq key is saved. Add it in Settings." : (own.model || own.base || own.key) ? "This agent has its own endpoint but no API key. Add one for it in Settings, or clear its endpoint." : "Open Settings and paste your API key first.");
      return;
    }
    const id = as || S.agent, h = S.privateChat ? S.privateHistory : hist(id), outerActing = S.acting, tag = as ? agent(as).name : "";
    S.acting = as || null;
    S.busy = true; setState("thinking");
    S.autoTask = false;   // "Allow for this task" only ever covers the one request it was given for
    S.consults = 0;       // agent-to-agent questions used up by this request
    const recentCalls = [];   // guards against a model repeating the exact same tool call forever
    if (as) add("sys", "JARVIS → " + tag + ": " + text); else add("me", text);
    const jobStart = h.length;   // everything after this point belongs to this request
    const resuming = text === RESUME_TEXT, jobText = resuming ? ((store.get("jarvis.paused", null) || {}).job || "the last job") : text;
    h.push({ role: "user", content: text });
    renderVitals();
    const thinking = add("sys", "...");
    const maxSteps = id === "ultron" ? 40 : 14;   // a build-test-fix loop needs more rounds than a chat
    try {
      let finished = false;
      for (let step = 0; step < maxSteps; step++) {
        let bubble = null;   // the reply appears word by word as it streams in
        const msg = await J.model.call({
          cfg: cfgFor(id), alt: S.privateChat ? null : altFor(id), system: systemPrompt(id), history: h, tools: S.privateChat ? [] : toolsFor(id),
          status: t => { thinking.textContent = t; logActivity(t, id); },
          onToken: txt => {
            if (!bubble) { thinking.remove(); bubble = add("ai", txt); if (as) bubble.dataset.from = tag; }
            else { setBubble(bubble, txt); log.scrollTop = log.scrollHeight; }
          }
        });
        // A blank reply would be sent back to the model as an empty assistant turn, which providers reject on the next call.
        if (!(msg.tool_calls && msg.tool_calls.length) && !String(msg.content || "").trim()) msg.content = "I didn't get an answer back from the model that time. Please send that again.";
        h.push(msg);
        if (msg.tool_calls && msg.tool_calls.length) {
          const runCall = async call => {
            let out;
            try {
              const args = JSON.parse(call.function.arguments || "{}");
              logActivity("Tool: " + call.function.name + " " + (Object.values(args)[0] ?? ""), id);
              const sig = call.function.name + ":" + (call.function.arguments || "");
              const repeats = recentCalls.filter(x => x === sig).length; recentCalls.push(sig);
              out = repeats >= 2 ? "You have already made this exact call " + repeats + " times with the same result. Do not repeat it. Use what you have, try a different approach, or tell the user what is blocking you." : String(toolImpl[call.function.name] ? await toolImpl[call.function.name](args) : "Unknown tool.");
            } catch (e) { out = "Tool failed: " + e.message; }
            return { role: "tool", tool_call_id: call.id, content: out };
          };
          // Read-only research calls made together run at the same time (a hunt reads many pages); anything that can ask for approval runs one by one.
          const PARALLEL_OK = ["web_search", "web_read", "site_audit", "leads_add", "leads_list"], calls = msg.tool_calls;
          if (calls.length > 1 && calls.every(c => PARALLEL_OK.includes(c.function.name))) (await Promise.all(calls.map(runCall))).forEach(r => h.push(r));
          else for (const c of calls) h.push(await runCall(c));
          if (S.endTurn) { S.endTurn = false; thinking.remove(); finished = true; break; }
          continue;
        }
        thinking.remove();
        if (bubble) setBubble(bubble, msg.content || ""); else { const nb = add("ai", msg.content || ""); if (as) nb.dataset.from = tag; }
        say(msg.content || "", id);
        finished = true; break;
      }
      if (!finished) {
        thinking.remove();
        const note = "I've used all " + maxSteps + " steps on this one. Everything so far is kept; say 'continue' and I'll pick up where I stopped.";
        const nb = add("ai", note); h.push({ role: "assistant", content: note });
        addResumeButton(nb, id, !!as); store.set("jarvis.paused", { agent: id, job: jobText, reason: "steps", at: Date.now() });
      } else if (!S.privateChat) store.remove("jarvis.paused");
    } catch (e) {
      thinking.remove();
      logActivity("Error: " + e.message, id);
      if (!S.privateChat && h.slice(jobStart).some(m => m.role === "tool")) {
        // Real work was already done (files read, a repository made). Keep it, so the next try continues instead of starting over.
        const note = "I stopped partway: " + String(e.message).slice(0, 220) + "\nWhat I already did is kept. Press Resume (or say 'continue') and I'll carry on from there.";
        const nb = add("sys", "Something went wrong: " + e.message); const rb = add("ai", note); h.push({ role: "assistant", content: note });
        if (as) rb.dataset.from = tag;
        addResumeButton(rb, id, !!as); store.set("jarvis.paused", { agent: id, job: jobText, reason: "error", at: Date.now() });
      } else {
        add("sys", "Something went wrong: " + e.message);
        // nothing was done yet: drop the unanswered turn so history stays valid
        while (h.length && h[h.length - 1].role !== "user") h.pop();
        h.pop();
      }
    }
    if (!S.privateChat) saveHist(id); else autosavePrivate(id);
    S.acting = outerActing;
    if (!as) S.busy = false;
    renderVitals(); renderPanels(); renderAgents();
    if (!as && !S.privateChat) compactMemory(id);
    if (!S.speaking) setState("idle");
    if (!S.busy) { const last = h[h.length - 1]; if (last && last.role === "assistant" && last.content) maybeChime(text, last.content); compactHistory(id); }
  }
  $("form").onsubmit = e => {
    e.preventDefault();
    if (S.busy || S.switching) return;        // keep what was typed instead of silently dropping it
    const t = $("box").value; $("box").value = ""; send(t);
  };

