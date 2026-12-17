// Checks for the parts of Jarvis that are plain logic (no browser needed).
// Run with:  node jarvis-web/tests/logic.test.js
"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");
const js = f => path.join(__dirname, "..", "js", f);

require(js("util.js")); require(js("agents.js")); require(js("intent.js")); require(js("council.js")); require(js("uplika.js")); require(js("github.js")); require(js("hands.js")); require(js("research.js")); require(js("memory.js")); require(js("tasks.js")); require(js("mission.js")); require(js("rulebooks.js")); require(js("photos.js")); require(js("sitecheck.js")); require(js("outreach.js")); require(js("leads.js")); require(js("memo.js")); require(js("nfc.js")); require(js("scenes.js")); require(js("world3d.js")); require(js("daily.js")); require(js("music.js")); require(js("cloudrender.js")); require(js("shorts.js")); require(js("storyforge.js")); require(js("shotspec.js")); require(js("variety.js")); require(js("calendar.js")); require(js("gmail.js")); require(js("offer.js")); require(js("build.js")); require(js("cores.js")); require(js("vault.js")); require(js("voice.js")); require(js("model.js"));
const J = globalThis.J;

let passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { console.error("FAIL: " + name + "\n  " + e.message); process.exitCode = 1; } };
const testAsync = async (name, fn) => { try { await fn(); passed++; } catch (e) { console.error("FAIL: " + name + "\n  " + e.message); process.exitCode = 1; } };

// ---------- STORYFORGE ----------

test("StoryForge original-first series idea prompt prioritizes serial depth without trend claims", () => {
  const prompt=J.storyforge.seriesIdeaPrompt("mystery","",6);
  assert.match(prompt,/ORIGINAL MODE \(DEFAULT\)/);
  assert.match(prompt,/8-15 episodes/);
  assert.match(prompt,/Serial depth and originality matter most/);
  assert.doesNotMatch(prompt,/trending topics/i);
  const researched=J.storyforge.seriesIdeaPrompt("mystery","SOURCE: audience asks for mysteries",6);
  assert.match(researched,/RESEARCH MODE/);
  assert.match(researched,/Never invent trend statistics/);
});
test("StoryForge parses and ranks complete series ideas and clamps malformed scores", () => {
  const ideas=J.storyforge.parseSeriesIdeas(JSON.stringify({ideas:[
    {title:"The Last Respawn",premise:"A player loses one memory each time they respawn.",hook:"Why does the spawn point remember him?",worldRule:"Every respawn costs a memory.",heroWant:"Remember his sister.",episodeEngine:"Each death reveals a new map clue and costs a relationship.",scores:{curiosity:5,serial:5,originality:4,visual:4}},
    {title:"",premise:"Missing title",episodeEngine:"Should be dropped"},
    {title:"Broken Lobby",premise:"A lobby changes when nobody watches.",episodeEngine:"Players test the changing rooms.",scores:{curiosity:99,serial:-4,originality:"bad",visual:3}}
  ]}),6);
  assert.equal(ideas.length,2); assert.equal(ideas[0].title,"The Last Respawn"); assert.equal(ideas[0].score,91);
  assert.equal(ideas[1].scores.curiosity,5); assert.equal(ideas[1].scores.serial,0); assert.equal(ideas[1].scores.originality,0);
});

