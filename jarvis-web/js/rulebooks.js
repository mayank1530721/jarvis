// Short rulebooks that ULTRON loads only when a job needs them, so they cost no AI quota the rest of the time.
// They are condensed, in our own words, from two MIT-licensed open skills (credit and thanks):
//   - Hallmark by Nutlope / Together AI  https://github.com/Nutlope/hallmark   (web design rules)
//   - security-audit by Cloudflare       https://github.com/cloudflare/security-audit-skill   (audit method and checks)
(function (root) {
  "use strict";
  var J = root.J = root.J || {};

  var DESIGN = "WEB DESIGN RULES (apply to every page you build):\n" +
    "1. Define every colour and font once as CSS variables on :root and use only those.\n" +
    "2. Never write transition: all. Animate only transform and opacity. Every animation needs a prefers-reduced-motion fallback, and the content must still show with scripts off.\n" +
    "3. Put overflow-x: clip on html and body (not hidden, not 100vw). Use minmax(0, 1fr) for grid tracks and overflow-wrap: break-word on big headings.\n" +
    "4. Every link, button and input gets a clear :focus-visible style.\n" +
    "5. Never invent numbers, testimonials, logo walls, awards or review counts. If the facts are not given, leave them out.\n" +
    "6. No small tracked-out capital labels above headings, no decorative dots, no arrows glued to link text.\n" +
    "7. No purple-to-blue gradients, no cards inside cards, no emoji used as icons, no fake browser or phone windows.\n" +
    "8. Hero: a headline of seven words or fewer, one short sentence and one main button, all visible without scrolling on a 1280x800 screen.\n" +
    "9. Keep it light: about 80 words per screen, six to nine sections, a short page overall.\n" +
    "10. At most two font families, body text at least 16px, one primary button style, consistent corner radius and gaps.\n" +
    "11. Cap the content width and centre it; on wide screens the margins grow, the text column does not.\n" +
    "12. Choose a mood that fits this business (for example warm paper, dark glass, bright and playful) and commit to it everywhere.\n" +
    "13. Pictures: use no stock-photo links. Use CSS, inline SVG, or leave a clearly labelled spot for a real photo.\n" +
    "At the end, name the one real thing (a photo, the real menu) that would improve the page most.";

  var SECURITY = "SECURITY AUDIT METHOD (use it when asked to audit or review code for security):\n" +
    "1. Map first: what the app trusts, where input enters (forms, URLs, storage, messages, APIs), and who the lower-trust people are.\n" +
    "2. A finding needs all of: the lower-trust actor, the input they control, the control that should stop them, the boundary crossed, and a concrete bad result (data read, action done, code run). Without a real affected person or resource it is NOT a finding. Missing best practices, guesses about hosting, crashes, and harm only to yourself are not findings.\n" +
    "3. Read the code path from source to sink and show it. Do not run anything against live systems or the user's real accounts.\n" +
    "4. Label each result: CONFIRMED (path shown, result clear), NEEDS VALIDATION (a real hypothesis blocked by a fact you cannot see, such as a server setting; say exactly which fact), or REJECTED (and why). Only CONFIRMED gets a severity: Critical (anyone can run code, read everything or take over accounts), High (a real control fully beaten), Medium (real but limited), Low (minor disclosure), Info.\n" +
    "5. A second pass must try to disprove each finding before you report it. Never claim more than the code shows.\n" +
    "6. For each confirmed finding give the smallest fix at the last place a decision is made.\n" +
    "WHAT TO CHECK in web and browser code: untrusted data reaching innerHTML, document.write, eval or javascript: URLs; postMessage without an exact origin check; tokens or private data in localStorage, IndexedDB or caches that stay usable after logout; service workers caching personal responses; links with target=_blank and no noopener; redirects built from user input; state-changing requests with no CSRF protection; cookies that are too broad or not rotated at login; JWTs or OAuth redirects that are not verified strictly; API keys that end up in client code, URLs or logs; reset or invite links built from a client-supplied host; credentialed CORS that reflects any origin.";

  var EDIT = "EDITING AN EXISTING SITE:\n" +
    "1. The site to change is the MOST RECENT WORK repository unless the user names another one. Do not ask which.\n" +
    "2. github_tree, then github_read the file(s) involved IN FULL before changing anything.\n" +
    "3. Change only what was asked, using find/replace edits whose 'find' text is copied exactly from what you read. Never rewrite a whole file for a small change; every other character stays as it is.\n" +
    "4. A colour or font change belongs in the :root CSS variables, once.\n" +
    "5. Use straight_to_main true when Jarvis made the repository, so the live site updates; the user still approves it. Other repositories get a pull request.\n" +
    "6. Then say plainly what changed and give the live link (GitHub Pages can take a minute to refresh). If the request is vague, pick the most likely reading, do it, and say what you assumed.";

  var EDIT_VERBS = /\b(change|edit|update|fix|tweak|modify|replace|rename|remove|delete|swap|add)\b|\bmake (the|my|it|this|that)\b/i;
  var EDIT_THINGS = /\b(site|website|web ?page|page|header|heading|title|menu|prices?|text|colou?rs?|buttons?|section|footer|logo|fonts?|links?|images?|photos?|contact|hours|address|navbar|nav)\b/i;
  var NEW_SITE = /\b(new|from scratch|build|create|make) (me )?(a|an|another)\b[^.]*\b(site|website|landing ?page|web ?page)\b/i;
  var DESIGN_RE = /\b(web ?sites?|landing ?page|home ?page|web ?page|front-?end|ui|css|html|redesign|design (a|the|my)|build (a|an|the|me) (site|page))\b/i;
  var SECURITY_RE = /\b(security|secure|audit|vulnerab\w*|exploit\w*|pen-?test\w*|hardening|xss|csrf)\b/i;

  // Which rulebooks apply to this request? Returns text to add to ULTRON's instructions, or "".
  function forRequest(text) {
    var t = String(text || ""), out = [];
    if (DESIGN_RE.test(t)) out.push(DESIGN);
    if (SECURITY_RE.test(t)) out.push(SECURITY);
    if (EDIT_VERBS.test(t) && EDIT_THINGS.test(t) && !NEW_SITE.test(t)) out.push(EDIT);
    return out.join("\n\n");
  }

  J.rules = { DESIGN: DESIGN, SECURITY: SECURITY, EDIT: EDIT, forRequest: forRequest };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
