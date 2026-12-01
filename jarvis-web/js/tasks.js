// The to-do list: plain logic with no screen and no network, so it can be tested.
// The Tasks panel and the agents' add_task / complete_task tools both go through these functions.
// A task is { id, text, done, at } and every function returns a new list instead of changing the old one.
(function (root) {
  var J = root.J = root.J || {};
  var MAX_TASKS = 100, MAX_LEN = 200;

  function clean(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, MAX_LEN); }
  function same(a, b) { return clean(a).toLowerCase() === clean(b).toLowerCase(); }
  function newId(list) {
    var id;
    do { id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); } while ((list || []).some(function (t) { return t.id === id; }));
    return id;
  }
  function valid(list) {
    return (Array.isArray(list) ? list : []).filter(function (t) { return t && typeof t.text === "string" && typeof t.id === "string"; })
      .map(function (t) { return { id: t.id, text: clean(t.text), done: !!t.done, at: Number(t.at) || 0 }; })
      .filter(function (t) { return t.text; });
  }

  var tasks = {
    MAX_TASKS: MAX_TASKS, MAX_LEN: MAX_LEN, clean: clean, valid: valid,

    // Adds a task to the top of the open ones. status: "added", "empty", "duplicate" (an open task with the same words) or "full".
    add: function (list, text, id, now) {
      list = valid(list); text = clean(text);
      if (!text) return { status: "empty", list: list };
      if (list.some(function (t) { return !t.done && same(t.text, text); })) return { status: "duplicate", list: list };
      if (list.length >= MAX_TASKS) return { status: "full", list: list };
      var task = { id: id || newId(list), text: text, done: false, at: now == null ? Date.now() : now };
      return { status: "added", list: [task].concat(list), task: task };
    },
    toggle: function (list, id) {
      return valid(list).map(function (t) { return t.id === id ? { id: t.id, text: t.text, done: !t.done, at: t.at } : t; });
    },
    remove: function (list, id) { return valid(list).filter(function (t) { return t.id !== id; }); },
    clearDone: function (list) { return valid(list).filter(function (t) { return !t.done; }); },
    open: function (list) { return valid(list).filter(function (t) { return !t.done; }); },
    doneCount: function (list) { return valid(list).filter(function (t) { return t.done; }).length; },

    // Finds the open task a person means by a few words: the same words first, then one containing the words, then any
    // task that shares every word. Returns null when nothing fits or when two different tasks fit equally well.
    find: function (list, query) {
      var q = clean(query).toLowerCase();
      if (!q) return null;
      var open = tasks.open(list), hit;
      hit = open.filter(function (t) { return t.text.toLowerCase() === q; });
      if (hit.length === 1) return hit[0];
      hit = open.filter(function (t) { return t.text.toLowerCase().indexOf(q) >= 0 || q.indexOf(t.text.toLowerCase()) >= 0; });
      if (hit.length === 1) return hit[0];
      if (hit.length > 1) return null;
      var qw = q.split(/[^a-z0-9ऀ-ॿ]+/).filter(function (w) { return w.length > 1; });
      if (!qw.length) return null;
      hit = open.filter(function (t) { var lc = t.text.toLowerCase(); return qw.every(function (w) { return lc.indexOf(w) >= 0; }); });
      return hit.length === 1 ? hit[0] : null;
    },

    // "3 open" / "none open", for the panel heading.
    label: function (list) {
      var n = tasks.open(list).length;
      return n ? n + " open" : "none open";
    },
    // The open tasks as plain lines for a prompt or a tool answer (newest first, capped).
    lines: function (list, max) {
      return tasks.open(list).slice(0, max || 12).map(function (t) { return "- " + t.text; }).join("\n");
    }
  };
  J.tasks = tasks;
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
