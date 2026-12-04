// The owner's offer sheet: prices, what is included, terms. FRIDAY answers cafes from this and only asks the owner about what is NOT on it.
(function (root) {
  "use strict";
  var J = root.J = root.J || {}, KEY = "jarvis.offer";
  function get() { var o = J.store ? J.store.get(KEY, null) : null; o = o && typeof o === "object" ? o : {}; return { sender: String(o.sender || ""), prices: String(o.prices || ""), included: String(o.included || ""), faq: String(o.faq || "") }; }
  function set(o) { var c = { sender: String(o.sender || "").slice(0, 60), prices: String(o.prices || "").slice(0, 1500), included: String(o.included || "").slice(0, 1500), faq: String(o.faq || "").slice(0, 2000) }; if (J.store) J.store.set(KEY, c); return c; }
  function filled() { var o = get(); return !!(o.prices.trim() || o.included.trim() || o.faq.trim()); }
  function hasPrices() { return /\d/.test(get().prices); }
  // The text numbers/terms in a message may come from.
  function text() { var o = get(); return [o.prices, o.included, o.faq].join("\n"); }
  function forPrompt() {
    var o = get(); if (!filled()) return "OFFER SHEET: empty. You have no prices or terms, so for any price, package or terms question you must ask the owner (do not guess).";
    return "OFFER SHEET (written by the owner; the ONLY source of prices, what is included and terms; sign messages as " + (o.sender || "the owner") + "):\nPRICES:\n" + (o.prices || "(none given)") + "\nINCLUDED:\n" + (o.included || "(none given)") + "\nFAQ / TERMS:\n" + (o.faq || "(none given)");
  }
  J.offer = { get: get, set: set, filled: filled, hasPrices: hasPrices, text: text, forPrompt: forPrompt };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
