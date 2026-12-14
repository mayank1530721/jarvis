// Settings dialog, storage, backup/restore and the Black Vault controls.
// The app-*.js files form one program: they share a scope and load in the order listed in index.html.
"use strict";
  // ---------- settings ----------
  let draft = {}, draftAgent = "jarvis";
  const onlineAgents = () => J.AGENT_ORDER.filter(id => agent(id).status === "online");
  function refreshVoiceOptions() {
    const select = $("sVoice");
    if (!("speechSynthesis" in window)) { select.innerHTML = ""; select.add(new Option("This browser has no speech", "")); return; }
    const voices = J.voices(), keep = draft[draftAgent] ? draft[draftAgent].voiceURI : "";
    select.innerHTML = "";
    if (!voices.length) { select.add(new Option("No system voices found", "")); return; }
    select.add(new Option("Automatic · best matching voice", ""));
    for (const v of J.voice.orderVoices(voices, agent(draftAgent).voice))
      select.add(new Option(v.name + " · " + v.lang + (agent(draftAgent).voice.gender === "female" ? (J.voice.isFemale(v.name) ? "  (female voice)" : "  (not female)") : (J.voice.isMale(v.name) ? "  (male voice)" : "  (not male voice)")) + (v.default ? " · default" : ""), v.voiceURI));
    select.value = voices.some(v => v.voiceURI === keep) ? keep : "";
  }
  function paintVoiceValues() {
    $("sRateValue").textContent = Number($("sRate").value).toFixed(2) + "×";
    $("sPitchValue").textContent = Number($("sPitch").value).toFixed(2);
  }
  function formToDraft() {
    draft[draftAgent] = { provider: $("aProvider").value, model: $("aModel").value, base: $("aBase").value, key: $("aKey").value, persona: $("sPersona").value, voiceURI: $("sVoice").value, rate: Number($("sRate").value), pitch: Number($("sPitch").value) };
  }
  function draftToForm() {
    const d = draft[draftAgent], a = agent(draftAgent);
    $("sPersonaLabel").textContent = a.name + " personality";
    $("sVoiceHeading").textContent = a.name + " VOICE";
    $("aProvider").value = d.provider || "shared";
    $("aModel").value = d.model; $("aBase").value = d.base; $("aKey").value = d.key;
    const usingGroq = $("aProvider").value === "groq", usingOllama = $("aProvider").value === "ollama";
    $("aModel").placeholder = usingGroq ? "default llama-3.3-70b-versatile; for coding try openai/gpt-oss-120b" : "e.g. qwen2.5-coder:32b";
    if (usingGroq) $("aModel").setAttribute("list", "groqModels"); else $("aModel").removeAttribute("list");
    $("aBase").disabled = usingGroq || usingOllama; $("aKey").disabled = usingGroq || usingOllama; if (usingOllama) $("aModel").placeholder = "leave blank to use the Ollama model above";
    $("sPersona").value = d.persona; $("sRate").value = d.rate; $("sPitch").value = d.pitch;
    refreshVoiceOptions(); paintVoiceValues();
    for (const b of $("sAgentPick").children) b.classList.toggle("on", b.dataset.id === draftAgent);
  }
  // ---------- storage info, backup and restore ----------
  $("sTestUplika").onclick = async () => {
    const out = $("sTestUplikaOut"), key = $("sUplika").value.trim(), relay = $("sRelay").value.trim(), keep = J.uplika.relay;
    if (!key) { out.textContent = "Paste your Uplika API key above first."; return; }
    out.textContent = "Testing..."; J.uplika.relay = relay;
    try {
      const a = await J.uplika.accounts(key);
      out.textContent = "OK. " + (relay ? "Relay works. " : "Direct call works (no relay needed). ") + (a.length ? a.length + " channel(s): " + a.map(x => x.platform + (x.handle ? " " + x.handle : "")).join(", ") : "No channels are connected in Uplika yet.");
    } catch (e) {
      const m = String(e.message || e);
      out.textContent = "Problem: " + m + (!relay && /CORS|blocked/i.test(m) ? "\nPaste your relay address (the https://....workers.dev link of your Cloudflare worker) in the box above, then test again." : relay && /reach|failed to fetch|network/i.test(m) ? "\nCheck the worker address, and that its ALLOWED_ORIGIN line matches the address you opened Jarvis from (" + location.origin + ")." : "");
    } finally { J.uplika.relay = keep; }
  };
  $("sTestGh").onclick = async () => {
    const out = $("sTestGhOut"), tok = $("sGithub").value.trim();
    if (!tok) { out.textContent = "Paste a token above first."; return; }
    out.textContent = "Testing...";
    try { const r = await J.github.check(tok, ""); out.textContent = (r.ok ? "OK. " : "Problem. ") + r.text; }
    catch (e) { out.textContent = "Test failed: " + e.message; }
  };
  const SECRET_KEYS = /^jarvis\.(cfg|groqKey|googleClient|uplika|uplikaRelay|github|agentToken|agentBase|agentprefs)$/;
  async function renderStorageInfo() {
    let t = J.kv.mode() === "indexeddb" ? "Stored in this browser's database (IndexedDB)." : "Stored in the browser's small localStorage (about 5 MB); IndexedDB isn't available here.";
    try {
      if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); t += " Using " + (e.usage / 1048576).toFixed(1) + " MB of about " + Math.round(e.quota / 1048576) + " MB."; }
      if (navigator.storage && navigator.storage.persisted) t += (await navigator.storage.persisted()) ? " Marked permanent." : " Not marked permanent: the browser may clear it if your disk runs low, so make a backup now and then.";
    } catch (e) { /* the numbers are only a nicety */ }
    $("storageInfo").textContent = t;
  }
  $("backupBtn").onclick = () => {
    const items = {}; J.kv.keys().filter(k => /^jarvis\./.test(k) && !SECRET_KEYS.test(k)).forEach(k => { items[k] = J.kv.getItem(k); });
    const blob = new Blob([JSON.stringify({ app: "jarvis", version: 1, date: new Date().toISOString(), items })], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "jarvis-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    $("storageInfo").textContent = "Backup downloaded: " + Object.keys(items).length + " items. The Black Vault inside is still encrypted.";
  };
  $("restoreBtn").onclick = () => $("restoreFile").click();
  $("restoreFile").onchange = async () => {
    const f = $("restoreFile").files[0]; $("restoreFile").value = ""; if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (!d || d.app !== "jarvis" || !d.items || typeof d.items !== "object") throw new Error("That file is not a JARVIS backup.");
      const keys = Object.keys(d.items).filter(k => /^jarvis\./.test(k) && !SECRET_KEYS.test(k) && typeof d.items[k] === "string");
      if (!keys.length) throw new Error("The backup has nothing to restore.");
      if (!window.confirm("Restore " + keys.length + " items from this backup? They replace the matching data in this browser (your API keys are kept).")) return;
      for (const k of keys) await J.kv.setAsync(k, d.items[k]);
      $("storageInfo").textContent = "Restored. Reloading…"; setTimeout(() => location.reload(), 600);
    } catch (e) { $("storageInfo").textContent = "Restore failed: " + e.message; }
  };
  window.addEventListener("jarvis-storage-error", e => { add("sys", "Could not save to this browser's storage: " + ((e.detail) || "unknown error") + ". Make a backup from Settings."); });
  $("setBtn").onclick = () => {
    const c = cfg();
    $("sKey").value = c.key; $("sGroq").value = store.get("jarvis.groqKey", ""); $("sOllamaModel").value = store.get("jarvis.ollamaModel", ""); $("sOllamaAll").checked = !!store.get("jarvis.ollamaAll", false); $("sGoogleClient").value = store.get("jarvis.googleClient", ""); $("sOllamaFree").checked = store.get("jarvis.ollamaFree", true) !== false; $("sOr").value = store.get("jarvis.orKey", ""); $("sMistral").value = store.get("jarvis.mistralKey", ""); $("sChime").checked = chimeOn(); $("sModel").value = c.model; $("sBase").value = c.base; $("sFallbacks").value = c.fallbacks; $("sName").value = c.name; $("sUplika").value = uplikaKey(); $("sGithub").value = ghToken(); $("sAgentToken").value = handsToken(); $("sAgentBase").value = String(store.get("jarvis.agentBase", "") || ""); $("sRelay").value = J.uplika.relay;
    draft = {}; draftAgent = agent().status === "online" ? S.agent : "jarvis";
    for (const id of onlineAgents()) { const p = J.prefs.get(id); draft[id] = { provider: p.provider || "shared", model: p.model, base: p.base, key: p.key, persona: p.persona, voiceURI: p.voice.voiceURI, rate: p.voice.rate, pitch: p.voice.pitch }; }
    const pick = $("sAgentPick"); pick.innerHTML = "";
    for (const id of onlineAgents()) {
      const b = el("button", "", agent(id).name); b.type = "button"; b.dataset.id = id;
      b.onclick = () => { formToDraft(); draftAgent = id; draftToForm(); };
      pick.append(b);
    }
    draftToForm();
    renderStorageInfo(); $("settings").showModal();
  };
  $("sCancel").onclick = () => $("settings").close();
  $("sRate").oninput = paintVoiceValues; $("sPitch").oninput = paintVoiceValues;
  $("sPreview").onclick = () => {
    S.speakOn = true; store.set("jarvis.speak", true); paintSpeakBtn();
    J.speak(agent(draftAgent).voice.sample, draftAgent, {}, 12000,
      { voiceURI: $("sVoice").value, rate: Number($("sRate").value), pitch: Number($("sPitch").value) });
  };
  $("sOllamaTest").onclick = async () => {
    const msg = $("sOllamaMsg"); msg.textContent = "Testing...";
    const want = $("sOllamaModel").value.trim() || "qwen2.5:1.5b", r = await J.model.testKey("http://localhost:11434/v1", "ollama", want);
    msg.textContent = r.ok ? (r.models && r.models.length && r.models.indexOf(want) < 0 ? "Ollama is running, but \"" + want + "\" is not downloaded. Run: ollama pull " + want : "Ollama is running" + (r.models && r.models.length ? " with " + r.models.join(", ") : "") + ".") : "Could not reach Ollama. Open Ollama, run: setx OLLAMA_ORIGINS \"*\" then restart it. Use Chrome or Edge.";
  };
  $("aProvider").onchange = () => { formToDraft(); draftToForm(); };
  $("sGroqTest").onclick = async () => {
    const msg = $("sGroqMsg"); msg.textContent = "Testing...";
    const key = $("sGroq").value.trim();
    const r = await refreshGroqModels(key) || { ok: false, message: "No key is saved. Paste it in the field above first." };
    const use = r.ok ? (r.models || []).filter(x => !GROQ_NOT_CHAT.test(x)) : [];
    const pick = use.length ? (GROQ_PREFER.find(x => use.includes(x)) || use[0]) : "";
    msg.textContent = r.ok ? ("OK: the key works. Jarvis will use the model " + (pick || "(none found)") + (use.length ? ", picked from the " + use.length + " chat models on your account." : ". Your account shows no chat models, which is unusual.") + (key && !/^gsk_/.test(key) ? " (Groq keys normally start with gsk_, so double-check this is the right one.)" : "")) : ("Problem: " + r.message);
    msg.style.color = r.ok ? "#5dffb0" : "#ff8a8a";
  };
  $("sOrTest").onclick = async () => {
    const msg = $("sOrMsg"); msg.textContent = "Testing...";
    const r = await refreshOrModels($("sOr").value.trim());
    msg.textContent = r.message; msg.style.color = r.ok ? "#5dffb0" : "#ff8a8a";
  };
  $("sMistralTest").onclick = async () => {
    const msg = $("sMistralMsg"); msg.textContent = "Testing...";
    const r = await J.model.testKey(MISTRAL_BASE, $("sMistral").value.trim(), "");
    msg.textContent = r.ok ? "OK: the key works." : (r.message || "That key did not work."); msg.style.color = r.ok ? "#5dffb0" : "#ff8a8a";
  };
  $("sSave").onclick = () => {
    store.set("jarvis.mistralKey", $("sMistral").value.trim());
    store.set("jarvis.orKey", $("sOr").value.trim());
    if ($("sOr").value.trim()) refreshOrModels($("sOr").value.trim()).catch(() => {});
    store.set("jarvis.groqKey", $("sGroq").value.trim()); store.set("jarvis.ollamaModel", $("sOllamaModel").value.trim()); store.set("jarvis.ollamaAll", $("sOllamaAll").checked); store.set("jarvis.googleClient", $("sGoogleClient").value.trim()); store.set("jarvis.ollamaFree", $("sOllamaFree").checked);
    if ($("sGroq").value.trim()) refreshGroqModels($("sGroq").value.trim()).then(() => renderVitals()).catch(() => {});
    store.set("jarvis.chime", $("sChime").checked);
    store.set("jarvis.uplika", $("sUplika").value.trim());
    store.set("jarvis.github", $("sGithub").value.trim());
    store.set("jarvis.agentToken", $("sAgentToken").value.trim());
    store.set("jarvis.agentBase", $("sAgentBase").value.trim());
    J.uplika.relay = $("sRelay").value.trim(); store.set("jarvis.uplikaRelay", J.uplika.relay);
    store.set("jarvis.cfg", {
      key: $("sKey").value.trim(), model: $("sModel").value.trim() || DEFAULTS.model,
      base: $("sBase").value.trim() || DEFAULTS.base, fallbacks: $("sFallbacks").value.trim(), name: $("sName").value.trim()
    });
    formToDraft();
    for (const id of onlineAgents()) {
      const d = draft[id];
      J.prefs.save(id, { persona: d.persona, provider: d.provider, model: d.model, base: d.base, key: d.key, voice: { voiceURI: d.voiceURI, rate: d.rate, pitch: d.pitch } });
    }
    $("settings").close();
    add("sys", "Settings saved.");
    renderVitals();
  };
  if ("speechSynthesis" in window) speechSynthesis.onvoiceschanged = () => { if ($("settings").open) refreshVoiceOptions(); };

  // BLACK VAULT private session controls. Private chat is session-only and has no tools or agent handoffs.
  function showVault() {
    const exists=J.vault.exists(); $("vaultSetup").hidden=exists; $("vaultUnlock").hidden=!exists; $("vaultContent").hidden=!J.vault.isUnlocked();
    if(J.vault.isUnlocked()){const ro=J.vault.mode()==="review";$("vaultStatus").textContent=ro?"REVIEW ONLY · read-only":S.privateChat?"PRIVATE CHAT ACTIVE · use End private chat in the header to save a summary":"PRIVATE ACCESS UNLOCKED";$("vaultNotes").value=J.vault.getNotes().join("\n");$("vaultNotes").readOnly=ro;$("vaultSave").hidden=ro;$("vaultChat").hidden=ro||S.privateChat;}
    renderVaultChats(); $("vaultDlg").showModal();
  }
  $("vaultBtn").onclick=showVault;
  $("vaultCreate").onclick=async()=>{
    const button=$("vaultCreate"),status=$("vaultStatus");
    if(button.disabled)return;
    button.disabled=true;button.textContent="Creating…";status.textContent="Starting secure vault creation…";
    try{
      await J.vault.setup($("vaultNewPass").value,$("vaultReviewNew").value,message=>{status.textContent=message;});
      $("vaultNewPass").value="";$("vaultReviewNew").value="";
      $("vaultSetup").hidden=true;$("vaultUnlock").hidden=true;$("vaultContent").hidden=false;
      $("vaultNotes").value="";$("vaultNotes").readOnly=false;$("vaultSave").hidden=false;$("vaultChat").hidden=false;
      status.textContent="VAULT CREATED · encrypted and verified in this browser.";
    }catch(e){status.textContent="Vault creation failed: "+(e&&e.message?e.message:String(e));}
    finally{button.disabled=false;button.textContent="Create encrypted vault";}
  };
  $("vaultUnlockBtn").onclick=async()=>{try{await J.vault.unlock($("vaultPass").value,"private");$("vaultPass").value="";$("vaultUnlock").hidden=true;$("vaultContent").hidden=false;$("vaultNotes").value=J.vault.getNotes().join("\n");$("vaultNotes").readOnly=false;$("vaultSave").hidden=false;$("vaultChat").hidden=false;$("vaultStatus").textContent="PRIVATE ACCESS · JARVIS and FRIDAY only";renderVaultChats();}catch(e){$("vaultStatus").textContent="Could not unlock: "+e.message;}};
  $("vaultReviewBtn").onclick=async()=>{try{await J.vault.unlock($("vaultReviewPass").value,"review");$("vaultReviewPass").value="";$("vaultUnlock").hidden=true;$("vaultContent").hidden=false;$("vaultNotes").value=J.vault.getNotes().join("\n");$("vaultNotes").readOnly=true;$("vaultSave").hidden=true;$("vaultChat").hidden=true;$("vaultStatus").textContent="REVIEW ONLY · editing and chat disabled";renderVaultChats();}catch(e){$("vaultStatus").textContent="Could not review: "+e.message;}};
  $("vaultSave").onclick=async()=>{try{await J.vault.save($("vaultNotes").value.split("\n").map(x=>x.trim()).filter(Boolean));$("vaultStatus").textContent="Saved · encrypted in this browser";}catch(e){$("vaultStatus").textContent=e.message;}};
  $("vaultChat").onclick=()=>{if(!J.vault.isUnlocked()||J.vault.mode()!=="private")return;if(!["jarvis","friday"].includes(S.agent)){$("vaultStatus").textContent="Switch to JARVIS or FRIDAY first.";return;}S.privateChat=true;S.privateHistory=[];S.privDone={};S.privSession=Date.now();$("privEnd").hidden=false;$("privSwitch").hidden=false;$("privSwitch").textContent="Switch to "+(S.agent==="jarvis"?"FRIDAY":"JARVIS");$("vaultDlg").close();$("log").innerHTML="";add("sys","BLACK VAULT PRIVATE SESSION · JARVIS and FRIDAY only · chat is not saved to normal history. Press End private chat to save a summary to the vault, or Lock the vault.");$("box").placeholder="Private conversation with "+agent().name+"...";};
  // Ending a private chat saves a short summary of it into the vault (encrypted like every other entry). The summary is written by the
  // same provider that ran the chat, with no backup provider, so the conversation is never sent anywhere it was not already going.
  async function summarizePrivateChat() {
    const ids = Object.keys(S.privHist).filter(id => S.privHist[id].some(m => m.role === "user"));
    if (!ids.length) return { skipped: "empty" };
    if (!J.vault.isUnlocked() || J.vault.mode() !== "private") return { error: "The vault is not unlocked for editing." };
    for (const id of ids) if (!cfgFor(id).key) return { error: agent(id).name + " has no API key set up." };
    let saved = 0;
    for (const id of ids) {
      if (S.privDone && S.privDone[id]) { saved++; continue; }   // already saved on an earlier try, don't double up
      const msg = await J.model.call({ cfg: cfgFor(id), system: J.vault.SUMMARY_PROMPT, tools: [], status: () => {},
        history: [{ role: "user", content: J.vault.transcript(S.privHist[id], cfg().name || "User", agent(id).name) }] });
      const text = J.vault.cleanSummary(msg.content);
      if (!text) continue;
      await J.vault.addNote(J.vault.summaryEntry(new Date(), agent(id).name, text));
      (S.privDone = S.privDone || {})[id] = true; saved++;
    }
    return saved ? { saved: true } : { skipped: "nothing" };
  }
  // Every private chat is kept in full (encrypted, in the vault). It is saved again after each reply, so closing the tab loses nothing.
  function privChatRecord(id) {
    S.privSession = S.privSession || Date.now();
    return { id: S.privSession + "-" + id, agent: agent(id).name, user: cfg().name || "User", date: new Date(S.privSession).toISOString(), messages: S.privHist[id] || [] };
  }
  async function saveAllPrivateChats() {
    if (!J.vault.isUnlocked() || J.vault.mode() !== "private") return;
    for (const id of Object.keys(S.privHist)) await J.vault.saveChat(privChatRecord(id));
  }
  function autosavePrivate(id) {
    saveAllPrivateChats().then(renderVaultChats).catch(e => { $("vaultStatus").textContent = "Chat not saved: " + e.message; add("sys", "Could not save this private chat to the vault: " + e.message); });
  }
  function renderVaultChats() {
    const box = $("vaultChats"), list = $("vaultChatList"), view = $("vaultChatView");
    const ok = J.vault.isUnlocked() && J.vault.mode() === "private"; box.hidden = !ok; if (!ok) return;   // the review-only password never sees chats
    const chats = J.vault.getChats().slice().sort((a, b) => b.date.localeCompare(a.date)), ro = J.vault.mode() === "review";
    list.innerHTML = ""; view.hidden = true;
    if (!chats.length) { list.textContent = "No private chats saved yet. Every private chat you have from now on is saved here automatically."; return; }
    for (const c of chats) {
      const row = document.createElement("div"); row.className = "vc-row";
      const b = document.createElement("button"); b.type = "button";
      b.textContent = J.vault.stamp(new Date(c.date)) + " · " + c.agent + " · " + c.messages.length + " messages";
      b.onclick = () => { view.hidden = false; view.textContent = c.messages.map(m => (m.role === "user" ? c.user : c.agent) + ": " + m.content).join("\n\n"); };
      row.appendChild(b);
      if (!ro) {
        const d = document.createElement("button"); d.type = "button"; d.className = "vc-del"; d.textContent = "Delete";
        d.onclick = async () => { if (!window.confirm("Delete this saved chat for good?")) return; try { await J.vault.deleteChat(c.id); renderVaultChats(); } catch (e) { $("vaultStatus").textContent = e.message; } };
        row.appendChild(d);
      }
      list.appendChild(row);
    }
  }
  let endingPrivate = false;
  async function finishPrivateChat(lockAfter) {
    if (!S.privateChat) return true;
    if (endingPrivate) return false;
    if (S.busy) { $("vaultStatus").textContent = "Wait for the reply to finish first."; add("sys", "Wait for the reply to finish first."); return false; }
    endingPrivate = true; S.busy = true; setState("thinking"); $("privEnd").disabled = true;
    $("vaultStatus").textContent = "Saving a summary of this private chat…";
    try {
      try { await saveAllPrivateChats(); } catch (e) {
        if (!window.confirm("Could not save this private chat to the vault: " + e.message + "\n\nOK = end the chat anyway and lose this conversation.\nCancel = keep chatting.")) { $("vaultStatus").textContent = "Chat not saved."; add("sys", "Chat not saved, so the private chat is still open."); return false; }
      }
      let r; try { r = await summarizePrivateChat(); } catch (e) { r = { error: e && e.message ? e.message : String(e) }; }
      if (r.error && !window.confirm("The chat itself is saved, but a summary could not be written: " + r.error + "\n\nOK = end the chat without a summary.\nCancel = keep chatting and try again.")) {
        $("vaultStatus").textContent = "Summary not saved."; add("sys", "Summary not saved, so the private chat is still open. Try End private chat again."); return false;
      }
      const note = r.error ? "Private chat ended without a summary. The full chat is saved in your Black Vault." : r.saved ? "Summary saved to your Black Vault (encrypted). The full chat is saved there too." : r.skipped === "empty" ? "Private chat ended. Nothing was said, so nothing was saved." : "Private chat ended. Nothing worth keeping, so no summary was added. The full chat is saved in your Black Vault.";
      S.privateChat = false; S.privateHistory = []; S.privDone = {}; S.privSession = 0; renderVaultChats(); $("privEnd").hidden = true; $("privSwitch").hidden = true;
      if (lockAfter) { J.vault.lock(); $("vaultPass").value = ""; $("vaultReviewPass").value = ""; $("vaultNotes").value = ""; if ($("vaultDlg").open) $("vaultDlg").close(); }
      renderHistory(); $("box").placeholder = agent().placeholder;
      add("sys", note + (lockAfter ? " Black Vault locked." : ""));
      return true;
    } finally { endingPrivate = false; S.busy = false; $("privEnd").disabled = false; if (!S.speaking) setState("idle"); }
  }
  $("privEnd").onclick = () => { finishPrivateChat(false); };
  // Private chat: flip between JARVIS and FRIDAY. Each keeps their own private conversation, nothing touches normal history.
  $("privSwitch").onclick = async () => {
    if (!S.privateChat || S.busy || S.switching || endingPrivate) return;
    const to = S.agent === "jarvis" ? "friday" : "jarvis";
    if (agent(to).status !== "online") { add("sys", agent(to).name + " is not online."); return; }
    S.switching = true; if (rec) rec.stop(); J.stopSpeaking(); S.speaking = false;
    S.agent = to; document.body.dataset.agent = to; setState("idle");
    renderAll();
    $("privSwitch").textContent = "Switch to " + (to === "jarvis" ? "FRIDAY" : "JARVIS");
    $("box").placeholder = "Private conversation with " + agent().name + "...";
    S.switching = false; $("box").focus();
  };
  window.addEventListener("beforeunload", e => { if (S.privateChat && Object.values(S.privHist).some(h => h.some(m => m.role === "user"))) { e.preventDefault(); e.returnValue = ""; } });
  $("vaultClose").onclick=()=>$("vaultDlg").close();
  $("vaultLock").onclick=async()=>{if(S.privateChat){await finishPrivateChat(true);return;}J.vault.lock();S.privateChat=false;S.privateHistory=[];$("privSwitch").hidden=true;$("vaultPass").value="";$("vaultReviewPass").value="";$("vaultNotes").value="";$("vaultChats").hidden=true;$("vaultDlg").close();renderHistory();$("box").placeholder=agent().placeholder;add("sys","Black Vault locked. Private session cleared.");};

