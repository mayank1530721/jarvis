// Side panels, quick-action chips, copy buttons and the clock.
// The app-*.js files form one program: they share a scope and load in the order listed in index.html.
"use strict";
  // ---------- side panels (real data only) ----------
  function fillRows(box, rows) {
    if (!box) return;
    box.innerHTML = "";
    for (const [k, v, cls] of rows) { const r = el("div", "row2"); r.append(el("span", "k", k), el("span", "v " + (cls || ""), v)); box.append(r); }
  }
  function linkState() {
    const c = cfgFor(S.agent), local = /localhost|127\.0\.0\.1/.test(c.base);
    if (!c.key) return { text: "NO KEY", warn: true };
    if (!navigator.onLine && !local) return { text: "OFFLINE", warn: true };
    return { text: "READY", warn: false };
  }
  function renderVitals() {
    const c = cfgFor(S.agent), l = linkState();
    const link = [l.warn ? l.text.charAt(0) + l.text.slice(1).toLowerCase() : "Key set", l.warn ? "warn" : "ok"];
    const proj = activeProject();
    fillRows($("vitalsU"), [
      ["Agent", "ULTRON"], ["Brain", cfgFor("ultron").model], ["Link", link[0], link[1]],
      ["Voice out", S.speakOn ? "On" : "Off", S.speakOn ? "ok" : ""],
      ["Messages", String(userCount("ultron"))], ["Project", proj ? proj.name : "None", proj ? "ok" : ""]
    ]);
    const dd = J.council.latest(hist("khonshu"));
    fillRows($("vitalsD"), [
      ["Agent", "KHONSHU"], ["Brain", cfgFor("khonshu").model], ["Link", link[0], link[1]],
      ["Voice out", S.speakOn ? "On" : "Off", S.speakOn ? "ok" : ""],
      ["Messages", String(userCount("khonshu"))], ["Verdicts", String(dd.count)]
    ]);
    fillRows($("vitalsV"), [
      ["Agent", "VISION"], ["Brain", cfgFor("vision").model], ["Link", link[0], link[1]],
      ["Voice out", S.speakOn ? "On" : "Off", S.speakOn ? "ok" : ""],
      ["Messages", String(userCount("vision"))], ["Sources", String(sources.length)]
    ]);
    $("hudLink").textContent = l.warn ? l.text : "KEY SET";
    $("hudModel").textContent = c.model.length > 18 ? c.model.slice(0, 17) + "…" : c.model;
    const chip = $("sysChip"); chip.textContent = l.text; chip.dataset.s = l.warn ? "warn" : "ok";
  }
  function renderActivity() {
    for (const box of document.querySelectorAll('[data-render="activity"]')) {
      box.innerHTML = "";
      if (!activityLog.length) { box.append(el("div", "empty", "No activity yet.")); continue; }
      for (const a of activityLog) {
        const r = el("div", "li");
        r.append(el("span", "t", a.t), el("span", "tag", agent(a.agent).name.slice(0, 3)), document.createTextNode(a.text));
        box.append(r);
      }
    }
  }
  function logActivity(text, id) {
    activityLog.unshift({ t: clock24(new Date()), text, agent: id || S.agent });
    if (activityLog.length > 20) activityLog.pop();
    renderActivity();
  }
  function renderTimers() {
    const box = $("timers"); box.innerHTML = "";
    if (!timersList.length) { box.append(el("div", "empty", "No active timers.")); return; }
    const now = Date.now();
    for (const t of timersList) {
      const left = Math.max(0, Math.ceil((t.end - now) / 1000));
      const r = el("div", "row2");
      r.append(el("span", "k", t.label || "Timer"), el("span", "v", String(Math.floor(left / 60)).padStart(2, "0") + ":" + String(left % 60).padStart(2, "0")));
      box.append(r);
    }
  }

  // JARVIS's view of the whole ecosystem: who is built, who is active, how much each has been used.
  function renderAgents() {
    for (const box of [document.querySelector('[data-render="agents"]'), $("agentListDlg")]) {
      if (!box) continue;
      box.innerHTML = "";
      for (const id of J.AGENT_ORDER) {
        const a = agent(id), online = a.status === "online";
        const row = el("div", "agent-row" + (online ? "" : " planned"));
        row.style.setProperty("--ar", a.swatch);
        const meta = el("div", "ameta");
        meta.append(el("div", "aname", a.name), el("div", "arole", online ? (a.short || a.role) + " · " + userCount(id) + " msg" : a.role + " · planned"));
        row.append(el("span", "adot"), meta);
        if (id === S.agent) row.append(el("span", "atag", "Active"));
        else if (online) {
          const b = el("button", "asum", id === "jarvis" ? "Return" : "Summon"); b.type = "button";
          b.onclick = () => { if ($("agentsDlg").open) $("agentsDlg").close(); requestSummon(id); };
          row.append(b);
        } else row.append(el("span", "atag dim", "Planned"));
        box.append(row);
      }
    }
  }
  function renderProjects() {
    const box = $("projList"); box.innerHTML = "";
    if (!projects.length) box.append(el("div", "empty", "No projects yet. Add one so ULTRON knows what you are building."));
    for (const p of projects) {
      const r = el("div", "proj" + (p.id === activeProjectId ? " on" : ""));
      r.append(el("span", "pn", p.name), el("span", "pm", p.id === activeProjectId ? "Active" : ""));
      r.onclick = () => { activeProjectId = p.id; store.set("jarvis.activeProject", p.id); renderProjects(); renderVitals(); logActivity("Active project: " + p.name, "ultron"); };
      box.append(r);
    }
    $("projEdit").style.display = activeProject() ? "" : "none";
  }
  function renderCode() {
    const box = $("codeList"); box.innerHTML = "";
    const blocks = J.extractCodeBlocks(hist("ultron"), 30);
    if (!blocks.length) { box.append(el("div", "empty", "Code ULTRON writes will collect here.")); return; }
    for (const b of blocks) {
      const row = el("div", "cb"), top = el("div", "cb-top"), copy = el("button", "mini", "Copy"); copy.type = "button";
      copy.onclick = () => copyText(b.code, copy);
      top.append(el("span", "cb-lang", b.lang || "code"), copy);
      row.append(top, el("div", "cb-pre", (b.code.split("\n").find(l => l.trim()) || "").trim()));
      box.append(row);
    }
  }
  const LENSES = [
    ["steven", "STEVEN", "The CFO", "money, ROI, hidden costs", "#ffcf6b"],
    ["marc", "MARC", "The mercenary", "feasibility, what breaks first", "#ff7a7a"],
    ["jake", "JAKE", "The realist", "market, adoption, will anyone care", "#7ec8ff"]
  ];
  // KHONSHU's panels, read straight from the council's own replies; empty when the format was not followed.
  function renderCouncil() {
    const L = J.council.latest(hist("khonshu")), v = L.verdict;
    const box = $("councilList"); box.innerHTML = "";
    for (const [key, name, role, lens, color] of LENSES) {
      const r = el("div", "alter-row"), n = el("div", "alter-name", name); n.style.color = color;
      r.append(n, el("div", "alter-lens", role + " \u00b7 " + lens), el("div", "alter-said", L.alters[key] || "Waiting for a plan."));
      box.append(r);
    }
    const vb = $("verdictBox"); vb.innerHTML = "";
    if (!v) vb.append(el("div", "empty", "No verdict yet. Ask Khonshu for a ruling when you are ready."));
    else {
      vb.append(el("div", "vbadge " + v.verdict.toLowerCase(), v.verdict));
      if (v.conditions.length) { vb.append(el("div", "vsub", "Conditions")); v.conditions.forEach(c => vb.append(el("div", "vtext", "\u2022 " + c))); }
      if (v.next) { vb.append(el("div", "vsub", "Cheapest test")); vb.append(el("div", "vtext", v.next)); }
    }
    const rl = $("riskList"); rl.innerHTML = "";
    if (!v || !v.risks.length) rl.append(el("div", "empty", "No risks logged yet."));
    else {
      const order = { HIGH: 0, MED: 1, LOW: 2 };
      v.risks.slice().sort((a, b) => order[a.level] - order[b.level]).forEach(r => {
        const row = el("div", "risk");
        row.append(el("span", "chip " + r.level.toLowerCase(), r.level), document.createTextNode(r.text));
        if (r.fix) row.append(el("span", "fix", "Fix: " + r.fix));
        rl.append(row);
      });
    }
  }
  // VISION's source log: every page he actually read this session, newest first, so claims can be checked.
  const sources = [];
  function addSource(title, url) {
    const i = sources.findIndex(x => x.url === url); if (i >= 0) sources.splice(i, 1);
    sources.unshift({ title, url, t: clock24(new Date()) });
    if (sources.length > 15) sources.pop();
    renderSources();
  }
  function renderSources() {
    const box = $("sourceList"); if (!box) return;
    box.innerHTML = "";
    if (!sources.length) { box.append(el("div", "empty", "Nothing read yet. Pages VISION reads appear here with their links.")); return; }
    for (const s of sources) {
      const r = el("div", "li"), a = el("a", "", s.title);
      a.href = s.url; a.target = "_blank"; a.rel = "noopener noreferrer";
      r.append(el("span", "t", s.t), a); box.append(r);
    }
  }
  function renderPanels() { renderCode(); renderCouncil(); renderSources(); }
  // Title, subtitle, placeholder and HUD text that belong to the active agent.
  function renderChrome() {
    const a = agent();
    $("agentTitle").textContent = a.name; $("agentSub").textContent = a.sub;
    $("hudL").textContent = a.hudL; $("hudR").textContent = a.hudR;
    $("box").placeholder = a.placeholder; document.title = a.name;
  }
  // ---------- quick actions, copy, shortcuts ----------
  // A chip ending in "..." only fills the box so you can finish the sentence; the others send straight away.
  const CHIPS = {
    jarvis: ["What can you do?", "Build a website for ...", "Set a timer for 10 minutes", "Remember that ...", "Get ULTRON", "Get FRIDAY"],
    ultron: ["Review my repo for bugs ...", "Build ...", "Fix this error: ...", "Explain how this works: ...", "Look in my workspace folder", "Stand down"],
    friday: ["What is on my plate today?", "Show my clips and caption them", "Draft a post about ...", "Stand down"],
    khonshu: ["Poke holes in this plan: ...", "Is this worth my time? ...", "Stand down"],
    vision: ["Find a long video about ... and make clips", "Look up ...", "Stand down"]
  };
  function renderChips() {
    const box = $("chips"); box.innerHTML = "";
    if (S.privateChat) return;
    for (const text of CHIPS[S.agent] || []) {
      const fill = /\.\.\.$/.test(text);
      const b = el("button", fill ? "fill" : "", text.replace(/\s*\.\.\.$/, "").replace(/:\s*$/, "")); b.type = "button";
      b.title = fill ? "Fills the box so you can finish the sentence" : "Sends right away";
      b.onclick = () => {
        const input = $("box");
        if (/\.\.\.$|: \.\.\.$/.test(text) || text.endsWith("...")) { input.value = text.replace(/\.\.\.$/, "").replace(/\s*$/, " "); input.focus(); }
        else { input.value = text; $("form").requestSubmit(); }
      };
      box.appendChild(b);
    }
  }
  function addCopy(msgEl) {
    if (msgEl.querySelector(".copy") || !/\b(ai|me)\b/.test(msgEl.className)) return;
    const b = el("button", "copy", "Copy"); b.type = "button"; b.title = "Copy this message";
    b.onclick = async e => {
      e.stopPropagation();
      const clone = msgEl.cloneNode(true); clone.querySelectorAll(".copy").forEach(x => x.remove());
      try { await navigator.clipboard.writeText(clone.innerText.trim()); b.textContent = "Copied"; } catch (err) { b.textContent = "Press Ctrl+C"; }
      setTimeout(() => { b.textContent = "Copy"; }, 1400);
    };
    msgEl.appendChild(b);
  }
  new MutationObserver(list => { for (const m of list) m.addedNodes.forEach(n => { if (n.nodeType === 1 && n.classList.contains("msg")) { if (n.classList.contains("ai")) { /* copy is added once the reply is done */ } else addCopy(n); } }); }).observe(log, { childList: true });
  const toBottom = $("toBottom");
  log.addEventListener("scroll", () => { toBottom.hidden = log.scrollHeight - log.scrollTop - log.clientHeight < 80; });
  toBottom.onclick = () => { log.scrollTo({ top: log.scrollHeight, behavior: "smooth" }); toBottom.hidden = true; };
  document.addEventListener("keydown", e => {
    const t = e.target, typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
    if (e.key === "/" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && !document.querySelector("dialog[open]")) { e.preventDefault(); $("box").focus(); }
    else if (e.key === "Escape" && t === $("box")) $("box").blur();
  });
  function renderAll() { renderChips(); renderChrome(); renderVitals(); renderTasks(); renderActivity(); renderTimers(); renderAgents(); renderProjects(); renderPanels(); renderHistory(); }

  const jarvisBoot = Date.now();
  function tickClock() {
    $("clock").textContent = clock24(new Date());
    const e = Math.floor((Date.now() - jarvisBoot) / 1000), p = n => String(n).padStart(2, "0");
    $("hudUptime").textContent = p(Math.floor(e / 3600)) + ":" + p(Math.floor((e % 3600) / 60)) + ":" + p(e % 60);
    renderTimers();
  }
  setInterval(tickClock, 500);
  window.addEventListener("online", renderVitals); window.addEventListener("offline", renderVitals);


  // Suggestion cards: put the starter text in the chat box so the user only has to finish the sentence.
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-fill]"); if (!b) return;
    const box = $("box"); if (!box) return; box.value = b.getAttribute("data-fill"); box.focus(); box.setSelectionRange(box.value.length, box.value.length);
  });
