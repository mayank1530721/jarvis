// NFC / QR "tap page" for a cafe: review, Instagram, WhatsApp, call, directions, and an optional menu with table ordering
// that sends the order to the cafe on WhatsApp. One self-contained mobile page, built from a fixed template (no AI), so it always works.
(function (root) {
  "use strict";
  var J = root.J = root.J || {};
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function url(u, hostRe) {
    var s = String(u || "").trim(); if (!s) return "";
    if (!/^https?:\/\//i.test(s)) s = "https://" + s;
    try { var x = new URL(s); if (!/^https?:$/.test(x.protocol)) return ""; if (hostRe && !hostRe.test(x.hostname)) return ""; return x.href; } catch (e) { return ""; }
  }
  var GOOGLE = /(^|\.)(google\.[a-z.]+|g\.page|goo\.gl|maps\.app\.goo\.gl|g\.co)$/i;
  function insta(v) { var m = /instagram\.com\/([A-Za-z0-9._]+)/i.exec(String(v || "")) || /^@?([A-Za-z0-9._]{2,30})$/.exec(String(v || "").trim()); return m ? "https://instagram.com/" + m[1] : ""; }
  function digits(v) { return String(v || "").replace(/\D/g, ""); }
  // "Coffee: Cold Coffee - 120" lines -> [{cat, name, price}]
  function parseMenu(text) {
    var out = [], cat = "Menu";
    String(text || "").split(/\r?\n/).forEach(function (line) {
      line = line.trim(); if (!line) return;
      var m = /^(.*?)[\s:\-–—|]+(?:₹|rs\.?|inr)?\s*(\d{1,5})(?:\s*\/-)?\s*$/i.exec(line);
      if (m && m[1].trim()) out.push({ cat: cat, name: m[1].replace(/[\s:\-–—|]+$/, "").slice(0, 60), price: +m[2] });
      else if (/^[^\d]{1,40}:?$/.test(line) || /^#+\s/.test(line)) cat = line.replace(/^#+\s*/, "").replace(/:$/, "").slice(0, 40);
    });
    return out;
  }
  function page(c) {
    var warn = [], name = String(c.name || "").trim().slice(0, 60); if (!name) throw new Error("The cafe needs a name.");
    var color = /^#[0-9a-f]{6}$/i.test(c.color || "") ? c.color : "#b4572b", cur = esc((c.currency || "₹").slice(0, 3));
    var review = url(c.review, GOOGLE), ig = insta(c.instagram), wa = digits(c.whatsapp), phone = digits(c.phone), maps = url(c.maps, GOOGLE);
    if (c.review && !review) warn.push("The review link was not a Google link, so the review button was left out.");
    if (!c.review) warn.push("No Google review link: that is the main button of the card. Get it from the cafe's Google Business profile (Share review form).");
    if (c.maps && !maps) warn.push("The directions link was not a Google Maps link, so it was left out.");
    if (wa && (wa.length < 8 || wa.length > 15)) { warn.push("The WhatsApp number does not look right (use the full number with country code, e.g. 919876543210)."); wa = ""; }
    var items = (c.menu && c.menu.length ? c.menu : parseMenu(c.menuText)).filter(function (i) { return i && i.name && i.price > 0; }).slice(0, 80);
    var order = !!(c.ordering && wa && items.length);
    if (c.ordering && !order) warn.push("Ordering needs a WhatsApp number and at least one menu item with a price, so it was turned off.");
    var btn = function (href, label, cls, ext) { return href ? '<a class="btn ' + cls + '" href="' + esc(href) + '"' + (ext ? ' target="_blank" rel="noopener noreferrer"' : "") + ">" + label + "</a>" : ""; };
    var cats = [], by = {}; items.forEach(function (i) { if (!by[i.cat]) { by[i.cat] = []; cats.push(i.cat); } by[i.cat].push(i); });
    var idx = 0, menuHtml = cats.map(function (k) {
      return "<h3>" + esc(k) + "</h3>" + by[k].map(function (i) {
        var n = idx++; return '<div class="item"><div><b>' + esc(i.name) + '</b><span>' + cur + i.price + "</span></div>" +
          (order ? '<div class="qty"><button type="button" data-d="-1" data-i="' + n + '" aria-label="Remove one ' + esc(i.name) + '">&minus;</button><output id="q' + n + '">0</output><button type="button" data-d="1" data-i="' + n + '" aria-label="Add one ' + esc(i.name) + '">+</button></div>' : "") + "</div>";
      }).join("");
    }).join("");
    var data = JSON.stringify({ items: items.map(function (i) { return [i.name, i.price]; }), wa: wa, cur: c.currency || "₹", cafe: name }).replace(/</g, "\\u003c");
    var html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(name) + (c.city ? " · " + esc(c.city) : "") + '</title>' +
      '<meta name="description" content="' + esc(name) + ": review us, follow us" + (items.length ? ", see the menu" : "") + '.">' +
      "<style>:root{--c:" + color + ";--bg:#fbf7f2;--ink:#2a211b;--card:#fff;--mut:#7a6d63}@media(prefers-color-scheme:dark){:root{--bg:#171210;--ink:#f3ebe3;--card:#221b17;--mut:#a89a8e}}" +
      "*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}main{max-width:480px;margin:0 auto;padding:28px 18px 120px}" +
      "header{text-align:center;margin-bottom:22px}h1{font:700 30px/1.15 Georgia,'Times New Roman',serif;margin:0 0 6px}.tag{color:var(--mut);margin:0}" +
      ".btn{display:flex;align-items:center;justify-content:center;gap:8px;min-height:54px;margin:10px 0;border-radius:14px;font-weight:600;text-decoration:none;color:var(--ink);background:var(--card);border:1px solid rgba(128,128,128,.25)}.btn.main{background:var(--c);color:#fff;border-color:transparent;font-size:18px;min-height:62px}" +
      ".btn:active{transform:scale(.98)}h2{font:700 22px Georgia,serif;margin:30px 0 4px}h3{margin:22px 0 6px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--c)}" +
      ".item{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:11px 0;border-bottom:1px solid rgba(128,128,128,.2)}.item span{display:block;color:var(--mut);font-size:14px}" +
      ".qty{display:flex;align-items:center;gap:10px}.qty button{width:36px;height:36px;border-radius:50%;border:1px solid var(--c);background:transparent;color:var(--c);font-size:20px;cursor:pointer}.qty output{min-width:18px;text-align:center}" +
      "#bar{position:fixed;left:0;right:0;bottom:0;padding:12px 18px;background:var(--bg);border-top:1px solid rgba(128,128,128,.25);display:none}#bar .btn{margin:0;border:0;cursor:pointer;width:100%;font-size:17px}small{display:block;color:var(--mut);text-align:center;margin-top:18px}" +
      "</style></head><body><main><header><h1>" + esc(name) + '</h1><p class="tag">' + esc(c.tagline || (c.city ? "Welcome to " + c.city : "Welcome")) + "</p></header>" +
      '<p id="table" class="tag" style="text-align:center"></p>' +
      btn(review, "&#9733; Leave us a Google review", "main", true) + btn(ig, "Follow us on Instagram", "", true) + (wa ? btn("https://wa.me/" + wa, "Chat on WhatsApp", "", true) : "") +
      (phone ? btn("tel:+" + phone, "Call us", "", false) : "") + btn(maps, "Get directions", "", true) +
      (items.length ? "<h2>Menu</h2>" + menuHtml + (order ? "<small>Your order is sent to the cafe on WhatsApp. Pay at the table as usual.</small>" : "") : "") +
      "</main>" + (order ? '<div id="bar"><button class="btn main" id="send" type="button"></button></div>' : "") +
      "<script>(function(){var t=(new URLSearchParams(location.search).get('table')||'').replace(/[^A-Za-z0-9]/g,'').slice(0,6),p=document.getElementById('table');if(t)p.textContent='Table '+t;" +
      (order ? "var D=" + data + ",q=D.items.map(function(){return 0}),bar=document.getElementById('bar'),send=document.getElementById('send');" +
        "function draw(){var n=0,sum=0;q.forEach(function(v,i){n+=v;sum+=v*D.items[i][1];var o=document.getElementById('q'+i);if(o)o.textContent=v});bar.style.display=n?'block':'none';send.textContent='Send order ('+n+' item'+(n>1?'s':'')+', '+D.cur+sum+') on WhatsApp'}" +
        "document.addEventListener('click',function(e){var b=e.target.closest('button[data-i]');if(!b)return;var i=+b.dataset.i;q[i]=Math.max(0,Math.min(20,q[i]+(+b.dataset.d)));draw()});" +
        "send.onclick=function(){var s=0,l=[];q.forEach(function(v,i){if(v){l.push(v+' x '+D.items[i][0]+' = '+D.cur+v*D.items[i][1]);s+=v*D.items[i][1]}});if(!l.length)return;var m='New order'+(t?' - Table '+t:'')+' ('+D.cafe+')\\n'+l.join('\\n')+'\\nTotal: '+D.cur+s;window.open('https://wa.me/'+D.wa+'?text='+encodeURIComponent(m),'_blank')};draw();" : "") +
      "})();<\/script></body></html>";
    return { html: html, warnings: warn, items: items.length, ordering: order };
  }
  // The link written onto a tag for the friend's hosted template page (it reads ?name=&type=&city=&wa=&review=&insta=&fb=).
  // Only checked values go in: a review link must be a Google link, WhatsApp digits only, Instagram/Facebook must be real profile links.
  var FB = /(^|\.)(facebook\.com|fb\.com|fb\.me)$/i;
  function linkFor(base, f) {
    var warn = [], b = url(base); if (!b || !/^https:\/\//i.test(b)) return { url: "", warn: ["Put the hosted template address first (it must start with https://)."] };
    var name = String(f.name || "").trim().slice(0, 60); if (!name) return { url: "", warn: ["The business needs a name."] };
    var p = new URLSearchParams(), type = ["cafe", "clinic", "default"].indexOf(f.type) >= 0 ? f.type : "cafe";
    p.set("name", name); p.set("type", type); if (String(f.city || "").trim()) p.set("city", String(f.city).trim().slice(0, 40));
    var wa = digits(f.wa); if (wa) { if (wa.length < 10 || wa.length > 15) warn.push("The WhatsApp number looks wrong (use country code and digits only, like 919876543210)."); else p.set("wa", wa); }
    if (String(f.review || "").trim()) { var r = url(f.review, GOOGLE); if (r) p.set("review", r); else warn.push("The review link is not a Google link, so it was left out."); }
    if (String(f.insta || "").trim()) { var i = insta(f.insta); if (i) p.set("insta", i); else warn.push("The Instagram link was not understood, so it was left out."); }
    if (String(f.fb || "").trim()) { var q = url(f.fb, FB); if (q) p.set("fb", q); else warn.push("The Facebook link is not a Facebook link, so it was left out."); }
    if (!p.get("review")) warn.push("No Google review link yet: the review button will be missing on the card.");
    return { url: b + (b.indexOf("?") >= 0 ? "&" : "?") + p.toString(), warn: warn };
  }
  J.nfc = { linkFor: linkFor, page: page, parseMenu: parseMenu, esc: esc };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
