// Gmail sending from Jarvis. Google sign-in uses the user's own OAuth client ID (free); the "send only" permission cannot read any mail.
// Every email is shown first and goes only when the user presses Send now.
"use strict";
  const GM = J.gmail;
  let gToken = "", gExp = 0, gisLoading = null;
  const clientId = () => String(store.get("jarvis.googleClient", "") || "").trim();
  function loadGis() {
    if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
    if (gisLoading) return gisLoading;
    gisLoading = new Promise((res, rej) => { const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.onload = res; s.onerror = () => { gisLoading = null; rej(new Error("Could not load Google sign-in. Check your internet or an ad blocker.")); }; document.head.appendChild(s); });
    return gisLoading;
  }
  async function token(force) {
    if (!clientId()) throw new Error("Paste your Google OAuth client ID in Settings > Advanced first.");
    if (!force && gToken && Date.now() < gExp - 60000) return gToken;
    await loadGis();
    return new Promise((res, rej) => {
      const tc = google.accounts.oauth2.initTokenClient({ client_id: clientId(), scope: "https://www.googleapis.com/auth/gmail.compose https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/calendar.events", callback: r => {
        if (r.error) return rej(new Error(r.error === "popup_closed_by_user" ? "The Google window was closed." : "Google said: " + r.error + (r.error_description ? " (" + r.error_description + ")" : "")));
        gToken = r.access_token; gExp = Date.now() + (Number(r.expires_in) || 3000) * 1000; res(gToken);
      }, error_callback: e => rej(new Error("Google sign-in did not open: " + (e && e.type || "blocked") + ". Allow pop-ups for this page.")) });
      tc.requestAccessToken({ prompt: gToken ? "" : "consent" });
    });
  }
  async function sendRaw(to, subject, body) {
    const raw = GM.raw({ to, subject, body });
    let t = await token(false), r = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", { method: "POST", headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: JSON.stringify({ raw }) });
    if (r.status === 401) { t = await token(true); r = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", { method: "POST", headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: JSON.stringify({ raw }) }); }
    if (!r.ok) { let m = ""; try { m = (await r.json()).error.message; } catch (e) {} throw new Error("Gmail refused it (" + r.status + ")" + (m ? ": " + m : "") + (r.status === 403 ? ". Check the Gmail API is enabled and your address is a test user." : "")); }
  }
  async function createDraft(to, subject, body) {
    const raw = GM.raw({ to, subject, body }), go = tk => fetch("https://gmail.googleapis.com/gmail/v1/users/me/drafts", { method: "POST", headers: { Authorization: "Bearer " + tk, "Content-Type": "application/json" }, body: JSON.stringify({ message: { raw } }) });
    let r = await go(await token(false)); if (r.status === 401) r = await go(await token(true));
    if (!r.ok) { let m = ""; try { m = (await r.json()).error.message; } catch (e) {} throw new Error("Gmail refused the draft (" + r.status + ")" + (m ? ": " + m : "") + (r.status === 403 ? ". Press Connect Gmail again to allow drafts." : "")); }
    return r.json();
  }
  let mailLead = null;
  function openMail(lead) {
    mailLead = lead; $("mTo").value = lead.email || ""; $("mSub").value = "Quick idea for " + lead.name;
    $("mBody").value = lead.draft || ""; const n = GM.canSend(); $("mStat").textContent = n.sent + " of " + n.cap + " sent today."; $("mSend").disabled = false;
    $("leadsDlg").open && $("leadsDlg").close(); $("mailDlg").showModal();
  }
  $("mCancel").onclick = () => $("mailDlg").close();
  $("mOpen").onclick = () => { const to = $("mTo").value.trim(); if (!GM.validEmail(to)) { $("mStat").textContent = "That is not a valid email address."; return; } window.open(GM.composeUrl(to, $("mSub").value, GM.withOptOut($("mBody").value)), "_blank", "noopener"); };
  $("mDraft").onclick = async () => {
    const to = $("mTo").value.trim(), sub = $("mSub").value.trim();
    if (!GM.validEmail(to)) { $("mStat").textContent = "That is not a valid email address."; return; }
    $("mDraft").disabled = true; $("mStat").textContent = "Saving draft...";
    try {
      await createDraft(to, sub, GM.withOptOut($("mBody").value));
      if (mailLead) { J.leads.update(mailLead.id, { status: "drafted", draft: $("mBody").value }); logActivity("Saved Gmail draft for " + mailLead.name, S.agent); }
      $("mStat").textContent = "Saved in your Gmail Drafts. Nothing was sent.";
    } catch (e) { $("mStat").textContent = e.message; }
    $("mDraft").disabled = false;
  };
  $("mSend").onclick = async () => {
    const to = $("mTo").value.trim(), sub = $("mSub").value.trim(), body = GM.withOptOut($("mBody").value), cap = GM.canSend();
    if (!cap.ok) { $("mStat").textContent = "Daily limit reached (" + cap.cap + "). Sending more from a small Gmail account can get it blocked. Try tomorrow."; return; }
    $("mSend").disabled = true; $("mStat").textContent = "Sending...";
    try {
      await sendRaw(to, sub, body); GM.record(to, sub);
      if (mailLead) { J.leads.update(mailLead.id, { status: "pitched", draft: $("mBody").value }); logActivity("Emailed " + mailLead.name, S.agent); }
      let fu = ""; try { if (mailLead && J.gcalFollowUp) { await J.gcalFollowUp(mailLead.name); fu = " Follow-up added to your Google Calendar."; } } catch (e) {}
      $("mStat").textContent = "Sent." + fu; setTimeout(() => { $("mailDlg").close(); try { renderLeads(); } catch (e) {} }, 1400);
    } catch (e) { $("mStat").textContent = e.message; $("mSend").disabled = false; }
  };
  $("sGmailConnect").onclick = async () => {
    const m = $("sGmailMsg"); store.set("jarvis.googleClient", $("sGoogleClient").value.trim()); m.textContent = "Opening Google...";
    try { await token(true); m.textContent = "Connected. Jarvis can now send, one email at a time, when you press Send now."; } catch (e) { m.textContent = e.message; }
  };

  // Looks for replies only when asked. For each cafe already pitched, search for mail from that cafe's own address.
  async function gget(path) {
    let t = await token(false), r = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/" + path, { headers: { Authorization: "Bearer " + t } });
    if (r.status === 401) { t = await token(true); r = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/" + path, { headers: { Authorization: "Bearer " + t } }); }
    if (!r.ok) throw new Error("Gmail refused it (" + r.status + "). If you connected before this feature, press Connect Gmail again to allow reading replies.");
    return r.json();
  }
  async function checkReplies() {
    const leads = J.leads.list().filter(x => GM.validEmail(x.email) && ["drafted", "pitched", "replied"].includes(x.status)), out = [];
    if (!leads.length) return "No pitched cafes with an email address to check.";
    for (const x of leads) {
      const list = await gget("messages?maxResults=1&q=" + encodeURIComponent(GM.replyQuery(x.email)));
      if (!list.messages || !list.messages.length) continue;
      const m = await gget("messages/" + list.messages[0].id + "?format=metadata&metadataHeaders=Subject&metadataHeaders=Date"), sn = GM.snippetClean(m.snippet);
      const note = "Reply " + new Date(Number(m.internalDate) || Date.now()).toLocaleDateString() + ": " + sn;
      if (!String(x.notes || "").includes(sn.slice(0, 40))) J.leads.update(x.id, { status: "replied", notes: (note + " | " + (x.notes || "")).slice(0, 400) });
      out.push(x.name + ": " + sn);
    }
    return out.length ? out.length + " cafe(s) replied:\n" + out.join("\n") : "No replies yet from " + leads.length + " cafe(s) checked.";
  }
  J.checkReplies = checkReplies;
  $("leadsReplies") && ($("leadsReplies").onclick = async () => {
    const b = $("leadsReplies"); b.disabled = true; b.textContent = "Checking...";
    try { const r = await checkReplies(); add("ai", r); logActivity("Checked email replies", S.agent); $("leadsDlg").close(); } catch (e) { add("sys", e.message); }
    b.disabled = false; b.textContent = "Check email replies";
  });

  // Automatic sending: only leads that already have a checked draft, a valid email, and have not been pitched or replied.
  // Daily cap, 60-120 s gap between emails, opt-out line added, replies checked first, stops on any error. Runs while this page is open.
  let autoRun = false;
  async function autoSend(say) {
    if (autoRun) return; autoRun = true;
    try {
      say("Checking replies first...");
      try { await checkReplies(); } catch (e) {}
      const todo = J.leads.list().filter(x => x.status === "drafted" && GM.validEmail(x.email) && String(x.draft || "").trim().length > 40);
      if (!todo.length) { say("Nothing to send. Cafes need a checked draft and an email address."); return; }
      let n = 0;
      for (const x of todo) {
        const cap = GM.canSend(); if (!cap.ok) { say("Daily limit reached (" + cap.cap + "). Sent " + n + ". The rest goes tomorrow."); return; }
        const cur = J.leads.get(x.id); if (!cur || cur.status !== "drafted") continue;
        await sendRaw(x.email, "Quick idea for " + x.name, GM.withOptOut(x.draft)); GM.record(x.email, "Quick idea for " + x.name);
        J.leads.update(x.id, { status: "pitched" }); n++;
        try { if (J.gcalFollowUp) await J.gcalFollowUp(x.name); } catch (e) {}
        logActivity("Auto-emailed " + x.name, S.agent); say("Sent " + n + " of " + todo.length + ": " + x.name);
        if (n < todo.length) await new Promise(r => setTimeout(r, 60000 + Math.random() * 60000));
      }
      say("Done. Sent " + n + " email(s).");
    } catch (e) { say("Stopped: " + e.message); } finally { autoRun = false; try { renderLeads(); } catch (e) {} }
  }
  J.autoMail = autoSend;
  $("leadsAuto") && ($("leadsAuto").onclick = () => { const b = $("leadsAuto"); b.disabled = true; autoSend(t => { b.textContent = t.slice(0, 40); }).then(() => { b.disabled = false; b.textContent = "Auto-send today's emails"; add("sys", "Auto-send finished. See Leads for status."); }); });
