#!/usr/bin/env node
// Cloud renderer: builds a Short in headless Chromium frame by frame (exact 30 fps, nothing to lag) and encodes it with ffmpeg (x264, AAC).
// It runs the SAME drawing code as the app (jarvis-web), so a video looks identical, but on any machine with Node, Chromium and ffmpeg,
// for example a free GitHub Actions runner, so a slow laptop is never involved.
//   node tools/cloud-render/render.js --draft draft.json --voice voice.wav --out short.mp4
// draft.json: { script, title, story:{characters,scenes,whatif?}, look:"roblox3d", style:"rule", caps:"highlight", sfx:true }
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), { spawn } = require("child_process");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const draftPath = arg("draft"), voicePath = arg("voice"), out = arg("out", "short.mp4"), site = path.resolve(arg("site", path.join(__dirname, "..", "..", "jarvis-web")));
if (!draftPath || !voicePath) { console.error("usage: render.js --draft draft.json --voice voice.wav [--out short.mp4]"); process.exit(2); }
const draft = JSON.parse(fs.readFileSync(draftPath, "utf8")), voice = fs.readFileSync(voicePath);
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
(async () => {
  const { chromium } = require("playwright");
  const srv = http.createServer((q, r) => { const f = path.join(site, decodeURIComponent(q.url.split("?")[0]).replace(/^\/+$/, "/index.html")); if (!f.startsWith(site) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
  await new Promise(r => srv.listen(0, "127.0.0.1", r)); const base = "http://127.0.0.1:" + srv.address().port;
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"] }), p = await b.newPage({ viewport: { width: 800, height: 600 } });
  p.on("pageerror", e => console.error("page error:", e.message));
  await p.goto(base + "/index.html"); await p.waitForFunction(() => typeof renderShort === "function" && window.J && J.scenes && J.shorts, null, { timeout: 30000 });
  await p.evaluate(async ({ d, v }) => {
    window.__cloudFrames = true; const bin = atob(v), wav = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) wav[i] = bin.charCodeAt(i);
    await renderShort(wav, d.script, null, () => {}, { story: d.story, look: d.look || "roblox3d", caps: d.caps || "highlight", sfx: d.sfx !== false, style: d.style || "rule", words: d.words || null });
  }, { d: draft, v: voice.toString("base64") });
  const info = await p.evaluate(() => ({ dur: __cloud.dur, fps: __cloud.fps, W: __cloud.W, H: __cloud.H })), N = Math.round(info.dur * info.fps);
  console.log("rendering " + N + " frames (" + info.dur.toFixed(1) + " s) at " + info.fps + " fps");
  const audio = await p.evaluate(() => __cloud.mix()), wavFile = out + ".audio.wav"; fs.writeFileSync(wavFile, Buffer.from(audio, "base64"));
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(info.fps), "-c:v", "mjpeg", "-i", "-", "-i", wavFile, "-map", "0:v", "-map", "1:a",
    "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-profile:v", "high", "-r", String(info.fps), "-c:a", "aac", "-b:a", "160k", "-t", info.dur.toFixed(3), "-movflags", "+faststart", out], { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((res, rej) => { ff.on("close", c => c === 0 ? res() : rej(new Error("ffmpeg exited " + c))); ff.on("error", rej); });
  const t0 = Date.now();
  for (let i = 0; i < N; i++) {
    const jpg = await p.evaluate(t => { __cloud.drawAt(t); return __cloud.cv.toDataURL("image/jpeg", 0.95).slice(23); }, i / info.fps);
    if (!ff.stdin.write(Buffer.from(jpg, "base64"))) await new Promise(r => ff.stdin.once("drain", r));
    if (i % 60 === 0) console.log("frame " + i + "/" + N);
  }
  ff.stdin.end(); await done; fs.unlinkSync(wavFile); await b.close(); srv.close();
  console.log("done: " + out + " (" + (fs.statSync(out).size / 1048576).toFixed(1) + " MB, " + ((Date.now() - t0) / 1000).toFixed(0) + " s)");
})().catch(e => { console.error("render failed:", e.message); process.exit(1); });
