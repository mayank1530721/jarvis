// Reads cafe replies from Uplika, hands each one to FRIDAY, and sends her checked answers back (one tap, or automatically if you turn that on).
// Only conversations with a cafe on the leads list are touched: your other DMs are never read by the agents or answered.
// The app-*.js files form one program: they share a scope and load in the order listed in index.html.
"use strict";
  // ---------- inbox ----------
  const inboxOn = () => !!store.get("jarvis.inboxWatch", false);
  const autoSendOn = () => !!store.get("jarvis.autoSend", false);
  const dailyCap = () => Math.max(1, Math.min(100, +store.get("jarvis.dailyCap", 20) || 20));
  let inboxTimer = null, inboxBusy = false;
  function sentToday() { const t = Date.now() - 864e5; return (store.get("jarvis.sendLog", []) || []).filter(x => x > t); }
  const noteSent = () => store.set("jarvis.sendLog", sentToday().concat(Date.now()).slice(-200));
  function inboxMsg(t) { const m = $("inboxMsg"); if (m) m.textContent = t; }

  // One check: find new replies from cafes on the list and give each to FRIDAY.
  async function checkInbox(manual) {
    if (inboxBusy) return; inboxBusy = true;
    try {
      const key = uplikaKey(); if (!key) { inboxMsg("Add your Uplika API key in Settings first."); return; }
      const convs = (await J.uplika.conversations(key)).slice(0, 30), other = [];
      let n = 0;
      for (const c of convs) {
        let full = null, h = J.uplika.contactHandle(c);
        if (!h) { full = await J.uplika.conversation(key, c.id); h = J.uplika.contactHandle(full); }   // the list may not carry the contact
        const lead = J.leads.byHandle(h);
        if (!lead) { other.push(c); continue; }
        if (lead.status === "dead" || lead.status === "sold") continue;
        if (!full) full = await J.uplika.conversation(key, c.id);
        const inc = J.uplika.incoming(full);
        if (!inc) { if (manual) inboxMsg("Found a conversation with " + lead.name + " but could not read its messages. Tell Claude; the message format may differ from the docs."); continue; }
        if (lead.seen === inc.id) continue;
        if (S.busy) { inboxMsg("Jarvis is busy; I will look again shortly."); return; }
        J.leads.update(lead.id, { convId: c.id, seen: inc.id, reply: inc.text, status: "replied", draft: "", needs: "", act: "" });
        logActivity("New reply from " + lead.name, S.agent); n++;
        add("sys", lead.name + " replied on Instagram: \u201c" + inc.text.slice(0, 200) + "\u201d. FRIDAY is looking at it.");
        await send("The cafe " + lead.name + " (lead id " + lead.id + ") wrote to us on Instagram: \"" + inc.text.slice(0, 600) + "\". Start with reply_triage and follow what it says.", "friday");
      }
      inboxMsg((n ? n + " new repl" + (n > 1 ? "ies" : "y") + " handled. " : "No new replies from cafes on your list. ") + (other.length ? other.length + " other unread conversation(s) were ignored because they are not on your leads list." : "") + " Checked " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) + ".");
      if ($("leadsDlg").open) renderLeads();
    } catch (e) { inboxMsg(e.message); } finally { inboxBusy = false; }
  }
  function startInboxTimer() { clearInterval(inboxTimer); inboxTimer = null; if (inboxOn()) inboxTimer = setInterval(() => checkInbox(false), 5 * 60 * 1000); }

  // Send the lead's saved draft through Uplika. how: "tap" (you pressed it) or "auto".
  async function sendReply(lead, how) {
    const key = uplikaKey(); if (!key) return "No Uplika API key.";
    if (!lead.convId || !lead.draft) return "There is no draft or conversation to send.";
    if (how === "auto" && !(S.passedDrafts || []).includes(String(lead.draft).trim())) return "Not sent: this exact text has not passed the safety check.";
    if (sentToday().length >= dailyCap()) return "Not sent: the daily limit of " + dailyCap() + " messages is reached.";
    try {
      const conv = await J.uplika.conversation(key, lead.convId);
      if (!J.uplika.windowOpen(conv)) return "Not sent: the 24-hour window is closed. Wait for them to write again.";
      const inc = J.uplika.incoming(conv);
      if (inc && inc.id !== lead.seen) return "Not sent: they wrote again since this draft was made. Ask FRIDAY to draft again.";
      await J.uplika.sendMessage(key, lead.convId, lead.draft);
      noteSent(); J.leads.update(lead.id, { draft: "", reply: "", needs: "", act: "" });
      logActivity((how === "auto" ? "Auto-replied to " : "Sent reply to ") + lead.name + " via Uplika", S.agent);
      return "Sent to " + lead.name + " on Instagram.";
    } catch (e) { return "Not sent: " + e.message; }
  }
  // Called after FRIDAY saves a draft: sends it by itself only when you allowed that and the triage said AUTO.
  async function maybeAutoSend(id) {
    const lead = J.leads.get(id); if (!lead || !autoSendOn() || lead.act !== "auto" || lead.needs || !lead.convId || !lead.draft) return "";
    const r = await sendReply(lead, "auto"); add("sys", r); return " Auto-send: " + r;
  }

  $("inCheck").onclick = () => { inboxMsg("Checking..."); checkInbox(true); };
  $("inWatch").checked = inboxOn(); $("inAuto").checked = autoSendOn(); $("inCap").value = dailyCap();
  $("inWatch").onchange = () => { store.set("jarvis.inboxWatch", $("inWatch").checked); startInboxTimer(); };
  $("inAuto").onchange = () => {
    if ($("inAuto").checked && !confirm("Let FRIDAY send replies by herself?\n\nOnly replies that the rules call safe (the cafe is interested, or asks something your offer sheet answers) and that passed the safety check will be sent, only to cafes on your leads list who wrote first. Everything else still waits for you.\n\nYou can turn this off here or type /pause at any time.")) { $("inAuto").checked = false; return; }
    store.set("jarvis.autoSend", $("inAuto").checked);
  };
  $("inCap").onchange = () => { store.set("jarvis.dailyCap", Math.max(1, Math.min(100, +$("inCap").value || 20))); $("inCap").value = dailyCap(); };
  function pauseReplies() { store.set("jarvis.autoSend", false); store.set("jarvis.inboxWatch", false); $("inAuto").checked = false; $("inWatch").checked = false; startInboxTimer(); add("sys", "Paused: no more automatic checking or sending. Nothing will be sent unless you press Send yourself."); }
  startInboxTimer();
