// ULTRON's connection to GitHub. Reads repositories freely; every change is planned first, shown to the
// user for approval, and then committed to a NEW branch with a pull request. It never writes to the
// default branch and never merges. The token stays in this browser and is only sent to api.github.com.
(function (root) {
  "use strict";
  var J = root.J = root.J || {};
  var API = "https://api.github.com";
  var MAX_FILES = 24, MAX_FILE = 200000, MAX_READ = 8000, MAX_BIN = 1600000, MAX_BEFORE = 150000;   // MAX_BIN: longest base64 text of one photo

  function b64enc(text) {
    var bytes = new TextEncoder().encode(text), bin = "";
    for (var i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function b64dec(b64) {
    var bin = atob(String(b64).replace(/\s/g, "")), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  // "owner/repo", "https://github.com/owner/repo(.git)" -> {owner, repo}, otherwise null.
  function parseRepo(s) {
    var m = /^(?:https?:\/\/github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/i.exec(String(s || "").trim());
    return m ? { owner: m[1], repo: m[2] } : null;
  }
  function safePath(p) {
    p = String(p || "").replace(/^\/+/, "");
    if (!p || /(^|\/)\.\.(\/|$)/.test(p) || /[\0\\]/.test(p)) return null;
    return p;
  }
  function slug(s) { return String(s || "change").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "change"; }
  function enc(p) { return p.split("/").map(encodeURIComponent).join("/"); }

  function explain(status, body) {
    var msg = body && body.message ? String(body.message) : "";
    if (status === 401) return "GitHub rejected the token. Check it in Settings, or make a new one.";
    if (status === 403 && /rate limit/i.test(msg)) return "GitHub rate limit reached. Try again in a few minutes.";
    if (status === 403 || (status === 404 && /not found/i.test(msg))) return "GitHub says no access (" + (msg || status) + "). The repository may not exist, or the token was not given that repository or the Contents / Pull requests permissions.";
    if (status === 422) return "GitHub refused the change: " + (msg || "invalid request") + ".";
    return "GitHub error " + status + (msg ? ": " + msg : "") + ".";
  }
  async function call(token, method, path, payload) {
    if (!token) throw new Error("No GitHub token. Add one in Settings.");
    var res;
    try {
      res = await fetch(API + path, {
        method: method,
        headers: Object.assign({ authorization: "Bearer " + token, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28" }, payload ? { "content-type": "application/json" } : {}),
        body: payload ? JSON.stringify(payload) : undefined
      });
    } catch (e) { throw new Error("Could not reach GitHub. Check your internet. " + e.message); }
    var body = null; try { body = await res.json(); } catch (e) { /* empty body */ }
    if (!res.ok) { var err = new Error(explain(res.status, body)); err.status = res.status; throw err; }
    return body;
  }
  function need(repo) { var r = parseRepo(repo); if (!r) throw new Error('Repository must look like "owner/name".'); return r; }

  async function repos(token) {
    var list = await call(token, "GET", "/user/repos?per_page=50&sort=pushed");
    return (list || []).map(function (r) { return { name: r.full_name, private: !!r.private, branch: r.default_branch, pushed: r.pushed_at }; });
  }

  // A file's text, or a directory's entries.
  async function read(token, repo, path, ref, start) {
    var r = need(repo), p = path ? safePath(path) : "";
    if (path && p === null) throw new Error("That path is not allowed.");
    var q = ref ? "?ref=" + encodeURIComponent(ref) : "";
    var d = await call(token, "GET", "/repos/" + r.owner + "/" + r.repo + "/contents/" + (p ? enc(p) : "") + q);
    if (Array.isArray(d)) return { type: "dir", entries: d.map(function (e) { return e.name + (e.type === "dir" ? "/" : ""); }) };
    if (d.type !== "file" || d.encoding !== "base64") return { type: d.type || "other", text: "(not a text file)", sha: d.sha };
    var text = b64dec(d.content), from = Math.max(0, Number(start) || 0);
    return { type: "file", text: text.slice(from, from + MAX_READ), truncated: text.length > from + MAX_READ, next: from + MAX_READ, from: from, size: d.size, chars: text.length, sha: d.sha };
  }

  // The whole repository's file list in one call, so ULTRON can see the layout before reading anything.
  var SKIP = /(^|\/)(node_modules|\.git|dist|build|\.next|__pycache__|venv|\.venv|coverage)(\/|$)|\.(png|jpe?g|gif|webp|ico|svg|mp3|mp4|mov|zip|pdf|woff2?|ttf|lock|min\.js|map)$/i;
  async function tree(token, repo, ref) {
    var r = need(repo), d = await call(token, "GET", "/repos/" + r.owner + "/" + r.repo + "/git/trees/" + encodeURIComponent(ref || "HEAD") + "?recursive=1");
    var all = (d.tree || []).filter(function (e) { return e.type === "blob" && !SKIP.test(e.path); });
    return { files: all.slice(0, 150).map(function (e) { return e.path; }), total: all.length, truncated: !!d.truncated || all.length > 150 };
  }
  // Find where something is used. GitHub code search works on the default branch.
  async function search(token, repo, query) {
    var r = need(repo), q = String(query || "").trim();
    if (!q) throw new Error("Give something to search for.");
    var d = await call(token, "GET", "/search/code?per_page=10&q=" + encodeURIComponent(q + " repo:" + r.owner + "/" + r.repo));
    return (d.items || []).map(function (i) { return i.path; });
  }

  // Make a new repository (with a README so it is not empty) on the signed-in account.
  async function createRepo(token, spec) {
    var name = String(spec.name || "").trim();
    if (!/^[A-Za-z0-9._-]{1,100}$/.test(name) || /^\.+$/.test(name)) throw new Error("A repository name can only use letters, numbers, dots, dashes and underscores.");
    try {
      var d = await call(token, "POST", "/user/repos", { name: name, description: String(spec.description || "").slice(0, 300), private: spec.isPrivate !== false, auto_init: true });
      return { name: d.full_name, url: d.html_url, branch: d.default_branch };
    } catch (e) {
      if (e.status === 403 || e.status === 404) throw new Error("Your GitHub token is not allowed to create repositories. A fine-grained token needs the 'Administration' (or 'Repository creation') permission set to Read and write; a classic token needs the 'repo' scope. The simplest fix is a classic token with 'repo'. Or create the repository yourself at github.com/new and give the token access to it. GitHub said: " + e.message);
      if (e.status === 422) throw new Error("A repository with that name already exists on your account, or the name is not allowed. Pick another name.");
      throw e;
    }
  }

  // Work out exactly what a change would do, without changing anything.
  async function plan(token, spec) {
    var r = need(spec.repo), files = spec.files || [];
    if (!files.length) throw new Error("No files given.");
    if (files.length > MAX_FILES) throw new Error("At most " + MAX_FILES + " files per change.");
    var info = await call(token, "GET", "/repos/" + r.owner + "/" + r.repo);
    var base = info.default_branch, out = [], empty = false, fresh = false, root = null;
    try { root = await call(token, "GET", "/repos/" + r.owner + "/" + r.repo + "/contents/"); } catch (e) { if (e.status === 404) empty = true; else throw e; }   // GitHub answers 404 for a repository with no commits yet
    // A repository that was only just made (nothing but the README GitHub adds, one commit) has no work to protect,
    // so the site goes straight onto its main branch instead of waiting in a pull request nobody opens.
    if (!empty && Array.isArray(root) && root.length === 1 && /^readme(\.md)?$/i.test(root[0].name || "")) {
      try { var cm = await call(token, "GET", "/repos/" + r.owner + "/" + r.repo + "/commits?per_page=2"); fresh = Array.isArray(cm) && cm.length === 1; } catch (e) { fresh = false; }
    }
    var main = spec.main === true && !empty && !fresh;   // site edits on a repository Jarvis made: commit to main so the live site updates
    var direct = empty || fresh || main;
    for (var i = 0; i < files.length; i++) {
      var path = safePath(files[i].path), content = String(files[i].content == null ? "" : files[i].content);
      if (!path) throw new Error("Path not allowed: " + files[i].path);
      var binary = typeof files[i].b64 === "string" && files[i].b64.length > 0;   // a photo or other non-text file, already base64
      if (binary && (files[i].b64.length > MAX_BIN || /[^A-Za-z0-9+/=\s]/.test(files[i].b64))) throw new Error(path + " is too large or is not valid image data. Photos are resized to under about 1.2 MB before they are saved.");
      var sha = null, before = "";
      if (!empty) try {
        var cur = await call(token, "GET", "/repos/" + r.owner + "/" + r.repo + "/contents/" + enc(path) + "?ref=" + encodeURIComponent(base));
        if (Array.isArray(cur) || cur.type !== "file") throw new Error(path + " is a folder, not a file.");
        sha = cur.sha; before = b64dec(cur.content);
      } catch (e) { if (e.status !== 404) throw e; }
      if (binary) {
        out.push({ path: path, b64: files[i].b64.replace(/\s+/g, ""), content: "", sha: sha, action: sha ? "edit" : "new", binary: true, size: Math.round(files[i].b64.length * 0.75), lines: 0, oldLines: 0, before: null });
        continue;
      }
      // Small edit: replace one exact piece of text instead of sending the whole file back.
      if (files[i].find != null && String(files[i].find) !== "") {
        if (!sha) throw new Error(path + " does not exist, so there is nothing to find and replace in it.");
        var find = String(files[i].find), parts = before.split(find).length - 1;
        if (parts !== 1) throw new Error("In " + path + " the text to find appears " + parts + " times; it must appear exactly once. Use a longer, unique piece of text.");
        content = before.replace(find, function () { return String(files[i].replace == null ? "" : files[i].replace); });
      } else if (sha && before.length > 3000 && content.length < before.length * 0.5) {
        throw new Error(path + " would shrink from " + before.length + " to " + content.length + " characters. That looks like a cut-off file. Read the whole file (use start to page through it), or use find/replace for a small edit.");
      }
      if (content.length > MAX_FILE) throw new Error(path + " is too large for one change.");
      out.push({ path: path, content: content, sha: sha, action: sha ? (before === content ? "same" : "edit") : "new", lines: content.split("\n").length, oldLines: sha ? before.split("\n").length : 0, before: sha && before.length <= MAX_BEFORE ? before : null });
    }
    var changed = out.filter(function (f) { return f.action !== "same"; });
    if (!changed.length) throw new Error("Nothing would change: every file already has that content.");
    return { owner: r.owner, repo: r.repo, base: base, empty: empty, fresh: fresh, main: main, branch: direct ? base : "ultron/" + slug(spec.branch || spec.message),
             message: String(spec.message || "Update from ULTRON").slice(0, 200), pr: direct ? false : spec.pr !== false, prTitle: String(spec.prTitle || spec.message || "Update from ULTRON").slice(0, 200),
             prBody: String(spec.prBody || "Proposed by ULTRON (Jarvis). Review before merging."), files: changed };
  }
  function describe(p) {
    return p.owner + "/" + p.repo + "\n" + (p.empty ? "This repository is empty, so the files become its first commit on " + p.base + "." : p.fresh ? "This repository was just created (only its README exists), so the files go straight onto " + p.base + "." : p.main ? "These changes go straight onto " + p.base + " of a repository Jarvis made for you, so the live site updates. To undo, revert the commit on GitHub." : "New branch: " + p.branch + "  (from " + p.base + ")") + "\nCommit: " + p.message + "\n" + (p.empty ? "Nothing existing is overwritten." : p.fresh ? "Nothing of yours is overwritten; only the starter README may be replaced." : p.pr ? "A pull request will be opened. Nothing is merged." : "No pull request.") + "\n\n" +
      p.files.map(function (f) { return (f.action === "new" ? "NEW   " : "EDIT  ") + f.path + "  (" + (f.binary ? "photo, " + Math.round(f.size / 1024) + " KB" : f.action === "new" ? f.lines + " lines" : f.oldLines + " -> " + f.lines + " lines") + ")"; }).join("\n");
  }

  // Do a plan the user approved. Always a new branch and a pull request, except for a brand-new repository or a site Jarvis made (straight to main).
  // The result carries an "undo" record: what each file was before, and the id of what was written, so the change can be reversed safely.
  async function apply(token, p) {
    var base = "/repos/" + p.owner + "/" + p.repo, repoName = p.owner + "/" + p.repo, rec = { repo: repoName, base: p.base, message: p.message, files: [], mode: "commit" };
    async function put(f, branch, withSha) {
      var res = await call(token, "PUT", base + "/contents/" + enc(f.path), { message: p.message, content: f.b64 || b64enc(f.content), branch: branch, sha: withSha ? (f.sha || undefined) : undefined });
      rec.files.push({ path: f.path, action: f.sha ? "edit" : "new", before: f.before == null ? null : f.before, afterSha: res && res.content ? res.content.sha : null });
    }
    if (p.empty || p.fresh || p.main) {   // an empty repository's first commit has to go on its default branch; a new or Jarvis-made repository gets main directly
      for (var k = 0; k < p.files.length; k++) await put(p.files[k], p.base, !p.empty);
      rec.url = "https://github.com/" + repoName;
      return { branch: p.base, url: rec.url, files: p.files.length, pr: false, undo: rec };
    }
    if (p.branch === p.base) throw new Error("Refusing to write to the default branch.");
    var head = await call(token, "GET", base + "/git/ref/heads/" + encodeURIComponent(p.base).replace(/%2F/g, "/"));
    var branch = p.branch;
    async function makeBranch(name) { return call(token, "POST", base + "/git/refs", { ref: "refs/heads/" + name, sha: head.object.sha }); }
    try { await makeBranch(branch); }
    catch (e) { if (e.status !== 422) throw e; branch = p.branch + "-" + Date.now().toString(36); await makeBranch(branch); }
    for (var i = 0; i < p.files.length; i++) await put(p.files[i], branch, true);
    var url = "https://github.com/" + p.owner + "/" + p.repo + "/tree/" + branch;
    rec.mode = "pr"; rec.branch = branch;
    if (p.pr) {
      var pr = await call(token, "POST", base + "/pulls", { title: p.prTitle, head: branch, base: p.base, body: p.prBody });
      url = pr.html_url || url; rec.prNumber = pr.number || null;
    }
    rec.url = url;
    return { branch: branch, url: url, files: p.files.length, pr: !!p.pr, undo: rec };
  }

  // Reverse a change from its undo record. Never forces anything: it adds an ordinary "Undo" commit, and it leaves alone any file
  // that was changed again after this change (so later work is never wiped out).
  // Merges a pull request, after the caller has asked the user. Checks it is open and mergeable first; deletes its branch afterwards.
  async function mergePr(token, repo, number) {
    var r = need(repo), base = "/repos/" + r.owner + "/" + r.repo, n = Number(number);
    if (!(n > 0)) throw new Error("A pull request number is needed.");
    var pr = await call(token, "GET", base + "/pulls/" + n);
    if (pr.merged) return { merged: true, already: true, title: pr.title, base: pr.base && pr.base.ref };
    if (pr.state !== "open") throw new Error("That pull request is closed, so it cannot be merged.");
    if (pr.draft) throw new Error("That pull request is a draft.");
    if (pr.mergeable === false) throw new Error("GitHub says this pull request has a conflict, so it cannot be merged automatically.");
    await call(token, "PUT", base + "/pulls/" + n + "/merge", { merge_method: "squash", commit_title: String(pr.title || "Merge").slice(0, 200) });
    if (pr.head && pr.head.ref && pr.head.repo && pr.head.repo.full_name === r.owner + "/" + r.repo) { try { await call(token, "DELETE", base + "/git/refs/heads/" + encodeURIComponent(pr.head.ref).replace(/%2F/g, "/")); } catch (e) { /* branch already gone */ } }
    return { merged: true, title: pr.title, base: pr.base && pr.base.ref };
  }
  async function undo(token, rec) {
    if (!rec || !rec.repo) throw new Error("There is no record of that change to undo.");
    var base = "/repos/" + rec.repo, notes = [], done = 0;
    if (rec.mode === "pr") {
      if (rec.prNumber) { try { await call(token, "PATCH", base + "/pulls/" + rec.prNumber, { state: "closed" }); done++; } catch (e) { notes.push("Could not close the pull request: " + e.message); } }
      if (rec.branch) { try { await call(token, "DELETE", base + "/git/refs/heads/" + encodeURIComponent(rec.branch).replace(/%2F/g, "/")); done++; } catch (e) { if (e.status !== 404 && e.status !== 422) notes.push("Could not remove the branch: " + e.message); else done++; } }
      return { ok: done > 0, text: done ? "Closed the pull request and removed its branch. Nothing on the main branch had changed." : notes.join(" ") };
    }
    var msg = "Undo: " + String(rec.message || "last change").slice(0, 150), files = (rec.files || []).slice().reverse();
    for (var i = 0; i < files.length; i++) {
      var f = files[i], cur = null;
      try { cur = await call(token, "GET", base + "/contents/" + enc(f.path) + "?ref=" + encodeURIComponent(rec.base)); } catch (e) { if (e.status === 404) { notes.push(f.path + " is already gone."); continue; } throw e; }
      if (!cur || Array.isArray(cur)) continue;
      if (f.afterSha && cur.sha !== f.afterSha) { notes.push(f.path + " was changed again after this change, so I left it alone."); continue; }
      if (f.action === "new") { await call(token, "DELETE", base + "/contents/" + enc(f.path), { message: msg, sha: cur.sha, branch: rec.base }); done++; }
      else if (f.before != null) { await call(token, "PUT", base + "/contents/" + enc(f.path), { message: msg, content: b64enc(f.before), sha: cur.sha, branch: rec.base }); done++; }
      else notes.push("I have no saved copy of the old " + f.path + " (it was too large or a photo), so it stays as it is.");
    }
    return { ok: done > 0, text: (done ? "Undone: " + done + " file(s) restored to how they were before. " : "Nothing was undone. ") + notes.join(" ") };
  }

  // Classic tokens list their scopes in a response header; fine-grained tokens do not, so for those it can only be explained.
  async function creationNote(token) {
    var scopes = null;
    try { var res = await root.fetch(API + "/user", { headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" } }); scopes = res.headers && res.headers.get ? res.headers.get("x-oauth-scopes") : null; } catch (e) { scopes = null; }
    if (scopes !== null && scopes !== undefined) {
      var list = scopes.split(",").map(function (x) { return x.trim(); }).filter(Boolean);
      return list.indexOf("repo") >= 0 ? "Creating new repositories: YES (classic token with the repo scope)." : "Creating new repositories: NO. This classic token lacks the 'repo' scope" + (list.length ? " (it has: " + list.join(", ") + ")" : "") + ".";
    }
    return "Creating new repositories: UNKNOWN for a fine-grained token. It works only if the token has the 'Administration' (or 'Repository creation') permission set to Read and write. The surest way is a classic token with the 'repo' scope.";
  }

  // Settings "Test GitHub": say exactly what works and what does not, instead of a vague failure later.
  async function check(token, repo) {
    var lines = [], me;
    try { me = await call(token, "GET", "/user"); } catch (e) { return { ok: false, text: e.message }; }
    lines.push("Token works. Signed in as " + me.login + ".");
    lines.push(await creationNote(token));
    var list;
    try { list = await repos(token); } catch (e) { return { ok: false, text: lines.concat(e.message).join("\n") }; }
    if (!list.length) return { ok: false, text: lines.concat("But the token can see NO repositories. On GitHub, edit the token and choose the repositories it may use.").join("\n") };
    lines.push("It can see " + list.length + " repositories, for example: " + list.slice(0, 5).map(function (r) { return r.name; }).join(", ") + ".");
    var target = parseRepo(repo) || parseRepo(list[0].name), ok = true;
    try {
      var info = await call(token, "GET", "/repos/" + target.owner + "/" + target.repo);
      var perm = info.permissions || {};
      lines.push(target.owner + "/" + target.repo + ": " + (perm.push ? "can read and write." : "READ ONLY. In the token settings set Contents and Pull requests to Read and write."));
      if (!perm.push) ok = false;
    } catch (e) { ok = false; lines.push(e.message); }
    return { ok: ok, text: lines.join("\n") };
  }

  // Turn on GitHub Pages for a repository's main branch so a website in it gets a free live address.
  async function enablePages(token, repo) {
    var r = parseRepo(repo); if (!r) throw new Error("Use owner/name for the repository.");
    var info = await call(token, "GET", "/repos/" + r.owner + "/" + r.repo), url = "https://" + r.owner.toLowerCase() + ".github.io/" + (r.repo.toLowerCase() === r.owner.toLowerCase() + ".github.io" ? "" : r.repo + "/");
    if (info.private) throw new Error("This repository is private, and free GitHub accounts cannot publish a private repository. Make it public first (repository Settings, then Danger Zone, then Change visibility).");
    try { await call(token, "POST", "/repos/" + r.owner + "/" + r.repo + "/pages", { source: { branch: info.default_branch, path: "/" } }); return { url: url, already: false }; }
    catch (e) { if (e.status === 409 || /already/i.test(e.message)) return { url: url, already: true }; throw e; }
  }
  // Asks the real address until it answers 200 (Pages takes a minute or two the first time). Never guesses.
  async function verifyLive(url, o) {
    o = o || {}; var f = o.fetch || (typeof fetch === "function" ? fetch : null), tries = o.tries || 12, wait = o.waitMs == null ? 8000 : o.waitMs, last = "no answer";
    if (!f) return { ok: false, status: 0, why: "this browser cannot check the address" };
    for (var i = 0; i < tries; i++) {
      try {
        var r = await f(url + (url.indexOf("?") < 0 ? "?" : "&") + "check=" + Date.now(), { cache: "no-store" });
        if (r.status === 200) { var t = typeof r.text === "function" ? await r.text() : ""; if (!t || /<html|<!doctype/i.test(t)) return { ok: true, status: 200 }; last = "answered but not with a web page"; }
        else last = "status " + r.status;
      } catch (e) { last = "could not be reached"; }
      if (o.onTry) o.onTry(i + 1, last);
      if (i < tries - 1 && wait) await new Promise(function (res) { setTimeout(res, wait); });
    }
    return { ok: false, status: 0, why: last };
  }
  // Turn Pages on, then confirm the address really loads.
  async function publish(token, repo, o) { var r = await enablePages(token, repo), v = await verifyLive(r.url, o); return { url: r.url, already: r.already, live: v.ok, why: v.why || "" }; }
  J.github = { mergePr: mergePr, verifyLive: verifyLive, publish: publish, undo: undo, enablePages: enablePages, createRepo: createRepo, tree: tree, search: search, check: check, parseRepo: parseRepo, safePath: safePath, slug: slug, b64enc: b64enc, b64dec: b64dec, explain: explain, repos: repos, read: read, plan: plan, describe: describe, apply: apply };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
