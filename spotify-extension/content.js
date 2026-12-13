(() => {
  if (window.__jarvisSpotifyCompanion) return;
  window.__jarvisSpotifyCompanion = true;
  const clean = s => String(s || "").replace(/\\s+/g, " ").trim();
  const playlistLinks = () => {
    const seen = new Set(), out = [];
    document.querySelectorAll('a[href*="/playlist/"]').forEach(a => {
      const href = a.href.split("?")[0], name = clean(a.innerText || a.getAttribute("aria-label") || a.title);
      if (!name || !href || seen.has(href)) return;
      seen.add(href); out.push({name, href});
    });
    return out.slice(0, 60);
  };
  const buttons = () => Array.from(document.querySelectorAll('button,[role="button"]'));
  const clickButton = regex => {
    const b = buttons().find(x => regex.test(clean(x.getAttribute("aria-label") || x.getAttribute("data-testid") || x.innerText)));
    if (!b) return false; b.click(); return true;
  };
  const readTrack = () => {
    const title = document.querySelector('[data-testid="context-item-link"],[data-testid="nowplaying-track-link"]');
    const artist = document.querySelector('[data-testid="context-item-info-artist"],[data-testid="nowplaying-artist"]');
    return {track:clean(title?.textContent),artist:clean(artist?.textContent)};
  };
  chrome.runtime.onMessage.addListener((msg, sender, respond) => {
    (async()=>{
      if(msg?.type==="JARVIS_SCAN") return {...readTrack(),playlists:playlistLinks()};
      if(msg?.type==="JARVIS_MEDIA"){
        const map={play_pause:/play pause|pause|play/i,next:/next/i,previous:/previous/i};
        const ok=clickButton(map[msg.action]||/$a/);
        if(!ok) throw new Error("Spotify control not found. Make sure a playlist is open and playing.");
        return {ok:true};
      }
      if(msg?.type==="JARVIS_PLAYLIST"){
        const link=playlistLinks().find(x=>x.href===msg.href);
        if(!link) throw new Error("Playlist link is no longer visible. Refresh the list.");
        const a=Array.from(document.querySelectorAll('a[href*="/playlist/"]')).find(x=>x.href.split("?")[0]===msg.href);
        if(!a) throw new Error("Could not locate that playlist in the Spotify page.");
        a.click();
        await new Promise(r=>setTimeout(r,1400));
        const play=buttons().find(x=>/play/i.test(clean(x.getAttribute("aria-label")||x.innerText)) && !/shuffle|device|queue/i.test(clean(x.getAttribute("aria-label")||x.innerText)));
        if(play) play.click();
        return {ok:true,started:!!play};
      }
      throw new Error("Unsupported command.");
    })().then(res=>respond(res)).catch(err=>respond({error:err.message}));
    return true;
  });
})();