// Automation diary + daily briefing + the agents' sense of time. Pure logic (no DOM) so it is tested in Node.
(function (root) {
  "use strict";
  var J = root.J = root.J || {};
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function clock(d) { var h = d.getHours(), m = d.getMinutes(); return (h % 12 || 12) + ":" + pad(m) + (h < 12 ? " am" : " pm"); }
  function tzName() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { return ""; } }
  // "Monday 7 December 2026, 3:07 am (Asia/Calcutta)"
  function nowText(d) { d = d || new Date(); var tz = tzName(); return DAYS[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear() + ", " + clock(d) + (tz ? " (" + tz + ")" : ""); }
  function greeting(d) { var h = (d || new Date()).getHours(); return h < 5 ? "Hello, you are up late" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : h < 22 ? "Good evening" : "Good night"; }
  function dayStart(ms) { var d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }

  // diary: [{t, kind: made|posted|failed|planned, title, series, ep, note}]
  function add(list, ev, now) { var l = (list || []).slice(); l.push({ t: now || Date.now(), kind: ev.kind, title: String(ev.title || "").slice(0, 100), series: ev.series || "", ep: ev.ep || 0, note: String(ev.note || "").slice(0, 160) }); return l.slice(-600); }
  function count(list, from, to) { var o = { made: 0, posted: 0, failed: 0, last: null }; (list || []).forEach(function (e) { if (e.t >= from && e.t < to) { if (o[e.kind] != null) o[e.kind]++; if (e.kind === "posted") o.last = e; } }); return o; }
  function today(list, now) { var s = dayStart(now || Date.now()); return count(list, s, s + 86400000); }
  function week(list, now) {   // the last 7 days, oldest first
    now = now || Date.now(); var s0 = dayStart(now), out = [], i; for (i = 6; i >= 0; i--) { var a = new Date(s0).setDate(new Date(s0).getDate() - i), b = new Date(a).setDate(new Date(a).getDate() + 1), c = count(list, a, b); out.push({ label: DAYS[new Date(a).getDay()].slice(0, 3), date: a, made: c.made, posted: c.posted, failed: c.failed }); }
    return out;
  }
  function isAsk(text) {
    var t = String(text || "").trim().toLowerCase().replace(/[?!.,]+/g, " ").replace(/\s+/g, " ").trim();
    return /^(hey |hi |hello |ok |okay )?jarvis( are)?( you)?( there| up| awake| online| here| around)?$/.test(t) || /^(hey |hi |hello )?jarvis (are )?you (there|up|awake|online|here)$/.test(t) ||
      /^(hey jarvis |jarvis )?(give me |show me |any |what.?s |whats |what is )?((the|my|today.?s|daily) )*(updates?|status|progress|report|briefing|news)( on (the )?(automation|videos|channel|everything))?( today| please)?$/.test(t) ||
      /^(hey jarvis |jarvis )?(update me|brief me|catch me up|how.?s the automation( going)?|how is the automation( going)?|how are the videos( going)?)( please)?$/.test(t);
  }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
  // opt: { enabled, perDay, hour, youtubeOK, series:{title, done, total, next}, lastRunNote }
  function briefing(list, opt, nowMs) {
    opt = opt || {}; nowMs = nowMs || Date.now(); var d = new Date(nowMs), L = [], td = today(list, nowMs), wk = week(list, nowMs), y = wk[5];
    L.push(greeting(d) + ". It is " + nowText(d) + ".");
    if (opt.enabled) L.push("Autopilot is ON: " + plural(opt.perDay || 1, "video") + " a day from " + (opt.hour != null ? (opt.hour % 12 || 12) + (opt.hour < 12 ? " am" : " pm") : "the set time") + ", posted to YouTube only. It runs only while this page is open.");
    else L.push("Autopilot is OFF. Turn it on in Progress to make and post videos by itself.");
    L.push("Today: " + plural(td.made, "video") + " made, " + td.posted + " posted" + (td.failed ? ", " + td.failed + " failed" : "") + ".");
    if (y.made || y.posted || y.failed) L.push("Yesterday: " + y.made + " made, " + y.posted + " posted" + (y.failed ? ", " + y.failed + " failed" : "") + ".");
    var tm = 0, tp = 0, tf = 0; wk.forEach(function (x) { tm += x.made; tp += x.posted; tf += x.failed; });
    L.push("Last 7 days: " + tm + " made, " + tp + " posted" + (tf ? ", " + tf + " failed" : "") + ".");
    if (td.last) L.push("Latest post: \"" + td.last.title + "\" at " + clock(new Date(td.last.t)) + ".");
    else { var lp = null; (list || []).forEach(function (e) { if (e.kind === "posted") lp = e; }); if (lp) L.push("Last post: \"" + lp.title + "\" on " + DAYS[new Date(lp.t).getDay()] + ".") }
    if (opt.series) L.push("Series \"" + opt.series.title + "\": " + opt.series.done + " of " + opt.series.total + " episodes done" + (opt.series.next ? "; next is " + opt.series.next + "." : ". The series is finished; plan a new one."));
    var lf = null; (list || []).forEach(function (e) { if (e.kind === "failed") lf = e; });
    if (lf && nowMs - lf.t < 3 * 86400000) L.push("Needs you: the last problem was \"" + (lf.note || lf.title) + "\" on " + DAYS[new Date(lf.t).getDay()] + ".");
    if (opt.enabled && opt.youtubeOK === false) L.push("Needs you: YouTube is not connected in Uplika, so nothing can be posted.");
    return L.join("\n");
  }
  function spoken(text) { return String(text).replace(/\n+/g, " ").replace(/"/g, ""); }

  J.daily = { nowText: nowText, greeting: greeting, add: add, today: today, week: week, isAsk: isAsk, briefing: briefing, spoken: spoken, dayStart: dayStart, tzName: tzName };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
