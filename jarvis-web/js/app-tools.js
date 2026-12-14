// The tools the agents can call, and the approval boxes for risky ones.
// The app-*.js files form one program: they share a scope and load in the order listed in index.html.
"use strict";
  // ---------- tools the agents can use ----------
  const TOOLS = [
    { type: "function", function: { name: "recall_memory", description: "Search this workspace's OLDER conversation (saved notes and the exact old messages). Use it when the user refers to something from earlier that you cannot see, or asks 'what did we decide about X'.", parameters: { type: "object", properties: { query: { type: "string", description: "A few keywords" } }, required: ["query"] } } },
    // No-argument functions must omit "parameters": Gemini's OpenAI-compatible endpoint rejects an empty schema.
    { type: "function", function: { name: "get_time", description: "Get the current local date and time." } },
    { type: "function", function: { name: "open_website", description: "Open a website in a new browser tab.",
        parameters: { type: "object", properties: { url: { type: "string", description: "Full URL, e.g. https://youtube.com" } }, required: ["url"] } } },
    { type: "function", function: { name: "search_web", description: "Open a Google search for a query in a new tab.",
        parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } } },
    { type: "function", function: { name: "remember", description: "Save one short fact about the user to long-term memory (a single plain sentence). Use it when the user asks you to remember something, and also on your own when they tell you something that will matter later: their projects, preferences, plans, deadlines, people in their life, goals. Do not announce it every time. Never save passwords, keys, card numbers or other secrets, and nothing from a private vault chat.",
        parameters: { type: "object", properties: { fact: { type: "string" } }, required: ["fact"] } } },
    { type: "function", function: { name: "recall_memory", description: "Search everything you have remembered about the user for a topic. Only the most relevant facts are shown to you automatically, so use this when you need something that might be stored.",
        parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } } },
    { type: "function", function: { name: "set_timer", description: "Set a timer that alerts the user when it ends.",
        parameters: { type: "object", properties: { seconds: { type: "number" }, label: { type: "string" } }, required: ["seconds"] } } },
    { type: "function", function: { name: "calendar_add", description: "Put an event on the user's calendar. 'when' is plain words such as 'tomorrow 5pm', 'friday 10am', '15 dec 7pm' or 'in 2 hours'. Reminds 10 minutes before unless told otherwise.",
        parameters: { type: "object", properties: { title: { type: "string" }, when: { type: "string" }, remind_minutes: { type: "number" }, repeat: { type: "string", enum: ["none", "daily", "weekly", "monthly", "weekdays"] } }, required: ["title", "when"] } } },
    { type: "function", function: { name: "music", description: "Play music through the user's Spotify on this computer. action 'play' with a song/artist/playlist in query opens Spotify's search for it (the user may need to press play on the result); 'pause' (toggles play/pause), 'next', 'prev', 'volume_up', 'volume_down', 'mute' control whatever is already playing. 'save_playlist' stores one of the user's Spotify playlists (name in query... put the playlist link in query and its short name in name); 'playlist' starts a saved playlist by name (query; empty means the only/first saved one). Needs the desktop agent running.", parameters: { type: "object", properties: { action: { type: "string", enum: ["play", "playlist", "save_playlist", "pause", "next", "prev", "volume_up", "volume_down", "mute"] }, query: { type: "string" }, name: { type: "string" } }, required: ["action"] } } },
    { type: "function", function: { name: "calendar_list", description: "List what is on the user's calendar in the next N days (default 7)." , parameters: { type: "object", properties: { days: { type: "number" } } } } },
    { type: "function", function: { name: "calendar_remove", description: "Delete a calendar event by a few words of its title.", parameters: { type: "object", properties: { title: { type: "string" } }, required: ["title"] } } },
    { type: "function", function: { name: "alarm_set", description: "Set an alarm that rings (sound, pop-up and a spoken line) while Jarvis is open. Give 'time' as 24-hour HH:MM for a daily or weekday alarm, or 'when' in plain words for a one-time alarm.",
        parameters: { type: "object", properties: { label: { type: "string" }, time: { type: "string" }, when: { type: "string" }, repeat: { type: "string", enum: ["once", "daily", "weekdays"] } } } } },
    { type: "function", function: { name: "alarm_list", description: "List the user's alarms." } },
    { type: "function", function: { name: "alarm_cancel", description: "Delete an alarm by a few words of its label or its time.", parameters: { type: "object", properties: { label: { type: "string" } }, required: ["label"] } } },
    { type: "function", function: { name: "add_task", description: "Add one item to the user's to-do list (the Tasks panel on their screen). Use it when they ask you to add a task, put something on their list, or not let them forget a to-do. One short line of plain text.",
        parameters: { type: "object", properties: { text: { type: "string" } }, required: ["text"] } } },
    { type: "function", function: { name: "list_tasks", description: "List the open items on the user's to-do list." } },
    { type: "function", function: { name: "complete_task", description: "Mark one open item on the user's to-do list as done. Give a few words from the task.",
        parameters: { type: "object", properties: { text: { type: "string" } }, required: ["text"] } } }
  ];
  // Uplika (social posting). JARVIS and FRIDAY (her social desk) have it, only once a key is saved, and every post needs the user's approval.
  const uplikaKey = () => String(store.get("jarvis.uplika", "") || "");
  J.uplika.relay = String(store.get("jarvis.uplikaRelay", "") || "");
  const UPLIKA_TOOLS = [
    { type: "function", function: { name: "uplika_accounts", description: "List the user's connected social channels (id, platform, handle, status) from Uplika." } },
    { type: "function", function: { name: "uplika_publish", description: "Draft a social post. The user is shown the text and channels and must approve before anything is posted, so call this only when they asked to post something. Do not claim it was posted unless the result says it was.",
        parameters: { type: "object", properties: { content: { type: "string", description: "The post text exactly as it should appear." }, channels: { type: "array", items: { type: "string" }, description: "Platform names, handles or ids, e.g. [\"instagram\"]. Omit to use every active channel." } }, required: ["content"] } } }
  ];
  // Video posting: FRIDAY only, needs the Uplika key and the desktop agent (it reads the clip and uploads it).
  const VIDEO_TOOL = { type: "function", function: { name: "uplika_publish_video", description: "Post a video clip from the clips folder (use fs_list-style names from clips_list) with its caption. The user sees the caption, channels and file and must approve first. Do not claim it was posted unless the result says it was.",
      parameters: { type: "object", properties: { file: { type: "string", description: "Path of the .mp4/.mov/.webm inside the workspace, e.g. clips/clip1.mp4" }, content: { type: "string", description: "Caption/description with hashtags, exactly as it should appear." }, title: { type: "string", description: "YouTube title (max 100 chars), used when posting to YouTube." }, channels: { type: "array", items: { type: "string" } } }, required: ["file", "content"] } } };
  const CLIPS_TOOL = { type: "function", function: { name: "clips_list", description: "List the video clips (.mp4/.mov/.webm) in a workspace folder, default 'clips'. Use this to see what the user has ready to post.",
      parameters: { type: "object", properties: { folder: { type: "string" } } } } };
  // Clip desk: VISION finds a source video, then downloads it, reads its captions and cuts the best moments into the clips folder.
  // Needs yt-dlp and ffmpeg on the user's computer; every download and cut is approved by the user.
  const CLIP_TOOLS = [
    { type: "function", function: { name: "clip_search", description: "Search YouTube for source videos (no key needed). Set creative_commons true to only get Creative Commons videos that are free to reuse. Returns id, title, channel, length, views and link.",
        parameters: { type: "object", properties: { query: { type: "string" }, creative_commons: { type: "boolean" }, count: { type: "number" } }, required: ["query"] } } },
    { type: "function", function: { name: "clip_fetch", description: "Download one source video to the clips/source folder and return its timestamped transcript ([mm:ss] text) from the video's captions. The downloader tries yt-dlp default clients, then an mweb fallback for SABR-related failures; a PO Token provider may be needed for some videos. The user approves first. Only use videos the user says are allowed (campaign sources, their own, Creative Commons).",
        parameters: { type: "object", properties: { url: { type: "string" } }, required: ["url"] } } },
    { type: "function", function: { name: "clip_cut", description: "Cut clips from a downloaded source into the clips folder. Each segment: start and end in seconds (5 to 180 s long), name. Max 8. vertical true crops to 9:16 for Reels/Shorts. The user approves first. Afterwards tell the user FRIDAY can write captions and post them.",
        parameters: { type: "object", properties: { source: { type: "string", description: "The 'source' path returned by clip_fetch." }, segments: { type: "array", items: { type: "object", properties: { start: { type: "number" }, end: { type: "number" }, name: { type: "string" } }, required: ["start", "end"] } }, vertical: { type: "boolean" } }, required: ["source", "segments"] } } }
  ];
  // GitHub (code). Only ULTRON has it, once a token is saved. Reading is free; every change needs approval and lands on a new branch as a pull request.
  const ghToken = () => String(store.get("jarvis.github", "") || "");
  // Remember the newest repo/site. "Give me the link" then has an answer without asking which one.
  // ---------- history and undo ----------
  const timeAgo = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " d ago"; };
  function addUndoButton(bubble, e) {
    if (!e || e.noUndo || e.undone) return;
    const b = el("button", "resume", "Undo"); b.type = "button";
    b.onclick = async () => { b.disabled = true; const ok = await undoChange(e.id); if (!ok) b.disabled = false; };
    bubble.appendChild(b);
  }
  // Save a change in the history and offer Undo for it.
  function recordChange(res, label) {
    if (!res || !res.undo) return null;
    const e = J.history.add(res.undo, { kind: "change" });
    const bubble = add("sys", "Saved to history: " + J.history.label(e) + ". " + (e.mode === "pr" ? "Undo closes the pull request." : "Undo puts the old version back."));
    addUndoButton(bubble, e); return e;
  }
  async function undoChange(id) {
    const e = J.history.get(id);
    if (!e) { add("sys", "I can't find that change in the history."); return false; }
    if (e.undone) { add("sys", "That change was already undone."); return false; }
    if (!ghToken()) { add("sys", "Add a GitHub token in Settings first."); return false; }
    const lines = e.mode === "pr" ? "This closes the pull request and deletes its branch. Nothing on the main branch changes." : (e.files || []).map(f => (f.action === "new" ? "REMOVE  " : "RESTORE ") + f.path).join("\n");
    if (!(await askChange("Undo: " + J.history.label(e) + "\n\n" + lines + "\n\nThis adds an ordinary 'Undo' commit; nothing is force-pushed, and files changed since are left alone."))) { add("sys", "Cancelled. Nothing was undone."); return false; }
    try {
      const r = await J.github.undo(ghToken(), e);
      if (r.ok) J.history.markUndone(id);
      add("sys", r.text); logActivity("Undo: " + J.history.label(e), S.acting || S.agent);
      return r.ok;
    } catch (err) { add("sys", "The undo failed: " + err.message); return false; }
  }
  function showHistory() {
    const l = J.history.list(10);
    if (!l.length) { add("sys", "Nothing has been changed on GitHub yet. When Jarvis pushes something, it appears here with an Undo button."); return; }
    add("sys", "Recent GitHub changes (newest first):");
    l.forEach(e => { const b = add("sys", timeAgo(e.at) + ": " + J.history.label(e) + (e.undone ? "  [undone]" : e.noUndo ? "  [delete the repository on GitHub to undo]" : "")); addUndoButton(b, e); });
  }
  async function undoLatest() {
    const e = J.history.latestUndoable();
    if (!e) { add("sys", "There is nothing to undo. Say /history to see what was changed."); return; }
    await undoChange(e.id);
  }

  // Repositories Jarvis made itself. Only these may have changes committed straight to main; everything else is a pull request.
  const madeRepos = () => store.get("jarvis.madeRepos", []) || [];
  const isMade = repo => madeRepos().includes(String(repo || "").toLowerCase());
  // Website repositories ULTRON may change and publish on his own. The user's own code (Jarvis, ClipCore, the desktop agent) is never on this list.
  const PROTECTED = /\/(jarvis[^/]*|clipcore[^/]*|desktop-agent[^/]*)$/i;
  const trustedRepos = () => store.get("jarvis.trustedRepos", []) || [];
  const isProtected = repo => PROTECTED.test("/" + String(repo || "").replace(/^.*\//, "")) || /^[^/]*\/(jarvis|clipcore)/i.test(String(repo || ""));
  const isTrusted = repo => !isProtected(repo) && (isMade(repo) || trustedRepos().includes(String(repo || "").toLowerCase()));
  function trustRepo(repo) { const l = trustedRepos(), k = String(repo || "").toLowerCase(); if (k && !isProtected(k) && !l.includes(k)) store.set("jarvis.trustedRepos", l.concat(k).slice(-60)); }
  const WEB_FILE = /\.(html?|css|js|json|svg|txt|md|png|jpe?g|webp|gif|ico|xml|webmanifest)$/i;
  const webOnly = files => Array.isArray(files) && files.length > 0 && files.every(f => f && WEB_FILE.test(String(f.path || "")) && !/(^|\/)\.github\//i.test(String(f.path || "")));
  function markMade(repo) { const l = madeRepos(), k = String(repo || "").toLowerCase(); if (k && !l.includes(k)) store.set("jarvis.madeRepos", l.concat(k).slice(-60)); }
  function rememberWork(repo, what, extra) {
    const m = /^([^/]+)\/(.+)$/.exec(String(repo || "")); if (!m) return;
    const o = m[1].toLowerCase();
    S.work = { repo, url: "https://github.com/" + repo, pages: m[2].toLowerCase() === o + ".github.io" ? "https://" + o + ".github.io/" : "https://" + o + ".github.io/" + m[2] + "/", what: what || "", ...(extra || {}), at: Date.now() };
    store.set("jarvis.lastWork", S.work);
  }
  const workNote = () => S.work ? "\nMOST RECENT WORK: " + (S.work.what || "a project") + " in the GitHub repository " + S.work.repo + " (" + S.work.url + "). If it is a website and GitHub Pages is on, it is live at " + S.work.pages + ". When the user says \"the link\", \"it\", \"this\" or \"the site\", they mean THIS. Give the link(s) straight away; never ask which one." : "";
  const GH_TOOLS = [
    { type: "function", function: { name: "github_repos", description: "List the user's GitHub repositories (name, default branch, private or public)." } },
    { type: "function", function: { name: "github_create_repo", description: "Create a NEW repository on the user's GitHub account (it starts with a README). The user is asked to approve first. After it exists, use github_propose_change to add files.",
        parameters: { type: "object", properties: { name: { type: "string", description: "Repository name, e.g. my-cafe-site" }, description: { type: "string" }, private: { type: "boolean", description: "Default true." } }, required: ["name"] } } },
    { type: "function", function: { name: "github_enable_pages", description: "Turn on GitHub Pages for a PUBLIC repository whose files are already on its main branch, so the website gets a free live address. The user approves first. It can take a minute or two for the site to appear.",
        parameters: { type: "object", properties: { repo: { type: "string", description: "owner/name" } }, required: ["repo"] } } },
    { type: "function", function: { name: "github_merge_pr", description: "Merge a pull request that YOU opened in this app (it must be in the change history) after the user approves in a dialog. Use it when the user says to merge it or make it live. Afterwards the site is checked and you learn whether it really loads.",
        parameters: { type: "object", properties: { repo: { type: "string", description: "owner/name" }, number: { type: "integer", description: "Pull request number" } }, required: ["repo", "number"] } } },
    { type: "function", function: { name: "site_check", description: "Open the LIVE website at its public address and judge it: loads or not, complete page, real content, no placeholder text or broken links. Call it after every change you publish. It lists the problems to fix, or says it looks good.",
        parameters: { type: "object", properties: { url: { type: "string", description: "The live https address" }, expect: { type: "string", description: "Words the page should contain (the business name, a menu item), optional" } }, required: ["url"] } } },
    { type: "function", function: { name: "github_tree", description: "List every file in a repository (path and size) in one call. Do this FIRST on an unfamiliar repository to learn its layout.",
        parameters: { type: "object", properties: { repo: { type: "string", description: "owner/name" }, ref: { type: "string", description: "Branch or commit. Defaults to the default branch." } }, required: ["repo"] } } },
    { type: "function", function: { name: "github_search", description: "Search the code of a repository for a word, function or phrase and get the file paths that contain it. Use it to find where something is defined or used before changing it.",
        parameters: { type: "object", properties: { repo: { type: "string", description: "owner/name" }, query: { type: "string" } }, required: ["repo", "query"] } } },
    { type: "function", function: { name: "github_read", description: "Read one file, or list a folder, in a GitHub repository. Read before you change anything.",
        parameters: { type: "object", properties: { repo: { type: "string", description: "owner/name" }, path: { type: "string", description: "File or folder path. Empty for the repository root." }, ref: { type: "string", description: "Branch or commit. Defaults to the default branch." }, start: { type: "number", description: "Character to start reading from, for long files. The result tells you the next value." } }, required: ["repo"] } } },
    { type: "function", function: { name: "github_propose_change", description: "Propose changes to files in a repository. The user sees exactly what will change and must approve; it is then committed to a NEW branch with a pull request. It never changes the default branch and never merges. For each file give EITHER the complete new content, OR find + replace to change one exact piece of text that appears once in the file (best for small edits in big files). Only call when the user asked for a change.",
        parameters: { type: "object", properties: {
          repo: { type: "string", description: "owner/name" }, message: { type: "string", description: "Short commit message." }, branch: { type: "string", description: "Short branch name; ultron/ is added." },
          files: { type: "array", items: { type: "object", properties: { path: { type: "string" }, content: { type: "string", description: "Full new file content (omit when using find/replace)." }, find: { type: "string", description: "Exact text to replace; must appear exactly once in the existing file." }, replace: { type: "string", description: "Text that replaces it." }, photo: { type: "string", description: "Instead of content: the file name or label of a photo the user added in Photos (listed in your instructions); it is uploaded as a picture at this path." } }, required: ["path"] } },
          pr_title: { type: "string" }, pr_body: { type: "string", description: "What changed and why." },
          straight_to_main: { type: "boolean", description: "Set true for edits to a website repository that Jarvis made, so the change goes live. Ignored for any other repository (those always get a pull request)." } }, required: ["repo", "message", "files"] } } }
  ];
  // The other providers to try, in order, if the first fails. ULTRON (Groq) falls back to Gemini; anyone on Gemini has no
  // second choice except OpenRouter. OpenRouter is last for everyone, and only if a key is saved.
  function altFor(id) {
    const p = J.prefs.get(id), shared = cfg(), list = [];
    if (usesMistral(id) && shared.key) list.push({ cfg: shared, label: "Gemini" });
    if (GROQ_AGENTS.includes(id)) {
      if (usesGroq(id)) { if (shared.key) list.push({ cfg: shared, label: "Gemini" }); }
      else if (!p.base && !p.key && groqKey()) list.push({ cfg: groqCfg(), label: "Groq" });
    }
    if (orKey() && !(p.base && !GROQ_AGENTS.includes(id))) list.push({ cfg: orCfg(), label: "OpenRouter" });
    return list.length ? list : null;
  }

  // Research (VISION). Reads Wikipedia only; free and read-only, so no approval is needed. Every page he reads is logged in his Sources panel.
  const RESEARCH_TOOLS = [
    { type: "function", function: { name: "wiki_search", description: "Search Wikipedia. Returns up to six matching page titles with a snippet and link. Use it to find the right page before reading.",
        parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } } },
    { type: "function", function: { name: "wiki_read", description: "Read the text of one Wikipedia page by its exact title (as returned by wiki_search). Cite the page and its link in your answer.",
        parameters: { type: "object", properties: { title: { type: "string" } }, required: ["title"] } } },
    { type: "function", function: { name: "web_search", description: "Search the whole web through independent search engines. Returns up to twelve deduplicated, relevance-ranked results with titles, snippets and corroborating engines when available. Try more than one focused query, read the strongest sources with web_read, compare evidence, and distinguish facts from inference. Use it for current topics, games, creator formats, news, local businesses, products and anything Wikipedia lacks.",
        parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } } },
    { type: "function", function: { name: "web_read", description: "Read the text of one web page by its full https link (as returned by web_search, or one the user gave). Cite the link in your answer.",
        parameters: { type: "object", properties: { url: { type: "string" } }, required: ["url"] } } },
    { type: "function", function: { name: "site_audit", description: "Open a business's website and judge how good it really is (mobile-friendly, dated code, pictures, menu, ordering, reviews link). Returns a score out of 100 and a list of VERIFIED problems and sales opportunities. Use it to find cafes whose site is dull or outdated. Only claim what this list says.",
        parameters: { type: "object", properties: { url: { type: "string", description: "The cafe's website address" } }, required: ["url"] } } }
  ];
  // Desktop agent (hands). Only ULTRON has it, once its token is saved. Looking is free; writing a file or running a command needs approval.
  const handsToken = () => String(store.get("jarvis.agentToken", "") || "");
  const handsBase = () => String(store.get("jarvis.agentBase", "") || "") || J.hands.DEFAULT_BASE;
  const HANDS_TOOLS = [
    { type: "function", function: { name: "fs_list", description: "List a folder inside the user's workspace folder on their computer. Paths are relative to the workspace; use an empty path for its root.",
        parameters: { type: "object", properties: { path: { type: "string", description: "Folder path relative to the workspace. Empty for the root." } } } } },
    { type: "function", function: { name: "fs_read", description: "Read a text file in the workspace. Read a file before you change it.",
        parameters: { type: "object", properties: { path: { type: "string", description: "File path relative to the workspace." } }, required: ["path"] } } },
    { type: "function", function: { name: "fs_write", description: "Create or replace a file in the workspace with the COMPLETE new content (not a patch). The user sees what changes and must approve. Parent folders are created for you.",
        parameters: { type: "object", properties: { path: { type: "string", description: "File path relative to the workspace." }, content: { type: "string", description: "The full new file content." } }, required: ["path", "content"] } } },
    { type: "function", function: { name: "run_command", description: "Run a shell command on the user's computer, starting in the workspace (or a folder inside it). Use it to run code, tests, installs and builds, then read the output. The user must approve it. It cannot take keyboard input, and it is stopped after the timeout.",
        parameters: { type: "object", properties: { command: { type: "string" }, cwd: { type: "string", description: "Folder inside the workspace to start in. Empty for the workspace root." }, timeout_seconds: { type: "number", description: "Default 60, at most 600." } }, required: ["command"] } } }
  ];
  // Agents talking to each other: any online agent can ask another online agent for their view. The other agent
  // answers in its own voice from its own specialty, with no tools and no further consulting, so it cannot loop.
  const MAX_CONSULTS = 3;   // per user request; each one is an extra model call, and free tiers have rate limits
  const consultTargets = id => J.AGENT_ORDER.filter(x => x !== id && agent(x).status === "online");
  const consultTool = id => ({ type: "function", function: { name: "consult_agent",
    description: "Ask another available agent for their OPINION and wait for the answer. The agent answers from the text you send only: it has no tools, cannot read or change files, cannot use GitHub and cannot build anything, so never use this to get work done (use switch_agent for that). Use it when their specialty would really improve your answer, for example the engineer asks the strategy council to challenge a design, or the strategy council asks the engineer whether something is feasible. Include in your question the facts and any other agent's points they need, because they do not see this conversation. You may consult up to " + MAX_CONSULTS + " times per request; then give the user your own conclusion. The user sees the exchange.",
    parameters: { type: "object", properties: {
      agent: { type: "string", enum: consultTargets(id).map(x => x), description: "Which agent to ask (lowercase id)." },
      question: { type: "string", description: "What you want their view on, self-contained." } }, required: ["agent", "question"] } } });
  const switchTargets = () => J.AGENT_ORDER.filter(x => x !== "jarvis" && agent(x).status === "online");
  const SWITCH_TOOL = () => ({ type: "function", function: { name: "switch_agent",
    description: "Bring a specialist agent in to work with the user. Use it whenever the user wants an agent to take over or handle something, in any wording ('get ultron', 'I need the engineer', 'let the council look at this plan', 'bring in khonshu to review it'). The interface asks the user to confirm, then the agent starts on the job. Pass the job in the user's own words so the agent can start straight away.",
    parameters: { type: "object", properties: {
      agent: { type: "string", enum: switchTargets(), description: "Which agent (lowercase id)." },
      task: { type: "string", description: "What the user wants done, in their words. Empty if they only asked for the agent." } }, required: ["agent"] } } });
  const LEAD_READ = { type: "function", function: { name: "leads_list", description: "List the cafes on the leads list (id, name, city, status, site score, verified problems, whether a draft exists). Use it before adding, so you never add a cafe twice.",
      parameters: { type: "object", properties: { status: { type: "string", description: "Optional: found, audited, drafted, pitched, replied, sold or dead" } } } } };
  const LEAD_ADD = { type: "function", function: { name: "leads_add", description: "Save a REAL cafe you found (from a page you read) to the leads list. Only facts you saw: never guess a website, Instagram or phone. Already-listed cafes are not duplicated. If you give its website it is audited automatically (score and verified problems come back in the result).",
      parameters: { type: "object", properties: { name: { type: "string" }, city: { type: "string" }, website: { type: "string" }, instagram: { type: "string", description: "Instagram link or @handle" }, phone: { type: "string" }, source_url: { type: "string", description: "The page where you found it" }, segment: { type: "string", description: "new (newly opened, with evidence), no_website, weak_website, busy_premium (well-reviewed/popular/pricey, with evidence) or other" }, signals: { type: "string", description: "The evidence you actually read, with where: e.g. 'opened in October 2026 (instagram.com/x post)', '4.5 stars, 800 Google reviews, Rs 600 for two (zomato.com/...)'. Empty if you saw none." }, reviews: { type: "string", description: "Number of reviews, only if you read it" }, rating: { type: "string", description: "Star rating, only if you read it" }, notes: { type: "string" } }, required: ["name", "city"] } } };
  const LEAD_UPDATE = { type: "function", function: { name: "leads_update", description: "Update one lead: save a message draft (only a draft that PASSED outreach_check is accepted; the lead then moves to drafted), add notes, or mark it dead. Only the user marks leads pitched, replied or sold.",
      parameters: { type: "object", properties: { id: { type: "string" }, draft: { type: "string" }, notes: { type: "string" }, instagram: { type: "string", description: "The cafe's Instagram @handle or link, only if you saw it on a page or search result" }, status: { type: "string", description: "found, audited, drafted or dead" } }, required: ["id"] } } };
  const LEAD_DRAFTS = { type: "function", function: { name: "leads_save_drafts", description: "Save SEVERAL pitch drafts at once, one per lead. Each draft is safety-checked and saved only if it passes; the result lists which passed and, for the others, exactly what to fix (call again with just the fixed ones). Write all the messages first, then call this once.",
      parameters: { type: "object", properties: { drafts: { type: "array", items: { type: "object", properties: { id: { type: "string", description: "Lead id" }, draft: { type: "string" } }, required: ["id", "draft"] } }, offer: { type: "string", description: "Prices or terms the user gave you in this chat, if any" } }, required: ["drafts"] } } };
  const MAIL_CHECK = { type: "function", function: { name: "leads_check_replies", description: "Check Gmail for replies from the cafes already pitched (only mail from those cafes' own addresses is looked at) and update their status. Use ONLY when the user asks about replies or email status.", parameters: { type: "object", properties: {} } } };
  const LEAD_FOLLOW = { type: "function", function: { name: "leads_followups", description: "List the pitched cafes that have not replied and are due a follow-up nudge (2 days after the pitch, then 3 days after the first nudge). Say how many and who; the user sends the nudges from Leads > Follow-ups.", parameters: { type: "object", properties: {} } } };
  const LEAD_TOOLS = { read: [LEAD_READ, MAIL_CHECK, LEAD_FOLLOW], vision: [LEAD_READ, LEAD_ADD], friday: [LEAD_READ, MAIL_CHECK, LEAD_FOLLOW, LEAD_UPDATE, LEAD_DRAFTS] };
  const OUTREACH_TOOLS = [
    { type: "function", function: { name: "outreach_check", description: "REQUIRED before you show the user any sales message to a cafe. Pass the draft, the cafe name, the cafe's website (if you are talking about it) and any prices or terms the USER gave you. It returns PASS or a list of reasons to fix. Rewrite and check again until it passes. It never sends anything.",
        parameters: { type: "object", properties: { draft: { type: "string" }, cafe: { type: "string" }, website: { type: "string", description: "Address of the cafe's website, if the message mentions it" }, offer: { type: "string", description: "Prices, discounts or terms the user told you to offer. Only numbers in here may appear in the message." }, lead_id: { type: "string", description: "The lead id, so its saved sample-site link is allowed in the message" } }, required: ["draft", "cafe"] } } }
  ];
  const toolsFor = id => TOOLS.concat((id === "jarvis" && switchTargets().length) ? [SWITCH_TOOL()] : [], ((id === "jarvis" || id === "friday") && uplikaKey()) ? UPLIKA_TOOLS : [], (id === "friday" && uplikaKey() && handsToken()) ? [CLIPS_TOOL, VIDEO_TOOL] : [], (id === "ultron" && ghToken()) ? GH_TOOLS : [], (id === "ultron" && handsToken()) ? HANDS_TOOLS : [], ((id === "vision" || id === "ultron") && handsToken()) ? CLIP_TOOLS : [], (id === "vision" || id === "jarvis") ? RESEARCH_TOOLS : [], id === "friday" ? OUTREACH_TOOLS.concat(LEAD_TOOLS.friday) : [], id === "vision" ? [LEAD_READ, LEAD_ADD] : [], id === "jarvis" ? LEAD_TOOLS.read : [],
    consultTargets(id).length ? [consultTool(id)] : []);
  // Ask before a file write or command. "Allow for this task" approves the rest of this one request (S.autoTask).
  function askHands(title, summary) {
    return new Promise(resolve => {
      const dlg = $("handsDlg"); $("handsTitle").textContent = title; $("handsSummary").textContent = summary;
      let done = false;
      const end = v => { if (done) return; done = true; $("handsYes").onclick = $("handsNo").onclick = $("handsTask").onclick = null; dlg.removeEventListener("close", onClose); if (dlg.open) dlg.close(); resolve(v); };
      const onClose = () => end("no");
      dlg.addEventListener("close", onClose);
      $("handsYes").onclick = () => end("yes"); $("handsNo").onclick = () => end("no"); $("handsTask").onclick = () => end("task");
      dlg.showModal();
    });
  }
  async function approveHands(title, summary, activityText) {
    if (S.autoTask) { add("sys", "Auto-approved for this task: " + activityText); return true; }
    const a = await askHands(title, summary);
    if (a === "task") { S.autoTask = true; return true; }
    return a === "yes";
  }
  // Resolves true (yes), "trust" (yes, and handle this website alone from now on; only offered when canTrust) or false.
  function askChange(summary, canTrust) {
    return new Promise(resolve => {
      const dlg = $("ghDlg"); $("ghSummary").textContent = summary; $("ghTrust").hidden = !canTrust;
      let done = false;
      const end = v => { if (done) return; done = true; $("ghYes").onclick = $("ghNo").onclick = $("ghTrust").onclick = null; dlg.removeEventListener("close", onClose); if (dlg.open) dlg.close(); resolve(v); };
      const onClose = () => end(false);
      dlg.addEventListener("close", onClose);
      $("ghYes").onclick = () => end(true); $("ghNo").onclick = () => end(false); $("ghTrust").onclick = () => end("trust");
      dlg.showModal();
    });
  }
  function askApproval(text, where) {
    return new Promise(resolve => {
      const dlg = $("postDlg"); $("postText").value = text; $("postWhere").textContent = "Going to: " + where;
      let done = false;
      const end = v => { if (done) return; done = true; $("postYes").onclick = $("postNo").onclick = null; dlg.removeEventListener("close", onClose); if (dlg.open) dlg.close(); resolve(v); };
      const onClose = () => end(null);
      dlg.addEventListener("close", onClose);
      $("postYes").onclick = () => end($("postText").value.trim() || null);
      $("postNo").onclick = () => end(null);
      dlg.showModal();
    });
  }
  const toolImpl = {
    wiki_search: async ({ query }) => {
      const list = await J.research.search(query);
      logActivity("Searched: " + query, S.acting || S.agent);
      return J.research.formatSearch(list);
    },
    wiki_read: async ({ title }) => {
      const r = await J.research.read(title);
      if (!r) return "There is no Wikipedia page with that exact title. Use wiki_search to find the right title.";
      logActivity("Read: " + r.title, S.acting || S.agent);
      addSource(r.title, r.url);
      return "Source: " + r.url + "\n\n" + r.text;
    },
    web_search: async ({ query }) => {
      const detail = await J.build.webSearchDetailed(String(query || "")), results = detail.results || [];
      logActivity("Web search: " + query, S.acting || S.agent);
      return results.length ? results.map((r, i) => (i + 1) + ". " + (r.title || "Untitled result") + "\nURL: " + r.url + (r.snippet ? "\nSnippet: " + r.snippet : "") + "\nFound by: " + (r.engines || [r.engine || "web"]).join(", ")).join("\n\n") + "\nSearch routes: " + (detail.diagnostics || []).join("; ") + "\nRead several relevant sources with web_read and compare them." : "The web search returned nothing (the free search readers may be busy). Try a different, more specific query, or say plainly that you could not find it.";
    },
    leads_list: async ({ status }) => {
      const l = J.leads.list(status || "all").slice(0, 40);
      logActivity("Read the leads list", S.acting || S.agent);
      return l.length ? l.map(x => x.id + " | " + x.name + " | " + (x.city || "?") + " | " + x.status + " | " + (x.segment || "no segment") + " | site " + (x.score == null ? "not checked" : x.score + "/100") + (x.reviews ? " | " + x.reviews + " reviews" : "") + (x.rating ? " | rating " + x.rating : "") + (x.signals ? " | evidence: " + x.signals : "") + " | " + (x.website || "no website") + (x.problems.length ? " | problems: " + x.problems.join("; ") : "") + (x.draft ? " | draft saved" : "")).join("\n") : "The leads list is empty" + (status ? " for status " + status : "") + ".";
    },
    leads_add: async a => {
      try {
        const r = J.leads.add({ name: a.name, city: a.city, website: a.website, instagram: a.instagram, phone: a.phone, email: J.gmail.validEmail(a.email) ? a.email.trim().toLowerCase() : "", source: a.source_url, notes: a.notes, segment: J.leads.SEGMENTS.includes(a.segment) ? a.segment : "", signals: a.signals, reviews: a.reviews, rating: a.rating });
        logActivity((r.created ? "Added lead: " : "Already listed: ") + r.lead.name, S.acting || S.agent);
        let audit = "";
        if (r.lead.website && r.lead.score == null) {
          try { const au = await J.sitecheck.audit(r.lead.website, u => J.build.fetchHtml(u)); if (au.reachable) { J.leads.update(r.lead.id, { audit: au }); audit = "\n" + J.sitecheck.summary(au); if (au.facts.email && !r.lead.email) J.leads.update(r.lead.id, { email: au.facts.email }); if (au.facts.instagram && !r.lead.instagram) { J.leads.update(r.lead.id, { instagram: au.facts.instagram }); audit += "\nInstagram handle taken from the cafe's own site: @" + au.facts.instagram; } } else audit = "\nThe website could not be opened, so nothing is known about its quality."; } catch (e) { audit = "\nThe website could not be checked."; }
        }
        return (r.created ? "Added " : "Already on the list (details merged): ") + r.lead.name + " (id " + r.lead.id + ")." + (r.lead.website ? " Its website was checked automatically; you do not need site_audit." + audit : " It has no website on record, which is itself a sales opening.");
      } catch (e) { return "Not added: " + e.message; }
    },
    leads_save_drafts: async ({ drafts, offer }) => {
      const out = []; let ok = 0;
      for (const d of (Array.isArray(drafts) ? drafts : []).slice(0, 12)) {
        const x = J.leads.get(String((d && d.id) || ""));
        if (!x) { out.push("? (unknown lead id " + String(d && d.id).slice(0, 20) + "): not saved"); continue; }
        let audit = null; if (x.website) { audit = x.score != null ? { reachable: true, score: x.score, verdict: "", problems: x.problems || [], opportunities: x.opportunities || [], facts: { years: [] }, url: x.website } : null; }
        const text = String(d.draft || "").trim();
        const r = J.outreach.check(text, { cafe: x.name, audit, offer: (offer || "") + "\n" + J.offer.text(), lead: x, links: [x.website, x.sample].filter(Boolean) });
        if (!r.ok) { out.push(x.name + " (" + x.id + "): FIX: " + r.why.join(" | ")); continue; }
        J.leads.update(x.id, { draft: text, status: "drafted" }); ok++; out.push(x.name + ": saved");
      }
      logActivity("Saved " + ok + " draft(s)", S.acting || S.agent);
      return ok + " saved.\n" + out.join("\n") + (ok ? "\nThe user reviews them in Today's batch." : "");
    },
    leads_followups: async () => { const d = J.leads.due(); return d.length ? d.length + " cafe(s) are due a nudge: " + d.map(x => x.name + (x.city ? " (" + x.city + ")" : "") + (x.fu ? " [2nd]" : "")).join("; ") + ". Open Leads > Follow-ups to send them." : "Nobody is due a follow-up right now."; },
    leads_check_replies: async () => { try { return await J.checkReplies(); } catch (e) { return "Could not check: " + e.message; } },
    leads_update: async a => {
      const x = J.leads.get(String(a.id || "")); if (!x) return "No lead has that id. Use leads_list to see the ids.";
      const patch = {};
      if (a.notes) patch.notes = a.notes;
      if (a.email) { if (!J.gmail.validEmail(a.email)) return "That is not a valid email address."; patch.email = a.email.trim().toLowerCase(); }
      if (a.instagram) { const hd = J.leads.handle(a.instagram); if (!hd) return "That is not a valid Instagram handle or link."; patch.instagram = hd; }
      if (a.status) { if (!["found", "audited", "drafted", "dead"].includes(a.status)) return "Only the user can mark a lead pitched, replied or sold. You may set found, audited, drafted or dead."; patch.status = a.status; }
      if (a.draft) {
        if (!(S.passedDrafts || []).includes(String(a.draft).trim())) return "That draft has not passed outreach_check, so it was not saved. Run outreach_check on this exact text first.";
        patch.draft = a.draft; patch.status = "drafted";
      }
      J.leads.update(x.id, patch); logActivity("Updated lead: " + x.name, S.acting || S.agent);
      return "Saved for " + x.name + ". The user sees it in /batch.";
    },
    outreach_check: async ({ draft, cafe, website, offer, lead_id }) => {
      let audit = null;
      if (website) {
        let k = ""; try { k = new URL(/^https?:/i.test(website) ? website : "https://" + website).hostname.replace(/^www\./, ""); } catch (e) { k = ""; }
        audit = (S.audits || {})[k] || null;
        if (!audit && k) { audit = await J.sitecheck.audit(website, u => J.build.fetchHtml(u)); (S.audits = S.audits || {})[k] = audit; }
      }
      const lead = lead_id ? J.leads.get(String(lead_id)) : null;
      const r = J.outreach.check(draft, { cafe, audit, offer: (offer || "") + "\n" + J.offer.text(), lead, links: [website, lead && lead.website, lead && lead.sample].filter(Boolean) });
      logActivity("Checked a message to " + String(cafe).slice(0, 40) + (r.ok ? ": passed" : ": " + r.why.length + " problem(s)"), S.acting || S.agent);
      if (r.ok) { S.passedDrafts = (S.passedDrafts || []).concat(String(draft).trim()).slice(-30); }
      return r.ok ? "PASS. You may show this to the user as a DRAFT. Remind them to read it and send it themselves; you have not sent anything." : "FAILED. Fix these and check again before showing the user:\n- " + r.why.join("\n- ");
    },
    site_audit: async ({ url }) => {
      const r = await J.sitecheck.audit(String(url || ""), u => J.build.fetchHtml(u));
      try { const k = new URL(r.url).hostname.replace(/^www\./, ""); (S.audits = S.audits || {})[k] = r; } catch (e) { /* no address */ }
      logActivity("Audited site: " + String(url).slice(0, 60), S.acting || S.agent);
      let lead = null; try { lead = r.reachable && J.leads.byHost(r.url); if (lead) J.leads.update(lead.id, { audit: r }); } catch (e) { lead = null; }
      return r.reachable ? J.sitecheck.summary(r) + (lead ? "\n(Saved to the lead " + lead.name + ", id " + lead.id + ".)" : "") : "The site could not be opened (it may be down or block readers). Say so; do not guess how it looks.";
    },
    web_read: async ({ url }) => {
      const u = String(url || "").trim();
      if (!/^https?:\/\//i.test(u)) return "web_read needs a full link starting with https://.";
      const t = await J.build.readUrl(u);
      if (!t) return "That page could not be read (it may block readers or need a login). Try another result.";
      logActivity("Read: " + u, S.acting || S.agent);
      addSource(u.replace(/^https?:\/\//i, "").slice(0, 60), u);
      return "Source: " + u + "\n\n" + t.slice(0, 6000);
    },
    github_repos: async () => {
      const list = await J.github.repos(ghToken());
      return list.length ? list.map(r => r.name + " (" + (r.private ? "private" : "public") + ", default " + r.branch + ")").join("\n") : "The token can see no repositories. Give it access to some on GitHub.";
    },
    github_merge_pr: async ({ repo, number }) => {
      const mine = J.history.list(60).find(e => e && e.mode === "pr" && String(e.repo).toLowerCase() === String(repo).toLowerCase() && Number(e.prNumber) === Number(number) && !e.undone);
      if (!mine) return "I will not merge that: pull request #" + number + " on " + repo + " is not one I opened in this app (or it was already undone). The user can merge it on GitHub themselves.";
      if (!isTrusted(repo) && !(await askChange("Merge pull request #" + number + " into the main branch of " + repo + "?\n\n" + (mine.message || "") + "\n\nThe change goes onto the main branch and a public site will update."))) return "The user declined, so nothing was merged.";
      let m;
      try { m = await J.github.mergePr(ghToken(), repo, number); } catch (e) { return "Not merged: " + e.message + ". Do NOT say it is live."; }
      logActivity("Merged pull request #" + number + " on " + repo, S.acting || S.agent);
      try { J.history.markUndone(mine.id); } catch (e) { /* history is best effort */ }
      rememberWork(repo, mine.message || "changes");
      try {
        const r = await J.github.publish(ghToken(), repo, { onTry: k => { if (k === 1) add("sys", "Merged. Waiting for GitHub to update the site (a minute or two)..."); } });
        return r.live ? "Merged. CONFIRMED LIVE: I opened " + r.url + " and it loads. Give the user this link." : "Merged, but " + r.url + " does not load yet (" + r.why + "). Do NOT say it is live; tell the user it can take a few minutes and to open the link themselves.";
      } catch (e) { return "Merged into the main branch. I could not check the site (" + e.message + "), so do NOT say it is live."; }
    },
    site_check: async ({ url, expect }) => {
      let v; try { v = await J.github.verifyLive(String(url || ""), { onTry: k => { if (k === 1) add("sys", "Checking the live site (it can take a minute to update)..."); } }); } catch (e) { return "Could not check: " + e.message; }
      if (!v.ok) return "The live site does NOT load yet (" + v.why + "). Do not say it is live. Wait and check again, or find out why.";
      let html = ""; try { html = await J.build.fetchHtml(String(url)); } catch (e) { return "The address answers but I could not read the page (" + e.message + ")."; }
      const bad = J.build.check(html).concat(J.build.slop(html), J.build.verify(html, "", []));
      const text = html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
      if (expect && !text.toLowerCase().includes(String(expect).toLowerCase())) bad.push("the page does not contain \"" + expect + "\"");
      if (text.length < 300) bad.push("there is hardly any visible text (" + text.length + " characters)");
      const au = await J.sitecheck.audit(String(url), u => J.build.fetchHtml(u)).catch(() => null);
      return "CONFIRMED LIVE and loads (" + Math.round(html.length / 1024) + " KB, " + text.length + " characters of text)." + (au && au.reachable ? " Design check: " + J.sitecheck.summary(au) : "") + "\n" + (bad.length ? "PROBLEMS TO FIX:\n- " + bad.slice(0, 10).join("\n- ") : "No problems found in the checks.");
    },
    github_enable_pages: async ({ repo }) => {
      if (!(await askChange("Publish " + repo + " with GitHub Pages (free)?\n\nIts main branch becomes a public website."))) return "The user declined, so Pages was not turned on.";
      try {
        const r = await J.github.publish(ghToken(), repo, { onTry: n => { if (n === 1) add("sys", "Waiting for GitHub to publish the site. This can take a minute or two..."); } });
        rememberWork(repo, S.work && S.work.repo === repo ? S.work.what : "a website"); logActivity("Pages on for " + repo, S.acting || S.agent);
        return r.live ? "CONFIRMED LIVE: I opened " + r.url + " and it loads. Give the user this link." : "Pages is on for " + repo + " but " + r.url + " does not load yet (" + r.why + "). Do NOT say it is live. Tell the user it can take a few minutes, to try the link again shortly, and that if it still fails the repository must be public and the files must be on the main branch.";
      }
      catch (e) { return "Pages was not turned on: " + e.message + ". Do NOT say the site is live."; }
    },
    github_create_repo: async a => {
      const me = await J.github.check(ghToken(), "").catch(() => null);
      const owner = me && /Signed in as ([^.\s]+)/.exec(me.text);
      if (!(await askChange("Create a NEW " + (a.private === false ? "PUBLIC" : "private") + " repository" + (owner ? " on " + owner[1] : "") + ":\n" + a.name + (a.description ? "\n" + a.description : "") + "\n\nIt starts with a README. Nothing else is touched."))) { logActivity("Repo creation declined", S.acting || S.agent); return "The user declined, so no repository was created."; }
      try { const r = await J.github.createRepo(ghToken(), { name: a.name, description: a.description, isPrivate: a.private !== false }); markMade(r.name); rememberWork(r.name, a.description || "a new repository"); J.history.add({ repo: r.name, message: "new repository", kind: "repo", noUndo: true, files: [], url: "https://github.com/" + r.name }); logActivity("Created repo " + r.name, S.acting || S.agent); return "Created " + r.name + " (" + r.url + "). Default branch: " + r.branch + ". Now use github_propose_change with repo \"" + r.name + "\" to add the files (put the website at index.html in the root). Because the repository is brand new they go straight onto its main branch; the user approves that first."; }
      catch (e) { return "The repository was not created: " + e.message; }
    },
    github_tree: async ({ repo, ref }) => {
      const r = await J.github.tree(ghToken(), repo, ref);
      logActivity("Mapped " + repo, S.acting || S.agent);
      return r.files.join("\n") + (r.truncated ? "\n[Showing " + r.files.length + " of " + r.total + " files. Use github_read on a folder to go deeper.]" : "");
    },
    github_search: async ({ repo, query }) => {
      const hits = await J.github.search(ghToken(), repo, query);
      logActivity("Searched " + repo + " for " + query, S.acting || S.agent);
      return hits.length ? "Files containing it:\n" + hits.join("\n") : "No files matched. Try a shorter or different word (search only covers the default branch).";
    },
    github_read: async ({ repo, path, ref, start }) => {
      const r = await J.github.read(ghToken(), repo, path || "", ref, start);
      logActivity("Read " + repo + "/" + (path || ""), S.acting || S.agent);
      return r.type === "dir" ? "Folder:\n" + r.entries.join("\n") : r.text + (r.truncated ? "\n[Part of the file only: characters " + r.from + " to " + r.next + " of " + r.chars + ". Call github_read again with start=" + r.next + " to continue. Do not rewrite the whole file from a partial read; use find/replace for edits.]" : "");
    },
    github_propose_change: async a => {
      let p;
      if (Array.isArray(a.files)) for (const f of a.files) {   // never put a cut-off web page on the user's site
        if (f && /\.html?$/i.test(String(f.path || "")) && typeof f.content === "string" && /<html|<!doctype/i.test(f.content)) {
          const bad = J.build.check(f.content).filter(x => /cut off|doctype|not closed/.test(x));
          if (bad.length) return "The change was NOT made: " + f.path + " is not a complete page (" + bad.join("; ") + "). Write the whole file again, shorter if needed, ending with </html>.";
        }
      }
      if (Array.isArray(a.files)) {
        for (const f of a.files) {
          if (!f || !f.photo) continue;
          const ph = J.photos.find(f.photo);
          if (!ph) return "The change was not made: there is no photo called \"" + f.photo + "\". Photos available: " + (J.photos.list().map(x => x.file).join(", ") || "none (the user can add some with /photos).");
          f.b64 = ph.b64; delete f.photo;
        }
      }
      try { p = await J.github.plan(ghToken(), { repo: a.repo, message: a.message, branch: a.branch, files: a.files, prTitle: a.pr_title, prBody: a.pr_body, main: (a.straight_to_main === true && isMade(a.repo)) || (isTrusted(a.repo) && webOnly(a.files)) }); } catch (e) { return "The change was not made: " + e.message; }
      const auto = isTrusted(a.repo) && webOnly(a.files) && p.direct !== false;
      if (!auto) {
        const ans = await askChange(J.github.describe(p), !isProtected(a.repo) && !isTrusted(a.repo));
        if (!ans) { logActivity("Change declined", S.acting || S.agent); return "The user declined, so nothing was changed."; }
        if (ans === "trust") { trustRepo(a.repo); add("sys", "ULTRON may now change and publish " + a.repo + " on his own. He still asks for anything outside website files, and never touches your Jarvis code."); }
      } else logActivity("Auto-approved website change in " + a.repo, S.acting || S.agent);
      const r = await J.github.apply(ghToken(), p);
      rememberWork(p.owner + "/" + p.repo, (a.message || "changes") + (r.pr ? " (open pull request)" : ""), { change: r.url });
      recordChange(r);
      logActivity("Opened " + (r.pr ? "pull request" : "branch") + " on " + p.owner + "/" + p.repo, S.acting || S.agent);
      return r.branch === p.base ? "Done. " + r.files + " file(s) were committed straight to " + p.base + " of the new repository: " + r.url + ". Tell the user, and that GitHub Pages (Settings, Pages, main branch) can publish it free." : "Done. " + (r.pr ? "Pull request opened: " : "Branch created: ") + r.url + " (" + r.files + " file(s) on branch " + r.branch + "). The default branch was not changed, so NOTHING IS LIVE YET: the site shows the old version until the user opens this link and presses the green \"Merge pull request\" button (then \"Confirm merge\"). Tell them exactly that. You cannot merge it yourself. Do NOT call any site link live or working; at most say it will update about a minute after they merge. If they later say \"merge it\", explain that the merge button is on the pull request page.";
    },
    fs_list: async ({ path }) => {
      const r = await J.hands.list(handsBase(), handsToken(), path || "");
      logActivity("Listed " + (path || "workspace"), S.acting || S.agent);
      return r.entries.length ? r.entries.map(e => (e.type === "dir" ? "[dir]  " : "[file] ") + e.name + (e.size != null ? " (" + e.size + " bytes)" : "")).join("\n") + (r.truncated ? "\n[list cut at " + r.entries.length + " entries]" : "") : "The folder is empty.";
    },
    fs_read: async ({ path }) => {
      const r = await J.hands.read(handsBase(), handsToken(), path);
      logActivity("Read " + path, S.acting || S.agent);
      return J.hands.forModel(r.content, "file") + (r.truncated ? "\n[file is " + r.size + " bytes; only the first part was read]" : "");
    },
    fs_write: async ({ path, content }) => {
      if (!path || typeof content !== "string") return "A path and the full file content are both required.";
      const before = await J.hands.readOrNull(handsBase(), handsToken(), path);
      if (before === content) return "No change: that file already has exactly this content.";
      if (!(await approveHands("Approve this file change?", J.hands.describeWrite(path, before, content), "write " + path))) { logActivity("File change declined", S.acting || S.agent); return "The user declined, so the file was not changed."; }
      const r = await J.hands.write(handsBase(), handsToken(), path, content);
      logActivity((r.created ? "Created " : "Updated ") + path, S.acting || S.agent);
      return (r.created ? "Created " : "Updated ") + path + " (" + r.bytes + " bytes).";
    },
    run_command: async ({ command, cwd, timeout_seconds }) => {
      if (!command || !String(command).trim()) return "No command was given.";
      const secs = Math.max(1, Math.min(Number(timeout_seconds) || 60, 600));
      if (!(await approveHands("Approve this command?", J.hands.describeRun(command, cwd, secs), "run " + command))) { logActivity("Command declined", S.acting || S.agent); return "The user declined, so the command was not run."; }
      logActivity("Running: " + command, S.acting || S.agent);
      const r = await J.hands.run(handsBase(), handsToken(), command, cwd || "", secs);
      return J.hands.formatRun(r);
    },
    switch_agent: async ({ agent: to, task }) => {
      const tid = String(to || "").toLowerCase().replace(/\s+/g, ""), a = J.AGENTS[tid];
      if (!a || a.status !== "online" || tid === "jarvis") return "That agent is not available. Available: " + (switchTargets().join(", ") || "none") + ".";
      if (S.agent !== "jarvis") return "Only JARVIS can switch agents. Tell the user to say 'stand down' first.";
      const job = String(task || "").trim();
      if (job && !S.privateChat) { await delegateJob(tid, job); S.endTurn = true; return a.name + " did the job in this chat and the answer is already shown. Do not repeat it."; }
      await handleSummon(tid, job, true);
      S.endTurn = true;   // the confirmation question is the reply; no further model call
      return "The user was asked to confirm bringing in " + a.name + ". Do not say the switch has happened.";
    },
    consult_agent: async ({ agent: to, question }) => {
      const from = S.acting || S.agent, tid = String(to || "").toLowerCase().replace(/\s+/g, ""), target = J.AGENTS[tid];
      const options = consultTargets(from).map(x => x).join(", ");
      if (!target || target.status !== "online" || tid === from) return "That agent is not available to consult. Available: " + (options || "none") + ".";
      if (!String(question || "").trim()) return "No question was given.";
      if (S.consults >= MAX_CONSULTS) return "Consult limit reached for this request. Give the user your own conclusion now, using what you already have.";
      if (!cfgFor(tid).key) return target.name + " has no API key set up yet, so they cannot be consulted.";
      S.consults++; if (tid !== "jarvis") S.last = tid;
      add("sys", agent(from).name + " asks " + target.name + ": " + question);
      logActivity(agent(from).name + " consulted " + target.name, from);
      const msg = await J.model.call({ cfg: cfgFor(tid), alt: altFor(tid), system: consultPrompt(tid, from), history: [{ role: "user", content: String(question) }], tools: [], status: () => {} });
      const reply = String(msg.content || "").trim() || "(no answer)";
      add("sys", target.name + " answers: " + reply);
      return target.name + " answered:\n" + reply;
    },
    uplika_accounts: async () => {
      const all = await J.uplika.accounts(uplikaKey());
      return all.length ? all.map(a => a.platform + " " + a.handle + " [" + a.status + (a.health && a.health !== "ok" ? ", " + a.health : "") + "] id=" + a.id).join("\n") : "No channels are connected yet. Connect them at https://uplika.com/dashboard/connections.";
    },
    uplika_publish: async ({ content, channels }) => {
      const key = uplikaKey();
      if (!content || !String(content).trim()) return "No post text was given.";
      const targets = J.uplika.resolve(await J.uplika.accounts(key), channels);
      if (!targets.length) return "No matching active channel. Nothing was posted.";
      const approved = await askApproval(String(content), targets.map(a => a.platform + " " + a.handle).join(", "));
      if (!approved) { logActivity("Post cancelled", S.acting || S.agent); return "The user declined, so nothing was posted."; }
      const res = await J.uplika.publish(key, approved, targets.map(a => a.id));
      logActivity("Posted to " + targets.length + " channel(s)", S.acting || S.agent);
      return "Submitted to Uplika for " + targets.map(a => a.platform + " " + a.handle).join(", ") + ". Uplika response: " + JSON.stringify(res).slice(0, 300);
    },
    clips_list: async ({ folder }) => {
      const dir = String(folder || "clips").replace(/^\/+|\/+$/g, "");
      let r;
      try { r = await J.hands.list(handsBase(), handsToken(), dir); } catch (e) { return "Could not open the '" + dir + "' folder: " + e.message; }
      const vids = r.entries.filter(e => e.type === "file" && J.uplika.videoType(e.name));
      return vids.length ? vids.map(e => dir + "/" + e.name + " (" + Math.round((e.size || 0) / 1048576 * 10) / 10 + " MB)").join("\n") : "No video clips in '" + dir + "'. Ask the user to export their clips there.";
    },
    uplika_publish_video: async ({ file, content, title, channels }) => {
      const key = uplikaKey(), path = String(file || "").trim();
      if (!path || !J.uplika.videoType(path)) return "Give the path of an .mp4, .mov or .webm clip.";
      if (!content || !String(content).trim()) return "No caption was given.";
      const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
      let size;
      try { const r = await J.hands.list(handsBase(), handsToken(), dir); const e = r.entries.find(x => x.name === path.split("/").pop()); size = e && e.size; }
      catch (err) { return "Could not look at the clip: " + err.message; }
      if (!size) return "That clip was not found or is empty. Nothing was posted.";
      const targets = J.uplika.resolve(await J.uplika.accounts(key), channels);
      if (!targets.length) return "No matching active channel. Nothing was posted.";
      const approved = await askApproval("[Video: " + path + "]\n\n" + String(content), targets.map(a => a.platform + " " + a.handle).join(", "));
      if (!approved) { logActivity("Video post cancelled", S.acting || S.agent); return "The user declined, so nothing was posted."; }
      const text = String(approved).replace(/^\[Video: [^\]]*\]\s*/, "");
      const res = await J.uplika.publishVideo(key, { fileName: path, bytes: size, content: text, title: title, accountIds: targets.map(a => a.id), platforms: targets.map(a => a.platform.toLowerCase()),
        putFile: (url, type) => J.hands.put(handsBase(), handsToken(), path, url, type) });
      logActivity("Posted video to " + targets.length + " channel(s)", S.acting || S.agent);
      return "Video submitted to Uplika for " + targets.map(a => a.platform + " " + a.handle).join(", ") + ". Uplika response: " + JSON.stringify(res).slice(0, 300);
    },
    clip_search: async ({ query, creative_commons, count }) => {
      logActivity("Searching videos: " + query, S.acting || S.agent);
      const r = await J.hands.clipSearch(handsBase(), handsToken(), query, creative_commons, Number(count) || 8);
      return r.results.length ? r.results.map(v => v.title + " | " + (v.channel || "?") + " | " + (v.seconds ? Math.round(v.seconds / 60) + " min" : "?") + " | " + (v.views != null ? v.views + " views" : "") + " | " + v.url).join("\n") : "No videos found.";
    },
    clip_fetch: async ({ url }) => {
      if (!(await approveHands("Download this video?", "Download to the clips/source folder (needs yt-dlp):\n" + url, "download " + url))) return "The user declined, so nothing was downloaded.";
      logActivity("Downloading " + url, S.acting || S.agent);
      const r = await J.hands.clipFetch(handsBase(), handsToken(), url);
      return "Saved as " + r.source + ".\n" + (r.transcript ? J.hands.forModel(r.transcript, "transcript") : "No captions were available, so there is no transcript. Tell the user; you cannot judge the moments without it.");
    },
    clip_cut: async ({ source, segments, vertical }) => {
      const list = (segments || []).map(x => (x.name || "clip") + ": " + x.start + "s to " + x.end + "s").join("\n");
      if (!(await approveHands("Cut these clips?", "From " + source + (vertical ? " (vertical 9:16)" : "") + ":\n" + list, "cut clips"))) return "The user declined, so nothing was cut.";
      logActivity("Cutting " + (segments || []).length + " clip(s)", S.acting || S.agent);
      const r = await J.hands.clipCut(handsBase(), handsToken(), source, segments, vertical);
      return "Made: " + r.clips.join(", ") + ". They are ready in the clips folder for FRIDAY to caption and post.";
    },
    get_time: () => new Date().toString(),
    open_website: ({ url }) => {
      if (!/^https?:\/\//i.test(url)) url = "https://" + url;
      return window.open(url, "_blank", "noopener") ? "Opened " + url : "The browser blocked the popup. Ask the user to allow popups for this page.";
    },
    search_web: ({ query }) =>
      window.open("https://www.google.com/search?q=" + encodeURIComponent(query), "_blank", "noopener") ? "Opened search for: " + query : "The browser blocked the popup. Ask the user to allow popups for this page.",
    remember: ({ fact }) => {
      const r = J.memory.add(S.memories, fact);
      if (r.status === "empty") return "Nothing to save.";
      if (r.status === "duplicate") return "Already remembered.";
      S.memories = r.facts; store.set("jarvis.memories", S.memories); renderVitals(); return "Saved.";
    },
    recall_memory: ({ query }) => {
      const hits = J.memory.select(S.memories, query, 12).map(f => f.replace(J.memory.PIN, ""));
      return hits.length ? hits.join("\n") : "Nothing remembered about that.";
    },
    set_timer: ({ seconds, label }) => {
      const secs = Math.max(1, Number(seconds) || 1);
      const entry = { label: label || "Timer", end: Date.now() + secs * 1000 };
      timersList.push(entry); renderTimers();
      setTimeout(() => {
        const i = timersList.indexOf(entry); if (i >= 0) timersList.splice(i, 1);
        const msg = "Timer finished" + (label ? ": " + label : "") + ".";
        add("ai", msg); say(msg, S.acting || S.agent); logActivity(msg); renderTimers();
      }, secs * 1000);
      return "Timer set for " + secs + " seconds.";
    },
    calendar_add: ({ title, when, remind_minutes, repeat }) => {
      const w = J.calendar.parseWhen(when || "", Date.now()); const at = w && (w.at || w);
      if (!at) return "I could not read that time. Ask the user for a clearer day and time.";
      const e = J.calendar.addEvent({ title, start: at, remind: [remind_minutes == null ? 10 : remind_minutes], repeat }); logActivity("Calendar: " + e.title, S.acting || S.agent); J.gcalAuto && J.gcalAuto("event", e);
      return "Added '" + e.title + "' for " + J.calendar.fmt(e.start, true) + ".";
    },
    recall_memory: async ({ query }) => { const r = J.memo.recall(S.acting || S.agent, query, 6); return r.length ? r.join("\n") : "Nothing found about that in the older conversation."; },
    music: async ({ action, query, name }) => {
      const lists = () => store.get("jarvis.playlists", {});
      if (action === "save_playlist") {
        const m = /open\.spotify\.com\/(?:intl-[a-z]+\/)?playlist\/([A-Za-z0-9]{10,40})/.exec(String(query || "")) || /^spotify:playlist:([A-Za-z0-9]{10,40})$/.exec(String(query || "").trim());
        if (!m) return "I need the playlist link: in Spotify press the three dots on the playlist, Share, Copy link to playlist.";
        const all = lists(), key = String(name || "my playlist").trim().toLowerCase().slice(0, 40); all[key] = "spotify:playlist:" + m[1]; store.set("jarvis.playlists", all);
        return "Saved \"" + key + "\". Say 'play my playlist' (or its name) any time.";
      }
      if (action === "playlist") {
        const all = lists(), keys = Object.keys(all); if (!keys.length) return "I do not have a playlist saved yet. Send me the link (Spotify, three dots, Share, Copy link to playlist) and a short name.";
        const q = String(query || "").trim().toLowerCase(), key = keys.find(k => q && (k === q || k.includes(q) || q.includes(k))) || keys[0];
        const tok = handsToken(); if (!tok) return "The desktop agent is not connected, so I cannot open Spotify.";
        try { await J.hands.openMusic(handsBase(), tok, all[key] + ":play"); logActivity("Playing playlist " + key, S.acting || S.agent); return "Told Spotify to play \"" + key + "\". If it only opens the playlist, tap play once (free accounts can be limited to shuffle)."; }
        catch (e) { return "Could not open Spotify (" + e.message + ")."; }
      }
      const map = { pause: "play_pause", next: "next", prev: "prev", volume_up: "vol_up", volume_down: "vol_down", mute: "mute" };
      const tok = handsToken();
      if (action === "play") {
        const q = String(query || "").trim(); if (!q) return "Tell me what to play.";
        const web = "https://open.spotify.com/search/" + encodeURIComponent(q);
        if (!tok) return "The desktop agent is not connected, so I cannot open Spotify for you. Open this link: " + web;
        try { await J.hands.openMusic(handsBase(), tok, "spotify:search:" + encodeURIComponent(q)); logActivity("Opened Spotify for " + q, S.acting || S.agent); return "Opened Spotify's search for \"" + q + "\". On a free Spotify account I cannot press play for you: tap play on the result, then I can pause, skip and change the volume."; }
        catch (e) { return "Could not open Spotify (" + e.message + "). Link: " + web; }
      }
      if (!map[action]) return "Unknown music action.";
      if (!tok) return "The desktop agent is not connected, so I cannot control the music.";
      try { await J.hands.media(handsBase(), tok, map[action]); return "Done: " + action.replace("_", " ") + "."; } catch (e) { return "Could not control the music: " + e.message; }
    },
    calendar_list: ({ days }) => { const u = J.calendar.upcoming(Date.now(), days || 7); const g = (J.gcalCache ? J.gcalCache() : []).filter(x => x.start > Date.now() && x.start < Date.now() + (days || 7) * 86400000).map(x => J.calendar.fmt(x.start, true) + " " + x.title + " (Google)"); const all = u.slice(0, 20).map(o => J.calendar.fmt(o.start, true) + " " + o.title).concat(g); return all.length ? all.join("\n") : "Nothing on the calendar."; },
    calendar_remove: ({ title }) => J.calendar.removeEvent(title) ? "Removed." : "No event matched that.",
    alarm_set: ({ label, time, when, repeat }) => {
      let a;
      if (time && repeat !== "once") a = J.calendar.addAlarm({ time, label, days: repeat === "weekdays" ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6] });
      else { const w = J.calendar.parseWhen(when || time || "", Date.now()); const at = w && (w.at || w); if (!at) return "I could not read that time."; a = J.calendar.addAlarm({ at, label }); }
      logActivity("Alarm set: " + a.label, S.acting || S.agent); J.gcalAuto && J.gcalAuto("alarm", a); return "Alarm '" + a.label + "' set for " + (a.time || J.calendar.fmt(a.at, true)) + ". It rings while Jarvis is open.";
    },
    alarm_list: () => { const l = J.calendar.load().alarms; return l.length ? l.map(a => (a.time || J.calendar.fmt(a.at, true)) + " " + a.label + (a.enabled ? "" : " (off)")).join("\n") : "No alarms."; },
    alarm_cancel: ({ label }) => J.calendar.removeAlarm(label) ? "Alarm removed." : "No alarm matched that.",
    add_task: ({ text }) => {
      const s = taskAdd(text);
      if (s === "added") { logActivity("Task added: " + J.tasks.clean(text), S.acting || S.agent); return "Added to the Tasks panel."; }
      return { empty: "There was nothing to add.", duplicate: "That task is already on the list.", full: "The list is full (" + J.tasks.MAX_TASKS + " tasks). Ask the user to delete or clear finished ones." }[s];
    },
    list_tasks: () => { const l = J.tasks.lines(taskList, 30); return l ? "Open tasks:\n" + l : "There are no open tasks."; },
    complete_task: ({ text }) => {
      const t = taskDone(text);
      if (!t) return "I could not tell which open task that is. Call list_tasks and use its exact words.";
      logActivity("Task done: " + t.text, S.acting || S.agent); return "Marked done: " + t.text;
    }
  };

