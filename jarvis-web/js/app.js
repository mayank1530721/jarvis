// Start-up. Runs last, after every other app-*.js file has loaded.
// The app-*.js files form one program: they share a scope and load in the order listed in index.html.
"use strict";
  // ---------- start ----------
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  document.body.dataset.agent = "jarvis";
  setState("idle");
  paintSpeakBtn();
  const VERSION = "2026-12-05 build AD";
  $("sVersion").textContent = "Jarvis version " + VERSION + " (if this is older than what I told you, press Ctrl+Shift+R to reload)";
  renderAll();
  showPausedBanner();
  if (groqKey() && !groqModels().length) refreshGroqModels().then(() => renderVitals()).catch(() => {});   // learn which Groq models this account has
  tickClock();
  resizeCanvas();
  requestAnimationFrame(frame);

  // Handy for debugging in the browser console.
  J.app = { S, switchAgent, send };
  document.body.dataset.ready = "1";   // storage is loaded and the app is wired up
