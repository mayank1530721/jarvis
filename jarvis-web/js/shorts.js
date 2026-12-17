// Roblox Shorts studio, the parts that need no screen: script rules and checks, caption timing, voice (Gemini speech) and WAV helpers.
// The picture side (recording the video in the browser) lives in app-shorts.js.
(function (root) {
  var J = root.J = root.J || {};

  var STYLES = {
    rule: "an \"In this world / In this town\" story, the format of the biggest Roblox story Shorts: ONE simple rule changes normal life (for example: every pet can turn human; everyone is paid in compliments; nobody can lie on Tuesdays). Show daily life under the rule, then ONE odd character or exception who does not fit it (the viewer asks \"why not me?\" or \"what happens now?\"), a conflict that tests the rule, and an ending that pays off or leaves a cliffhanger. It is clearly fiction.",
    emotional: "a warm, surprising story with an emotional twist that makes people feel something (a kindness repaid, a lonely player and a secret, a promise kept). Roblox is the setting. It is clearly fiction.",
    pet: "a cute fantasy about pets or animals in a Roblox world (a pet that can suddenly talk or turn human, a pet with a secret mission). Warm and funny with a surprising twist. It is clearly fiction.",
    mystery: "a clever mystery where a Roblox player follows clues to a surprising answer, with a rule of the world that the viewer learns and a twist that changes what we saw. It is clearly fiction.",
    funny: "a funny first-person story about a Roblox moment where a small mistake snowballs (a noob mistake, a troll that backfires, a lucky escape). It is clearly fiction.",
    adventure: "an adventure where a Roblox player has one clear goal, a ticking clock and an obstacle that forces a clever or brave choice. It is clearly fiction.",
    whatif: "a \"WHAT IF\" countdown explainer in the style of the biggest what-if Shorts: take ONE everyday thing (rubber, gravity for 5 seconds, all the salt, every battery) and make it vanish or change for a short time, then narrate the chain reaction second by second, starting with small funny annoyances and escalating to a world-sized catastrophe. Hook: \"What if [thing] disappeared for 10 seconds?\" (8 words or fewer). Every beat names a REAL, checkable consequence (what that thing is actually used for: tires, shoe soles, seals, hoses, wiring insulation, elastic, balloons...) and shows it happening to the cartoon characters and objects. The last beat is the bigger twist (what is still broken AFTER the thing comes back, or the one detail nobody expects). Plain, confident narrator voice, no jokes that need a setup. It is a hypothetical, so say \"imagine\" or \"what if\" and never claim it is real news.",
    scary: "a tense, original scary story with a clear rule that gets broken and a twist (never a ghost, a haunted place or a watcher; invent something fresh). It is clearly fiction."
  };
  // Words for a target length: about 3 spoken words a second (the AI voice reads fast).
  function plan(sec) { sec = [30, 45, 60].indexOf(Number(sec)) >= 0 ? Number(sec) : 30; var t = Math.round(sec * 3.0); return { sec: sec, lo: t - 8, hi: t + 8, min: Math.round(t * 0.75), max: Math.round(t * 1.25) }; }
  // What makes a short story hold people: a hook with a stake, escalating specific beats, a twist, and an ending that loops back.
  var CRAFT = "CRAFT (follow strictly):\n" +
    "1. HOOK = sentence 1, 8 words or fewer, makes a stranger stop scrolling at once. It states something specific and wrong or impossible with a stake, never a calm setup. Good: \"My pet started typing in chat. Only I could see it.\" / \"The egg had my name on it.\" / \"I had 30 seconds before the server closed.\" Bad: \"So one day I was playing.\" / \"I stole the golden egg.\" (no tension).\n" +
    "2. STRUCTURE: hook, then ONE short line of setup (where, what you wanted), then THREE escalating beats where each is worse than the last and adds a NEW concrete detail (a sound, a color, a number, a word someone typed), then a TWIST that changes what the hook meant, then a last line that loops back to the hook or leaves a cliffhanger question.\n" +
    "3. Be specific and sensory: exact numbers, colors, what the chat said. Never vague filler. BANNED words and phrases: suddenly, thin air, strange sound, little did I know, I don't know why, creepy feeling, it was a dark night.\n" +
    "4. Spoken style: 4 to 9 words per sentence, simple words, present tense is fine, contractions, no explaining the moral.\n" +
    "5. Every beat must be something you could SHOW: an object, a person, a place or an action.\n" +
    "7. RETENTION (from research on top Shorts): something must change every 2 to 3 seconds (a new scene, a new reveal, a new line of dialogue); put a pattern interrupt (a question, a number, a reversal) every 3rd scene; the payoff must match the promise of the hook; keep sentences under 10 words; NO filler like \"in this video\" or \"let me tell you\"; never begin with waking up, eating or introductions.\n" +
    "8. HOOK FORMULAS that work (pick one): RULE + CONTRADICTION (\"In this town every pet can turn human... so why did my cat never change?\"); START MID-STORY (open at the tension peak, explain after); CURIOSITY GAP (name something hidden and tie it to an outcome, then pay it off); DIRECT STAKE (\"I had 30 seconds before the server closed.\"). The first line is also the on-screen text: make it readable in 2 seconds.\n" +
    "9. LOOP: for a single story, make the last line echo a word or idea from the first line so a replay feels natural; never end with goodbyes, \"follow for more\" or a moral. In a series the last line is the cliffhanger instead.\n" +
    "9b. COMPLETE SENTENCES ONLY: the script is read aloud and captioned a few words at a time, so every sentence needs a subject and a verb and must end on a meaningful word. Never clip a sentence (\"My arm into floating.\", \"Part.\", \"Spike!\"). One-word sentences are allowed at most twice, and only real words like \"Run.\" or \"Nothing.\". Say what physically happens in normal grammar (\"My arm started floating away from my shoulder.\").\n" +
    "10. RETENTION (YouTube Shorts are judged on how many people stay to the end, so a boring middle is a failure): every sentence must do ONE job, raise the stakes, reveal something new, or flip what we thought. Delete any sentence that only explains, describes the weather or repeats. Average sentence length 6 to 12 words; a few 3-word punches are good. Open a question in the first 5 seconds (what is it? why? who?) and do NOT answer it until the last third. At about 40 percent of the video add a RE-HOOK: a line that breaks the pattern (\"But that was the easy part.\", \"Then the number changed.\"). Speak straight to the viewer with you and your at least twice. Use exact specifics (a number, a name, a color, an exact time) instead of general words like \"something\", \"a lot\" or \"weird\". Never start with a greeting, a channel intro or \"in this video\". The final line is the payoff or the twist, never a summary or a moral.\n" +
    "11. ANTI-STOCK (free AI models drift to the same stories, so fight it): before writing, silently list the 3 most obvious versions of this idea and DO NOT write any of them. Build the story on ONE odd, concrete detail a stranger would not guess (a weirdly specific rule, an unexpected job, a strange object with a price or a number on it). BANNED stock words and plots: forbidden, ancient, corrupted/corruption, glitch/glitched, mysterious, dark power, chosen one, secret society, cursed, Level 0 underdog who steals a rank, a dagger/sword that carries a curse, a hidden bot, an evil admin. Name people and objects with exact, slightly unusual names, include at least 3 exact numbers or times, and let each character want something different from the others.\n" +
    "6. ORIGINALITY: the viewer has seen the usual ones a thousand times. NEVER use these clichés: a ghost, a glowing red eye, a figure watching you, something vanishing, a haunted place, a creepy stranger, an egg or box that opens to something scary, a jump-scare ending. Start from a clear WANT (what the main character needs), a RULE of this world, and an OBSTACLE, then pick the surprising choice instead of the obvious one. The twist must change how we understand the hook.\n";
  function ctxBlock(ctx) {
    if (!ctx) return "";
    var t = "";
    if (ctx.research) t += "\nRESEARCH ON WHAT IS WORKING NOW (use for taste and format, never copy a story; never state a fact from it about a real game unless it is written here):\n" + String(ctx.research).slice(0, 1800) + "\n";
    if (ctx.series) {
      var s = ctx.series, e = ctx.episode || {};
      t += "\nTHIS IS EPISODE " + e.n + " OF " + s.episodes.length + " OF A SERIES. Series title: " + s.title + ". Premise: " + s.premise + ". World rules: " + s.world + ".\n" +
        "Recurring characters (use EXACTLY these ids, names and colors): " + JSON.stringify(s.characters) + "\n" +
        "Season plan:\n" + s.episodes.map(function (x) { return x.n + ". " + x.title + ": " + x.beat; }).join("\n") + "\n" +
        (ctx.prev && ctx.prev.length ? "What already happened (do NOT repeat it, at most one 6-word recap at the start):\n" + ctx.prev.map(function (x) { return "Ep " + x.n + ": " + x.summary; }).join("\n") + "\n" : "") +
        "This episode's job: " + (e.beat || "") + (e.n >= s.episodes.length ? " It is the FINAL episode: pay off the whole story and answer the big question." : " End on a cliffhanger that makes people need episode " + (e.n + 1) + " (an unanswered question or a reversal), not on a summary.") +
        " The hook must still work for someone who has not seen earlier episodes.\n";
    }
    return t;
  }
  function writerRules(style, sec, ctx) {
    return ctxBlock(ctx) + "You write voice-over scripts for faceless YouTube Shorts about Roblox. Write " + (STYLES[style] || STYLES.emotional) + "\n" +
      CRAFT + "LENGTH: " + plan(sec).lo + " to " + plan(sec).hi + " words, about " + plan(sec).sec + " seconds when spoken. The FIRST sentence is the hook: 8 words or fewer, it makes a stranger stop scrolling. Short spoken sentences, simple words, no stage directions, no emojis, no hashtags, no headings inside the script. Build tension, then a twist or a punchy ending that makes people comment. RETENTION: no greeting and no 'did you know'; start inside the action. Put a reversal or a spoken line around the halfway point so viewers who drifted come back. Vary sentence length (short punches between longer lines, none over 20 words). End on a line of 12 words or fewer that echoes the first line or asks the viewer a pointed question, so the Short loops and people comment. Invent no real usernames, real people or real statistics, never claim Roblox said or did anything, and never present the story as true: it is fiction.\n" +
      "Reply with ONLY a JSON object: {\"title\": \"under 70 characters, curiosity but no lies\", \"script\": \"the full voice-over\", \"description\": \"one line plus a call to comment\", \"summary\": \"one sentence: what happened in this story, for continuity\", \"tags\": [\"5 to 8 single words without #\"], \"scenes\": [\"4 to 6 short notes on what the background footage should show, in order\"]}";
  }
  function animatedRules(style, sec, ctx) {
    return ctxBlock(ctx) + "You write voice-over stories for faceless YouTube Shorts that are ACTED OUT as a cartoon animation. Write " + (STYLES[style] || STYLES.emotional) + "\n" + (style === "whatif" ? whatifRules() : "") +
      CRAFT + "STORY ENGINE: before writing, silently decide the hero's concrete want, the rule or obstacle, the cost of failure, three attempts that escalate, and a reveal that changes the meaning of an earlier detail. The plot must be original, not a shuffled version of a common ghost/egg/secret-box story. Every sentence must do at least one job: raise a question, cause an action, change the stakes, reveal information, or pay off a setup. Use specific names, objects, numbers and choices instead of generic phrases. Include 2 to 4 short lines of natural character dialogue in quotation marks where it helps; the narrator remains the voice-over. The ending must be earned by the events, not a random twist.\n" +
      "The story is a narrator talking while cartoon characters act. Split it into " + (plan(sec).sec <= 30 ? "9 to 11" : plan(sec).sec <= 45 ? "13 to 16" : "17 to 20") + " SCENES (each one a new shot of about 3 seconds; one short sentence or two per scene). Together the scene texts are " + plan(sec).lo + " to " + plan(sec).hi + " words (about " + plan(sec).sec + " seconds when spoken, no longer). Scene 1 starts with the hook sentence. RETENTION: no greeting and no 'did you know'; start inside the action. Put a reversal or a spoken line around the halfway point so viewers who drifted come back. Vary sentence length (short punches between longer lines, none over 20 words). End on a line of 12 words or fewer that echoes the first line or asks the viewer a pointed question, so the Short loops and people comment. No emojis, no hashtags, no real names or statistics, never claim it is true or that Roblox said anything: it is fiction.\n" +
      "You may ONLY use these names (anything else is replaced):\n" + J.scenes.lib() + "\n" +
      "STORYBOARD QUALITY (miniature film, not slideshow): build a visible cause-and-effect chain. Each scene must show a new event, choice, consequence, clue or reaction; a new background alone does NOT count. Give the hero a physical objective in the opening, show at least three attempts that change the situation, let the obstacle push back, then stage the reveal and payoff as separate visual beats. Characters must interact: approach, hand over, take, point at, protect, block, chase, help or react to another character; do not place everyone facing the viewer in every shot. Use at least 4 backgrounds, 5 distinct actions, 3 meaningful props and 3 camera types when the scene count allows. Avoid adjacent repeated lead actions and avoid using the same camera more than 3 scenes in a row. Make each prop causally relevant, not decorative. Use wide shots to establish geography, medium shots for interaction, close shots for evidence, over-shoulder for discovery and reaction shots after a reversal. At least one scene must show a visible consequence of the previous scene. The climax must be visually larger or closer than the setup. The final image must pay off the hook or create the next episode question. Give each scene an emotional intention expressed through character action. The final scene must not introduce an unrelated object or location.\n" +
      "CALLOUTS: for up to 4 scenes add \"callout\": a 1-to-4-word stamp shown big on screen with the key fact or number of that scene (for example \"1.5 BILLION TIRES\", \"10 SECONDS\", \"NO BRAKES\"); leave it out when a scene has nothing worth stamping.\n" +
      "Give 1 to 3 characters, each {\"id\",\"name\",\"color\",\"accessory\": none|hat|glasses|cap|hair|helmet|pigtails|longhair|bunny}. For every scene choose a background, a camera (choose wide to establish a location, over_shoulder for a character viewpoint, orbit for a reveal, pan_left/pan_right to follow movement, zoom_in for a clue, zoom_out for scale, and shake only for a major impact; do not use push_in for every scene) and what each character on screen does (an action, a position, a movement chosen from none|enter_left|enter_right|exit_left|exit_right|cross_left|cross_right|jump, and a prop that SHOWS the key object of that scene's words: if the words say egg use egg or glow_egg, a red eye use eye, a note use note, a pistol or gun use gun, a knife use dagger). Use a different action in consecutive scenes and use jump_scare for the biggest shock. Use at least 3 DIFFERENT backgrounds and never the same background in 3 scenes in a row (a shop, arena, rooftop, lobby, cave and space exist besides the basic ones). Whenever the words name an animal, thing or feeling, show it with the matching prop (rat, bird, cat, dog, money_bag, coin_stack, trophy, chat, screen, portal, sword, crown, bomb, gem, fire, star, question, exclaim, rocket) and give the characters expressive actions (laugh, angry, think, shrug, dance, facepalm, scared, happy), not just stand or talk.\n" +
      "Reply with ONLY a JSON object: {\"title\":\"under 70 characters\",\"description\":\"one line plus a call to comment\",\"summary\":\"one sentence: what happened in this story, for continuity\",\"tags\":[\"5 to 8 words\"],\"characters\":[...],\"scenes\":[{\"text\":\"what the narrator says in this scene\",\"bg\":\"street\",\"cam\":\"push_in\",\"chars\":[{\"id\":\"c1\",\"pos\":\"center\",\"act\":\"talk\",\"move\":\"enter_left\",\"prop\":\"none\"}]}]}";
  }
  // Extra rules for the countdown format; appended to the writer prompt when the style is "whatif".
  function whatifRules() {
    return "WHAT-IF FORMAT: the scene list is a COUNTDOWN. Scene 1 is the hook (the question, characters in a normal moment, a prop that shows the thing, e.g. a tire or shoe). The middle scenes are seconds of the countdown in order, each one a NEW real consequence that follows from the last (use the actual uses of the thing, with the matching prop or background in view: tire, car, plane, shoe, balloon...). The final scene is the twist. Also return \"whatif\":{\"label\":\"THE THING: GONE\" (max 20 characters, upper case, e.g. RUBBER: GONE),\"seconds\":10}. The app draws a live countdown clock from this. Facts must be true to how the world works; do not invent numbers or statistics. Keep it light but sure of itself, like a science explainer.\n";
  }
  function parseStory(text, forceChars) {
    var j = jsonOf(text); if (!j || Array.isArray(j) || !root.J.scenes) return null;
    if (forceChars && forceChars.length) j.characters = forceChars;
    var n = root.J.scenes.normalize(j); if (!n) return null;
    var tags = Array.isArray(j.tags) ? j.tags : String(j.tags || "").split(/[,\s]+/);
    return { summary: String(j.summary || "").trim().slice(0, 300), title: String(j.title || "").trim().slice(0, 100), script: n.scenes.map(function (x) { return x.text; }).join(" "), description: String(j.description || "").trim().slice(0, 400),
      tags: tags.map(function (x) { return String(x).replace(/^#/, "").trim(); }).filter(Boolean).slice(0, 10), scenes: [], story: n };
  }
  function hookRules(sec) {
    return CRAFT + "TASK: for the story idea given, write 6 DIFFERENT possible hook lines (sentence 1 only, 8 words or fewer, each a different angle). Then act as a harsh editor and pick the ONE most likely to stop a stranger scrolling (specific, a question the viewer needs answered, a stake or something impossible). Reply with ONLY JSON: {\"hooks\": [6 strings], \"best\": number 1 to 6}.";
  }
  function judgeRules() {
    return "You are a harsh short-video editor. Pick the ONE hook most likely to stop a stranger scrolling: it must be specific, create a question the viewer needs answered, carry a stake or something impossible, and be 8 words or fewer. Reject calm setups. Reply with ONLY JSON: {\"best\": the number (1 to 6) of the winner, \"hook\": \"the winner, lightly sharpened if it helps\"}.";
  }
  function storyJudgeRules() {
    return "You are KHONSHU, a strict editor of short animated stories who has read ten thousand Roblox and game stories. Do NOT rewrite the story. Judge the submitted draft as a complete 30/45/60-second mini-film. Score 0-100 and be stingy: most drafts deserve 40-65, 80+ is rare, 90+ almost never. FIRST ask: could this exact story be summarised as a stock game plot (scavenger finds forbidden weapon, corruption spreads, secret bot, cursed item, chosen underdog)? If yes the score is capped at 55 no matter how well it is structured. Reward only: a hook with a real question; one odd, specific, memorable detail nobody would predict; a protagonist who wants something specific; escalating attempts that change the situation with clear cause-and-effect between scenes; a twist prepared by earlier details; exact numbers, names and natural dialogue; visuals that show what is said. Penalize generic narration, stock vocabulary, random twists, repeated beats, filler and scenes that only change background. Return ONLY JSON: {\"score\": number, \"stock\": true or false, \"problems\": [up to 5 short concrete problems], \"fixes\": [up to 5 actionable story edits that replace stock elements with specific, surprising ones]}.";
  }
  function parseStoryJudge(text) {
    var j = jsonOf(text); if (!j || Array.isArray(j)) return null;
    var score = Number(j.score); if (!isFinite(score)) return null;
    function list(v) { return (Array.isArray(v) ? v : []).map(function(x){ return String(x || "").trim().slice(0, 180); }).filter(Boolean).slice(0, 5); }
    return { score: Math.max(0, Math.min(100, Math.round(score))), stock: j.stock === true, problems: list(j.problems), fixes: list(j.fixes) };
  }
  // One call now gives the hooks AND the winner (a separate judge call was slow).
  function parsePick(text) { var j = jsonOf(text), list = Array.isArray(j) ? j : (j && j.hooks); if (!Array.isArray(list)) return ""; var hooks = list.map(function (x) { return String(x && x.hook || x || "").trim(); }).filter(Boolean); var n = Array.isArray(j) ? 1 : Number(j.best); return hooks[(n >= 1 && n <= hooks.length ? n : 1) - 1] || ""; }
  function parseHooks(text) { var j = jsonOf(text); return Array.isArray(j) ? j.map(function (x) { return String(x && x.hook || x || "").trim(); }).filter(Boolean).slice(0, 8) : []; }
  function parseJudge(text, hooks) { var j = jsonOf(text); if (!j || Array.isArray(j)) return ""; var h = String(j.hook || "").trim(); return h || (hooks && hooks[(Number(j.best) || 0) - 1]) || ""; }
  // The whole season in one go: premise, world rules, 2-4 recurring characters, and one beat per episode with a cliffhanger chain.
  function seriesRules(n, sec, style, research) {
    return CRAFT + (research ? "\nRESEARCH ON WHAT IS WORKING NOW (taste and format only):\n" + String(research).slice(0, 1800) + "\n" : "") +
      "TASK: plan a faceless Roblox story SERIES of exactly " + n + " episodes of about " + plan(sec).sec + " seconds each, one continuous story. Style: " + (STYLES[style] || STYLES.emotional) + "\n" +
      "Give it: a clear premise (who wants what and what stands in the way), 3 to 5 WORLD RULES that stay true, 2 to 3 recurring characters, then one beat per episode. Every episode must have its own mini-hook and end on a cliffhanger or reversal that pulls into the next; the middle episodes escalate and complicate, episode " + Math.round(n / 2) + " is a big turn, the final episode pays everything off with a satisfying, surprising answer. No clichés (ghost, red eye, watcher, haunted place, jump scare). Fiction only, never claim it is real.\n" +
      "Characters use these names only: colors " + Object.keys(root.J.scenes.COLORS).join(", ") + "; accessory none|hat|glasses|cap|hair|helmet|pigtails|longhair|bunny.\n" +
      "Reply with ONLY JSON: {\"title\":\"series title\",\"premise\":\"2 sentences\",\"world\":\"the world rules in one paragraph\",\"characters\":[{\"id\":\"c1\",\"name\":\"\",\"color\":\"blue\",\"accessory\":\"none\"}],\"episodes\":[{\"n\":1,\"title\":\"under 60 characters\",\"beat\":\"what happens in 2 sentences, ending on the cliffhanger\"}]}";
  }
  function parseSeries(text, expectedCount) {
    var j = jsonOf(text); if (!j || Array.isArray(j) || !Array.isArray(j.episodes) || j.episodes.length < 2 || j.episodes.length > 20) return null;
    if (expectedCount && j.episodes.length !== Number(expectedCount)) return null;
    var chars = root.J.scenes.chars(j.characters), eps = j.episodes.map(function (e, i) { return { n: i + 1, title: String(e && e.title || ("Episode " + (i + 1))).slice(0, 80), beat: String(e && e.beat || "").slice(0, 400), done: false, summary: "", draft: null }; }).filter(function (e) { return e.beat; });
    if (eps.length < 2 || (expectedCount && eps.length !== Number(expectedCount))) return null;
    return { id: "s" + Date.now().toString(36), title: String(j.title || "My series").slice(0, 80), premise: String(j.premise || "").slice(0, 500), world: String(j.world || "").slice(0, 700), characters: chars, episodes: eps };
  }
  // Random "sparks" so ideas stop repeating the same obvious stories: each idea must be built from one spark.
  var WANTS = ["to be picked for a team", "to return a lost item to its owner", "to win one round without cheating", "to say sorry before the server closes", "to protect a younger player", "to find who keeps leaving gifts", "to prove they are not a noob", "to save their pet from being traded", "to keep a promise to a friend who left", "to finish a build before the timer ends"];
  var TWISTS = ["the helper was the one causing the problem", "the rival was secretly helping all along", "the thing they chased was already in their inventory", "the rules of the game changed once, quietly", "the pet understood everything the whole time", "the story is told by the object, not the player", "the ending reverses who was the beginner", "the villain only wanted to be asked to play", "the prize was never the point", "the one who left never actually left"];
  var TONES = ["warm and funny", "bittersweet", "tense but kind", "silly and fast", "mysterious but wholesome", "proud underdog"];
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function shuf(a) { var b = a.slice(), i, j, t; for (i = b.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = b[i]; b[i] = b[j]; b[j] = t; } return b; }
  function sparks(n) { var w = shuf(WANTS), t = shuf(TWISTS), out = [], i; for (i = 0; i < n; i++) out.push((i + 1) + ". want: " + w[i % w.length] + "; twist: " + t[i % t.length] + "; tone: " + pick(TONES)); return out.join("\n"); }
  function ideaRules(style) {
    return "You suggest ideas for faceless Roblox story Shorts. The style is: " + (STYLES[style] || STYLES.emotional) + " From the notes below (what is trending in Roblox) and your own sense of what works, give 8 DIFFERENT fictional story ideas, idea number N built on spark number N below (bend the spark to fit the style and the notes, never copy it word for word), each with a clear WANT, a surprising twist, and NONE of these clichés: ghost, glowing red eye, creepy watcher, haunted place, vanishing, egg or box with something scary inside. Never state facts or numbers about real games that are not in the notes. SPARKS:\n" + sparks(8) + "\nReply with ONLY a JSON array of 8 objects: {\"idea\": \"one sentence story premise\", \"game\": \"the Roblox game or genre it happens in, or empty\"}.";
  }

  function jsonOf(text) {
    var t = String(text || ""), a = t.search(/[\[{]/); if (a < 0) return null;
    var open = t[a], close = open === "{" ? "}" : "]", b = t.lastIndexOf(close);
    if (b <= a) return null;
    try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; }
  }
  function parseScript(text) {
    var j = jsonOf(text); if (!j || Array.isArray(j) || typeof j.script !== "string") return null;
    var tags = Array.isArray(j.tags) ? j.tags : String(j.tags || "").split(/[,\s]+/);
    return { summary: String(j.summary || "").trim().slice(0, 300), title: String(j.title || "").trim().slice(0, 100), script: String(j.script).replace(/\s+/g, " ").trim(), description: String(j.description || "").trim().slice(0, 400),
      tags: tags.map(function (x) { return String(x).replace(/^#/, "").trim(); }).filter(Boolean).slice(0, 10), scenes: (Array.isArray(j.scenes) ? j.scenes : []).map(String).slice(0, 8) };
  }
  function parseIdeas(text) {
    var j = jsonOf(text); if (!Array.isArray(j)) return [];
    return j.map(function (x) { return typeof x === "string" ? { idea: x, game: "" } : { idea: String(x && x.idea || "").trim(), game: String(x && x.game || "").trim(), hook: String(x && x.hook || "").trim(), worldRule: String(x && x.worldRule || "").trim(), heroWant: String(x && x.heroWant || "").trim(), episodeEngine: String(x && x.episodeEngine || "").trim(), emotion: String(x && x.emotion || "").trim(), visualSignature: String(x && x.visualSignature || "").trim(), evidenceNote: String(x && x.evidenceNote || "").trim(), scores: x && x.scores || {} }; }).filter(function (x) { return x.idea; }).slice(0, 10);
  }
  function words(s) { return (String(s || "").match(/\S+/g) || []); }
  // Retention audit: the Shorts feed rewards a clean first line, a turn in the middle, a punchy ending and a reason to replay or comment.
  var STOPW = /^(the|a|an|and|but|or|so|to|of|in|on|at|it|is|was|i|you|he|she|we|they|my|his|her|their|your|that|this|with|for|not|had|has|have|just|then|there)$/i;
  function retention(text) {
    var t = String(text || "").replace(/\s+/g, " ").trim(), sents = t.split(/(?<=[.!?])\s+/).filter(Boolean), wc = words(t).length, hard = [], soft = [];
    if (wc < 40 || sents.length < 5) return { hard: hard, soft: soft, score: 100 };
    var first = sents[0], last = sents[sents.length - 1];
    if (/^(hey|hi|hello|welcome|what's up|today|in this (video|short)|so,? |did you know|have you ever|let me tell you|you won't believe)/i.test(first)) hard.push("opens with a greeting or stock intro; start inside the action");
    var lens = sents.map(function (x) { return words(x).length; }), mean = lens.reduce(function (a, b) { return a + b; }, 0) / lens.length, sd = Math.sqrt(lens.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / lens.length);
    if (Math.max.apply(null, lens) > 20) soft.push("one sentence runs past 20 words; split it so the voice never drags");
    if (sd < 2) soft.push("every sentence is the same length; vary short punches with longer lines for rhythm");
    var mid = sents.slice(Math.floor(sents.length * 0.35), Math.ceil(sents.length * 0.7)).join(" ");
    if (!/(\?|\b(but|except|until|instead|then|wrong|never|only|suddenly|turns out|that's when)\b|["“][^"”]{2,}["”])/i.test(mid)) soft.push("the middle has no turn or re-hook; add a reversal, a question or a spoken line around the halfway point");
    function keys(x) { return words(x).map(function (w) { return w.toLowerCase().replace(/[^a-z0-9']/g, ""); }).filter(function (w) { return w.length > 3 && !STOPW.test(w); }); }
    var fk = keys(first), lk = keys(last), loop = fk.some(function (w) { return lk.indexOf(w) >= 0; }) || /\?$/.test(last);
    if (!loop) soft.push("the last line never echoes the first or asks something; end on a callback or a question so viewers replay or comment");
    if (words(last).length > 12) soft.push("the final line is too long; end on a short punch of 12 words or fewer");
    var fill = (t.match(/\b(very|really|literally|basically|actually|just)\b/gi) || []).length;
    if (fill > 3) soft.push("cut filler words (very, really, literally, basically, actually, just)");
    return { hard: hard, soft: soft, score: Math.max(0, 100 - hard.length * 15 - soft.length * 6) };
  }
  // Deterministic draft score for comparing revisions; it is a useful gate, not a substitute for human taste.
  function quality(s, sec) {
    var P = plan(sec), text = String(s && s.script || ""), scenes = s && s.story && Array.isArray(s.story.scenes) ? s.story.scenes : [];
    var sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean), first = sentences[0] || "", wc = words(text).length;
    var score = 100, issues = [], bgs = {}, acts = {}, cams = {}, props = {}, exact = {}, consecutive = 0, sameCam = 0, missingObjects = 0, dialogue = (text.match(/["“][^"”]{2,90}["”]/g) || []).length;
    function penalize(points, msg) { score -= points; issues.push(msg); }
    if (words(first).length > 8) penalize(12, "opening hook is too long");
    if (wc < P.min || wc > P.max) penalize(18, "spoken length is outside the target");
    if (sentences.length < 7) penalize(8, "story has too few distinct beats");
    if (sentences.length && wc / sentences.length > 13) penalize(6, "sentences are too long and slow; shorten them so every line moves the story");
    if (!/\b(you|your|you're|yours)\b/i.test(text) && P.sec >= 30) penalize(3, "never speaks to the viewer (use you / your)");
    if (/\b(then i woke up|and then|little did i know|suddenly|thin air|strange sound|creepy feeling)\b/i.test(text)) penalize(8, "uses a familiar filler or shortcut");
    var tokens = text.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim().split(" "), bigrams = {};
    for (var bi = 0; bi < tokens.length - 1; bi++) { var pair = tokens[bi] + " " + tokens[bi + 1]; bigrams[pair] = (bigrams[pair] || 0) + 1; }
    if (Object.keys(bigrams).some(function(k){ return bigrams[k] >= 3 && k.length > 5; })) penalize(6, "repeats the same phrase too often");
    if (scenes.length) {
      var minScenes = P.sec <= 30 ? 9 : P.sec <= 45 ? 13 : 17, maxScenes = P.sec <= 30 ? 11 : P.sec <= 45 ? 16 : 20;
      if (scenes.length < minScenes || scenes.length > maxScenes) penalize(12, "scene count does not match the video length");
      scenes.forEach(function(x, i) {
        bgs[x.bg] = 1; cams[x.cam] = 1;
        var line = String(x.text || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); exact[line] = (exact[line] || 0) + 1;
        var lead = x.chars && x.chars[0] ? x.chars[0].act : "stand";
        var sceneProps = {};
        (x.chars || []).forEach(function(c){ acts[c.act] = 1; if(c.prop && c.prop !== "none") { props[c.prop] = 1; sceneProps[c.prop] = 1; } });
        var objectRules = [
          { re: /\b(cat|kitten|pet)\b/i, ok: ["cat","dog"] }, { re: /\b(dog|puppy)\b/i, ok: ["dog"] },
          { re: /\b(rat|mouse)\b/i, ok: ["rat"] }, { re: /\b(bird)\b/i, ok: ["bird"] },
          { re: /\b(key)\b/i, ok: ["key"] }, { re: /\b(door|gate)\b/i, ok: ["door"] },
          { re: /\b(note|letter|message)\b/i, ok: ["note","chat","screen"] }, { re: /\b(phone|texted|text message)\b/i, ok: ["phone","chat","screen"] },
          { re: /\b(coin|coins|money|cash)\b/i, ok: ["coin","coin_stack","money_bag"] }, { re: /\b(gift|present)\b/i, ok: ["gift"] },
          { re: /\b(egg)\b/i, ok: ["egg","glow_egg"] }, { re: /\b(clock|timer|countdown)\b/i, ok: ["clock"] },
          { re: /\b(trophy|prize)\b/i, ok: ["trophy","gem","crown"] },
          { re: /\b(tire|tires|tyre|tyres|wheel|wheels)\b/i, ok: ["tire","car"] }, { re: /\b(car|cars|truck)\b/i, ok: ["car"] },
          { re: /\b(pistols?|handguns?|revolvers?|blasters?|guns?|rifles?)\b/i, ok: ["gun"] }, { re: /\b(daggers?|knife|knives)\b/i, ok: ["dagger","sword"] }, { re: /\bshields?\b/i, ok: ["shield"] }, { re: /\bmaps?\b/i, ok: ["map"] }, { re: /\b(flashlights?|torch)\b/i, ok: ["flashlight","lamp"] }, { re: /\b(backpacks?|rucksacks?)\b/i, ok: ["backpack"] },
          { re: /\b(balloon|balloons)\b/i, ok: ["balloon"] }, { re: /\b(shoe|shoes|sneaker|sneakers)\b/i, ok: ["shoe"] }, { re: /\b(plane|planes|airplane|jet)\b/i, ok: ["plane"] }
        ];
        objectRules.forEach(function(rule){ if(rule.re.test(x.text) && !rule.ok.some(function(name){ return sceneProps[name]; })) missingObjects++; });
        if (i && scenes[i-1].chars && scenes[i-1].chars[0] && x.chars && x.chars[0] && scenes[i-1].chars[0].act === lead) consecutive++;
        if (i && scenes[i-1].cam === x.cam) sameCam++; else sameCam = 0;
      });
      if (Object.keys(bgs).length < 4) penalize(8, "visuals need more location variety");
      if (Object.keys(acts).length < 5) penalize(8, "characters need more distinct actions");
      if (Object.keys(cams).length < 3) penalize(7, "shot plan needs more camera variety");
      if (Object.keys(props).length < 3) penalize(5, "story needs more meaningful visual objects");
      if (missingObjects) penalize(Math.min(18, missingObjects * 4), missingObjects + " story object mention(s) have no matching visible prop in their scene");
      if (consecutive > Math.floor(scenes.length / 4)) penalize(7, "lead character repeats actions too often");
      if (Object.keys(exact).some(function(k){ return k && exact[k] > 1; })) penalize(12, "storyboard repeats an identical scene line");
      if (sameCam > 2) penalize(5, "camera repeats for too many consecutive scenes");
      if (scenes.length >= 9 && scenes.filter(function(x){ return (x.chars || []).every(function(c){ return c.act === "stand" || c.act === "talk"; }); }).length > scenes.length * 0.45) penalize(8, "too many scenes are static talking poses");
    }
    var ret = retention(text); ret.hard.forEach(function (x) { penalize(10, x); }); ret.soft.forEach(function (x) { penalize(3, x); });
    if (dialogue < 2) penalize(3, "add a couple of short character dialogue lines where they improve the story");
    return { score: Math.max(0, Math.round(score)), issues: issues, metrics: { words: wc, sentences: sentences.length, scenes: scenes.length, backgrounds: Object.keys(bgs).length, actions: Object.keys(acts).length, cameras: Object.keys(cams).length, props: Object.keys(props).length, dialogueLines: dialogue, missingObjectProps: missingObjects } };
  }
  // Deterministic "is this stock?" detector: free models reuse the same game-story furniture, so count it instead of trusting a model's opinion of itself.
  var STOCK = [/\bforbidden\b/i, /\bancient\b/i, /\bcorrupt(ed|ion)?\b/i, /\bglitch(ed|es)?\b/i, /\bmysterious\b/i, /\bdark (power|force|secret)s?\b/i, /\bchosen one\b/i, /\bsecret society\b/i, /\bcursed?\b/i, /\blevel 0\b/i, /\bevil (admin|bot|player)\b/i, /\bhidden (bot|power|room)\b/i, /\bnothing would ever be the same\b/i, /\bwhat (they|he|she|i) (found|saw) (next|inside) (would|will)\b/i, /\beveryone (was|is) (shocked|stunned)\b/i, /\bbut then\b/i];
  function stockCheck(text) {
    var t = String(text || ""), hits = [], i, m;
    for (i = 0; i < STOCK.length; i++) { m = t.match(STOCK[i]); if (m) hits.push(m[0].toLowerCase()); }
    var nums = (t.match(/\b\d[\d,.:]*\b/g) || []).length, quotes = (t.match(/"[^"]{3,}"/g) || []).length;
    var names = (t.replace(/(^|[.!?]\s+|")[A-Z]/g, "$1x").match(/\b[A-Z][a-z]{2,}\b/g) || []).length;
    var specifics = nums + names;
    var issues = [], style = [];
    if (hits.length >= 2) issues.push("leans on stock game-story phrases (" + hits.slice(0, 4).join(", ") + "); replace each with a concrete, unusual detail");
    if (words(t).length >= 40 && nums < 2) style.push("too few exact numbers or times (use at least 3 specific ones)");
    if (words(t).length >= 40 && !quotes) style.push("no spoken line in quotation marks");
    return { hits: hits, specifics: specifics, numbers: nums, quotes: quotes, issues: issues, style: style, score: Math.max(0, Math.min(100, 100 - hits.length * 18 - (nums < 2 ? 10 : 0) - (quotes ? 0 : 6))) };
  }
  // Plain-English problems with a script (empty list = fine to voice).
  // A script is read aloud and captioned a few words at a time, so a clipped sentence ("my arm into floating", "Part.") ruins the video.
  var CLIP_END = /^(a|an|the|of|to|into|onto|in|on|at|by|for|with|from|and|but|or|so|my|his|her|their|your|our|its|that|this|than|like|as|is|was|were|be|been|are|am|not|no|i|he|she|we|they|it|me|him|them|us)$/i;
  function fragments(text) {
    var sents = String(text || "").replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+/).filter(Boolean), bad = [], lone = 0;
    sents.forEach(function (x) {
      var w = words(x);
      if (w.length === 1) { lone++; if (lone > 2) bad.push("too many one-word sentences (\"" + x + "\")"); else if (CLIP_END.test(w[0]) || /^(part|episode|ep)\b/i.test(w[0])) bad.push("clipped sentence \"" + x + "\"; write a full sentence"); }
      else if (w.length > 1 && CLIP_END.test(w[w.length - 1].replace(/[^\w']/g, ""))) bad.push("sentence ends on a dangling word: \"" + x + "\"; write complete sentences");
      else if (w.length > 2 && /\b(into|onto|toward|towards|like)\s+(floating|dry|wet|nothing)\b[.!?]?$/i.test(x) && /\bmy (arm|shoulder|leg|head|armor)\b/i.test(x)) bad.push("garbled sentence \"" + x + "\"; say what physically happens in normal grammar");
    });
    return bad.slice(0, 4);
  }
  function check(s, sec, hardOnly) {
    var P = plan(sec), bad = [], t = String((s && s.script) || ""), n = words(t).length, first = (t.split(/(?<=[.!?])\s+/)[0] || "");
    if (n < P.min) bad.push("too short (" + n + " words; it should be about " + P.lo + " to " + P.hi + " for " + P.sec + " seconds)");
    if (n > P.max) bad.push("too long (" + n + " words; over about " + Math.round(n / 2.6) + " seconds, the target is " + P.sec + ")");
    if (words(first).length > 8) bad.push("the opening line is too long to work as a hook (8 words at most)");
    if (/\b(suddenly|thin air|little did i know|strange sound|creepy feeling)\b/i.test(t)) bad.push("uses weak filler (suddenly, thin air, strange sound...)");
    if (/#\w/.test(t)) bad.push("hashtags inside the script");
    if (/[\u{1F300}-\u{1FAFF}]/u.test(t)) bad.push("emojis inside the script");
    if (/\[[^\]]*\]|\{[^}]*\}|lorem|TODO|\bINSERT\b/i.test(t)) bad.push("placeholder text");
    if (/\b(roblox (said|announced|confirmed|banned)|true story|this really happened|real story)\b/i.test(t)) bad.push("claims something real or official");
    stockCheck(t).issues.forEach(function (x) { bad.push(x); });
    fragments(t).forEach(function (x) { bad.push(x); });
    retention(t).hard.forEach(function (x) { bad.push(x); });
    if (!s || !String(s.title || "").trim()) bad.push("no title");
    // A valid JSON response is not automatically a good animated story.
    if (s && s.story && Array.isArray(s.story.scenes)) {
      var scenes = s.story.scenes, lo = P.sec <= 30 ? 9 : P.sec <= 45 ? 13 : 17, hi = P.sec <= 30 ? 11 : P.sec <= 45 ? 16 : 20;
      if (scenes.length < lo || scenes.length > hi) bad.push("animated story needs " + lo + " to " + hi + " scenes (got " + scenes.length + ")");
      var bgs = {}, acts = {}, props = {}, cams = {}, texts = {}, repeats = 0;
      scenes.forEach(function (x, i) {
        bgs[x.bg] = 1; cams[x.cam] = 1;
        var line = String(x.text || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); texts[line] = (texts[line] || 0) + 1;
        (x.chars || []).forEach(function (c) { acts[c.act] = 1; if (c.prop && c.prop !== "none") props[c.prop] = 1; });
        if (i && scenes[i - 1].chars && x.chars && scenes[i - 1].chars[0] && x.chars[0] && scenes[i - 1].chars[0].act === x.chars[0].act) repeats++;
      });
      if (scenes.length >= 6 && Object.keys(bgs).length < 3) bad.push("visual plan needs at least 3 different backgrounds");
      if (scenes.length >= 6 && Object.keys(acts).length < 4) bad.push("characters need at least 4 different actions, not repeated posing");
      if (scenes.length >= 6 && Object.keys(cams).length < 2) bad.push("camera plan needs more than one shot type");
      if (scenes.length >= 6 && repeats > Math.floor(scenes.length / 3)) bad.push("too many consecutive scenes repeat the same character action");
      if (scenes.length >= 8 && Object.keys(props).length < 2) bad.push("visual plan needs at least 2 meaningful props");
      if (Object.keys(texts).some(function (k) { return k && texts[k] > 1; })) bad.push("repeats a scene line instead of advancing the story");
    }
    if (!hardOnly && s && s.story && Array.isArray(s.story.scenes)) quality(s, sec).issues.forEach(function(issue){ if (bad.indexOf(issue) < 0) bad.push(issue); });
    return bad;
  }
  // Which word of a caption chunk is being spoken at progress q (0..1): longer words take longer.
  function wordAt(list, q) {
    var w = list.map(function (x) { return Math.max(2, String(x).replace(/\W/g, "").length + 1); }), tot = w.reduce(function (a, b) { return a + b; }, 0), acc = 0, i;
    q = Math.max(0, Math.min(0.9999, q)) * tot; for (i = 0; i < w.length; i++) { acc += w[i]; if (q < acc) return i; } return w.length - 1;
  }
  // Caption chunks of at most 4 words, breaking at punctuation first.
  function splitCaptions(script) {
    var out = [], parts = String(script || "").replace(/\s+/g, " ").trim().split(/(?<=[.!?,;:])\s+/);
    var DANGLE = /^(a|an|the|at|of|to|in|on|and|but|or|is|it|its|my|his|her|their|your|our|for|with|that|this|was|were|I|i|me|he|she|we|they|last|first|very|so|no|not|then|when|if|as|from|into|by|each|every|one|two|three|four|five|six|seven|eight|nine|ten)$|-[a-z]+$/i;
    parts.forEach(function (p) {
      var w = words(p), i = 0;
      while (i < w.length) {
        var take = Math.min(4, w.length - i), rest = w.length - i - take;
        if (rest > 0 && rest < 2) take = Math.min(w.length - i, take + (rest ? 0 : 0));   // do not leave a lone word behind
        while (take > 1 && rest > 0 && DANGLE.test(w[i + take - 1].replace(/[^\w-]/g, ""))) { take--; rest++; }   // keep "at a" with what follows
        out.push(w.slice(i, i + take).join(" ")); i += take;
      }
    });
    return out.filter(Boolean);
  }
  // Gives each chunk a start and end inside the audio, by how long it takes to say (letters, plus a pause after punctuation).
  function timeCaptions(chunks, duration) {
    var w = chunks.map(function (c) { return c.replace(/[^\w]/g, "").length + 2 + (/[.!?]$/.test(c) ? 4 : /[,;:]$/.test(c) ? 2 : 0); });
    var total = w.reduce(function (a, b) { return a + b; }, 0) || 1, t = 0;
    return chunks.map(function (c, i) { var d = duration * w[i] / total, r = { text: c, start: t, end: t + d }; t += d; return r; });
  }

  // ---- voice: Gemini speech (uses the Gemini key already in Settings) ----
  var VOICES = ["Puck", "Charon", "Kore", "Fenrir", "Leda", "Orus", "Aoede", "Zephyr"];
  function b64bytes(b64) { var s = root.atob(String(b64).replace(/\s+/g, "")), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  // Loudness check of a WAV made by pcmToWav (16-bit mono): length in seconds, peak 0..1, rms 0..1. Catches a voice that came back silent.
  function wavStats(w) {
    if (!w || w.length < 46) return { sec: 0, peak: 0, rms: 0 };
    var v = new DataView(w.buffer, w.byteOffset, w.byteLength), rate = v.getUint32(24, true) || 24000, n = Math.floor((w.length - 44) / 2), peak = 0, sum = 0, i, x;
    for (i = 0; i < n; i++) { x = Math.abs(v.getInt16(44 + i * 2, true)) / 32768; if (x > peak) peak = x; sum += x * x; }
    return { sec: n / rate, peak: peak, rms: n ? Math.sqrt(sum / n) : 0 };
  }
  function pcmToWav(pcm, rate) {
    rate = rate || 24000; var n = pcm.length, b = new Uint8Array(44 + n), v = new DataView(b.buffer);
    function str(o, s) { for (var i = 0; i < s.length; i++) b[o + i] = s.charCodeAt(i); }
    str(0, "RIFF"); v.setUint32(4, 36 + n, true); str(8, "WAVE"); str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, n, true); b.set(pcm, 44);
    return b;
  }
  // Finds the base64 audio anywhere in a reply (the two Gemini request styles answer in different shapes).
  function findAudio(o, depth) {
    if (!o || typeof o !== "object" || (depth || 0) > 8) return null;
    if (typeof o.data === "string" && o.data.length > 200 && (!o.type || /audio/i.test(o.type)) ) return { data: o.data, mime: o.mime_type || o.mimeType || "" };
    if (o.inlineData && o.inlineData.data) return { data: o.inlineData.data, mime: o.inlineData.mimeType || "" };
    for (var k in o) { var r = findAudio(o[k], (depth || 0) + 1); if (r) return r; }
    return null;
  }
  function toWav(found) {
    var bytes = b64bytes(found.data);
    if (bytes.length > 12 && String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) === "RIFF") return bytes;   // already a WAV file
    var m = /rate=(\d+)/.exec(found.mime || ""); return pcmToWav(bytes, m ? Number(m[1]) : 24000);
  }
  async function speak(key, text, voice, style, f, signal) {
    f = f || root.fetch;
    if (signal && signal.aborted) { var cancelledStart = new Error("Cancelled by user"); cancelledStart.cancelled = true; throw cancelledStart; } if (!key) throw new Error("No Gemini key. Add it in Settings first.");
    var errs = [], base = "https://generativelanguage.googleapis.com/v1beta";
    var attempts = [
      { url: base + "/interactions", body: { model: "gemini-3.8-flash-tts", input: [{ type: "user_input", content: [{ type: "text", text: text, annotations: style ? [{ type: "speech_metadata", style: style }] : [] }] }], response_format: { type: "audio" }, generation_config: { speech_config: [{ voice: voice || "Puck" }] } } },
      { url: base + "/models/gemini-2.5-flash-preview-tts:generateContent", body: { contents: [{ parts: [{ text: (style ? style + ": " : "") + text }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice || "Puck" } } } } } }
    ];
    for (var i = 0; i < attempts.length; i++) {
      try {
        var ctl = typeof AbortController !== "undefined" ? new AbortController() : null, relay = function () { if (ctl) ctl.abort(); }, timer = ctl ? setTimeout(function () { ctl.abort(); }, 45000) : null, res;
        if (signal && signal.aborted) { var cancelledNow = new Error("Cancelled by user"); cancelledNow.cancelled = true; throw cancelledNow; }
        if (signal && ctl) signal.addEventListener("abort", relay, { once: true });
        try { res = await f(attempts[i].url, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(attempts[i].body), signal: ctl ? ctl.signal : signal }); }
        finally { if (timer) clearTimeout(timer); if (signal && ctl) signal.removeEventListener("abort", relay); }
        if (signal && signal.aborted) { var cancelledResponse = new Error("Cancelled by user"); cancelledResponse.cancelled = true; throw cancelledResponse; }
        var data = await res.json().catch(function () { return {}; });
        if (!res.ok) { errs.push((data && data.error && data.error.message || ("HTTP " + res.status)).slice(0, 160)); if (res.status === 401 || res.status === 403) break; continue; }
        var found = findAudio(data); if (found) return toWav(found);
        errs.push("no audio in the reply");
      } catch (e) { if (signal && signal.aborted) { var cancelled = new Error("Cancelled by user"); cancelled.cancelled = true; throw cancelled; } errs.push(e && e.name === "AbortError" ? "the voice service took longer than 45 seconds" : e.message); }
    }
    throw new Error("The voice could not be made: " + errs.join(" | "));
  }

  J.shorts = { retention: retention, wavStats: wavStats, whatifRules: whatifRules, wordAt: wordAt, quality: quality, storyJudgeRules: storyJudgeRules, stockCheck: stockCheck, fragments: fragments, parseStoryJudge: parseStoryJudge, seriesRules: seriesRules, parseSeries: parseSeries, ctxBlock: ctxBlock, parsePick: parsePick, hookRules: hookRules, judgeRules: judgeRules, parseHooks: parseHooks, parseJudge: parseJudge, plan: plan, animatedRules: animatedRules, parseStory: parseStory, STYLES: STYLES, VOICES: VOICES, writerRules: writerRules, ideaRules: ideaRules, parseScript: parseScript, parseIdeas: parseIdeas, check: check, splitCaptions: splitCaptions, timeCaptions: timeCaptions, pcmToWav: pcmToWav, findAudio: findAudio, toWav: toWav, speak: speak, jsonOf: jsonOf };
  if (typeof module !== "undefined" && module.exports) module.exports = J;
})(typeof window !== "undefined" ? window : globalThis);
