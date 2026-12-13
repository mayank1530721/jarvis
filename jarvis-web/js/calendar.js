// Calendar, reminders and alarms. Pure logic with no DOM, so it is easy to test. Events and alarms live in this browser (J.store);
// .ics import/export and an "Add to Google Calendar" link connect it to other calendars without any account or key.
(function (root) {
  "use strict";
  var J = root.J = root.J || {}, KEY = "jarvis.calendar", MIN = 60000, DAY = 86400000;
  var DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  var MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  function load() { var d = J.store ? J.store.get(KEY, null) : null; d = d && typeof d === "object" ? d : {}; return { events: Array.isArray(d.events) ? d.events : [], alarms: Array.isArray(d.alarms) ? d.alarms : [], fired: d.fired && typeof d.fired === "object" ? d.fired : {} }; }
  function save(d) { var keys = Object.keys(d.fired); if (keys.length > 400) keys.slice(0, keys.length - 300).forEach(function (k) { delete d.fired[k]; }); if (J.store) J.store.set(KEY, d); }
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function clean(s, n) { return String(s == null ? "" : s).replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n || 200); }
  function startOfDay(ms) { var d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); }

  // ---- understanding "tomorrow 5pm", "in 2 hours", "friday 9:30", "15 dec at 4 pm", ISO dates ----
  function timeIn(text) {
    var m = /\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)\b/i.exec(text) || /\b(?:at\s+)?(\d{1,2}):(\d{2})\b/.exec(text) || /\bat\s+(\d{1,2})\b/i.exec(text);
    if (!m) return /\bnoon\b/i.test(text) ? [12, 0] : /\bmidnight\b/i.test(text) ? [0, 0] : null;
    var h = +m[1], mi = m[2] ? +m[2] : 0, ap = (m[3] || "").toLowerCase().replace(/\./g, "");
    if (ap === "pm" && h < 12) h += 12; if (ap === "am" && h === 12) h = 0;
    return h > 23 || mi > 59 ? null : [h, mi];
  }
  function parseWhen(text, now) {
    var t = String(text || "").trim(), lower = t.toLowerCase(); now = now == null ? Date.now() : now; if (!t) return null;
    if (/^\d{4}-\d{2}-\d{2}([t ]\d{2}:\d{2}(:\d{2})?)?(z|[+-]\d{2}:?\d{2})?$/i.test(t)) { var iso = new Date(t.replace(" ", "T")).getTime(); return isNaN(iso) ? null : iso; }
    var rel = /\bin\s+(\d+(?:\.\d+)?|an?|half an)\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?)\b/.exec(lower);
    if (rel) { var n = rel[1] === "a" || rel[1] === "an" ? 1 : rel[1] === "half an" ? .5 : +rel[1], u = rel[2][0] === "s" ? 1000 : rel[2][0] === "m" ? MIN : rel[2][0] === "h" ? 60 * MIN : rel[2][0] === "d" ? DAY : 7 * DAY; return now + Math.round(n * u); }
    var tm = timeIn(lower), base = null, d = new Date(now);
    if (/\btomorrow\b/.test(lower)) base = startOfDay(now) + DAY;
    else if (/\bday after tomorrow\b/.test(lower)) base = startOfDay(now) + 2 * DAY;
    else if (/\btoday\b|\btonight\b/.test(lower)) { base = startOfDay(now); if (!tm && /tonight/.test(lower)) tm = [20, 0]; }
    else {
      var wd = DAYS.findIndex(function (x) { return new RegExp("\\b" + x.slice(0, 3) + "(?:" + x.slice(3) + ")?\\b").test(lower); });
      if (wd >= 0) { var diff = (wd - d.getDay() + 7) % 7; if (diff === 0 && (/\bnext\b/.test(lower) || !tm || (tm && startOfDay(now) + tm[0] * 3600000 + tm[1] * MIN <= now))) diff = 7; if (/\bnext\b/.test(lower) && diff < 7 && diff > 0 && false) diff += 7; base = startOfDay(now) + diff * DAY; }
      else {
        var md = new RegExp("\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(" + MONTHS.join("|") + ")[a-z]*\\b").exec(lower) || null, dm = md ? null : new RegExp("\\b(" + MONTHS.join("|") + ")[a-z]*\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b").exec(lower);
        if (md || dm) { var day = md ? +md[1] : +dm[2], mon = MONTHS.indexOf(md ? md[2] : dm[1]), yr = d.getFullYear(), c = new Date(yr, mon, day); if (c.getTime() + DAY <= now) c = new Date(yr + 1, mon, day); base = c.getTime(); }
      }
    }
    if (base == null && tm) { base = startOfDay(now); var at = base + tm[0] * 3600000 + tm[1] * MIN; if (at <= now) base += DAY; }
    if (base == null) return null;
    var tt = tm || [9, 0], out = new Date(base); out.setHours(tt[0], tt[1], 0, 0); return out.getTime();
  }

  // ---- events (with simple repeats) ----
  function addMonths(ms, n) { var d = new Date(ms), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return d.getTime(); }
  function occurrences(ev, from, to) {
    var out = [], s = ev.start, len = Math.max(0, (ev.end || ev.start) - ev.start), rep = ev.repeat || "none", i, at;
    if (rep === "none") { if (s <= to && s + len >= from) out.push(s); return out; }
    for (i = 0; i < 800; i++) {
      at = rep === "daily" ? s + i * DAY : rep === "weekly" ? s + i * 7 * DAY : rep === "monthly" ? addMonths(s, i) : rep === "weekdays" ? null : s;
      if (rep === "weekdays") { var dd = new Date(s + i * DAY).getDay(); if (dd === 0 || dd === 6) continue; at = s + i * DAY; }
      if (at > to) break; if (at + len >= from) out.push(at);
    }
    return out;
  }
  function addEvent(d) {
    var title = clean(d && d.title, 120); if (!title) throw new Error("An event needs a title.");
    var start = +d.start; if (!start || isNaN(start)) throw new Error("An event needs a start time.");
    var data = load(), ev = { id: uid("E"), title: title, start: start, end: d.end && +d.end > start ? +d.end : start + 60 * MIN, allDay: !!d.allDay, notes: clean(d.notes, 400), location: clean(d.location, 120),
      remind: (Array.isArray(d.remind) ? d.remind : [d.remind == null ? 10 : d.remind]).map(Number).filter(function (n) { return n >= 0 && n <= 10080; }).slice(0, 3), repeat: ["daily", "weekly", "monthly", "weekdays"].indexOf(d.repeat) >= 0 ? d.repeat : "none", source: d.source || "local" };
    data.events.push(ev); save(data); return ev;
  }
  function removeEvent(idOrTitle) {
    var data = load(), q = String(idOrTitle || "").toLowerCase(), n = data.events.length;
    var hit = data.events.filter(function (e) { return e.id === idOrTitle; }); if (!hit.length) hit = data.events.filter(function (e) { return e.title.toLowerCase() === q; }); if (!hit.length && q.length > 2) hit = data.events.filter(function (e) { return e.title.toLowerCase().indexOf(q) >= 0; });
    if (hit.length > 1) { var up = hit.filter(function (e) { return occurrences(e, Date.now(), Date.now() + 365 * DAY).length; }); if (up.length) hit = [up.sort(function (a, b) { return a.start - b.start; })[0]]; }
    if (!hit.length) return null; var gone = hit[0]; data.events = data.events.filter(function (e) { return e.id !== gone.id; }); save(data); if (J.calendar && J.calendar.onRemove) J.calendar.onRemove("event", gone); return data.events.length < n ? gone : null;
  }
  function between(from, to) {
    var out = []; load().events.forEach(function (e) { occurrences(e, from, to).forEach(function (s) { out.push({ ev: e, start: s, end: s + Math.max(0, (e.end || e.start) - e.start) }); }); });
    return out.sort(function (a, b) { return a.start - b.start; });
  }
  function upcoming(now, days) { now = now == null ? Date.now() : now; return between(now, now + (days || 7) * DAY).filter(function (o) { return o.end >= now; }); }

  // ---- alarms: one-shot at a time, or a repeating clock time on chosen days ----
  function addAlarm(d) {
    var data = load(), a = { id: uid("A"), label: clean(d && d.label, 80) || "Alarm", enabled: true, snoozeUntil: 0 };
    if (d.time && /^\d{1,2}:\d{2}$/.test(d.time)) { var p = d.time.split(":").map(Number); if (p[0] > 23 || p[1] > 59) throw new Error("Use a time like 07:30."); a.time = ("0" + p[0]).slice(-2) + ":" + p[1]; a.time = ("0" + p[0]).slice(-2) + ":" + ("0" + p[1]).slice(-2); a.days = Array.isArray(d.days) ? d.days.map(Number).filter(function (n) { return n >= 0 && n <= 6; }) : []; if (!a.days.length && !d.repeat) a.days = []; a.repeat = !!(d.repeat || a.days.length); }
    else if (d.at && +d.at) { a.at = +d.at; a.repeat = false; } else throw new Error("An alarm needs a time.");
    data.alarms.push(a); save(data); return a;
  }
  function removeAlarm(idOrLabel) {
    var data = load(), q = String(idOrLabel || "").toLowerCase(), hit = data.alarms.filter(function (a) { return a.id === idOrLabel; });
    if (!hit.length) hit = data.alarms.filter(function (a) { return a.label.toLowerCase() === q; }); if (!hit.length && q) hit = data.alarms.filter(function (a) { return a.label.toLowerCase().indexOf(q) >= 0; }); if (!hit.length) return null;
    data.alarms = data.alarms.filter(function (a) { return a.id !== hit[0].id; }); save(data); if (J.calendar && J.calendar.onRemove) J.calendar.onRemove("alarm", hit[0]); return hit[0];
  }
  function setAlarmEnabled(id, on) { var data = load(); data.alarms.forEach(function (a) { if (a.id === id) a.enabled = !!on; }); save(data); }
  // The next time this alarm rings after `after`, or 0 when it never will again.
  function nextRing(a, after) {
    if (!a.enabled) return 0; if (a.snoozeUntil && a.snoozeUntil > after) return a.snoozeUntil;
    if (a.at) return a.at > after ? a.at : 0;
    var p = String(a.time || "").split(":").map(Number), d = new Date(after), i, c; if (p.length < 2 || isNaN(p[0])) return 0;
    for (i = 0; i < 8; i++) { c = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i, p[0], p[1], 0, 0).getTime(); if (c > after && (!a.days || !a.days.length || a.days.indexOf(new Date(c).getDay()) >= 0)) return c; }
    return 0;
  }
  // What should ring or remind between the last check and now. Marks them as fired so they ring once.
  function due(now, last) {
    var data = load(), out = [], changed = false; last = last || now - 2000;
    data.alarms.forEach(function (a) {
      var nx = nextRing(a, last); if (nx && nx <= now) { out.push({ kind: "alarm", id: a.id, label: a.label, at: nx }); if (a.snoozeUntil && a.snoozeUntil <= now) a.snoozeUntil = 0; if (!a.repeat) a.enabled = false; changed = true; }
    });
    data.events.forEach(function (e) {
      (e.remind || []).forEach(function (r) { occurrences(e, last, now + r * MIN + DAY).forEach(function (s) { var at = s - r * MIN, k = e.id + "@" + s + "@" + r; if (at > last && at <= now && !data.fired[k]) { data.fired[k] = now; changed = true; out.push({ kind: "event", id: e.id, label: e.title, at: s, minutes: r }); } }); });
    });
    if (changed) save(data); return out;
  }
  function snooze(id, minutes, now) { var data = load(); data.alarms.forEach(function (a) { if (a.id === id) { a.enabled = true; a.snoozeUntil = (now || Date.now()) + (minutes || 5) * MIN; } }); save(data); }

  // ---- .ics (the format Google, Apple and Outlook calendars import and export) ----
  function pad(n) { return ("0" + n).slice(-2); }
  function icsDate(ms) { var d = new Date(ms); return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + "T" + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + "Z"; }
  function esc(s) { return String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); }
  function unesc(s) { return String(s || "").replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1"); }
  function toIcs(events) {
    var L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Jarvis//Calendar//EN", "CALSCALE:GREGORIAN"];
    (events || load().events).forEach(function (e) {
      L.push("BEGIN:VEVENT", "UID:" + e.id + "@jarvis", "DTSTAMP:" + icsDate(Date.now()), "DTSTART:" + icsDate(e.start), "DTEND:" + icsDate(e.end || e.start + 60 * MIN), "SUMMARY:" + esc(e.title));
      if (e.notes) L.push("DESCRIPTION:" + esc(e.notes)); if (e.location) L.push("LOCATION:" + esc(e.location));
      var rr = { daily: "DAILY", weekly: "WEEKLY", monthly: "MONTHLY" }[e.repeat]; if (rr) L.push("RRULE:FREQ=" + rr); else if (e.repeat === "weekdays") L.push("RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR");
      (e.remind || []).forEach(function (r) { L.push("BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + esc(e.title), "TRIGGER:-PT" + r + "M", "END:VALARM"); });
      L.push("END:VEVENT");
    });
    L.push("END:VCALENDAR"); return L.join("\r\n");
  }
  function icsTime(v, params) {
    var m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(String(v || "").trim()); if (!m) return null;
    if (m[4] == null) return { ms: new Date(+m[1], +m[2] - 1, +m[3]).getTime(), allDay: true };
    return { ms: m[7] ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) : new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)).getTime(), allDay: false };
  }
  function parseIcs(text) {
    var lines = String(text || "").replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "").split(/\r?\n/), out = [], cur = null, alarm = false;
    lines.forEach(function (ln) {
      if (/^BEGIN:VEVENT/i.test(ln)) { cur = { remind: [] }; alarm = false; return; }
      if (/^END:VEVENT/i.test(ln)) { if (cur && cur.title && cur.start) out.push(cur); cur = null; return; }
      if (!cur) return; if (/^BEGIN:VALARM/i.test(ln)) { alarm = true; return; } if (/^END:VALARM/i.test(ln)) { alarm = false; return; }
      var i = ln.indexOf(":"); if (i < 0) return; var head = ln.slice(0, i), val = ln.slice(i + 1), name = head.split(";")[0].toUpperCase();
      if (alarm) { if (name === "TRIGGER") { var tr = /^-P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i.exec(val); if (tr) cur.remind.push((+tr[1] || 0) * 1440 + (+tr[2] || 0) * 60 + (+tr[3] || 0)); } return; }
      if (name === "SUMMARY") cur.title = unesc(val); else if (name === "DESCRIPTION") cur.notes = unesc(val); else if (name === "LOCATION") cur.location = unesc(val);
      else if (name === "DTSTART") { var s = icsTime(val); if (s) { cur.start = s.ms; cur.allDay = s.allDay; } } else if (name === "DTEND") { var e = icsTime(val); if (e) cur.end = e.ms; }
      else if (name === "RRULE") { var f = /FREQ=(DAILY|WEEKLY|MONTHLY)/i.exec(val); if (f) cur.repeat = f[1].toLowerCase(); if (/BYDAY=MO,TU,WE,TH,FR/i.test(val)) cur.repeat = "weekdays"; }
    });
    return out;
  }
  function importIcs(text) { var n = 0, have = load().events.map(function (e) { return e.title + "@" + e.start; }); parseIcs(text).forEach(function (e) { if (have.indexOf(e.title + "@" + e.start) >= 0) return; e.source = "ics"; if (!e.remind.length) e.remind = [10]; try { addEvent(e); n++; } catch (x) { /* skip bad events */ } }); return n; }
  function googleLink(e) {
    var f = function (ms) { return icsDate(ms); };
    return "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(e.title) + "&dates=" + f(e.start) + "/" + f(e.end || e.start + 60 * MIN) + (e.notes ? "&details=" + encodeURIComponent(e.notes) : "") + (e.location ? "&location=" + encodeURIComponent(e.location) : "") + (e.repeat === "daily" ? "&recur=RRULE:FREQ=DAILY" : e.repeat === "weekly" ? "&recur=RRULE:FREQ=WEEKLY" : e.repeat === "monthly" ? "&recur=RRULE:FREQ=MONTHLY" : "");
  }
  function fmt(ms, withDate) { var d = new Date(ms), h = d.getHours(), t = (h % 12 || 12) + ":" + pad(d.getMinutes()) + (h < 12 ? " am" : " pm"); return withDate === false ? t : d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }) + ", " + t; }
  // Google Calendar bodies. An event or alarm pushed there rings on the phone and in the laptop's own calendar app even when Jarvis is closed.
  function iso(ms) { return new Date(ms).toISOString(); }
  var BYDAY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
  function toGoogle(kind, o, tz, now) {
    tz = tz || "Asia/Calcutta";
    if (kind === "event") {
      var b = { summary: o.title, description: o.notes || "", start: { dateTime: iso(o.start), timeZone: tz }, end: { dateTime: iso(o.end || o.start + 3600000), timeZone: tz }, reminders: { useDefault: false, overrides: (o.remind && o.remind.length ? o.remind : [10]).map(function (m) { return { method: "popup", minutes: m }; }) } };
      if (o.location) b.location = o.location;
      var r = { daily: "RRULE:FREQ=DAILY", weekly: "RRULE:FREQ=WEEKLY", monthly: "RRULE:FREQ=MONTHLY", weekdays: "RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR" }[o.repeat]; if (r) b.recurrence = [r];
      return b;
    }
    var at = nextRing(o, now == null ? Date.now() : now); if (!at) return null;
    var a = { summary: "\u23F0 " + o.label, start: { dateTime: iso(at), timeZone: tz }, end: { dateTime: iso(at + 15 * 60000), timeZone: tz }, reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 0 }] } };
    if (o.repeat) a.recurrence = ["RRULE:FREQ=WEEKLY;BYDAY=" + ((o.days && o.days.length ? o.days : [0, 1, 2, 3, 4, 5, 6]).map(function (d) { return BYDAY[d]; }).join(","))];
    return a;
  }
  function setGid(kind, id, gid) { var d = load(), l = kind === "event" ? d.events : d.alarms; l.forEach(function (x) { if (x.id === id) x.gid = gid || ""; }); save(d); }
  J.calendar = { toGoogle: toGoogle, setGid: setGid, load: load, parseWhen: parseWhen, addEvent: addEvent, removeEvent: removeEvent, between: between, upcoming: upcoming, occurrences: occurrences, addAlarm: addAlarm, removeAlarm: removeAlarm, setAlarmEnabled: setAlarmEnabled, nextRing: nextRing, due: due, snooze: snooze, toIcs: toIcs, parseIcs: parseIcs, importIcs: importIcs, googleLink: googleLink, fmt: fmt, startOfDay: startOfDay };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
