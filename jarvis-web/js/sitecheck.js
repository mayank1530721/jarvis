// Judges a cafe's website from its real HTML, with no AI call, so the verdict is repeatable and every problem listed is true.
(function (root) {
  "use strict";
  var J = root.J = root.J || {};
  function text(h) { return String(h).replace(/<(script|style|noscript|svg|head)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim(); }
  function count(h, re) { return (String(h).match(re) || []).length; }
  // score: 0-100 (higher is better). Each problem is only added when the page really shows it.
  function score(html, url, year) {
    var h = String(html || ""), now = year || new Date().getFullYear(), pts = 100, problems = [], opps = [], t = text(h);
    if (h.length < 300) return { reachable: false, score: null, verdict: "unreadable", problems: [], opportunities: [], facts: {} };
    function bad(n, msg) { pts -= n; problems.push(msg); }
    var viewport = /name=["']viewport["']/i.test(h), media = /@media[^{]*(max|min)-width/i.test(h) || /<link[^>]+media=["'][^"']*(max|min)-width/i.test(h);
    if (!viewport) bad(25, "it is not set up for phones (no mobile viewport), so it looks tiny and zoomed-out on a phone");
    else if (!media && !/(bootstrap|tailwind|elementor|wix|squarespace|shopify|webflow)/i.test(h)) bad(10, "it has no responsive layout rules");
    var old = count(h, /<(font|center|marquee|blink|frameset|frame)\b/gi) + count(h, /\bbgcolor=|<table[^>]+(cellpadding|cellspacing)/gi);
    if (old > 2) bad(20, "it uses old-fashioned page code (font tags, table layouts) that makes it look dated");
    if (/\.swf\b|<embed[^>]+flash/i.test(h)) bad(20, "it relies on Flash, which no longer works in browsers");
    var yrs = (h.match(/(?:&copy;|©|copyright)\s*(?:20\d\d\s*[-–]\s*)?(20\d\d|19\d\d)/gi) || []).map(function (m) { return +/(20\d\d|19\d\d)\s*$/.exec(m)[1]; });
    if (yrs.length) { var latest = Math.max.apply(null, yrs); if (now - latest >= 3) bad(15, "the footer still says " + latest + ", so it looks abandoned"); }
    if (/jquery[-.\/]?(1\.[0-9]|2\.)|bootstrap[-.\/@]?(2|3)\./i.test(h)) bad(8, "it is built on old web libraries");
    if (t.length < 400) bad(15, "there is very little on the page (almost no text)");
    var imgs = count(h, /<img\b/gi) + count(h, /background(-image)?\s*:[^;]*url\(/gi);
    if (imgs < 2) bad(12, "it has almost no pictures of the food or the place");
    var title = (/<title[^>]*>([^<]*)<\/title>/i.exec(h) || [])[1] || "";
    if (!title.trim() || /^(home|untitled|index|welcome|new page|my site)\b/i.test(title.trim())) bad(5, "the browser tab title is empty or generic");
    if (url && !/^https:/i.test(url)) bad(6, "the address is not secure (no https), so browsers show a warning");
    if (!/<h1\b/i.test(h)) bad(4, "there is no clear main heading");
    var menu = /\bmenu\b/i.test(t) && /(₹|rs\.?|inr|\$|€|£)\s*\d|\d+\s*(₹|rs\b|\/-)/i.test(t);
    var builder = (/wixsite|wix\.com|static\.parastorage/i.test(h) ? "Wix" : /weebly/i.test(h) ? "Weebly" : /blogspot|blogger\.com/i.test(h) ? "Blogger" : /godaddy|secureserver/i.test(h) ? "GoDaddy" : /squarespace/i.test(h) ? "Squarespace" : /wp-content/i.test(h) ? "WordPress" : "");
    if (builder === "Blogger" || builder === "Weebly") bad(8, "it is on a free " + builder + " template");
    // Chances to sell something, not faults:
    if (!/(zomato|swiggy|order\s*(online|now)|ubereats|dunzo|book\s*(a\s*)?table|reserve|whatsapp\.com|wa\.me)/i.test(h)) opps.push("no way to order or book from the site (table ordering and an order link would help)");
    if (!/google\.[a-z.]+\/maps|goo\.gl\/maps|maps\.app\.goo\.gl|g\.page|search\.google\.com\/local/i.test(h)) opps.push("no Google Maps or Google reviews link (a tap-to-review NFC card would help)");
    if (!/instagram\.com/i.test(h)) opps.push("no Instagram link on the site");
    if (!menu) opps.push("no readable menu with prices on the page");
    pts = Math.max(0, Math.min(100, pts));
    return { reachable: true, score: pts, verdict: pts >= 80 ? "good" : pts >= 60 ? "ok" : "dull", problems: problems, opportunities: opps,
      facts: { title: title.trim().slice(0, 80), viewport: viewport, images: imgs, textLength: t.length, builder: builder, years: yrs.slice(0, 3) } };
  }
  // The cafe's own Instagram handle, only if its page links to it (profile links, not posts or share buttons).
  var IG_SKIP = /^(p|reel|reels|tv|explore|accounts|stories|share|sharer|about|developer|direct|web|legal|privacy|oauth|embed|instagram|lite)$/i;
  function instagramFrom(html) {
    var seen = {}, best = "", m, re = /instagram\.com\/(?:_u\/)?([A-Za-z0-9._]{2,30})(?=["'\/?#\s<&]|$)/gi, h = String(html || "");
    while ((m = re.exec(h))) { var n = m[1].replace(/\.+$/, "").toLowerCase(); if (!n || IG_SKIP.test(n)) continue; seen[n] = (seen[n] || 0) + 1; }
    Object.keys(seen).forEach(function (k) { if (!best || seen[k] > seen[best]) best = k; });
    return best;
  }
  async function audit(url, fetchHtml) {
    var u = String(url || "").trim(); if (!/^https?:\/\//i.test(u)) u = "https://" + u;
    var html = await fetchHtml(u);
    if (!html) return { url: u, reachable: false, verdict: "unreadable", problems: [], opportunities: [], score: null, facts: {} };
    var r = score(html, u); r.url = u; if (r.reachable) { r.facts.instagram = instagramFrom(html); r.facts.email = (J.gmail && J.gmail.emailsFrom(html)[0]) || ""; } return r;
  }
  // Plain facts that are safe to put in an outreach message: only what the audit really found.
  function summary(r) {
    if (!r || !r.reachable) return "Could not open the site, so nothing can be claimed about it.";
    return "Website " + r.url + " scored " + r.score + "/100 (" + r.verdict + ").\nVERIFIED PROBLEMS:\n" + (r.problems.length ? r.problems.map(function (p) { return "- " + p; }).join("\n") : "- none found") +
      "\nOPPORTUNITIES:\n" + (r.opportunities.length ? r.opportunities.map(function (p) { return "- " + p; }).join("\n") : "- none");
  }
  J.sitecheck = { score: score, audit: audit, summary: summary, instagramFrom: instagramFrom };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
