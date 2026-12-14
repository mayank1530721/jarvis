// Email and WhatsApp helpers for cafe outreach. Pure logic (no network) so it can be tested; app-gmail.js does the Google sign-in and sending.
(function (root) {
  "use strict";
  var J = root.J = root.J || {};
  var CAP = 25;   // a new or small Gmail account that sends many cold emails gets flagged, so Jarvis stops here for the day
  var EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
  var JUNK = /(@(sentry|wixpress|example|domain|email|yoursite|yourdomain|2x|3x)\b|\.(png|jpe?g|gif|svg|webp|css|js)$|^(noreply|no-reply|donotreply|u003e)@)/i;
  function validEmail(s) { s = String(s || "").trim(); return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(s) && s.length <= 120 && !JUNK.test(s); }
  // The cafe's own contact address from its page: mailto links first, then any address written in the text.
  function emailsFrom(html) {
    var h = String(html || ""), out = [], m, mt = /mailto:([^"'?\s<>]+)/gi;
    while ((m = mt.exec(h))) { var e = decodeURIComponent(m[1]).trim().toLowerCase(); if (validEmail(e) && out.indexOf(e) < 0) out.push(e); }
    (h.match(EMAIL_RE) || []).forEach(function (x) { x = x.toLowerCase(); if (validEmail(x) && out.indexOf(x) < 0) out.push(x); });
    return out.slice(0, 3);
  }
  // Indian mobile numbers are written many ways; wa.me needs country code plus digits only.
  function waNumber(phone) {
    var d = String(phone || "").replace(/\D/g, "");
    if (d.length === 11 && d[0] === "0") d = d.slice(1);
    if (d.length === 10 && /^[6-9]/.test(d)) d = "91" + d;
    return d.length >= 11 && d.length <= 15 ? d : "";
  }
  function waUrl(phone, text) { var n = waNumber(phone); return n ? "https://wa.me/" + n + (text ? "?text=" + encodeURIComponent(text) : "") : ""; }
  var OPT_OUT = "\n\nIf this is not relevant, just reply \"stop\" and I will not write again.";
  function withOptOut(body) { body = String(body || "").trim(); return /reply\s+"?stop/i.test(body) ? body : body + OPT_OUT; }
  function composeUrl(to, subject, body) { return "https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(to) + "&su=" + encodeURIComponent(subject || "") + "&body=" + encodeURIComponent(body || ""); }
  function b64url(bytes) { var s = "", i; for (i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return (typeof btoa === "function" ? btoa(s) : Buffer.from(s, "binary").toString("base64")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function utf8(s) { return typeof TextEncoder === "function" ? new TextEncoder().encode(s) : Buffer.from(s, "utf8"); }
  function header(v) { v = String(v || "").replace(/[\r\n]+/g, " ").trim(); return /^[\x20-\x7e]*$/.test(v) ? v : "=?UTF-8?B?" + (typeof btoa === "function" ? btoa(String.fromCharCode.apply(null, Array.from(utf8(v)))) : Buffer.from(v, "utf8").toString("base64")) + "?="; }
  // The message Gmail's API wants: an RFC 2822 email, base64url encoded. Header injection (line breaks in To/Subject) is refused.
  function raw(o) {
    if (!validEmail(o.to)) throw new Error("That is not a valid email address.");
    if (/[\r\n]/.test(String(o.to)) || /[\r\n]/.test(String(o.subject || ""))) throw new Error("Line breaks are not allowed in the address or subject.");
    if (!String(o.subject || "").trim()) throw new Error("Add a subject.");
    if (!String(o.body || "").trim()) throw new Error("The message is empty.");
    var msg = "To: " + o.to.trim() + "\r\nSubject: " + header(o.subject) + "\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit\r\n\r\n" + String(o.body).replace(/\r?\n/g, "\r\n");
    return b64url(utf8(msg));
  }
  function dayKey(now) { var d = new Date(now == null ? Date.now() : now); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function log() { try { return J.store.get("jarvis.mailLog", []) || []; } catch (e) { return []; } }
  function sentToday(now) { var k = dayKey(now); return log().filter(function (x) { return x.day === k; }).length; }
  function canSend(now) { var n = sentToday(now); return { ok: n < CAP, sent: n, cap: CAP }; }
  function record(to, subject, now) { var l = log(); l.push({ day: dayKey(now), at: now == null ? Date.now() : now, to: to, subject: String(subject || "").slice(0, 120) }); J.store.set("jarvis.mailLog", l.slice(-300)); }
  // Reply check: only mail FROM a lead's own address is looked at, and only the subject line and a short snippet are kept.
  function replyQuery(email) { return "from:" + String(email).trim() + " newer_than:45d"; }
  function snippetClean(t) { return String(t || "").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ").trim().slice(0, 160); }
  J.gmail = { replyQuery: replyQuery, snippetClean: snippetClean, CAP: CAP, validEmail: validEmail, emailsFrom: emailsFrom, waNumber: waNumber, waUrl: waUrl, withOptOut: withOptOut, composeUrl: composeUrl, raw: raw, sentToday: sentToday, canSend: canSend, record: record };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
