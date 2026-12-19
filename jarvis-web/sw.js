// Keeps the Jarvis page available offline.
// Online: always fetch the newest file and refresh the saved copy. Offline: use the saved copy.
const CACHE = "jarvis-page-v133";
const SHELL = [
  "./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./css/theme.css", "./css/app.css", "./css/polish.css", "./css/premium.css",
  "./js/util.js", "./js/agents.js", "./js/intent.js", "./js/council.js", "./js/uplika.js", "./js/github.js", "./js/history.js", "./js/memo.js", "./js/photos.js", "./js/sitecheck.js", "./js/outreach.js", "./js/leads.js", "./js/daily.js", "./js/music.js", "./js/cloudrender.js", "./js/shorts.js", "./js/storyforge.js", "./js/shotspec.js", "./js/variety.js", "./js/gmail.js", "./js/calendar.js", "./js/mp4.js", "./js/world3d.js", "./js/scenes.js", "./js/nfc.js", "./js/offer.js", "./js/hands.js", "./js/research.js", "./js/memory.js", "./js/tasks.js", "./js/mission.js", "./js/rulebooks.js", "./js/build.js", "./js/lively.js", "./js/feedback.js", "./js/vault.js", "./js/voice.js", "./js/model.js", "./js/cores.js", "./js/app-config.js", "./js/app-state.js", "./js/app-chat-ui.js", "./js/app-panels.js", "./js/app-tasks.js", "./js/app-leads.js", "./js/app-calendar.js", "./js/app-gmail.js", "./js/app-gcal.js", "./js/app-shorts.js", "./js/app-progress.js", "./js/app-core.js", "./js/app-tools.js", "./js/app-memory-missions.js", "./js/app-prompts.js", "./js/app-switching.js", "./js/app-send.js", "./js/app-memo.js", "./js/app-settings.js", "./js/app-dialogs.js", "./js/app.js"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;  // never touch API calls
  e.respondWith(
    fetch(req, { cache: "no-cache" })   // always ask the server whether the file changed (GitHub Pages otherwise lets browsers reuse files for 10 minutes)
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }   // never save an error page
        return res;
      })
      .catch(() => caches.match(req).then(hit => hit || caches.match("./index.html")))
  );
});