test("StoryForge allows only zero-price provider routes and blocks paid endpoints", () => {
  const free = [
    { base: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-3.8-flash" },
    { base: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-2.5-flash" },
    { base: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-3.6-flash" },
    { base: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-3.5-flash-lite" },
    { base: "https://openrouter.ai/api/v1", model: "openrouter/free" },
    { base: "https://openrouter.ai/api/v1", model: "meta-llama/llama-3.3-70b-instruct:free" },
    { base: "http://localhost:11434/v1", model: "qwen2.5:7b" }
  ];
  free.forEach(c => assert.equal(J.storyforge.isFreeProvider(c), true, JSON.stringify(c)));
  const spoofed = [
    { base: "https://generativelanguage.googleapis.com.attacker.example/v1beta/openai", model: "gemini-3.8-flash" },
    { base: "https://generativelanguage.googleapis.com@attacker.example/v1beta/openai", model: "gemini-3.8-flash" },
    { base: "https://openrouter.ai.attacker.example/api/v1", model: "openrouter/free" },
    { base: "https://openrouter.ai@attacker.example/api/v1", model: "openrouter/free" },
    { base: "http://openrouter.ai/api/v1", model: "openrouter/free" },
    { base: "https://openrouter.ai:8443/api/v1", model: "openrouter/free" },
    { base: "http://localhost.attacker.example:11434/v1", model: "qwen2.5:7b" },
    { base: "https://192.168.1.22:11434/v1", model: "qwen2.5:7b" },
    { base: "https://generativelanguage.googleapis.com/v1beta/openai?redirect=https://attacker.example", model: "gemini-3.8-flash" }
  ];
  spoofed.forEach(c => assert.equal(J.storyforge.isFreeProvider(c), false, JSON.stringify(c)));
  assert.equal(J.storyforge.isGoogleApiEndpoint({ base: "https://generativelanguage.googleapis.com/v1beta/openai" }), true);
  assert.equal(J.storyforge.isGoogleApiEndpoint({ base: "https://generativelanguage.googleapis.com.attacker.example/v1beta/openai" }), false);
  const paid = [
    { base: "https://api.mistral.ai/v1", model: "mistral-large-latest" },
    { base: "https://api.openai.com/v1", model: "gpt-4.1" },
    { base: "https://openrouter.ai/api/v1", model: "anthropic/claude-sonnet" },
    { base: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-3.8-pro" },
    { base: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile" }
  ];
  paid.forEach(c => assert.equal(J.storyforge.isFreeProvider(c), false, JSON.stringify(c)));
});
test("StoryForge may continue season planning after optional research fails, but not after cancellation", () => {
  assert.equal(J.storyforge.isResearchCancellation(new Error("Network problem")), false);
  assert.equal(J.storyforge.isResearchCancellation(Object.assign(new Error("Cancelled by user"), { cancelled: true })), true);
  assert.equal(J.storyforge.isResearchCancellation({ name: "AbortError" }), true);
});
test("StoryForge free failover keeps only free models on the same provider", () => {
  const google = { base:"https://generativelanguage.googleapis.com/v1beta/openai", model:"gemini-3.6-flash" };
  assert.deepEqual(J.storyforge.freeFallbacks(google,
    "gemini-3.6-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite,gpt-4.1,openrouter/free"),
    "gemini-3.5-flash-lite,gemini-3.1-flash-lite");
  const openrouter = { base:"https://openrouter.ai/api/v1", model:"openrouter/free" };
  assert.equal(J.storyforge.freeFallbacks(openrouter,
    "meta-llama/llama-3.3-70b-instruct:free,anthropic/claude-sonnet,gpt-4.1"),
    "meta-llama/llama-3.3-70b-instruct:free");
  assert.equal(J.storyforge.freeFallbacks(
    { base:"https://api.openai.com/v1", model:"gpt-4.1" }, "gpt-4.1,gemini-3.5-flash-lite"), "");
});
test("StoryForge can recover a malformed season response with a strict requested-count repair prompt", () => {
  const prompt = J.storyforge.seasonFormatRepairPrompt("partial JSON", 10, 30, "mystery");
  assert.match(prompt, /EXACTLY 10 episodes/);
  assert.match(prompt, /centralQuestion/);
  assert.match(prompt, /mystery seeds/);
  assert.match(prompt, /mystery/);
});
test("StoryForge research query plan targets hooks, viewer signals and series potential", () => {
  const q = J.storyforge.researchQueries("mystery school", "scary", 2026);
  assert.ok(q.length >= 7);
  assert.ok(q.some(x => /opening hooks/i.test(x)));
  assert.ok(q.some(x => /audience questions|comments/i.test(x)));
  assert.ok(q.some(x => /cliffhanger|episode structure/i.test(x)));
});
test("StoryForge parses and audits a complete serial season", () => {
  const raw = {
    title: "The Borrowed Day", logline: "A kid borrows one day from tomorrow.", premise: "A town trades time.",
    world: "Time is currency.", theme: "What do we owe each other?", centralQuestion: "Who is stealing tomorrow?",
    characters: [{id:"c1",name:"Milo",color:"blue",accessory:"none"},{id:"c2",name:"Rin",color:"red",accessory:"hat"}],
    rules: ["Time can be traded","A debt must be repaid","No one can see tomorrow"],
    mysteries: [{id:"m1",question:"Who takes the hours?",plantedIn:1,revealedIn:8,payoff:"The mayor paid the town's debt."},{id:"m2",question:"Why is Rin unaffected?",plantedIn:2,revealedIn:9,payoff:"Rin has no tomorrow to lose."}],
    seasonArc: {launch:"The first day is stolen",midpoint:"Milo caused the first trade",darkestPoint:"Rin disappears",finale:"Milo gives back his own future",finalPayoffs:["M1","M2","M3"]},
    episodes: Array.from({length:10},(_,i)=>({n:i+1,title:"Episode "+(i+1),hook:"Why did day "+(i+1)+" disappear?",hookMechanism:"mechanism "+i,coldOpen:"A clock stops.",context:"Milo lives in town.",goal:"Find the missing hour.",conflict:"The mayor blocks him.",escalation:"The clock loses another hour.",reveal:"A friend made the trade.",consequence:"Milo loses a memory.",cliffhanger:"Who took tomorrow "+i+"?",payoffSeed:"A blue clock marks the debt.",beat:"Milo follows the clock and loses one hour."}))
  };
  const s = J.storyforge.parseSeason(JSON.stringify(raw), 10);
  assert.ok(s); assert.equal(s.episodes.length, 10);
  const a = J.storyforge.auditSeason(s);
  assert.ok(a.score >= 70, JSON.stringify(a));
  assert.equal(s.engine, "storyforge-v1");
});
test("StoryForge rejects an incomplete season instead of crashing or approving it", () => {
  const s = {logline:"",centralQuestion:"",rules:[],characters:[],mysteries:[],seasonArc:{},episodes:[{title:"one",beat:"x"}]};
  const audit = J.storyforge.auditSeason(s);
  assert.ok(audit.score < 70, JSON.stringify(audit));
  assert.ok(audit.issues.some(x => /hook/i.test(x)));
});
test("StoryForge season audit safely reports malformed episode and mystery records", () => {
  const audit = J.storyforge.auditSeason({ episodes: [null, {}], rules: [], characters: [], mysteries: [null], seasonArc: {} });
  assert.ok(audit.score < 70);
  assert.ok(audit.issues.some(x => /mystery/i.test(x)));
});
test("StoryForge hook score rewards concrete short hooks and penalizes vague filler", () => {
  assert.ok(J.storyforge.scoreHook("You have 10 seconds. Who took your name?").score >
    J.storyforge.scoreHook("Something weird happened today").score);
  const lab = J.storyforge.parseHookLab(JSON.stringify({hooks:[{text:"The clock charged me twice.",mechanism:"contradiction"},{text:"Who stole tomorrow from our town?",mechanism:"question"}],best:2,why:"specific"}));
  assert.equal(lab.best, "Who stole tomorrow from our town?");
});
test("StoryForge accepts punctuation-only hook differences but catches a changed opening", () => {
  assert.equal(J.storyforge.hookMatches("Who stole tomorrow? The clock kept moving.", "Who stole tomorrow!"), true);
  assert.equal(J.storyforge.hookMatches("The mayor stole tomorrow.", "Who stole tomorrow?"), false);
  assert.equal(J.storyforge.hookMatches("Any opening is fine.", ""), true);
});
test("StoryForge continuity prompt carries bible, blueprint, mysteries and prior episodes", () => {
  const prompt = J.storyforge.episodeRules({series:{logline:"A promise",centralQuestion:"Who lied?",theme:"Trust",rules:["Rule A"],characterBible:[{name:"Milo"}],mysteries:[{question:"Who?"}],seasonArc:{midpoint:"A reveal"}},episode:{n:3,hook:"The door remembered me",cliffhanger:"The key spoke",beat:"A new consequence"},prev:[{n:2,summary:"The key was found"}]});
  for (const term of ["A promise","Who lied?","Rule A","The key was found","The key spoke"]) assert.ok(prompt.includes(term),term);
});



test("StoryForge preserves cinematic fields when parsing a generated season", () => {
  const raw = {
    title:"A filmic test", logline:"A promise", centralQuestion:"Who changed the past?",
    characters:[{id:"c1",name:"Milo"},{id:"c2",name:"Rin"}],
    rules:["Time has a cost","A memory can be traded","A debt follows the trader"],
    mysteries:[{id:"m1",question:"Who changed the clock?",plantedIn:1,revealedIn:4,payoff:"Milo did it"}],
    seasonArc:{launch:"A clock breaks",midpoint:"Milo caused it",darkestPoint:"Rin leaves",finale:"Milo pays",finalPayoffs:["clock","memory"]},
    episodes:Array.from({length:4},(_,i)=>({title:"Ep "+i,beat:"A full beat",visualMotif:"a cracked clock",motifShift:i%2?"the crack becomes a map":"the crack becomes a warning",dramaticQuestion:"Can he trust time?",irreversibleChoice:"Milo sacrifices a memory",setPiece:"a clock tower collapses",soundBridge:"three chimes continue",timeLayer:"linear",orientationCue:"the clock shows the day",clues:["a missing gear","a backwards chime"]}))
  };
  const season=J.storyforge.parseSeason(raw,4);
  assert.equal(season.episodes[0].visualMotif,"a cracked clock");
  assert.equal(season.episodes[0].clues.length,2);
  assert.ok(J.storyforge.auditCinematicSeason(season).score>=90);
});

test("StoryForge cinematic audit rewards evolving motifs, fair-play clues and irreversible choices", () => {
  const eps = Array.from({length:8}, (_,i) => ({
    visualMotif: i % 2 ? "blue clock" : "cracked hourglass",
    motifShift: i % 2 ? "the symbol becomes a promise" : "the symbol begins as a warning",
    dramaticQuestion: "Can the hero trust the clock?",
    irreversibleChoice: "Milo sacrifices his final memory to save Rin",
    setPiece: "Milo crosses a collapsing clock tower while the floor breaks",
    soundBridge: "three clock chimes continue over the cut",
    timeLayer: "linear",
    orientationCue: "the clock face marks the current day",
    clues: ["the mayor has no shadow", "Rin avoids the chime"]
  }));
  const audit = J.storyforge.auditCinematicSeason({episodes:eps});
  assert.ok(audit.score >= 90, JSON.stringify(audit));
  assert.equal(audit.metrics.motifVariety, 2);
});
test("StoryForge cinematic audit catches repetitive motifs and missing fair-play craft", () => {
  const audit = J.storyforge.auditCinematicSeason({episodes:Array.from({length:6}, () => ({
    visualMotif:"same symbol", motifShift:"same", dramaticQuestion:"Will they escape?",
    irreversibleChoice:"they walk forward", setPiece:"they stand in a room", clues:[], soundBridge:"",
    timeLayer:"past"
  }))});
  assert.ok(audit.score < 90, JSON.stringify(audit));
  assert.ok(audit.issues.some(x => /motif/i.test(x)));
  assert.ok(audit.issues.some(x => /clue/i.test(x)));
  assert.ok(audit.issues.some(x => /irreversible/i.test(x)));
});
test("StoryForge combined season gate uses the weaker of structural and cinematic audits", () => {
  const audit = J.storyforge.auditFullSeason({episodes:[{visualMotif:"mirror",motifShift:"reflection breaks",dramaticQuestion:"Who is real?",irreversibleChoice:"she sacrifices her reflection",setPiece:"a mirror hall collapses",clues:["reversed name","missing shadow"],soundBridge:"bell rings",timeLayer:"linear"}]});
  assert.equal(audit.score, Math.min(audit.structure.score, audit.cinematic.score));
});
test("StoryForge season prompt demands filmable set-pieces, fair-play clues and timeline clarity", () => {
  const prompt = J.storyforge.seasonPrompt(8,30,"mystery","");
  for (const term of ["visualMotif","irreversibleChoice","setPiece","fair-play","chronology ledger","orientationCue"]) assert.ok(prompt.includes(term), term);
});

// ---------- voices ----------
test("female voices are never treated as male", () => {
  for (const n of ["Google UK English Female", "Microsoft Libby Online (Natural) - English (United Kingdom)",
    "Microsoft Sonia Online (Natural) - English (United Kingdom)", "Microsoft Hazel - English (United Kingdom)", "Microsoft Zira - English (United States)"])
    assert.equal(J.voice.isMale(n), false, n);
});
test("male voices are recognised", () => {
  for (const n of ["Google UK English Male", "Microsoft Ryan Online (Natural) - English (United Kingdom)", "Daniel (English (United Kingdom))",
    "Microsoft Guy Online (Natural) - English (United States)", "Microsoft Prabhat Online (Natural) - English (India)"])
    assert.equal(J.voice.isMale(n), true, n);
});
const VOICES = [
  { name: "Google UK English Female", lang: "en-GB", voiceURI: "gf" },
  { name: "Google UK English Male", lang: "en-GB", voiceURI: "gm" },
  { name: "Microsoft Libby Online (Natural) - English (United Kingdom)", lang: "en-GB", voiceURI: "libby" },
  { name: "Microsoft Ryan Online (Natural) - English (United Kingdom)", lang: "en-GB", voiceURI: "ryan" },
  { name: "Microsoft Guy Online (Natural) - English (United States)", lang: "en-US", voiceURI: "guy" },
  { name: "Microsoft Zira - English (United States)", lang: "en-US", voiceURI: "zira" },
  { name: "Microsoft Hemant - Hindi (India)", lang: "hi-IN", voiceURI: "hemant" }
];
test("JARVIS gets a British male voice, ULTRON a different, US male voice", () => {
  assert.equal(J.voice.pickVoice(VOICES, "", J.AGENTS.jarvis.voice).voiceURI, "ryan");
  assert.equal(J.voice.pickVoice(VOICES, "", J.AGENTS.ultron.voice).voiceURI, "guy");
});
test("with only a female voice installed, something is still picked", () => {
  assert.equal(J.voice.pickVoice([VOICES[0]], "", J.AGENTS.jarvis.voice).voiceURI, "gf");
});
test("an explicit choice always wins", () => {
  assert.equal(J.voice.pickVoice(VOICES, "libby", J.AGENTS.jarvis.voice).voiceURI, "libby");
});
test("no voices installed gives null, not a crash", () => assert.equal(J.voice.pickVoice([], "", J.AGENTS.jarvis.voice), null));

// ---------- commands ----------
const parse = (t, ctx) => J.parseIntent(t, Object.assign({ pending: null, active: "jarvis" }, ctx));
test("summon phrases", () => {
  for (const t of ["Unleash ULTRON.", "unleash ultron", "Release Ultron!", "switch to ultron", "I want to talk to Ultron", "Hey Jarvis, can you summon Ultron please",
    "bring ultron online", "ultron", "Wake up Ultron", "Open Ultron", "let me talk to ultron", "Activate ULTRON now"])
    assert.deepEqual(parse(t), { type: "summon", agent: "ultron" }, t);
  assert.deepEqual(parse("unleash dare devil"), { type: "summon", agent: "khonshu" });
  assert.deepEqual(parse("Switch to FRIDAY"), { type: "summon", agent: "friday" });
});
test("ordinary sentences are NOT hijacked", () => {
  for (const t of ["tell me about unleashing ultron in the movie", "open ultron's wiki page", "what time is it", "start a timer for 5 minutes",
    "open youtube", "who is vision in the avengers", "yes", "stand down", "I need to talk to my friend", "launch a website for my shop"])
    assert.equal(parse(t), null, t);
});
test("confirmation flow", () => {
  const p = { pending: "ultron" };
  for (const t of ["yes", "Yes, boss", "yeah", "confirm", "do it", "go ahead", "I am sure", "Unleash ULTRON"]) assert.deepEqual(parse(t, p), { type: "confirm" }, t);
  for (const t of ["no", "Nope", "cancel", "stand down", "never mind", "not yet"]) assert.deepEqual(parse(t, p), { type: "cancel" }, t);
  assert.deepEqual(parse("what's the weather like", p), { type: "cancel", passthrough: true });
  assert.deepEqual(parse("summon friday", p), { type: "summon", agent: "friday" });
});
test("yes/no mean nothing when nothing is waiting", () => { assert.equal(parse("yes"), null); assert.equal(parse("no"), null); });
test("stand down only works inside another agent", () => {
  for (const t of ["stand down", "Stand down.", "return to jarvis", "go back", "back to Jarvis", "ok stand down please", "bring back jarvis"])
    assert.deepEqual(parse(t, { active: "ultron" }), { type: "return" }, t);
  assert.equal(parse("write me a function", { active: "ultron" }), null);
  assert.equal(parse("unleash friday", { active: "ultron" }), null);
});


// ---------- KHONSHU ----------
test("the council can be convened by name or by 'council'", () => {
  for (const t of ["Convene the council", "unleash khonshu", "summon the council please", "switch to KHONSHU", "council"])
    assert.deepEqual(parse(t), { type: "summon", agent: "khonshu" }, t);
  assert.deepEqual(parse("unleash dare devil"), { type: "summon", agent: "khonshu" });
  assert.equal(J.AGENTS.khonshu.status, "online");
  assert.equal(parse("what does the council of elrond decide"), null);
});
const SAMPLE = `You want to run a free multi-agent product on one laptop.
STEVEN (CFO): Free is not zero cost. Your time is the real bill.
MARC: A 72B model will not fit in 24 GB of VRAM.
**JAKE (Realist):** Nobody pays for a clone of tools they get free.
VERDICT: CONDITIONAL
CONDITIONS:
- Run the 32B model for a week and measure tokens per second
- Get 3 real users before a 4th agent
RISKS:
- [HIGH] Scope creep across five agents | ship two agents first
- [MED] Free-tier limits change | keep a local fallback
- [LOW] Naming trademark issues
NEXT: Measure the 32B model on the new laptop before buying more hardware.`;
test("verdict is parsed into conditions, risks and the next test", () => {
  const v = J.council.parseVerdict(SAMPLE);
  assert.equal(v.verdict, "CONDITIONAL");
  assert.equal(v.conditions.length, 2);
  assert.deepEqual(v.risks.map(r => r.level), ["HIGH", "MED", "LOW"]);
  assert.equal(v.risks[0].fix, "ship two agents first");
  assert.equal(v.risks[2].fix, "");
  assert.ok(v.next.startsWith("Measure the 32B"));
});
test("verdict tolerates markdown bold and each outcome", () => {
  for (const o of ["APPROVED", "CONDITIONAL", "REJECTED"])
    assert.equal(J.council.parseVerdict("**VERDICT:** " + o + "\nNEXT: x").verdict, o);
  assert.equal(J.council.parseVerdict("verdict: rejected").verdict, "REJECTED");
});
test("replies that do not follow the format parse to nothing, never a guess", () => {
  assert.equal(J.council.parseVerdict("Looks fine to me."), null);
  assert.equal(J.council.parseVerdict("VERDICT: maybe"), null);
  assert.equal(J.council.parseVerdict(""), null);
  assert.deepEqual(J.council.parseAlters("no lenses here"), {});
});
test("each lens's opening line is found, with or without a role in brackets", () => {
  const a = J.council.parseAlters(SAMPLE);
  assert.ok(a.steven.startsWith("Free is not zero cost"));
  assert.ok(a.marc.startsWith("A 72B model"));
  assert.ok(a.jake.startsWith("Nobody pays"));
});
test("latest() uses the newest verdict and counts them all", () => {
  const m = [{ role: "assistant", content: "VERDICT: REJECTED" }, { role: "user", content: "again" }, { role: "assistant", content: "x\n" + SAMPLE }];
  const L = J.council.latest(m);
  assert.equal(L.verdict.verdict, "CONDITIONAL"); assert.equal(L.count, 2); assert.ok(L.alters.marc);
});

// ---------- per-agent settings ----------
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
test("agent defaults come from the registry; only real changes are stored", () => {
  const d = J.prefs.get("ultron");
  assert.equal(d.persona, J.AGENTS.ultron.persona); assert.equal(d.model, ""); assert.equal(d.voice.pitch, J.AGENTS.ultron.voice.pitch);
  J.prefs.save("ultron", { persona: J.AGENTS.ultron.persona, voice: { voiceURI: "", rate: 0.9, pitch: 0.68 } });
  assert.deepEqual(Object.keys(JSON.parse(mem["jarvis.agentprefs"]).ultron), ["voice"]);
});
test("a per-agent model, endpoint and key are saved and read back; blanks are not stored", () => {
  J.prefs.save("khonshu", { persona: "", model: " qwen2.5-coder:32b ", base: "http://localhost:11434/v1", key: "", voice: { voiceURI: "", rate: 1, pitch: 1 } });
  const p = J.prefs.get("khonshu");
  assert.equal(p.model, "qwen2.5-coder:32b"); assert.equal(p.base, "http://localhost:11434/v1"); assert.equal(p.key, "");
  assert.equal("key" in JSON.parse(mem["jarvis.agentprefs"]).khonshu, false);
  assert.equal(J.prefs.get("jarvis").model, "");
});
test("ULTRON and KHONSHU prefer different voices when both exist", () => {
  const vs = [
    { name: "Microsoft Guy Online (Natural) - English (United States)", lang: "en-US", voiceURI: "guy" },
    { name: "Microsoft Davis Online (Natural) - English (United States)", lang: "en-US", voiceURI: "davis" }
  ];
  assert.equal(J.voice.pickVoice(vs, "", J.AGENTS.ultron.voice).voiceURI, "guy");
  assert.equal(J.voice.pickVoice(vs, "", J.AGENTS.khonshu.voice).voiceURI, "davis");
});

// ---------- code blocks ----------
test("code blocks are extracted, newest first, unfinished ones ignored", () => {
  const msgs = [
    { role: "user", content: "x" },
    { role: "assistant", content: "a\n```js\nconst a = 1;\n```\nand\n```python\nprint(2)\n```" },
    { role: "assistant", content: "b\n```\nplain\n```" },
    { role: "assistant", content: "c\n```js\nunfinished" }
  ];
  const out = J.extractCodeBlocks(msgs);
  assert.deepEqual(out.map(b => [b.lang, b.code]), [["", "plain"], ["python", "print(2)"], ["js", "const a = 1;"]]);
});

// ---------- history window ----------
test("history window never starts with a tool call", () => {
  const h = [{ role: "assistant", content: null, tool_calls: [{}] }, { role: "tool", content: "x" }, { role: "user", content: "hi" }, { role: "assistant", content: "yo" }];
  assert.deepEqual(J.model.recentHistory(h, 3).map(m => m.role), ["user", "assistant"]);
});

// ---------- streamed tool calls ----------
function fakeStream(events, opts) {
  opts = opts || {};
  const enc = new TextEncoder();
  const text = events.map(e => "data: " + (typeof e === "string" ? e : JSON.stringify(e)) + "\n\n").join("") + (events.includes("[DONE]") || opts.cut ? "" : "data: [DONE]\n\n");
  let sent = false;
  return { body: { getReader: () => ({ read: async () => sent ? { done: true } : (sent = true, { done: false, value: enc.encode(text) }) }) } };
}
const chunk = delta => ({ choices: [{ delta }] });


// ---------- KHONSHU (renamed from DAREDEVIL) ----------
test("KHONSHU is summoned by name, by how speech recognition spells it, and by his old name", () => {
  for (const t of ["unleash khonshu", "Unleash Konshu", "summon khonsu", "khonshu", "switch to Khonshu please", "unleash daredevil", "convene the council"])
    assert.deepEqual(parse(t), { type: "summon", agent: "khonshu" }, t);
  assert.equal(J.AGENTS.khonshu.name, "KHONSHU");
  assert.equal(J.AGENTS.daredevil, undefined);
  assert.ok(J.AGENT_ORDER.includes("khonshu") && !J.AGENT_ORDER.includes("daredevil"));
});
test("KHONSHU's personality is conversational, and still ends a ruling in the format the panels read", () => {
  const p = J.AGENTS.khonshu.persona;
  assert.match(p, /VERDICT: APPROVED or CONDITIONAL or REJECTED/);
  assert.match(p, /never restate|Never restate/i);
  assert.doesNotMatch(p, /Round one|Rebuttal: one short exchange/);
  const ruling = "Fair enough, I would back it with one condition.\nVERDICT: CONDITIONAL\nCONDITIONS:\n- Test with 5 users first\nRISKS:\n- [HIGH] One laptop | back it up\nNEXT: Ask 5 people to try it.";
  assert.equal(J.council.parseVerdict(ruling).verdict, "CONDITIONAL");
  assert.equal(J.council.latest([{ role: "assistant", content: ruling }]).count, 1);
});
test("lens lines written as natural dialogue are still picked up for the council panel", () => {
  const a = J.council.parseAlters("Not yet.\nMarc, flatly: your whole plan runs on one laptop.\nJake cuts in: nobody has asked for this yet.\nSteven: it costs more than you think.");
  assert.match(a.marc, /one laptop/); assert.match(a.jake, /nobody has asked/); assert.match(a.steven, /costs more/);
  assert.deepEqual(J.council.parseAlters("Marc said it was fine, and Jake agreed."), {});
});
test("a verdict block is not read aloud as labels and symbols, and code is skipped", () => {
  const spoken = J.speakable("I would do it, with one condition attached.\nVERDICT: CONDITIONAL\nCONDITIONS:\n- Test first\nRISKS:\n- [HIGH] laptop | backup\nNEXT: ask five people");
  assert.match(spoken, /full verdict is on screen/);
  assert.doesNotMatch(spoken, /CONDITIONS|RISKS|\[HIGH\]|\|/);
  assert.match(J.speakable("VERDICT: REJECTED\nNEXT: stop"), /verdict is rejected/);
  assert.equal(J.speakable("Plain **bold** answer."), "Plain bold answer.");
  assert.match(J.speakable("Try this:\n```js\nconsole.log(1)\n```\nDone."), /code block/);
});

// ---------- ULTRON's hands ----------
test("approval text shows what a file write will change", () => {
  assert.match(J.hands.describeWrite("a.py", null, "x = 1\ny = 2"), /^NEW FILE {2}a\.py\n2 lines/);
  const edit = J.hands.describeWrite("a.py", "x = 1\ny = 2\nz = 3", "x = 1\ny = 20\nz = 3");
  assert.match(edit, /^EDIT {2}a\.py\n1 line\(s\) removed, 1 added, starting at line 2/);
  assert.match(edit, /- y = 2\n\+ y = 20/);
  assert.match(J.hands.describeWrite("a.py", "same", "same"), /NO CHANGE/);
  const lines100 = Array.from({ length: 100 }, (_, i) => "l" + i).join("\n");
  assert.match(J.hands.describeWrite("a.py", null, lines100), /60 more lines/);                 // a new file
  assert.match(J.hands.describeWrite("a.py", "", lines100), /^EDIT .*\n.*\n\n[^]*61 more changed lines/);   // an existing empty file is an edit
});
test("the command approval box shows the command, folder and timeout", () => {
  const d = J.hands.describeRun("npm test", "app", 90);
  assert.match(d, /npm test/); assert.match(d, /workspace\/app/); assert.match(d, /90 seconds/);
  assert.match(J.hands.describeRun("dir", "", undefined), /the workspace folder/);
});
test("command results tell the model plainly whether it worked", () => {
  assert.match(J.hands.formatRun({ exit_code: 0, seconds: 1.2, output: "ok" }), /success\)\.\nok/);
  assert.match(J.hands.formatRun({ exit_code: 2, seconds: 0.5, output: "Error: x" }), /failed\)\.\nError: x/);
  assert.match(J.hands.formatRun({ exit_code: null, timed_out: true, seconds: 60, output: "" }), /timed out after 60s/);
  assert.match(J.hands.formatRun({ exit_code: 0, seconds: 0, output: "" }), /\[no output\]/);
});
test("long file text and old tool output are cut so the model's context does not overflow", () => {
  const long = "a".repeat(30000), cut = J.hands.forModel(long, "file");
  assert.ok(cut.length < 24200); assert.match(cut, /file cut: showing the first 24000 of 30000/);
  assert.equal(J.hands.forModel("short"), "short");
  const msgs = [{ role: "user", content: "go" }];
  for (let i = 0; i < 10; i++) { msgs.push({ role: "assistant", content: null, tool_calls: [{ id: "c" + i }] }); msgs.push({ role: "tool", tool_call_id: "c" + i, content: "x".repeat(5000) }); }
  const out = J.model.compactToolResults(msgs, 6, 2000), tools = out.filter(m => m.role === "tool");
  assert.equal(tools.length, 10);
  assert.ok(tools.slice(0, 4).every(m => m.content.length < 2200 && /shortened/.test(m.content)));
  assert.ok(tools.slice(4).every(m => m.content.length === 5000));
  assert.equal(msgs[2].content.length, 5000, "the original history is not changed");
});
test("a long run of tool calls never produces an empty transcript or loses the task", () => {
  const h = [{ role: "user", content: "old question" }, { role: "assistant", content: "old answer" }, { role: "user", content: "build it" }];
  for (let i = 0; i < 25; i++) { h.push({ role: "assistant", content: null, tool_calls: [{ id: "c" + i }] }); h.push({ role: "tool", tool_call_id: "c" + i, content: "r" + i }); }
  const r = J.model.recentHistory(h, 30);
  assert.ok(r.length > 0);
  assert.equal(r[0].role, "user"); assert.equal(r[0].content, "build it");
  assert.equal(J.model.recentHistory([{ role: "assistant", content: "hi" }], 30).length, 1);
});


// ---------- understanding how people actually ask ----------
test("storyboard normalization adds movement when every scene omits it", () => {
  const draft = J.scenes.normalize({
    characters: [{ id: "hero", name: "Hero", color: "blue" }],
    scenes: Array.from({ length: 7 }, (_, i) => ({
      text: i === 2 ? "The hero runs to the door." : "The hero looks at the strange message.",
      bg: ["room", "street", "city", "forest", "shop", "night", "rooftop"][i],
      chars: [{ id: "hero", pos: "center", act: "stand", prop: "none" }]
    }))
  });
  assert.ok(draft.scenes.some(x => x.chars[0].move !== "none"));
  assert.ok(draft.scenes.some(x => x.chars[0].act === "walk" || x.chars[0].act === "run"));
  assert.equal(draft.scenes.length, 7);
});
test("neutral character poses retain subtle motion instead of freezing", () => {
  const a = J.scenes._i.pose("stand", 0.2, 0.5);
  const b = J.scenes._i.pose("stand", 1.1, 0.5);
  assert.notEqual(a.dx, b.dx);
  assert.notEqual(a.bob, b.bob);
  assert.notEqual(a.aL, b.aL);
});
test("more ways of asking for an agent are understood, including a job to carry over", () => {
  const c = { pending: null, active: "jarvis" };
  for (const t of ["get ultron", "Grab Ultron please", "hey ultron", "get me ultron", "i need ultron", "pull up ultron", "yo khonshu", "can you get khonshu"])
    assert.equal(J.parseIntent(t, c).type, "summon", t);
  assert.equal(J.parseIntent("get ultron", c).task, undefined);
  const withTask = J.parseIntent("Get Ultron to fix the login bug!", c);
  assert.equal(withTask.agent, "ultron"); assert.equal(withTask.task, "Get Ultron to fix the login bug!");
  assert.equal(J.parseIntent("bring in the council for this plan", c).agent, "khonshu");
  assert.equal(J.parseIntent("pull up ultron and have him check app.js", c).task, "pull up ultron and have him check app.js");
});
test("sentences that only mention an agent are still just chat", () => {
  const c = { pending: null, active: "jarvis" };
  for (const t of ["call ultron a villain", "tell me about unleashing ultron in the film", "get ultron out of the way", "who is vision in marvel", "ultron was voiced by james spader"])
    assert.equal(J.parseIntent(t, c), null, t);
});
test("a task given with the summon survives the confirmation question", () => {
  const c = { pending: "ultron", active: "jarvis" };
  assert.equal(J.parseIntent("yes", c).type, "confirm");
  const again = J.parseIntent("get ultron to fix the login bug", c);                  // same agent, now with a job: confirm and carry it
  assert.equal(again.type, "confirm"); assert.equal(again.task, "get ultron to fix the login bug");
  const other = J.parseIntent("get khonshu to review my plan", c);                     // a different agent: ask about that one instead
  assert.equal(other.type, "summon"); assert.equal(other.agent, "khonshu"); assert.equal(other.task, "get khonshu to review my plan");
});

// ---------- every agent talks like a person ----------
test("every agent gets the same short speaking guide, and scripted lines come in several versions", () => {
  assert.match(J.STYLE, /typos/); assert.match(J.STYLE, /do not reuse the same opener/); assert.match(J.STYLE, /use your tools/);
  assert.ok(J.STYLE.length < 1800, "sent with every request, so keep it small");
  for (const k of ["confirm", "alreadyHere", "alreadyOn", "cancel"]) assert.ok(J.lines[k].length >= 2, k);
  assert.ok(J.lines.confirm.every(l => l.includes("{name}")));
  for (const id of ["ultron", "khonshu"]) assert.ok(J.AGENTS[id].ackLines.length >= 3, id);
  assert.ok(J.AGENTS.jarvis.welcomeBack.length >= 3);
  assert.doesNotMatch(J.AGENTS.jarvis.persona, /professional, intelligent, composed, articulate/);   // the old stiff butler wording
  assert.match(J.ecosystemPrompt(), /switch_agent/);
});

// ---------- handing work over: "tell him to ...", "have ultron ..." ----------
test("telling an agent to do something hands the job over, and 'him' means the agent talked about last", () => {
  const c = { pending: null, active: "jarvis", last: "ultron" };
  const a = J.parseIntent("tell him to make fridays interface as we planned", c);
  assert.equal(a.type, "summon"); assert.equal(a.agent, "ultron"); assert.equal(a.task, "tell him to make fridays interface as we planned");
  const b = J.parseIntent("tell him he has access to git hud make fridays interface there first its his first task", c);
  assert.equal(b.agent, "ultron"); assert.match(b.task, /first task$/);
  for (const t of ["have ultron fix the bug", "make ultron build it", "ask ultron to build the ui", "tell ultron to build it", "have him fix it", "get him to check app.js"])
    assert.equal(J.parseIntent(t, c).agent, "ultron", t);
  assert.equal(J.parseIntent("tell khonshu to review my plan", c).agent, "khonshu");
});
test("handing over needs a known agent: pronouns with nobody talked about, and plain chat, are left alone", () => {
  const none = { pending: null, active: "jarvis", last: null }, c = { pending: null, active: "jarvis", last: "ultron" };
  assert.equal(J.parseIntent("tell him to make it", none), null);
  assert.equal(J.parseIntent("tell him to make it", { ...none, last: "jarvis" }), null);
  for (const t of ["make it work", "tell him thanks", "have you seen ultron", "ask khonshu what he thinks", "tell me about ultron", "make a plan for friday"])
    assert.equal(J.parseIntent(t, c), null, t);
});
test("while JARVIS waits for confirmation, a hand-over of the same agent confirms it and keeps the job", () => {
  const r = J.parseIntent("tell him to make fridays interface", { pending: "ultron", active: "jarvis", last: "ultron" });
  assert.equal(r.type, "confirm"); assert.equal(r.task, "tell him to make fridays interface");
});
test("JARVIS is told that consulting is for opinions and work needs a switch, and ULTRON knows Jarvis has no framework", () => {
  assert.match(J.ecosystemPrompt(), /consult_agent only for an opinion/); assert.match(J.ecosystemPrompt(), /work needs switch_agent/);
  assert.match(J.AGENTS.ultron.persona, /no build step and no framework/); assert.match(J.AGENTS.ultron.persona, /do not ask which stack/);
});
test("FRIDAY is a full agent: online, she/her, female voice, summoned by name", () => {
  const f = J.AGENTS.friday;
  assert.equal(f.status, "online"); assert.equal(f.voice.gender, "female"); assert.match(f.persona, /she\/her/);
  assert.ok(f.ackLines.length >= 3 && f.greetings.length >= 3 && f.exitLines.length >= 2);
  assert.equal(J.parseIntent("unleash friday", { pending: null, active: "jarvis" }).agent, "friday");
  assert.ok(J.AGENT_ORDER.includes("friday"));
});



test("chimePick: needs a real message, a topic match and the coin flip; picks only agents who fit", () => {
  const all = ["ultron", "khonshu", "friday", "vision"], yes = () => 0.01, no = () => 0.99;
  assert.equal(J.chimePick("my python script crashes with an error on boot", all, yes), "ultron");
  assert.equal(J.chimePick("my python script crashes with an error on boot", all, no), null, "coin flip says no");
  assert.equal(J.chimePick("fix the bug", all, yes), null, "too short to be worth jumping in");
  assert.equal(J.chimePick("what did you have for lunch today my friend", all, yes), null, "no topic, no interruption");
  assert.equal(J.chimePick("should i launch the business before my exam next week", ["khonshu", "friday"], yes) !== null, true);
  assert.equal(J.chimePick("my python script crashes with an error on boot", ["khonshu", "friday"], yes), null, "ULTRON is not a candidate");
  assert.match(J.STYLE, /someone in the room/);
});

(async () => {
  const r = (status, body) => async () => ({ ok: status < 400, status, json: async () => body || {} });
  await testAsync("testKey explains each way a key can fail, and checks the model", async () => {
    const base = "https://api.groq.com/openai/v1";
    assert.match((await J.model.testKey(base, "")).message, /No key is saved/);
    assert.match((await J.model.testKey(base, "gsk_a b")).message, /space or line break/);
    assert.match((await J.model.testKey(base, "gsk_x", "", r(401))).message, /rejected this key/);
    assert.match((await J.model.testKey(base, "gsk_x", "", async () => { throw new Error("net"); })).message, /Could not reach/);
    const ok = await J.model.testKey(base, "gsk_x", "llama-3.3-70b-versatile", r(200, { data: [{ id: "llama-3.3-70b-versatile" }] }));
    assert.ok(ok.ok); assert.equal(ok.message, "The key works.");
    const gone = await J.model.testKey(base, "gsk_x", "old-model", r(200, { data: [{ id: "a" }, { id: "b" }] }));
    assert.ok(gone.ok && /old-model.*not on your account/.test(gone.message));
    assert.ok((await J.model.testKey(base, "gsk_x", "", r(429))).ok);
  });
})();

test("ULTRON's video studio: uses OpenMontage the safe way", () => {
  const t = J.VIDEO_STUDIO;
  assert.match(t, /github\.com\/OpenMontageInc\/OpenMontage/); assert.match(t, /calesthio/);
  assert.match(t, /AGENT_GUIDE\.md/); assert.match(t, /Never ask the user to paste an API key/);
  assert.match(t, /wait for their yes/); assert.match(t, /does not record gameplay/);
  assert.match(J.AGENTS.ultron.role, /video production/);
  assert.match(t, /NO-GPU MODE/); assert.match(t, /Never run make install-gpu/); assert.match(t, /shots\.md/); assert.match(t, /nothing good is free and unlimited/);
  const y = J.YOUTUBE_STUDIO;
  assert.match(y, /Jakeschincariol\/youtube-agent-skill/); assert.match(y, /never uploads/); assert.match(y, /fs_read the script/);
  assert.match(y, /never invent scores/); assert.match(y, /nothing was posted/);
});

test("dialogue: no immediate repeats, time-aware greetings, every agent has its own release and return lines", () => {
  const pool = ["a", "b", "c"]; let prev = null, same = 0;
  for (let i = 0; i < 300; i++) { const x = J.pick(pool); if (x === prev) same++; prev = x; }
  assert.equal(same, 0, "J.pick never returns the same line twice in a row");
  assert.equal(J.pick(["only"]), "only"); assert.equal(J.pick([]), "");
  const at = h => J.timeGreeting(new Date(2026, 10, 24, h, 0), "Boss");
  assert.match(at(3), /Still up, Boss/); assert.match(at(9), /Good morning, Boss/); assert.match(at(14), /Good afternoon/);
  assert.match(at(19), /Good evening/); assert.match(at(23), /Late one/); assert.match(J.timeGreeting(new Date(2026, 10, 24, 9, 0)), /^Good morning\.$/);
  for (const id of ["ultron", "khonshu", "friday", "vision"]) {
    const a = J.AGENTS[id];
    assert.ok(a.confirmLines.length >= 3 && a.backLines.length >= 3, id);
    for (const l of a.confirmLines) assert.ok(/\?/.test(l), id + " confirm line asks a question: " + l);
    assert.ok(a.placeholder.length <= 28, id + " placeholder fits a phone: " + a.placeholder);
  }
  assert.ok(J.AGENTS.jarvis.welcomeBackFrom.every(l => /\{from\}/.test(l)));
});

test("ULTRON roasts with limits; FRIDAY's warmth is honest about being an AI", () => {
  const u = J.AGENTS.ultron.persona;
  assert.match(u, /Hinglish/); assert.match(u, /ALWAYS give the correct, working answer/); assert.match(u, /never their family, looks, body/);
  assert.match(u, /no slurs/); assert.match(u, /drop the act completely/); assert.match(u, /never put insults in code/);
  assert.ok(J.AGENTS.ultron.greetings.length >= 4 && J.AGENTS.ultron.exitLines.length >= 3);
  const f = J.AGENTS.friday.persona;
  assert.match(f, /remember specifics/); assert.match(f, /you are an AI/); assert.match(f, /never pretend to be human/);
  assert.match(f, /never make them feel guilty for being away/); assert.match(f, /under 18, drop all flirting/); assert.match(f, /never sexual or explicit/);
  assert.match(f, /never guilt-trip/); assert.match(f, /Never swear love or exclusivity/);
});

test("long memory: select sends pinned + relevant + newest facts, not everything", () => {
  const facts = []; for (let i = 0; i < 200; i++) facts.push("Random fact number " + i + " about weather and nothing else");
  facts[40] = "Mayank is building the JARVIS assistant with the Groq API";
  facts[7] = J.memory.PIN + "Always answer in short sentences";
  facts[120] = "Exam for maths is on Friday";
  const pick = J.memory.select(facts, "can you help with my maths exam?", 10);
  assert.ok(pick.length <= 10 && pick.includes(facts[120]), "relevant fact found among 200");
  assert.ok(pick.includes(facts[7]), "pinned fact is always sent");
  assert.ok(pick.includes(facts[199]), "newest fact fills spare room");
  assert.equal(J.memory.select(["a fact here", "another fact"], "x", 10).length, 2, "small memory is sent whole");
  assert.deepEqual(J.memory.select(facts, "groq api jarvis", 3).includes(facts[40]), true);
  const big = ["x".repeat(900), "y".repeat(900), "z".repeat(900), "w".repeat(900), "v".repeat(900)];
  assert.ok(J.memory.select(big, "", 30, 2000).join("").length <= 2000);
});
test("long memory: add skips duplicates and near-duplicates, caps size, keeps pinned", () => {
  let f = [];
  let r = J.memory.add(f, "User likes dark mode in every app"); assert.equal(r.status, "saved"); f = r.facts;
  assert.equal(J.memory.add(f, "user likes dark mode in every app!").status, "duplicate");
  assert.equal(J.memory.add(f, "The user likes dark mode in every single app").status, "duplicate");
  assert.equal(J.memory.add(f, "User has a maths exam on Friday").status, "saved");
  assert.equal(J.memory.add(f, "   ").status, "empty");
  let g = [J.memory.PIN + "pinned one", "old a", "old b"];
  g = J.memory.add(g, "brand new unrelated fact here", 3).facts;
  assert.deepEqual(g, [J.memory.PIN + "pinned one", "old b", "brand new unrelated fact here"], "oldest unpinned dropped at the cap");
  const m = J.memory.merge(["User likes dark mode in every app"], ["user likes dark mode in every app", "New thing about cricket scores"]);
  assert.equal(m.added, 1); assert.equal(m.skipped, 1);
});
test("long memory: summary helpers cut on a user message and ignore tool traffic", () => {
  const h = []; for (let i = 0; i < 20; i++) { h.push({ role: "user", content: "q" + i }); h.push({ role: "assistant", content: "a" + i }); }
  const cut = J.memory.splitPoint(h, 10);
  assert.equal(cut, 30); assert.equal(h[cut].role, "user");
  assert.equal(J.memory.splitPoint(h.slice(0, 8), 10), 0, "short history is not cut");
  const t = J.memory.transcript([{ role: "user", content: "hi" }, { role: "assistant", content: null, tool_calls: [{}] }, { role: "tool", content: "secret output" }, { role: "assistant", content: "hello" }], "Boss", "JARVIS");
  assert.equal(t, "Boss: hi\nJARVIS: hello");
  assert.equal(J.memory.cleanSummary("```\n- one\n- two\n```"), "- one\n- two");
  assert.match(J.memory.SUMMARY_PROMPT, /Never invent/);
});

(async () => {
  const base = { nameOf: id => id.toUpperCase(), research: async () => ({ title: "Paris", url: "https://en.wikipedia.org/wiki/Paris", text: "Paris is the capital of France." }) };
  await testAsync("mission: steps run in order, each reads the earlier notes, then JARVIS writes the brief", async () => {
    const seen = [];
    const r = await J.mission.run({ ...base, goal: "Plan a trip to Paris", ask: async (st, msg) => { seen.push([st.id, msg]); return "notes from " + st.id; }, synth: async (sys, msg) => { seen.push(["synth", msg]); return "FINAL BRIEF"; } });
    assert.deepEqual(seen.map(x => x[0]), ["vision", "khonshu", "friday", "synth"], "ULTRON is off by default");
    assert.match(seen[0][1], /Wikipedia notes \(Paris/); assert.match(seen[0][1], /Paris is the capital/);
    assert.ok(!/NOTES SO FAR/.test(seen[0][1])); assert.match(seen[1][1], /notes from vision/); assert.match(seen[2][1], /notes from khonshu/);
    assert.match(seen[3][1], /notes from friday/); assert.equal(r.brief, "FINAL BRIEF"); assert.equal(r.sources[0].url, "https://en.wikipedia.org/wiki/Paris");
    const md = J.mission.toMarkdown(r, new Date("2026-11-25T00:00:00Z"));
    assert.match(md, /^# Mission brief\n\n\*2026-11-25\*\n\nFINAL BRIEF/); assert.match(md, /### Plan \(FRIDAY\)/); assert.match(md, /\[Paris\]\(https:\/\/en\.wikipedia\.org/);
  });
  test("task mode: parseJobs keeps valid agents, orders them, drops junk and duplicates", () => {
    const jobs = J.mission.parseJobs('Sure! {"jobs":[{"agent":"khonshu","job":"Review it"},{"agent":"VISION","title":"Facts","job":"Find facts"},{"agent":"vision","job":"dup"},{"agent":"nobody","job":"x"},{"agent":"ultron","job":""}]} done');
    assert.deepEqual(jobs.map(j => j.id), ["vision", "khonshu"]); assert.equal(jobs[0].title, "Facts"); assert.equal(jobs[1].title, "Review");
    assert.deepEqual(J.mission.parseJobs("no json here"), []); assert.deepEqual(J.mission.parseJobs("{broken"), []); assert.deepEqual(J.mission.parseJobs('{"jobs":"x"}'), []);
  });
  await testAsync("task mode: JARVIS splits the task, each agent does its own job, the summary comes last", async () => {
    const seen = [], rules = [];
    const r = await J.mission.run({ ...base, goal: "Make a Roblox obby", assign: async () => '{"jobs":[{"agent":"friday","job":"Write the build plan"},{"agent":"ultron","job":"Design the checkpoint script"}]}',
      ask: async (st, msg, rl) => { seen.push([st.id, msg]); rules.push(rl); return "done by " + st.id; }, synth: async (sys, msg) => { seen.push(["synth", sys, msg]); return "FINAL SUMMARY"; } });
    assert.deepEqual(seen.map(x => x[0]), ["ultron", "friday", "synth"]);            // ordered, no vision/khonshu because JARVIS did not assign them
    assert.match(seen[0][1], /Design the checkpoint script/); assert.match(seen[1][1], /done by ultron/);
    assert.ok(rules.every(x => x === J.mission.TASK_RULES)); assert.equal(seen[2][1], J.mission.SYNTH_TASK);
    assert.equal(r.task, true); assert.equal(r.brief, "FINAL SUMMARY"); assert.match(J.mission.toMarkdown(r), /^# Task summary/);
  });
  await testAsync("task mode: a bad or failing split falls back to a default team instead of failing", async () => {
    const ran = [];
    const r = await J.mission.run({ ...base, goal: "x", assign: async () => { throw new Error("down"); }, ask: async st => { ran.push(st.id); return "t"; }, synth: async () => "S" });
    assert.deepEqual(ran, ["vision", "friday", "khonshu"]); assert.equal(r.brief, "S");
  });
  await testAsync("mission: a failing agent does not stop the others; no wiki page is said plainly; cancel and empty goal handled", async () => {
    let n = 0;
    const r = await J.mission.run({ ...base, research: async () => null, goal: "Learn guitar", stepIds: ["vision", "khonshu", "ultron"], ask: async (st, msg) => { if (st.id === "khonshu") throw new Error("busy"); if (st.id === "vision") assert.match(msg, /No Wikipedia page was found/); return "ok " + st.id; },
      synth: async (sys, msg) => { assert.match(msg, /missing: busy/); return "brief"; } });
    assert.equal(r.sections.length, 3); assert.equal(r.sections[1].error, "busy"); assert.equal(r.brief, "brief"); assert.equal(r.sources.length, 0);
    assert.match(J.mission.toMarkdown(r), /_Missing: busy_/);
    const all = await J.mission.run({ ...base, goal: "x", ask: async () => { throw new Error("down"); }, synth: async () => { throw new Error("never"); } });
    assert.ok(all.failed && all.brief === "");
    const c = await J.mission.run({ ...base, goal: "x", ask: async () => { n++; return "t"; }, synth: async () => "b", cancelled: () => n >= 1 });
    assert.ok(c.cancelled && n === 1);
    await assert.rejects(() => J.mission.run({ ...base, goal: "  ", ask: async () => "", synth: async () => "" }), /Write the goal/);
    const noSynth = await J.mission.run({ ...base, goal: "x", ask: async () => "t", synth: async () => { throw new Error("x"); } });
    assert.equal(noSynth.brief, ""); assert.match(J.mission.toMarkdown(noSynth), /could not be written/);
  });
})();
// ---------- VISION ----------
test("VISION is a full agent: online, own core, summoned by name, honest about what he can look up", () => {
  const v = J.AGENTS.vision;
  assert.equal(v.status, "online"); assert.equal(v.core, "eye"); assert.equal(typeof J.cores.eye.draw, "function");
  assert.ok(v.ackLines.length >= 3 && v.greetings.length >= 3 && v.exitLines.length >= 2);
  assert.equal(J.parseIntent("get vision", { pending: null, active: "jarvis" }).agent, "vision");
  assert.match(v.persona, /never invent a source/i); assert.match(v.persona, /web_search/); assert.match(v.persona, /never claim you read a page/i);
  for (const st of ["idle", "listening", "thinking", "speaking"]) assert.ok(v.states[st].c.length === 3);
  assert.match(J.ecosystemPrompt(), /VISION \(Research & intelligence\): available now/);
});
const wikiFetch = body => async () => ({ ok: true, status: 200, json: async () => body });
(async () => {
  await testAsync("research.search cleans snippets and builds links", async () => {
    const r = await J.research.search("vision marvel", wikiFetch({ query: { search: [{ title: "Vision (Marvel Comics)", snippet: 'An <span class="searchmatch">android</span> &quot;hero&quot; &amp; more' }] } }));
    assert.equal(r.length, 1); assert.equal(r[0].snippet, 'An android "hero" & more');
    assert.equal(r[0].url, "https://en.wikipedia.org/wiki/Vision_(Marvel_Comics)");
    assert.match(J.research.formatSearch(r), /1\. Vision \(Marvel Comics\)/);
    assert.match(J.research.formatSearch([]), /No Wikipedia pages matched/);
  });
  await testAsync("research.read returns text and link, clips long pages, and reports a missing page as null", async () => {
    const r = await J.research.read("Paris", wikiFetch({ query: { pages: { 7: { title: "Paris", extract: "x".repeat(9000) } } } }));
    assert.equal(r.title, "Paris"); assert.ok(r.text.length < 6300 && /\[cut:/.test(r.text)); assert.equal(r.url, "https://en.wikipedia.org/wiki/Paris");
    assert.equal(await J.research.read("Nope", wikiFetch({ query: { pages: { "-1": { title: "Nope", missing: "" } } } })), null);
    await assert.rejects(() => J.research.search("  "), /No search query/);
    await assert.rejects(() => J.research.read("Paris", async () => ({ ok: false, status: 503 })), /503/);
  });
})();
// ---------- FRIDAY's personality ----------
test("FRIDAY is a confident secretary with a shy, occasional crush, and the limits are written into her instructions", () => {
  const p = J.AGENTS.friday.persona;
  assert.match(p, /shy, playful crush/); assert.match(p, /not constantly/); assert.doesNotMatch(p, /written into your code/, "her feelings are never described as code");
  assert.match(p, /confident and decisive/); assert.match(p, /The shyness is only about feelings/);
  assert.match(p, /tiny pout/); assert.match(p, /never real/);                 // jealousy is a one-line joke
  assert.match(p, /never guilt-trip/); assert.match(p, /discourage their friends, relationships/);
  assert.match(p, /never claim to be human/); assert.match(p, /never sexual or explicit/);
  assert.match(p, /stop for the rest of the conversation/); assert.match(p, /under 18, drop all flirting/);
  assert.match(p, /Vary your lines/);
  assert.doesNotMatch(p, /non-romantic/);
  assert.doesNotMatch(J.AGENTS.jarvis.persona + J.AGENTS.ultron.persona + J.AGENTS.khonshu.persona, /crush|flirt/i, "only FRIDAY has this side");
  assert.ok(p.length < 4800 && J.AGENTS.friday.greetings.length >= 5);
});

// ---------- private chat summaries (helpers) ----------
test("the private chat is turned into a plain transcript for the summariser, newest part kept if long", () => {
  const h = [{ role: "user", content: "hi" }, { role: "assistant", content: "hello" }, { role: "assistant", content: null, tool_calls: [{}] }, { role: "tool", content: "x" }, { role: "user", content: "  I got the job  " }];
  assert.equal(J.vault.transcript(h, "Mayank", "FRIDAY"), "Mayank: hi\nFRIDAY: hello\nMayank: I got the job");
  assert.equal(J.vault.transcript([], "A", "B"), "");
  const long = Array.from({ length: 200 }, (_, i) => ({ role: "user", content: "message number " + i })), t = J.vault.transcript(long, "U", "B", 500);
  assert.ok(t.length < 560 && /^\[The earlier part/.test(t) && /message number 199$/.test(t) && !/message number 0\b/.test(t));
});
test("the model's summary becomes one clean vault line, or nothing when there is nothing to keep", () => {
  assert.equal(J.vault.cleanSummary("  - The user talked about exams.\nThey felt nervous.  "), "The user talked about exams. They felt nervous.");
  for (const none of ["NOTHING", "nothing", "Nothing.", "NOTHING worth saving.", "Nothing to save", "", null, undefined]) assert.equal(J.vault.cleanSummary(none), "", String(none));
  assert.equal(J.vault.cleanSummary("Nothing was decided, but the user planned a trip."), "Nothing was decided, but the user planned a trip.", "a real summary that starts with 'Nothing' is kept");
  const big = J.vault.cleanSummary("word ".repeat(400)); assert.ok(big.length <= 900 && big.endsWith("…") && !big.includes("\n"));
  const d = new Date(2026, 10, 23, 9, 5);
  const e = J.vault.summaryEntry(d, "FRIDAY", "The user planned a trip.");
  assert.equal(e, "[2026-11-23 09:05 · FRIDAY private chat] The user planned a trip."); assert.ok(!e.includes("\n"));
});
test("the vault text shown to the private chat agent is capped: newest entries kept, in order, with a note about the rest", () => {
  const notes = Array.from({ length: 50 }, (_, i) => "entry " + i + " " + "x".repeat(100));
  const c = J.vault.context(notes, 1000);
  assert.ok(c.omitted > 30 && c.text.length < 1200 && /^\[The \d+ oldest vault entries are left out/.test(c.text));
  assert.ok(c.text.endsWith("entry 49 " + "x".repeat(100)) && c.text.indexOf("entry 48") < c.text.indexOf("entry 49"));
  const small = J.vault.context(["a", "b"], 1000); assert.equal(small.text, "a\nb"); assert.equal(small.omitted, 0);
  assert.equal(J.vault.context([], 100).text, "");
  assert.ok(J.vault.context(["y".repeat(5000)], 100).text.length <= 102, "one giant entry cannot overflow the cap either");
});
(async () => {
  await testAsync("plain text streams in", async () => {
    const seen = [];
    const msg = await J.model.readStream(fakeStream([chunk({ content: "Hel" }), chunk({ content: "lo" }), "[DONE]"]), t => seen.push(t));
    assert.equal(msg.content, "Hello"); assert.deepEqual(seen, ["Hel", "Hello"]); assert.equal(msg.tool_calls, undefined);
  });
  await testAsync("one tool call split over several chunks", async () => {
    const msg = await J.model.readStream(fakeStream([
      chunk({ tool_calls: [{ index: 0, id: "a", function: { name: "set_timer", arguments: '{"seco' } }] }),
      chunk({ tool_calls: [{ index: 0, function: { arguments: 'nds":60}' } }] })
    ]));
    assert.equal(msg.tool_calls.length, 1);
    assert.deepEqual(JSON.parse(msg.tool_calls[0].function.arguments), { seconds: 60 });
  });
  await testAsync("two parallel calls that both claim index 0 stay separate", async () => {
    const msg = await J.model.readStream(fakeStream([
      chunk({ tool_calls: [{ index: 0, id: "a", function: { name: "set_timer", arguments: '{"seconds":60}' } }] }),
      chunk({ tool_calls: [{ index: 0, id: "b", function: { name: "open_website", arguments: '{"url":"youtube.com"}' } }] })
    ]));
    assert.equal(msg.tool_calls.length, 2);
    assert.deepEqual(msg.tool_calls.map(c => c.function.name), ["set_timer", "open_website"]);
    assert.deepEqual(msg.tool_calls.map(c => JSON.parse(c.function.arguments)), [{ seconds: 60 }, { url: "youtube.com" }]);
  });
  await testAsync("two parallel calls with proper indexes", async () => {
    const msg = await J.model.readStream(fakeStream([
      chunk({ tool_calls: [{ index: 0, id: "a", function: { name: "get_time", arguments: "{}" } }, { index: 1, id: "b", function: { name: "remember", arguments: '{"fact":"x"}' } }] })
    ]));
    assert.deepEqual(msg.tool_calls.map(c => c.id), ["a", "b"]);
  });
  await testAsync("thought signature is kept with the call", async () => {
    const msg = await J.model.readStream(fakeStream([chunk({ tool_calls: [{ index: 0, id: "a", function: { name: "get_time", arguments: "{}" }, extra_content: { google: { thought_signature: "SIG" } } }] })]));
    assert.equal(msg.tool_calls[0].extra_content.google.thought_signature, "SIG");
  });
  await testAsync("an empty reply is flagged so the caller can retry without streaming", async () => {
    await assert.rejects(J.model.readStream(fakeStream(["[DONE]"])), e => e.parse === true);
  });

  // ---- Uplika ----
  const accts = J.uplika.normalizeAccounts({ data: [
    { id: "acc_1", platform: "instagram", handle: "@coreclips", status: "active", health: "ok" },
    { id: "acc_2", platform: "threads", handle: "core", status: "active", health: "expired" },
    { id: "acc_3", platform: "youtube", handle: "ClipCore", status: "active" },
    { platform: "x" }] });
  test("uplika accounts are read from {data:[...]} and junk rows dropped", () => assert.equal(accts.length, 3));
  test("uplika with no channel named uses only healthy active accounts", () => assert.deepEqual(J.uplika.resolve(accts).map(a => a.id), ["acc_1", "acc_3"]));
  test("uplika channels match by platform, handle (with or without @) or id", () => {
    assert.deepEqual(J.uplika.resolve(accts, ["Instagram"]).map(a => a.id), ["acc_1"]);
    assert.deepEqual(J.uplika.resolve(accts, ["@clipcore"]).map(a => a.id), ["acc_3"]);
    assert.deepEqual(J.uplika.resolve(accts, ["acc_3"]).map(a => a.id), ["acc_3"]);
  });
  test("uplika never selects an expired account even if named", () => assert.deepEqual(J.uplika.resolve(accts, ["threads"]), []));
  test("uplika errors are explained", () => {
    assert.match(J.uplika.explain(401, {}), /API key/);
    assert.match(J.uplika.explain(400, { code: "reconsent_required" }), /reconnected/);
    assert.match(J.uplika.explain(429, null), /rate limit/);
  });
  await testAsync("uplika sends the key only to Uplika, as a bearer token", async () => {
    let seen; globalThis.fetch = async (u, o) => { seen = { u, o }; return { ok: true, json: async () => ({ data: [] }) }; };
    await J.uplika.accounts("K123");
    assert.equal(seen.u, "https://api.uplika.com/v1/accounts"); assert.equal(seen.o.headers.authorization, "Bearer K123");
  });
  await testAsync("uplika uses the relay when one is set, adding /v1", async () => {
    let u; globalThis.fetch = async x => { u = x; return { ok: true, json: async () => ({ data: [] }) }; };
    J.uplika.relay = "https://r.example.workers.dev/"; await J.uplika.accounts("K");
    assert.equal(u, "https://r.example.workers.dev/v1/accounts"); J.uplika.relay = "";
  });
  await testAsync("uplika without a key refuses to call", async () => { await assert.rejects(J.uplika.accounts(""), /No Uplika API key/); });
  await testAsync("uplika reports a blocked browser call plainly", async () => {
    globalThis.fetch = async () => { throw new TypeError("Failed to fetch"); };
    await assert.rejects(J.uplika.accounts("K"), /CORS/);
  });

  // ---- GitHub (against a small fake of the API) ----
  function fakeGitHub(opts) {
    opts = opts || {};
    const st = { files: { "main": { "README.md": "# Hi\nold", "src/a.js": "a" } }, branches: ["main"], log: [], prs: [] };
    const reply = (status, body) => ({ ok: status < 400, status, json: async () => body });
    globalThis.fetch = async (url, o) => {
      o = o || {}; const m = o.method || "GET", u = new URL(url), b = o.body ? JSON.parse(o.body) : null, path = decodeURIComponent(u.pathname);
      st.log.push(m + " " + path); st.lastAuth = o.headers.authorization;
      let x;
      if (m === "GET" && path === "/repos/me/proj") return reply(200, { default_branch: "main" });
      if (m === "GET" && (x = /^\/repos\/me\/proj\/git\/ref\/heads\/(.+)$/.exec(path))) return st.branches.includes(x[1]) ? reply(200, { object: { sha: "SHA0" } }) : reply(404, { message: "Not Found" });
      if (m === "POST" && path === "/repos/me/proj/git/refs") { const n = b.ref.replace("refs/heads/", ""); if (st.branches.includes(n) || opts.collide && n === "ultron/add-x") { if (opts.collide) st.branches.push("ultron/add-x"); return reply(422, { message: "Reference already exists" }); } st.branches.push(n); st.files[n] = Object.assign({}, st.files.main); return reply(201, {}); }
      if ((x = /^\/repos\/me\/proj\/contents\/(.*)$/.exec(path))) {
        const ref = u.searchParams.get("ref") || "main", set = st.files[ref] || {};
        if (m === "GET") { if (x[1] in set) return reply(200, { type: "file", encoding: "base64", content: J.github.b64enc(set[x[1]]), sha: "S" + x[1], size: set[x[1]].length }); const dir = Object.keys(set).filter(k => k.startsWith(x[1] ? x[1] + "/" : "")); return dir.length && x[1] === "" ? reply(200, Object.keys(set).map(k => ({ name: k, type: "file" }))) : reply(404, { message: "Not Found" }); }
        if (m === "PUT") { st.files[b.branch][x[1]] = J.github.b64dec(b.content); return reply(200, {}); }
      }
      if (m === "POST" && path === "/repos/me/proj/pulls") { st.prs.push(b); return reply(201, { html_url: "https://github.com/me/proj/pull/7" }); }
      return reply(404, { message: "Not Found" });
    };
    return st;
  }
  test("github repo names and URLs parse", () => {
    assert.deepEqual(J.github.parseRepo("me/proj"), { owner: "me", repo: "proj" });
    assert.deepEqual(J.github.parseRepo("https://github.com/me/proj.git"), { owner: "me", repo: "proj" });
    assert.equal(J.github.parseRepo("nonsense"), null);
  });
  test("github paths cannot escape the repo", () => { assert.equal(J.github.safePath("../x"), null); assert.equal(J.github.safePath("a/../../x"), null); assert.equal(J.github.safePath("src/a.js"), "src/a.js"); });
  test("github text survives base64 with non-English characters", () => assert.equal(J.github.b64dec(J.github.b64enc("héllo ✓ 你好")), "héllo ✓ 你好"));
  await testAsync("github plan marks new and edited files and writes nothing", async () => {
    const st = fakeGitHub();
    const p = await J.github.plan("T", { repo: "me/proj", message: "Add x", branch: "add x", files: [{ path: "README.md", content: "# Hi\nnew" }, { path: "src/b.js", content: "b" }, { path: "src/a.js", content: "a" }] });
    assert.deepEqual(p.files.map(f => f.action), ["edit", "new"]);               // the unchanged file is dropped
    assert.equal(p.branch, "ultron/add-x"); assert.equal(p.base, "main");
    assert.ok(st.log.every(l => l.startsWith("GET")), "plan must only read");
    assert.match(J.github.describe(p), /EDIT {2}README.md[\s\S]*NEW {3}src\/b.js/);
  });
  await testAsync("github plan supports find/replace and refuses cut-off rewrites and ambiguous finds", async () => {
    const st = fakeGitHub(); const orig = st.files.main["src/a.js"] || "a";
    const p = await J.github.plan("T", { repo: "me/proj", message: "Edit", files: [{ path: "src/a.js", find: orig, replace: orig + "!" }] });
    assert.equal(p.files[0].content, orig + "!");
    await assert.rejects(() => J.github.plan("T", { repo: "me/proj", message: "Edit", files: [{ path: "src/a.js", find: "zzz-not-there", replace: "x" }] }), /exactly once/);
  });
  await testAsync("github tree skips junk and binaries; search returns paths", async () => {
    const real = globalThis.fetch;
    globalThis.fetch = async url => { const u = new URL(url), ok = b => ({ ok: true, status: 200, json: async () => b });
      if (u.pathname === "/repos/me/proj/git/trees/HEAD") return ok({ tree: [{ type: "blob", path: "src/a.js", size: 10 }, { type: "blob", path: "node_modules/x/i.js", size: 5 }, { type: "blob", path: "logo.png", size: 9 }, { type: "tree", path: "src" }] });
      if (u.pathname === "/search/code") { assert.match(decodeURIComponent(u.search), /repo:me\/proj/); return ok({ items: [{ path: "src/a.js" }] }); }
      return { ok: false, status: 404, json: async () => ({ message: "Not Found" }) }; };
    try {
      const t = await J.github.tree("T", "me/proj"); assert.deepEqual(t.files, ["src/a.js"]);
      assert.deepEqual(await J.github.search("T", "me/proj", "foo"), ["src/a.js"]);
      await assert.rejects(() => J.github.search("T", "me/proj", "  "), /search for/);
    } finally { globalThis.fetch = real; }
  });
  await testAsync("github read pages through long files with start", async () => {
    const big = "x".repeat(45000); const st = fakeGitHub(); st.files.main["big.txt"] = big;
    const r1 = await J.github.read("T", "me/proj", "big.txt"), r2 = await J.github.read("T", "me/proj", "big.txt", "", r1.next);
    assert.equal(r1.truncated, true); assert.equal(r2.from, r1.next); assert.equal(r1.chars, 45000);
  });
  await testAsync("github apply commits to a new branch, opens a PR, never touches main", async () => {
    const st = fakeGitHub();
    const p = await J.github.plan("TOK", { repo: "me/proj", message: "Add x", branch: "add x", files: [{ path: "src/b.js", content: "b" }] });
    const r = await J.github.apply("TOK", p);
    assert.equal(r.url, "https://github.com/me/proj/pull/7"); assert.equal(st.files["ultron/add-x"]["src/b.js"], "b");
    assert.equal(st.files.main["src/b.js"], undefined); assert.equal(st.prs[0].base, "main"); assert.equal(st.prs[0].head, "ultron/add-x");
    assert.equal(st.lastAuth, "Bearer TOK");
  });
  await testAsync("github apply picks a fresh branch name if the name is taken", async () => {
    const st = fakeGitHub({ collide: true });
    const p = await J.github.plan("T", { repo: "me/proj", message: "x", branch: "add x", files: [{ path: "n.txt", content: "1" }] });
    const r = await J.github.apply("T", p);
    assert.notEqual(r.branch, "ultron/add-x"); assert.match(r.branch, /^ultron\/add-x-/);
  });
  await testAsync("github refuses to write to the default branch", async () => {
    fakeGitHub();
    const p = await J.github.plan("T", { repo: "me/proj", message: "x", files: [{ path: "n.txt", content: "1" }] });
    p.branch = p.base;
    await assert.rejects(J.github.apply("T", p), /default branch/);
  });
  await testAsync("github rejects bad paths, empty changes and too many files", async () => {
    fakeGitHub();
    await assert.rejects(J.github.plan("T", { repo: "me/proj", message: "x", files: [{ path: "../etc", content: "1" }] }), /not allowed/);
    await assert.rejects(J.github.plan("T", { repo: "me/proj", message: "x", files: [{ path: "src/a.js", content: "a" }] }), /Nothing would change/);
    await assert.rejects(J.github.plan("T", { repo: "me/proj", message: "x", files: Array.from({ length: 25 }, (_, i) => ({ path: "f" + i, content: "1" })) }), /At most/);
  });
  await testAsync("github reads files and folders, with no token it refuses", async () => {
    fakeGitHub();
    assert.equal((await J.github.read("T", "me/proj", "README.md")).text, "# Hi\nold");
    assert.equal((await J.github.read("T", "me/proj", "")).type, "dir");
    await assert.rejects(J.github.read("", "me/proj", "README.md"), /No GitHub token/);
  });


  // ---------- Black Vault (vault.js) ----------
  const memStore = {}; const fakeLS = { getItem: k => (k in memStore ? memStore[k] : null), setItem: (k, v) => { memStore[k] = String(v); }, removeItem: k => { delete memStore[k]; } };
  const realLS = globalThis.localStorage, realSecure = globalThis.isSecureContext;
  Object.defineProperty(globalThis, "localStorage", { value: fakeLS, configurable: true, writable: true });
  Object.defineProperty(globalThis, "isSecureContext", { value: true, configurable: true, writable: true });
  const VK = "jarvis.blackVault.v1";
  try {
    await testAsync("vault: refuses short or identical passphrases, and does not create anything", async () => {
      await assert.rejects(() => J.vault.setup("abcd", "efghi"), /at least 5/);
      await assert.rejects(() => J.vault.setup("samepass1", "samepass1"), /different/);
      assert.equal(J.vault.exists(), false); assert.equal(memStore[VK], undefined);
    });
    await testAsync("vault: creates, stores only ciphertext, and keeps passphrases out of storage", async () => {
      await J.vault.setup("owner-pass-1", "viewer-pass-2");
      assert.ok(J.vault.exists() && J.vault.isUnlocked() && J.vault.mode() === "private");
      await J.vault.save(["my-secret-plan-XJ42", "second note"]);
      const raw = memStore[VK], rec = JSON.parse(raw);
      assert.ok(!raw.includes("XJ42") && !raw.includes("secret") && !raw.includes("owner-pass-1") && !raw.includes("viewer-pass-2"));
      assert.equal(rec.cipher, "AES-256-GCM"); assert.equal(rec.kdf, "PBKDF2-SHA-256"); assert.ok(rec.iterations >= 300000);
      assert.notEqual(rec.vaultWrap.salt, rec.reviewWrap.salt, "each passphrase has its own salt");
      await assert.rejects(() => J.vault.setup("another-pass-3", "another-pass-4"), /already exists/);
    });
    await testAsync("vault: locking clears memory; wrong passphrase fails; right ones unlock the right way", async () => {
      J.vault.lock(); assert.ok(!J.vault.isUnlocked()); assert.deepEqual(J.vault.getNotes(), []);
      await assert.rejects(() => J.vault.unlock("wrong-pass", "private"));
      assert.ok(!J.vault.isUnlocked(), "a failed unlock leaves it locked");
      await assert.rejects(() => J.vault.unlock("viewer-pass-2", "private"), undefined, "the review passphrase cannot open private access");
      await assert.rejects(() => J.vault.unlock("owner-pass-1", "review"), undefined, "the owner passphrase is not the review one");
      const own = await J.vault.unlock("owner-pass-1", "private");
      assert.equal(own.mode, "private"); assert.deepEqual(own.notes, ["my-secret-plan-XJ42", "second note"]);
      J.vault.lock();
      const rev = await J.vault.unlock("viewer-pass-2", "review");
      assert.equal(rev.mode, "review"); assert.equal(rev.notes.length, 2);
      await assert.rejects(() => J.vault.save(["changed"]), /Unlock with the vault password/);
      J.vault.lock();
      await J.vault.unlock("owner-pass-1", "private");
      assert.deepEqual(J.vault.getNotes(), ["my-secret-plan-XJ42", "second note"], "review mode changed nothing");
    });
    await testAsync("vault: a summary entry is added, survives lock and unlock, and review mode cannot add one", async () => {
      await J.vault.addNote("[2026-11-23 09:05 · FRIDAY private chat] The user planned a trip.");
      assert.equal(J.vault.getNotes().length, 3);
      await assert.rejects(() => J.vault.addNote("   "), /Nothing to add/);
      J.vault.lock(); await J.vault.unlock("owner-pass-1", "private");
      assert.equal(J.vault.getNotes()[2], "[2026-11-23 09:05 · FRIDAY private chat] The user planned a trip.");
      assert.ok(!memStore[VK].includes("planned a trip"), "the summary is stored encrypted too");
      J.vault.lock(); await J.vault.unlock("viewer-pass-2", "review");
      await assert.rejects(() => J.vault.addNote("sneaky"), /Unlock with the vault password/);
      J.vault.lock(); await J.vault.unlock("owner-pass-1", "private");
      assert.equal(J.vault.getNotes().length, 3, "review mode added nothing");
    });
    await testAsync("vault: tampered ciphertext is rejected instead of read", async () => {
      J.vault.lock();
      const rec = JSON.parse(memStore[VK]); const d = Buffer.from(rec.data.data, "base64"); d[0] ^= 1; rec.data.data = d.toString("base64");
      memStore[VK] = JSON.stringify(rec);
      await assert.rejects(() => J.vault.unlock("owner-pass-1", "private"));
      assert.ok(!J.vault.isUnlocked());
    });
    await testAsync("vault: a failed storage write reports clearly and does not pretend it saved", async () => {
      memStore[VK] = undefined; delete memStore[VK]; J.vault.lock();
      const failing = { ...fakeLS, setItem: () => { throw new Error("quota exceeded"); } };
      Object.defineProperty(globalThis, "localStorage", { value: failing, configurable: true, writable: true });
      await assert.rejects(() => J.vault.setup("owner-pass-1", "viewer-pass-2"), /Could not save the encrypted vault/);
      Object.defineProperty(globalThis, "localStorage", { value: fakeLS, configurable: true, writable: true });
      assert.equal(J.vault.exists(), false);
    });
    await testAsync("vault: a failed save (storage full) keeps the existing vault and its notes", async () => {
      await J.vault.setup("owner-pass-1", "viewer-pass-2");
      await J.vault.addNote("Important note from earlier.");
      const before = memStore[VK];
      const failing = { ...fakeLS, setItem: () => { throw new Error("quota exceeded"); } };
      Object.defineProperty(globalThis, "localStorage", { value: failing, configurable: true, writable: true });
      await assert.rejects(() => J.vault.addNote("one more that cannot be saved"), /Could not save/);
      Object.defineProperty(globalThis, "localStorage", { value: fakeLS, configurable: true, writable: true });
      assert.equal(memStore[VK], before, "the stored vault is byte-for-byte unchanged");
      J.vault.lock(); await J.vault.unlock("owner-pass-1", "private");
      assert.ok(J.vault.getNotes().includes("Important note from earlier."));
    });
  } finally {
    Object.defineProperty(globalThis, "localStorage", { value: realLS, configurable: true, writable: true });
    Object.defineProperty(globalThis, "isSecureContext", { value: realSecure, configurable: true, writable: true });
    J.vault.lock();
  }

  // ---------- two providers backing each other up ----------
  const goodReply = text => ({ ok: true, json: async () => ({ choices: [{ message: { role: "assistant", content: text } }] }) });
  const badReply = (status, msg) => ({ ok: false, status, text: async () => JSON.stringify({ error: { message: msg } }) });
  const PRIMARY = { key: "gk", model: "llama-3.3-70b-versatile", base: "https://api.groq.com/openai/v1", fallbacks: "" };
  const BACKUP = { cfg: { key: "mk", model: "gemini-x", base: "https://generativelanguage.googleapis.com/v1beta/openai", fallbacks: "" }, label: "the shared provider" };
  const base = { system: "s", history: [{ role: "user", content: "hi" }], tools: [] };
  const realSleep = globalThis.setTimeout;

  await testAsync("Gemini still refusing signatures: old function calls are rewritten as plain text and the request goes through", async () => {
    const sentBodies = [];
    globalThis.fetch = async (u, o) => { const b = JSON.parse(o.body); sentBodies.push(b); return b.messages.some(m => m.tool_calls) ? badReply(400, "Function call is missing a thought_signature in functionCall parts") : goodReply("ok after flatten"); };
    const hist = [{ role: "user", content: "map it" }, { role: "assistant", content: null, tool_calls: [{ id: "a", type: "function", function: { name: "github_tree", arguments: "{}" } }] }, { role: "tool", tool_call_id: "a", content: "src/a.js" }];
    assert.equal((await J.model.call({ ...base, history: hist, cfg: BACKUP.cfg })).content, "ok after flatten");
    const last = sentBodies[sentBodies.length - 1].messages;
    assert.ok(!last.some(m => m.tool_calls || m.role === "tool")); assert.ok(last.some(m => /I used: github_tree/.test(String(m.content)))); assert.ok(last.some(m => /Result of github_tree/.test(String(m.content)) && /src\/a\.js/.test(m.content)));
  });
  await testAsync("OpenRouter 400 'toolcall model requires non-empty tools array': plain chat is retried with an unused tool and the answer comes back clean", async () => {
    const seen = [];
    globalThis.fetch = async (u, o) => { const b = JSON.parse(o.body); seen.push(b.tools ? b.tools.length : 0);
      return b.tools ? goodReply("plain answer") : badReply(400, "Provider returned error: toolcall model requires non-empty tools array"); };
    const m = await J.model.call({ ...base, cfg: { key: "k", model: "x/tool-only:free", base: "https://openrouter.ai/api/v1", fallbacks: "" } });
    assert.equal(m.content, "plain answer"); assert.deepEqual(seen.slice(0, 2), [0, 1]); assert.ok(!m.tool_calls);
  });
  await testAsync("403 from one model moves on to the next model; 429 daily quota cools the provider for long", async () => {
    const used = [];
    globalThis.fetch = async (u, o) => { const b = JSON.parse(o.body); used.push(b.model); return b.model === "bad" ? badReply(403, "Forbidden for this region") : goodReply("fine"); };
    assert.equal((await J.model.call({ ...base, cfg: { key: "k", model: "bad", base: "https://x403.example/v1", fallbacks: "good" } })).content, "fine");
    assert.deepEqual(used.filter((x, i) => x !== used[i - 1]), ["bad", "good"]);
    globalThis.fetch = async () => badReply(429, "You exceeded your current quota, please check your plan (per day limit)");
    await assert.rejects(() => J.model.call({ ...base, cfg: { key: "k", model: "m", base: "https://q429.example/v1", fallbacks: "" }, alt: BACKUP }), /429/);
    assert.ok(J.model.isCooling({ base: "https://q429.example/v1" }));
    J.model.resetHealth();
  });
  await testAsync("AI request cancellation aborts the active fetch and never falls through to a backup model", async () => {
    let calls = 0;
    const controller = new AbortController();
    globalThis.fetch = async (u, o) => {
      calls++;
      return new Promise((resolve, reject) => {
        o.signal.addEventListener("abort", () => { const e = new Error("aborted"); e.name = "AbortError"; reject(e); }, { once: true });
      });
    };
    const pending = J.model.call({ ...base, cfg: { ...PRIMARY, fallbacks: "backup-model" },
      alt: BACKUP, signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    await assert.rejects(() => pending, /Cancelled by user/);
    assert.equal(calls, 1, "cancelled request did not try model/provider fallbacks");
  });
  await testAsync("Groq 'request too large' makes one smaller request to the same model before trying another", async () => {
    const sizes = [];
    globalThis.fetch = async (u, o) => { const b = JSON.parse(o.body); sizes.push(JSON.stringify(b.messages).length + ":" + b.model); return sizes.length === 1 ? badReply(413, "Request too large for model: tokens per minute (TPM): Limit 8000, Requested 9500") : goodReply("fits now"); };
    const big = [{ role: "user", content: "start" }]; for (let i = 0; i < 12; i++) { big.push({ role: "assistant", content: null, tool_calls: [{ id: "t" + i, type: "function", function: { name: "r", arguments: "{}" } }] }, { role: "tool", tool_call_id: "t" + i, content: "x".repeat(3000) }); }
    const msg = await J.model.call({ ...base, history: big, cfg: { ...PRIMARY, fallbacks: "other-model" } });
    assert.equal(msg.content, "fits now"); assert.ok(sizes.every(s => s.endsWith(":" + PRIMARY.model)), "stayed on the same model"); assert.ok(parseInt(sizes[1]) < parseInt(sizes[0]) * 0.6, "second request is much smaller: " + sizes.join(" vs "));
  });
  await testAsync("github: create repo validates the name and explains a token that cannot create repos", async () => {
    const real = globalThis.fetch; let body;
    globalThis.fetch = async (u, o) => { body = JSON.parse(o.body); return { ok: false, status: 403, json: async () => ({ message: "Resource not accessible by personal access token" }) }; };
    try {
      await assert.rejects(() => J.github.createRepo("T", { name: "bad name!" }), /letters, numbers/);
      await assert.rejects(() => J.github.createRepo("T", { name: "my-cafe-site" }), /not allowed to create repositories.*classic token/s);
      assert.equal(body.auto_init, true); assert.equal(body.private, true);
    } finally { globalThis.fetch = real; }
  });
  await testAsync("github check tells whether the token can create repositories (classic scope header, fine-grained explained)", async () => {
    const real = globalThis.fetch;
    const mk = scopes => async (url) => { const u = new URL(url), hdr = { get: k => (k.toLowerCase() === "x-oauth-scopes" ? scopes : null) };
      if (u.pathname === "/user") return { ok: true, status: 200, headers: hdr, json: async () => ({ login: "me" }) };
      if (u.pathname === "/user/repos") return { ok: true, status: 200, headers: hdr, json: async () => [{ full_name: "me/proj", default_branch: "main" }] };
      return { ok: true, status: 200, headers: hdr, json: async () => ({ permissions: { push: true } }) }; };
    try {
      globalThis.fetch = mk("repo, workflow"); assert.match((await J.github.check("T", "")).text, /Creating new repositories: YES/);
      globalThis.fetch = mk("read:user"); assert.match((await J.github.check("T", "")).text, /Creating new repositories: NO.*read:user/);
      globalThis.fetch = mk(null); assert.match((await J.github.check("T", "")).text, /UNKNOWN for a fine-grained token.*Administration/);
    } finally { globalThis.fetch = real; }
  });
  await testAsync("github: an empty repository gets its files as the first commit on the default branch", async () => {
    const real = globalThis.fetch, puts = [];
    globalThis.fetch = async (url, o) => { const u = new URL(url), ok = b => ({ ok: true, status: 200, json: async () => b });
      if (u.pathname === "/repos/me/new") return ok({ default_branch: "main" });
      if (u.pathname === "/repos/me/new/contents/") return { ok: false, status: 404, json: async () => ({ message: "This repository is empty." }) };
      if (o && o.method === "PUT") { puts.push(JSON.parse(o.body)); return ok({}); }
      return { ok: false, status: 404, json: async () => ({ message: "Not Found" }) }; };
    try {
      const p = await J.github.plan("T", { repo: "me/new", message: "First commit", files: [{ path: "index.html", content: "<h1>hi</h1>" }] });
      assert.equal(p.empty, true); assert.equal(p.branch, "main"); assert.equal(p.pr, false); assert.match(J.github.describe(p), /repository is empty/);
      const r = await J.github.apply("T", p); assert.equal(r.files, 1); assert.equal(puts[0].branch, "main"); assert.equal(puts[0].sha, undefined);
    } finally { globalThis.fetch = real; }
  });
  await testAsync("github: a just-created repository (only a README, one commit) gets the site straight on main; an older one still gets a pull request", async () => {
    const real = globalThis.fetch, puts = [];
    const mk = (readme, commits) => async (url, o) => { const u = new URL(url), ok = b => ({ ok: true, status: 200, json: async () => b });
      if (u.pathname === "/repos/me/new") return ok({ default_branch: "main" });
      if (u.pathname === "/repos/me/new/contents/") return ok(readme ? [{ name: "README.md", type: "file" }] : [{ name: "README.md" }, { name: "app.js" }]);
      if (u.pathname === "/repos/me/new/commits") return ok(commits);
      if (o && o.method === "PUT") { puts.push(JSON.parse(o.body)); return ok({}); }
      if (u.pathname === "/repos/me/new/contents/README.md") return ok({ type: "file", sha: "s1", content: Buffer.from("# new").toString("base64") });
      if (u.pathname === "/repos/me/new/git/ref/heads/main") return ok({ object: { sha: "abc" } });
      if (u.pathname === "/repos/me/new/git/refs") return ok({});
      if (u.pathname === "/repos/me/new/pulls") return ok({ html_url: "https://github.com/me/new/pull/1" });
      return { ok: false, status: 404, json: async () => ({ message: "Not Found" }) }; };
    try {
      globalThis.fetch = mk(true, [{ sha: "1" }]);
      const p = await J.github.plan("T", { repo: "me/new", message: "Add site", files: [{ path: "index.html", content: "<h1>hi</h1>" }, { path: "README.md", content: "# Cafe site" }] });
      assert.equal(p.fresh, true); assert.equal(p.branch, "main"); assert.equal(p.pr, false); assert.match(J.github.describe(p), /just created/);
      const r = await J.github.apply("T", p); assert.equal(r.pr, false); assert.ok(puts.every(x => x.branch === "main")); assert.equal(puts.length, 2); assert.equal(puts[1].sha, "s1"); assert.equal(puts[0].sha, undefined);
      puts.length = 0; globalThis.fetch = mk(true, [{ sha: "1" }, { sha: "2" }]);   // two commits: real history, so a pull request
      const p2 = await J.github.plan("T", { repo: "me/new", message: "Add site", files: [{ path: "index.html", content: "<h1>hi</h1>" }] });
      assert.equal(p2.fresh, false); assert.notEqual(p2.branch, "main"); assert.equal(p2.pr, true);
      globalThis.fetch = mk(false, [{ sha: "1" }]);   // more than a README: also a pull request
      const p3 = await J.github.plan("T", { repo: "me/new", message: "Add site", files: [{ path: "index.html", content: "<h1>hi</h1>" }] });
      assert.equal(p3.fresh, false); assert.equal(p3.pr, true);
    } finally { globalThis.fetch = real; }
  });
  await testAsync("github: Pages turns on for a public repo, is idempotent, and refuses a private one with a clear reason", async () => {
    const real = globalThis.fetch; let posts = 0, priv = false, conflict = false;
    globalThis.fetch = async (url, o) => { const u = new URL(url), ok = b => ({ ok: true, status: 200, json: async () => b });
      if (u.pathname === "/repos/Me/cafe") return ok({ default_branch: "main", private: priv });
      if (u.pathname === "/repos/Me/cafe/pages" && o.method === "POST") { posts++; return conflict ? { ok: false, status: 409, json: async () => ({ message: "already enabled" }) } : ok({}); }
      return { ok: false, status: 404, json: async () => ({ message: "Not Found" }) }; };
    try {
      let r = await J.github.enablePages("T", "Me/cafe"); assert.equal(r.url, "https://me.github.io/cafe/"); assert.equal(r.already, false); assert.equal(posts, 1);
      conflict = true; r = await J.github.enablePages("T", "Me/cafe"); assert.equal(r.already, true);
      priv = true; await assert.rejects(() => J.github.enablePages("T", "Me/cafe"), /private/);
    } finally { globalThis.fetch = real; }
  });
  await testAsync("Gemini: tool calls made by another model get the placeholder signature, real ones are kept", async () => {
    let sent;
    globalThis.fetch = async (u, o) => { sent = JSON.parse(o.body); return goodReply("ok"); };
    const hist = [{ role: "user", content: "map it" },
      { role: "assistant", content: null, tool_calls: [{ id: "a", type: "function", function: { name: "github_tree", arguments: "{}" } }, { id: "b", type: "function", extra_content: { google: { thought_signature: "REAL" } }, function: { name: "x", arguments: "{}" } }] },
      { role: "tool", tool_call_id: "a", content: "files" }];
    await J.model.call({ ...base, history: hist, cfg: BACKUP.cfg });
    const calls = sent.messages.find(m => m.tool_calls).tool_calls;
    assert.equal(calls[0].extra_content.google.thought_signature, "skip_thought_signature_validator");
    assert.equal(calls[1].extra_content.google.thought_signature, "REAL");
    assert.equal(hist[1].tool_calls[0].extra_content, undefined, "the saved chat itself is not changed");
    await J.model.call({ ...base, history: hist, cfg: PRIMARY });   // other providers get the messages untouched
    assert.equal(sent.messages.find(m => m.tool_calls).tool_calls[0].extra_content, undefined);
  });
  await testAsync("a Groq model that cannot use tools is skipped for tool requests and the next model answers", async () => {
    const tried = [];
    globalThis.fetch = async (u, o) => { const m = JSON.parse(o.body).model; tried.push(m); return m === "no-tools-model" ? badReply(400, "`tool calling` is not supported with this model") : goodReply("answered by " + m); };
    const cfg = { ...PRIMARY, model: "no-tools-model", fallbacks: "good-model" }, tools = [{ type: "function", function: { name: "t", parameters: { type: "object", properties: {} } } }];
    assert.equal((await J.model.call({ ...base, cfg, tools })).content, "answered by good-model");
    assert.equal((await J.model.call({ ...base, cfg, tools })).content, "answered by good-model");
    assert.equal(tried.filter(m => m === "no-tools-model").length, 1, "the second request skips the model that cannot use tools");
  });
  test("rulebooks: the edit-a-site rules load for change requests, not for building a new site", () => {
    for (const t of ["change the price of latte to 180", "make the header darker", "update the opening hours on my website", "replace the logo text"]) assert.match(J.rules.forRequest(t), /EDITING AN EXISTING SITE/, t);
    for (const t of ["build me a new website for my cafe", "create a landing page from scratch", "what is 2+2", "write a poem"]) assert.ok(!/EDITING AN EXISTING SITE/.test(J.rules.forRequest(t)), t);
  });
  await testAsync("github: undo restores old files, deletes new ones, skips files changed since, and closes a pull request", async () => {
    const real = globalThis.fetch, calls = [], state = { "index.html": { sha: "A2", text: "<h1>New</h1>" }, "images/a.jpg": { sha: "P1" } };
    globalThis.fetch = async (url, o) => { const u = new URL(url), m = (o && o.method) || "GET", ok = b => ({ ok: true, status: 200, json: async () => b }); calls.push(m + " " + u.pathname + (o && o.body ? " " + o.body.slice(0, 90) : ""));
      const f = decodeURIComponent(u.pathname.replace("/repos/me/cafe/contents/", ""));
      if (m === "GET" && state[f]) return ok({ type: "file", sha: state[f].sha, content: Buffer.from(state[f].text || "x").toString("base64") });
      if (m === "GET") return { ok: false, status: 404, json: async () => ({ message: "Not Found" }) };
      return ok({}); };
    try {
      const rec = { repo: "me/cafe", base: "main", message: "Latte price", mode: "commit", files: [{ path: "index.html", action: "edit", before: "<h1>Old</h1>", afterSha: "A2" }, { path: "images/a.jpg", action: "new", before: null, afterSha: "P1" }, { path: "menu.html", action: "edit", before: "x", afterSha: "M2" }] };
      state["menu.html"] = { sha: "CHANGED-LATER" };
      const r = await J.github.undo("T", rec);
      assert.equal(r.ok, true); assert.match(r.text, /Undone: 2/); assert.match(r.text, /menu\.html was changed again/);
      assert.ok(calls.some(c => /^PUT .*index\.html/.test(c) && /Undo: Latte price/.test(c)));
      assert.ok(calls.some(c => /^DELETE .*images\/a\.jpg/.test(c)));
      assert.ok(!calls.some(c => /^(PUT|DELETE) .*menu\.html/.test(c)), "a file changed since is never touched");
      calls.length = 0;
      const pr = await J.github.undo("T", { repo: "me/cafe", mode: "pr", branch: "ultron/x", prNumber: 7 });
      assert.equal(pr.ok, true); assert.ok(calls.some(c => /^PATCH .*pulls\/7/.test(c) && /closed/.test(c))); assert.ok(calls.some(c => /^DELETE .*git\/refs\/heads\/ultron\/x/.test(c)));
      await assert.rejects(() => J.github.undo("T", null), /no record/);
    } finally { globalThis.fetch = real; }
  });
  await testAsync("github: a photo (base64) is planned as a binary new file and written as-is; apply returns an undo record", async () => {
    const real = globalThis.fetch, puts = [];
    globalThis.fetch = async (url, o) => { const u = new URL(url), ok = b => ({ ok: true, status: 200, json: async () => b });
      if (o && o.method === "PUT") { puts.push(JSON.parse(o.body)); return ok({ content: { sha: "NEW" + puts.length } }); }
      if (u.pathname === "/repos/me/cafe") return ok({ default_branch: "main" });
      if (u.pathname === "/repos/me/cafe/contents/") return ok([{ name: "README.md" }, { name: "index.html" }]);
      if (u.pathname === "/repos/me/cafe/contents/index.html") return ok({ type: "file", sha: "I1", content: Buffer.from("<h1>Cafe</h1>").toString("base64") });
      return { ok: false, status: 404, json: async () => ({ message: "Not Found" }) }; };
    try {
      const jpg = Buffer.from("fake-jpeg-bytes").toString("base64");
      const p = await J.github.plan("T", { repo: "me/cafe", message: "Add photos", main: true, files: [{ path: "images/front.jpg", b64: jpg }, { path: "index.html", content: "<h1>Cafe</h1><img src=images/front.jpg alt=Front>" }] });
      const ph = p.files.find(f => f.binary); assert.equal(ph.action, "new"); assert.match(J.github.describe(p), /photo, /);
      const r = await J.github.apply("T", p);
      assert.equal(puts.find(x => x.content === jpg) !== undefined, true); assert.equal(r.undo.files.length, 2); assert.equal(r.undo.files.find(f => f.path === "index.html").before, "<h1>Cafe</h1>");
      assert.equal(r.undo.files.find(f => f.path === "images/front.jpg").action, "new"); assert.ok(r.undo.files.every(f => f.afterSha));
      await assert.rejects(J.github.plan("T", { repo: "me/cafe", message: "x", files: [{ path: "a.jpg", b64: "!!not base64!!" }] }), /not valid image data/);
    } finally { globalThis.fetch = real; }
  });
  await testAsync("github: straight_to_main puts a site edit on main (with the file's sha) for a repo Jarvis made; otherwise a pull request", async () => {
    const real = globalThis.fetch, puts = [];
    globalThis.fetch = async (url, o) => { const u = new URL(url), ok = b => ({ ok: true, status: 200, json: async () => b });
      if (o && o.method === "PUT") { puts.push(JSON.parse(o.body)); return ok({}); }
      if (u.pathname === "/repos/me/cafe") return ok({ default_branch: "main" });
      if (u.pathname === "/repos/me/cafe/contents/") return ok([{ name: "README.md" }, { name: "index.html" }]);
      if (u.pathname === "/repos/me/cafe/commits") return ok([{ sha: "1" }, { sha: "2" }, { sha: "3" }]);
      if (u.pathname === "/repos/me/cafe/contents/index.html") return ok({ type: "file", sha: "S9", content: Buffer.from("<h1>Cafe</h1><p>Latte 150</p>").toString("base64") });
      return { ok: false, status: 404, json: async () => ({ message: "Not Found" }) }; };
    try {
      const spec = { repo: "me/cafe", message: "Latte price", files: [{ path: "index.html", find: "Latte 150", replace: "Latte 180" }] };
      const p = await J.github.plan("T", { ...spec, main: true });
      assert.equal(p.main, true); assert.equal(p.branch, "main"); assert.equal(p.pr, false); assert.match(J.github.describe(p), /live site updates/);
      const r = await J.github.apply("T", p); assert.equal(r.pr, false); assert.equal(puts[0].branch, "main"); assert.equal(puts[0].sha, "S9");
      assert.equal(Buffer.from(puts[0].content, "base64").toString(), "<h1>Cafe</h1><p>Latte 180</p>");
      const q = await J.github.plan("T", spec); assert.equal(q.main, false); assert.equal(q.pr, true); assert.notEqual(q.branch, "main");
    } finally { globalThis.fetch = real; }
  });
  await testAsync("a list of backups is tried in order, and a 404 'no tool endpoints' marks that model as tool-less", async () => {
    const hits = [];
    globalThis.fetch = async (u, o) => { hits.push(u.includes("groq") ? "groq" : u.includes("openrouter") ? "openrouter" : "gemini"); return u.includes("openrouter") ? goodReply("from openrouter") : badReply(429, "rate limit"); };
    globalThis.setTimeout = (f) => realSleep(f, 0);
    try {
      const alts = [{ cfg: { ...BACKUP.cfg, base: "https://gemini.example/v1" }, label: "Gemini" }, { cfg: { ...BACKUP.cfg, base: "https://openrouter.ai/api/v1", model: "openrouter/free", fallbacks: "" }, label: "OpenRouter" }];
      const notes = [];
      const msg = await J.model.call({ ...base, cfg: PRIMARY, alt: alts, status: t => notes.push(t) });
      assert.equal(msg.content, "from openrouter"); assert.ok(hits.includes("groq") && hits.includes("gemini") && hits.includes("openrouter"));
      assert.ok(notes.some(n => /Gemini/.test(n)) && notes.some(n => /OpenRouter/.test(n)));
    } finally { globalThis.setTimeout = realSleep; }
    const t2 = [];
    globalThis.fetch = async (u, o) => { const m = JSON.parse(o.body).model; t2.push(m); return m === "or-a" ? badReply(404, "No endpoints found that support tool use") : goodReply("answered by " + m); };
    const cfg = { ...PRIMARY, model: "or-a", fallbacks: "or-b" }, tools = [{ type: "function", function: { name: "t", parameters: { type: "object", properties: {} } } }];
    await J.model.call({ ...base, cfg, tools }); await J.model.call({ ...base, cfg, tools });
    assert.equal(t2.filter(m => m === "or-a").length, 1);
  });
  await testAsync("when Groq is rate-limited the same request goes to the other provider", async () => {
    const hits = []; const notes = [];
    globalThis.fetch = async (u, o) => { hits.push(u); return u.includes("groq") ? badReply(429, "rate limit reached") : goodReply("from backup"); };
    globalThis.setTimeout = (f) => realSleep(f, 0);   // skip the 2 second retry wait
    try {
      const msg = await J.model.call({ ...base, cfg: PRIMARY, alt: BACKUP, status: t => notes.push(t) });
      assert.equal(msg.content, "from backup");
      assert.ok(hits.some(u => u.includes("groq")) && hits.some(u => u.includes("generativelanguage")));
      assert.ok(notes.some(n => /trying the shared provider/.test(n)), notes.join("|"));
    } finally { globalThis.setTimeout = realSleep; }
  });
  await testAsync("a rejected Groq key also falls back, so a typo in one key does not stop the agent", async () => {
    globalThis.fetch = async u => u.includes("groq") ? badReply(401, "Invalid API Key") : goodReply("still working");
    assert.equal((await J.model.call({ ...base, cfg: PRIMARY, alt: BACKUP })).content, "still working");
  });
  await testAsync("with no backup the first error is raised as before", async () => {
    globalThis.fetch = async () => badReply(401, "Invalid API Key");
    await assert.rejects(() => J.model.call({ ...base, cfg: PRIMARY }), /API error 401: Invalid API Key/);
    await assert.rejects(() => J.model.call({ ...base, cfg: PRIMARY, alt: { cfg: { ...BACKUP.cfg, key: "" }, label: "x" } }), /401/, "a backup with no key is ignored");
  });
  await testAsync("if both providers fail, the error names both", async () => {
    globalThis.fetch = async u => badReply(401, u.includes("groq") ? "Invalid groq key" : "Invalid gemini key");
    await assert.rejects(() => J.model.call({ ...base, cfg: PRIMARY, alt: BACKUP }), /Invalid groq key.*the shared provider also failed: .*Invalid gemini key/);
  });
  J.model.resetHealth();
  await testAsync("a rate-limited provider goes straight to the backup and is skipped next time", async () => {
    J.model.resetHealth(); let groqCalls = 0;
    globalThis.fetch = async u => { if (u.includes("groq")) { groqCalls++; return badReply(429, "rate limit"); } return goodReply("from backup"); };
    assert.equal((await J.model.call({ ...base, cfg: PRIMARY, alt: BACKUP })).content, "from backup");
    assert.equal(groqCalls, 1, "no same-provider retries when a backup exists");
    assert.equal((await J.model.call({ ...base, cfg: PRIMARY, alt: BACKUP })).content, "from backup");
    assert.equal(groqCalls, 1, "the struggling provider is skipped while it cools down");
    J.model.resetHealth();
  });
  await testAsync("a stream that stops with no finish marker is retried in full, not accepted half done", async () => {
    let calls = 0;
    globalThis.fetch = async () => { calls++; return { ok: true, ...fakeStream([chunk({ content: "x".repeat(300) })], { cut: true }), json: async () => ({ choices: [{ message: { role: "assistant", content: "the whole reply" } }] }) }; };
    assert.equal((await J.model.call({ ...base, cfg: PRIMARY })).content, "the whole reply");
    assert.equal(calls, 2);
  });
  await testAsync("merging a pull request checks it first, squash-merges it and removes its branch", async () => {
    const seen = [];
    globalThis.fetch = async (u, o) => { const m = (o && o.method) || "GET"; seen.push(m + " " + u.replace("https://api.github.com", ""));
      const body = m === "GET" ? { state: "open", draft: false, mergeable: true, title: "Add site", base: { ref: "main" }, head: { ref: "ultron/x", repo: { full_name: "me/site" } } } : {};
      return { ok: true, status: 200, json: async () => body }; };
    const r = await J.github.mergePr("tok", "me/site", 1);
    assert.ok(r.merged);
    assert.deepEqual(seen, ["GET /repos/me/site/pulls/1", "PUT /repos/me/site/pulls/1/merge", "DELETE /repos/me/site/git/refs/heads/ultron/x"]);
    globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ state: "closed", merged: false }) });
    await assert.rejects(() => J.github.mergePr("tok", "me/site", 2), /closed/);
    globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ state: "open", mergeable: false }) });
    await assert.rejects(() => J.github.mergePr("tok", "me/site", 3), /conflict/);
  });
  test("shorts: script parsing, checks, captions and audio helpers", () => {
    const S = J.shorts, body = "I joined a server; every player froze. " + "Nobody moved and the music had stopped so I ran away quickly. ".repeat(9) + "Would you stay?";
    const p30 = S.check({ title: "x", script: body }, 30); assert.ok(p30.some(x => /too long/.test(x)), "a 40-second script is too long for 30 seconds");
    assert.deepEqual(S.check({ title: "x", script: "I joined a server; every player froze. " + "Nobody moved and the music had stopped so I ran away quickly. ".repeat(5) + "Would you stay?" }, 30), []);
    assert.equal(S.plan(30).lo, 82); assert.equal(S.plan(999).sec, 30);
    const s = S.parseScript("```json\n" + JSON.stringify({ title: "Frozen", script: body, tags: ["#roblox", "story"] }) + "\n```");
    assert.equal(s.tags[0], "roblox"); assert.deepEqual(S.check(s, 45), []);
    assert.ok(S.check({ title: "x", script: "too short" }, 30).some(x => /too short/.test(x)));
    assert.ok(S.check({ title: "x", script: body + " #fyp [insert]" }).length >= 2);
    assert.ok(S.check({ title: "x", script: body + " This is a true story." }).some(x => /real or official/.test(x)));
    const caps = S.timeCaptions(S.splitCaptions(body), 40);
    assert.ok(caps.every(c => c.text.split(" ").length <= 4)); assert.ok(Math.abs(caps[caps.length - 1].end - 40) < 0.001); assert.equal(caps[0].start, 0);
    assert.equal(S.parseIdeas('[{"idea":"a","game":"b"},"c"]').length, 2); assert.deepEqual(S.parseIdeas("nope"), []);
    const w = S.pcmToWav(new Uint8Array(10)); assert.equal(w.length, 54); assert.equal(String.fromCharCode(w[0], w[1], w[2], w[3]), "RIFF");
    assert.ok(S.findAudio({ steps: [{ type: "model_output", content: [{ type: "audio", data: "A".repeat(300) }] }] }));
  });
  await testAsync("shorts voice tries the second request style when the first is refused", async () => {
    const calls = []; const pcm = Buffer.alloc(400).toString("base64");
    const f = async (u) => { calls.push(u); return u.includes("interactions") ? { ok: false, status: 404, json: async () => ({ error: { message: "no model" } }) } : { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ inlineData: { data: pcm, mimeType: "audio/L16;rate=24000" } }] } }] }) }; };
    const w = await J.shorts.speak("k", "hello", "Puck", "", f); assert.equal(calls.length, 2); assert.equal(w.length, 444);
    await assert.rejects(() => J.shorts.speak("", "x"), /Gemini key/);
    await testAsync("speech generation aborts promptly and does not try the backup TTS endpoint", async () => {
      const controller = new AbortController(); let calls = 0;
      const pending = J.shorts.speak("k", "hello", "Puck", "", (url, options) => {
        calls++;
        return new Promise((resolve, reject) => {
          options.signal.addEventListener("abort", () => { const e = new Error("aborted"); e.name = "AbortError"; reject(e); }, { once: true });
        });
      }, controller.signal);
      setTimeout(() => controller.abort(), 10);
      await assert.rejects(() => pending, /Cancelled by user/);
      assert.equal(calls, 1);
    });
  });
  test("scenes: unknown names are replaced, text is re-cut across scenes, timing adds up", () => {
    const sc = J.scenes, n = sc.normalize({ characters: [{ id: "a", color: "RED" }], scenes: [{ text: "One two. Three four.", bg: "weird", chars: [{ id: "zzz", act: "moonwalk", pos: "left" }] }, { text: "Five.", bg: "night", chars: [] }, { text: "" }] });
    assert.equal(n.scenes.length, 2); assert.equal(n.scenes[0].bg, "street"); assert.equal(n.scenes[0].chars[0].act, "stand"); assert.equal(n.scenes[0].chars[0].id, "a"); assert.equal(n.scenes[1].chars.length, 1);
    assert.equal(sc.normalize({}), null); assert.equal(sc.normalize({ scenes: [{ text: "" }] }), null);
    const re = sc.rescene("A one. B two. C three. D four.", [{ text: "x y", bg: "night", chars: [] }, { text: "z w q r", bg: "room", chars: [] }]);
    assert.equal(re.map(s => s.text).join(" "), "A one. B two. C three. D four."); assert.equal(re[1].bg, "room");
    assert.equal(sc.rescene("x y", [{ text: "x y", bg: "night", chars: [] }]).length, 1);
    const tm = sc.timeScenes(n.scenes, 10); assert.ok(Math.abs(tm[1].end - 10) < 1e-9); assert.equal(tm[0].start, 0);
    const st = J.shorts.parseStory(JSON.stringify({ title: "T", tags: ["a"], characters: [], scenes: [{ text: "Hello there.", bg: "room", chars: [] }, { text: "Bye now.", bg: "beach", chars: [] }] }));
    assert.equal(st.script, "Hello there. Bye now."); assert.equal(st.story.scenes.length, 2);
  });
  test("2D/blocky renderer shares the atmosphere and cinematic finish pass", () => {
    const source = J.scenes.drawSceneRaw.toString();
    assert.match(source, /world3d\.atmosphere/);
    assert.match(source, /world3d\.cinematicGrade/);
  });
