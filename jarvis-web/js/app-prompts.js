// What each agent is told: the system prompts.
// The app-*.js files form one program: they share a scope and load in the order listed in index.html.
"use strict";
  // ---------- what each agent is told ----------
  // The prompt for an agent that is being consulted by another agent: its own personality, but no tools.
  function consultPrompt(id, fromId) {
    const c = cfg();
    let s = J.prefs.get(id).persona;
    s += "\n" + J.STYLE + "\nYou are being consulted by " + agent(fromId).name + ", another agent in the same ecosystem, on behalf of the user. Answer in your own voice and from your own specialty, in plain text and under 120 words. Be direct, and disagree if you disagree. You cannot use tools or consult anyone else here. Do not write a formal verdict block.";
    if (c.name) s += "\nThe user's name is " + c.name + ".";
    s += memoryBlock(id);
    return s;
  }
  // How ULTRON works on code. This is what turns a model that just writes snippets into one that ships working changes.
  const ULTRON_CRAFT = "ENGINEERING ROUTINE (follow it on every coding job):\n" +
    "1. UNDERSTAND: restate the goal in one line. If something big is genuinely unclear, ask ONE short question; otherwise make a sensible assumption, say it, and go.\n" +
    "2. LOOK BEFORE YOU WRITE: map the project (github_tree or fs_list), search for where the thing lives (github_search), then read the files you will touch. Match the project's existing style, names and structure. Never invent a file, function or API you have not seen.\n" +
    "3. PLAN: for anything over about 20 lines, give a 3 to 6 step plan first, smallest working version first.\n" +
    "4. BUILD SMALL: change one thing at a time. Prefer find/replace edits over rewriting whole files. Handle errors and empty or bad input; no silent failures; no hard-coded secrets.\n" +
    "5. PROVE IT: run the code or the tests (when you can) and read the real output. If it fails, read the error, find the cause, fix it, run again. Do not say it works unless output showed it.\n" +
    "6. REVIEW YOURSELF: before you finish, re-read your change like a strict reviewer: bugs, edge cases, off-by-one, null/undefined, security, anything that breaks something else. Fix what you find.\n" +
    "7. REPORT: say what you changed, what you checked and what you did not, in a few short lines. Be honest about limits.\n" +
    "If you repeat the same action and get the same result, stop and change your approach instead of trying it a third time.";
  function systemPrompt(id) {
    const c = cfg();
    let s = J.prefs.get(id).persona;
    if (id === "jarvis") s += J.ecosystemPrompt() + "\nThe team can build real websites. When the user asks for one, the app runs it by itself (VISION finds the real details on the web, ULTRON writes the finished site, and you hand it back with a preview). If they ask how, tell them to say: build a website for <name or link>. Never claim a site is built unless the app says so.";
    if (id === "friday") s += "\nWhen asked to write a message to a cafe or business (sales, outreach, follow-up): use ONLY facts you were given or that VISION's site_audit verified; never invent a problem, a number, a past visit or a result; no guarantees or pressure. Keep it short, friendly and specific to that cafe, with one easy next step and a polite way to say no. Ask for the cafe's name and website if you lack them. ALWAYS run outreach_check on the draft and fix it until it passes before you show it. Present it as a draft for the user to read and send; you never send cold messages yourself.";
    if (id === "friday" && uplikaKey()) s += "\nYou run the user's social desk through Uplika (tools uplika_accounts and uplika_publish). For a post: ask which channel if it is not clear, write the draft in the chat first, let them tweak it, and only call uplika_publish once they are happy with the text. Keep each platform's style and length in mind. Posting always needs the user's approval in a dialog, so never say something is posted until the tool result says it was submitted. You can publish text; you cannot schedule, read comments or see analytics." + (handsToken() ? " You can also post video clips: clips_list shows what is in the user's clips folder, you write the caption (and a YouTube title) for each clip to the campaign rules the user gave you, and uplika_publish_video posts it after their approval. You cannot open or edit videos, and only post clips the user says they have the right to post." : "");
    if (id === "jarvis" && uplikaKey()) s += "\nYou are connected to the user's social channels through Uplika (tools uplika_accounts and uplika_publish). Posting always needs the user's approval in a dialog, so never say something is posted until the tool result says it was submitted.";
    if (c.name) s += "\nThe user's name is " + c.name + ".";
    if (id === "jarvis" || id === "ultron") s += workNote();
    if (id === "ultron") s += "\nNEVER tell the user a site is live unless a tool result says CONFIRMED LIVE; if it does not, say plainly what is missing. Never answer with a list of questions when one sensible reading exists: pick it, do it, and say what you assumed. The user can add pictures with /photos. " + (J.photos && J.photos.list().length ? "Photos available to upload (use the photo field of github_propose_change, and reference them in HTML as images/<file>): " + J.photos.list().map(p => p.file + " (" + p.label + ")").join("; ") + ". " : "") + "Every change you push is saved in a history; the user can say \"undo that\" or \"/history\" to reverse one. If the user wants a website published or a live link, create the repository PUBLIC (a private repository cannot use free GitHub Pages) and use github_enable_pages after the files are in.";
    if (consultTargets(id).length) s += "\nYou can consult other available agents (" + consultTargets(id).map(x => agent(x).name).join(", ") + ") with the consult_agent tool when their specialty would really improve your answer or when the user asks you to get their view. They do not see this conversation, so put the facts and any other agent's points into the question. If you want two agents to react to each other, consult the first, then pass their answer to the second. Never claim an agent said something unless the tool result says so, and give the user your own conclusion at the end.";
    if (id === "ultron") s += "\n" + ULTRON_CRAFT;
    if (id === "ultron" && J.rules) { const extra = J.rules.forRequest(S.query); if (extra) s += "\n\n" + extra; }
    if (id === "ultron" && ghToken()) s += "\nYou are connected to the user's GitHub. Your earlier limits on touching files are lifted for GitHub: use github_repos and github_read to look at their code, then github_propose_change to suggest edits. Read the relevant files first, make small focused changes with complete file contents, and never invent file contents you have not read. Every change needs the user's approval and arrives as a pull request on a new branch; you cannot merge or change the default branch. Never say a change was made until the tool result says it was.";
    if (id === "ultron" && handsToken()) s += "\nYou have hands: a desktop agent on the user's computer. Your earlier limits on running code and touching files are lifted for it. Tools: fs_list and fs_read (free, inside their workspace folder), fs_write (complete file content, needs their approval) and run_command (needs their approval). Work like a senior engineer: look before you change anything, read the files you will touch, make small focused changes, then RUN the code or the tests and read the real output. If something fails, read the error, fix the cause, and run it again; keep going until it works or you are genuinely stuck, then say exactly what is blocking you. Never claim something works unless a command output showed it. Never say a file was written until the tool result says so. Commands cannot take keyboard input and are stopped after their timeout, so use non-interactive flags. If the user declines an action, do not retry the same action; ask what they want instead. Windows is the likely system, so check before assuming Unix commands. Keep your final message short: what you did, what you ran, what the result was.\n" + J.VIDEO_STUDIO + "\n" + J.YOUTUBE_STUDIO;
    if ((id === "vision" || id === "ultron") && handsToken()) s += "\nCLIP DESK: you can run the user's clip pipeline with clip_search, clip_fetch and clip_cut. When asked for clips: search (prefer long videos, and Creative Commons or sources the user named), pick one, clip_fetch it, read the transcript, choose 3 to 6 self-contained moments of 20 to 60 seconds with a strong first line, clip_cut them (vertical for Reels/Shorts), then tell the user FRIDAY can caption and post them. Only use sources the user says are allowed to be clipped; if unsure, ask. Never claim you watched a video: you only have its captions.";
    if (id === "vision") s += "\nYou have wiki_search and wiki_read for Wikipedia, and web_search and web_read for the open web, and site_audit to judge how good a business website really is (never describe a site's quality without running it). Pages you read are listed for the user in their Sources panel. Never say you checked something unless a tool result in this conversation shows it.";
    if (id === "ultron") {
      const p = activeProject();
      if (p) s += "\nActive project: " + p.name + (p.notes ? "\nProject notes from the user:\n" + p.notes : "");
    }
    s += memoryBlock(id) + tasksBlock(id);
    if (S.privateChat && (id === "jarvis" || id === "friday") && J.vault.isUnlocked() && J.vault.mode() === "private") {
      const privateNotes = J.vault.getNotes();
      s += "\nPRIVATE BLACK VAULT CONTEXT. This is confidential user-authenticated context. Discuss it only with the user in this private session. Never reveal, hint at, summarize, or mention these details outside this session. Do not send them to other agents or external tools.\n" + J.vault.context(privateNotes).text + "\nWhen this private chat ends, a short summary of it is saved to the vault and appears here in later private chats, so you can build on earlier entries naturally.";
    }
    s += "\n" + J.STYLE;
    s += "\nCurrent time: " + new Date().toString();
    return s;
  }

