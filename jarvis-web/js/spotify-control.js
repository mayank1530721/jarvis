// Spotify's official embeddable player for the browser-based JARVIS dashboard.
// No Web API, OAuth, Premium upgrade, Desktop Agent or companion extension is required.
(function (root) {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var panel = $("spotifyPanel");
  if (!panel) return;

  function feedback(message, bad) {
    var out = $("spotifyFeedback");
    if (!out) return;
    out.textContent = message;
    out.dataset.state = bad ? "error" : "ok";
  }
  function openSpotify(url) {
    window.open(url, "_blank", "noopener,noreferrer");
  }
  function spotifyEmbedUrl(raw) {
    var value = String(raw || "").trim();
    var match = value.match(/^spotify:(playlist|album|track|artist|show|episode):([A-Za-z0-9]+)$/);
    if (match) return "https://open.spotify.com/embed/" + match[1] + "/" + match[2] + "?utm_source=generator";
    var parsed;
    try { parsed = new URL(value); } catch (_) { throw new Error("Paste a valid Spotify share link."); }
    if (parsed.protocol !== "https:" || !/^(open\.)?spotify\.com$/i.test(parsed.hostname)) {
      throw new Error("Use a link copied from open.spotify.com.");
    }
    var parts = parsed.pathname.split("/").filter(Boolean);
    if (parts[0] === "intl-en" || parts[0] === "intl-in" || /^intl-[a-z]{2}$/i.test(parts[0])) parts.shift();
    var allowed = ["playlist", "album", "track", "artist", "show", "episode"];
    if (parts.length < 2 || allowed.indexOf(parts[0]) < 0 || !/^[A-Za-z0-9]+$/.test(parts[1])) {
      throw new Error("That link type cannot be embedded. Try a playlist, album, track, artist, show or episode link.");
    }
    return "https://open.spotify.com/embed/" + parts[0] + "/" + parts[1] + "?utm_source=generator";
  }
  function loadEmbed(raw) {
    var url = spotifyEmbedUrl(raw);
    var frame = $("spotifyEmbed");
    frame.src = url;
    frame.hidden = false;
    $("spotifyEmbedEmpty").hidden = true;
    $("spotifyStatus").textContent = "PLAYER LOADED";
    $("spotifyStatus").dataset.state = "ready";
    feedback("Spotify player loaded. Press Play in the embedded player; playback and account availability are controlled by Spotify.");
  }

  panel.querySelectorAll("[data-spotify-open]").forEach(function (button) {
    button.addEventListener("click", function () { openSpotify(button.dataset.spotifyOpen); });
  });
  $("spotifySearchForm").addEventListener("submit", function (event) {
    event.preventDefault();
    var query = $("spotifySearch").value.trim();
    if (!query) { feedback("Type something to search on Spotify.", true); return; }
    openSpotify("https://open.spotify.com/search/" + encodeURIComponent(query));
    feedback("Spotify search opened in a new tab. Copy a playlist, album or track link and paste it here to load the player.");
  });
  $("spotifyLinkForm").addEventListener("submit", function (event) {
    event.preventDefault();
    try { loadEmbed($("spotifyLink").value); }
    catch (error) { feedback(error.message || "Could not load that Spotify link.", true); }
  });
  $("spotifyLink").addEventListener("paste", function () {
    window.setTimeout(function () {
      var value = $("spotifyLink").value.trim();
      if (/^https:\/\/open\.spotify\.com\//i.test(value)) {
        try { loadEmbed(value); } catch (_) {}
      }
    }, 0);
  });

  root.J = root.J || {};
  root.J.spotifyBrowser = { load: loadEmbed };
})(typeof window !== "undefined" ? window : globalThis);
