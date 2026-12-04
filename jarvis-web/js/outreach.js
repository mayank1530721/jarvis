// Safety check for sales messages to cafes. FRIDAY writes the draft; this decides whether it may be shown.
// It catches: placeholders, claims about the website that the audit did not find, invented numbers, hype and guarantees.
(function (root) {
  "use strict";
  var J = root.J = root.J || {};
  function norm(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
  // Words in a draft that claim something about the site -> the audit problem that must back it up.
  var CLAIMS = [
    { say: /\b(phone|mobile|small screen|zoom)/i, need: /phones|mobile|viewport/i, label: "that it does not work well on phones" },
    { say: /\b(outdated|out of date|old[- ]fashioned|dated|old[- ]looking|abandoned)\b/i, need: /old-fashioned|dated|footer|old web|abandoned|template|Flash/i, label: "that it looks outdated" },
    { say: /\b(no|without|missing|lack)\b[^.!?]{0,30}\b(pictures|photos|images)\b|\bfew (pictures|photos|images)\b/i, need: /pictures/i, label: "that it has few pictures" },
    { say: /\b(no|without|missing|lack)\b[^.!?]{0,30}\bmenu\b/i, need: /menu/i, label: "that it has no menu" },
    { say: /\b(not secure|no https|security warning)\b/i, need: /secure/i, label: "that it is not secure" },
    { say: /\b(slow|loads slowly|takes ages)\b/i, need: /^$/, label: "that it is slow (this is not measured, so it cannot be claimed)" },
    { say: /\b(broken|not working|down|crash)/i, need: /^$/, label: "that it is broken (this is not measured, so it cannot be claimed)" }
  ];
  var HYPE = /(guarantee|100\s*%|#1\b|number one|double your|triple your|increase (your )?(sales|revenue|customers|footfall)|go viral|last chance|only today|limited time|act now|risk[- ]free)/i;
  var FAKE_TIES = /\b(we met|as we discussed|as discussed|following our (call|chat)|your customers (told|said)|i (ate|ordered|visited) (at|your) (cafe|restaurant|place)|loved the (coffee|food))\b/i;
  function emojiCount(s) { return (String(s).match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu) || []).length; }
  // draft: text; ctx: { cafe, audit (result of J.sitecheck), offer (text the user wrote: prices/terms allowed in the message) }
  function check(draft, ctx) {
    ctx = ctx || {}; var d = String(draft || ""), why = [], audit = ctx.audit, problems = audit && audit.reachable ? audit.problems.join(" | ") : "";
    var isReply = ctx.kind === "reply", lead = ctx.lead || {}, leadFacts = [lead.signals, lead.reviews, lead.rating, lead.notes].join(" ");
    if (/\b(newly|recently|just|brand[- ]new|new)\s+(opened|launched)|congrat\w*[^.!?]{0,30}(opening|launch)|grand opening|your (new|recent) (cafe|opening)/i.test(d) && !(lead.segment === "new" && String(lead.signals || "").trim())) why.push("It says the cafe is newly opened, but no source for that is saved on this lead (segment new with evidence).");
    if (/\b(few|low|not many|only a handful of|limited)\s+(google\s+)?reviews|reviews? (are|is) (low|few)|low(er)? rating|rating is low/i.test(d) && !/\d/.test(String(lead.reviews || "") + String(lead.rating || ""))) why.push("It says the cafe has few or low reviews, but no review count or rating is saved on this lead.");
    if (/\b(busy|crowded|packed|always full|long (queues|waits?)|rush)\b/i.test(d) && !(lead.segment === "busy_premium" && String(lead.signals || "").trim())) why.push("It says the cafe is busy or crowded, but no evidence of that is saved on this lead.");
    if (d.trim().length < (isReply ? 25 : 60)) why.push("The message is too short.");
    if (d.length > 700) why.push("The message is too long for a first message (keep it under 700 characters).");
    if (/\[[^\]]*\]|\{\{|\}\}|<[a-z ]+>|\bXXX+\b|lorem ipsum|\bTODO\b|\bYOUR NAME\b/i.test(d)) why.push("It still has a placeholder such as [Name] that was never filled in.");
    if (ctx.cafe && norm(d).indexOf(norm(ctx.cafe)) < 0) why.push("It does not use the cafe's name (" + ctx.cafe + "), so it looks like a mass message.");
    var claimedSite = /\b(your (website|site|web page)|(visited|looked at|checked|saw)\b[^.!?]{0,30}\b(website|site))\b/i.test(d);
    if (claimedSite && !(audit && audit.reachable)) why.push("It talks about the cafe's website, but the website was not audited, so nothing about it is verified.");
    CLAIMS.forEach(function (c) { if (c.say.test(d) && !(c.need.test(problems) && problems)) why.push("It says " + c.label + ", but the audit did not verify that."); });
    var found = audit && audit.reachable ? (audit.problems.join(" ") + " " + audit.facts.years.join(" ")) : "", allowed = norm((ctx.offer || "") + " " + (ctx.cafe || "") + " " + found + " " + leadFacts).split(" ");
    (d.match(/\d[\d,.]*/g) || []).forEach(function (n) { var k = n.replace(/[,.]+$/, ""); if (allowed.indexOf(norm(k)) < 0 && norm((ctx.offer || "") + " " + found + " " + leadFacts).indexOf(norm(k)) < 0) why.push("It contains the number " + k + ", which was not given by you or found in the audit. Remove it or have the user supply it."); });
    if (HYPE.test(d)) why.push("It makes a guarantee or uses pressure/hype wording (" + (HYPE.exec(d) || [""])[0] + "). Cafes ignore this and platforms flag it.");
    if (FAKE_TIES.test(d)) why.push("It implies a past meeting or visit that did not happen (" + (FAKE_TIES.exec(d) || [""])[0] + ").");
    if (!/(reply|message (me|us|back)|get in touch|let me know|tell me|send me|call me|whatsapp|would you like|want me to|shall we|interested|happy to|dm)/i.test(d)) why.push("It has no clear, easy next step (ask them to reply).");
    if (!isReply && !/(no worries|no pressure|not interested|feel free to ignore|ignore this|if not)/i.test(d)) why.push("It has no polite opt-out line (for example 'no worries if it is not for you').");
    var okLinks = (ctx.links || []).map(function (u) { return String(u).toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, ""); });
    (d.match(/(?:https?:\/\/|www\.)[^\s)>\]"']+/gi) || []).forEach(function (u) { var k = u.toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/[.,;!?]+$/, "").replace(/\/+$/, ""); if (!okLinks.some(function (o) { return o && (k === o || k.indexOf(o) === 0 || o.indexOf(k) === 0); })) why.push("It contains a link (" + u + ") that is not the cafe's own website or the sample preview saved for this lead."); });
    if (emojiCount(d) > 2) why.push("It uses too many emojis for a business message.");
    return { ok: why.length === 0, why: why };
  }
  J.outreach = { check: check };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
