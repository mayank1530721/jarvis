// Agent switching, build mode, the council and slash commands.
// The app-*.js files form one program: they share a scope and load in the order listed in index.html.
"use strict";
  // ---------- agent switching ----------
  // These lines are scripted, not generated, so switching is instant, free, and works with no API key.
  function userSay(text) { add("me", text); hist().push({ role: "user", content: text }); saveHist(S.agent); renderVitals(); }
  function agentSay(id, text, maxMs) {
    hist(id).push({ role: "assistant", content: text }); saveHist(id);
    const bubble = S.agent === id ? add("ai", text) : null;
    renderVitals(); renderAgents(); renderPanels();
    return { bubble, spoken: say(text, id, maxMs) };
  }
  function clearPending() {
    if (S.pending && S.pending.row) S.pending.row.remove();
    S.pending = null;
  }
  function addConfirmButtons(bubble, a) {
    const row = el("div", "confirm"), go = el("button", "go", "Release " + a.name), no = el("button", "", "Stand down");
    go.type = no.type = "button";
    go.onclick = () => buttonAnswer({ type: "confirm" }, "Yes.");
    no.onclick = () => buttonAnswer({ type: "cancel" }, "No.");
    bubble.append(row); row.append(go, no);
    S.pending.row = row; log.scrollTop = log.scrollHeight;
  }
  async function buttonAnswer(intent, echo) {
    if (S.busy || S.switching || !S.pending) return;
    await runIntent(intent, echo);
  }

  async function handleSummon(id, task, fromTool) {
    const a = agent(id);
    if (id === S.agent) { agentSay(S.agent, J.pick(id === "jarvis" ? J.lines.alreadyHere : J.lines.alreadyOn)); return; }
    if (a.status !== "online") {
      const ready = J.AGENT_ORDER.filter(x => x !== "jarvis" && agent(x).status === "online").map(x => agent(x).name);
      agentSay("jarvis", a.name + " isn't online yet. " + a.role + " is on the roadmap, but nothing has been built for it." +
        (ready.length ? " " + ready.join(" and ") + (ready.length > 1 ? " are" : " is") + " available right now." : ""));
      return;
    }
    clearPending();
    S.last = id;
    S.pending = { agent: id, task: task || "" };
    // The user already gave the order ("tell ultron to code it"), so asking "are you sure?" first only gets in the way.
    if (task && !fromTool) { await confirmSummon(); return; }
    const line = J.pick(a.confirmLines && Math.random() < .6 ? a.confirmLines : J.lines.confirm).replace("{name}", a.name);
    // From the model's switch tool the line is shown but not written into the chat history, which must stay
    // "assistant tool call, then its tool result" with nothing in between.
    const r = fromTool ? { bubble: add("ai", line), spoken: say(line, "jarvis") } : agentSay("jarvis", line);
    S.pending.bubble = r.bubble;
    addConfirmButtons(r.bubble, a);
  }
  // A job given to a teammate ("tell ULTRON to build it") runs right here in JARVIS's screen: no room change, the answer comes back in this chat.
  async function delegateJob(id, job) {
    S.last = id;
    logActivity("JARVIS handed a job to " + agent(id).name, "jarvis");
    await send(J.jobFrom(job), id);
  }
  async function confirmSummon() {
    const p = S.pending; if (!p) return;
    clearPending();
    const a = agent(p.agent);
    if (p.task && S.agent === "jarvis" && !S.privateChat) { await delegateJob(p.agent, p.task); return; }
    logActivity("Releasing " + a.name, "jarvis");
    await agentSay("jarvis", J.pick(a.ackLines || ["Understood."]), 6000).spoken;
    if (p.task) S.carry = J.jobFrom(p.task);   // the job the user already gave goes to the agent as soon as it is released, without the hand-off words
    await switchAgent(p.agent);
  }
  async function returnToJarvis() {
    const from = agent();
    if (S.agent !== "jarvis") S.last = S.agent;
    logActivity(from.name + " stood down");
    await agentSay(S.agent, J.pick(from.exitLines || ["Standing down."]), 6000).spoken;
    await switchAgent("jarvis");
    const j = agent("jarvis");
    agentSay("jarvis", J.pick(j.welcomeBackFrom && Math.random() < .5 ? j.welcomeBackFrom : j.welcomeBack).replace("{from}", from.name));
  }
  async function switchAgent(id) {
    if (S.switching || id === S.agent) return;
    S.switching = true;
    if (rec) rec.stop();
    J.stopSpeaking(); S.speaking = false;
    const a = agent(id), warp = $("warp");
    warp.dataset.to = id; $("warpName").textContent = a.name;
    $("warpSub").textContent = id === "jarvis" ? "Returning to command" : (a.sub || a.role);
    warp.classList.add("on");
    await sleep(reduce ? 0 : 650);
    S.agent = id; document.body.dataset.agent = id;
    setState("idle");
    renderAll();
    await sleep(reduce ? 0 : 550);
    warp.classList.remove("on");
    S.switching = false;
    if (id !== "jarvis") agentSay(id, J.pick(hist(id).length && a.backLines ? a.backLines : a.greetings));
    $("box").focus();
  }

  async function runIntent(it, echo) {
    S.busy = true;
    try {
      if (echo) userSay(echo);
      if (it.type === "confirm") { if (it.task && S.pending) S.pending.task = it.task; await confirmSummon(); }
      else if (it.type === "cancel") { clearPending(); agentSay("jarvis", J.pick(J.lines.cancel)); }
      else if (it.type === "summon") await handleSummon(it.agent, it.task);
      else if (it.type === "return") await returnToJarvis();
    } finally {
      S.busy = false;
      if (!S.speaking) setState("idle");
    }
    if (S.carry) { const job = S.carry; S.carry = null; await send(job); }
  }
  // ---------- build: the team makes the real thing (VISION finds the facts, ULTRON builds, JARVIS hands it back) ----------
  let lastBuild = store.get("jarvis.lastBuild", null);
  function showBuild(b) {
    lastBuild = b || lastBuild; if (!lastBuild) { add("sys", "Nothing has been built yet. Say: build a website for <name or link>."); return; }
    $("bTitle").textContent = "Website ready" + (lastBuild.name ? ": " + lastBuild.name : "");
    const brk = J.build.fatal(lastBuild.html); $("bGit").disabled = brk.length > 0;
    $("bNote").textContent = brk.length ? "This page is NOT usable and cannot be saved: " + brk.join("; ") + ". Say \"build it again\"." : lastBuild.issues && lastBuild.issues.length ? "Heads up: ULTRON's self-check still sees " + lastBuild.issues.join("; ") + "." : "ULTRON's self-check passed.";
    $("bPreview").srcdoc = J.photos.inline(lastBuild.html);
    $("bSources").textContent = lastBuild.sources && lastBuild.sources.length ? "Facts came from: " + lastBuild.sources.join(", ") : lastBuild.skipped ? "Nothing real needed looking up, so real-world details are shown as clearly marked samples. Edit them before publishing." : "No web page could be read, so anything missing is shown as a clearly marked sample.";
    $("bMsg").textContent = ""; if (!$("buildDlg").open) $("buildDlg").showModal();
  }
  $("bClose").onclick = () => $("buildDlg").close();
  $("bOpen").onclick = () => { if (!lastBuild) return; const u = URL.createObjectURL(new Blob([J.photos.inline(lastBuild.html)], { type: "text/html" })); window.open(u, "_blank"); setTimeout(() => URL.revokeObjectURL(u), 60000); };
  $("bDownload").onclick = () => { if (!lastBuild) return; const a = el("a"); a.href = URL.createObjectURL(new Blob([J.photos.inline(lastBuild.html)], { type: "text/html" })); a.download = "index.html"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  $("bCopy").onclick = async () => { try { await navigator.clipboard.writeText(lastBuild ? lastBuild.html : ""); $("bMsg").textContent = "Code copied."; } catch (e) { $("bMsg").textContent = "Could not copy. Use Download instead."; } };
  $("bGit").onclick = async () => {
    if (!lastBuild) return;
    if (J.build.fatal(lastBuild.html).length) { $("bMsg").textContent = "This page is cut off or too short, so I will not put it on GitHub. Say \"build it again\"."; return; }
    if (!ghToken()) { $("bMsg").textContent = "Add a GitHub token in Settings first."; return; }
    let repo = prompt("Where should the site be saved?\n\nType a NEW name (for example my-cafe-site) to create a new private repository for it,\nor owner/name to add it to a repository you already have.", String(store.get("jarvis.siteRepo", "") || J.build.slug(lastBuild.name)));
    if (!repo || !repo.trim()) return;
    repo = repo.trim();
    let brandNew = false, wantPublic = false;
    try {
      if (!repo.includes("/")) {   // just a name: make a new repository for it
        wantPublic = confirm("Make this repository PUBLIC?\n\nOK = public, so GitHub Pages can publish the site free at a real link.\nCancel = private (nobody can see it, and it cannot be published free).");
        if (!(await askChange("Create a NEW " + (wantPublic ? "PUBLIC" : "private") + " repository:\n" + repo + "\n\nIt starts with a README. The website is then added straight onto its main branch." + (wantPublic ? " Then GitHub Pages is turned on and the link is checked." : "")))) { $("bMsg").textContent = "Cancelled. Nothing was created."; return; }
        const made = await J.github.createRepo(ghToken(), { name: repo, description: "Website for " + (lastBuild.name || "my project"), isPrivate: !wantPublic });
        repo = made.name; brandNew = true;
      }
      store.set("jarvis.siteRepo", repo);
      const p = await J.github.plan(ghToken(), { repo, message: "Add website: " + (lastBuild.name || "site"), branch: "site-" + J.build.slug(lastBuild.name), files: [{ path: (brandNew ? "" : J.build.slug(lastBuild.name) + "/") + "index.html", content: lastBuild.html }].concat(J.photos.filesFor(lastBuild.html, brandNew ? "" : J.build.slug(lastBuild.name) + "/")), prTitle: "Add website: " + (lastBuild.name || "site") });
      if (!(await askChange(J.github.describe(p)))) { $("bMsg").textContent = "Cancelled. Nothing was saved."; return; }
      const res = await J.github.apply(ghToken(), p);
      if (brandNew) markMade(repo); rememberWork(repo, "the " + (lastBuild.name || "website") + " site"); recordChange(res);
      if (brandNew && wantPublic && !res.pr) {
        $("bMsg").textContent = "Saved. Turning on GitHub Pages and checking the link (up to two minutes)...";
        const pub = await J.github.publish(ghToken(), repo, { onTry: n => { $("bMsg").textContent = "Waiting for GitHub to publish... (" + n + ")"; } });
        if (pub.live && lastBuild.leadId) { try { J.leads.update(lastBuild.leadId, { sample: pub.url }); } catch (e) { /* lead was removed */ } }
        $("bMsg").textContent = pub.live ? "Live and confirmed: " + pub.url : "Saved, and Pages is on, but " + pub.url + " does not load yet (" + pub.why + "). It can take a few more minutes; try the link again shortly.";
        return;
      }
      $("bMsg").textContent = res.pr ? "Saved as a pull request: " + res.url + ". Merge it, then turn on GitHub Pages for the repository to publish it free." : "Saved on the main branch: " + res.url + ". To publish it free, open the repository on GitHub, go to Settings, then Pages, and choose the main branch.";
    } catch (e) { $("bMsg").textContent = "Could not save: " + e.message; }
  };
  function renderPhotos() {
    const box = $("phList"); box.innerHTML = "";
    const l = J.photos.list();
    if (!l.length) { box.appendChild(el("small", "", "No photos yet.")); return; }
    for (const p of l) {
      const c = el("div"); c.style.cssText = "display:flex;flex-direction:column;gap:4px";
      const im = el("img"); im.src = "data:image/jpeg;base64," + p.b64; im.alt = p.label; im.style.cssText = "width:100%;height:90px;object-fit:cover;border-radius:6px";
      const inp = el("input"); inp.value = p.label; inp.title = "What this picture shows"; inp.onchange = () => J.photos.setLabel(p.file, inp.value);
      const rm = el("button", "", "Remove"); rm.type = "button"; rm.onclick = () => { J.photos.remove(p.file); renderPhotos(); };
      c.append(im, inp, rm); box.appendChild(c);
    }
  }
  function showPhotos() { $("phMsg").textContent = ""; renderPhotos(); $("photosDlg").showModal(); }
  $("phFile").onchange = async e => {
    const msgs = [];
    for (const f of Array.from(e.target.files || [])) { try { await J.photos.add(f); } catch (err) { msgs.push(err.message); } }
    e.target.value = ""; $("phMsg").textContent = msgs.join(" "); renderPhotos();
  };
  $("phClose").onclick = () => $("photosDlg").close();
  $("bPhotos").onclick = showPhotos;
  async function runBuild(goal, leadId) {
    if (S.privateChat) { add("sys", "Building is not available during a private chat."); return; }
    const missing = ["vision", "ultron"].filter(id => agent(id).status !== "online" || !cfgFor(id).key);
    if (missing.length) { add("sys", "I need " + missing.map(id => agent(id).name).join(" and ") + " ready with an API key first. Open Settings."); return; }
    S.busy = true; S.query = goal; setState("thinking"); add("me", goal);
    const step = (who, text) => { add("sys", who + ": " + text); logActivity(who + " " + text, S.agent); };
    try {
      if (J.build.needsResearch(goal)) step("JARVIS \u2192 VISION", "find the real details for \"" + (J.build.subjectOf(goal) || goal).slice(0, 80) + "\".");
      else step("JARVIS \u2192 ULTRON", "there is nothing to look up for this one, so I am giving you the job directly.");
      const f = await J.build.gatherFacts({ goal, search: q => J.build.webSearch(q), read: u => J.build.readUrl(u),
        ask: (rules, msg) => agentAsk("vision", rules, msg), onStep: t => step("VISION", t) });
      if (!f.skipped) step("VISION \u2192 ULTRON", f.foundWeb ? "found details on " + f.sources.length + " page(s); here they are." : "could not read the web for this one. Anything missing will be a clearly marked sample.");
      step("ULTRON", "building the website now. This can take a minute.");
      const r = await J.build.buildSite({ goal, facts: f.facts, photos: J.photos ? J.photos.forPrompt() : "", photoFiles: J.photos ? J.photos.list().map(p => "images/" + p.file) : [], ask: (sys, msg) => agentAsk("ultron", sys, msg, { reasoning: "medium", maxTokens: 8000, timeout: 90000 }), onStep: t => step("ULTRON", t) });
      if (!r.html) { add("ai", "ULTRON could not produce a usable website this time. Say \"build it again\" or give me the cafe's link or menu text and I will try again."); }
      else {
        let name = ((/^\s*NAME:\s*(.+)$/im.exec(f.facts) || [])[1] || "").replace(/\*+/g, "").slice(0, 60).trim();
        if (!name || /^(not found|none|unknown|n\/a|-)/i.test(name)) name = f.subject || "your site";
        const b = { leadId: leadId || "", name, goal: goal.slice(0, 200), html: r.html, issues: r.issues, broken: r.broken || [], sources: f.sources, skipped: !!f.skipped, date: new Date().toISOString().slice(0, 10) };
        store.set("jarvis.lastBuild", b);
        step("ULTRON \u2192 JARVIS", "the website is built (" + Math.round(r.html.length / 1024) + " KB" + (r.repaired ? ", fixed after his own check" : "") + ").");
        const out = "Done, " + (cfg().name || "Boss") + ". The website for " + name + " is built" + (f.foundWeb ? " from the real details VISION found." : f.skipped ? ", with marked sample content where real details would go." : ", but VISION could not find pages clearly about it" + (f.skippedPages ? " (" + f.skippedPages + " it read were about something else)" : "") + ", so anything missing is a marked sample. Send me the cafe's link or paste its menu text and I'll rebuild it with the real details.") + " Opening the preview now. Say /preview to open it again.";
        add("ai", out); say(out, "jarvis");
        const h = hist("jarvis"); h.push({ role: "user", content: goal }, { role: "assistant", content: out }); saveHist("jarvis");
        showBuild(b);
      }
    } catch (e) { add("sys", "The build stopped: " + e.message); }
    finally { S.busy = false; renderAgents(); if (!S.speaking) setState("idle"); }
  }

  // ---------- council: agents really talk to each other ----------
  // JARVIS runs the turns himself, in a fixed order, so it does not depend on a model choosing to call a tool.
  // Each agent reads everything said so far and replies in their own voice; then JARVIS sums up.
  const COUNCIL_RE = /^\s*(?:\/(?:council|huddle|roundtable)\b|(?:council|huddle|roundtable)\s*:)\s*(.*)$/is;
  async function runCouncil(topic, rounds) {
    if (S.privateChat) { add("sys", "The council is not available during a private chat."); return; }
    topic = String(topic || "").trim();
    if (!topic) { add("sys", "Tell me what the council should discuss, for example: council should we make a Roblox obby or a tycoon first?"); return; }
    const seats = ["ultron", "khonshu", "vision", "friday"].filter(x => agent(x).status === "online" && cfgFor(x).key);
    if (seats.length < 2) { add("sys", "The council needs at least two agents with a working AI key."); return; }
    S.busy = true; S.query = topic; setState("thinking");
    add("me", "council: " + topic);
    const said = [];
    const transcript = () => said.length ? said.map(s => s.name + ": " + s.text).join("\n\n") : "(nobody has spoken yet)";
    try {
      for (let r = 0; r < rounds; r++) {
        for (const id of seats) {
          const a = agent(id);
          const note = add("sys", a.name + " is thinking...");
          const sys = J.prefs.get(id).persona + "\n" + J.STYLE + "\nYou are in a council meeting with " + seats.filter(x => x !== id).map(x => agent(x).name).join(", ") + ", called by JARVIS for the user. " +
            (r === 0 ? "Give your view on the topic from your own specialty." : "Round " + (r + 1) + ": react to what the others said. Name who you agree or disagree with and why, and move toward a decision.") +
            " Plain text, under 90 words, in your own voice. No tools, no formal verdict block. Never claim anyone said something they did not say.";
          try {
            const msg = await J.model.call({ cfg: cfgFor(id), alt: altFor(id), system: sys, tools: [], status: () => {}, history: [{ role: "user", content: "Topic: " + topic + "\n\nSo far:\n" + transcript() }] });
            const text = String(msg.content || "").trim() || "(no answer)";
            note.remove(); add("sys", a.name + ": " + text); said.push({ name: a.name, text }); logActivity(a.name + " spoke in the council", id);
          } catch (e) { note.remove(); add("sys", a.name + " could not answer: " + e.message); }
        }
      }
      if (said.length) {
        const wrap = add("sys", "JARVIS is summing up...");
        try {
          const msg = await J.model.call({ cfg: cfgFor("jarvis"), alt: altFor("jarvis"), tools: [], status: () => {},
            system: J.prefs.get("jarvis").persona + "\n" + J.STYLE + "\nThe council just met. Sum up for the user in under 100 words: where they agree, where they split, and what you recommend doing next. Only use what was actually said.",
            history: [{ role: "user", content: "Topic: " + topic + "\n\n" + transcript() }] });
          wrap.remove();
          const out = String(msg.content || "").trim();
          if (out) { add("ai", out); say(out, "jarvis"); const h = hist(S.agent); h.push({ role: "user", content: "[Council on: " + topic + "]\n" + transcript() }, { role: "assistant", content: out }); saveHist(S.agent); }
        } catch (e) { wrap.remove(); add("sys", "JARVIS could not sum up: " + e.message); }
      }
    } finally { S.busy = false; renderAgents(); if (!S.speaking) setState("idle"); }
  }
  const TASK_RE = /^\s*\/task\b[\s:,-]*(.*)$/is;
  async function handleCommand(text) {
    if (/^\s*\/preview\b/i.test(text)) { showBuild(); return true; }
    if (/^\s*(\/photos|(add|upload|manage|show) (my |the |some )?(photos|pictures))\W*$/i.test(text)) { showPhotos(); return true; }
    const hunt = /^\s*\/hunt\s+(.+)$/is.exec(text) || (S.agent === "jarvis" && /\b(find|search|look for|hunt for|get me|search for)\b[^.?!]{0,50}\b(cafes?|caf\u00e9s?|coffee shops?|restaurants?)\b/i.test(text) ? [0, text] : null);
    if (hunt) { runHunt(hunt[1]); return true; }
    if (/^\s*(\/offer|(edit|open|show|set|update) (my |the )?(offer|offer sheet|prices|price list))\W*$/i.test(text)) { showOffer(); return true; }
    if (J.daily.isAsk(text)) { add("me", text); showBriefing(true); return true; }
    if (/^\s*(\/studio|(open|show) (me )?(the )?(shorts |video )?studio)\W*$/i.test(text)) { showShorts(); return true; }
    if (/^\s*(\/fresh|fresh start|start fresh)\W*$/i.test(text)) { await freshStart(); return true; }
    if (/^\s*(\/memo|show (me )?(the )?(memory )?notes)\W*$/i.test(text)) { showMemo(); return true; }
    if (/^\s*\/progress\s*$/i.test(text)) { showProgress(); return true; }
    if (/^\s*(\/nfc|(make|build|create) (an? )?(nfc|qr|tap) (card )?page)\W*$/i.test(text)) { openNfc(null); return true; }
    if (/^\s*(\/leads|(show|open) (me )?(the |my )?(leads|cafes|leads list))\W*$/i.test(text)) { showLeads("all"); return true; }
    if (/^\s*(\/batch|(show|open|give me) (me )?(the |my )?(today'?s |daily )?(batch|messages to send))\W*$/i.test(text)) { showLeads("batch"); return true; }
    if (/^\s*(\/history|show (me )?(the )?(history|changes))\W*$/i.test(text)) { showHistory(); return true; }
    if (/^\s*(\/undo|undo( that| it| this| the last( change)?| last change| the change)?)\W*$/i.test(text)) { await undoLatest(); return true; }
    const bm = /^\s*\/build\b[\s:,-]*(.*)$/is.exec(text);
    if (bm) { if (bm[1].trim()) await runBuild("build a website for " + bm[1].trim()); else add("sys", "Say /build and then the name or link, for example: /build Blue Door Cafe in Pune"); return true; }
    if (S.agent === "jarvis" && !S.privateChat && J.build.looksLikeBuild(text)) { await runBuild(text); return true; }
    const tm = TASK_RE.exec(text);
    if (tm) {
      if (S.privateChat) { add("sys", "Tasks are not available during a private chat."); return true; }
      $("missionBtn").click();
      if (tm[1].trim()) { $("mGoal").value = tm[1].trim(); runMission(); } else $("mGoal").focus();
      return true;
    }
    const cm = COUNCIL_RE.exec(text);
    if (cm) { await runCouncil(cm[1], /\b(debate|rounds?|long)\b/i.test(text) ? 3 : 2); return true; }
    const it = J.parseIntent(text, { pending: S.pending ? S.pending.agent : null, active: S.agent, last: S.last });
    if (!it) return false;
    if (it.type === "cancel" && it.passthrough) { clearPending(); return false; }
    await runIntent(it, text);
    return true;
  }
  // From the Agents panel/dialog. From another agent, go back through JARVIS first.
  async function requestSummon(id) {
    if (S.busy || S.switching) { add("sys", "One moment, still working on the last request."); return; }
    if (id === S.agent) return;
    if (S.agent !== "jarvis") {
      S.busy = true; try { await returnToJarvis(); } finally { S.busy = false; }
      if (id === "jarvis") return;
    }
    S.busy = true;
    try { await handleSummon(id); } finally { S.busy = false; }
  }