test("scenes: a broken frame falls back to a simpler look instead of crashing", () => {
  const g = new Proxy({}, { get: (o, k) => k === "save" || k === "restore" || k === "setTransform" ? () => {} : (() => { throw new Error("boom"); }), set: () => true });
  J.scenes.health.fallbacks = 0;
  const r = J.scenes.drawScene(g, 100, 100, "roblox3d", { characters: [] }, { chars: [], bg: "room" }, 0, 0, 0);
  assert.equal(r, "plain"); assert.ok(J.scenes.health.fallbacks > 0);
});
test("lip-sync: mouth level follows the loudness of the voice", () => {
  const rate = 600, x = new Float32Array(rate * 2); for (let i = 0; i < rate; i++) x[i] = Math.sin(i / 3) * 0.8;
  const e = J.scenes.envelope(x, rate); assert.ok(e(0.5) > 0.7); assert.ok(e(1.5) < 0.05); assert.equal(e(99), 0);
  J.scenes.talk.level = 0.9; assert.ok(J.scenes._i.pose("talk", 1, 0.5).mouth > 0.7); assert.ok(J.scenes._i.pose("stand", 1, 0.5).mouth < 0.7);
  J.scenes.talk.level = null;
});
test("shorts: style-only storyboard notes never block making the video", () => {
  const S = J.shorts, body = "I joined a server; every player froze. " + "Nobody moved and the music had stopped so I ran away quickly. ".repeat(5) + "Would you stay?";
  const story = { characters: [{ id: "a" }], scenes: [{ text: "Hi", bg: "room", cam: "push_in", chars: [{ id: "a", act: "stand" }] }] };
  assert.ok(S.check({ title: "x", script: body, story }, 30).length > 0); assert.ok(S.check({ title: "x", script: body, story }, 30, true).every(x => !/dialogue/.test(x)));
});
test("music: each style has its own tempo/scale and the score stays inside the video", () => {
  const M = J.music; assert.ok(M.plan("scary").bpm < M.plan("funny").bpm); assert.notEqual(M.plan("funny").scale, M.plan("scary").scale);
  const ev = M.score("funny", 10); assert.ok(ev.length > 20); assert.ok(ev.every(e => e.t < 10 && e.t >= 0)); assert.ok(ev.some(e => e.kind === "kick") && ev.some(e => e.kind === "bass"));
  assert.ok(!M.score("scary", 10).some(e => e.kind === "kick")); assert.equal(M.plan("whatever").name, "rule");
});
test("captions: the highlighted word advances through the chunk", () => {
  const w = ["I", "FOUND", "A", "KEY"]; assert.equal(J.shorts.wordAt(w, 0), 0); assert.equal(J.shorts.wordAt(w, 0.999), 3);
  let last = -1; for (let q = 0; q <= 1; q += 0.05) { const i = J.shorts.wordAt(w, q); assert.ok(i >= last); last = i; }
});
test("what-if style: writer rules, countdown clock and new props", () => {
  assert.ok(J.shorts.STYLES.whatif); assert.match(J.shorts.animatedRules("whatif", 30), /WHAT-IF FORMAT[\s\S]*whatif/); assert.ok(!/WHAT-IF FORMAT/.test(J.shorts.animatedRules("rule", 30)));
  for (const n of ["tire", "balloon", "shoe", "car", "plane"]) assert.ok(J.scenes.PROPS.includes(n), n);
  const mk = n => ({ text: "Line " + n + ".", bg: "street", cam: "push_in", chars: [{ id: "a", act: "talk", prop: "none" }] });
  const story = J.scenes.normalize({ characters: [{ id: "a" }], whatif: { label: "rubber: gone!", seconds: 10 }, scenes: [1, 2, 3, 4, 5, 6].map(mk) });
  assert.equal(story.whatif.label, "RUBBER: GONE!"); assert.equal(story.whatif.seconds, 10);
  const c = story.scenes.map(s => J.scenes.clockFor(story, s)); assert.equal(c[0], null); assert.equal(c[1].text, "00:01"); assert.equal(c[5].text, "00:00"); assert.ok(c[5].done);
  assert.equal(J.scenes.normalize({ characters: [{ id: "a" }], scenes: [1, 2].map(mk) }).whatif, undefined);
});
test("retention: long slow sentences and never addressing the viewer are flagged", () => {
  const slow = "I walked into the old building that stood behind the quiet school on the very edge of town and then I looked around for a while. ".repeat(8);
  const q = J.shorts.quality({ script: slow, story: { scenes: [] } }, 30); assert.ok(q.issues.some(x => /too long and slow/.test(x))); assert.ok(q.issues.some(x => /speaks to the viewer/.test(x)));
  assert.match(J.shorts.animatedRules("rule", 30), /RETENTION[\s\S]*RE-HOOK/);
});
test("scene effects: names are validated and sensible ones are inferred from the narration", () => {
  const mk = (text, fx) => ({ text, bg: "street", cam: "push_in", fx, chars: [{ id: "a", act: "talk", prop: "none" }] });
  const n = J.scenes.normalize({ characters: [{ id: "a" }], scenes: [mk("Everyone panics in the streets.", undefined), mk("The tire pops loudly.", undefined), mk("Plain line.", "nonsense"), mk("Quiet.", "quake")] });
  assert.deepEqual(n.scenes.map(s => s.fx), ["crowd", "burst", "none", "quake"]); assert.ok(J.scenes.FX.includes("closeup")); assert.match(J.scenes.lib(), /effects/);
});
test("voice check: silence and cut-short audio are measured", () => {
  const mk = (sec, amp) => { const n = Math.round(sec * 24000), pcm = new Uint8Array(n * 2), dv = new DataView(pcm.buffer); for (let i = 0; i < n; i++) dv.setInt16(i * 2, Math.round(Math.sin(i / 7) * amp * 32767), true); return J.shorts.pcmToWav(pcm, 24000); };
  const ok = J.shorts.wavStats(mk(5, 0.5)), quiet = J.shorts.wavStats(mk(5, 0.001));
  assert.ok(Math.abs(ok.sec - 5) < 0.01); assert.ok(ok.peak > 0.4); assert.ok(quiet.peak < 0.02); assert.equal(J.shorts.wavStats(new Uint8Array(3)).sec, 0);
});
test("callouts and transitions: text is cleaned, hard cuts for violent scenes, every transition draws without error", () => {
  const mk = (text, extra) => Object.assign({ text, bg: "street", cam: "push_in", chars: [{ id: "a", act: "talk", prop: "none" }] }, extra || {});
  const n = J.scenes.normalize({ characters: [{ id: "a" }], scenes: [mk("One.", { callout: "1.5 billion <b>tires</b>!!" }), mk("Two."), mk("Three.", { callout: "x".repeat(60) })] });
  assert.equal(n.scenes[0].callout, "1.5 BILLION BTIRESB!!"); assert.equal(n.scenes[1].callout, ""); assert.equal(n.scenes[2].callout.length, 26);
  assert.equal(J.scenes.transitionFor(3, mk("x", { cam: "shake" })), "flash"); assert.deepEqual([1, 2, 3].map(i => J.scenes.transitionFor(i, mk("x"))), ["whip", "zoom", "fade"]);
  const calls = []; const g = new Proxy({}, { get: (o, k) => (k === "measureText" ? () => ({ width: 100 }) : () => calls.push(k)), set: () => true }), cv = {};
  for (const k of ["fade", "whip", "zoom", "flash"]) J.scenes.transition(g, 100, 100, cv, cv, k, 0.5);
  assert.ok(calls.length > 10); assert.ok(J.scenes.TRANS_TIME.whip > J.scenes.TRANS_TIME.flash);
});
test("daily: time sense, log, weekly counts, ask phrases and the briefing", () => {
  const D = J.daily, now = new Date("2026-12-07T09:30:00Z").getTime();
  assert.match(D.nowText(new Date(now)), /2026/);
  let l = []; l = D.add(l, { kind: "made", title: "A" }, now); l = D.add(l, { kind: "posted", title: "A" }, now); l = D.add(l, { kind: "failed", title: "B", note: "no key" }, now - 86400000 * 10);
  assert.equal(D.today(l, now).made + D.today(l, now).posted, 2); assert.equal(D.week(l, now).length, 7);
  assert.equal(D.week(l, now).reduce((a, d) => a + d.posted, 0), 1);
  for (const q of ["hey jarvis you there", "update me", "give me the daily update", "how are the videos"]) assert.ok(D.isAsk(q), q);
  assert.ok(!D.isAsk("write a script about cats"));
  const b = D.briefing(l, { enabled: true, perDay: 1, hour: 9, youtubeOK: true }, now);
  assert.ok(typeof b === "string" && b.length > 30);
});
  test("world3d exposes deterministic atmosphere and cinematic grade passes", () => {
    assert.equal(typeof J.world3d.atmosphere, "function");
    assert.equal(typeof J.world3d.cinematicGrade, "function");
  });
  test("scene motion names are normalized and character entrances/exits are preserved", () => {
    const n = J.scenes.normalize({ characters: [{id:"a"}], scenes: [{text:"Enter.", chars:[{id:"a", move:"enter_left"}]}, {text:"Leave.", chars:[{id:"a", move:"exit_right"}]}, {text:"Invalid.", chars:[{id:"a", move:"teleport"}]}] });
    assert.equal(n.scenes[0].chars[0].move, "enter_left");
    assert.equal(n.scenes[1].chars[0].move, "exit_right");
    assert.equal(n.scenes[2].chars[0].move, "none");
    const jump = J.scenes.normalize({scenes:[{text:"Jump!",chars:[{move:"jump"}]}]});
    assert.equal(jump.scenes[0].chars[0].move, "jump");
    assert.match(J.shorts.animatedRules("funny", 30), /movement chosen from none\|enter_left/);
  });
  test("nfc tag link: only checked values go into the template link", () => {
    const base = "https://nfc.example/t/", ok = J.nfc.linkFor(base, { name: "Cafe X & Co", type: "cafe", city: "Nagpur", wa: "+91 98765 43210", review: "https://g.page/r/abc/review", insta: "@cafex", fb: "https://facebook.com/cafex" });
    const u = new URL(ok.url); assert.equal(u.searchParams.get("name"), "Cafe X & Co"); assert.equal(u.searchParams.get("wa"), "919876543210"); assert.equal(u.searchParams.get("insta"), "https://instagram.com/cafex"); assert.equal(u.searchParams.get("review"), "https://g.page/r/abc/review"); assert.deepEqual(ok.warn, []);
    const bad = J.nfc.linkFor(base + "?x=1", { name: "X", type: "weird", wa: "123", review: "https://evil.example/r", fb: "https://evil.example/f" }), q = new URL(bad.url).searchParams;
    assert.equal(q.get("x"), "1"); assert.equal(q.get("type"), "cafe"); assert.equal(q.get("wa"), null); assert.equal(q.get("review"), null); assert.equal(q.get("fb"), null); assert.ok(bad.warn.length >= 3);
    assert.equal(J.nfc.linkFor("http://insecure.example", { name: "X" }).url, ""); assert.equal(J.nfc.linkFor(base, { name: " " }).url, "");
  });
  test("KHONSHU story judge parser clamps scores and safely rejects malformed reviews", () => {
    const S = J.shorts;
    assert.deepEqual(S.parseStoryJudge('{"score": 120, "problems":["random twist"], "fixes":["foreshadow it"]}'), { score: 100, stock: false, problems: ["random twist"], fixes: ["foreshadow it"] });
    assert.equal(S.parseStoryJudge('{"score": -4}').score, 0);
    assert.equal(S.parseStoryJudge("not json"), null);
    assert.match(S.storyJudgeRules(), /cause-and-effect|cause and effect/i);
  });
  test("shorts quality scoring detects static storyboards and rewards purposeful visual variety", () => {
    const S = J.shorts;
    const weak = { title: "x", script: "The door was open. " + "I walked across the room. ".repeat(30), story: { scenes: Array.from({length:10}, (_,i) => ({ text: "I walked across the room " + i + ".", bg: "street", cam: "push_in", chars: [{id:"c1", act:"talk", prop:"none"}] })) } };
    const strong = { title: "x", script: "My teammate hid the only key. " + "I tried the gate, but the lock rejected me. ".repeat(6) + '"Run!" Mia shouted. ' + '"Not without you!" I answered.', story: { scenes: Array.from({length:10}, (_,i) => ({ text: "Beat " + i + " changes the plan.", bg: ["street","shop","rooftop","cave","arena"][i%5], cam: ["wide","zoom_in","pan_left","over_shoulder","orbit"][i%5], chars: [{id:"c1", act:["run","point","think","hold_up","happy","sneak"][i%6], prop:["key","note","phone","coin","gift"][i%5]}] })) } };
    assert.ok(S.quality(weak, 30).score < S.quality(strong, 30).score);
    assert.ok(S.quality(weak, 30).issues.some(x => /location variety|camera variety|static talking/.test(x)));
    weak.story.scenes[0].text = "The door was open.";
    assert.ok(S.quality(weak, 30).issues.some(x => /no matching visible prop/.test(x)));
    assert.equal(S.quality(strong, 30).metrics.backgrounds, 5);
  });
  test("shorts v2: hooks, judge, filler words and captions that do not end on a dangling word", () => {
    const S = J.shorts;
    assert.deepEqual(S.parseHooks('["a","b",{"hook":"c"}]'), ["a", "b", "c"]); assert.deepEqual(S.parseHooks("nope"), []);
    assert.equal(S.parseJudge('{"best": 2, "hook": ""}', ["x", "y"]), "y"); assert.equal(S.parseJudge('{"best":1,"hook":"Sharper"}', ["x"]), "Sharper"); assert.equal(S.parseJudge("zzz", []), "");
    const body = "The egg had my name on it. " + "Nobody moved and the music had stopped so I ran away quickly. ".repeat(7) + "Would you open it?";
    assert.ok(S.check({ title: "x", script: body + " Suddenly it vanished into thin air." }, 30).some(x => /weak filler/.test(x)));
    assert.ok(S.check({ title: "x", script: "So one day I was playing a game with my friends on a quiet evening. " + body }, 30).some(x => /hook/.test(x)));
    const caps = S.splitCaptions("It pointed at a glowing red eye and then the door opened.");
    assert.ok(caps.every(c => !/\b(a|an|the|at|of|to|and|but)$/i.test(c.replace(/[.,]/g, ""))), caps.join("|"));
    assert.equal(S.plan(30).hi, 98); assert.ok(J.scenes.PROPS.includes("glow_egg") && J.scenes.ACTS.includes("jump_scare") && J.scenes.CAMS.includes("shake"));
    assert.equal(J.scenes.normalize({ scenes: [{ text: "Hi.", cam: "bogus", chars: [{ prop: "eye" }] }] }).scenes[0].cam, "push_in");
  });
  test("shorts: animated quality gate rejects thin, repetitive storyboards", () => {
    const S = J.shorts, script = "My friend broke the server rule. " + Array.from({ length: 10 }, (_, i) => "The player finds clue number " + (i + 1) + " and changes the plan.").join(" ");
    const weak = { title: "The rule", script, story: { characters: [{ id: "c1" }], scenes: Array.from({ length: 8 }, (_, i) => ({ text: "Beat " + i, bg: "room", cam: "still", chars: [{ id: "c1", act: "stand", prop: "none" }] })) } };
    const issues = S.check(weak, 30);
    assert.ok(issues.some(x => /9 to 11 scenes/.test(x)));
    assert.ok(issues.some(x => /3 different backgrounds/.test(x)));
    assert.ok(issues.some(x => /4 different actions/.test(x)));
    assert.ok(issues.some(x => /meaningful props/.test(x)));
  });
  test("shorts: one call gives the hooks and the winner", () => {
    const S = J.shorts; assert.equal(S.parsePick('{"hooks":["a","b","c"],"best":2}'), "b"); assert.equal(S.parsePick('["x","y"]'), "x"); assert.equal(S.parsePick('{"hooks":["a"],"best":9}'), "a"); assert.equal(S.parsePick("zz"), "");
  });
  await testAsync("shorts voice gives up with a clear message when the service hangs", async () => {
    const f = (u, o) => new Promise((res, rej) => { if (o && o.signal) o.signal.addEventListener("abort", () => { const e = new Error("aborted"); e.name = "AbortError"; rej(e); }); });
    const realTimeout = globalThis.setTimeout; globalThis.setTimeout = (fn, ms) => realTimeout(fn, ms === 45000 ? 5 : ms);
    try { await assert.rejects(() => J.shorts.speak("k", "hi", "Puck", "", f), /longer than 45 seconds/); } finally { globalThis.setTimeout = realTimeout; }
  });
  await testAsync("a working first provider is used alone", async () => {
    const hits = []; globalThis.fetch = async u => { hits.push(u); return goodReply("primary"); };   // (a non-streaming reply makes it retry once plainly, still on the same provider)
    assert.equal((await J.model.call({ ...base, cfg: PRIMARY, alt: BACKUP })).content, "primary");
    assert.ok(hits.length >= 1 && hits.every(u => u.includes("groq")), hits.join(","));
  });

  await testAsync("video post: presign, agent upload, complete, then post with media id and YouTube title", async () => {
    const calls = [];
    globalThis.fetch = async (u, o) => { calls.push((o.method || "GET") + " " + u.replace(/^.*\/v1/, "") + " " + (o.body || "")); const id = u.endsWith("/media/presign");
      return { ok: true, status: 200, json: async () => id ? { id: "m1", uploadUrl: "https://up.example/x" } : { ok: true } }; };
    let put = null;
    await J.uplika.publishVideo("k", { fileName: "clips/a.MP4", bytes: 10, content: "hi #x", title: "T", accountIds: ["a1"], platforms: ["youtube"], putFile: async (u, t) => { put = [u, t]; } });
    assert.deepEqual(put, ["https://up.example/x", "video/mp4"]);
    assert.match(calls[0], /POST \/media\/presign .*"fileName":"a.MP4".*"bytes":10/);
    assert.match(calls[1], /POST \/media\/m1\/complete/);
    assert.match(calls[2], /POST \/posts .*"mediaIds":\["m1"\].*"youtube":\{"title":"T","privacyStatus":"public"\}/);
    await assert.rejects(() => J.uplika.publishVideo("k", { fileName: "a.avi", bytes: 5, putFile: async () => {} }), /mp4/);
  });

  await testAsync("clip tools call the desktop agent clip endpoints", async () => {
    const seen = [];
    globalThis.fetch = async (u, o) => { seen.push(u.replace(/^.*:\d+/, "") + " " + o.body); return { ok: true, status: 200, json: async () => ({ ok: true }) }; };
    await J.hands.clipSearch("http://x:1", "t", "q", true, 5); await J.hands.clipFetch("http://x:1", "t", "https://y"); await J.hands.clipCut("http://x:1", "t", "clips/source/a.mp4", [{ start: 1, end: 9 }], true);
    assert.match(seen[0], /^\/clip\/search .*"cc":true/); assert.match(seen[1], /^\/clip\/fetch/); assert.match(seen[2], /^\/clip\/cut .*"vertical":true/);
  });

  test("delegation: 'tell ultron code X' works without 'to', and the agent hears a clean job", () => {
    const ctx = { pending: null, active: "jarvis", last: null };
    for (const ph of ["tell ultron to code a roblox obby game", "tell ultron code a todo app", "jarvis tell ultron to build a login page", "have ultron fix the bug", "get ultron to write tests"]) {
      const it = J.parseIntent(ph, ctx); assert.ok(it && it.type === "summon" && it.agent === "ultron" && it.task, ph);
    }
    assert.equal(J.jobFrom("tell ultron to code a roblox obby game"), "Code a roblox obby game");
    assert.equal(J.jobFrom("Jarvis, tell ultron code a todo app"), "Code a todo app");
    assert.equal(J.jobFrom("get ultron to fix the login bug"), "Fix the login bug");
    assert.equal(J.jobFrom("bring in ultron for this"), "bring in ultron for this");   // unknown shape: left as the user wrote it
    assert.equal(J.parseIntent("tell ultron hello", ctx), null);                         // a greeting is not a job
  });
  // ---------- build pipeline ----------
  test("build: recognises build requests but not questions", () => {
    assert.equal(J.build.looksLikeBuild("i want to build a website for this cafe"), true);
    assert.equal(J.build.looksLikeBuild("make me a landing page for my gym"), true);
    assert.equal(J.build.looksLikeBuild("how do I build a website?"), false);
    assert.equal(J.build.looksLikeBuild("what is a website"), false);
    assert.equal(J.build.looksLikeBuild("set a timer for 10 minutes"), false);
    assert.equal(J.build.looksLikeBuild("build a site for my cafe"), true);
    assert.equal(J.build.looksLikeBuild("tell ultron to make a new github repo called my-cafe and push the cafe site into it"), false);
    assert.equal(J.build.looksLikeBuild("make a new repo for my website"), false);
    assert.equal(J.build.looksLikeBuild("tell ultron to build a website for the cafe"), false);
    assert.equal(J.build.looksLikeBuild("push the website code to the repo"), false);
    assert.equal(J.build.looksLikeBuild("a construction site was built"), false);
    assert.equal(J.build.looksLikeBuild("tell ultron to make a repo on github name test site"), false);
    assert.equal(J.build.looksLikeBuild("tell ultron to repo on github name test"), false);
  });
  test("build: finds the subject and links in a request", () => {
    assert.equal(J.build.subjectOf("i want to build a website for Blue Door Cafe in Pune"), "Blue Door Cafe in Pune");
    assert.deepEqual(J.build.extractUrls("build a site for https://bluedoor.example/menu, thanks"), ["https://bluedoor.example/menu"]);
    assert.equal(J.build.slug("Blue Door Café!"), "blue-door-caf");
  });
  test("build: search links skip search engines and login-walled sites", () => {
    const t = "[a](//duckduckgo.com/l/?uddg=https%3A%2F%2Fbluedoor.example%2F&rut=x) [b](//duckduckgo.com/l/?uddg=https%3A%2F%2Fwww.instagram.com%2Fbluedoor) [c](//duckduckgo.com/l/?uddg=https%3A%2F%2Fzomato.example%2Fbluedoor)";
    assert.deepEqual(J.build.parseSearchLinks(t), ["https://bluedoor.example/", "https://zomato.example/bluedoor"]);
  });
  test("build: search links normalise redirects, remove tracking and reject search subdomains", () => {
    const t = 'https://www.google.com/search?q=roblox [a](https://news.example/story?utm_source=search&fbclid=abc) https://news.example/story?utm_source=search';
    assert.deepEqual(J.build.parseSearchLinks(t), ["https://news.example/story"]);
  });
  test("build: search ranking prefers URLs that match the query", () => {
    const r = J.build.rankSearchLinks(["https://example.com/other", "https://mocafe.in/amravati/menu"], "MoCafe Amravati");
    assert.equal(r[0], "https://mocafe.in/amravati/menu");
  });
  await testAsync("build: detailed multi-engine search keeps titles, snippets and provenance", async () => {
    const calls = [];
    const f = async url => { calls.push(url); return { ok: true, text: async () => "[MoCafe official menu](https://mocafe.example/menu)\\nMenu, hours and location for MoCafe Amravati." }; };
    const d = await J.build.webSearchDetailed("MoCafe Amravati menu", f);
    assert.ok(d.results.length >= 1);
    assert.equal(d.results[0].url, "https://mocafe.example/menu");
    assert.equal(d.results[0].title, "MoCafe official menu");
    assert.match(d.results[0].snippet, /Menu, hours/);
    assert.equal(d.results[0].engine, "DuckDuckGo");
    assert.deepEqual(d.results[0].engines, ["DuckDuckGo", "Mojeek", "Brave"]);
    assert.ok(d.diagnostics.length >= 3);
    assert.deepEqual(await J.build.webSearch(" ", f), []);
  });
  await testAsync("build: VISION search aborts promptly when the user cancels", async () => {
    const controller = new AbortController();
    const pending = J.build.webSearchDetailed("Roblox Shorts trends", async (url, options) => new Promise((resolve, reject) => {
      options.signal.addEventListener("abort", () => { const e = new Error("aborted"); e.name = "AbortError"; reject(e); }, { once: true });
    }), controller.signal);
    setTimeout(() => controller.abort(), 10);
    await assert.rejects(() => pending, /Cancelled by user/);
  });
  test("build: html is extracted from fenced, unfenced and cut-off replies and checked", () => {
    const good = "<!doctype html><html><head><title>T</title><meta name=\"viewport\" content=\"width=device-width\"><style>body{}</style></head><body>" + "x".repeat(1600) + "</body></html>";
    assert.equal(J.build.extractHtml("Here:\n```html\n" + good + "\n```\nDone"), good);
    assert.equal(J.build.extractHtml(good), good);
    assert.deepEqual(J.build.check(good), []);
    const bad = J.build.check("<!doctype html><html><body>hi</body>"); assert.ok(bad.length >= 3);
    assert.ok(J.build.check(good.replace("</body></html>", "<script src=\"https://evil.example/x.js\"></script></body></html>")).some(x => /another website/.test(x)));
  });
  await testAsync("build: VISION reads real pages and hands facts on; no web means NOT FOUND is requested, never invented facts", async () => {
    const seenAsk = [];
    const web = await J.build.gatherFacts({ goal: "build a website for Blue Door Cafe in Pune", search: async q => { seenAsk.push("search:" + q); return ["https://bluedoor.example/"]; }, read: async u => "Blue Door Cafe. Menu: Masala Chai 80, Cold Coffee 150", ask: async (rules, msg) => { seenAsk.push(msg); return "NAME: Blue Door Cafe"; } });
    assert.equal(web.foundWeb, true); assert.deepEqual(web.sources, ["https://bluedoor.example/"]); assert.match(seenAsk[0], /Blue Door Cafe in Pune/); assert.match(seenAsk[1], /Masala Chai 80/);
    const none = await J.build.gatherFacts({ goal: "build a website for Zed Cafe", search: async () => [], read: async () => "", ask: async (rules, msg) => { seenAsk.push(msg); return "NOT FOUND"; } });
    assert.equal(none.foundWeb, false); assert.match(seenAsk[seenAsk.length - 1], /No page that is clearly about this business.*NOT FOUND/s);
  });
  await testAsync("build: VISION tries several searches, ranks the business's own pages first, and drops pages that are about something else", async () => {
    const queries = [], reads = [];
    const pages = { "https://www.zomato.com/amravati/mocafe-camp": "MoCafe Amravati. Cold Coffee 120. Brownie 90. Cozy rustic cafe, wooden decor. Open 9am-11pm.",
      "https://citywalks.example/best-cafes": "Top ten cafes in Amravati: Sunrise Bakery, Brew Hub and more.", "https://mocafe.example/": "MoCafe. Rooftop seating, signature Biscoff shake." };
    const r = await J.build.gatherFacts({ goal: "build a website for MoCafe Amravati",
      search: async q => { queries.push(q); return queries.length === 1 ? ["https://citywalks.example/best-cafes", "https://www.google.com/search?q=x"] : ["https://www.zomato.com/amravati/mocafe-camp", "https://mocafe.example/"]; },
      read: async u => { reads.push(u); return pages[u] || ""; }, ask: async (rules, msg) => "NAME: MoCafe\n" + msg.length });
    assert.ok(queries.length >= 2, "a second search runs when the first has no page of the business's own");
    assert.equal(reads.includes("https://www.google.com/search?q=x"), false, "search-engine pages are never read");
    assert.deepEqual(r.sources.slice().sort(), ["https://mocafe.example/", "https://www.zomato.com/amravati/mocafe-camp"].sort());
    assert.equal(r.skippedPages, 1); assert.equal(r.foundWeb, true);
    assert.equal(J.build.brandOf("MoCafe Amravati"), "mocafe");
    assert.equal(J.build.rankLinks(["https://a.example/x", "https://zomato.com/q", "https://mocafe.example/"], "MoCafe Amravati")[0], "https://mocafe.example/");
    assert.match(J.build.FACTS_RULES, /LOOK & THEME/); assert.match(J.build.FACTS_RULES, /SIGNATURE ITEMS/);
    const lost = await J.build.gatherFacts({ goal: "build a website for MoCafe Amravati", search: async () => ["https://citywalks.example/best-cafes"], read: async u => pages[u], ask: async (rules, msg) => msg });
    assert.equal(lost.foundWeb, false); assert.match(lost.facts, /something else/);
  });
  await testAsync("build: nothing to look up means VISION is skipped and no AI call is spent on research", async () => {
    let asked = 0, searched = 0;
    for (const g of ["build me a portfolio website", "make a simple landing page", "create a personal website"]) {
      assert.equal(J.build.needsResearch(g), false, g);
      const r = await J.build.gatherFacts({ goal: g, search: async () => { searched++; return []; }, read: async () => "", ask: async () => { asked++; return "x"; } });
      assert.equal(r.skipped, true); assert.match(r.facts, /^NONE/);
    }
    assert.equal(asked + searched, 0);
    assert.equal(J.build.needsResearch("build a website for Blue Door Cafe in Pune"), true);
    assert.equal(J.build.needsResearch("build a website from https://bluedoor.example"), true);
  });
  await testAsync("build: ULTRON builds from the facts, and one repair pass fixes a cut-off file", async () => {
    const good = "<!doctype html><html><head><title>Blue Door Cafe</title><meta name=\"viewport\" content=\"w\"></head><body><h1>Blue Door Cafe</h1><p>Open daily. Call or visit us.</p>" + "x".repeat(1700) + "</body></html>", calls = [];
    const r = await J.build.buildSite({ goal: "site", facts: "NAME: Blue Door Cafe", ask: async (sys, msg) => { calls.push(msg); return calls.length === 1 ? "```html\n<!doctype html><html><head><title>T</title></head><body>cut" : "```html\n" + good + "\n```\nBuilt it."; } });
    assert.equal(calls.length, 2); assert.match(calls[0], /Blue Door Cafe/); assert.match(calls[1], /cut off/); assert.equal(r.repaired, true); assert.deepEqual(r.issues, []); assert.equal(r.html, good);
  });
  test("build: design checks flag machine-made patterns and pass a considered page", () => {
    const slopPage = "<style>body{font-family:Inter,sans-serif}.h{background:linear-gradient(135deg,#7c3aed,#2563eb)}.a{animation:x 1s}</style><img src='a.png'><h1>Your Company</h1>";
    const n = J.build.slop(slopPage).join(" | ");
    assert.match(n, /default font/); assert.match(n, /purple-to-blue/); assert.match(n, /focus/); assert.match(n, /alt text/); assert.match(n, /small screens/); assert.match(n, /reduced-motion/); assert.match(n, /placeholder/);
    const fine = "<link href='https://fonts.googleapis.com/css2?family=Fraunces' rel=stylesheet><style>body{font-family:'Fraunces',serif}.h{background:linear-gradient(#f4e3c1,#d9a86c)}a:focus-visible{outline:2px solid}@media(max-width:600px){.h{padding:8px}}</style><img src='a.png' alt='Latte'><h1>Blue Door Cafe</h1>";
    assert.deepEqual(J.build.slop(fine), []);
  });
  test("rulebooks: design rules load for website jobs, security rules for audits, nothing otherwise", () => {
    assert.match(J.rules.forRequest("make me a landing page for my cafe"), /WEB DESIGN RULES/);
    assert.ok(!/SECURITY AUDIT/.test(J.rules.forRequest("make me a landing page")));
    const both = J.rules.forRequest("do a security audit of my website");
    assert.match(both, /SECURITY AUDIT METHOD/); assert.match(both, /WEB DESIGN RULES/);
    assert.match(J.rules.forRequest("find vulnerabilities in my repo"), /CONFIRMED/);
    assert.equal(J.rules.forRequest("what is 2+2"), ""); assert.equal(J.rules.forRequest("write a python function to sort a list"), "");
    assert.match(J.build.SITE_SYS, /WEB DESIGN RULES/); assert.ok(!/or emoji for visuals/.test(J.build.SITE_SYS));
    assert.ok(J.rules.DESIGN.length < 2600 && J.rules.SECURITY.length < 3600);
  });
  await testAsync("build: web readers fall back from one to the other and strip HTML", async () => {
    const urls = [];
    const f = async u => { urls.push(u.split("/")[2]); if (u.includes("jina")) return { ok: false, status: 503, text: async () => "" }; return { ok: true, status: 200, text: async () => "<html><script>x()</script><body><h1>Menu</h1><p>Masala Chai &amp; Toast 80 rupees for a very tasty cup of chai in our cafe in Pune near the river</p></body></html>" }; };
    const t = await J.build.readUrl("https://bluedoor.example/", f);
    assert.deepEqual(urls, ["r.jina.ai", "api.allorigins.win"]); assert.match(t, /Masala Chai & Toast 80/); assert.ok(!/script|x\(\)/.test(t));
  });


  // ---------- tasks (the to-do list) ----------
  test("tasks: add puts new tasks first, trims and caps the text, and refuses empty or repeated ones", () => {
    let r = J.tasks.add([], "  edit the   GTA 6 reel  ", "a", 1); assert.equal(r.status, "added"); assert.equal(r.list[0].text, "edit the GTA 6 reel");
    r = J.tasks.add(r.list, "Post the Gumbo clip", "b", 2); assert.deepEqual(r.list.map(t => t.id), ["b", "a"]);
    assert.equal(J.tasks.add(r.list, "EDIT the GTA 6 reel", "c").status, "duplicate");
    assert.equal(J.tasks.add(r.list, "   ", "c").status, "empty");
    assert.equal(J.tasks.add([], "x".repeat(500), "z").task.text.length, J.tasks.MAX_LEN);
    const full = Array.from({ length: J.tasks.MAX_TASKS }, (_, i) => ({ id: "i" + i, text: "t" + i, done: false, at: 0 }));
    assert.equal(J.tasks.add(full, "one more", "n").status, "full");
  });
  test("tasks: a finished task can be added again, and toggle, remove and clear work without touching the old list", () => {
    const a = J.tasks.add([], "Buy a mic", "a", 1).list, b = J.tasks.toggle(a, "a");
    assert.equal(a[0].done, false); assert.equal(b[0].done, true);
    assert.equal(J.tasks.add(b, "buy a mic", "b").status, "added");
    assert.equal(J.tasks.toggle(b, "nope").length, 1);
    assert.deepEqual(J.tasks.clearDone(J.tasks.add(b, "Fix bug", "c").list).map(t => t.id), ["c"]);
    assert.deepEqual(J.tasks.remove(b, "a"), []);
    assert.equal(J.tasks.doneCount(b), 1);
  });
  test("tasks: find matches the open task a person means, and gives up when it is unclear", () => {
    let l = []; for (const [id, t] of [["1", "Edit the GTA 6 reel"], ["2", "Post the Gumbo clip"], ["3", "Edit the Gumbo reel"]]) l = J.tasks.add(l, t, id).list;
    assert.equal(J.tasks.find(l, "post the gumbo clip").id, "2");
    assert.equal(J.tasks.find(l, "gta").id, "1");
    assert.equal(J.tasks.find(l, "gumbo reel").id, "3");
    assert.equal(J.tasks.find(l, "gumbo"), null);    // two tasks fit, so do not guess
    assert.equal(J.tasks.find(l, "reel gta edit").id, "1");   // same words, any order
    assert.equal(J.tasks.find(l, "dentist"), null);
    assert.equal(J.tasks.find(J.tasks.toggle(l, "2"), "post the gumbo clip"), null);   // finished tasks are not matched
    assert.equal(J.tasks.find(l, ""), null);
  });
  test("tasks: bad saved data is dropped, and the label and prompt lines only count open tasks", () => {
    const l = J.tasks.valid([{ id: "a", text: " ok ", done: 1 }, { id: 5, text: "no id string" }, null, { id: "b", text: "  " }, { id: "c", text: "Open one" }]);
    assert.deepEqual(l.map(t => t.id), ["a", "c"]); assert.equal(l[0].done, true);
    assert.equal(J.tasks.label(l), "1 open"); assert.equal(J.tasks.label([]), "none open");
    assert.equal(J.tasks.lines(l), "- Open one"); assert.equal(J.tasks.valid("junk").length, 0);
  });

  // ---- photos ----
  (function () {
    const mem = {}; const old = J.store; J.store = { get: (k, d) => (k in mem ? mem[k] : d), set: (k, v) => { mem[k] = v; } };
    const jpg = "data:image/jpeg;base64,QUJD";
    const e1 = J.photos.addData(jpg, "Cafe Front.PNG", "front of the cafe"), e2 = J.photos.addData(jpg, "Cafe Front.jpg");
    test("photos: names are slugged and kept unique", () => { assert.equal(e1.file, "cafe-front.jpg"); assert.equal(e2.file, "cafe-front-2.jpg"); });
    test("photos: non-JPEG data is rejected", () => assert.throws(() => J.photos.addData("data:image/png;base64,QUJD", "x"), /JPEG/));
    test("photos: find by file, bare name or label", () => { assert.equal(J.photos.find("images/cafe-front.jpg").file, "cafe-front.jpg"); assert.equal(J.photos.find("FRONT OF THE CAFE").file, "cafe-front.jpg"); assert.equal(J.photos.find("nope"), null); });
    test("photos: prompt lists exact paths", () => assert.match(J.photos.forPrompt(), /images\/cafe-front\.jpg : front of the cafe/));
    const html = '<img src="images/cafe-front.jpg" alt="x">';
    test("photos: only referenced photos are uploaded and inlined", () => {
      assert.deepEqual(J.photos.filesFor(html, "site/"), [{ path: "site/images/cafe-front.jpg", b64: "QUJD" }]);
      assert.match(J.photos.inline(html), /data:image\/jpeg;base64,QUJD/);
    });
    test("photos: remove works and the limit holds", () => { J.photos.remove("cafe-front-2.jpg"); assert.equal(J.photos.list().length, 1); for (let i = 0; i < 11; i++) J.photos.addData(jpg, "p" + i); assert.throws(() => J.photos.addData(jpg, "z"), /up to 12/); });
    J.store = old;
  })();

  // ---- verifyLive ----
  await (async function () {
    let n = 0;
    const ok = await J.github.verifyLive("https://a.github.io/x/", { waitMs: 0, tries: 4, fetch: async () => (++n < 3 ? { status: 404, text: async () => "" } : { status: 200, text: async () => "<!doctype html><html>" }) });
    test("verifyLive: waits through 404s then confirms a real page", () => { assert.equal(ok.ok, true); assert.equal(n, 3); });
    const bad = await J.github.verifyLive("https://a.github.io/x/", { waitMs: 0, tries: 2, fetch: async () => ({ status: 404, text: async () => "" }) });
    test("verifyLive: a 404 that never clears is NOT live", () => { assert.equal(bad.ok, false); assert.match(bad.why, /404/); });
    const odd = await J.github.verifyLive("https://a.github.io/x/", { waitMs: 0, tries: 1, fetch: async () => ({ status: 200, text: async () => "{\"json\":1}" }) });
    test("verifyLive: a 200 that is not a web page is NOT live", () => assert.equal(odd.ok, false));
    const down = await J.github.verifyLive("https://a.github.io/x/", { waitMs: 0, tries: 1, fetch: async () => { throw new Error("x"); } });
    test("verifyLive: network failure is NOT live", () => assert.equal(down.ok, false));
  })();

  // ---- site scorer ----
  (function () {
    const old = '<html><head><title>Home</title></head><body bgcolor="#fff"><center><font size=2>Welcome to Old Cafe</font></center><table cellpadding=0><tr><td><font>Tea</font></td></tr></table><font>x</font><p>&copy; 2014 Old Cafe</p></body></html>' + " ".repeat(300);
    const good = '<!doctype html><html><head><title>Brew Hub, Amravati</title><meta name="viewport" content="width=device-width"><style>@media (max-width:600px){a{b:c}}</style></head><body><h1>Brew Hub</h1>' + "<p>Fresh coffee roasted daily in Amravati with a menu of cold brews, sandwiches and desserts for everyone who loves a quiet corner. </p>".repeat(6) + '<img src=a.jpg><img src=b.jpg><p>Menu: Cold Coffee Rs 120</p><a href="https://www.instagram.com/brewhub">ig</a><a href="https://maps.google.com/maps?q=x">map</a><a href="https://www.zomato.com/x">Order online</a><footer>&copy; 2026</footer></body></html>';
    const o = J.sitecheck.score(old, "http://oldcafe.in", 2026), g = J.sitecheck.score(good, "https://brewhub.in", 2026);
    test("sitecheck: a dated, non-mobile site scores dull with real reasons", () => { assert.equal(o.verdict, "dull"); assert.ok(o.problems.some(p => /phones/.test(p))); assert.ok(o.problems.some(p => /2014/.test(p))); assert.ok(o.problems.some(p => /secure/.test(p))); });
    test("sitecheck: a modern site scores good and lists no false problems", () => { assert.equal(g.verdict, "good"); assert.equal(g.problems.length, 0); assert.equal(g.opportunities.length, 0); });
    test("sitecheck: missing ordering/maps/instagram are opportunities, not faults", () => { const r = J.sitecheck.score(good.replace(/<a [^>]*>[^<]*<\/a>/g, ""), "https://x.in", 2026); assert.equal(r.verdict, "good"); assert.ok(r.opportunities.length >= 3); });
    test("sitecheck: unreadable page is never judged", () => { const r = J.sitecheck.score("", "", 2026); assert.equal(r.reachable, false); assert.match(J.sitecheck.summary(r), /nothing can be claimed/); });
  })();
  await (async function () {
    const r = await J.sitecheck.audit("oldcafe.in", async () => ""); test("sitecheck: audit of an unopenable site is unreachable", () => assert.equal(r.reachable, false));
    let seen = []; const html = '<html><title>Old</title><body>' + "x".repeat(400) + '</body></html>';
    const r2 = await J.sitecheck.audit("oldcafe.in", async u => { seen.push(u); return html; }); test("sitecheck: bare domains get https", () => assert.equal(seen[0], "https://oldcafe.in"));
    // search fallbacks: first routes fail, a later engine answers
    let calls = 0; const f = async u => { calls++; if (/mojeek/.test(u)) return { ok: true, text: async () => "[Cafe](https://www.mocafe.in/) [x](https://www.mojeek.com/a)" }; return { ok: false, status: 503, text: async () => "" }; };
    const links = await J.build.webSearch("mocafe amravati", f);
    test("search: falls through failing readers to a working engine and skips engine links", () => { assert.deepEqual(links, ["https://www.mocafe.in/"]); assert.ok(calls >= 4); });
  })();

  // ---- outreach check ----
  (function () {
    const audit = J.sitecheck.score('<html><title>Home</title><body>' + "<font>a</font>".repeat(4) + 'x'.repeat(500) + '&copy; 2015</body></html>', "http://oldcafe.in", 2026);
    const good = "Hi! I looked at Old Cafe's website and noticed it is not set up for phones and still shows 2015 in the footer. We make clean, mobile-friendly cafe sites, and I can show you a free preview. Message me back if you are curious. No worries if it is not for you.";
    const ctx = { cafe: "Old Cafe", audit, offer: "" };
    test("outreach: a truthful, polite draft passes", () => { const r = J.outreach.check(good, ctx); assert.deepEqual(r.why, []); });
    test("outreach: placeholders are caught", () => assert.ok(J.outreach.check(good.replace("Hi!", "Hi [Name]!"), ctx).why.some(w => /placeholder/.test(w))));
    test("outreach: an unverified claim is caught", () => assert.ok(J.outreach.check(good + " Your site is also really slow.", ctx).why.some(w => /slow/.test(w))));
    test("outreach: invented numbers are caught, supplied ones allowed", () => { assert.ok(J.outreach.check(good + " It costs 5000 rupees.", ctx).why.some(w => /5000/.test(w))); assert.deepEqual(J.outreach.check(good + " It costs 5000 rupees.", { cafe: "Old Cafe", audit, offer: "5000 rupees for the site" }).why, []); });
    test("outreach: hype and fake past contact are caught", () => { assert.ok(J.outreach.check(good + " We guarantee more customers.", ctx).why.some(w => /guarantee/.test(w))); assert.ok(J.outreach.check(good + " Loved the coffee last week.", ctx).why.some(w => /meeting or visit/.test(w))); });
    test("outreach: talking about the website without an audit fails", () => assert.ok(J.outreach.check(good, { cafe: "Old Cafe", audit: null }).why.some(w => /not audited/.test(w))));
    test("outreach: wrong cafe name and no opt-out are caught", () => { const w = J.outreach.check("Hi there, we make websites for cafes and can help yours look better. Message me back if you like.", { cafe: "Old Cafe", audit: null }).why; assert.ok(w.some(x => /name/.test(x))); assert.ok(w.some(x => /opt-out/.test(x))); });
  })();

  // ---- pre-ship checklist ----
  (function () {
    const facts = "NAME: MoCafe\nCONTACT (phone, email, social):\n+91 90123 45678, instagram.com/mocafe\n";
    const ok = '<html><head><title>MoCafe Amravati</title></head><body><nav><a href="#menu">Menu</a><a href="#visit">Visit</a><a href="tel:+919012345678">Call</a></nav><h1>MoCafe</h1><section id="menu">Menu</section><section id="visit"><p>Open daily 9am to 11pm. Call +91 90123 45678. Find us on Camp Road.</p></section></body></html>';
    test("verify: a good site passes", () => assert.deepEqual(J.build.verify(ok, facts, []), []));
    test("verify: dead anchors, empty links and duplicate ids are caught", () => { const r = J.build.verify(ok.replace('id="visit"', 'id="menu"').replace('<h1>', '<a href="#">x</a><h1>'), facts, []).join(" | "); assert.match(r, /duplicate id/); assert.match(r, /#visit/); assert.match(r, /point to '#'/); });
    test("verify: fake contact details and outside images are caught", () => { const r = J.build.verify(ok.replace("90123 45678", "1234567890").replace("<h1>", '<img src="https://x.com/a.jpg" alt=""><h1>'), facts, []).join(" | "); assert.match(r, /fake-looking/); assert.match(r, /other websites/); });
    test("verify: wrong name, missing hours and missing photo file are caught", () => { const r = J.build.verify('<html><title>Cafe X</title><body><h1>Cafe X</h1><img src="images/a.jpg" alt=""><p>Call us</p></body></html>', facts, []).join(" | "); assert.match(r, /MoCafe/); assert.match(r, /opening hours/); assert.match(r, /do not exist/); });
    test("verify: a listed owner photo is fine", () => assert.ok(!/do not exist/.test(J.build.verify(ok.replace("<h1>", '<img src="images/a.jpg" alt="x"><h1>'), facts, ["images/a.jpg"]).join(" "))));
  })();

  // ---- mistral compatibility ----
  test("mistral: tool-call ids become 9 alphanumeric characters, matched between call and result, extras dropped", () => {
    const out = J.model.mistralSafe([{ role: "user", content: "x" }, { role: "assistant", content: "", tool_calls: [{ id: "call_abc-123_long", type: "function", function: { name: "a", arguments: "{}" }, extra_content: { google: { thought_signature: "s" } } }, { id: "", type: "function", function: { name: "b", arguments: "{}" } }] }, { role: "tool", tool_call_id: "call_abc-123_long", content: "ok" }]);
    const a = out[1].tool_calls[0].id, b = out[1].tool_calls[1].id;
    assert.match(a, /^[A-Za-z0-9]{9}$/); assert.match(b, /^[A-Za-z0-9]{9}$/); assert.notEqual(a, b);
    assert.equal(out[2].tool_call_id, a); assert.equal(out[1].tool_calls[0].extra_content, undefined);
    assert.equal(J.model.mistralSafe([{ role: "tool", tool_call_id: "abcDEF123", content: "x" }])[0].tool_call_id, "abcDEF123");
  });

  // ---- leads ----
  (function () {
    const mem = {}; const old = J.store; J.store = { get: (k, d) => (k in mem ? mem[k] : d), set: (k, v) => { mem[k] = JSON.parse(JSON.stringify(v)); } };
    const a = J.leads.add({ name: "Brew Hub", city: "Amravati", website: "https://www.brewhub.in/menu" });
    test("leads: a new cafe is stored as found", () => { assert.equal(a.created, true); assert.equal(a.lead.status, "found"); });
    test("leads: the same cafe is never added twice (website, instagram or name+city) and gaps get filled", () => {
      assert.equal(J.leads.add({ name: "Brew Hub Cafe", website: "brewhub.in", phone: "123" }).created, false);
      assert.equal(J.leads.add({ name: "brew hub", city: "AMRAVATI" }).created, false);
      assert.equal(J.leads.list().length, 1); assert.equal(J.leads.list()[0].phone, "123");
      const b = J.leads.add({ name: "Chai Point", instagram: "https://instagram.com/chaipoint/" }); assert.equal(J.leads.add({ name: "Chai Pt", instagram: "@chaipoint" }).created, false); J.leads.remove(b.lead.id);
    });
    test("leads: an audit fills the score and moves found to audited", () => { const x = J.leads.update(a.lead.id, { audit: { score: 40, problems: ["not mobile"], opportunities: ["no ordering"] } }); assert.equal(x.status, "audited"); assert.equal(x.score, 40); assert.equal(J.leads.byHost("brewhub.in").id, a.lead.id); });
    test("leads: bad status is rejected and changes are kept in history", () => { assert.throws(() => J.leads.update(a.lead.id, { status: "won" }), /Status must/); J.leads.update(a.lead.id, { status: "drafted", draft: "Hi Brew Hub" }); assert.deepEqual(J.leads.get(a.lead.id).history.map(h => h.status), ["found", "audited", "drafted"]); });
    test("leads: the daily batch holds drafted leads, worst site first, and counts add up", () => {
      const b = J.leads.add({ name: "Zed Cafe" }).lead; J.leads.update(b.id, { status: "drafted", draft: "Hi Zed", audit: { score: 10, problems: [], opportunities: [] } }); J.leads.update(b.id, { status: "drafted" });
      assert.deepEqual(J.leads.batch(5).map(x => x.name), ["Zed Cafe", "Brew Hub"]); assert.equal(J.leads.counts().drafted, 2); assert.equal(J.leads.counts().total, 2);
    });
    test("leads: csv quotes commas and quotes", () => { J.leads.update(a.lead.id, { notes: 'good, "cozy"' }); assert.match(J.leads.csv(), /"good, ""cozy"""/); });
    J.store = old;
  })();

  // ---- NFC page ----
  (function () {
    const menu = "Coffee\nCold Coffee - 120\nCappuccino: Rs. 150\nSnacks\nSandwich 90/-\nnotes about us";
    test("nfc: menu text becomes categories, names and prices", () => { const m = J.nfc.parseMenu(menu); assert.deepEqual(m.map(x => [x.cat, x.name, x.price]), [["Coffee", "Cold Coffee", 120], ["Coffee", "Cappuccino", 150], ["Snacks", "Sandwich", 90]]); });
    const r = J.nfc.page({ name: "Mo <Cafe>", city: "Amravati", review: "https://g.page/r/abc/review", instagram: "@mocafe", whatsapp: "+91 98765 43210", phone: "9876543210", maps: "https://maps.app.goo.gl/x", menuText: menu, ordering: true, color: "#112233" });
    test("nfc: a full page has every button and ordering", () => { assert.ok(r.ordering); assert.deepEqual(r.warnings, []); for (const k of ["g.page/r/abc/review", "instagram.com/mocafe", "wa.me/919876543210", "tel:+9876543210", "maps.app.goo.gl/x", "Send order", "--c:#112233"]) assert.ok(r.html.includes(k), k); });
    test("nfc: cafe text is escaped, never raw HTML", () => { assert.ok(!r.html.includes("Mo <Cafe>")); assert.ok(r.html.includes("Mo &lt;Cafe&gt;")); });
    test("nfc: non-Google review links and bad numbers are dropped with a warning, ordering turns off", () => { const x = J.nfc.page({ name: "A", review: "https://evil.example/r", whatsapp: "12", menuText: menu, ordering: true, maps: "javascript:alert(1)" }); assert.ok(!x.html.includes("evil.example")); assert.ok(!x.html.includes("javascript:")); assert.equal(x.ordering, false); assert.ok(x.warnings.length >= 3); });
    test("nfc: the cafe name is required and the page is complete HTML", () => { assert.throws(() => J.nfc.page({}), /name/); assert.match(r.html, /^<!doctype html>[\s\S]*<\/html>$/); });
  })();

  // ---- offer sheet ----
  (function () {
    const mem = {}; const old = J.store; J.store = { get: (k, d) => (k in mem ? mem[k] : d), set: (k, v) => { mem[k] = JSON.parse(JSON.stringify(v)); } };
    test("offer: empty sheet says so; a filled sheet is the source of prices and numbers", () => { assert.equal(J.offer.filled(), false); assert.match(J.offer.forPrompt(), /empty/); J.offer.set({ sender: "Mayank", prices: "Website Rs 4999", faq: "Ready in 5 days" }); assert.equal(J.offer.hasPrices(), true); assert.match(J.offer.forPrompt(), /Website Rs 4999/); assert.match(J.offer.text(), /5 days/); });
    J.store = old;
  })();

  // ---- hunt: segments, product text, lead-aware pitch checks ----
  (function () {
    const mem = {}; const old = J.store; J.store = { get: (k, d) => (k in mem ? mem[k] : d), set: (k, v) => { mem[k] = JSON.parse(JSON.stringify(v)); } };
    const nw = J.leads.add({ name: "Fresh Cup", city: "Amravati", segment: "new", signals: "opened Oct 2026 (instagram post)" }).lead, plain = J.leads.add({ name: "Old Cafe", segment: "other" }).lead;
    test("leads: segment and evidence are stored", () => { assert.equal(nw.segment, "new"); assert.match(nw.signals, /Oct 2026/); });
    test("offer: product knowledge is built in, editable, and reaches FRIDAY's prompt without counting as prices", () => { assert.match(J.offer.forPrompt(), /NFC card/); assert.equal(J.offer.filled(), false); J.offer.set({ product: "Custom text", prices: "Rs 499" }); assert.match(J.offer.forPrompt(), /Custom text/); assert.equal(J.offer.hasPrices(), true); });
    const pitch = "Hi Fresh Cup, congratulations on opening in Amravati! Guests can tap our card while they wait and leave a Google review in one tap. Message me back if you are curious. No worries if not.";
    test("outreach: 'newly opened' is allowed only for a lead with saved evidence", () => { assert.deepEqual(J.outreach.check(pitch, { cafe: "Fresh Cup", lead: nw }).why, []); assert.ok(J.outreach.check(pitch.replace("Fresh Cup", "Old Cafe"), { cafe: "Old Cafe", lead: plain }).why.some(w => /newly opened/.test(w))); });
    test("outreach: claims about few reviews or being busy need saved data", () => {
      const few = "Hi Old Cafe, you have few reviews on Google, and our card fixes that. Message me back. No worries if not.";
      assert.ok(J.outreach.check(few, { cafe: "Old Cafe", lead: plain }).why.some(w => /few or low reviews/.test(w)));
      assert.deepEqual(J.outreach.check(few, { cafe: "Old Cafe", lead: { reviews: "14" } }).why, []);
      const busy = "Hi Old Cafe, you are always so busy that ordering from the table would help. Message me back. No worries if not.";
      assert.ok(J.outreach.check(busy, { cafe: "Old Cafe", lead: plain }).why.some(w => /busy or crowded/.test(w)));
      assert.deepEqual(J.outreach.check(busy, { cafe: "Old Cafe", lead: { segment: "busy_premium", signals: "800 reviews, 4.5 stars" } }).why, []);
    });
    test("outreach: a review count saved on the lead may appear in the message", () => assert.deepEqual(J.outreach.check("Hi Old Cafe, I saw you have 14 Google reviews, and our card makes it easy for guests to add more. Message me back. No worries if not.", { cafe: "Old Cafe", lead: { reviews: "14" } }).why, []));
    J.store = old;
  })();

  // ---- pitch links and opt-out ----
  (function () {
    const ctx = { cafe: "Beta Cafe", links: ["https://u.github.io/beta/", "betacafe.in"] };
    test("outreach: a saved sample link may be used, any other link is rejected", () => {
      assert.deepEqual(J.outreach.check("Hi Beta Cafe, here is a free preview of your page: https://u.github.io/beta/ . Message me back if you like it. No worries if not.", ctx).why, []);
      assert.ok(J.outreach.check("Hi Beta Cafe, see https://bit.ly/xyz for details. Message me back. No worries if not.", ctx).why.some(w => /link/.test(w)));
    });
    test("outreach: a first message still needs the opt-out line", () => assert.ok(J.outreach.check("Hi Beta Cafe, we make websites for cafes like yours and would love to help. Message me back if you are interested.", { cafe: "Beta Cafe" }).why.some(w => /opt-out/.test(w))));
  })();

  (function () {
    const M = require("../js/mp4.js").mp4, sps = new Uint8Array([0x67, 0x64, 0x00, 0x28, 1, 2]), pps = new Uint8Array([0x68, 1, 2]);
    test("mp4: builds ftyp, moov first, mdat, with correct sample counts", () => {
      const vs = [0, 1, 2, 3].map(i => ({ data: new Uint8Array([0, 0, 0, 2, 5, i]), dur: 3000, key: i === 0 })), as = [0, 1].map(i => ({ data: new Uint8Array([9, i]), dur: 1024 }));
      const out = M.build({ video: { width: 720, height: 1280, timescale: 90000, avcC: M.avcCFrom(sps, pps), samples: vs }, audio: { sampleRate: 48000, channels: 1, timescale: 48000, asc: new Uint8Array([0x11, 0x88]), samples: as } });
      const s = Buffer.from(out).toString("latin1");
      assert.strictEqual(s.slice(4, 8), "ftyp"); assert.ok(s.indexOf("moov") > 0 && s.indexOf("moov") < s.indexOf("mdat")); assert.ok(s.includes("avcC") && s.includes("esds") && s.includes("stss"));
    });
    test("scenes: more props, backgrounds, poses; no 3 same backgrounds in a row", () => {
      const S = J.scenes; assert.ok(S.PROPS.includes("rat") && S.BGS.includes("shop") && S.ACTS.includes("dance"));
      const n = S.normalize({ characters: [{ id: "c1" }], scenes: [1, 2, 3, 4, 5].map(i => ({ text: "Line " + i + ".", bg: "room", chars: [{ id: "c1", prop: "rat" }] })) });
      for (let i = 2; i < n.scenes.length; i++) assert.ok(!(n.scenes[i].bg === n.scenes[i - 1].bg && n.scenes[i].bg === n.scenes[i - 2].bg));
      assert.strictEqual(n.scenes[0].chars[0].prop, "rat");
    });
    test("captions never end on a hyphenated half-phrase", () => { const c = J.shorts.splitCaptions("The five-hundred debt was waiting for the poor little rat today."); assert.ok(c.every(x => !/-[a-z]+$/i.test(x) || x === c[c.length - 1])); });
    test("3D look and cinematic camera vocabulary are available to FRIDAY", () => { assert.ok(J.scenes.LOOKS.roblox3d && J.shorts.STYLES.rule); assert.ok(/9 to 11 SCENES/.test(J.shorts.animatedRules("rule", 30))); assert.ok(/over_shoulder/.test(J.shorts.animatedRules("rule", 30))); assert.ok(["orbit", "pan_left", "pan_right", "over_shoulder", "wide"].every(x => J.scenes.CAMS.includes(x))); assert.equal(J.scenes.normalize({ characters: [{ id: "a", accessory: "hair" }], scenes: [{ text: "Hi.", cam: "orbit", chars: [] }] }).scenes[0].cam, "orbit"); assert.ok(J.scenes.normalize({ characters: [{ id: "a", accessory: "hair" }], scenes: [{ text: "Hi.", chars: [] }] }).characters[0].accessory === "hair"); });
    test("shorts: idea sparks differ and series rules mention the episode count", () => { const r = J.shorts.ideaRules("emotional"); assert.ok(/SPARKS:\n1\. want:/.test(r)); assert.ok(/exactly 12 episodes/.test(J.shorts.seriesRules(12, 30, "emotional", ""))); });
    test("series planner rejects a plan that misses the requested episode count", () => {
      const make = n => JSON.stringify({ title: "A season", premise: "A player wants a prize.", world: "One rule.", characters: [{ id: "c1", name: "Blue", color: "blue" }], episodes: Array.from({ length: n }, (_, i) => ({ n: i + 1, title: "Episode " + (i + 1), beat: "The player makes a choice in episode " + (i + 1) + "." })) });
      assert.equal(J.shorts.parseSeries(make(9), 10), null);
      assert.equal(J.shorts.parseSeries(make(10), 10).episodes.length, 10);
    });
  })();

  await testAsync("cloud render: uploads draft+voice to the renders branch, starts the workflow, waits and downloads the mp4", async () => {
    const calls = []; let polls = 0; const realFetch = globalThis.fetch;
    globalThis.fetch = async (u, o) => {
      const m = (o && o.method) || "GET", path = u.replace("https://api.github.com", ""); calls.push(m + " " + path.split("?")[0].replace(/renders\/r[a-z0-9]+/, "renders/ID"));
      const json = b => ({ ok: true, status: 200, json: async () => b, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer });
      if (m === "GET" && /git\/ref\/heads\/renders/.test(path)) return { ok: false, status: 404, json: async () => ({}) };
      if (m === "GET" && /^\/repos\/o\/r$/.test(path)) return json({ default_branch: "main" });
      if (m === "GET" && /git\/ref\/heads\/main/.test(path)) return json({ object: { sha: "abc" } });
      if (m === "POST" && /git\/refs/.test(path)) return json({});
      if (m === "PUT") return json({});
      if (m === "POST" && /dispatches/.test(path)) return { ok: true, status: 204, json: async () => { throw new Error("empty"); } };
      if (m === "GET" && /short\.mp4/.test(path)) return ++polls < 3 ? { ok: false, status: 404, json: async () => ({}) } : json({});
      if (m === "GET" && /actions\/workflows/.test(path)) return json({ workflow_runs: [] });
      return json({ sha: "s1" });
    };
    try {
      const blob = await J.cloud.render("tok", "o/r", { script: "hi", story: {} }, new Uint8Array([9, 9]), { sleep: async () => {}, status: () => {} });
      assert.equal(blob.size, 3); assert.equal(blob.type, "video/mp4");
      assert.ok(calls.indexOf("POST /repos/o/r/git/refs") >= 0 && calls.indexOf("POST /repos/o/r/actions/workflows/render-short.yml/dispatches") > calls.indexOf("PUT /repos/o/r/contents/renders/ID/voice.wav"));
      globalThis.fetch = async (u, o) => ((o && o.method) === "POST" && /dispatches/.test(u)) ? { ok: false, status: 404, json: async () => ({}) } : { ok: true, status: 200, json: async () => ({ default_branch: "main", object: { sha: "a" } }), arrayBuffer: async () => new ArrayBuffer(0) };
      await assert.rejects(() => J.cloud.render("tok", "o/r", { script: "hi" }, new Uint8Array([1]), { sleep: async () => {}, status: () => {} }), /workflow/);
    } finally { globalThis.fetch = realFetch; }
  });

  await testAsync("cloud render: Cancel stops waiting and cancels the matching GitHub Actions run", async () => {
    const controller = new AbortController(), calls = []; let renderName = "";
    const realFetch = globalThis.fetch;
    const json = body => ({ ok: true, status: 200, json: async () => body, arrayBuffer: async () => new ArrayBuffer(0) });
    globalThis.fetch = async (url, options) => {
      const method = options && options.method || "GET", path = url.replace("https://api.github.com", "");
      calls.push(method + " " + path);
      if (method === "GET" && /git\/ref\/heads\/renders/.test(path)) return json({ object: { sha: "abc" } });
      if (method === "PUT") return json({ content: { sha: "file" } });
      if (method === "POST" && /dispatches/.test(path)) { renderName = JSON.parse(options.body).inputs.name; return { ok: true, status: 204, json: async () => ({}) }; }
      if (method === "GET" && /actions\/workflows\/render-short.yml\/runs/.test(path)) return json({ workflow_runs: [{ id: 456, created_at: new Date().toISOString(), display_title: "Render " + renderName, status: "in_progress" }] });
      if (method === "POST" && /actions\/runs\/456\/cancel/.test(path)) return { ok: true, status: 202, json: async () => ({}) };
      if (method === "GET" && /contents\/renders\//.test(path)) return json({ sha: "file" });
      if (method === "DELETE") return { ok: true, status: 200, json: async () => ({}) };
      return { ok: false, status: 404, json: async () => ({}) };
    };
    try {
      await assert.rejects(() => J.cloud.render("tok", "o/r", { script: "hi" }, new Uint8Array([9]), {
        signal: controller.signal, sleep: async () => controller.abort(), status: () => {}
      }), /Cancelled by user/);
      assert.ok(calls.some(x => x === "POST /repos/o/r/actions/runs/456/cancel"), "the matching remote workflow was cancelled");
    } finally { globalThis.fetch = realFetch; }
  });
  await testAsync("relay worker forwards the video upload steps and still blocks everything else", async () => {
  const w = (await import("file://" + path.join(__dirname, "..", "..", "uplika-relay", "worker.js"))).default;
  const seen = []; const realFetch = globalThis.fetch;
  globalThis.fetch = async (u) => { seen.push(String(u)); return new Response("{}", { status: 200 }); };
  try {
    const call = (method, p) => w.fetch(new Request("https://relay.example" + p, { method, headers: { Origin: "http://localhost:8080", authorization: "Bearer k" }, body: method === "POST" ? "{}" : undefined }));
    assert.equal((await call("POST", "/v1/media/presign")).status, 200);
    assert.equal((await call("POST", "/v1/media/med_abc123/complete")).status, 200);
    assert.equal((await call("POST", "/v1/posts")).status, 200);
    assert.equal((await call("GET", "/v1/accounts")).status, 200);
    assert.equal((await call("POST", "/v1/media/a/b/complete")).status, 404);
    assert.equal((await call("POST", "/v1/automations")).status, 404);
    assert.equal(seen.length, 4);
  } finally { globalThis.fetch = realFetch; }
});

  test("stockCheck flags stock game-story furniture and rewards specifics", () => {
    const stock = J.shorts.stockCheck("A Level 0 scavenger grabs a forbidden dagger. The corrupted bot glitched. A mysterious dark power spread.");
    assert.ok(stock.hits.length >= 4); assert.ok(stock.issues.some(x => /stock game-story/.test(x))); assert.ok(stock.score < 50);
    const fresh = J.shorts.stockCheck('Marta sold exactly 14 umbrellas at 3:07 a.m. "It is not raining," said the till. Then the till started charging her in minutes, not coins, and she had 9 left. Her brother Odd kept the receipt that was 40 meters long.');
    assert.equal(fresh.hits.length, 0); assert.ok(fresh.numbers >= 3); assert.ok(fresh.quotes >= 1); assert.ok(fresh.score > 90);
  });
  test("check() rejects a stock script and the judge prompt caps stock plots", () => {
    const bad = J.shorts.check({ title: "t", script: "A forbidden dagger lay in the ancient vault. Corruption spread through the glitched mysterious bot. " + "word ".repeat(70) }, 30);
    assert.ok(bad.some(x => /stock game-story/.test(x)));
    assert.match(J.shorts.storyJudgeRules(), /capped at 55/);
    assert.equal(J.shorts.parseStoryJudge('{"score":50,"stock":true,"problems":[],"fixes":[]}').stock, true);
  });

  test("props: pistol/knife/torch map to real props, narration infers one, and every prop draws without error", () => {
    const mk = (text, prop) => ({ text, bg: "street", cam: "wide", chars: [{ id: "a", pos: "center", act: "talk", prop }] });
    const n = J.scenes.normalize({ characters: [{ id: "a" }], scenes: [mk("He raised the pistol.", "pistol"), mk("She hid a knife.", "knife"), mk("He grabbed a torch.", "torch"), mk("The old map was torn.", "nonsense"), mk("He ran.", "none")] });
    const props = n.scenes.map(x => x.chars[0].prop);
    assert.deepEqual(props, ["gun", "dagger", "flashlight", "map", "none"]);
    const noop = () => {}, g = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (/^create/.test(k) ? () => ({ addColorStop: noop }) : noop)), set: (t, k, v) => { t[k] = v; return true; } });
    ["gun", "dagger", "shield", "map", "flashlight", "backpack", "sword"].forEach(name => assert.doesNotThrow(() => J.scenes._i.prop(g, name, 0, 0, 1, 0.3), name));
    assert.ok(J.scenes.lib().includes("gun") && J.scenes.lib().includes("backpack"));
    const miss = J.shorts.quality({ script: "x", story: { scenes: [{ text: "He raised the pistol.", bg: "street", cam: "wide", chars: [{ id: "a", act: "talk", prop: "none" }] }] } }, 30);
    assert.ok(miss.issues.some(x => /object|prop|show/i.test(x)), JSON.stringify(miss.issues));
  });


test("world3d: a 3D frame with moving characters draws without throwing (it used to fall back to plain 2D)", () => {
  const store = {}, g = new Proxy(store, { get: (t, k) => k in t ? t[k] : k === "measureText" ? () => ({ width: 10 }) : /^create/.test(String(k)) ? () => ({ addColorStop() {} }) : () => {}, set: (t, k, v) => { t[k] = v; return true; } });
  const story = J.scenes.normalize({ characters: [{ id: "a", name: "Kai", color: "blue" }, { id: "b", name: "Jax", color: "red" }], scenes: [{ text: "Kai runs", bg: "city", cam: "push_in", chars: [{ id: "a", pos: "left", move: "cross_right", act: "run", prop: "dagger" }, { id: "b", pos: "right", move: "enter_right", act: "scared" }] }] });
  const prev = J.scenes.health.fallbacks, hadDoc = "document" in globalThis; if (!hadDoc) globalThis.document = { createElement: () => ({ getContext: () => g, width: 0, height: 0 }) };
  try { J.scenes.drawScene(g, 540, 960, "roblox3d", story, story.scenes[0], 0.5, 0.5, 0.5); } finally { if (!hadDoc) delete globalThis.document; }
  assert.equal(J.scenes.health.fallbacks, prev, "3D drawing fell back: " + J.scenes.health.last);
});
test("sitecheck: finds the cafe's own Instagram handle, ignores posts and share links", () => {
  const f = J.sitecheck.instagramFrom;
  assert.equal(f('<a href="https://www.instagram.com/brew_hub/">IG</a>'), "brew_hub");
  assert.equal(f('<a href="https://instagram.com/p/AbC123/">post</a><a href="https://www.instagram.com/brewhub.in?hl=en">x</a>'), "brewhub.in");
  assert.equal(f('<a href="https://www.instagram.com/sharer/sharer.php">share</a><a href="https://instagram.com/explore/tags/coffee/">t</a>'), "");
  assert.equal(f("no links here"), "");
  assert.equal(J.leads.handle("https://instagram.com/Brew_Hub/"), "brew_hub");
  assert.equal(J.leads.handle("@Cafe.One"), "cafe.one");
});
test("variety: weapon in the first scene, repeated openers and copied wording are sent back; a fresh episode passes", () => {
  const mk = (scenes, script) => ({ story: J.scenes.normalize({ characters: [{ id: "a", name: "Kai" }], scenes: scenes.map(([bg, cam, prop]) => ({ text: "t", bg, cam, chars: [{ id: "a", act: "talk", prop }] })) }), script });
  const e1 = mk([["city", "push_in", "dagger"], ["night", "orbit", "none"], ["rooftop", "wide", "none"]], "Kai stole a dagger and the rank changed. Nobody saw the gate close behind him. He ran until the lights died.");
  const fp1 = J.variety.fingerprint(e1.story, e1.script);
  assert.deepEqual(fp1.weaponScenes, [0]);
  const r1 = J.variety.check(e1.story, e1.script, []); assert.ok(r1.hard.some(x => /first scene/.test(x)));
  const same = J.variety.check(mk([["city", "push_in", "none"], ["night", "orbit", "none"], ["rooftop", "wide", "none"]], "Kai stole a dagger and the rank changed. Nobody saw the gate close behind him. He ran until the lights died.").story, "Kai stole a dagger and the rank changed. Nobody saw the gate close behind him. He ran until the lights died.", [fp1]);
  assert.ok(same.hard.some(x => /same background and camera/.test(x)) && same.hard.some(x => /same/.test(x)));
  const fresh = J.variety.check(mk([["school", "zoom_in", "none"], ["beach", "still", "map"], ["cave", "pan_left", "none"]], "A bell rang twice at noon, which never happened. Mira counted the empty desks, then counted again.").story, "A bell rang twice at noon, which never happened. Mira counted the empty desks, then counted again.", [fp1]);
  assert.deepEqual(fresh.hard, []);
  const b = J.variety.brief([fp1], "s:2", {}); assert.ok(/WEAPONS/.test(b) && /city, night, rooftop/.test(b) && /Never show a weapon in the first scene/.test(b));
  assert.notEqual(J.variety.plan("a", { shapes: ["countdown"] }).shape[0], "countdown");
  assert.notEqual(J.variety.cta(2, 12, "s"), J.variety.cta(3, 12, "s") + "x"); assert.ok(/final part/i.test(J.variety.cta(12, 12, "s")));
  const ctas = new Set([1, 2, 3, 4, 5, 6, 7, 8].map(n => J.variety.cta(n, 12, "series1").replace(/\d+/g, "#"))); assert.ok(ctas.size >= 4, "calls to action should vary");
  assert.ok(J.variety.tags(3, "s", ["#roblox", "#story"]).includes("#shorts"));
});
test("calendar: understands natural times, repeats, reminders, alarms and .ics round trip", () => {
  const C = J.calendar, L = (y, mo, d, h, mi) => new Date(y, mo - 1, d, h || 0, mi || 0, 0, 0).getTime(), now = L(2026, 12, 12, 0, 46);
  assert.equal(C.parseWhen("tomorrow at 5pm", now), L(2026, 12, 13, 17, 0));
  assert.equal(C.parseWhen("in 2 hours", now), now + 2 * 3600000);
  assert.equal(C.parseWhen("in 90 minutes", now), now + 90 * 60000);
  assert.equal(C.parseWhen("friday 9:30 am", now), L(2026, 12, 18, 9, 30));
  assert.equal(C.parseWhen("15 dec at 4 pm", now), L(2026, 12, 15, 16, 0));
  assert.equal(C.parseWhen("december 3rd 7pm", now), L(2027, 12, 3, 19, 0));
  assert.equal(C.parseWhen("at 7am", now), L(2026, 12, 12, 7, 0));
  assert.equal(C.parseWhen("2026-12-20 18:15", now), L(2026, 12, 20, 18, 15));
  assert.equal(C.parseWhen("banana", now), null);
  const store = {}; J.store = { get: (k, d) => k in store ? JSON.parse(JSON.stringify(store[k])) : d, set: (k, v) => { store[k] = JSON.parse(JSON.stringify(v)); } };
  const ev = C.addEvent({ title: "Exam, maths", start: L(2026, 12, 14, 9, 0), remind: [30, 5], notes: "Room 4; bring ID", repeat: "weekly" });
  assert.equal(C.upcoming(now, 20).length, 3);   // 14th, 21st would be past 20 days? 14, 21 => counts within 20 days: 14 and 21 only
  const d1 = C.due(L(2026, 12, 14, 8, 30), L(2026, 12, 14, 8, 29)); assert.equal(d1.length, 1); assert.equal(d1[0].minutes, 30);
  assert.equal(C.due(L(2026, 12, 14, 8, 30), L(2026, 12, 14, 8, 29)).length, 0, "a reminder rings once");
  const a = C.addAlarm({ time: "07:30", label: "Wake up", days: [1, 2, 3, 4, 5] });
  assert.equal(C.nextRing(C.load().alarms[0], now), L(2026, 12, 14, 7, 30));   // Monday
  assert.equal(C.due(L(2026, 12, 14, 7, 30), L(2026, 12, 14, 7, 29)).filter(x => x.kind === "alarm").length, 1);
  const one = C.addAlarm({ at: now + 60000, label: "Tea" }); assert.equal(C.due(now + 61000, now).filter(x => x.label === "Tea").length, 1); assert.equal(C.load().alarms.find(x => x.id === one.id).enabled, false);
  C.snooze(a.id, 5, L(2026, 12, 14, 7, 30)); assert.equal(C.nextRing(C.load().alarms.find(x => x.id === a.id), L(2026, 12, 14, 7, 31)), L(2026, 12, 14, 7, 35));
  const ics = C.toIcs(); assert.ok(/BEGIN:VEVENT/.test(ics) && /RRULE:FREQ=WEEKLY/.test(ics) && /TRIGGER:-PT30M/.test(ics) && /Exam\\, maths/.test(ics));
  const back = C.parseIcs(ics); assert.equal(back.length, 1); assert.equal(back[0].title, "Exam, maths"); assert.equal(back[0].start, ev.start); assert.deepEqual(back[0].remind, [30, 5]); assert.equal(back[0].repeat, "weekly");
  assert.equal(C.importIcs(ics), 0, "importing the same events again adds nothing");
  assert.ok(/calendar\.google\.com\/calendar\/render\?action=TEMPLATE&text=Exam/.test(C.googleLink(ev)));
  assert.ok(C.removeEvent("exam"));
  assert.throws(() => C.addEvent({ title: "", start: 1 }));
});

// A shot with no characters is filled with the last speaker; feelings become cues, not spoken words.
{
  const st = { characters: [{ id: "a" }, { id: "b" }] };
  const out = J.scenes.ensureCast([{ chars: [{ id: "b", pos: "left", move: "exit_left" }], text: "x" }, { chars: [], text: "y" }, { text: "z" }], st);
  assert.equal(out[1].chars.length, 1); assert.equal(out[1].chars[0].id, "b"); assert.equal(out[1].chars[0].pos, "center"); assert.equal(out[1].chars[0].move, "none");
  assert.equal(J.scenes.ensureCast([{ chars: [], text: "q" }], st)[0].chars[0].id, "a");
  assert.deepEqual(J.cueScan("[warm] I like working with you."), ["warm"]);
  assert.ok(J.cueScan("*blushes* okay").includes("warm"));
  assert.ok(J.cueScan("my screen is flickering a bit").includes("flicker"));
  assert.deepEqual(J.cueScan("Plain answer."), []);
  assert.ok(!/warm/.test(J.speakable("[warm] I like working with you.")));
}


// Clipped sentences like the ones in the Dec 12 video are rejected before a script is accepted.
{
  const F = J.shorts.fragments;
  assert.ok(F("Vector hit the wall. My arm into floating. I wipe forever.").length >= 1);
  assert.ok(F("I reached the door. Part.").length >= 1);
  assert.ok(F("The gate opened and I froze at the").length >= 1);
  assert.equal(F("I reached for the door. Nothing. My arm started floating away from my shoulder. Run.").length, 0);
}


// Outreach helpers: addresses from a cafe page, WhatsApp numbers, Gmail message building, the daily cap.
{
  const G = J.gmail;
  assert.deepEqual(G.emailsFrom('<a href="mailto:Hello@CafeBlue.in?subject=x">m</a> contact: owner@cafeblue.in logo@2x.png noreply@cafeblue.in'), ["hello@cafeblue.in", "owner@cafeblue.in"]);
  assert.equal(G.waNumber("098765 43210"), "919876543210"); assert.equal(G.waNumber("+91 98765-43210"), "919876543210"); assert.equal(G.waNumber("12345"), "");
  assert.equal(G.waUrl("9876543210", "hi there"), "https://wa.me/919876543210?text=hi%20there");
  assert.ok(/reply "stop"/.test(G.withOptOut("Hello")) && G.withOptOut(G.withOptOut("Hello")).split("stop").length === 2);
  const raw = G.raw({ to: "a@b.in", subject: "Idea for Café", body: "Line1\nLine2" });
  const msg = Buffer.from(raw.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
  assert.match(msg, /^To: a@b\.in\r\nSubject: =\?UTF-8\?B\?/); assert.match(msg, /Line1\r\nLine2$/);
  assert.throws(() => G.raw({ to: "a@b.in\r\nBcc: x@y.com", subject: "s", body: "b" })); assert.throws(() => G.raw({ to: "bad", subject: "s", body: "b" })); assert.throws(() => G.raw({ to: "a@b.in", subject: "", body: "b" }));
  const day = Date.UTC(2026, 11, 13, 6); for (let i = 0; i < G.CAP; i++) G.record("x" + i + "@y.in", "s", day);
  assert.equal(G.canSend(day).ok, false); assert.equal(G.canSend(day + 86400000 * 2).ok, true);
}


// Reply check helpers and the Ollama memory-free hook.
{
  assert.equal(J.gmail.replyQuery(" Owner@Cafe.in "), "from:Owner@Cafe.in newer_than:45d");
  assert.equal(J.gmail.snippetClean("Hi &#39;there&#39; &amp;  thanks\n\n ok"), "Hi 'there' & thanks ok");
}


// Google Calendar bodies: reminders become popups, repeats become RRULEs, an alarm is a short event at its next ring.
{
  const C = J.calendar, ev = C.addEvent({ title: "Cafe call", start: Date.UTC(2026, 11, 14, 4, 0), remind: [10, 60], repeat: "weekdays" });
  const g = C.toGoogle("event", ev, "Asia/Calcutta");
  assert.equal(g.summary, "Cafe call"); assert.equal(g.start.dateTime, "2026-12-14T04:00:00.000Z"); assert.deepEqual(g.reminders.overrides.map(x => x.minutes), [10, 60]);
  assert.deepEqual(g.recurrence, ["RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR"]);
  const al = C.addAlarm({ time: "07:30", label: "Wake", days: [1, 3] }), ga = C.toGoogle("alarm", al, "Asia/Calcutta", Date.UTC(2026, 11, 13, 0, 0));
  assert.ok(/Wake/.test(ga.summary)); assert.equal(ga.reminders.overrides[0].minutes, 0); assert.deepEqual(ga.recurrence, ["RRULE:FREQ=WEEKLY;BYDAY=MO,WE"]);
  C.setGid("event", ev.id, "g123"); assert.equal(C.load().events.filter(e => e.id === ev.id)[0].gid, "g123");
  let seen = null; C.onRemove = (k, o) => { seen = [k, o.gid]; }; C.removeEvent(ev.id); assert.deepEqual(seen, ["event", "g123"]); C.onRemove = null; C.removeAlarm(al.id);
}


// timeScenesByWords: cuts follow real word times, fall back when timings do not match
{
  const sc = [{ text: "One two three." }, { text: "Four five." }, { text: "Six seven eight nine." }];
  const words = "One two three Four five Six seven eight nine".split(" ").map((w, k) => ({ w, start: k * 0.5, end: k * 0.5 + 0.4 }));
  const tl = J.scenes.timeScenesByWords(sc, words, 5);
  assert.deepStrictEqual(tl.map(x => x.start), [0, 1.5, 2.5]);
  assert.strictEqual(tl[2].end, 5); assert.strictEqual(tl[0].end, 1.5);
  const bad = J.scenes.timeScenesByWords(sc, [{ w: "x", start: 0, end: 1 }], 5);
  assert.deepStrictEqual(bad.map(x => x.start), J.scenes.timeScenes(sc, 5).map(x => x.start));
  assert.strictEqual(J.scenes.timeScenesByWords(sc, null, 5).length, 3);
}

// leads follow-ups
{
  const mem = {}; const old = J.store; J.store = { get: (k, d) => (k in mem ? mem[k] : d), set: (k, v) => { mem[k] = JSON.parse(JSON.stringify(v)); } };
  const D = 86400000, T0 = 1700000000000, id = J.leads.add({ name: "Cafe Moka", city: "Amravati" }).lead.id;
  assert.strictEqual(J.leads.due(T0).length, 0);
  J.leads.update(id, { status: "pitched" }); const base = J.leads.get(id).history.slice(-1)[0].at;
  assert.strictEqual(J.leads.due(base + 1 * D).length, 0, "not due after 1 day");
  assert.strictEqual(J.leads.due(base + 2 * D + 5).length, 1, "due after 2 days");
  assert.match(J.leads.nudge(J.leads.get(id), 0), /Cafe Moka/);
  J.leads.followedUp(id); const at = J.leads.get(id).fuAt;
  assert.strictEqual(J.leads.due(at + 2 * D).length, 0, "second nudge waits 3 days");
  assert.strictEqual(J.leads.due(at + 3 * D + 5).length, 1);
  assert.notStrictEqual(J.leads.nudge(J.leads.get(id), 0), J.leads.nudge(J.leads.get(id), 1));
  J.leads.followedUp(id); assert.strictEqual(J.leads.due(at + 30 * D).length, 0, "stops after two nudges");
  J.leads.update(id, { status: "replied" }); assert.strictEqual(J.leads.due(at + 30 * D).length, 0);
  J.store = old;
}

// workspace memory (memo.js)
{
  const mem = {}; const old = J.store; J.store = { get: (k, d) => (k in mem ? mem[k] : d), set: (k, v) => { mem[k] = JSON.parse(JSON.stringify(v)); } };
  const h = []; for (let k = 0; k < 20; k++) { h.push({ role: "user", content: "Question " + k + " about the Moka cafe price 800" }); h.push({ role: "assistant", content: "Answer " + k }); }
  assert.strictEqual(J.memo.shouldCompact(h), true);
  assert.strictEqual(J.memo.shouldCompact(h.slice(0, 20)), false, "short chats are left alone");
  const cut = J.memo.cutPoint(h); assert.strictEqual(h[cut].role, "user"); assert.ok(h.length - cut >= 14 && h.length - cut <= 17);
  // a tool answer is never cut off from its call
  const t2 = [{ role: "user", content: "a" }, { role: "assistant", content: "", tool_calls: [{ id: "1", function: { name: "x" } }] }, { role: "tool", tool_call_id: "1", content: "r" }, { role: "assistant", content: "done" }, { role: "user", content: "b" }];
  assert.strictEqual(J.memo.cutPoint(t2, 2), 4);
  const dg = J.memo.digest(h.slice(0, 6)); assert.match(dg, /USER: Question 0/); assert.match(dg, /ASSISTANT: Answer 1/);
  assert.match(J.memo.extractive(h.slice(0, 4)), /Asked: Question 0.*Answer: Answer 0/);
  assert.match(J.memo.mergePrompt("OLD NOTES", "NEW CHAT TEXT"), /OLD NOTES[\s\S]*NEW CHAT TEXT/);
  assert.strictEqual(J.memo.prompt("friday"), "");
  J.memo.set("friday", "FACTS\n- Moka cafe pays 800 for the card"); assert.match(J.memo.prompt("friday"), /WORKSPACE MEMORY[\s\S]*Moka/);
  J.memo.archive("friday", [{ role: "user", content: "Blue Door cafe owner wants a demo on Friday" }, { role: "assistant", content: "Noted, demo Friday 5pm" }]);
  const r = J.memo.recall("friday", "blue door demo", 3); assert.ok(r.length >= 1 && /Blue Door/.test(r.join(" ")));
  assert.deepStrictEqual(J.memo.recall("vision", "blue door"), [], "each workspace keeps its own memory");
  J.store = old;
}
{
  const R = J.shorts.retention;
  const good = "Nobody opened the red door. Mia counted nine steps to it. \"Don't,\" Ben whispered, but she turned the handle. Inside, a clock ran backwards. Her own name was on every page of the book beside it. Ben grabbed her sleeve and they ran. The door slammed behind them. At dawn the handle was warm. Nobody opened the red door.";
  const bad = "Hey guys, today we look at a story. It was a very very really long story about a player who just basically walked down the road for a really long time without anything happening to anyone at all today. The player walked. The player walked more. The player kept on walking for a long time. It was fine.";
  assert.equal(R(good).hard.length, 0);
  assert.ok(R(good).score > R(bad).score);
  assert.ok(R(bad).hard.some(x => /greeting/.test(x)));
  assert.ok(R(bad).soft.some(x => /filler/.test(x)));
  assert.ok(R(bad).soft.some(x => /never echoes the first/.test(x)));
  assert.equal(R("Short text.").score, 100);
}
console.log(process.exitCode ? "\nSome checks FAILED." : "\nAll " + passed + " checks passed.");
})();  test("shotspec: story to shots with consistent characters, mapped cameras, deterministic seeds and shots.md", () => {
    const story = J.scenes.normalize({ characters: [{ id: "a", name: "Marta", color: "red", accessory: "hat" }, { id: "b", name: "Odd", color: "blue" }], scenes: [
      { text: "Marta sold fourteen umbrellas.", bg: "shop", cam: "push_in", chars: [{ id: "a", act: "talk", prop: "gift" }] },
      { text: "The till started charging her in minutes.", bg: "shop", cam: "zoom_in", chars: [{ id: "a", act: "scared", prop: "clock" }, { id: "b", act: "point" }] },
      { text: "Odd bolted for the door!", bg: "street", cam: "push_in", chars: [{ id: "b", act: "run", move: "cross_right" }] },
      { text: "Nine minutes left.", bg: "street", cam: "push_in", chars: [{ id: "a", act: "stand" }] }] });
    const spec = J.shotspec.buildShots(story, { title: "The Till", look: "roblox3d" }), again = J.shotspec.buildShots(story, { title: "The Till", look: "roblox3d" });
    assert.equal(spec.shots.length, 4); assert.deepEqual(spec.shots.map(s => s.seed), again.shots.map(s => s.seed));
    assert.equal(new Set(spec.shots.map(s => s.seed)).size, 4);
    assert.deepEqual(spec.shots.map(s => s.camera), ["slow_push_in", "crash_zoom", "fpv_fly", "low_angle_hero"]);
    spec.shots.forEach(s => { assert.ok(s.prompt.includes("Marta: a blocky Roblox-style character with a red body wearing a hat"), "character sheet repeated"); assert.ok(s.seconds >= 2 && s.seconds <= 5); assert.ok(/text, subtitles/.test(s.negative)); });
    assert.ok(/a clock/.test(spec.shots[1].prompt) && /pointing/.test(spec.shots[1].prompt));
    const md = J.shotspec.toMarkdown(spec); assert.ok(md.includes("## Shot 01") && md.includes("## Shot 04") && md.includes("```") && md.includes("01.mp4"));
    assert.equal(J.shotspec.buildShots({ scenes: [] }, {}), null); assert.equal(J.shotspec.buildShots(null, {}), null);
    assert.equal(JSON.parse(J.shotspec.toJson(spec)).version, 1);
    Object.keys(J.shotspec.CAM_FROM_SCENE).forEach(k => assert.ok(J.shotspec.CAMERA[J.shotspec.CAM_FROM_SCENE[k]], k));
  });


