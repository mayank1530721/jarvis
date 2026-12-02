// The Tasks panel: a to-do list you can type into, tick off and delete, and that JARVIS and FRIDAY can read and change.
// The app-*.js files form one program: they share a scope and load in the order listed in index.html.
"use strict";
  // ---------- tasks ----------
  let taskList = J.tasks.valid(store.get("jarvis.tasks", []));
  const saveTasks = () => store.set("jarvis.tasks", taskList);

  function renderTasks() {
    const box = $("taskList"); if (!box) return;
    box.innerHTML = "";
    $("taskCount").textContent = J.tasks.label(taskList);
    $("taskClear").hidden = !J.tasks.doneCount(taskList);
    if (!taskList.length) { box.append(el("div", "empty", "Nothing yet. Type below, or tell JARVIS: \"add a task to...\"")); return; }
    for (const t of taskList.filter(x => !x.done).concat(taskList.filter(x => x.done))) {   // open ones first
      const row = el("div", "task" + (t.done ? " done" : ""));
      const tick = el("button", "tick", t.done ? "✓" : ""); tick.type = "button";
      tick.title = t.done ? "Mark as not done" : "Mark as done"; tick.setAttribute("aria-label", tick.title + ": " + t.text);
      tick.onclick = () => { taskList = J.tasks.toggle(taskList, t.id); saveTasks(); renderTasks(); };
      const del = el("button", "tx", "×"); del.type = "button";
      del.title = "Delete"; del.setAttribute("aria-label", "Delete: " + t.text);
      del.onclick = () => { taskList = J.tasks.remove(taskList, t.id); saveTasks(); renderTasks(); };
      row.append(tick, el("span", "tt", t.text), del);
      box.append(row);
    }
  }
  // One way in for the panel and for the agents' add_task tool. Returns "added", "empty", "duplicate" or "full".
  function taskAdd(text) {
    const r = J.tasks.add(taskList, text);
    if (r.status === "added") { taskList = r.list; saveTasks(); renderTasks(); }
    return r.status;
  }
  function taskDone(text) {
    const t = J.tasks.find(taskList, text);
    if (!t) return null;
    taskList = J.tasks.toggle(taskList, t.id); saveTasks(); renderTasks();
    return t;
  }
  // What JARVIS and FRIDAY are told about the list (nobody else, and never inside a private chat).
  const tasksBlock = id => {
    if (S.privateChat || (id !== "jarvis" && id !== "friday")) return "";
    const lines = J.tasks.lines(taskList, 12);
    return "\nThe user keeps a to-do list in the Tasks panel on their screen. " + (lines ? "Open tasks, newest first:\n" + lines + "\n" : "It has no open tasks right now.\n") +
      "To change it use add_task or complete_task, and only say a task was added or finished when the tool says so.";
  };

  $("taskForm").onsubmit = e => {
    e.preventDefault();
    const box = $("taskInput"), s = taskAdd(box.value);
    if (s === "full") add("sys", "The task list is full (" + J.tasks.MAX_TASKS + "). Delete or clear finished tasks to add more.");
    else box.value = "";   // added, or already on the list: either way the box is done with
  };
  $("taskClear").onclick = () => { taskList = J.tasks.clearDone(taskList); saveTasks(); renderTasks(); };
