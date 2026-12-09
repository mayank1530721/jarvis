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
  function cancelled() { var e = new Error("Cancelled by user"); e.cancelled = true; return e; }
  async function api(token, method, path, payload, accept, signal) {
    if (signal && signal.aborted) throw cancelled();
    var res;
    try { res = await fetch(API + path, { method: method, signal: signal, headers: Object.assign({ authorization: "Bearer " + token, accept: accept || "application/vnd.github+json", "x-github-api-version": "2022-11-28" }, payload ? { "content-type": "application/json" } : {}), body: payload ? JSON.stringify(payload) : undefined }); }
    catch (e) { if (signal && signal.aborted) throw cancelled(); throw new Error("Could not reach GitHub. Check your internet. " + e.message); }
    return res;
  }
  function fail(res, what) { var e = new Error(what + " (GitHub " + res.status + "). The token needs Contents: write and Actions: write on this repository."); e.status = res.status; return e; }
  async function ensureBranch(token, repo, signal) {
    var r = await api(token, "GET", "/repos/" + repo + "/git/ref/heads/" + BR, null, null, signal); if (r.ok) return;
    if (r.status !== 404) throw fail(r, "Could not check the renders branch");
    var repoInfo = await api(token, "GET", "/repos/" + repo, null, null, signal); if (!repoInfo.ok) throw fail(repoInfo, "Could not read the repository");
    var def = (await repoInfo.json()).default_branch || "main", base = await api(token, "GET", "/repos/" + repo + "/git/ref/heads/" + def, null, null, signal); if (!base.ok) throw fail(base, "Could not read the main branch");
    var sha = (await base.json()).object.sha, mk = await api(token, "POST", "/repos/" + repo + "/git/refs", { ref: "refs/heads/" + BR, sha: sha }, null, signal); if (!mk.ok && mk.status !== 422) throw fail(mk, "Could not create the renders branch");
  }
  async function put(token, repo, path, content, msg, signal) {
    var r = await api(token, "PUT", "/repos/" + repo + "/contents/" + path, { message: msg, content: content, branch: BR }, null, signal); if (!r.ok) throw fail(r, "Could not upload " + path); return r;
  }
  async function del(token, repo, path) {
    try { var g = await api(token, "GET", "/repos/" + repo + "/contents/" + path + "?ref=" + BR); if (!g.ok) return; var sha = (await g.json()).sha; await api(token, "DELETE", "/repos/" + repo + "/contents/" + path, { message: "Clean up render", sha: sha, branch: BR }); } catch (e) { /* best effort */ }
  }
  // draft: { script, title, story, look, style, caps, sfx }; wav: Uint8Array. Resolves with a Blob (video/mp4).
  async function render(token, repo, draft, wav, o) {
    o = o || {}; var status = o.status || function () {}, sleepFn = o.sleep || sleep, timeout = o.timeoutMs || 15 * 60 * 1000, id = idNow(), dir = "renders/" + id, started = Date.now();
    var signal = o.signal, dispatched = false, dispatchedAt = 0, activeRunId = null;
    function check() { if (signal && signal.aborted) throw cancelled(); }
    async function wait(ms) {
      check();
      if (o.sleep) await sleepFn(ms);
      else await new Promise(function (resolve, reject) {
        var timer = setTimeout(done, ms);
        function done() { if (signal) signal.removeEventListener("abort", abort); resolve(); }
        function abort() { clearTimeout(timer); signal.removeEventListener("abort", abort); reject(cancelled()); }
        if (signal) signal.addEventListener("abort", abort, { once: true });
      });
      check();
    }
    async function cancelWorkflow() {
      if (!dispatched) return;
      try {
        // GitHub may take a moment to expose a newly dispatched run in the runs list.
        for (var attempt = 0; attempt < 3 && !activeRunId; attempt++) {
          var runs = await api(token, "GET", "/repos/" + repo + "/actions/workflows/" + WF + "/runs?event=workflow_dispatch&per_page=10");
          if (runs.ok) {
            var list = ((await runs.json()).workflow_runs || []).filter(function (r) {
              return Date.parse(r.created_at) >= dispatchedAt && (r.display_title === "Render " + id || r.name === "Render " + id);
            });
            if (list.length) activeRunId = list[0].id;
          }
          if (!activeRunId && attempt < 2) await sleep(450);
        }
        if (activeRunId) await api(token, "POST", "/repos/" + repo + "/actions/runs/" + activeRunId + "/cancel");
      } catch (e) { /* best-effort remote cancellation; local wait still stops immediately */ }
    }
    async function cleanup() { ["draft.json", "voice.wav", "short.mp4"].forEach(function (n) { del(token, repo, dir + "/" + n); }); }
    if (!token) throw new Error("No GitHub token. Add one in Settings.");
    try {
      check(); status("Cloud step 1 of 3: sending the script and voice to GitHub...");
      await ensureBranch(token, repo, signal);
      await put(token, repo, dir + "/draft.json", b64text(JSON.stringify(draft)), "Render " + id, signal);
      await put(token, repo, dir + "/voice.wav", b64bytes(wav), "Voice for " + id, signal);
      check(); status("Cloud step 2 of 3: starting the render on GitHub...");
      dispatchedAt = Date.now() - 15000;
      // Mark the dispatch as potentially live before awaiting it: the user may abort after
      // GitHub accepted the request but before the browser receives its 204 response.
      dispatched = true;
      var dis = await api(token, "POST", "/repos/" + repo + "/actions/workflows/" + WF + "/dispatches", { ref: "main", inputs: { name: id } }, null, signal);
      if (!dis.ok) throw fail(dis, "Could not start the render workflow (is .github/workflows/" + WF + " on the main branch?)");
      while (Date.now() - started < timeout) {
        await wait(10000); var secs = Math.round((Date.now() - started) / 1000);
        status("Cloud step 3 of 3: rendering on GitHub, " + secs + " s so far (usually 1 to 3 minutes)...");
        var f = await api(token, "GET", "/repos/" + repo + "/contents/" + dir + "/short.mp4?ref=" + BR, null, "application/vnd.github.raw", signal);
        if (f.ok) { check(); var blob = new Blob([await f.arrayBuffer()], { type: "video/mp4" }); await cleanup(); return blob; }
        if (f.status !== 404) throw fail(f, "Could not download the video");
        var runs = await api(token, "GET", "/repos/" + repo + "/actions/workflows/" + WF + "/runs?event=workflow_dispatch&per_page=10", null, null, signal);
        if (runs.ok) {
          var list = ((await runs.json()).workflow_runs || []).filter(function (r) { return Date.parse(r.created_at) >= dispatchedAt; });
          var own = list.filter(function (r) { return r.display_title === "Render " + id || r.name === "Render " + id; })[0];
          if (own) activeRunId = own.id;
          var bad = own && own.status === "completed" && own.conclusion && own.conclusion !== "success";
          if (bad) throw new Error("The cloud render failed (" + own.conclusion + "). Details: " + own.html_url);
        }
      }
      throw new Error("The cloud render took longer than " + Math.round(timeout / 60000) + " minutes. Check the Actions tab of the repository.");
    } catch (e) {
      if (e.cancelled || (signal && signal.aborted)) { await cancelWorkflow(); await cleanup(); throw cancelled(); }
      throw e;
    }
  }
  J.cloud = { render: render, idNow: idNow };
  if (typeof module !== "undefined" && module.exports) module.exports = J.cloud;
})(typeof globalThis !== "undefined" ? globalThis : this);
