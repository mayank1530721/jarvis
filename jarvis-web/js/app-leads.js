// The Leads panel and the daily batch: the cafes the agents found, with a checked draft to copy and send yourself.
// The app-*.js files form one program: they share a scope and load in the order listed in index.html.
"use strict";
  // ---------- leads ----------
  let leadsMode = "all";   // "all" or "batch"
  function leadCard(x, batch) {
    const c = el("div"); c.style.cssText = "border:1px solid var(--line);border-radius:8px;padding:8px;margin:6px 0;display:flex;flex-direction:column;gap:5px";
    const acts = el("div"); acts.className = "lacts";
    const top = el("div"); top.style.cssText = "display:flex;gap:8px;align-items:center;flex-wrap:wrap";
    const nm = el("b", "", x.name + (x.city ? " · " + x.city : "")); top.appendChild(nm);
    if (x.score != null) { const s = el("span", "", "site " + x.score + "/100"); s.style.cssText = "font-size:11px;opacity:.8"; top.appendChild(s); }
    const sel = el("select"); J.leads.STATUSES.forEach(s => { const o = el("option", "", s); o.value = s; if (s === x.status) o.selected = true; sel.appendChild(o); });
    sel.style.width = "auto"; sel.onchange = () => { J.leads.update(x.id, { status: sel.value }); renderLeads(); }; top.appendChild(sel);
    c.appendChild(top);
    { const ir = el("div"); ir.className = "lig";
      const ih = J.leads.handle(x.instagram), inp = el("input"); inp.value = ih ? "@" + ih : ""; inp.placeholder = "@instagram handle"; inp.setAttribute("aria-label", "Instagram handle for " + x.name); inp.maxLength = 40;
      inp.onchange = () => { const h = J.leads.handle(inp.value); J.leads.update(x.id, { instagram: h }); renderLeads(); };
      ir.appendChild(inp);
      if (ih) {
        const o = el("a", "", "Open Instagram"); o.href = "https://instagram.com/" + ih; o.target = "_blank"; o.rel = "noopener noreferrer"; ir.appendChild(o);
        const cp = el("button", "", "Copy @" + ih); cp.type = "button"; cp.onclick = async () => { try { await navigator.clipboard.writeText("@" + ih); cp.textContent = "Copied"; } catch (e) { cp.textContent = "Select it and copy"; } }; ir.appendChild(cp);
      } else { const n = el("small", "", "Not found yet. Type it if you know it."); ir.appendChild(n); }
      c.appendChild(ir); }
    if (x.website) { const a = el("a", "", x.website); a.href = /^https?:/i.test(x.website) ? x.website : "https://" + x.website; a.target = "_blank"; a.rel = "noopener noreferrer"; a.style.fontSize = "12px"; c.appendChild(a); }
    if (x.segment || x.reviews || x.rating || x.signals) { const sg = el("small", "", [x.segment ? "Type: " + x.segment.replace("_", " ") : "", x.reviews ? x.reviews + " reviews" : "", x.rating ? "rating " + x.rating : "", x.signals ? "Evidence: " + x.signals : ""].filter(Boolean).join(" · ")); c.appendChild(sg); }
    if (x.problems && x.problems.length) { const p = el("small", "", "Verified problems: " + x.problems.join("; ")); c.appendChild(p); }
    if (x.opportunities && x.opportunities.length) { const p = el("small", "", "Chances: " + x.opportunities.join("; ")); c.appendChild(p); }
    { const cr = el("div"); cr.className = "lig";
      const ph = el("input"); ph.value = x.phone || ""; ph.placeholder = "phone / WhatsApp"; ph.maxLength = 20; ph.setAttribute("aria-label", "Phone for " + x.name); ph.onchange = () => { J.leads.update(x.id, { phone: ph.value }); renderLeads(); };
      const em = el("input"); em.value = x.email || ""; em.placeholder = "email"; em.maxLength = 120; em.setAttribute("aria-label", "Email for " + x.name); em.onchange = () => { const v = em.value.trim(); if (v && !J.gmail.validEmail(v)) { em.value = x.email || ""; return; } J.leads.update(x.id, { email: v.toLowerCase() }); renderLeads(); };
      cr.appendChild(ph); cr.appendChild(em);
      const wl = J.gmail.waUrl(x.phone, x.draft || "");
      if (wl) { const w = el("a", "", "WhatsApp"); w.href = wl; w.target = "_blank"; w.rel = "noopener noreferrer"; cr.appendChild(w); }
      if (J.gmail.validEmail(x.email)) { const eb = el("button", "", "Email"); eb.type = "button"; eb.onclick = () => openMail(x); cr.appendChild(eb); }
      if (!wl && !J.gmail.validEmail(x.email)) cr.appendChild(el("small", "", "Add a phone or email to message them here."));
      c.appendChild(cr); }
    if (x.draft) {
      const t = el("textarea"); t.value = x.draft; t.style.cssText = "min-height:90px;font-size:12px"; t.onchange = () => J.leads.update(x.id, { draft: t.value }); c.appendChild(t);
      const row = el("div"); row.style.cssText = "display:flex;gap:6px;flex-wrap:wrap";
      const cp = el("button", "", "Copy message"); cp.type = "button"; cp.onclick = async () => { try { await navigator.clipboard.writeText(t.value); cp.textContent = "Copied"; } catch (e) { cp.textContent = "Select the text and copy it"; } };
      row.appendChild(cp);
      if (x.status === "drafted") { const m = el("button", "primary", "I sent it"); m.type = "button"; m.onclick = () => { J.leads.update(x.id, { status: "pitched" }); logActivity("Marked " + x.name + " as pitched", S.agent); renderLeads(); }; row.appendChild(m); }
      c.appendChild(row);
    }
    if (!batch && x.status !== "dead") { const lb = el("button", "", "Make NFC tag link"); lb.type = "button"; lb.style.alignSelf = "flex-start"; lb.onclick = () => { $("leadsDlg").close(); showNlink(x); }; acts.appendChild(lb); }
    if (!batch && x.status !== "dead") { const nb = el("button", "", "Build NFC card page"); nb.type = "button"; nb.style.alignSelf = "flex-start"; nb.onclick = () => { $("leadsDlg").close(); openNfc(x); }; acts.appendChild(nb); }
    if (!batch) { const rm = el("button", "", "Remove"); rm.type = "button"; rm.style.alignSelf = "flex-start"; rm.onclick = () => { if (confirm("Remove " + x.name + " from the list?")) { J.leads.remove(x.id); renderLeads(); } }; acts.appendChild(rm); }
    if (acts.children.length) c.appendChild(acts);
    return c;
  }
  // A lead waiting for a nudge: copyable text (pre-filled), WhatsApp link, and the two outcomes.
  function followCard(x) {
    const n = x.fu || 0, c = el("div"); c.style.cssText = "border:1px solid var(--line);border-radius:8px;padding:8px;margin:6px 0;display:flex;flex-direction:column;gap:5px";
    c.appendChild(el("b", "", x.name + (x.city ? " · " + x.city : "")));
    c.appendChild(el("small", "", (n === 0 ? "No reply 2+ days after your pitch." : "No reply to your first nudge.") + (x.phone ? " Phone: " + x.phone : "")));
    const t = el("textarea"); t.value = J.leads.nudge(x, n); t.style.cssText = "min-height:70px;font-size:12px"; c.appendChild(t);
    const row = el("div"); row.className = "lig";
    const wl = () => J.gmail.waUrl(x.phone, t.value); if (wl()) { const w = el("a", "", "WhatsApp"); w.target = "_blank"; w.rel = "noopener noreferrer"; w.onclick = () => { w.href = wl(); }; w.href = wl(); row.appendChild(w); }
    if (J.gmail.validEmail(x.email)) { const eb = el("button", "", "Email"); eb.type = "button"; eb.onclick = () => openMail(Object.assign({}, x, { draft: t.value })); row.appendChild(eb); }
    const cp = el("button", "", "Copy"); cp.type = "button"; cp.onclick = async () => { try { await navigator.clipboard.writeText(t.value); cp.textContent = "Copied"; } catch (e) { cp.textContent = "Select and copy"; } }; row.appendChild(cp);
    const done = el("button", "primary", "I followed up"); done.type = "button"; done.onclick = () => { J.leads.followedUp(x.id); logActivity("Followed up with " + x.name, S.agent); renderLeads(); }; row.appendChild(done);
    const dead = el("button", "", "Give up"); dead.type = "button"; dead.onclick = () => { J.leads.update(x.id, { status: "dead" }); renderLeads(); }; row.appendChild(dead);
    c.appendChild(row); return c;
  }
  function updateFollowBadge() { const b = $("leadsFollow"); if (b) { const n = J.leads.due().length; b.textContent = n ? "Follow-ups (" + n + ")" : "Follow-ups"; b.classList.toggle("primary", n > 0); } }
  function renderLeads() {
    updateFollowBadge();
    if (leadsMode === "followups") {
      const box = $("leadsList"); box.innerHTML = ""; $("leadsFilter").style.display = "none"; const rows = J.leads.due();
      $("leadsCounts").textContent = rows.length ? rows.length + " cafe(s) have not replied. Send each nudge yourself, then press \"I followed up\". After two nudges with no answer, press \"Give up\"." : "";
      if (!rows.length) box.appendChild(el("small", "", "Nobody is waiting for a nudge right now. A pitched cafe shows up here 2 days after you press \"I sent it\", if it has not replied."));
      rows.forEach(x => box.appendChild(followCard(x))); return;
    }
    const box = $("leadsList"); box.innerHTML = "";
    const cnt = J.leads.counts(), f = $("leadsFilter").value;
    $("leadsCounts").textContent = leadsMode === "batch" ? "Today's batch: leads with a checked message, worst websites first. Read each one, copy it, send it yourself, then press \"I sent it\"."
      : cnt.total + " cafes: " + J.leads.STATUSES.map(s => cnt[s] + " " + s).join(", ");
    $("leadsFilter").style.display = leadsMode === "batch" ? "none" : "";
    const rows = leadsMode === "batch" ? J.leads.batch(20) : J.leads.list(f);
    if (!rows.length) { box.appendChild(el("small", "", leadsMode === "batch" ? "No messages are ready. Ask VISION to find cafes, then FRIDAY to draft messages for them." : "No cafes here yet. Ask VISION: find cafes in <your city> whose website needs an upgrade.")); return; }
    rows.forEach(x => box.appendChild(leadCard(x, leadsMode === "batch")));
  }
  function showLeads(mode) { leadsMode = mode || "all"; $("leadsTitle").textContent = leadsMode === "batch" ? "Today's batch" : leadsMode === "followups" ? "Follow-ups" : "Leads"; renderLeads(); $("leadsDlg").showModal(); }
  $("leadsFilter").onchange = renderLeads;
  const fromLeads = fn => () => { $("leadsDlg").close(); fn(); };
  $("leadsFind").onclick = fromLeads(() => { $("huntDlg").showModal(); $("huntDesc").focus(); });
  $("leadsPitch").onclick = fromLeads(() => showPitch());
  $("leadsNfc").onclick = fromLeads(() => openNfc(null));
  $("leadsNlink").onclick = fromLeads(() => showNlink(null));
  $("leadsPhotos").onclick = fromLeads(() => showPhotos());
  $("leadsOffer").onclick = fromLeads(() => showOffer());
  $("leadsFollow").onclick = () => showLeads("followups");
  updateFollowBadge();
  $("leadsClose").onclick = () => $("leadsDlg").close();
  $("leadsCsv").onclick = () => { const a = el("a"); a.href = URL.createObjectURL(new Blob([J.leads.csv()], { type: "text/csv" })); a.download = "leads.csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };

  // ---------- NFC card page ----------
  let nfcLead = "";
  // ---- NFC tag link for the friend's hosted template ----
  const lf = ["lName", "lCity", "lWa", "lReview", "lInsta", "lFb"];
  function showNlink(lead) {
    $("lBase").value = store.get("jarvis.nfcBase", "") || "https://beautiful-klepon-d511a5.netlify.app/";
    $("lName").value = lead ? lead.name || "" : ""; $("lCity").value = lead ? lead.city || "" : ""; $("lWa").value = lead && lead.phone ? String(lead.phone).replace(/\D/g, "") : ""; $("lReview").value = ""; $("lInsta").value = lead ? lead.instagram || "" : ""; $("lFb").value = ""; $("lType").value = "cafe";
    updateNlink(); $("nlinkDlg").showModal();
  }
  function updateNlink() {
    const r = J.nfc.linkFor($("lBase").value, { name: $("lName").value, type: $("lType").value, city: $("lCity").value, wa: $("lWa").value, review: $("lReview").value, insta: $("lInsta").value, fb: $("lFb").value });
    $("lOut").value = r.url; $("lWarn").textContent = r.warn.join(" ");
    return r;
  }
  ["lBase", "lType"].concat(lf).forEach(id => { $(id).addEventListener("input", () => { if (id === "lBase") store.set("jarvis.nfcBase", $("lBase").value.trim()); updateNlink(); }); });
  $("lClose").onclick = () => $("nlinkDlg").close();
  $("lCopy").onclick = async () => { const r = updateNlink(); if (!r.url) return; try { await navigator.clipboard.writeText(r.url); $("lWarn").textContent = "Copied. " + r.warn.join(" "); } catch (e) { $("lOut").select(); $("lWarn").textContent = "Select the link and copy it yourself."; } };
  $("lOpen").onclick = () => { const r = updateNlink(); if (r.url) window.open(r.url, "_blank", "noopener"); };
  function openNfc(lead) {
    nfcLead = lead ? lead.id : "";
    const v = (id, x) => { $(id).value = x || ""; };
    v("nName", lead && lead.name); v("nCity", lead && lead.city); v("nTag", ""); v("nReview", ""); v("nMaps", ""); v("nInsta", lead && lead.instagram); v("nWa", ""); v("nPhone", lead && lead.phone); v("nMenu", ""); $("nOrder").checked = false; $("nMsg").textContent = "";
    $("nfcDlg").showModal();
  }
  $("nCancel").onclick = () => $("nfcDlg").close();
  $("nBuild").onclick = () => {
    let r;
    try { r = J.nfc.page({ name: $("nName").value, city: $("nCity").value, tagline: $("nTag").value, color: $("nColor").value, review: $("nReview").value, maps: $("nMaps").value, instagram: $("nInsta").value, whatsapp: $("nWa").value, phone: $("nPhone").value, menuText: $("nMenu").value, ordering: $("nOrder").checked }); }
    catch (e) { $("nMsg").textContent = e.message; return; }
    const name = $("nName").value.trim() + " card";
    const b = { leadId: "", name, goal: "NFC card page", html: r.html, issues: [], sources: [], skipped: false, date: new Date().toISOString().slice(0, 10) };
    store.set("jarvis.lastBuild", b); $("nfcDlg").close();
    add("sys", "NFC card page built" + (r.items ? " with " + r.items + " menu items" : "") + (r.ordering ? " and table ordering" : "") + "." + (r.warnings.length ? " Check: " + r.warnings.join(" ") : "") + " Save it to GitHub as a public repository to get the link. For table ordering, put ?table=1, ?table=2 ... at the end of the link on each table's card or QR.");
    showBuild(b);
  };

  // ---------- offer sheet ----------
  function showOffer() { const o = J.offer.get(); $("oProduct").value = o.product; $("oSender").value = o.sender; $("oPrices").value = o.prices; $("oIncluded").value = o.included; $("oFaq").value = o.faq; $("offerDlg").showModal(); }
  $("oCancel").onclick = () => $("offerDlg").close();
  $("oSave").onclick = () => { J.offer.set({ product: $("oProduct").value, sender: $("oSender").value, prices: $("oPrices").value, included: $("oIncluded").value, faq: $("oFaq").value }); $("offerDlg").close(); add("sys", J.offer.filled() ? "Offer sheet saved. FRIDAY will answer cafes from it and ask you only about what it does not cover." : "Offer sheet is empty, so FRIDAY will ask you about every price or terms question."); };

  // ---------- hunt: find cafes -> rank -> draft a different pitch for each ----------
  const QUICK = [
    ["#", "Cafe sales"],
    ["Find cafes", () => { $("huntDlg").showModal(); $("huntDesc").focus(); }, "wide"],
    ["Pitch a cafe", () => showPitch(), "wide"],
    ["Leads", () => showLeads("all")], ["Today's batch", () => showLeads("batch")],
    ["#", "Videos"],
    ["Roblox Shorts", () => showShorts()],
    ["Progress & autopilot", () => showProgress(), "wide"],
    ["#", "General"],
    ["Calendar & alarms", () => showCalendar(), "wide"],
    ["Daily update", () => showBriefing(true)], ["History", () => showHistory()],
    ["Fresh start (this chat)", () => freshStart(), "wide"], ["Undo last", () => undoLatest()]
  ];
  function renderQuick() {
    document.querySelectorAll('[data-render="quick"]').forEach(box => {
      box.innerHTML = "";
      QUICK.forEach(([label, fn, cls]) => {
        if (label === "#") { const h = document.createElement("div"); h.className = "qh"; h.textContent = fn; box.appendChild(h); return; }
        const b = document.createElement("button"); b.type = "button"; b.textContent = label; if (cls) b.className = cls;
        b.onclick = () => { $("toolMenu").hidden = true; $("toolsBtn").setAttribute("aria-expanded", "false"); Promise.resolve(fn()).catch(e => add("sys", "That did not work: " + (e && e.message || e))); };
        box.appendChild(b);
      });
    });
    $("toolsBtn").onclick = e => { e.stopPropagation(); const m = $("toolMenu"); m.hidden = !m.hidden; if (!m.hidden) { const r = $("toolsBtn").getBoundingClientRect(), o = m.offsetParent ? m.offsetParent.getBoundingClientRect() : { left: 0, top: 0 }; m.style.position = "absolute"; m.style.right = "auto"; m.style.top = Math.round(r.bottom + 6 - o.top) + "px"; m.style.left = Math.round(Math.max(8, Math.min(r.left, innerWidth - 226)) - o.left) + "px"; } $("toolsBtn").setAttribute("aria-expanded", String(!m.hidden)); };
    document.addEventListener("click", e => { if (!e.target.closest(".toolwrap")) $("toolMenu").hidden = true; });
    document.addEventListener("keydown", e => { if (e.key === "Escape") $("toolMenu").hidden = true; });
    $("huntNo").onclick = () => $("huntDlg").close();
    $("huntGo").onclick = () => { const d = $("huntDesc").value.trim(); if (!d) { $("huntDesc").focus(); return; } $("huntDlg").close(); (async () => { if (S.agent !== "jarvis") await switchAgent("jarvis"); runHunt(d); })(); };
  }
  renderQuick();
  // Cafes saved without an Instagram handle get one search each, so the user can message them straight away.
  async function findHandles(list) {
    const need = list.map(x => J.leads.get(x.id) || x).filter(x => !J.leads.handle(x.instagram)).slice(0, 6);
    if (!need.length) return;
    add("sys", "Looking up the Instagram page of " + need.length + " cafe(s) so you can message them directly.");
    await send("These cafes have no Instagram handle yet: " + need.map(x => x.name + (x.city ? " in " + x.city : "") + " (lead id " + x.id + ")").join("; ") + ". For each, web_search \"<name> <city> instagram\" (all searches together in one turn, at most 6). Save a handle with leads_update (id and instagram) ONLY when a search result or page clearly shows that account belongs to this exact cafe (same name and city). If unsure, leave it blank: a wrong handle means messaging a stranger. Then reply with one line per cafe: handle or 'not found'.", "vision");
  }
  function showPitch() { $("pMsg").textContent = ""; $("pitchDlg").showModal(); $("pName").focus(); }
  $("pNo").onclick = () => $("pitchDlg").close();
  $("pGo").onclick = () => {
    const name = $("pName").value.trim(), city = $("pCity").value.trim(), link = $("pLink").value.trim(), angle = $("pAngle").value;
    if (!name) { $("pMsg").textContent = "Type the cafe's name first."; $("pName").focus(); return; }
    $("pitchDlg").close(); (async () => { if (S.agent !== "jarvis") await switchAgent("jarvis"); runPitch(name, city, link, angle); })();
  };
  async function runPitch(name, city, link, angle) {
    if (S.busy) { add("sys", "Jarvis is busy right now. Try again in a moment."); return; }
    const ig = /instagram\.com|^@/i.test(link) ? J.leads.handle(link) : "", web = /^(https?:\/\/|www\.)/i.test(link) && !/instagram\.com|google\.[a-z.]+\/maps|goo\.gl|maps\.app/i.test(link) ? link : "";
    let lead;
    try { lead = J.leads.add({ name, city, website: web, instagram: ig, source: "picked by you" }).lead; } catch (e) { add("sys", "Could not add that cafe: " + e.message); return; }
    if (lead.website && lead.score == null) { try { const au = await J.sitecheck.audit(lead.website, u => J.build.fetchHtml(u)); if (au.reachable) { lead = J.leads.update(lead.id, { audit: au, instagram: lead.instagram ? null : au.facts.instagram || null }); } } catch (e) {} }
    add("sys", "On it. VISION researches " + name + ", then FRIDAY writes a pitch from what he finds. About a minute. Nothing is sent.");
    await send("Research this one cafe for a sales pitch: " + name + (city ? " in " + city : "") + " (lead id " + lead.id + ")" + (link ? ", the user gave this link: " + link : "") + ". web_search for its own website, Instagram page, Google rating and review count, price level and when it opened (all searches together in one turn, at most 3 searches and 4 pages read). Save only facts you actually read: call leads_add with the same name and city plus the website, instagram, reviews, rating, signals and segment (it merges into the existing lead and audits the site), and use leads_update with instagram if you only found the handle. Never guess. Then give 3 to 5 lines: what you found, and which need (review card, table ordering, new website) fits this cafe best and why.", "vision");
    const cur = J.leads.get(lead.id) || lead;
    await findHandles([cur]);
    await send("Draft ONE pitch for this lead (lead id " + lead.id + ", " + name + "), built from its own saved data (use leads_list)" + (angle ? ". The user wants it to lead with: " + angle : "") + ". Follow your PITCH STRATEGY, then save it with leads_save_drafts and fix it if it comes back with FIX notes. Do not send anything.", "friday");
    const done = J.leads.get(lead.id);
    add("sys", done && done.draft ? "The pitch for " + name + " is ready" + (J.leads.handle(done.instagram) ? " with its Instagram handle (@" + J.leads.handle(done.instagram) + ")" : ", but no Instagram handle was found, so add it by hand") + ". Open Today's batch to copy and send it yourself." : "No pitch was saved for " + name + ". Open Leads to see what is missing.");
  }
  async function runHunt(desc) {
    if (S.busy) { add("sys", "Jarvis is busy right now. Try again in a moment."); return; }
    const before = new Set(J.leads.list().map(x => x.id));
    add("sys", "On it. VISION searches and ranks cafes, then FRIDAY drafts a different pitch for each. This usually takes one to two minutes. You review and send them yourself from Today's batch.");
    await send("Find cafes for me to pitch. My description: " + String(desc).slice(0, 300) + ". Follow your FINDING CAFES rules. Aim for about 6 to 8 real cafes and be quick: at most 3 searches and 4 pages read, called together. Save each with leads_add including its website (it audits the site by itself; segment and evidence only if you actually read it), then give a short ranked list, best targets first, one line each.", "vision");
    const fresh = J.leads.list().filter(x => !before.has(x.id) && !x.draft && x.status !== "dead").slice(0, 8);
    if (!fresh.length) { add("sys", "No new cafes were saved, so there is nothing for FRIDAY to draft yet. Try describing the city and the kind of cafe again."); return; }
    await findHandles(fresh);
    await send("Draft a pitch for each of these new leads, one at a time, each message different and built from that lead's own data (use leads_list): " + fresh.map(x => x.name + " (lead id " + x.id + ")").join("; ") + ". Follow your PITCH STRATEGY. Write all the messages first, then save them with ONE call to leads_save_drafts, fixing only the ones that come back with FIX notes. Do not send anything.", "friday");
    const ready = J.leads.batch(20).length;
    add("sys", ready ? ready + " message(s) are ready. Open Today's batch to review, copy and send them yourself." : "FRIDAY did not save any drafts. Open /leads to see what is missing.");
  }
