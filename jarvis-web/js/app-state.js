// The app's shared state: chat histories, projects, activity log and timers.
// The app-*.js files form one program: they share a scope and load in the order listed in index.html.
"use strict";
  // ---------- state ----------
  const S = {
    agent: "jarvis", state: "idle", busy: false, speaking: false, switching: false,
    speakOn: store.get("jarvis.speak", false),
    acting: null,   // set while one agent works inside another agent's screen
    work: store.get("jarvis.lastWork", null),   // the newest repository or site, so "the link" always means something
    memories: store.get("jarvis.memories", []),
    histories: {},          // agent id -> API-format messages, each agent keeps its own
    privateChat: false, privHist: {},   // private chat: each of JARVIS and FRIDAY keeps its own conversation (S.privateHistory is the active one)
    last: null,             // the specialist agent talked about most recently, so "tell him to..." knows who "him" is
    pending: null           // { agent, bubble, row } while JARVIS waits for "are you certain?"
  };
  Object.defineProperty(S, "privateHistory", {
    get() { return S.privHist[S.agent] || (S.privHist[S.agent] = []); },
    set(v) { if (Array.isArray(v) && !v.length) S.privHist = {}; }   // assigning [] clears every private conversation
  });
  const hist = id => { id = id || S.agent; return S.histories[id] || (S.histories[id] = store.get("jarvis.history." + id, [])); };
  const saveHist = id => {
    const h = hist(id);
    if (h.length > 80) { let n = h.length - 60; while (n < h.length && h[n].role !== "user") n++; if (n < h.length) J.memo.archive(id, h.splice(0, n)); }   // never lost: the overflow is archived and searchable
    S.histories[id] = h; store.set("jarvis.history." + id, h);
  };
  const agent = id => J.AGENTS[id || S.agent];
  const userCount = id => hist(id).filter(m => m.role === "user").length;

  let projects = store.get("jarvis.projects", []);
  let activeProjectId = store.get("jarvis.activeProject", null);
  const activeProject = () => projects.find(p => p.id === activeProjectId) || null;

  const activityLog = [];     // newest first: { t, text, agent }
  const timersList = [];      // { label, end }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

