// The Leads panel and the daily batch: the cafes the agents found, with a checked draft to copy and send yourself.
// The app-*.js files form one program: they share a scope and load in the order listed in index.html.
"use strict";
  // ---------- leads ----------
  let leadsMode = "all";   // "all" or "batch"
  function leadCard(x, batch) {
    const c = el("div"); c.style.cssText = "border:1px solid var(--line);border-radius:8px;padding:8px;margin:6px 0;display:flex;flex-direction:column;gap:5px";
    const top = el("div"); top.style.cssText = "display:flex;gap:8px;align-items:center;flex-wrap:wrap";
    const nm = el("b", "", x.name + (x.city ? " · " + x.city : "")); top.appendChild(nm);
    if (x.score != null) { const s = el("span", "", "site " + x.score + "/100"); s.style.cssText = "font-size:11px;opacity:.8"; top.appendChild(s); }
    const sel = el("select"); J.leads.STATUSES.forEach(s => { const o = el("option", "", s); o.value = s; if (s === x.status) o.selected = true; sel.appendChild(o); });
    sel.onchange = () => { J.leads.update(x.id, { status: sel.value }); renderLeads(); }; top.appendChild(sel);
    c.appendChild(top);
    if (x.website) { const a = el("a", "", x.website); a.href = /^https?:/i.test(x.website) ? x.website : "https://" + x.website; a.target = "_blank"; a.rel = "noopener noreferrer"; a.style.fontSize = "12px"; c.appendChild(a); }
    if (x.segment || x.reviews || x.rating || x.signals) { const sg = el("small", "", [x.segment ? "Type: " + x.segment.replace("_", " ") : "", x.reviews ? x.reviews + " reviews" : "", x.rating ? "rating " + x.rating : "", x.signals ? "Evidence: " + x.signals : ""].filter(Boolean).join(" · ")); c.appendChild(sg); }
    if (x.problems && x.problems.length) { const p = el("small", "", "Verified problems: " + x.problems.join("; ")); c.appendChild(p); }
    if (x.opportunities && x.opportunities.length) { const p = el("small", "", "Chances: " + x.opportunities.join("; ")); c.appendChild(p); }
    if (x.sample) { const a = el("a", "", "Sample site: " + x.sample); a.href = x.sample; a.target = "_blank"; a.rel = "noopener noreferrer"; a.style.fontSize = "12px"; c.appendChild(a); }
    if (!batch && x.status !== "sold" && x.status !== "dead") {
      const bs = el("button", "", x.sample ? "Rebuild sample site" : "Build sample site"); bs.type = "button"; bs.style.alignSelf = "flex-start";
      bs.title = "VISION researches this cafe, ULTRON builds a preview site. You review it, then Save to GitHub (public) to get a link.";
      bs.onclick = () => { $("leadsDlg").close(); runBuild("build a website for " + x.name + (x.city ? " " + x.city : "") + (x.website ? " " + x.website : "") + ". This is a SAMPLE redesign preview made for the owner, so put a small footer line saying 'Sample design preview'.", x.id); };
      c.appendChild(bs);
    }
    if (x.draft) {
      const t = el("textarea"); t.value = x.draft; t.style.cssText = "min-height:90px;font-size:12px"; t.onchange = () => J.leads.update(x.id, { draft: t.value }); c.appendChild(t);
      const row = el("div"); row.style.cssText = "display:flex;gap:6px;flex-wrap:wrap";
      const cp = el("button", "", "Copy message"); cp.type = "button"; cp.onclick = async () => { try { await navigator.clipboard.writeText(t.value); cp.textContent = "Copied"; } catch (e) { cp.textContent = "Select the text and copy it"; } };
      row.appendChild(cp);
      const ig = J.leads.handle(x.instagram);
      if (ig) { const o = el("a", "", "Open Instagram"); o.href = "https://instagram.com/" + ig; o.target = "_blank"; o.rel = "noopener noreferrer"; o.style.cssText = "align-self:center;font-size:12px"; row.appendChild(o); }
      if (x.status === "drafted") { const m = el("button", "primary", "I sent it"); m.type = "button"; m.onclick = () => { J.leads.update(x.id, { status: "pitched" }); logActivity("Marked " + x.name + " as pitched", S.agent); renderLeads(); }; row.appendChild(m); }
      c.appendChild(row);
    }
    if (!batch && x.status !== "dead") { const lb = el("button", "", "Make NFC tag link"); lb.type = "button"; lb.style.alignSelf = "flex-start"; lb.onclick = () => { $("leadsDlg").close(); showNlink(x); }; c.appendChild(lb); }
    if (!batch && x.status !== "dead") { const nb = el("button", "", "Build NFC card page"); nb.type = "button"; nb.style.alignSelf = "flex-start"; nb.onclick = () => { $("leadsDlg").close(); openNfc(x); }; c.appendChild(nb); }
    if (!batch) { const rm = el("button", "", "Remove"); rm.type = "button"; rm.style.alignSelf = "flex-start"; rm.onclick = () => { if (confirm("Remove " + x.name + " from the list?")) { J.leads.remove(x.id); renderLeads(); } }; c.appendChild(rm); }
    return c;
  }
  function renderLeads() {
    const box = $("leadsList"); box.innerHTML = "";
    const cnt = J.leads.counts(), f = $("leadsFilter").value;
    $("leadsCounts").textContent = leadsMode === "batch" ? "Today's batch: leads with a checked message, worst websites first. Read each one, copy it, send it yourself, then press \"I sent it\"."
      : cnt.total + " cafes: " + J.leads.STATUSES.map(s => cnt[s] + " " + s).join(", ");
    $("leadsFilter").style.display = leadsMode === "batch" ? "none" : "";
    const rows = leadsMode === "batch" ? J.leads.batch(20) : J.leads.list(f);
    if (!rows.length) { box.appendChild(el("small", "", leadsMode === "batch" ? "No messages are ready. Ask VISION to find cafes, then FRIDAY to draft messages for them." : "No cafes here yet. Ask VISION: find cafes in <your city> whose website needs an upgrade.")); return; }
    rows.forEach(x => box.appendChild(leadCard(x, leadsMode === "batch")));
  }
  function showLeads(mode) { leadsMode = mode || "all"; $("leadsTitle").textContent = leadsMode === "batch" ? "Today's batch" : "Leads"; renderLeads(); $("leadsDlg").showModal(); }
  $("leadsFilter").onchange = renderLeads;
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
    ["Find cafes", () => { $("huntDlg").showModal(); $("huntDesc").focus(); }, "wide"],
    ["Leads", () => showLeads("all")], ["Today's batch", () => showLeads("batch")],
    ["Roblox Shorts", () => showShorts()],
    ["Progress & autopilot", () => showProgress(), "wide"], ["Daily update", () => showBriefing(true)],
    ["My offer", () => showOffer()], ["NFC card page", () => openNfc(null)], ["NFC tag link", () => showNlink(null)],
    ["Photos", () => showPhotos()], ["History", () => showHistory()],
    ["Undo last", () => undoLatest()]
  ];
  function renderQuick() {
    document.querySelectorAll('[data-render="quick"]').forEach(box => {
      box.innerHTML = "";
      QUICK.forEach(([label, fn, cls]) => {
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
  async function runHunt(desc) {
    if (S.busy) { add("sys", "Jarvis is busy right now. Try again in a moment."); return; }
    const before = new Set(J.leads.list().map(x => x.id));
    add("sys", "On it. VISION searches and ranks cafes, then FRIDAY drafts a different pitch for each. This usually takes one to two minutes. You review and send them yourself from Today's batch.");
    await send("Find cafes for me to pitch. My description: " + String(desc).slice(0, 300) + ". Follow your FINDING CAFES rules. Aim for about 6 to 8 real cafes and be quick: at most 3 searches and 4 pages read, called together. Save each with leads_add including its website (it audits the site by itself; segment and evidence only if you actually read it), then give a short ranked list, best targets first, one line each.", "vision");
    const fresh = J.leads.list().filter(x => !before.has(x.id) && !x.draft && x.status !== "dead").slice(0, 8);
    if (!fresh.length) { add("sys", "No new cafes were saved, so there is nothing for FRIDAY to draft yet. Try describing the city and the kind of cafe again."); return; }
    await send("Draft a pitch for each of these new leads, one at a time, each message different and built from that lead's own data (use leads_list): " + fresh.map(x => x.name + " (lead id " + x.id + ")").join("; ") + ". Follow your PITCH STRATEGY. Write all the messages first, then save them with ONE call to leads_save_drafts, fixing only the ones that come back with FIX notes. Do not send anything.", "friday");
    const ready = J.leads.batch(20).length;
    add("sys", ready ? ready + " message(s) are ready. Open Today's batch to review, copy and send them yourself." : "FRIDAY did not save any drafts. Open /leads to see what is missing.");
  }
