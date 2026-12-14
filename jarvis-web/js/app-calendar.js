// Calendar, alarms and clocks: the dialog, the ringing loop, and the agent tools' shared helpers.
// The app-*.js files form one program: they share a scope and load in the order listed in index.html.
"use strict";
  const CAL = J.calendar;
  let calMonth = new Date(); calMonth.setDate(1); calMonth.setHours(0, 0, 0, 0);
  let calPick = CAL.startOfDay(Date.now());
  const ZONES = ["Asia/Calcutta", "UTC", "America/New_York", "America/Los_Angeles", "Europe/London", "Asia/Tokyo", "Asia/Dubai", "Australia/Sydney"];

  function zoneTime(z) { try { return new Intl.DateTimeFormat([], { timeZone: z, hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true, weekday: "short" }).format(new Date()); } catch (e) { return "?"; } }
  function paintClocks() {
    const box = $("calClocks"); if (!box || !$("calDlg").open) return;
    box.innerHTML = ""; ZONES.forEach(z => { const d = el("div", "calclock"); d.appendChild(el("small", "", z.split("/").pop().replace("_", " "))); d.appendChild(el("b", "", zoneTime(z))); box.appendChild(d); });
  }
  function paintMonth() {
    const g = $("calGrid"); g.innerHTML = "";
    $("calTitle").textContent = calMonth.toLocaleString([], { month: "long", year: "numeric" });
    ["S", "M", "T", "W", "T", "F", "S"].forEach(d => g.appendChild(el("i", "", d)));
    const first = new Date(calMonth), pad = first.getDay(), days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const evs = CAL.between(first.getTime(), new Date(first.getFullYear(), first.getMonth() + 1, 1).getTime());
    for (let i = 0; i < pad; i++) g.appendChild(el("span"));
    for (let d = 1; d <= days; d++) {
      const t = new Date(first.getFullYear(), first.getMonth(), d).getTime(), b = el("button", "", String(d)); b.type = "button";
      if (t === CAL.startOfDay(Date.now())) b.classList.add("today");
      if (t === calPick) b.classList.add("pick");
      if (evs.some(o => CAL.startOfDay(o.start) === t)) b.classList.add("has");
      b.onclick = () => { calPick = t; paintCal(); };
      g.appendChild(b);
    }
  }
  function evRow(oc) {
    const o = Object.assign({}, oc.ev, { start: oc.start }); const r = el("div", "calrow"); r.appendChild(el("b", "", CAL.fmt(o.start, false) + "  " + o.title));
    if (o.repeat && o.repeat !== "none") r.appendChild(el("small", "", " · repeats " + o.repeat));
    const g = el("a", "", "Google"); g.href = CAL.googleLink(o); g.target = "_blank"; g.rel = "noopener"; r.appendChild(g);
    const x = el("button", "", "×"); x.type = "button"; x.title = "Delete"; x.onclick = () => { CAL.removeEvent(o.id); paintCal(); }; r.appendChild(x);
    return r;
  }
  function paintAgenda() {
    const day = $("calDay"); day.innerHTML = "";
    const evs = CAL.between(calPick, calPick + 86400000);
    day.appendChild(el("h4", "", new Date(calPick).toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })));
    if (!evs.length) day.appendChild(el("small", "", "Nothing on this day."));
    evs.forEach(o => day.appendChild(evRow(o)));
    (J.gcalCache ? J.gcalCache() : []).filter(g => CAL.startOfDay(g.start) === calPick).forEach(g => day.appendChild(el("div", "calrow", "")).appendChild(el("b", "", CAL.fmt(g.start, false) + "  " + g.title + "  (Google)")));
    const up = $("calUp"); up.innerHTML = ""; up.appendChild(el("h4", "", "Next 7 days"));
    const u = CAL.upcoming(Date.now(), 7); if (!u.length) up.appendChild(el("small", "", "Nothing coming up."));
    u.slice(0, 12).forEach(o => up.appendChild(evRow(o)));
  }
  function paintAlarms() {
    const box = $("calAlarms"); box.innerHTML = ""; const list = CAL.load().alarms;
    if (!list.length) box.appendChild(el("small", "", "No alarms yet."));
    list.forEach(a => {
      const r = el("div", "calrow"), cb = el("input"); cb.type = "checkbox"; cb.checked = a.enabled; cb.onchange = () => { CAL.setAlarmEnabled(a.id, cb.checked); paintAlarms(); };
      r.appendChild(cb);
      const nx = CAL.nextRing(a, Date.now());
      r.appendChild(el("b", "", (a.time || (a.at ? CAL.fmt(a.at, true) : "")) + "  " + a.label));
      r.appendChild(el("small", "", a.repeat ? " · " + (a.days && a.days.length < 7 ? a.days.map(d => "SMTWTFS"[d]).join("") : "every day") : " · once"));
      if (a.enabled && nx) r.appendChild(el("small", "", " · next " + CAL.fmt(nx, true)));
      const x = el("button", "", "×"); x.type = "button"; x.onclick = () => { CAL.removeAlarm(a.id); paintAlarms(); }; r.appendChild(x); box.appendChild(r);
    });
  }
  function paintCal() { paintMonth(); paintAgenda(); paintAlarms(); paintClocks(); }
  function showCalendar() { calPick = CAL.startOfDay(Date.now()); calMonth = new Date(calPick); calMonth.setDate(1); $("calDlg").showModal(); paintCal(); }
  $("calClose").onclick = () => $("calDlg").close();
  $("calPrev").onclick = () => { calMonth.setMonth(calMonth.getMonth() - 1); paintMonth(); };
  $("calNext").onclick = () => { calMonth.setMonth(calMonth.getMonth() + 1); paintMonth(); };
  $("calAddGo").onclick = () => {
    try {
      const w = CAL.parseWhen($("calWhen").value || "", Date.now()); if (!w) { $("calMsg").textContent = "I could not read that time. Try: tomorrow 5pm, friday 10am, 15 dec 7pm."; return; }
      const e = CAL.addEvent({ title: $("calTitleIn").value, start: w.at || w, remind: [Number($("calRemind").value)], repeat: $("calRepeat").value });
      $("calMsg").textContent = "Added: " + e.title + " at " + CAL.fmt(e.start, true) + "."; $("calTitleIn").value = ""; $("calWhen").value = ""; calPick = CAL.startOfDay(e.start); paintCal(); J.gcalAuto && J.gcalAuto("event", e);
    } catch (e) { $("calMsg").textContent = e.message; }
  };
  $("calAlarmGo").onclick = () => {
    try {
      const t = $("calAlarmTime").value; if (!t) { $("calMsg").textContent = "Pick a time for the alarm."; return; }
      const a = CAL.addAlarm({ time: t, label: $("calAlarmLabel").value, days: $("calAlarmRep").value === "daily" ? [0,1,2,3,4,5,6] : $("calAlarmRep").value === "weekdays" ? [1,2,3,4,5] : [] });
      if ($("calAlarmRep").value === "once") { const d = new Date(); const p = t.split(":"); d.setHours(+p[0], +p[1], 0, 0); if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1); CAL.removeAlarm(a.id); CAL.addAlarm({ at: d.getTime(), label: $("calAlarmLabel").value }); }
      $("calAlarmLabel").value = ""; $("calMsg").textContent = "Alarm set."; paintAlarms(); askNotify(); J.gcalAuto && CAL.load().alarms.slice(-1).forEach(x => J.gcalAuto("alarm", x));
    } catch (e) { $("calMsg").textContent = e.message; }
  };
  $("calExport").onclick = () => {
    const blob = new Blob([CAL.toIcs(CAL.load().events)], { type: "text/calendar" }), a = el("a"); a.href = URL.createObjectURL(blob); a.download = "jarvis-calendar.ics"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  $("calImport").onchange = async ev => {
    const f = ev.target.files[0]; if (!f) return; try { const n = CAL.importIcs(await f.text()); $("calMsg").textContent = "Imported " + n + " event(s)."; paintCal(); } catch (e) { $("calMsg").textContent = "That file did not work: " + e.message; } ev.target.value = "";
  };

  // ---------- ringing ----------
  function askNotify() { try { if ("Notification" in window && Notification.permission === "default") Notification.requestPermission(); } catch (e) {} }
  let audioCtx = null, ringTimer = null;
  function beep() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); const t0 = audioCtx.currentTime;
      [0, .25, .5].forEach(o => { const os = audioCtx.createOscillator(), g = audioCtx.createGain(); os.frequency.value = 880; g.gain.setValueAtTime(.0001, t0 + o); g.gain.exponentialRampToValueAtTime(.25, t0 + o + .02); g.gain.exponentialRampToValueAtTime(.0001, t0 + o + .2); os.connect(g); g.connect(audioCtx.destination); os.start(t0 + o); os.stop(t0 + o + .22); });
    } catch (e) {}
  }
  function stopRing() { if (ringTimer) { clearInterval(ringTimer); ringTimer = null; } $("ringDlg").open && $("ringDlg").close(); }
  function ring(items) {
    const first = items[0], text = items.map(i => (i.kind === "alarm" ? "Alarm: " : "Coming up: ") + i.label).join(". ");
    $("ringText").textContent = items.map(i => (i.kind === "alarm" ? "Alarm: " : "Starting soon: ") + i.label).join("\n");
    $("ringSnooze").style.display = first.kind === "alarm" ? "" : "none";
    $("ringSnooze").onclick = () => { items.filter(i => i.kind === "alarm").forEach(i => CAL.snooze(i.id, 10)); stopRing(); add("sys", "Snoozed 10 minutes."); };
    $("ringStop").onclick = stopRing;
    try { if (!$("ringDlg").open) $("ringDlg").showModal(); } catch (e) {}
    beep(); clearInterval(ringTimer); let n = 0; ringTimer = setInterval(() => { if (++n > 20) return stopRing(); beep(); }, 3000);
    add("ai", text); logActivity(text, S.agent);
    try { if ("Notification" in window && Notification.permission === "granted") new Notification("Jarvis", { body: text }); } catch (e) {}
    say(text, "friday");
  }
  let lastTick = Date.now();
  setInterval(() => {
    const now = Date.now(); let d = []; try { d = CAL.due(now, lastTick); } catch (e) {} lastTick = now;
    if (d.length) ring(d);
    if ($("calDlg").open) paintClocks();
  }, 1000);
