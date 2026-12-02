// Long memory (folding old chats into notes) and missions.
// The app-*.js files form one program: they share a scope and load in the order listed in index.html.
"use strict";
  // ---------- long memory ----------
  // Only the facts that matter for this message are sent (pinned, best keyword matches, newest), plus rolling notes of old chats.
  S.query = "";
  const memoryBlock = id => {
    let s = "";
    const sum = store.get("jarvis.summary." + id, "");
    if (sum) s += "\nNotes from your earlier conversations with the user (older than the messages below):\n" + sum;
    if (S.memories.length) {
      const pick = J.memory.select(S.memories, S.query, 30).map(f => f.replace(J.memory.PIN, ""));
      s += "\nThings you remember about the user" + (pick.length < S.memories.length ? " (the " + pick.length + " most relevant of " + S.memories.length + "; use recall_memory to search the rest)" : "") + ":\n- " + pick.join("\n- ");
    }
    return s;
  };
  // When a chat gets long, the oldest messages are folded into a short set of notes instead of being thrown away.
  // It uses only the agent's own provider (no backup provider), skips private chat, and a failure just means it tries again later.
  let compacting = false;
  async function compactHistory(id) {
    if (compacting || S.privateChat) return;
    const h = hist(id); if (h.length < 48) return;
    const cut = J.memory.splitPoint(h, 30); if (cut < 6) return;
    const c = cfgFor(id); if (!c.key) return;
    compacting = true;
    try {
      const old = h.slice(0, cut), prev = store.get("jarvis.summary." + id, "");
      const excerpt = J.memory.transcript(old, cfg().name || "User", agent(id).name);
      let text = "";
      if (excerpt) {
        const msg = await J.model.call({ cfg: c, system: J.memory.SUMMARY_PROMPT, tools: [], status: () => {},
          history: [{ role: "user", content: (prev ? "Earlier notes:\n" + prev + "\n\n" : "") + "New conversation excerpt:\n" + excerpt }] });
        text = J.memory.cleanSummary(msg.content);
        if (!text) return;
        store.set("jarvis.summary." + id, text);
      }
      const cur = hist(id);
      if (cur[0] === old[0]) { cur.splice(0, cut); saveHist(id); }
      logActivity("Folded " + cut + " old messages into notes", id);
    } catch (e) { /* try again after a later reply */ }
    finally { compacting = false; }
  }

  // ---------- missions ----------
  let missionRunning = false, missionStop = false, missionResult = null, missionBrief = "";
  const pastMissions = () => store.get("jarvis.missions", []);
  function renderMissionSteps() { updateMissionCost(); }
  function updateMissionCost() {
    const ready = J.AGENT_ORDER.filter(id => id !== "jarvis" && agent(id).status === "online" && cfgFor(id).key).length;
    $("mCost").textContent = ready ? "JARVIS splits the work between up to 4 agents, about 6 AI calls" : "No agent has an API key yet. Add one in Settings.";
    $("mRun").disabled = !ready || missionRunning;
  }
  function renderPast() {
    const list = pastMissions(), box = $("mPast"); box.innerHTML = ""; $("mPastBox").hidden = !list.length;
    list.forEach((m, i) => {
      const row = el("div", "pastrow"), open = el("button", "", "Open"), del = el("button", "", "Delete"); open.type = del.type = "button";
      open.onclick = () => showMission(m.md, m.brief);
      del.onclick = () => { const l = pastMissions(); l.splice(i, 1); store.set("jarvis.missions", l); renderPast(); };
      row.append(el("span", "", m.date + " \u00b7 " + m.goal), open, del); box.append(row);
    });
  }
  function showMission(md, brief) { missionResult = md; missionBrief = brief || md; $("mResult").textContent = md; $("mResult").hidden = false; $("mActions").hidden = false; }
  async function agentAsk(agentId, rules, userContent, over) {
    const c = { ...cfgFor(agentId), ...(over || {}) }; if (!c.key) throw new Error(agent(agentId).name + " has no API key set up.");
    const sys = J.prefs.get(agentId).persona + "\n" + rules + (cfg().name ? "\nThe user's name is " + cfg().name + "." : "") + memoryBlock(agentId);
    const msg = await J.model.call({ cfg: c, alt: altFor(agentId), system: sys, tools: [], status: () => {}, history: [{ role: "user", content: userContent }] });
    return msg.content;
  }
  async function runMission() {
    const goal = $("mGoal").value.trim();
    if (!goal) { $("mProgress").textContent = "Write the task first."; return; }
    if (missionRunning) return;
    missionRunning = true; missionStop = false; S.query = goal; $("mRun").disabled = true; $("mStop").hidden = false; $("mResult").hidden = true; $("mActions").hidden = true;
    const prog = $("mProgress"); prog.innerHTML = ""; const rows = {};
    const row = (key, label) => rows[key] || (rows[key] = (() => { const r = el("div", "mrow"); r.append(el("b", "", label), el("span", "", "")); prog.append(r); return r; })());
    logActivity("Task started", S.agent);
    try {
      const r = await J.mission.run({
        goal, assign: (sys, task) => J.model.call({ cfg: cfgFor("jarvis"), alt: altFor("jarvis"), system: sys, tools: [], status: () => {}, history: [{ role: "user", content: "TASK: " + task + "\n\nAgents available: " + J.AGENT_ORDER.filter(id => id !== "jarvis" && agent(id).status === "online" && cfgFor(id).key).join(", ") }] }).then(m => m.content),
        nameOf: id => agent(id).name, cancelled: () => missionStop,
        research: async g => { const list = await J.research.search(g.slice(0, 200)); if (!list.length) return null; const page = await J.research.read(list[0].title); if (page) addSource(page.title, page.url); return page; },
        ask: (st, msg, rules) => agentAsk(st.agent, rules, msg),
        synth: (sys, msg) => J.model.call({ cfg: cfgFor("jarvis"), alt: altFor("jarvis"), system: J.prefs.get("jarvis").persona + "\n" + sys + memoryBlock("jarvis"), tools: [], status: () => {}, history: [{ role: "user", content: msg }] }).then(m => m.content),
        onProgress: (i, state, st, entry) => { const r2 = row(i, st.title); r2.className = "mrow " + state; r2.lastChild.textContent = state === "working" ? "working..." : state === "done" ? "done" : "failed" + (entry && entry.error ? ": " + entry.error : ""); }
      });
      if (r.cancelled) prog.append(el("div", "mrow failed", "Stopped."));
      else if (r.failed) prog.append(el("div", "mrow failed", "Every part failed, so there is no summary. Check your API key and connection in Settings."));
      else {
        const md = J.mission.toMarkdown(r); showMission(md, r.brief);
        const l = pastMissions(); l.unshift({ date: new Date().toISOString().slice(0, 10), goal: goal.slice(0, 80), md, brief: r.brief || "" }); store.set("jarvis.missions", l.slice(0, 10)); renderPast();
        logActivity("Task finished", S.agent);
      }
    } catch (e) { prog.append(el("div", "mrow failed", "Task failed: " + (e && e.message ? e.message : e))); }
    finally { missionRunning = false; $("mStop").hidden = true; updateMissionCost(); }
  }
  $("missionBtn").onclick = () => {
    if (S.privateChat) { add("sys", "Tasks are not available during a private chat."); return; }
    renderMissionSteps(); renderPast(); $("missionDlg").showModal();
  };
  $("mRun").onclick = runMission; $("mStop").onclick = () => { missionStop = true; $("mStop").hidden = true; };
  $("mClose").onclick = () => { missionStop = true; $("missionDlg").close(); };
  $("mCopy").onclick = async () => { try { await navigator.clipboard.writeText(missionBrief || missionResult || ""); $("mCopy").textContent = "Copied"; } catch (e) { $("mCopy").textContent = "Copy failed"; } setTimeout(() => { $("mCopy").textContent = "Copy final summary"; }, 1500); };
  $("mDownload").onclick = () => { const a = el("a"); a.href = URL.createObjectURL(new Blob([missionResult || ""], { type: "text/markdown" })); a.download = "task-summary.md"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };

