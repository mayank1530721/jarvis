// Client for the cloud renderer: the app puts the draft and the voice on a "renders" branch of the repo, starts the GitHub Actions
// workflow "render-short.yml", waits for the workflow to commit short.mp4 back to that branch, then downloads it. All plain GitHub API calls.
(function (root) {
  "use strict";
  var J = root.J = root.J || {};
  var API = "https://api.github.com", BR = "renders", WF = "render-short.yml";
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function b64bytes(u8) { var s = "", i; for (i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); }
  function b64text(t) { return btoa(unescape(encodeURIComponent(t))); }
  function idNow() { return "r" + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); }
  async function api(token, method, path, payload, accept) {
    var res;
    try { res = await fetch(API + path, { method: method, headers: Object.assign({ authorization: "Bearer " + token, accept: accept || "application/vnd.github+json", "x-github-api-version": "2022-11-28" }, payload ? { "content-type": "application/json" } : {}), body: payload ? JSON.stringify(payload) : undefined }); }
    catch (e) { throw new Error("Could not reach GitHub. Check your internet. " + e.message); }
    return res;
  }
  function fail(res, what) { var e = new Error(what + " (GitHub " + res.status + "). The token needs Contents: write and Actions: write on this repository."); e.status = res.status; return e; }
  async function ensureBranch(token, repo) {
    var r = await api(token, "GET", "/repos/" + repo + "/git/ref/heads/" + BR); if (r.ok) return;
    if (r.status !== 404) throw fail(r, "Could not check the renders branch");
    var repoInfo = await api(token, "GET", "/repos/" + repo); if (!repoInfo.ok) throw fail(repoInfo, "Could not read the repository");
    var def = (await repoInfo.json()).default_branch || "main", base = await api(token, "GET", "/repos/" + repo + "/git/ref/heads/" + def); if (!base.ok) throw fail(base, "Could not read the main branch");
    var sha = (await base.json()).object.sha, mk = await api(token, "POST", "/repos/" + repo + "/git/refs", { ref: "refs/heads/" + BR, sha: sha }); if (!mk.ok && mk.status !== 422) throw fail(mk, "Could not create the renders branch");
  }
  async function put(token, repo, path, content, msg) {
    var r = await api(token, "PUT", "/repos/" + repo + "/contents/" + path, { message: msg, content: content, branch: BR }); if (!r.ok) throw fail(r, "Could not upload " + path); return r;
  }
  async function del(token, repo, path) {
    try { var g = await api(token, "GET", "/repos/" + repo + "/contents/" + path + "?ref=" + BR); if (!g.ok) return; var sha = (await g.json()).sha; await api(token, "DELETE", "/repos/" + repo + "/contents/" + path, { message: "Clean up render", sha: sha, branch: BR }); } catch (e) { /* best effort */ }
  }
  // draft: { script, title, story, look, style, caps, sfx }; wav: Uint8Array. Resolves with a Blob (video/mp4).
  async function render(token, repo, draft, wav, o) {
    o = o || {}; var status = o.status || function () {}, sleepFn = o.sleep || sleep, timeout = o.timeoutMs || 15 * 60 * 1000, id = idNow(), dir = "renders/" + id, started = Date.now();
    if (!token) throw new Error("No GitHub token. Add one in Settings.");
    status("Cloud step 1 of 3: sending the script and voice to GitHub...");
    await ensureBranch(token, repo);
    await put(token, repo, dir + "/draft.json", b64text(JSON.stringify(draft)), "Render " + id);
    await put(token, repo, dir + "/voice.wav", b64bytes(wav), "Voice for " + id);
    status("Cloud step 2 of 3: starting the render on GitHub...");
    var dis = await api(token, "POST", "/repos/" + repo + "/actions/workflows/" + WF + "/dispatches", { ref: "main", inputs: { name: id } });
    if (!dis.ok) throw fail(dis, "Could not start the render workflow (is .github/workflows/" + WF + " on the main branch?)");
    var dispatched = Date.now() - 15000;
    while (Date.now() - started < timeout) {
      await sleepFn(10000); var secs = Math.round((Date.now() - started) / 1000);
      status("Cloud step 3 of 3: rendering on GitHub, " + secs + " s so far (usually 1 to 3 minutes)...");
      var f = await api(token, "GET", "/repos/" + repo + "/contents/" + dir + "/short.mp4?ref=" + BR, null, "application/vnd.github.raw");
      if (f.ok) { var blob = new Blob([await f.arrayBuffer()], { type: "video/mp4" }); ["draft.json", "voice.wav", "short.mp4"].forEach(function (n) { del(token, repo, dir + "/" + n); }); return blob; }
      if (f.status !== 404) throw fail(f, "Could not download the video");
      var runs = await api(token, "GET", "/repos/" + repo + "/actions/workflows/" + WF + "/runs?event=workflow_dispatch&per_page=5");
      if (runs.ok) { var list = ((await runs.json()).workflow_runs || []).filter(function (r) { return Date.parse(r.created_at) >= dispatched; }); var bad = list.filter(function (r) { return r.status === "completed" && r.conclusion && r.conclusion !== "success"; })[0];
        if (bad && list.length === 1) throw new Error("The cloud render failed (" + bad.conclusion + "). Details: " + bad.html_url); }
    }
    throw new Error("The cloud render took longer than " + Math.round(timeout / 60000) + " minutes. Check the Actions tab of the repository.");
  }
  J.cloud = { render: render, idNow: idNow };
  if (typeof module !== "undefined" && module.exports) module.exports = J.cloud;
})(typeof globalThis !== "undefined" ? globalThis : this);
