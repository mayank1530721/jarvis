// The leads list: every cafe the agents find, what is wrong with its site, and where it is in the sales process.
(function (root) {
  "use strict";
  var J = root.J = root.J || {}, KEY = "jarvis.leads", MAX = 500;
  var SEGMENTS = ["new", "no_website", "weak_website", "busy_premium", "other"];
  var STATUSES = ["found", "audited", "drafted", "pitched", "replied", "sold", "dead"];
  function all() { var l = J.store ? J.store.get(KEY, []) : []; return Array.isArray(l) ? l : []; }
  function save(l) { if (J.store) J.store.set(KEY, l.slice(0, MAX)); }
  function norm(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
  function host(u) { try { return new URL(/^https?:/i.test(u) ? u : "https://" + u).hostname.replace(/^www\./, "").toLowerCase(); } catch (e) { return ""; } }
  function handle(s) { var m = /instagram\.com\/([A-Za-z0-9._]+)/i.exec(String(s || "")) || /^@?([A-Za-z0-9._]{2,30})$/.exec(String(s || "").trim()); return m ? m[1].toLowerCase().replace(/\/+$/, "") : ""; }
  function find(l, q) {
    var id = String(q.id || ""), n = norm(q.name), c = norm(q.city), h = host(q.website), ig = handle(q.instagram);
    return l.filter(function (x) { return (id && x.id === id) || (h && host(x.website) === h) || (ig && handle(x.instagram) === ig) || (n && norm(x.name) === n && (!c || !x.city || norm(x.city) === c)); })[0] || null;
  }
  function clean(s, n) { return String(s == null ? "" : s).replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n || 200); }
  // Adds a cafe, or fills in the missing details of one already listed. Returns { lead, created }.
  function add(d) {
    var name = clean(d && d.name, 80); if (!name) throw new Error("A lead needs the cafe's name.");
    var l = all(), ex = find(l, d), now = Date.now();
    if (ex) {
      ["city", "website", "instagram", "phone", "email", "source", "notes", "segment", "signals", "reviews", "rating"].forEach(function (k) { if (d[k] && !ex[k]) ex[k] = clean(d[k], k === "notes" ? 400 : k === "signals" ? 500 : 200); });
      ex.updated = now; save(l); return { lead: ex, created: false };
    }
    var lead = { id: "L" + now.toString(36) + Math.random().toString(36).slice(2, 5), name: name, city: clean(d.city, 60), website: clean(d.website, 200), instagram: clean(d.instagram, 120), phone: clean(d.phone, 40), email: clean(d.email, 120),
      source: clean(d.source, 200), notes: clean(d.notes, 400), sample: "", segment: clean(d.segment, 20), signals: clean(d.signals, 500), reviews: clean(d.reviews, 20), rating: clean(d.rating, 10), status: "found", score: null, problems: [], opportunities: [], draft: "", history: [{ at: now, status: "found" }], added: now, updated: now };
    l.unshift(lead); save(l); return { lead: lead, created: true };
  }
  function get(id) { return all().filter(function (x) { return x.id === id; })[0] || null; }
  function byHost(u) { var h = host(u); return h ? all().filter(function (x) { return host(x.website) === h; })[0] || null : null; }
  function update(id, patch) {
    var l = all(), x = l.filter(function (y) { return y.id === id; })[0]; if (!x) throw new Error("No such lead.");
    if (patch.status) { if (STATUSES.indexOf(patch.status) < 0) throw new Error("Status must be one of: " + STATUSES.join(", ")); if (patch.status !== x.status) { x.status = patch.status; x.history.push({ at: Date.now(), status: patch.status }); } }
    ["notes", "draft", "website", "instagram", "phone", "email", "city", "sample", "segment", "signals", "reviews", "rating"].forEach(function (k) { if (patch[k] != null) x[k] = clean(patch[k], k === "draft" ? 900 : k === "notes" ? 400 : 200); });
    if (patch.audit) { x.score = patch.audit.score; x.problems = (patch.audit.problems || []).slice(0, 10); x.opportunities = (patch.audit.opportunities || []).slice(0, 10); if (x.status === "found") { x.status = "audited"; x.history.push({ at: Date.now(), status: "audited" }); } }
    x.updated = Date.now(); save(l); return x;
  }
  function remove(id) { save(all().filter(function (x) { return x.id !== id; })); }
  function list(status) { var l = all(); return status && status !== "all" ? l.filter(function (x) { return x.status === status; }) : l; }
  function counts() { var c = { total: 0 }; STATUSES.forEach(function (s) { c[s] = 0; }); all().forEach(function (x) { c.total++; c[x.status] = (c[x.status] || 0) + 1; }); return c; }
  // Today's batch: leads that have a checked draft and have not been pitched, worst websites first (they need us most).
  function batch(n) {
    return all().filter(function (x) { return x.status === "drafted" && x.draft; }).sort(function (a, b) { return (a.score == null ? 101 : a.score) - (b.score == null ? 101 : b.score); }).slice(0, n || 20);
  }
  // ---- follow-ups: a pitched cafe that has not replied gets a nudge after 2 days, a last one 3 days later, then it is marked dead ----
  var DAY = 86400000, WAITS = [2 * DAY, 3 * DAY];
  function pitchedAt(x) { var t = 0; (x.history || []).forEach(function (h) { if (h.status === "pitched") t = Math.max(t, h.at); }); return t; }
  function lastTouch(x) { return Math.max(pitchedAt(x), x.fuAt || 0); }
  function due(now) {
    now = now || Date.now();
    return all().filter(function (x) { var n = x.fu || 0; return x.status === "pitched" && pitchedAt(x) && n < WAITS.length && now - lastTouch(x) >= WAITS[n]; })
      .sort(function (a, b) { return lastTouch(a) - lastTouch(b); });
  }
  // The nudge text. n = how many follow-ups were already sent (0 or 1).
  function nudge(x, n) {
    var nm = clean(x && x.name, 60) || "there";
    return (n || 0) === 0
      ? "Hi " + nm + " team, just checking if you saw my message about getting more Google reviews with a tap card. I can show you a 2-minute demo in person whenever suits you. - Mayank"
      : "Hi " + nm + " team, last message from me. If getting more reviews matters, reply 'demo' and I will come by. If now is not the time, no problem at all. - Mayank";
  }
  function followedUp(id) {
    var l = all(), x = l.filter(function (y) { return y.id === id; })[0]; if (!x) throw new Error("No such lead.");
    x.fu = (x.fu || 0) + 1; x.fuAt = Date.now(); x.updated = x.fuAt; save(l); return x;
  }
  function csv() {
    var cols = ["name", "city", "status", "score", "website", "instagram", "phone", "notes"];
    return cols.join(",") + "\n" + all().map(function (x) { return cols.map(function (c) { var v = String(x[c] == null ? "" : x[c]).replace(/"/g, '""'); return /[",\n]/.test(v) ? '"' + v + '"' : v; }).join(","); }).join("\n");
  }
  J.leads = { SEGMENTS: SEGMENTS, STATUSES: STATUSES, add: add, get: get, byHost: byHost, update: update, remove: remove, list: list, counts: counts, batch: batch, due: due, nudge: nudge, followedUp: followedUp, csv: csv, host: host, handle: handle };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
