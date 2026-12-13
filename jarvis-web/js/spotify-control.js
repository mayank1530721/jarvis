// Free Spotify controls for the JARVIS browser UI.
// Uses the local desktop agent's fixed Windows media-key allowlist; it does not use Spotify's API.
(function (root) {
  "use strict";
  var J = root.J = root.J || {};
  var $ = function (id) { return document.getElementById(id); };
  var token = function () { return String(store.get("jarvis.agentToken", "") || "").trim(); };
  var base = function () { return String(store.get("jarvis.agentBase", "") || "").trim() || J.hands.DEFAULT_BASE; };

  function feedback(message, bad) {
    var out = $("spotifyFeedback");
    if (!out) return;
    out.textContent = message;
    out.dataset.state = bad ? "error" : "ok";
  }
  function setStatus(text, ready) {
    var el = $("spotifyStatus");
    if (!el) return;
    el.textContent = text;
    el.dataset.state = ready ? "ready" : "off";
  }
  async function check() {
    if (!token()) {
      setStatus("ADD DESKTOP AGENT TOKEN", false);
      feedback("Open JARVIS Settings and add the Desktop agent token. Start desktop-agent/agent.py first.", true);
      return false;
    }
    try {
      var status = await J.hands.status(base(), token());
      var supported = (status.capabilities || []).indexOf("media.control") >= 0;
      setStatus(supported ? "DESKTOP AGENT READY" : "UPDATE DESKTOP AGENT", supported);
      if (!supported) feedback("Your desktop agent is older. Update desktop-agent/agent.py from the Spotify controls branch and restart it.", true);
      else feedback("Ready. Start Spotify playback in Chrome once, then use these controls.");
      return supported;
    } catch (e) {
      setStatus("AGENT OFFLINE", false);
      feedback(e.message, true);
      return false;
    }
  }
  async function control(action, button) {
    if (button) button.disabled = true;
    try {
      if (!token()) throw new Error("Add the Desktop agent token in JARVIS Settings first.");
      await J.hands.mediaControl(base(), token(), action);
      feedback(({play_pause:"Sent play/pause",next:"Skipped to next track",previous:"Went to previous track",volume_up:"System volume up",volume_down:"System volume down",mute:"Toggled system mute"})[action] || "Media command sent.");
    } catch (e) {
      feedback(e.message, true);
    } finally {
      if (button) button.disabled = false;
    }
  }
  var panel = $("spotifyPanel");
  if (panel) {
    panel.querySelectorAll("[data-spotify-open]").forEach(function (button) {
      button.addEventListener("click", function () {
        window.open(button.dataset.spotifyOpen, "_blank", "noopener");
      });
    });
    panel.querySelectorAll("[data-spotify-action]").forEach(function (button) {
      button.addEventListener("click", function () { control(button.dataset.spotifyAction, button); });
    });
    $("spotifySearchForm").addEventListener("submit", function (event) {
      event.preventDefault();
      var q = $("spotifySearch").value.trim();
      if (!q) { feedback("Type a song, artist or playlist to search.", true); return; }
      window.open("https://open.spotify.com/search/" + encodeURIComponent(q), "_blank", "noopener");\n      feedback("Opened Spotify search. Choose a playlist there to start it; Next/Previous will then follow that playlist.");
    });
    // This script loads before app-config.js; wait for its shared storage binding.
    (function boot() { try { void store; check(); } catch (e) { setTimeout(boot, 50); } })();
  }
  J.spotifyBrowser = { check: check, control: control };
})(typeof window !== "undefined" ? window : globalThis);
