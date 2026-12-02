// A list of what Jarvis changed on GitHub, newest first, with enough saved to undo each change.
(function (root) {
  "use strict";
  var J = root.J = root.J || {};
  var KEY = "jarvis.history", MAX = 40;
  function all() { var l = J.store ? J.store.get(KEY, []) : []; return Array.isArray(l) ? l : []; }
  function save(l) { if (J.store) J.store.set(KEY, l.slice(0, MAX)); }
  // rec is the "undo" record from J.github.apply. Returns the saved entry (with an id).
  function add(rec, extra) {
    var e = Object.assign({}, rec, extra || {}, { id: "h" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), at: Date.now(), undone: false });
    save([e].concat(all())); return e;
  }
  function get(id) { return all().filter(function (e) { return e.id === id; })[0] || null; }
  function list(n) { return all().slice(0, n || MAX); }
  function latestUndoable() { return all().filter(function (e) { return !e.undone && !e.noUndo; })[0] || null; }
  function markUndone(id) { save(all().map(function (e) { return e.id === id ? Object.assign({}, e, { undone: true }) : e; })); }
  function label(e) {
    var n = (e.files || []).length, what = e.kind === "repo" ? "created repository" : e.mode === "pr" ? "opened a pull request in" : "changed " + n + " file" + (n === 1 ? "" : "s") + " in";
    return what + " " + e.repo + ": " + String(e.message || "").slice(0, 80);
  }
  J.history = { add: add, get: get, list: list, latestUndoable: latestUndoable, markUndone: markUndone, label: label };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
