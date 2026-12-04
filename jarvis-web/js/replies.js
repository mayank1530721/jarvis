// Decides what to do with a cafe's reply BEFORE any AI writes a word, so risky cases can never be auto-answered.
//   stop  : they said no / stop. Mark dead, send one polite goodbye at most, never contact again.
//   ask   : the owner must decide (price not on the sheet, money handling, complaints, meetings, anything unclear).
//   auto  : safe to answer from verified facts and the offer sheet.
(function (root) {
  "use strict";
  var J = root.J = root.J || {};
  var STOP = /\b(not interested|no thanks|no thank you|don'?t (message|contact|text|dm)|do not (message|contact)|stop (messaging|texting|sending)|unsubscribe|remove (me|us)|leave us alone|spam|block(ed)? you|not now|already (have|got) (a )?(website|site))\b/i;
  var RISK = /\b(refund|legal|lawyer|contract|agreement|invoice|gst|advance|upi|bank|account number|payment link|pay (you|now|first)|complain|scam|fraud|fake|cheat|angry|worst|rude|police|report(ed)? you|call me|phone call|meet|meeting|visit (us|me|the cafe)|come (to|over)|in person|owner is|talk to (the )?(owner|manager))\b/i;
  var PRICE = /\b(price|prices|cost|charges?|rates?|how much|fees?|budget|quote|quotation|package|discount|cheaper|negotiat|afford|rs\.?|inr|rupees)\b|₹/i;
  var INTEREST = /\b(interested|yes|yeah|yep|sure|ok(ay)?|sounds good|tell me more|more (info|details)|send (me )?(details|more|the preview|a preview|sample)|show me|please do|go ahead|how does (it|this) work|what (do|does) (you|it) (include|offer)|what is included|can you)\b/i;
  var TIMING = /\b(how long|how many days|timeline|when (can|will)|deadline|turnaround)\b/i;
  // sheet: { filled, hasPrices, faq }
  function triage(message, sheet) {
    var m = String(message || "").trim(), sh = sheet || {}, why = [];
    if (!m) return { action: "ask", intent: "empty", why: ["There is no message to answer."] };
    if (STOP.test(m)) return { action: "stop", intent: "not interested", why: ["They said they are not interested or asked us to stop."] };
    if (RISK.test(m)) return { action: "ask", intent: "needs the owner", why: ["It involves money handling, a complaint, a call or meeting, or a legal point; the owner decides."] };
    var price = PRICE.test(m), timing = TIMING.test(m);
    if (price && !sh.hasPrices) return { action: "ask", intent: "asks price", why: ["They asked about price and the offer sheet has no prices yet."] };
    if (price && /\b(discount|cheaper|negotiat|afford|too (much|expensive)|less)\b/i.test(m)) return { action: "ask", intent: "negotiating", why: ["They are negotiating the price; only the owner can agree to a change."] };
    if (timing && !/\b(day|days|week|weeks|hour|hours)\b/i.test(sh.faq || "")) return { action: "ask", intent: "asks timing", why: ["They asked about timing and the offer sheet gives no timing."] };
    if (m.length > 500) return { action: "ask", intent: "long message", why: ["It is a long, detailed message; the owner should read it."] };
    if (timing && sh.filled) return { action: "auto", intent: "asks timing (on the sheet)", why: ["The offer sheet gives the timing."] };
    if ((price || INTEREST.test(m)) && sh.filled) return { action: "auto", intent: price ? "asks price (on the sheet)" : "interested", why: ["It can be answered from the offer sheet and verified facts."] };
    if (INTEREST.test(m) && !sh.filled) return { action: "ask", intent: "interested", why: ["They are interested, but the offer sheet is empty so there is nothing safe to say about prices or what is included."] };
    return { action: "ask", intent: "unclear", why: ["It is not clearly a case that is safe to answer alone."] };
  }
  J.replies = { triage: triage };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
