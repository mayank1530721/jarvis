// Workspace memory in the app: compaction of old chat into notes, Fresh start, /memo, and the recall tool's search.
// The app-*.js files form one program: they share a scope and load in the order listed in index.html.
"use strict";
  // ---------- workspace memory ----------
  const memoBusy = {};
  // Turns the old part of one agent's chat into notes. Returns true when history was shortened.
  async function compactMemory(id, all) {
    const h = hist(id); if (memoBusy[id] || S.privateChat) return false;
    const cut = all ? h.length : (J.memo.shouldCompact(h) ? J.memo.cutPoint(h) : 0);
    if (cut <= 0) return false;
    memoBusy[id] = true;
    try {
      const old = h.slice(0, cut), transcript = J.memo.digest(old), prev = J.memo.get(id);
      let notes = "";
      try {
        const c = cfgFor(id);
        if (c.key) { const msg = await J.model.call({ cfg: c, alt: null, system: "You write precise working notes for an assistant app. Never invent facts.", history: [{ role: "user", content: J.memo.mergePrompt(prev, transcript) }], tools: [], status: () => {}, onToken: () => {} }); notes = String((msg && msg.content) || "").trim(); }
      } catch (e) { notes = ""; }
      if (notes.length < 40) notes = (prev ? prev + "\n" : "") + "EARLIER CHAT (saved without a summary):\n" + J.memo.extractive(old);
      if (S.busy || h.length < cut || h[0] !== old[0]) return false;   // a request started meanwhile: try again after it
      J.memo.set(id, notes); J.memo.archive(id, old); h.splice(0, cut); saveHist(id);
      logActivity("Saved older " + agent(id).name + " chat as notes", id);
      return true;
    } finally { memoBusy[id] = false; }
  }
  async function freshStart() {
    const id = S.agent;
    if (S.busy) { add("sys", "Wait for the current answer to finish, then start fresh."); return; }
    if (!hist(id).length) { add("sys", "This workspace chat is already empty."); return; }
    add("sys", "Saving notes from this chat...");
    const ok = await compactMemory(id, true);
    renderHistory();
    add("sys", ok ? "Fresh start. The old chat is saved as notes that " + agent(id).name + " reads every time, and the exact old messages stay searchable. Type /memo to see the notes." : "Could not save the notes right now, so the chat was kept.");
  }
  function showMemo() {
    const id = S.agent, m = J.memo.get(id);
    add("sys", m ? agent(id).name + " memory notes:\n" + m : agent(id).name + " has no notes yet. They are written automatically once this chat gets long, or when you start fresh.");
  }
  $("khStudio") && ($("khStudio").onclick = () => showShorts());
