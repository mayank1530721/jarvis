// Roblox Shorts studio: idea > script > voice > video, all in this browser (nothing is uploaded anywhere but the AI calls).
// The app-*.js files form one program: they share a scope and load in the order listed in index.html.
"use strict";
  let shortBlob = null, shortUrl = "", shortBusy = false, curStory = null;
  const shMsg = t => { $("shMsg").textContent = t || ""; };
  const geminiKey = () => { const c = cfg(); return /generativelanguage\.googleapis\.com/i.test(c.base || "") ? c.key : ""; };

  function showShorts() {
    const d = store.get("jarvis.shortsDraft", null);
    if (d && !$("shScript").value) fillScript(d);
    if (!$("shVoice").options.length) J.shorts.VOICES.forEach(v => { const o = el("option", "", v); o.value = v; $("shVoice").appendChild(o); });
    if (!$("shStyle").options.length) Object.keys(J.shorts.STYLES).forEach(k => { const o = el("option", "", { story: "Story", mystery: "Mystery / creepy", funny: "Funny" }[k] || k); o.value = k; $("shStyle").appendChild(o); });
    shMsg(geminiKey() ? "" : "The voice needs your Gemini key (Settings). Scripts need any AI key."); $("shortsDlg").showModal();
  }
  function fillScript(d) {
    curStory = d.story || null; $("shTitle").value = d.title || ""; $("shScript").value = d.script || ""; $("shDesc").value = d.description || ""; $("shTags").value = (d.tags || []).join(" ");
    $("shScenes").textContent = (d.scenes || []).length ? "Background footage ideas: " + d.scenes.join(" / ") : "";
    updateCount();
  }
  function updateCount() { const n = (($("shScript").value.match(/\S+/g)) || []).length; $("shCount").textContent = n + " words, about " + Math.round(n / 2.6) + " seconds"; }
  function readDraft() { return { story: curStory, title: $("shTitle").value.trim(), script: $("shScript").value.trim(), description: $("shDesc").value.trim(), tags: $("shTags").value.split(/[\s,#]+/).filter(Boolean) }; }

  async function findIdeas() {
    if (shortBusy) return; shortBusy = true; $("shIdeas").innerHTML = ""; shMsg("VISION is checking what is trending in Roblox...");
    try {
      let notes = "";
      try {
        const links = (await J.build.webSearch("trending roblox games this week new popular")).slice(0, 3);
        for (const u of links.slice(0, 2)) { try { notes += "\nSOURCE " + u + ":\n" + String(await J.build.readUrl(u)).slice(0, 2500); } catch (e) { /* skip */ } }
      } catch (e) { /* no web: ideas come from general knowledge */ }
      const out = await agentAsk("vision", J.shorts.ideaRules(), notes ? "NOTES ON WHAT IS TRENDING:" + notes : "No notes could be fetched, so give timeless Roblox story ideas and no facts about specific games.");
      const ideas = J.shorts.parseIdeas(out);
      if (!ideas.length) { shMsg("VISION did not return usable ideas. Try again, or type your own idea."); return; }
      ideas.forEach(i => { const b = el("button", "link", i.idea + (i.game ? " (" + i.game + ")" : "")); b.type = "button"; b.onclick = () => { $("shTopic").value = i.idea + (i.game ? " Set in " + i.game + "." : ""); }; $("shIdeas").appendChild(b); });
      shMsg("Pick an idea (or type your own), then press Write script.");
    } catch (e) { shMsg("Could not get ideas: " + e.message); } finally { shortBusy = false; }
  }
  async function writeScript() {
    if (shortBusy) return; const topic = $("shTopic").value.trim(); if (!topic) { shMsg("Type or pick a story idea first."); return; }
    shortBusy = true; shMsg("FRIDAY is writing the script...");
    try {
      const anim = $("shLook").value !== "footage", rules = anim ? J.shorts.animatedRules($("shStyle").value, $("shLen").value) : J.shorts.writerRules($("shStyle").value, $("shLen").value), parse = anim ? J.shorts.parseStory : J.shorts.parseScript;
      let s = parse(await agentAsk("friday", rules, "Story idea: " + topic)), bad = s ? J.shorts.check(s, $("shLen").value) : ["the reply was not valid"];
      if (bad.length) { shMsg("Fixing: " + bad.join("; ")); const s2 = parse(await agentAsk("friday", rules, "Story idea: " + topic + "\n\nYour last version had these problems: " + bad.join("; ") + ". Write it again and fix them.")); if (s2 && J.shorts.check(s2, $("shLen").value).length <= bad.length) { s = s2; bad = J.shorts.check(s2, $("shLen").value); } }
      if (!s) { shMsg("FRIDAY did not return a usable script. Press Write script again."); return; }
      fillScript(s); store.set("jarvis.shortsDraft", s);
      shMsg(bad.length ? "Script ready, but check this: " + bad.join("; ") + ". You can edit it below." : "Script ready. Edit anything you like, then press Make video.");
    } catch (e) { shMsg("Could not write the script: " + e.message); } finally { shortBusy = false; }
  }

  // ---- recording the video in the browser ----
  function pickMime() { const l = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]; return l.find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || ""; }
  function wrapText(ctx, text, maxW) { const w = text.split(" "), lines = []; let cur = ""; w.forEach(x => { const t = cur ? cur + " " + x : x; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = x; } else cur = t; }); if (cur) lines.push(cur); return lines; }
  async function renderShort(wav, script, footage, onProgress, opt) {
    opt = opt || {}; const story = opt.story || null;
    const AC = window.AudioContext || window.webkitAudioContext, ac = new AC();
    const buf = await ac.decodeAudioData(wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.byteLength)), dur = buf.duration;
    const caps = J.shorts.timeCaptions(J.shorts.splitCaptions(script), dur);
    const timeline = story ? J.scenes.timeScenes(J.scenes.rescene(script, story.scenes), dur) : null, capY = story ? 0.86 : 0.62;
    const W = 720, H = 1280, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d");
    let vid = null, vurl = "";
    if (footage) { vid = document.createElement("video"); vurl = URL.createObjectURL(footage); vid.src = vurl; vid.muted = true; vid.loop = true; vid.playsInline = true; await new Promise((res, rej) => { vid.onloadeddata = res; vid.onerror = () => rej(new Error("That video file could not be opened.")); }); try { await vid.play(); } catch (e) { /* drawn anyway */ } }
    const stream = cv.captureStream(30), dest = ac.createMediaStreamDestination(); stream.addTrack(dest.stream.getAudioTracks()[0]);
    const src = ac.createBufferSource(); src.buffer = buf; src.connect(dest);
    const mime = pickMime(), rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 2500000 } : undefined), chunks = [];
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    const done = new Promise(res => { rec.onstop = () => res(new Blob(chunks, { type: rec.mimeType || "video/webm" })); });
    let t0 = 0, stop = false;
    const frame = () => {
      if (stop) return; const t = ac.currentTime - t0;
      if (timeline) {
        const k = timeline.find(x => t >= x.start && t < x.end) || timeline[timeline.length - 1], lt = Math.max(0, t - k.start), p = Math.min(1, lt / Math.max(0.1, k.end - k.start));
        J.scenes.drawScene(g, W, H, opt.look, story, k.scene, t, p);
        const fade = Math.max(0, 0.15 - lt) / 0.15; if (fade > 0) { g.fillStyle = "rgba(0,0,0," + (fade * 0.5) + ")"; g.fillRect(0, 0, W, H); }
      } else if (vid && vid.videoWidth) { const s = Math.max(W / vid.videoWidth, H / vid.videoHeight), w = vid.videoWidth * s, h = vid.videoHeight * s; g.drawImage(vid, (W - w) / 2, (H - h) / 2, w, h); g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(0, 0, W, H); }
      else { const hue = (t * 12) % 360, gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, "hsl(" + hue + ",60%,22%)"); gr.addColorStop(1, "hsl(" + ((hue + 70) % 360) + ",65%,12%)"); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
      const c = caps.find(x => t >= x.start && t < x.end) || caps[caps.length - 1];
      if (c && t < dur) {
        const pop = Math.min(1, (t - c.start) / 0.12), sz = Math.round(78 * (0.9 + 0.1 * pop));
        g.font = "900 " + sz + "px Impact, 'Arial Black', system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
        const lines = wrapText(g, c.text.toUpperCase(), W - 100), lh = sz * 1.15, y0 = H * capY - (lines.length - 1) * lh / 2, key = opt.caps === "highlight" ? c.text.toUpperCase().split(" ").reduce((m, w) => w.replace(/\W/g, "").length > m.replace(/\W/g, "").length ? w : m, "") : "";
        lines.forEach((ln, i) => {
          const y = y0 + i * lh, ws = ln.split(" "), sp = g.measureText(" ").width, wd = ws.map(x => g.measureText(x).width), tot = wd.reduce((x, y2) => x + y2, 0) + sp * (ws.length - 1); let x = W / 2 - tot / 2; g.textAlign = "left";
          ws.forEach((wrd, j) => { g.lineWidth = 14; g.strokeStyle = "#000"; g.strokeText(wrd, x, y); g.fillStyle = key && wrd === key ? "#ffd400" : "#fff"; g.fillText(wrd, x, y); x += wd[j] + sp; });
          g.textAlign = "center";
        });
      }
      g.fillStyle = "rgba(255,255,255,.85)"; g.fillRect(0, H - 10, W * Math.min(1, t / dur), 10);
      if (onProgress) onProgress(Math.min(1, t / dur));
      requestAnimationFrame(frame);
    };
    await ac.resume(); rec.start(250); t0 = ac.currentTime; src.start(); requestAnimationFrame(frame);
    await new Promise(res => { src.onended = res; });
    await sleep(500); stop = true; rec.stop(); const blob = await done;
    if (vid) { vid.pause(); URL.revokeObjectURL(vurl); } try { await ac.close(); } catch (e) { /* fine */ }
    return blob;
  }

  async function makeVideo() {
    if (shortBusy) return; const d = readDraft(); const bad = J.shorts.check(d).filter(x => !/too short|too long/.test(x)), look = $("shLook").value;
    if (!d.script) { shMsg("Write or paste a script first."); return; }
    if (look !== "footage" && !d.story) { shMsg("Press Write script first: the cartoon needs the scenes it creates (or choose the own-footage look)."); return; }
    if (bad.length) { shMsg("Fix this first: " + bad.join("; ")); return; }
    if (!window.MediaRecorder) { shMsg("This browser cannot record video. Use Chrome or Edge."); return; }
    shortBusy = true; $("shMake").disabled = true; $("shResult").hidden = true; store.set("jarvis.shortsDraft", d);
    try {
      shMsg("Making the voice (about 10 to 20 seconds)...");
      const wav = await J.shorts.speak(geminiKey(), d.script, $("shVoice").value, $("shVoiceStyle").value.trim());
      shMsg("Recording the video. Keep this tab open and visible until it finishes...");
      const blob = await renderShort(wav, d.script, look === "footage" ? ($("shFootage").files[0] || null) : null, p => { $("shMsg").textContent = "Recording the video: " + Math.round(p * 100) + "%. Keep this tab open and visible."; }, { story: look !== "footage" ? d.story : null, look, caps: $("shCaps").value });
      if (shortUrl) URL.revokeObjectURL(shortUrl); shortBlob = blob; shortUrl = URL.createObjectURL(blob);
      $("shVideo").src = shortUrl; $("shResult").hidden = false; shMsg("Done (" + (blob.size / 1048576).toFixed(1) + " MB). Watch it, then download.");
    } catch (e) { shMsg("Could not make the video: " + e.message); } finally { shortBusy = false; $("shMake").disabled = false; }
  }
  function downloadShort() { if (!shortBlob) return; const a = el("a"); a.href = shortUrl; a.download = (($("shTitle").value || "short").replace(/[^\w]+/g, "-").slice(0, 40) || "short") + (/mp4/.test(shortBlob.type) ? ".mp4" : ".webm"); a.click(); }
  async function copyShortDetails() { const d = readDraft(); try { await navigator.clipboard.writeText(d.title + "\n\n" + d.description + "\n\n" + d.tags.map(t => "#" + t).join(" ") + " #shorts"); shMsg("Title, description and tags copied."); } catch (e) { shMsg("Could not copy. Select the text and copy it yourself."); } }

  $("shIdeasBtn").onclick = findIdeas; $("shWrite").onclick = writeScript; $("shMake").onclick = makeVideo; $("shDownload").onclick = downloadShort; $("shCopy").onclick = copyShortDetails;
  $("shScript").oninput = updateCount; $("shClose").onclick = () => $("shortsDlg").close();
