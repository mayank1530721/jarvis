// Chat bubbles: drawing messages, code blocks and the setup card.
// The app-*.js files form one program: they share a scope and load in the order listed in index.html.
"use strict";
  // ---------- chat bubbles ----------
  const log = $("log");
  log.setAttribute("aria-live", "polite");

  function copyText(text, btn) {
    const done = () => { const old = btn.textContent; btn.textContent = "Copied"; setTimeout(() => { btn.textContent = old; }, 1200); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => {});
    else { const ta = el("textarea"); ta.value = text; document.body.append(ta); ta.select(); try { document.execCommand("copy"); done(); } catch (e) {} ta.remove(); }
  }
  function appendCode(box, lang, code) {
    const wrap = el("div", "code"), head = el("div", "code-h"), copy = el("button", "mini", "Copy");
    copy.type = "button"; copy.onclick = () => copyText(code, copy);
    head.append(el("span", "", lang || "code"), copy);
    const pre = el("pre"), c = el("code"); c.textContent = code; pre.append(c);
    wrap.append(head, pre); box.append(wrap);
  }
  // Lines like "STEVEN: ..." or "VERDICT: ..." get a coloured label.
  const LABEL = /^(\s*[>*_#-]*\s*\**)(STEVEN|MARC|JAKE|VERDICT|CONDITIONS|RISKS|NEXT)\b([^:\n]{0,30}:)/;
  function appendText(box, str) {
    const lines = str.split("\n");
    lines.forEach((line, i) => {
      const m = LABEL.exec(line);
      if (m) {
        box.append(document.createTextNode(m[1]), el("span", "alter a-" + m[2].toLowerCase(), m[2] + m[3]), document.createTextNode(line.slice(m[0].length)));
      } else box.append(document.createTextNode(line));
      if (i < lines.length - 1) box.append(document.createTextNode("\n"));
    });
  }
  // Show ``` fenced blocks as code boxes with a Copy button. Works while the reply is still streaming.
  function renderRich(box, text) {
    box.textContent = "";
    let i = 0;
    while (i < text.length) {
      const open = text.indexOf("```", i);
      if (open < 0) { appendText(box, text.slice(i)); break; }
      if (open > i) appendText(box, text.slice(i, open).replace(/\n$/, ""));
      const nl = text.indexOf("\n", open + 3);
      if (nl < 0) break;                                  // the fence line is still arriving
      const close = text.indexOf("```", nl + 1);
      appendCode(box, text.slice(open + 3, nl).trim(), text.slice(nl + 1, close < 0 ? text.length : close).replace(/\n$/, ""));
      if (close < 0) break;
      i = close + 3;
      if (text[i] === "\n") i++;
    }
  }
  function setBubble(b, text) { if (b.classList.contains("ai")) { if (typeof text === "string") text = text.replace(/\[(?:warm|flicker|pulse|dim)\]\s*/gi, ""); renderRich(b, text); if (text) addCopy(b); } else b.textContent = text; }
  function add(cls, text) {
    if (cls === "ai" && typeof text === "string") text = text.replace(/\[(?:warm|flicker|pulse|dim)\]\s*/gi, "");
    const d = el("div", "msg " + cls);
    setBubble(d, text);
    log.appendChild(d); log.scrollTop = log.scrollHeight;
    return d;
  }
  // First run: say plainly what is missing and give the one button that fixes it. Agents can already be summoned without a key.
  function addSetupCard() {
    const card = el("div", "msg sys setup");
    const title = el("b", "", "One step to get talking");
    const p = el("p", "", "JARVIS needs a free AI key to reply. It takes a minute:");
    const ol = el("ol", "");
    const li1 = el("li", ""), a = el("a", "", "Get a free Gemini key"); a.href = "https://aistudio.google.com/apikey"; a.target = "_blank"; a.rel = "noopener noreferrer";
    li1.append(a, " (it runs JARVIS, FRIDAY, KHONSHU and VISION).");
    ol.append(li1, el("li", "", "Open Settings, paste it in the Gemini key field, then Save."));
    const b = el("button", "", "Open Settings"); b.type = "button"; b.onclick = () => $("setBtn").click();
    const g = el("a", "", "free Groq key"); g.href = "https://console.groq.com/keys"; g.target = "_blank"; g.rel = "noopener noreferrer";
    const note = el("small", ""); note.append("Optional: a ", g, " makes ULTRON (the coder) stronger. Keys stay in this browser."); card.append(title, p, ol, b, note);
    log.appendChild(card);
  }
  function renderHistory() {
    log.innerHTML = "";
    if (S.privateChat) {
      add("sys", "BLACK VAULT PRIVATE SESSION with " + agent().name + " · not saved to normal history. Use the switch button to talk to " + (S.agent === "jarvis" ? "FRIDAY" : "JARVIS") + " in their own private chat.");
      for (const m of S.privateHistory) { if (m.role === "user") add("me", m.content); else if (m.role === "assistant" && m.content) add("ai", m.content); }
      return;
    }
    for (const m of hist()) {
      if (m.role === "user") add("me", m.content);
      else if (m.role === "assistant" && m.content) add("ai", m.content);
    }
    if (!hist().length) {
      if (!cfg().key) addSetupCard();
      else if (S.agent === "jarvis") add("sys", J.timeGreeting(new Date(), cfg().name) + " Jarvis online. Say \"get ULTRON\" for engineering, \"get KHONSHU\" for a hard look at a plan, \"get FRIDAY\" to get organized, or \"get VISION\" to research something.");
    }
  }

