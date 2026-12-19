// Google Calendar link. Events and alarms made in Jarvis are pushed to the user's Google Calendar, which the phone and the laptop's own
// calendar app (Windows Calendar / Outlook, if the Google account is added there) already sync, so they ring even when Jarvis is closed.
"use strict";
  const GKEY = "jarvis.gcalCache", gConnected = () => !!gToken && Date.now() < gExp - 60000;
  const tzName = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Calcutta"; } catch (e) { return "Asia/Calcutta"; } };
  async function greq(method, path, body, gesture) {
    if (!gesture && !gConnected()) throw new Error("not connected");
    let t = await token(false);
    const go = tk => fetch("https://www.googleapis.com/calendar/v3/" + path, { method, headers: { Authorization: "Bearer " + tk, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    let r = await go(t); if (r.status === 401 && gesture) r = await go(await token(true));
    if (r.status === 204) return {};
    if (!r.ok) { let m = ""; try { m = (await r.json()).error.message; } catch (e) {} throw new Error("Google Calendar refused it (" + r.status + ")" + (m ? ": " + m : "") + (r.status === 403 ? ". Enable the Google Calendar API in your Google Cloud project, then press Connect Gmail again." : "")); }
    return r.json();
  }
  async function pushOne(kind, o, gesture) {
    if (o.gid) return o.gid;
    const body = CAL.toGoogle(kind, o, tzName()); if (!body) return "";
    const r = await greq("POST", "calendars/primary/events", body, gesture); CAL.setGid(kind, o.id, r.id); return r.id;
  }
  CAL.onRemove = (kind, o) => { if (o && o.gid && gConnected()) greq("DELETE", "calendars/primary/events/" + encodeURIComponent(o.gid)).catch(() => {}); };
  // Called after every new event or alarm: pushes straight away while Google is connected in this session.
  J.gcalAuto = (kind, o) => { if (gConnected()) pushOne(kind, o).then(() => { try { paintCal(); } catch (e) {} }).catch(() => {}); };
  async function pull() {
    const from = new Date(); from.setHours(0, 0, 0, 0);
    const r = await greq("GET", "calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=60&timeMin=" + encodeURIComponent(from.toISOString()) + "&timeMax=" + encodeURIComponent(new Date(from.getTime() + 21 * 86400000).toISOString()), null, true);
    const mine = new Set(CAL.load().events.concat(CAL.load().alarms).map(x => x.gid).filter(Boolean));
    const list = (r.items || []).filter(e => e.start && e.start.dateTime && !mine.has(e.id) && !mine.has(e.recurringEventId)).map(e => ({ id: e.id, title: String(e.summary || "(no title)").slice(0, 120), start: Date.parse(e.start.dateTime), end: Date.parse(e.end && e.end.dateTime) || 0 }));
    store.set(GKEY, list); return list;
  }
  // After an email to a cafe goes out: a reminder in 3 days at 11:00 to check for a reply and follow up once.
  J.gcalFollowUp = async name => {
    const d = new Date(); d.setDate(d.getDate() + 3); d.setHours(11, 0, 0, 0); const e = new Date(d.getTime() + 15 * 60000), tz = tzName();
    return greq("POST", "calendars/primary/events", { summary: "Follow up: " + String(name).slice(0, 80), description: "Check for a reply from " + name + ". If none, send one short follow-up, then stop.", start: { dateTime: d.toISOString(), timeZone: tz }, end: { dateTime: e.toISOString(), timeZone: tz } }, true);
  };
  J.gcalCache = () => store.get(GKEY, []) || [];
  async function syncAll() {
    const d = CAL.load(); let n = 0;
    for (const e of d.events) if (!e.gid) { await pushOne("event", e, true); n++; }
    for (const a of d.alarms) if (!a.gid && a.enabled) { await pushOne("alarm", a, true); n++; }
    const got = await pull(); return "Sent " + n + " to Google Calendar and read " + got.length + " other event(s) from the next 3 weeks.";
  }
  $("calGoogle").onclick = async () => {
    const m = $("calGStat"); m.textContent = "Opening Google..."; $("calGoogle").disabled = true;
    try { m.textContent = await syncAll(); paintCal(); } catch (e) { m.textContent = e.message; }
    $("calGoogle").disabled = false;
  };
