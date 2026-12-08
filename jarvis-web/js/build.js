// BUILD pipeline: the user asks for a real thing ("build a website for this cafe") and the team makes it, hand to hand.
//   JARVIS takes the request -> VISION finds the real facts (menu, hours, address) on the web -> ULTRON writes the
//   finished website -> JARVIS hands it back with a live preview. This file is only logic and the web reading; the app
//   supplies the functions that call the models, so everything here can be tested without a browser.
(function (root) {
  "use strict";
  var J = root.J = root.J || {};

  // ---------- recognising a build request ----------
  var BUILD_RE = /\b(build|make|create|design|develop|code|set up)\b[^.?!]{0,40}\b(web ?site|web ?page|landing page|homepage|home page)\b/i;
  var BUILD_SITE_RE = /\b(build|make|create|design)\s+(me\s+|us\s+)?(a|an|my|our)\s+(\w+\s+){0,2}site\b/i;    // "build a site for my cafe"
  var QUESTION_RE = /^\s*(how|what|why|which|when|where|who|is|are|does|do|should|could|would|explain|tell me about)\b/i;
  // Not a website request: it is about code hosting, or it is an order to a named agent (that goes through the normal hand-off).
  var NOT_BUILD_RE = /\b(repo|repos|repository|github|git|push|commit|branch|pull request|merge)\b|\b(tell|ask|have|get|let|order|instruct)\s+(the\s+)?(ultron|friday|kh?onsh?u|vision|jarvis)\b|^\s*(hey\s+)?(ultron|friday|kh?onsh?u|vision)\b/i;
  function looksLikeBuild(text) {
    text = String(text || "");
    return text.length < 600 && (BUILD_RE.test(text) || BUILD_SITE_RE.test(text)) && !QUESTION_RE.test(text) && !NOT_BUILD_RE.test(text);
  }
  function extractUrls(text) {
    var m = String(text || "").match(/https?:\/\/[^\s<>"')\]]+/gi) || [];
    return m.map(function (u) { return u.replace(/[.,;:!?]+$/, ""); }).filter(function (u, i, a) { return a.indexOf(u) === i; });
  }
  // "i want to build a website for Blue Door Cafe in Pune" -> "Blue Door Cafe in Pune"
  function subjectOf(goal) {
    var s = String(goal || "").replace(/https?:\/\/\S+/g, " ");
    s = s.replace(/\b(i|we)\s+(want|need|would like|wanna)\s+(you\s+)?to\b/gi, " ").replace(/\b(can|could|will)\s+you\b/gi, " ").replace(/\b(please|pls|lets|let's|jarvis|hey)\b/gi, " ");
    s = s.replace(/\b(build|make|create|design|develop|code|set up)\b/gi, " ").replace(/\b(a|an|the|me|us|my|our|this|that|new|simple|nice|good|beautiful|modern)\b/gi, " ");
    s = s.replace(/\b(web ?site|web ?page|landing page|homepage|home page|site)\b/gi, " ").replace(/\b(for|of|about)\b/i, " ");
    return s.replace(/\s+/g, " ").replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, "");
  }
  function slug(s) { return String(s || "site").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "site"; }

  // ---------- reading the web (free public readers that allow calls from a web page) ----------
  var MAX_PAGE = 7000;
  var LOGIN_WALL = /(^|\.)(instagram|facebook|fb|twitter|x|pinterest|tiktok|youtube|linkedin)\.com$/i;
  function htmlToText(html) {
    return String(html || "").replace(/<(script|style|noscript|svg|head)[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>|<\/(p|div|li|tr|h\d|section)>/gi, "\n")
      .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
  }
  async function getText(url, f, options) {
    var go = f || root.fetch, externalSignal = options && options.signal;
    if (externalSignal && externalSignal.aborted) { var stopped = new Error("Cancelled by user"); stopped.cancelled = true; throw stopped; }
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var relay = function () { if (ctl) ctl.abort(); };
    if (externalSignal && ctl) externalSignal.addEventListener("abort", relay, { once: true });
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 10000) : null, res;
    try {
      var init = Object.assign({}, options || {});
      if (ctl) init.signal = ctl.signal;
      res = await go(url, Object.keys(init).length ? init : undefined);
      if (!res.ok) throw new Error("answered " + res.status);
      return await res.text();
    } catch (e) {
      if (externalSignal && externalSignal.aborted) { var cancelled = new Error("Cancelled by user"); cancelled.cancelled = true; throw cancelled; }
      throw e;
    } finally { if (timer) clearTimeout(timer); if (externalSignal && ctl) externalSignal.removeEventListener("abort", relay); }
  }
  // Page text for one address. Tries the Jina reader first, then a plain-HTML proxy; returns "" when neither works.
  async function readUrl(url, f, signal) {
    var tries = [
      function () { return getText("https://r.jina.ai/" + url, f, { signal: signal }); },
      function () { return getText("https://api.allorigins.win/raw?url=" + encodeURIComponent(url), f, { signal: signal }).then(htmlToText); },
      function () { return getText("https://corsproxy.io/?url=" + encodeURIComponent(url), f, { signal: signal }).then(htmlToText); },
      function () { return getText("https://api.codetabs.com/v1/proxy?quest=" + encodeURIComponent(url), f, { signal: signal }).then(htmlToText); }
    ];
    for (var i = 0; i < tries.length; i++) {
      if (signal && signal.aborted) { var stopped = new Error("Cancelled by user"); stopped.cancelled = true; throw stopped; }
      try { var t = String(await tries[i]() || "").trim(); if (t.length > 80) return t.slice(0, MAX_PAGE); }
      catch (e) { if (e.cancelled || (signal && signal.aborted)) throw e; /* try the next reader */ }
    }
    return "";
  }
  // The page's real HTML (not just text), for judging how a site looks. Direct first (some sites allow it), then proxies.
  async function fetchHtml(url, f) {
    var tries = [
      function () { return getText(url, f); },
      function () { return getText("https://api.allorigins.win/raw?url=" + encodeURIComponent(url), f); },
      function () { return getText("https://corsproxy.io/?url=" + encodeURIComponent(url), f); },
      function () { return getText("https://api.codetabs.com/v1/proxy?quest=" + encodeURIComponent(url), f); }
    ];
    for (var i = 0; i < tries.length; i++) {
      try { var t = String(await tries[i]() || ""); if (/<html|<!doctype|<body/i.test(t) && t.length > 200) return t.slice(0, 400000); } catch (e) { /* next */ }
    }
    return "";
  }
  // Search result normalisation. Engines often wrap destinations in redirect URLs or Markdown.
  var SEARCH_HOSTS = ["duckduckgo.com", "mojeek.com", "brave.com", "bing.com", "google.com", "yahoo.com"];
  function isSearchHost(host) { host = String(host || "").toLowerCase(); return SEARCH_HOSTS.some(function (x) { return host === x || host.endsWith("." + x); }); }
  function decodeUrl(s) { s = String(s || ""); for (var i = 0; i < 2; i++) { try { var d = decodeURIComponent(s); if (d === s) break; s = d; } catch (e) { break; } } return s; }
  function cleanResultUrl(raw) {
    var u = String(raw || "").replace(/&amp;/g, "&").trim();
    if (u.slice(0, 2) === "//") u = "https:" + u;
    u = decodeUrl(u);
    try {
      var p = new URL(u);
      if (p.protocol !== "http:" && p.protocol !== "https:") return "";
      if (!p.hostname || isSearchHost(p.hostname) || LOGIN_WALL.test(p.hostname)) return "";
      ["fbclid", "gclid", "mc_cid", "mc_eid", "ref", "ref_src", "source", "srsltid"].forEach(function (k) { p.searchParams.delete(k); });
      Array.from(p.searchParams.keys()).forEach(function (k) { if (/^utm_/i.test(k)) p.searchParams.delete(k); });
      p.hash = "";
      return p.toString().replace(/\/$/, p.pathname === "/" && !p.search ? "/" : "");
    } catch (e) { return ""; }
  }
  // Extract destination URLs from DDG redirect links, ordinary anchors, Markdown and reader text.
  function parseSearchLinks(text, plainOnly) {
    var out = [], t = String(text || "").replace(/&amp;/g, "&"), m;
    function add(raw) { var u = cleanResultUrl(raw); if (u && out.indexOf(u) < 0) out.push(u); }
    if (!plainOnly) {
      var re = /(?:uddg|url|q)=([^&\s)"'<>]+)/gi;
      while ((m = re.exec(t))) add(m[1]);
      var href = /href=["']([^"']+)["']/gi;
      while ((m = href.exec(t))) add(m[1]);
      var md = /\]\((https?:\/\/[^\s)]+)\)/gi;
      while ((m = md.exec(t))) add(m[1]);
    }
    var plain = t.match(/https?:\/\/[^\s<>"')\]]+/g) || [];
    plain.forEach(add);
    return out.slice(0, 20);
  }
  function parseSearchResults(text, engine) {
    var t = String(text || ""), out = [], seen = {};
    function add(raw, title, snippet) {
      var url = cleanResultUrl(raw); if (!url || seen[url]) return;
      seen[url] = true;
      out.push({ url: url, title: htmlToText(title || "").slice(0, 180), snippet: htmlToText(snippet || "").slice(0, 420), engine: engine || "web" });
    }
    var m, md = /\[([^\]]{2,180})\]\((https?:\/\/[^)\s]+)\)([^\n]*)/gi;
    while ((m = md.exec(t))) {
      var tail = m[3] || "", next = t.slice(md.lastIndex).split(/\n/).slice(0, 2).join(" ");
      add(m[2], m[1], (tail + " " + next).replace(/\[[^\]]*\]\([^)]*\)/g, " "));
    }
    var html = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    while ((m = html.exec(t))) {
      var rest = t.slice(html.lastIndex).replace(/<[^>]*>/g, " ").split(/\n/).slice(0, 2).join(" ");
      add(m[1], m[2], rest);
    }
    parseSearchLinks(t).forEach(function (u) { add(u, "", ""); });
    return out.slice(0, 20);
  }
  function rankSearchResults(results, query) {
    var terms = String(query || "").toLowerCase().split(/[^a-z0-9]+/).filter(function (x) { return x.length > 2; });
    return results.map(function (r, i) {
      var title = String(r.title || "").toLowerCase(), snippet = String(r.snippet || "").toLowerCase(), url = String(r.url || "").toLowerCase(), score = 0;
      terms.forEach(function (w) { if (title.indexOf(w) >= 0) score += 6; if (snippet.indexOf(w) >= 0) score += 2; if (url.indexOf(w) >= 0) score += 1; });
      if (!r.title) score -= 1;
      if (/\/search|\/tag\/|\/category\//i.test(url)) score -= 2;
      return { result: r, score: score, index: i };
    }).sort(function (a, b) { return b.score - a.score || a.index - b.index; }).map(function (x) { return x.result; });
  }
  function rankSearchLinks(links, query) {
    return rankSearchResults(links.map(function (url) { return { url: url }; }), query).map(function (x) { return x.url; });
  }
  async function webSearchDetailed(query, f, signal) {
    query = String(query || "").trim();
    if (signal && signal.aborted) { var stopped = new Error("Cancelled by user"); stopped.cancelled = true; throw stopped; }
    if (!query) { webSearchDetailed.last = ["empty query"]; return { results: [], diagnostics: ["empty query"] }; }
    var q = encodeURIComponent(query), ddg = "https://html.duckduckgo.com/html/?q=" + q;
    // Use independent search engines, with reader fallbacks per engine. One working engine no longer
    // prevents a second engine from contributing corroborating results.
    var groups = [
      { name: "DuckDuckGo", routes: [
        ["https://r.jina.ai/" + ddg, false],
        ["https://api.allorigins.win/raw?url=" + encodeURIComponent(ddg), false],
        ["https://api.allorigins.win/raw?url=" + encodeURIComponent("https://lite.duckduckgo.com/lite/?q=" + q), false]
      ]},
      { name: "Mojeek", routes: [["https://r.jina.ai/https://www.mojeek.com/search?q=" + q, true]] },
      { name: "Brave", routes: [["https://r.jina.ai/https://search.brave.com/search?q=" + q, true]] }
    ], all = [], tried = [];
    for (var i = 0; i < groups.length; i++) {
      if (signal && signal.aborted) { var cancelled = new Error("Cancelled by user"); cancelled.cancelled = true; throw cancelled; }
      var group = groups[i], found = [];
      for (var j = 0; j < group.routes.length; j++) {
        try {
          if (signal && signal.aborted) { var cancelled = new Error("Cancelled by user"); cancelled.cancelled = true; throw cancelled; }
          var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
          var relay = function () { if (ctl) ctl.abort(); };
          if (signal && ctl) signal.addEventListener("abort", relay, { once: true });
          var timer = ctl ? setTimeout(function () { ctl.abort(); }, 12000) : null, body;
          try { body = await getText(group.routes[j][0], f, ctl ? { signal: ctl.signal } : { signal: signal }); }
          finally { if (timer) clearTimeout(timer); if (signal && ctl) signal.removeEventListener("abort", relay); }
          found = parseSearchResults(body, group.name);
          tried.push(group.name + " route " + (j + 1) + ": " + found.length);
          if (found.length) break;
        } catch (e) { if (e.cancelled || (signal && signal.aborted)) { var cancelled = new Error("Cancelled by user"); cancelled.cancelled = true; throw cancelled; } tried.push(group.name + " route " + (j + 1) + ": " + (e && e.name === "AbortError" ? "timeout" : "failed")); }
      }
      found.forEach(function (r) {
        var prior = all.filter(function (x) { return x.url === r.url; })[0];
        if (!prior) { r.engines = [group.name]; all.push(r); }
        else {
          prior.engines = prior.engines || [prior.engine || "web"];
          if (prior.engines.indexOf(group.name) < 0) prior.engines.push(group.name);
          if (!prior.title && r.title) prior.title = r.title;
          if (!prior.snippet && r.snippet) prior.snippet = r.snippet;
        }
      });
    }
    webSearchDetailed.last = tried.slice();
    webSearchDetailed.results = rankSearchResults(all, query).slice(0, 12);
    return { results: webSearchDetailed.results.slice(), diagnostics: tried.slice() };
  }
  // Backwards-compatible URL-only interface for existing callers.
  async function webSearch(query, f) {
    var detail = await webSearchDetailed(query, f);
    webSearch.last = detail.diagnostics.slice();
    webSearch.results = detail.results.slice();
    return detail.results.map(function (r) { return r.url; });
  }

  // ---------- prompts ----------
  var FACTS_RULES = "You are VISION, the research agent. Extract the REAL facts for the website that the next agent will build. Use ONLY the source text supplied and the request; never invent a menu item, price, address, phone number, hour or review. Write plain text with these headings, copying names and prices exactly as the sources show them:\n" +
    "NAME:\nTYPE:\nLOCATION / ADDRESS:\nHOURS:\nCONTACT (phone, email, social):\nMENU (every category, every item with its price if shown):\nSIGNATURE ITEMS (what people praise most in the sources):\nABOUT / STORY / VIBE (2 to 4 short lines in the sources' own facts):\nLOOK & THEME (the mood the sources describe, such as cozy, rustic, modern, family, and any colours or decor they mention; write INFERRED before anything you are guessing from the wording):\nMISSING (what the sources did not contain):\n" +
    "If the sources contain nothing useful, write NOT FOUND under the headings and say so. No greeting, no advice to the user.";
  var SITE_SYS = "You are ULTRON, a senior front-end engineer. Build the finished website described below as ONE complete, self-contained index.html file (all CSS in a <style> tag, any JavaScript in a <script> tag, no external files except optionally a Google Fonts <link>). " +
    "Requirements: valid HTML5 with <!doctype html>, <title> and the viewport meta tag; mobile-first and responsive; accessible (semantic tags, alt text, good contrast, visible focus); a distinctive look that fits the business (choose a palette and type pairing that suits it, and when the facts include a LOOK & THEME section follow that mood and any colours it names; avoid generic template looks); sections for hero, about, menu or offerings, hours and location, and contact; sticky or clear navigation with smooth in-page links; no images from other websites: the ONLY image files you may reference are the ones listed under PHOTOS THE OWNER PROVIDED, if any, using their exact relative paths; otherwise use CSS shapes, gradients or inline SVG for visuals; no emoji icons. " +
    "Use ONLY the facts given. Never invent items, prices, addresses, phone numbers or reviews. If the menu or any detail is missing, leave that detail out or show a short clearly labelled sample (for example a visible small note 'Sample menu - replace with real items') so nothing false is presented as real. " +
    (root.J && root.J.rules ? root.J.rules.DESIGN + " " : "") + "Reply with the complete file in ONE ```html code block and nothing after it except one short line saying what you built.";

  // ---------- turning replies into something usable ----------
  function extractHtml(text) {
    var t = String(text || ""), m = /```(?:html)?\s*\n([\s\S]*?)```/i.exec(t);
    var code = m ? m[1] : null;
    if (!code) { var i = t.search(/<!doctype html|<html[\s>]/i); if (i >= 0) code = t.slice(i); }   // an unfenced or cut-off reply
    else if (!/<\/html>/i.test(code)) { var open = /```(?:html)?\s*\n([\s\S]*)$/i.exec(t); if (open && open[1].length > code.length) code = open[1]; }
    return code ? code.trim() : "";
  }
  // Structural checks. Returns a list of plain-English problems (empty = fine).
  function check(html) {
    var h = String(html || ""), bad = [];
    if (h.length < 1500) bad.push("the file is too short to be a full website");
    if (!/<!doctype html/i.test(h)) bad.push("it does not start with <!doctype html>");
    if (!/<\/html>\s*$/i.test(h)) bad.push("it is cut off: it does not end with </html>");
    if (!/<title>[^<]+<\/title>/i.test(h)) bad.push("there is no <title>");
    if (!/name=["']viewport["']/i.test(h)) bad.push("the viewport meta tag is missing, so it will not work on phones");
    if (/lorem ipsum/i.test(h)) bad.push("it contains lorem ipsum filler text");
    if (/<script[^>]+src=["']https?:/i.test(h)) bad.push("it loads a script from another website");
    if ((h.match(/<style/gi) || []).length !== (h.match(/<\/style>/gi) || []).length) bad.push("a <style> tag is not closed");
    if ((h.match(/<script/gi) || []).length !== (h.match(/<\/script>/gi) || []).length) bad.push("a <script> tag is not closed");
    return bad;
  }

  // Design checks that need no AI call: patterns that make a page look machine-made or that hurt people using it.
  // Returns plain-English notes (empty = fine). These are written from common design practice, not copied from any tool.
  function hueOf(hex) {
    var h = String(hex).replace("#", ""); if (h.length === 3) h = h.replace(/(.)/g, "$1$1");
    var r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min; if (d < 0.12) return -1;   // greys have no hue
    var hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return Math.round((hue * 60 + 360) % 360);
  }
  function slop(html) {
    var h = String(html || ""), notes = [], css = (h.match(/<style[^>]*>[\s\S]*?<\/style>/gi) || []).join("\n");
    var fams = (css.match(/font-family\s*:\s*[^;}]+/gi) || []).map(function (x) { return x.toLowerCase(); });
    var linksFont = /fonts\.googleapis\.com/i.test(h);
    if (fams.length && !linksFont && fams.every(function (f) { return !/['"]/.test(f.replace(/font-family\s*:/, "")) || /inter|arial|roboto|helvetica|segoe|system-ui|-apple-system/.test(f); }) && !/serif|georgia|palatino|garamond|didot|mono|courier|impact|trebuchet|verdana/.test(fams.join(" ").replace(/sans-serif/g, "")))
      notes.push("it only uses a default font; pick a distinctive heading font (a Google Fonts <link> is allowed) and pair it with a plain body font");
    (css.match(/(?:linear|radial)-gradient\([^;]*/gi) || []).some(function (g) {
      var hues = (g.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi) || []).map(hueOf).filter(function (x) { return x >= 0; });
      var cool = hues.filter(function (x) { return x >= 215 && x <= 295; });
      if (cool.length >= 2 && Math.max.apply(null, cool) - Math.min.apply(null, cool) >= 20) { notes.push("it uses a purple-to-blue gradient, which looks generic; use a palette that fits this business"); return true; }
      return false;
    });
    if (!/:focus(-visible)?\b/i.test(css)) notes.push("there is no visible keyboard focus style (add :focus-visible outlines for links and buttons)");
    if (/<img\b(?![^>]*\balt=)/i.test(h)) notes.push("an <img> has no alt text");
    if (!/@media/i.test(css) && !/auto-fit|auto-fill|clamp\(|flex-wrap/i.test(css)) notes.push("nothing in the CSS adapts to small screens (use @media, flex-wrap, or grid auto-fit)");
    if (/animation\s*:|@keyframes/i.test(css) && !/prefers-reduced-motion/i.test(css)) notes.push("it animates but has no prefers-reduced-motion rule");
    if (/(your (company|business|brand)( name)?( here)?|company name|brand name|\[business name\])/i.test(h)) notes.push("it contains placeholder names like 'Your Company'");
    return notes;
  }

  // ---------- the hand-offs ----------
  // Things like "a portfolio" or "a game" have no real-world business behind them, so there is nothing for VISION to look up.
  var GENERIC = /^(my |our |personal |simple |basic |small |new )*(portfolio|blog|resume|cv|personal|business|company|startup|shop|store|app|game|page|site|website|landing page|homepage)$/i;
  function needsResearch(goal) {
    var subject = subjectOf(goal);
    return extractUrls(goal).length > 0 || (!!subject && !GENERIC.test(subject));
  }
  // ---------- VISION's research: several searches, the pages most likely to be about THIS business, and a check that each page really is ----------
  var NOISE_HOST = /(^|\.)(google|bing|yahoo|duckduckgo|translate\.goog|wikipedia|wikimedia|reddit|quora|pinterest)\./i;
  var DIRECTORY = /(zomato|swiggy|justdial|tripadvisor|restaurantguru|magicpin|dineout|eazydiner|sulekha|yelp|foursquare|facebook|maps|mapcarta|nearbuy|wanderlog|menuism|menu\.)/i;
  function norm(x) { return String(x || "").toLowerCase().replace(/[^a-z0-9]+/g, ""); }
  // The brand word to look for on a page: the first word of the subject ("MoCafe Amravati" -> "mocafe").
  function brandOf(subject) {
    var words = String(subject || "").split(/\s+/).filter(function (w) { return norm(w).length >= 3; });
    return words.length ? norm(words[0]) : "";
  }
  // Which addresses are worth reading first: the business's own site, then directory listings, then the rest.
  function rankLinks(links, subject) {
    var brand = brandOf(subject), seen = {}, out = [];
    links.forEach(function (u) {
      var h = ""; try { h = new URL(u).hostname; } catch (e) { return; }
      if (NOISE_HOST.test(h) || seen[u]) return; seen[u] = 1;
      var score = 0; if (brand && norm(h + u).indexOf(brand) >= 0) score += 4; if (DIRECTORY.test(h)) score += 2;
      out.push({ u: u, score: score, i: out.length });
    });
    return out.sort(function (x, y) { return y.score - x.score || x.i - y.i; }).map(function (x) { return x.u; });
  }
  function searchQueries(subject) { return [subject + " menu hours address", subject + " reviews", subject]; }
  // JARVIS -> VISION. o: { goal, search(query)->[urls], read(url)->text, ask(rules, message)->text, onStep(text) }
  async function gatherFacts(o) {
    var goal = String(o.goal || "").trim(), urls = extractUrls(goal), pasted = goal.length > 400 ? goal : "";   // a long message may already contain the menu
    if (!needsResearch(goal)) return { facts: "NONE: nothing real to look up for this request. Use short, clearly marked sample content for any real-world detail.", sources: [], foundWeb: false, skipped: true, subject: subjectOf(goal) };
    var subject = subjectOf(goal), brand = brandOf(subject), sources = [], pages = [], skippedPages = 0;
    if (!urls.length && subject && o.search) {
      var all = [], qs = searchQueries(subject);
      for (var q = 0; q < qs.length && all.length < 12; q++) {
        if (o.onStep) o.onStep("searching the web: \"" + qs[q] + "\"");
        var got = []; try { got = await o.search(qs[q]); } catch (e) { got = []; }
        got.forEach(function (u) { if (all.indexOf(u) < 0) all.push(u); });
        if (q === 0 && rankLinks(all, subject).some(function (u) { return brand && norm(u).indexOf(brand) >= 0; })) break;   // the business's own page is already among the results
      }
      urls = rankLinks(all, subject);
      if (o.onStep) o.onStep(urls.length ? "found " + urls.length + " possible pages" : "the search found no pages");
    }
    for (var i = 0; i < urls.length && pages.length < 4 && i < 8; i++) {
      if (o.onStep) o.onStep("reading " + urls[i]);
      var text = ""; try { text = await o.read(urls[i]); } catch (e) { text = ""; }
      if (!text) continue;
      // A page that never mentions the business is about something else (a different cafe, a city guide): leave it out so nothing is borrowed from it.
      var given = extractUrls(goal).indexOf(urls[i]) >= 0;
      if (brand && !given && norm(text).indexOf(brand) < 0) { skippedPages++; if (o.onStep) o.onStep("that page is not about " + subject + ", skipping it"); continue; }
      pages.push("SOURCE " + urls[i] + ":\n" + text); sources.push(urls[i]);
    }
    var none = pages.length ? "" : "No page that is clearly about this business could be read" + (skippedPages ? " (" + skippedPages + " other pages were about something else)." : ".") + (pasted ? "" : " Say NOT FOUND under the headings.");
    var msg = "REQUEST: " + goal + "\n\n" + (pages.length ? pages.join("\n\n---\n\n") : none);
    var facts = String(await o.ask(FACTS_RULES, msg) || "").trim();
    return { facts: facts, sources: sources, foundWeb: pages.length > 0, subject: subject, skippedPages: skippedPages };
  }
  // VISION -> ULTRON. o: { goal, facts, ask(system, message)->text, onStep(text) }. Builds, checks, and repairs once.
  // Pre-ship checklist: things that make a site embarrassing to hand to a real business. No AI call.
  // facts: VISION's text; photos: the paths the owner provided (strings like "images/a.jpg").
  function verify(html, facts, photoFiles) {
    var h = String(html || ""), f = String(facts || ""), bad = [], ids = {}, dup = [];
    if (!h) return bad;
    (h.match(/\bid=["']([^"']+)["']/gi) || []).forEach(function (m) { var id = /["']([^"']+)["']/.exec(m)[1]; if (ids[id]) dup.push(id); ids[id] = 1; });
    if (dup.length) bad.push("duplicate id values (" + dup.slice(0, 3).join(", ") + ")");
    var dead = [], emptyLinks = 0;
    (h.match(/<a\b[^>]*\bhref=["'][^"']*["']/gi) || []).forEach(function (a) {
      var v = /href=["']([^"']*)["']/i.exec(a)[1];
      if (v === "#" || v === "") emptyLinks++;
      else if (v.charAt(0) === "#" && !ids[v.slice(1)]) dead.push(v);
    });
    if (dead.length) bad.push("these in-page links go nowhere because no section has that id: " + dead.slice(0, 5).join(", "));
    if (emptyLinks) bad.push(emptyLinks + " link(s) point to '#' and do nothing; link them to a real section, a tel:/mailto:/maps link, or remove them");
    if (/(1234567890|0123456789|9876543210|0000000000|\+?91[ -]?98765[ -]?43210|example\.(com|org)|123 main st|yourname@|name@email|info@yourdomain)/i.test(h)) bad.push("it contains fake-looking contact details (a dummy phone, address or email)");
    var ext = (h.match(/<img\b[^>]*\bsrc=["']https?:\/\/[^"']+["']/gi) || []).length + (h.match(/url\(\s*["']?https?:\/\/(?!fonts\.)[^)]+\)/gi) || []).length;
    if (ext) bad.push("it loads " + ext + " image(s) from other websites, which break or are not ours to use; use only the owner's photos or CSS/SVG");
    var listed = (photoFiles || []).map(String);
    (h.match(/(?:src|href)=["'](images\/[^"']+)["']/gi) || []).forEach(function (m) { var p = /["'](images\/[^"']+)["']/.exec(m)[1]; if (listed.indexOf(p) < 0 && bad.indexOf("it points at photo files that do not exist (" + p + ")") < 0) bad.push("it points at photo files that do not exist (" + p + ")"); });
    var nm = (/^\s*NAME:\s*(.+)$/im.exec(f) || [])[1]; nm = nm && nm.replace(/\*+/g, "").trim();
    if (nm && !/^(not found|none|unknown|n\/a|-)/i.test(nm)) {
      var title = ((/<title[^>]*>([^<]*)<\/title>/i.exec(h) || [])[1] || "") + " " + ((/<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(h) || [])[1] || "");
      var w = nm.toLowerCase().replace(/[^a-z0-9 ]/g, "").split(/\s+/).filter(function (x) { return x.length > 2; })[0];
      if (w && title.toLowerCase().indexOf(w) < 0) bad.push("the real business name (" + nm + ") is not in the title or main heading");
    }
    var ph = (/CONTACT[^\n]*\n([\s\S]{0,300})/i.exec(f) || [])[1] || "", digits = (ph.match(/\+?\d[\d ()-]{7,}\d/) || [])[0];
    if (digits) { var d = digits.replace(/\D/g, "").slice(-10); if (h.replace(/\D/g, "").indexOf(d) < 0) bad.push("the real phone number from the facts (" + digits.trim() + ") is missing from the page"); }
    var text = h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ");
    if (!/\b(hours|open|opening|timings?|mon|daily)\b/i.test(text)) bad.push("there is no opening hours section");
    if (!/\b(contact|call|phone|address|visit us|find us|directions|whatsapp)\b/i.test(text)) bad.push("there is no contact or location section");
    return bad;
  }
  // Problems that make the page unusable: never save or publish a file with these.
  function fatal(html) { return check(html).filter(function (x) { return /cut off|too short|doctype/.test(x); }); }
  async function buildSite(o) {
    var base = "REQUEST: " + o.goal + "\n\nFACTS FROM VISION (the only facts you may use):\n" + o.facts + (o.photos ? "\n\n" + o.photos : "");
    var reply = String(await o.ask(SITE_SYS, base) || ""), html = extractHtml(reply), pf = o.photoFiles || [], issues = html ? check(html).concat(verify(html, o.facts, pf)) : check(html), style = html ? slop(html) : [], repaired = false;
    if (issues.length || style.length) {
      var all = issues.concat(style);
      if (o.onStep) o.onStep("self-check found problems (" + all.join("; ") + "), fixing");
      var fixed = String(await o.ask(SITE_SYS, base + "\n\nYour previous file had these problems: " + all.join("; ") + ".\nPrevious file:\n```html\n" + html.slice(0, 60000) + "\n```\nReturn the complete corrected file.") || "");
      var html2 = extractHtml(fixed), issues2 = html2 ? check(html2).concat(verify(html2, o.facts, pf)) : check(html2), style2 = html2 ? slop(html2) : [];
      if (html2 && issues2.length <= issues.length && (issues2.length < issues.length || style2.length <= style.length)) { html = html2; issues = issues2; style = style2; repaired = true; }
    }
    if (html && fatal(html).length) {   // still broken: one more full attempt, told to keep it compact so it fits
      if (o.onStep) o.onStep("the file came back incomplete, building it again in a more compact form");
      var again = extractHtml(String(await o.ask(SITE_SYS, base + "\n\nIMPORTANT: your last answer was cut off. Write the COMPLETE page again, compact: under 14 KB, short CSS, no long comments, and finish with </html>.") || ""));
      if (again && fatal(again).length < fatal(html).length) { html = again; issues = check(html).concat(verify(html, o.facts, pf)); style = slop(html); repaired = true; }
    }
    return { html: html, issues: issues, style: style, repaired: repaired, broken: html ? fatal(html) : [], note: reply.replace(/```[\s\S]*?(```|$)/g, "").trim().slice(0, 300) };
  }

  J.build = { fatal: fatal, verify: verify, fetchHtml: fetchHtml, rankLinks: rankLinks, brandOf: brandOf, slop: slop, needsResearch: needsResearch, looksLikeBuild: looksLikeBuild, extractUrls: extractUrls, subjectOf: subjectOf, slug: slug, htmlToText: htmlToText, readUrl: readUrl, fetchHtml: fetchHtml, parseSearchLinks: parseSearchLinks, parseSearchResults: parseSearchResults, rankSearchLinks: rankSearchLinks, rankSearchResults: rankSearchResults, webSearch: webSearch, webSearchDetailed: webSearchDetailed,
    extractHtml: extractHtml, check: check, gatherFacts: gatherFacts, buildSite: buildSite, FACTS_RULES: FACTS_RULES, SITE_SYS: SITE_SYS };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
