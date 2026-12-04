// Connection to Uplika (social publishing). Talks to Uplika's REST API with the user's own API key.
// The key is kept only in this browser and is only ever sent to Uplika's address below.
// Nothing here posts by itself: the app asks the user to approve every post (see app.js).
(function (root) {
  "use strict";
  var J = root.J = root.J || {};
  var BASE = "https://api.uplika.com/v1";
  // If the browser blocks calls straight to Uplika, the user can point this at their own relay (uplika-relay/worker.js).
  function base() {
    var r = J.uplika && J.uplika.relay ? String(J.uplika.relay).trim().replace(/\/+$/, "") : "";
    if (!r) return BASE;
    return /\/v1$/.test(r) ? r : r + "/v1";
  }

  function list(body) {
    if (Array.isArray(body)) return body;
    if (body && Array.isArray(body.data)) return body.data;
    if (body && Array.isArray(body.accounts)) return body.accounts;
    return [];
  }
  function normalizeAccounts(body) {
    return list(body).filter(function (a) { return a && a.id; }).map(function (a) {
      return { id: String(a.id), platform: String(a.platform || "?"), handle: String(a.handle || a.name || ""), status: String(a.status || "active"), health: a.health ? String(a.health) : "" };
    });
  }
  // Turn a failed request into a sentence a person can act on.
  function explain(status, body) {
    var code = body && (body.code || (body.error && body.error.code) || (typeof body.error === "string" ? body.error : ""));
    var msg = body && (body.message || (body.error && body.error.message));
    if (code === "window_closed") return "The 24-hour window is closed: Instagram only lets a business message someone within 24 hours of their last message. Wait for them to write again.";
    if (code === "thread_owned_elsewhere") return "Another app (or the Instagram inbox) controls this conversation, so Uplika cannot send. Reply from there.";
    if (code === "dm_access_disabled") return "Message access for connected tools is turned off in the Instagram app (Settings > Messages and story replies > Message controls > Connected tools).";
    if (status === 403 && /scope|permission|forbidden/i.test(String(msg || code))) return "This API key is not allowed to read or send messages. Create a key that includes messaging access in the Uplika dashboard (or ask Uplika support to add it).";
    if (status === 401 || status === 403) return "Uplika rejected the API key. Check it in Settings (create a new one under API Keys in the Uplika dashboard).";
    if (code === "reconsent_required") return "That channel needs to be reconnected at https://uplika.com/dashboard/connections.";
    if (status === 429) return "Uplika says slow down (rate limit). Try again in a minute.";
    return "Uplika error " + status + (code ? " (" + code + ")" : "") + (msg ? ": " + msg : "") + ".";
  }
  async function call(key, method, path, payload) {
    if (!key) throw new Error("No Uplika API key. Add one in Settings.");
    var res;
    try {
      res = await fetch(base() + path, {
        method: method,
        headers: Object.assign({ authorization: "Bearer " + key }, payload ? { "content-type": "application/json" } : {}),
        body: payload ? JSON.stringify(payload) : undefined
      });
    } catch (e) {
      throw new Error(J.uplika.relay ? "Could not reach your Uplika relay. Check the relay address in Settings. " + e.message : "The browser blocked the call to Uplika (CORS) or you are offline. Set up the free relay in uplika-relay/ and paste its address in Settings. " + e.message);
    }
    var body = null; try { body = await res.json(); } catch (e) { /* empty or non-JSON body */ }
    if (!res.ok) throw new Error(explain(res.status, body));
    return body;
  }

  // ---- inbox (docs: uplika.com/en/docs/inbox). Message fields are read defensively because the page does not list them. ----
  function msgText(m) { return String((m && (m.text || m.body || m.content || (m.message && m.message.text))) || "").trim(); }
  function msgFromThem(m) {
    if (!m) return false;
    if (m.fromMe === true || m.isFromMe === true || m.outbound === true) return false;
    if (m.fromMe === false || m.isFromMe === false || m.inbound === true || m.outbound === false) return true;
    var d = String(m.direction || m.role || m.sender || m.from || m.author || "").toLowerCase();
    if (/(out|business|page|agent|self|account|assistant|brand|me\b)/.test(d)) return false;
    return /(in|contact|user|customer|them|recipient|lead)/.test(d);
  }
  // The newest message the other person wrote: { id, text, at } or null.
  function incoming(conv) {
    var ms = conv && Array.isArray(conv.messages) ? conv.messages : [], last = null;
    for (var i = 0; i < ms.length; i++) if (msgFromThem(ms[i]) && msgText(ms[i])) last = ms[i];
    return last ? { id: String(last.id || last.mid || last.createdAt || msgText(last).slice(0, 30)), text: msgText(last), at: last.createdAt || last.sentAt || last.at || "" } : null;
  }
  function contactHandle(conv) {
    var c = (conv && (conv.contact || conv.participant || conv.user)) || {};
    return String(c.username || c.handle || c.instagram || c.igUsername || conv.username || conv.handle || "").toLowerCase().replace(/^@/, "");
  }
  function windowOpen(conv) { return conv && conv.window ? conv.window.open !== false : true; }
  async function conversations(key, q) {
    var body = await call(key, "GET", "/conversations?" + (q || "kind=dm&unanswered=1&limit=50"));
    return list(body).filter(function (c) { return c && c.id; });
  }
  async function conversation(key, id) { var b = await call(key, "GET", "/conversations/" + encodeURIComponent(id)); return b && b.data ? b.data : b; }
  async function sendMessage(key, id, text) { return call(key, "POST", "/conversations/" + encodeURIComponent(id) + "/messages", { text: String(text) }); }
  async function accounts(key) { return normalizeAccounts(await call(key, "GET", "/accounts")); }
  async function publish(key, content, accountIds) { return call(key, "POST", "/posts", { content: content, accountIds: accountIds }); }

  var VIDEO_TYPES = { mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm" };
  function videoType(name) { var m = /\.([a-z0-9]+)$/i.exec(String(name || "")); return m ? (VIDEO_TYPES[m[1].toLowerCase()] || "") : ""; }
  function baseName(p) { return String(p || "").replace(/\\/g, "/").split("/").pop(); }
  // Video post: presign -> the desktop agent PUTs the file -> complete -> post with the media id.
  // putFile(uploadUrl, contentType) is supplied by the page (it asks the desktop agent, since a browser can't read the file).
  async function publishVideo(key, o) {
    var type = videoType(o.fileName);
    if (!type) throw new Error("Only .mp4, .mov or .webm videos can be posted.");
    if (!o.bytes) throw new Error("The video file looks empty.");
    var pre = await call(key, "POST", "/media/presign", { fileName: baseName(o.fileName), contentType: type, bytes: o.bytes });
    if (!pre || !pre.id || !pre.uploadUrl) throw new Error("Uplika did not give an upload address.");
    await o.putFile(pre.uploadUrl, type);
    await call(key, "POST", "/media/" + encodeURIComponent(pre.id) + "/complete", {});
    var body = { content: o.content || "", accountIds: o.accountIds, mediaIds: [pre.id] };
    var yt = (o.platforms || []).indexOf("youtube") >= 0;
    if (yt) body.options = { youtube: { title: String(o.title || o.content || "Video").slice(0, 100) } };
    return call(key, "POST", "/posts", body);
  }

  // Which accounts the user meant: ids, platform names or handles. No names given = every active account.
  function resolve(all, wanted) {
    var active = all.filter(function (a) { return a.status === "active" && (!a.health || a.health === "ok" || a.health === "expiring"); });
    if (!wanted || !wanted.length) return active;
    var w = wanted.map(function (x) { return String(x).toLowerCase().replace(/^@/, ""); });
    return active.filter(function (a) { return w.indexOf(a.id.toLowerCase()) >= 0 || w.indexOf(a.platform.toLowerCase()) >= 0 || w.indexOf(a.handle.toLowerCase().replace(/^@/, "")) >= 0; });
  }

  J.uplika = { incoming: incoming, contactHandle: contactHandle, windowOpen: windowOpen, conversations: conversations, conversation: conversation, sendMessage: sendMessage, BASE: BASE, relay: "", base: base, normalizeAccounts: normalizeAccounts, explain: explain, resolve: resolve, accounts: accounts, publish: publish, publishVideo: publishVideo, videoType: videoType };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
