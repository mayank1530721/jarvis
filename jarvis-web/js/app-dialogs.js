// Memory, agents and project dialogs.
// The app-*.js files form one program: they share a scope and load in the order listed in index.html.
"use strict";
  // ---------- memory, agents and project dialogs ----------
  function renderSummaries() {
    const box = $("mSums"); box.innerHTML = ""; let any = false;
    for (const id of J.AGENT_ORDER) {
      const t = store.get("jarvis.summary." + id, ""); if (!t) continue; any = true;
      const row = el("div", "sumrow"), b = el("button", "", "Clear"); b.type = "button";
      b.onclick = () => { store.set("jarvis.summary." + id, ""); renderSummaries(); };
      row.append(el("b", "", agent(id).name), b, el("pre", "", t)); box.append(row);
    }
    if (!any) box.append(el("small", "", "Nothing yet. When a chat passes about 48 messages, the oldest part is folded into notes here instead of being lost."));
  }
  const openMemory = () => { $("mText").value = S.memories.join("\n"); renderSummaries(); $("memory").showModal(); };
  $("mExport").onclick = () => {
    const data = { app: "jarvis", exported: new Date().toISOString(), memories: $("mText").value.split("\n").map(s => s.trim()).filter(Boolean),
      summaries: Object.fromEntries(J.AGENT_ORDER.map(id => [id, store.get("jarvis.summary." + id, "")]).filter(x => x[1])) };
    const a = el("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })); a.download = "jarvis-memory.json"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  $("mImport").onchange = async ev => {
    const f = ev.target.files[0]; ev.target.value = ""; if (!f) return;
    try {
      const raw = await f.text(); let lines;
      try { const j = JSON.parse(raw); lines = Array.isArray(j) ? j : j.memories; } catch (e) { lines = raw.split("\n"); }
      const cur = $("mText").value.split("\n").map(s => s.trim()).filter(Boolean);
      const r = J.memory.merge(cur, (lines || []).map(String));
      $("mText").value = r.facts.join("\n");
      $("mMsg").textContent = "Added " + r.added + " new facts, skipped " + r.skipped + " duplicates or empty lines. Press Save to keep them.";
    } catch (e) { $("mMsg").textContent = "Could not read that file."; }
  };
  $("memBtn").onclick = openMemory;
  $("mCancel").onclick = () => $("memory").close();
  $("mSave").onclick = () => {
    S.memories = $("mText").value.split("\n").map(s => s.trim()).filter(Boolean);
    store.set("jarvis.memories", S.memories); $("memory").close(); renderVitals();
  };
  $("agentsBtn").onclick = () => { renderAgents(); $("agentsDlg").showModal(); };
  $("agentsClose").onclick = () => $("agentsDlg").close();

  let editingProject = null;
  function openProject(p) {
    editingProject = p;
    $("projTitle").textContent = p ? "Edit project" : "New project";
    $("pName").value = p ? p.name : ""; $("pNotes").value = p ? p.notes : "";
    $("pDelete").style.display = p ? "" : "none";
    $("projDlg").showModal(); $("pName").focus();
  }
  $("projNew").onclick = () => openProject(null);
  $("projEdit").onclick = () => { if (activeProject()) openProject(activeProject()); };
  $("pCancel").onclick = () => $("projDlg").close();
  $("pSave").onclick = () => {
    const name = $("pName").value.trim() || "Untitled", notes = $("pNotes").value.trim().slice(0, 4000);
    if (editingProject) { editingProject.name = name; editingProject.notes = notes; }
    else {
      const p = { id: "p" + Date.now().toString(36), name, notes };
      projects.push(p); activeProjectId = p.id; store.set("jarvis.activeProject", p.id);
    }
    store.set("jarvis.projects", projects);
    $("projDlg").close(); renderProjects(); renderVitals();
  };
  $("pDelete").onclick = () => {
    if (!editingProject || !confirm("Delete project \"" + editingProject.name + "\"?")) return;
    projects = projects.filter(p => p !== editingProject);
    if (activeProjectId === editingProject.id) { activeProjectId = null; store.set("jarvis.activeProject", null); }
    store.set("jarvis.projects", projects);
    $("projDlg").close(); renderProjects(); renderVitals();
  };

