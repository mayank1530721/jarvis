// The animated core, speech out and the microphone.
// The app-*.js files form one program: they share a scope and load in the order listed in index.html.
"use strict";
  // ---------- the core: shows what the active agent is doing ----------
  const ORB = { idle: "Standing by", listening: "Listening", thinking: "Thinking", speaking: "Speaking" };
  const cur = { c: [...agent("jarvis").states.idle.c], spin: .12, hz: .35, amp: .035, jit: 0 };
  let target = agent("jarvis").states.idle;
  function setState(s) {
    S.state = s;
    target = agent().states[s] || agent().states.idle;
    document.body.dataset.state = s;
    $("orbLabel").textContent = agent().orbLabel + " · " + (ORB[s] || "");
    $("hudMode").textContent = s.toUpperCase();
  }
  const cv = $("sphere"), ctx = cv.getContext("2d");
  let W = 0, H = 0;
  function resizeCanvas() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    cv.width = Math.max(1, Math.round(W * dpr)); cv.height = Math.max(1, Math.round(H * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  if ("ResizeObserver" in window) new ResizeObserver(resizeCanvas).observe(cv);
  window.addEventListener("resize", resizeCanvas);
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    const k = Math.min(1, dt * 4), m = reduce ? .15 : 1;
    for (let i = 0; i < 3; i++) cur.c[i] += (target.c[i] - cur.c[i]) * k;
    cur.spin += (target.spin - cur.spin) * k; cur.hz += (target.hz - cur.hz) * k;
    cur.amp += (target.amp - cur.amp) * k; cur.jit += (target.jit - cur.jit) * k;
    ctx.clearRect(0, 0, W, H);
    (talk && J.cores.strands ? J.cores.strands : J.cores[agent().core]).draw(ctx, W, H, now / 1000, dt, cur, m);
    requestAnimationFrame(frame);
  }

  // ---------- acted feelings ----------
  // A cue is something that really happens on screen (the core flickers, warms, pulses, dims), never words that are read out.
  J.react = function (cues, id) {
    if (!cues || !cues.length) return;
    cues.forEach(function (c) { document.body.classList.add("fx-" + c); setTimeout(function () { document.body.classList.remove("fx-" + c); }, c === "flicker" ? 900 : 2200); });
  };

  // ---------- speech ----------
  // Speak as a given agent. Resolves when the line has been spoken (immediately when voice is off).
  function say(text, id, maxMs) {
    try { J.react(J.cueScan(text), id); } catch (e) {}
    if (!S.speakOn) return Promise.resolve();
    return J.speak(text, id, {
      onStart: () => { S.speaking = true; setState("speaking"); },
      onEnd: wasCurrent => { if (wasCurrent !== false) { S.speaking = false; setState(S.busy ? "thinking" : "idle"); } }
    }, maxMs || 12000);
  }
  function paintSpeakBtn() {
    $("speakBtn").textContent = "Voice: " + (S.speakOn ? "on" : "off");
    $("speakBtn").classList.toggle("on", S.speakOn);
    renderVitals();
  }
  $("speakBtn").onclick = () => {
    S.speakOn = !S.speakOn; store.set("jarvis.speak", S.speakOn); paintSpeakBtn();
    if (!S.speakOn) { J.stopSpeaking(); S.speaking = false; setState(S.busy ? "thinking" : "idle"); }
  };

  // Mic: one question at a time. Talk: hands-free voice chat, which listens, sends, speaks the reply, then listens again.
  let rec = null, talk = false, talkFails = 0;
  const STOP_TALK = /^\s*(stop|stop listening|stop talking|end (the )?(voice )?chat|that'?s all|goodbye|bye)\W*$/i;
  function paintTalk() {
    const b = $("talkBtn"); b.classList.toggle("on", talk); b.textContent = talk ? "Talking" : "Talk";
    b.setAttribute("aria-pressed", talk ? "true" : "false"); document.body.classList.toggle("talking", talk);
  }
  function setTalk(on, why) {
    talk = !!on; talkFails = 0; paintTalk();
    if (talk) { if (!S.speakOn) { S.speakOn = true; store.set("jarvis.speak", true); paintSpeakBtn(); } add("sys", "Voice chat is on. Just talk; say \"stop\" or press Talk to end it."); }
    else { if (rec) { try { rec.abort(); } catch (e) { /* already stopped */ } } if (why) add("sys", why); }
  }
  function startListening() {
    if (!SR || rec || S.switching) return;
    J.stopSpeaking();
    let heard = false;
    const r = rec = new SR();
    r.lang = navigator.language || "en-IN";
    r.interimResults = false;
    r.onstart = () => { $("micBtn").classList.add("rec"); setState("listening"); };
    r.onend = () => { $("micBtn").classList.remove("rec"); if (rec === r) rec = null; if (talk && !heard) talkFails++; if (!S.busy && !S.speaking) setState("idle"); };
    r.onerror = e => {
      if (e.error === "no-speech" || e.error === "aborted") return;   // quiet room: just listen again
      if (e.error === "not-allowed" || e.error === "service-not-allowed") { add("sys", "The browser blocked the microphone. Allow it in the address bar, then try again."); if (talk) setTalk(false); return; }
      add("sys", "Mic error: " + e.error);
    };
    r.onresult = e => {
      const t = e.results[0][0].transcript; heard = true; talkFails = 0;
      if (talk && STOP_TALK.test(t)) { setTalk(false, "Voice chat ended."); return; }
      S.speakOn = true; store.set("jarvis.speak", true); paintSpeakBtn();   // talk to it, it talks back
      send(t);
    };
    try { r.start(); } catch (e) { rec = null; }
  }
  $("micBtn").onclick = () => {
    if (!SR) { add("sys", "Voice input needs Chrome or Edge."); return; }
    if (rec) { rec.stop(); return; }
    startListening();
  };
  $("talkBtn").onclick = () => {
    if (!SR) { add("sys", "Voice chat needs Chrome or Edge."); return; }
    setTalk(!talk);
  };
  // The loop: only listen when nothing else is going on, so it never hears its own voice.
  setInterval(() => {
    if (!talk) return;
    if (talkFails >= 6) { setTalk(false, "Voice chat stopped because nothing was heard for a while. Press Talk to start again."); return; }
    if (rec || S.busy || S.speaking || S.switching || document.querySelector("dialog[open]")) return;
    startListening();
  }, 600);

