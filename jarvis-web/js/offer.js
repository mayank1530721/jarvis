// The owner's offer sheet: prices, what is included, terms. FRIDAY answers cafes from this and only asks the owner about what is NOT on it.
(function (root) {
  "use strict";
  var J = root.J = root.J || {}, KEY = "jarvis.offer";
  var DEFAULT_PRODUCT = "OUR PRODUCT: a customizable NFC card for cafes (it is NOT a payment card). It sits on the table or counter. While customers wait for their order they tap the card with their phone and it opens the cafe's own web page with buttons for the cafe's Instagram, Facebook and other pages, and a Google review button. Google reviews are a hassle to leave (customers have to search for the cafe), so the card makes it one tap. More fresh reviews can help the cafe show up higher when people search for cafes on Google.\nUPGRADE for busy or higher-end cafes: the same card or QR at each table lets customers order from their own table. The order and table number appear on the cafe's computer screen, which helps with billing and reduces the need for waiters taking orders.";
  function get() { var o = J.store ? J.store.get(KEY, null) : null; o = o && typeof o === "object" ? o : {}; return { product: typeof o.product === "string" ? o.product : DEFAULT_PRODUCT, sender: String(o.sender || ""), prices: String(o.prices || ""), included: String(o.included || ""), faq: String(o.faq || "") }; }
  function set(o) { var c = { product: String(o.product == null ? DEFAULT_PRODUCT : o.product).slice(0, 2500), sender: String(o.sender || "").slice(0, 60), prices: String(o.prices || "").slice(0, 1500), included: String(o.included || "").slice(0, 1500), faq: String(o.faq || "").slice(0, 2000) }; if (J.store) J.store.set(KEY, c); return c; }
  function filled() { var o = get(); return !!(o.prices.trim() || o.included.trim() || o.faq.trim()); }
  function product() { return get().product; }
  function hasPrices() { return /\d/.test(get().prices); }
  // The text numbers/terms in a message may come from.
  function text() { var o = get(); return [o.prices, o.included, o.faq].join("\n"); }
  function forPrompt() {
    var o = get(), prod = o.product.trim() ? o.product.trim() + "\n" : ""; if (!filled()) return prod + "OFFER SHEET: empty. You have no prices or terms, so for any price, package or terms question you must ask the owner (do not guess).";
    return prod + "OFFER SHEET (written by the owner; the ONLY source of prices, what is included and terms; sign messages as " + (o.sender || "the owner") + "):\nPRICES:\n" + (o.prices || "(none given)") + "\nINCLUDED:\n" + (o.included || "(none given)") + "\nFAQ / TERMS:\n" + (o.faq || "(none given)");
  }
  J.offer = { product: product, get: get, set: set, filled: filled, hasPrices: hasPrices, text: text, forPrompt: forPrompt };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
