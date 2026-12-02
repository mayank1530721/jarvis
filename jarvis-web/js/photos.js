// Photos you drop in for a website. Stored in the browser (resized), used by builds and uploaded to GitHub as real image files.
(function (root) {
  "use strict";
  var J = root.J = root.J || {}, KEY = "jarvis.photos", MAX = 12;
  function all() { var l = J.store ? J.store.get(KEY, []) : []; return Array.isArray(l) ? l : []; }
  function save(l) { if (J.store) J.store.set(KEY, l.slice(0, MAX)); }
  function slug(s) { return String(s || "photo").toLowerCase().replace(/\.[a-z0-9]+$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "photo"; }
  function list() { return all(); }
  // Adds a photo from a data URL (already resized). Returns the entry.
  function addData(dataUrl, name, label) {
    var m = /^data:image\/jpeg;base64,([A-Za-z0-9+\/=]+)$/.exec(String(dataUrl || ""));
    if (!m) throw new Error("Photos must be JPEG data.");
    var l = all(); if (l.length >= MAX) throw new Error("You can keep up to " + MAX + " photos. Remove one first.");
    var base = slug(name), file = base + ".jpg", n = 2;
    while (l.some(function (p) { return p.file === file; })) file = base + "-" + (n++) + ".jpg";
    var e = { file: file, label: String(label || base.replace(/-/g, " ")).slice(0, 80), b64: m[1] };
    l.push(e); save(l); return e;
  }
  // Browser only: shrink a picked file to max 1400px JPEG so uploads stay small.
  function add(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        try {
          var k = Math.min(1, 1400 / Math.max(img.width, img.height)), c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
          var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
          URL.revokeObjectURL(url); res(addData(c.toDataURL("image/jpeg", 0.82), file.name));
        } catch (e) { rej(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error("Could not read " + file.name + " as a picture.")); };
      img.src = url;
    });
  }
  function remove(file) { save(all().filter(function (p) { return p.file !== file; })); }
  function setLabel(file, label) { save(all().map(function (p) { if (p.file === file) p.label = String(label || "").slice(0, 80); return p; })); }
  function find(ref) {
    var r = String(ref || "").toLowerCase().replace(/^images\//, "");
    return all().filter(function (p) { return p.file.toLowerCase() === r || p.file.toLowerCase() === r + ".jpg" || p.label.toLowerCase() === r; })[0] || null;
  }
  // Text for the builder: exactly which image paths it may use.
  function forPrompt() {
    var l = all(); if (!l.length) return "";
    return "PHOTOS THE OWNER PROVIDED (use these, and only these, as images; reference them by the exact relative path, with the label as alt text; place each where it fits, e.g. hero, gallery, about):\n" +
      l.map(function (p) { return "- images/" + p.file + " : " + p.label; }).join("\n");
  }
  function used(html) { var s = String(html || ""); return all().filter(function (p) { return s.indexOf("images/" + p.file) >= 0; }); }
  // Swap relative paths for data URLs so a preview or a single downloaded file still shows the pictures.
  function inline(html) {
    var s = String(html || ""); used(s).forEach(function (p) { s = s.split("images/" + p.file).join("data:image/jpeg;base64," + p.b64); }); return s;
  }
  // Files to upload next to index.html. prefix is "" or "folder/".
  function filesFor(html, prefix) {
    return used(html).map(function (p) { return { path: (prefix || "") + "images/" + p.file, b64: p.b64 }; });
  }
  J.photos = { list: list, add: add, addData: addData, remove: remove, setLabel: setLabel, find: find, forPrompt: forPrompt, used: used, inline: inline, filesFor: filesFor };
})(typeof window !== "undefined" ? window : globalThis);
