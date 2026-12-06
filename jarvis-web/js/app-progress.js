  // ---------- Progress screen, daily briefing ("Hey Jarvis, you there?") and the Shorts autopilot ----------
  const apCfg = () => Object.assign({ on: false, perDay: 1, hour: 9, seriesId: "" }, store.get("jarvis.autopilot", {}) || {});
  const apSave = patch => store.set("jarvis.autopilot", Object.assign(apCfg(), patch));
  function logEv(kind, data) { try { store.set("jarvis.autoLog", J.daily.add(store.get("jarvis.autoLog", []) || [], Object.assign({ kind }, data || {}))); } catch (e) { /* the diary is best effort */ } }
  function apSeriesInfo() {
    const cfg = apCfg(), s = (store.get("jarvis.shortsSeries", []) || []).find(x => x.id === cfg.seriesId); if (!s) return null;
    const next = s.episodes.find(e => !e.done); return { title: s.title, done: s.episodes.filter(e => e.done).length, total: s.episodes.length, next: next ? "Ep " + next.n + ": " + next.title : "" };
  }
  function briefingText() { const cfg = apCfg(); return J.daily.briefing(store.get("jarvis.autoLog", []) || [], { enabled: cfg.on, perDay: cfg.perDay, hour: cfg.hour, series: apSeriesInfo() }); }
  function showBriefing(speak) { const t = briefingText(); add("ai", t); if (speak) say(J.daily.spoken(t), "jarvis", 40000); }

  function drawChart() {
    const cv = $("progChart"); if (!cv) return; const g = cv.getContext("2d"), W = cv.width, H = cv.height, wk = J.daily.week(store.get("jarvis.autoLog", []) || []);
    const cs = getComputedStyle(document.body), ink = cs.color || "#ccc"; g.clearRect(0, 0, W, H); g.font = "13px system-ui, sans-serif"; g.textAlign = "center";
    const max = Math.max(3, ...wk.map(d => Math.max(d.made, d.posted, d.failed))), top = 24, bot = H - 30, bw = 26, step = W / 7;
    g.strokeStyle = "rgba(128,128,128,.3)"; g.fillStyle = ink; g.textAlign = "left"; for (let i = 0; i <= max; i++) { const y = bot - (bot - top) * i / max; g.beginPath(); g.moveTo(24, y); g.lineTo(W, y); g.stroke(); g.fillText(String(i), 2, y + 4); }
    wk.forEach((d, i) => {
      const x = 30 + i * (step - 5) + 8, h = n => (bot - top) * n / max;
      g.fillStyle = "#5b8def"; g.fillRect(x, bot - h(d.made), bw, h(d.made)); g.fillStyle = "#2fb36d"; g.fillRect(x + bw + 3, bot - h(d.posted), bw, h(d.posted));
      if (d.failed) { g.fillStyle = "#e5484d"; g.beginPath(); g.arc(x + bw, top - 8, 6, 0, 6.3); g.fill(); }
      g.fillStyle = ink; g.textAlign = "center"; g.fillText(d.label, x + bw, H - 10);
    });
    g.textAlign = "left"; g.fillStyle = "#5b8def"; g.fillRect(W - 250, 4, 12, 12); g.fillStyle = ink; g.fillText("made", W - 232, 15); g.fillStyle = "#2fb36d"; g.fillRect(W - 180, 4, 12, 12); g.fillStyle = ink; g.fillText("posted", W - 162, 15); g.fillStyle = "#e5484d"; g.beginPath(); g.arc(W - 98, 10, 6, 0, 6.3); g.fill(); g.fillStyle = ink; g.fillText("failed", W - 88, 15);
  }
  function showProgress() {
    const cfg = apCfg(), sel = $("apSeries"), list = store.get("jarvis.shortsSeries", []) || [];
    sel.innerHTML = ""; const o0 = el("option", "", list.length ? "Choose a series..." : "No series yet: plan one in Roblox Shorts"); o0.value = ""; sel.appendChild(o0);
    list.forEach(s => { const o = el("option", "", s.title + " (" + s.episodes.filter(e => e.done).length + "/" + s.episodes.length + ")"); o.value = s.id; sel.appendChild(o); });
    sel.value = cfg.seriesId || ""; $("apOn").checked = !!cfg.on; $("apPer").value = String(cfg.perDay);
    const hs = $("apHour"); if (!hs.options.length) for (let h = 0; h < 24; h++) { const o = el("option", "", (h % 12 || 12) + (h < 12 ? " am" : " pm")); o.value = String(h); hs.appendChild(o); }
    hs.value = String(cfg.hour);
    $("progBrief").textContent = briefingText(); drawChart();
    const ev = (store.get("jarvis.autoLog", []) || []).slice(-14).reverse(); $("progList").innerHTML = "";
    if (!ev.length) $("progList").textContent = "Nothing yet. Make a video and it will show up here.";
    ev.forEach(e => { const d = new Date(e.t), r = el("div", "", J.daily.nowText(d).replace(/ \(.*\)$/, "").replace(/^\w+ \d+ \w+ \d+, /, d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }) + ", ") + "  ·  " + e.kind + "  ·  " + (e.title || "") + (e.note ? "  (" + e.note + ")" : "")); r.style.cssText = "font-size:13px;padding:2px 0;" + (e.kind === "failed" ? "color:#e5484d" : ""); $("progList").appendChild(r); });
    $("progDlg").showModal();
  }
  const apMsg = t => { const m = $("apMsg"); if (m) m.textContent = t || ""; };

  let apBusy = false, apLastTry = 0;
  async function runAutopilot(force) {
    if (apBusy || shortBusy) return; const cfg = apCfg(); if (!force && !cfg.on) return;
    if (!force && $("shortsDlg").open) return;   // the user is working in the Shorts window
    const now = new Date(), td = J.daily.today(store.get("jarvis.autoLog", []) || []);
    if (!force) { if (now.getHours() < cfg.hour || td.posted >= cfg.perDay || td.failed >= 3 || Date.now() - apLastTry < 10 * 60000) return; }
    const s = (store.get("jarvis.shortsSeries", []) || []).find(x => x.id === cfg.seriesId); if (!s) { apMsg("Choose a series first."); return; }
    const ep = s.episodes.find(e => !e.done); if (!ep) { apMsg("This series is finished. Plan a new one in Roblox Shorts."); return; }
    if (!uplikaKey()) { apMsg("Add your Uplika key in Settings first."); return; } if (!geminiKey()) { apMsg("Add your Gemini key in Settings first (it makes the voice)."); return; }
    apBusy = true; apLastTry = Date.now();
    try {
      if (!$("shStyle").options.length) { showShorts(); $("shortsDlg").close(); }
      apMsg("Autopilot: writing episode " + ep.n + " of \"" + s.title + "\"..."); $("shSeriesPick").value = s.id; renderEpisodes(); $("shEpPick").value = String(ep.n);
      await writeEpisode();
      const s2 = allSeries().find(x => x.id === s.id), e2 = s2 && s2.episodes.find(e => e.n === ep.n);
      if (!e2 || !e2.draft) { logEv("failed", { title: "Episode " + ep.n, series: s.id, ep: ep.n, note: "the script was not written: " + $("shMsg").textContent.slice(0, 100) }); apMsg("Could not write the script. " + $("shMsg").textContent); return; }
      apMsg("Autopilot: making the video (" + ($("shMsg").textContent || "").slice(0, 60) + ")...");
      if (!await makeVideo()) { saveEpisode({ done: false }); apMsg("Could not make the video: " + $("shMsg").textContent); add("sys", "Autopilot: the video for episode " + ep.n + " failed. " + $("shMsg").textContent); return; }
      apMsg("Autopilot: posting to YouTube..."); const ok = await postShort({ auto: true });
      if (!ok) { saveEpisode({ done: false }); apMsg("The video was made but could not be posted: " + $("shMsg").textContent); add("sys", "Autopilot: episode " + ep.n + " was made but not posted. " + $("shMsg").textContent); return; }
      apMsg("Posted episode " + ep.n + " to YouTube."); const line = "Autopilot posted \"" + $("shTitle").value + "\" to YouTube."; add("ai", line); say(line, "jarvis", 12000);
    } catch (e) { logEv("failed", { title: "Episode " + ep.n, note: String(e.message || e).slice(0, 120) }); apMsg("Autopilot stopped: " + (e.message || e)); } finally { apBusy = false; }
  }

  $("apOn").onchange = () => { apSave({ on: $("apOn").checked }); apMsg($("apOn").checked ? "Autopilot is ON. It runs while this page stays open." : "Autopilot is off."); $("progBrief").textContent = briefingText(); };
  $("apSeries").onchange = () => { apSave({ seriesId: $("apSeries").value }); $("progBrief").textContent = briefingText(); };
  $("apPer").onchange = () => apSave({ perDay: Number($("apPer").value) || 1 }); $("apHour").onchange = () => apSave({ hour: Number($("apHour").value) });
  $("apRun").onclick = () => runAutopilot(true).catch(e => apMsg("Stopped: " + e.message)); $("progClose").onclick = () => $("progDlg").close();
  setInterval(() => runAutopilot(false).catch(() => { /* logged inside */ }), 60000); setTimeout(() => runAutopilot(false).catch(() => { }), 20000);
  // "Hey Jarvis" when the laptop is opened: he comes online and gives the update
  setTimeout(() => { if (!sessionStorage.getItem("jarvis.greeted")) { try { sessionStorage.setItem("jarvis.greeted", "1"); } catch (e) { /* fine */ } showBriefing(true); } }, 2500);
