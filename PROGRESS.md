## Build BS (branch `claude/remove-spotify-integration`, remove Spotify)
- Removed the Spotify panel, embedded player, companion extension, browser-control script, media-key endpoint, related tests and setup documentation. JARVIS remains a browser-based agent; the Desktop Agent retains only its unrelated ULTRON workspace and Clip Desk functions.

## Build BQ (branch `claude/uplika-cors-ui-polish`, on top of main, NOT merged): Uplika "blocked by CORS" and plain agent screens
- Uplika error "blocked by CORS": Uplika does not allow direct browser calls, so Jarvis must go through the Cloudflare relay. The relay address box was hidden under "Advanced (you can ignore these)" (and my earlier tip to clear it was wrong). It now sits next to the Uplika key, and a new "Test Uplika" button calls Uplika the way a post would and says what is wrong (no key, CORS with no relay, relay unreachable and which origin the worker must allow, or OK with the connected channels). Checked in headless Chromium (the sandbox has no network, so only the failure messages were seen; the OK path is untested live).
- Interface: ULTRON, KHONSHU and VISION side columns were mostly empty boxes. Added clickable "Start with / Ask the council / Try asking" cards that put a starter sentence in the chat box, and calmer dashed empty states. JARVIS and FRIDAY screens unchanged. Cache v101.
- Not checked: phones, other browsers.

## Build BP (branch `claude/variety`, on top of main, NOT merged): stop episodes looking templated (YouTube "inauthentic content")
- User: "work on getting out of YouTube's demonetization". Research is in `docs/MONETIZATION-NOTES.md` (YouTube's policy text plus one unverified compiled article).
- New `jarvis-web/js/variety.js` (no model calls): fingerprints finished episodes, adds a VARIETY block to the writer prompt (new story shape and ending type, settings/openers/first words to avoid, weapon rule), and checks each draft against the last 4 episodes. Hard issues go back to the writer: weapon in the first scene, weapons in three episodes running, same opener, near-identical settings, same first words, 30%+ matching phrases. Soft issues are shown as notes. The "Part N of M" line and hashtags now rotate. Cache v100, 251 logic checks pass.
- Not verified: with a live model (free-tier writers may ignore the VARIETY block; the checker then forces up to two rewrites); whether this changes YouTube's view of the channel (nobody can promise that). Existing episodes are not changed.
## Build BO (branch `claude/scenery`, on top of main, NOT merged): real 3D scenery instead of a flat painted background
- User: "the background is too plain". The 3D look used a flat 2D painting behind the characters plus a floor. Added `scenery()` in `world3d.js`: for each of the 14 backgrounds, real blocky 3D objects placed in the world (street/city/night/rooftop: buildings with lit windows, lamp posts and distance fog; forest: trees and rocks; school: building, fence, trees; beach: palms, umbrella, hut, dunes; haunted: dead trees, gravestones, mansion; shop/room/lobby: walls, counter, shelves, sofa, window; arena: pillars and steps; cave: stalagmites; space: floating blocks). They are drawn with the avatars, so the camera orbit/pan/push gives real parallax. About 8 ms a frame. The painted backdrop is widened so camera pans no longer show a dark edge.
- Checked: contact sheet of all 14 backgrounds, 104-variant render sweep (no fallbacks), logic suite. Not checked: a full video render end to end, phone-sized final video, low-end laptop speed in the cloud render.

## Build BM (branch `claude/leads-insta-pitch`, on top of main, NOT merged): Instagram handles on cafes, "Pitch a cafe", Leads toolbar, grouped menu
- User: attach each cafe's Instagram handle so it is easy to message them; let me name a cafe and have Jarvis research it and write the pitch; move the NFC card and Photos buttons into Leads; tidy the main interface.
- Handles: `J.sitecheck.instagramFrom(html)` reads the cafe's own site for its profile link (ignores post, share and tag links) and the audit stores it; `leads_add` fills the lead's handle from that, `leads_update` accepts `instagram`, and after a cafe hunt VISION runs one search per cafe still missing a handle and saves it only when the account clearly matches. Every lead card now shows an editable @handle with Open Instagram and Copy buttons (before, the link only showed once a draft existed).
- Pitch a cafe: new dialog (name, city, optional link, what to lead with). Adds the lead, audits its site, VISION researches it, FRIDAY drafts one pitch through the same safety check. Nothing is sent.
- Interface: NFC card page, NFC tag link, Photos and My offer left the Tools/Quick menu and now sit in a toolbar at the top of the Leads window (with Find cafes and Pitch a cafe). The menu is grouped (Cafe sales, Videos, General). Lead card buttons sit in one wrapped row. Service worker cache v98, 249 logic checks pass, screenshots checked.
- Not verified: the handle search and the pitch flow with a live model (free-tier models can pick a wrong account; the prompt says to leave it blank when unsure, but check the handle before messaging).
## Build BN (branch `claude/render-quality`, on top of main, NOT merged): 3D renderer was crashing on every frame with characters
- Found while rendering a real frame to see why the video looks bad: `world3d.js` assigned an undeclared variable (`travel`) in strict mode, so every 3D frame with characters threw "travel is not defined". The renderer catches that and falls back to flat 2D/plain drawing, so the "3D Roblox" look was probably never actually showing. One-line fix (declared it).
- New logic test draws a 3D frame with moving characters and fails if the renderer falls back; it fails on the old code ("travel is not defined") and passes now. A headless-Chromium sweep of 104 variants (all 14 backgrounds, 21 actions, 10 cameras, every move, all 47 props, 3 effects, 3 characters) found no other fallbacks. Service worker cache v98.
- Not verified: a full video render end to end; whether the live app was really falling back before (the code path says yes). Videos already uploaded were rendered before this fix.

## Build BL (branch `claude/shotspec`, on top of main, NOT merged): step 0 of the text-to-video design, the shot list
- User: "0" (step 0 of `docs/TEXT-TO-VIDEO-DESIGN.md`, no GPU needed).
- New `jarvis-web/js/shotspec.js` turns a finished story into a shot spec: 13 camera presets mapped from the scene cameras (with upgrades: jump scare to crash zoom, running to whip pan or fly-through, last scene to low-angle hero), 2 to 5 second shots, the same character description repeated in every prompt, a shared negative prompt, and deterministic seeds. New button "Export shot list (.md) for AI video tools" in the Script Lab downloads a `shots.md` you can paste into any free text-to-video site or later feed to a local engine. Service worker cache v97, 248 logic checks pass, button checked in headless Chromium (no page errors).
- Honest limits: nothing renders video yet. The `video_gen` agent tool and ComfyUI client from the design are deferred until the GPU laptop exists (they cannot be tested without it). The shot prompts are untested against any real video model.

## Build BJ (branch `claude/tidy-and-ui`, on top of main, NOT merged): repo tidy + roomier, smoother interface
- User: "tidy up the repo, then make the interface much smoother, every button and every sub window, everything looks cramped".
- Interface: new `jarvis-web/css/polish.css` loaded after `app.css` (so it is one file to review or delete; no HTML structure, element ids or JS changed). Spacing scale; every dialog (all 17 except the Shorts studio, which already had its own design) is wider with more padding, blurred darker backdrop, one button style with hover/press/disabled states, one form-control height and a visible focus ring, readable sentence-case labels instead of long uppercase mono, checkbox rows that no longer stretch full width (Progress dialog), a pinned Cancel/Save footer on scrolling dialogs, a smooth open animation (off with reduced-motion), bigger touch targets and near-full-width sheets on phones. Main window: more space between panels, top bar kept on one row, wider side columns on screens 1200px and up, quick-action buttons no longer wrap, side columns fade at the bottom when they scroll instead of showing a half-cut panel. Service worker cache v96 and polish.css added to its shell.
- Checked with before/after headless-Chromium screenshots of the main view and every dialog at 1440x900 and 390x844 (no page errors). Not checked: real devices, Safari/Firefox, light mode, the Shorts studio dialog's own layout, dialogs while real content (long lists, chart data) is loaded.
- Repo tidy: README now opens with a "where things live" map; the old terminal chatbot moved from `voice-chatbot/` (it never had voice) to `archive/terminal-chatbot-v0.1/`; `.gitignore` covers node_modules, logs, editor and OS files, `.env.*` (except the example); CI now also runs the Python tests (bot 11, desktop agent 15, clip desk 3 + 7 checks, all passing locally for the first time). Bot files stay at the repo root on purpose: the README tells hosts to run `python bot.py` from the root.
- Not done: about 55 old `claude/*` branches remain on GitHub (squash merges hide which are merged); deleting them needs the user's say-so.

## Release 2026-12-10: anti-stock scripts (BG) and new props (BI) merged to main
- User said "merge it". Combined `claude/script-rewrite` and `claude/props-weapons` on top of main (which already had the Uplika 404 fix, PR #17); resolved log/test conflicts by keeping both sides; service-worker cache bumped to v95. 247 logic checks pass locally.
- Still NOT verified: whether the new script rules produce better stories with live free-tier models; props not checked inside a full video render; the Cloudflare relay worker must be redeployed by the user for the Uplika fix to take effect.

## Build BI (branch `claude/props-weapons`, on top of main): "pistol" showed the wrong picture
- Cause: the prop library had no gun/dagger/shield/map/flashlight/backpack, and any unknown prop name from the model silently became "none" or a mismatched picture.
- Fix: 6 new drawn props (gun, dagger, shield, map, flashlight, backpack; checked by rendering in headless Chromium); aliases (pistol/handgun/revolver/blaster/rifle -> gun, knife/blade -> dagger, torch -> flashlight, bag -> backpack); when the model gives no valid prop, the narration is scanned for those nouns; the writer prompt tells the model to use gun/dagger; the visual-quality check now flags a scene that names a gun/dagger/shield/map/flashlight/backpack without showing it. Test added. 244 checks pass.
- Not covered: other weapons (bow, axe, laser), and 3D mode reuses the same sprites, so it was not separately checked in a full video render.

## Clip Desk yt-dlp SABR recovery — merged to main (PR #16)
- User's existing clipping tool is Jarvis Clip Desk, backed by `desktop-agent/clipper.py` and the existing VISION/ULTRON flow. This work upgrades that pipeline rather than creating a separate downloader.
- Fixed the recovery path for YouTube's SABR-only format behavior described in [yt-dlp issue #12482](https://github.com/yt-dlp/yt-dlp/issues/12482): first try yt-dlp's maintained default YouTube client selection; if that attempt fails, retry with the `mweb` player client. Do not pin `tv` or `ios` because YouTube's client experiments change.
- Download format selection now targets up to 1080p (`bv*[height<=1080]+ba/b[height<=1080]/b`), with FFmpeg merging to MP4. Existing English caption download and timestamped VTT transcript parsing are retained.
- If both attempts fail, Jarvis now gives actionable diagnostics: update yt-dlp and, for missing GVS PO Token / HTTP 403 errors, install and configure a supported PO Token provider. Documented the official yt-dlp PO Token guide and optional `bgutil-ytdlp-pot-provider`; provider setup is not automatic and may need local configuration.
- Added `desktop-agent/test_clipper.py` with seven regression checks covering command construction, mweb retry, PO Token guidance, successful fetch output, VTT transcript parsing and clip segment validation. Added Clip Desk setup/troubleshooting instructions to `desktop-agent/README.md` and clarified the `clip_fetch` tool description in `jarvis-web/js/app-tools.js`.
- Branch: `claude/clip-engine-sabr`, based on `claude/studio`. User explicitly approved merge. PR #16 was squash-merged to `main`; merge commit: `d4e16471d43f2cbefcb782b9a8a146e69f2c7ecd`.
- Validation status: regression tests were added but have NOT yet been executed; no real YouTube download or Windows desktop test has been completed. The mweb fallback is best-effort and cannot guarantee every video will download; PO Token provider setup may be needed. Next step is to run `python desktop-agent/test_clipper.py` on the desktop agent environment, then test an allowed YouTube source end-to-end through VISION → download/transcript → moment selection → FFmpeg clip export. Keep the existing permission rule: only download sources the user says are allowed (campaign sources, their own, or Creative Commons).
 
## Series Idea Lab — original-first series concepts (branch feat/series-idea-lab)
- Added original-idea-first generation to the existing Roblox Shorts StoryForge panel. VISION can invent six fresh Roblox series concepts without web research; this is the recommended default and avoids spending research requests or making unsupported trend claims.
- Added a separate research-opportunities mode using VISION's evidence dossier. It distinguishes source-backed observations from creative hypotheses; if research is unavailable or the free quota is exhausted, it can still attempt original concepts without pretending they are trending.
- Each idea includes a clickable promise, world rule, protagonist want, repeatable episode engine, emotional promise, visual signature, season payoff, evidence note and a weighted 0–100 fit score emphasizing serial depth and originality.
- Added "Use as seed" and "Plan this series" actions. Selecting a concept passes the complete brief directly to FRIDAY and skips duplicate research; existing Plan a Series, season bible, episode count, audits, saved series and renderer remain intact.
- Added prompt/parser regression tests and bumped the service-worker cache to v93. The ₹0-only provider restrictions are unchanged.
- Validation before merge: JavaScript syntax compilation and direct V8 smoke checks passed for original/research prompt modes, idea parsing, weighted scoring and score clamping. PR #14 CI passed all 241 logic checks. PR #15 GitHub Actions workflow passed; full local Node suite, live free-provider generation and browser UI/render checks were not run.
- Merged to main: PR #14 (cancellation and series-planner recovery) at `7d3cb643775618c54f079a4ac4170ca5973510d1`; PR #15 (Series Idea Lab) at `7d4192908ff4da5aac7df1cd732de4277817087f`.

# Jarvis progress log

## StoryForge cancellation and series planner recovery (branch fix/storyforge-cancel-and-series-planner)
- Added a visible Cancel control for VISION research, idea generation, season planning, script writing, AI review/repair, speech generation, local video rendering and optional cloud rendering. Abort signals reach model fetch/streams, VISION web-search/source extraction, TTS, local recording/encoding and the GitHub Actions cloud render; cloud workflow runs are named so Jarvis can cancel the exact active run. Incomplete plans/scripts/videos are discarded.
- Fixed the series planner's optional research dependency: if VISION research is unavailable (including exhausted daily quota), FRIDAY still attempts to build a series using the other configured free providers or an original premise. User cancellation still stops the workflow.
- Plan a series now works with an empty story seed and asks FRIDAY to invent an original Roblox series concept from scratch. It reuses a recent six-hour VISION research dossier when available.
- Added one bounded format-recovery pass when FRIDAY returns malformed or incomplete season JSON; it explicitly requests the exact episode count and complete series bible. Existing structural/cinematic quality audit and minimum score gate remain in place.
- Added tests for abort propagation/no fallback after cancellation, VISION web-search cancellation, speech cancellation, cloud-render workflow cancellation, optional-research error classification and the season format-recovery prompt. Service-worker cache bumped to v92.
- Validation: GitHub Actions passed on code commit `8feef52de536fafbd769d69597b499edacc2c85e` — JavaScript syntax checks and all 241 logic checks passed. Live provider and browser interaction testing remain outstanding; the ₹0-only provider gate and free-only fallback restrictions remain unchanged.

## Vision free-tier quota recovery (branch fix/vision-free-tier-quota-fallback)
- Root cause found in the merged StoryForge request wrapper: it forced `fallbacks: ""`, unintentionally disabling configured free Gemini Flash model fallbacks along with paid fallbacks. An exhausted Gemini daily quota therefore surfaced as a hard failure even when other free models were configured.
- Fix implemented: restore only provider-verified free model fallbacks; retry remaining free provider configurations (including OpenRouter `:free` and local Ollama when configured) after a provider quota/rate-limit failure. Paid models/endpoints remain excluded by the StoryForge allowlist. Shared Gemini fallbacks are not leaked into OpenRouter or local Ollama configurations.
- Daily quota exhaustion now produces a clear next-step message and stops the research flow from immediately making a second doomed AI request.
- Added pure-logic coverage for same-provider free fallback filtering and bumped the service-worker cache to v90.
- GitHub Actions passed on code commit `55e54d9e35e10ebc77d11070c37feeca30186652`: JavaScript syntax checks and the complete `node jarvis-web/tests/logic.test.js` suite both succeeded. No live provider calls were made; no API quota was consumed. Browser/live-provider verification remains outstanding.


## Build BD (branch claude/studio, on top of BC; user: "make a branch and make it till it's good"): this branch is for the video studio quality work, NOT merged until the user says so
- Callouts: each scene may carry `callout` (1-4 words, e.g. "1.5 BILLION TIRES"), drawn as a bouncing yellow stamp in the upper third; the writer is told to use up to 4 per video.
- Transitions: fade / whip-pan with motion trails / zoom-through / flash cut (hard cut for shake, quake, burst and jump-scare scenes), chosen per scene; the countdown clock is drawn once after the transition so it no longer ghosts.
- Checked by contact sheet from the cloud renderer (test video 24 s, 34 s to render). Tests 221.
- Ideas queue for this branch: parallax/background motion, richer character acts, inserts (maps, charts), character voices, AI images for backgrounds (needs research of free services), laptop-closed schedule (workflow cron + Uplika posting), per-video retention in the daily update.

## Build BC (branch claude/cloudwire): cloud render wired into the app + voice check + honest diagnostics
- User: "no voice-over in the what-if video" and "frames still laggy". Found: this kind of browser (also my test Chromium) cannot encode AAC audio, so `renderOffline` returns null and the app silently falls back to LIVE recording (the choppy path). Now the READY message says which path was used and why ("Recorded LIVE ... cannot encode AAC").
- Cloud render is wired in (`js/cloudrender.js`, checkbox "Build the video in the cloud on GitHub", default on when a GitHub token is saved): the app uploads draft.json + voice.wav to branch `renders` of `mayank1530721/jarvis` (setting `jarvis.cloudRepo`), dispatches workflow `render-short.yml` (on main), waits (polls the branch, notices failed runs), downloads `short.mp4` (real H.264 + AAC, exactly 30 fps; also what Uplika/YouTube accept best), cleans the uploaded files. If the cloud step fails for any reason it builds in the browser instead, with a message. Tested in a real browser with mocked GitHub; the real GitHub workflow has NOT run yet: needs this build merged to main (the workflow file changed), Actions enabled, and a token with Contents: write + Actions: write on the repo.
- Voice guard: after the voice is made, loudness and length are measured (`J.shorts.wavStats`); silent or cut-short audio is retried once, then fails with a clear message instead of making a silent video. READY message shows the voice length. Cause of the "no voice" report in the what-if video is NOT proven (could be silent TTS reply or the live-recording audio path); guard + diagnostics will show it next time.
- Tests 220.

## Build BB (branch claude/fx, on top of BA): scene effects + cloud renderer
- User: the drawn-character animation lags and is "not enough"; wants something completely different. Two changes:
- Scene effects (`fx` per scene, any look): quake (ground shake), crowd (18 people run/panic), debris (falling pieces + shake), burst (pop/explosion ring), flash, closeup (spotlight + big view of the scene's prop). The writer may pick them; otherwise they are inferred from the narration (pop, crash, everyone, quake...). The world now reacts instead of just characters talking.
- Cloud renderer `tools/cloud-render/render.js` + workflow `.github/workflows/render-short.yml`: renders every frame in headless Chromium with the app's own drawing code and encodes with ffmpeg (x264 high, AAC): exactly 30 fps, no browser lag, works on a free GitHub runner. Tested here: 24 s video, 724 frames, 38 s to render. Not yet wired to an app button, Uplika posting or a daily schedule (next: app commits draft+voice, dispatches the workflow, posts the MP4 to YouTube, so videos get made with the laptop closed). If the user's laptop shows the "records live instead (can look choppy)" message, that fallback is the likely cause of lag.
- Tests 218.

## Build BA (branch claude/whatif, on top of AZ): "What if..." countdown videos + retention rules
- New style "What if... countdown" (user: animate "what if rubber disappeared for 10 sec"). Writer rules: hook "What if X disappeared for N seconds?", real consequences second by second (tires, shoe soles, seals, balloons, planes...), escalate small to catastrophe, twist at the end; hypothetical, never claimed as real news. Story JSON carries `whatif:{label,seconds}`; the app draws a live countdown clock (hidden on the hook, 00:01.. through the middle, green "BACK TO NORMAL" on the last scene) on every look.
- 5 new props: tire, balloon, shoe, car, plane (matching words in the script are enforced like other props). Checked by contact sheet (3D look).
- Retention (user: scripts boring, cannot keep people on YouTube): new CRAFT rule 10 (every sentence one job, 6-12 word average, open loop in first 5 s, re-hook at ~40%, speak to "you", exact specifics, no greeting, payoff ending); quality score now flags slow/long sentences and never saying you/your (advisory, does not block). Cannot measure real retention here: needs YouTube analytics after posting (idea: pull per-video retention from Uplika insights into the daily update).
- Reference-script box for Instagram creators still waits for pasted scripts from the user (Instagram blocks automated reading).
- Tests 217.

## Build AZ (branch claude/engine2): music, sound effects, word-by-word captions
- New `js/music.js`: procedural music bed per style (funny/adventure/pet bright major with arpeggio + kick/hat; emotional/mystery/scary slow minor; default "rule" story minor groove), bass + pad chords, fades out; whoosh into every cut; pop when a scene brings in a prop. Pure Web Audio, no files, no copyright. Checked in headless Chromium by offline render (audible, peak ~0.12 so it sits under the voice, fades to silence).
- Captions: the word being spoken is highlighted yellow, the key word orange (timing estimated from word length, not true audio alignment).
- Checkbox text: "Music for the story's style, whooshes and pops". Tests 216. Not heard by a human yet; volume may need tuning.

## Build AY (branch claude/reliability2): error-less pipeline + lip-sync
- FRIDAY/OpenRouter: a 400 "toolcall model requires non-empty tools array" now retries the same model with an unused no-op tool (call to it is dropped); 403 moves to the next model (message explains); 429 "per day/quota" cools the provider 10 min (other 429s 45 s). Regression tests for 400/403/429. Not yet seen live against OpenRouter.
- Self-healing drawing: `J.scenes.drawScene` falls back 3D -> blocky -> stickman -> plain background if a frame throws; the READY message tells you if frames used a simpler look.
- Style-only storyboard notes (dialogue, variety) no longer block "Make video"; only real script problems do (this also stops autopilot failing on taste notes). Notes still show after writing.
- Lip-sync: mouth of talking/pointing/waving/angry characters follows the real loudness of the voice track (`J.scenes.envelope`), not a fixed wobble.
- Tests 213.

## Build AX (branch claude/autopilot2): time sense, "hey jarvis you there", daily update, weekly graph, YouTube-only autopilot
- New `js/daily.js` (pure logic, tested) + `js/app-progress.js`. Every agent's system prompt now starts with the real date/time. Opening the app greets you after 2.5 s with a spoken briefing; typing/saying "hey jarvis you there", "update me", "daily update" gives it again. Quick actions: "Progress & autopilot", "Daily update"; `/progress` opens the dialog with a 7-day made/posted/failed graph and the event list.
- Autopilot (off by default): picks the next unfinished episode of a chosen series, writes, renders and posts ONE video per day to YouTube via Uplika from the chosen hour; stops after 3 failures; marks the episode not-done if it fails. Works only while the page is open and the computer awake.
- Render loop no longer throttled in a hidden tab (MessageChannel yield + encoder dequeue wait).
- Reconciled with GPT's direct commit efc94c8 (builds AV/AW): fixed 2 failing tests (fixture hook was 9 words vs the new 8-word limit; world3d wasn't loaded in the test file). Tests: 208 pass.
- Not verified with real keys: autopilot end to end, Uplika PUT CORS, YouTube accepting the file. FRIDAY provider-error work from the GPT handover (OpenRouter 400/403/429) still TODO.

## 2026-12-07 — VISION + FRIDAY quality pass (branch `claude/vision-search-upgrade`)
- Read the Roblox Shorts workflow, Series Planner, episode continuity, VISION research flow, search tools, scene normalisation, 3D renderer, MP4/audio pipeline, and existing tests before editing.
- Search engine: independent DuckDuckGo/Mojeek/Brave routes with per-engine fallbacks; redirect/tracking cleanup; search-host and login-wall filtering; deduplication; query relevance ranking; route diagnostics. Added `webSearchDetailed` while preserving the existing URL-only `webSearch` interface, so callers do not break. Structured result title, snippet and engine provenance now flow into VISION's Roblox research brief alongside extracted page text.
- VISION Shorts research: six focused queries, up to ten unique sources, title/snippet/engine/query provenance, page extracts up to 3,000 characters, evidence-only brief with source URLs, six-hour cache (old cache versions are invalidated).
- FRIDAY/storyboard: hook limit now matches the eight-word craft rule; stronger cause/effect, escalation, original-reveal and payoff instructions; storyboard quality checks now reject insufficient scene counts, too few backgrounds/actions/camera types/props, repeated adjacent actions and repeated scene lines. A repair is accepted only when it reduces validation problems. Series parsing rejects a plan that misses the requested episode count.
- Cinematography: added orbit, left/right pan, over-the-shoulder and wide shots to the scene vocabulary; implemented these in both the 3D camera and 2D fallback, and taught FRIDAY to choose shots by story beat rather than defaulting to push-ins.
- Search hardening: detailed results retain titles, snippets and which engines corroborated each URL; VISION research carries this metadata into its source notes. Search now attempts all three independent engines rather than stopping after one returns a large result set, and each search route has a 12-second abort timeout; individual page-reader requests also time out after 10 seconds.
- Series Planner: parsing now rejects a season that does not contain exactly the requested number of episodes; existing planner, recurring characters and episode-continuity workflow are preserved.
- Tests added for detailed search metadata/provenance, weak storyboard rejection and exact episode-count validation. The test suite has NOT yet been executed in this environment; GitHub access here is file-level and outbound clone/network access failed. Browser CORS and real search quality also remain unverified.
- Still outstanding: run `node jarvis-web/tests/logic.test.js` on a machine with the repo, test real browser search routes, inspect generated videos using real model/voice keys, improve visual acting/camera/audio based on the user's two full video references, then decide whether to merge.
- Release rule: keep this work on its branch; do not merge until tests and real-browser/video checks are satisfactory and the user explicitly says "merge it".


Read this first when resuming. Newest work at the top. Update it at the end of every piece of work.
Repo layout: browser app in `jarvis-web/` (vanilla JS, no build step), `desktop-agent/`, ClipCore bot. Tests: `node jarvis-web/tests/logic.test.js`.
Release rule: work on a `claude/...` branch, report, wait for the user to say "merge it", then fast-forward `main`.

## Goal (user: Mayank)
Free multi-agent business automation. Businesses: Roblox game (on hold), Roblox Shorts, clipping, websites for cafes, NFC review/ordering cards (with a friend).
Outreach plan: VISION finds cafes with NO website or a DULL website; FRIDAY drafts a message (never wrong; user approves; sends in small daily batches because fully automatic cold DMs risk an Instagram ban); ULTRON builds a sample site. Full scheduler waits for the new laptop.
Later / not now: sellable product with no API keys for buyers; clip-finder from video audio spikes; leads list (CRM); more free API providers spread across agents (ULTRON=Groq, KHONSHU=Gemini, find better free ones for JARVIS/FRIDAY/VISION).

## Build AR (branch claude/world3d): real 3D look + researched script rules
- Research saved in `docs/RESEARCH-shorts.md` (sources, findings, decisions). Key: the user's Roblox reference is the "In this town/world, one rule" format (rule + daily life + odd character + conflict + cliffhanger); change something every 2-3 s; loop line; hook formulas.
- Script: new default style "In this world..." rule story; CRAFT rules 7 (retention), 8 (hook formulas), 9 (loop); scenes now ~3 s each (9-11 for 30 s, was 4-6; max 22).
- Video: `js/world3d.js` = own dependency-free 3D engine (perspective, shaded boxes, jointed Roblox-noob style avatars with faces/hair/helmet/cap, perspective floor tiles/planks, orbiting/dolly camera, props as sprites, shadows, effects). New look "3D Roblox-style" (first in the Look list, default). ~15 ms/frame in software test; frames are built offline at 30 fps. three.js not used (CDNs unreachable from the build sandbox; cannot test).
- Added after the user sent a cute pastel avatar reference (pink pigtail/longhair girls, skirts, username above head): accessories pigtails, longhair, bunny (pastel hair from the character color, little horns/ears, skirt), 6 pastel colors (lavender, mint, peach, babyblue, cream, pastelpink), name tag above every head in 3D.
- Accessories: none (classic noob: yellow, green legs), hat, glasses, cap, hair, helmet.
- Checked by contact sheets (walk, scared, happy, laugh, fall, dance, think, props, 14 backgrounds). Tests 195. Not done: lip-sync, character voices, real Roblox gameplay (new laptop + Studio).

## Build AQ (branch claude/roblox-look): closer to the Roblox reference + NFC template address
- Reference (user's screenshot): Roblox 3D third-person, wooden-plank interior, white/yellow rounded caption "AND SOME ONLY TURN". Blocky look now: shaded 3D-style parts (light top, dark side, outline) on head/torso/limbs, perspective floor lines + depth shading on every background, slow camera sway/tilt, rounded bold caption font with thick outline (white + yellow key word). Still 2D canvas, not real 3D gameplay.
- NFC: user's hosted template https://beautiful-klepon-d511a5.netlify.app/ is now the default base in the NFC tag link box (`jarvis.nfcBase` still overrides). Page title "Business links"; its source could not be read from the cloud shell. STILL TO CHECK: does it escape `name` etc. (test by opening `?name=<b>x</b>`; tags must show as text) and does it use https-only links.

## Build AP (branch claude/visuals): many more visuals (user: "add so many things", after seeing a real video: same room every scene, no rat, stiff characters)
- 6 new backgrounds (shop, arena, rooftop, lobby, cave, space; 14 total), 17 new props (rat, bird, money_bag, coin_stack, trophy, chat, screen, portal, sword, crown, bomb, gem, fire, star, question, exclaim, rocket; 36 total), 6 new poses (shrug, laugh, angry, think, dance, facepalm; 21 total), ground shadows, effects (sweat, sparkles, anger puffs, thought bubble), props bigger.
- `varyBg`: never the same background 3 scenes in a row, at least 3 different in longer stories. Writer prompt asks for variety, matching props and expressive actions. Captions no longer end on hyphenated halves ("five-hundred") or numbers/last/first.
- Checked by contact sheets of every bg/prop/pose (Playwright). Tests 194. Not done: character voices, real 3D, animal characters as full figures (animals are props).

## Build AO (branch claude/post): FRIDAY posts Shorts via Uplika
- Shorts studio result area: tick Instagram/YouTube, optional "Post at" time, button "FRIDAY: post via Uplika". Shows caption (description + hashtags) in the approval dialog; then presign -> browser PUT of the video -> complete -> post (`J.uplika.publishVideo`, new `scheduledAt`). Episode marked `posted`. Needs the Uplika key in Settings; accounts connected: instagram coreclips, youtube ClipCore.
- Uplika video rules: mp4/quicktime only (no webm), IG reel default, YT title required. Recorder prefers H.264 MP4; if the browser records VP9 the dialog warns Instagram may reject it.
- Tested with mocked Uplika (s36). UNKNOWN: whether the real presigned upload URL allows browser PUT (CORS); error message says so if blocked (fallback: relay).
- AO also (user: "cut frames", "buttons not working", "don't know if it's making video"): (1) `js/mp4.js` minimal MP4 muxer + `renderOffline` in app-shorts.js: frames drawn one by one at exact 30 fps, H.264 (WebCodecs) + AAC, sound mixed offline, MP4 with moov first; falls back to the old live MediaRecorder if the browser lacks H.264/AAC encoders. Muxer verified with ffmpeg decode (real x264/aac input); the browser encoder path itself is UNTESTED (test Chromium has no H.264). Old live recording measured ~18 fps in headless = the choppiness. (2) Shorts buttons wired one by one with on-screen error text; (3) progress bar + hourglass messages + "Video is READY" + button shows "Making video..."; (4) idea finder gets random sparks (want/twist/tone) to avoid repeats. sw.js was accidentally emptied once in this branch and restored (bump v76 + mp4.js in SHELL). Tests: 192.
- Still manual per video (approval each time). Fully automatic daily posting waits for new laptop.

## Build AN (branch claude/series): research + series + less cliche
- VISION now researches (4 searches, reads pages, 12 h cache `jarvis.shortsResearch`) and feeds ideas, scripts and series.
- New styles: emotional twist (default), pet fantasy, mystery, funny, adventure, scary; originality rule bans ghost/red eye/haunted/egg-with-scary-thing clichés.
- Series: "Plan a series" (10/12/15 episodes, premise, world rules, recurring characters, cliffhanger each) saved in `jarvis.shortsSeries`; "Write this episode" uses previous episode summaries; episode marked done after Make video; title "(Ep n)", description "Part n of N".
- Includes unmerged build AM. Tested by mock Playwright (s35), 190 logic checks pass. Untested with real keys.

## Phase 1: reliability (builds Q, R, S merged to main)
- [x] ULTRON never says "live" without proof: `J.github.verifyLive` + `J.github.publish` (turn on Pages, then fetch the real URL). Tool result says CONFIRMED LIVE or tells him not to claim it. Save-to-GitHub asks public/private, and for public repos publishes and checks the link. (Cause of the earlier 404: Pages off / private repo, never checked.)
- [x] VISION search/reading: 5 search routes (DDG html/lite via jina+allorigins, Mojeek, Brave) and 4 page readers in turn (`J.build.webSearch/readUrl/fetchHtml`). Still UNTESTED live (sandbox cannot reach them): check on the real laptop.
- [x] VISION site scorer `js/sitecheck.js` + tool `site_audit`: 0-100 score, VERIFIED problems (not mobile, dated code, old footer year, few pictures, no https...) and separate sales opportunities (no ordering, no maps/reviews link, no Instagram, no menu). No AI call; deterministic.
- [x] FRIDAY safe drafts: `js/outreach.js` + tool `outreach_check` (must pass before she shows a draft): rejects placeholders, wrong/missing cafe name, claims about the site the audit did not verify, invented numbers (only user-supplied offer text or audit facts allowed), hype/guarantees, fake past contact, no next step/opt-out. She never sends; user sends.
- [x] ULTRON pre-ship checklist `J.build.verify` (no AI call, feeds the one repair pass): dead #anchors, "#" links, duplicate ids, dummy phone/email/address, outside images, missing owner-photo files, real business name missing from title/h1, real phone from facts missing, no hours section, no contact section.
- [x] JARVIS does quick jobs himself: now has web_search/web_read/site_audit and a prompt to handle lookups, plans, drafts directly and hand off only when another agent is better; prompt also tells him to vary openings and avoid stock phrases (livelier). Not heard live yet.
- [x] Mistral free provider (key in Settings, `jarvis.mistralKey`, console.mistral.ai Experiment plan: ~1 req/s, 1B tokens/month): primary for JARVIS, FRIDAY, VISION with Gemini then OpenRouter as backups. ULTRON stays Groq, KHONSHU stays Gemini. Never used in private chat (free Mistral usage may train their models). `J.model.mistralSafe` fixes tool-call ids (Mistral needs 9 alphanumerics). Cerebras checked and skipped: only $5 trial credits for 30 days, no permanent free tier. Not tested against the live Mistral API.

## Phase 2: outreach machine
- [x] Leads list `js/leads.js` (+ panel `js/app-leads.js`): stored in `jarvis.leads`, deduped by website/Instagram/name+city, statuses found > audited > drafted > pitched > replied > sold / dead, CSV export. `/leads` opens it, `/batch` shows today's batch (drafted leads, worst site first, max 20) with Copy message, Open Instagram, "I sent it".
- [x] Tools: VISION `leads_list`, `leads_add` (cafe finder; prompt tells him to search several ways, only record cafes he really read, then `site_audit`); `site_audit` auto-saves score/problems to the matching lead; FRIDAY `leads_list`, `leads_update` (a draft is saved ONLY if that exact text passed `outreach_check`); JARVIS `leads_list`. Only the user marks pitched/replied/sold.
- [x] "Build sample site" button on each lead: runs the normal VISION+ULTRON build with a "Sample design preview" footer; Save to GitHub (public) publishes it, and the confirmed live link is saved on the lead (`sample`) so FRIDAY may mention it.
- [x] NFC/QR card page (build V, branch `claude/nfc`): `js/nfc.js` fixed template, no AI. `/nfc` form (also a "Build NFC card page" button on each lead): Google review (main button, Google links only), Instagram, WhatsApp, call, directions, optional menu from pasted "Item - price" lines, optional table ordering that opens WhatsApp with the order (table from `?table=5` on the card link). All text escaped; bad links dropped with a warning. Goes through the normal build dialog: Save to GitHub (public) -> Pages -> verified link. NOTE: the user's friend is building the NFC product itself; this is only the cafe-facing page. User's own goal is REACH.
- [x] HUNT flow (build Y, branch `claude/hunt`): on the JARVIS screen, saying e.g. "find newly opened cafes in Amravati" (or `/hunt <description>` anywhere) runs `runHunt` in `js/app-leads.js`: VISION searches and saves leads (`leads_add` now takes segment new/no_website/weak_website/busy_premium/other + `signals` evidence + reviews + rating; segment only with evidence he read), runs site_audit, ranks; then FRIDAY drafts ONE DIFFERENT pitch per new lead (up to 8) using PITCH STRATEGY (new: review card; no/weak site: verified audit problems + review card; busy_premium: review card then table-ordering upgrade), each passing `outreach_check` (now lead-aware: "newly opened", "few/low reviews", "busy/crowded" are rejected unless the lead has saved evidence; review counts saved on the lead may be quoted). The user then reviews/copies/sends from `/batch`. Product knowledge (the NFC card + table-order upgrade, from the user's own description) is built into FRIDAY's prompt via `J.offer` `product` text, editable in `/offer`. Not yet tried with the real models or live search.
- [ ] Next idea (user asked, not built): email channel through the user's Gmail via Google Apps Script (business emails read from cafes' own sites, daily cap, opt-out line, stop on reply); Instagram cold DMs by API are impossible (24h window), workarounds proposed: comment-to-DM funnel on own Reels, click-to-message ads, one-click manual "Next cafe" sending.
- [x] CLEAN-UP (build Z, branch `claude/cleanup`, on top of `claude/hunt`): the user's flow is MANUAL sending (JARVIS -> VISION finds/ranks -> FRIDAY drafts -> user sends from /batch), so these were REMOVED: Uplika inbox reader + auto-send (`js/app-inbox.js`, uplika.js conversation functions, "Send via Uplika", `/pause`), the reply brain (`js/replies.js`, `reply_triage`, "Needs you" box, "Draft a reply with FRIDAY", follow-up drafts, lead fields reply/needs/convId/seen/act). KEPT: leads list + /batch, hunt, VISION site_audit, FRIDAY's drafting brain (`outreach_check`, pitch strategy, product knowledge), the offer sheet (/offer: product text, prices, terms), sample-site and NFC card page buttons. History still has the removed code: builds W (replybrain, `430523f`) and X (inbox, `7a4f535`) on main/branches if it is ever wanted again. Uplika docs facts (kept for the record): inbox endpoints exist (`GET /v1/conversations`, `POST /v1/conversations/{id}/messages`), but a DM can only be sent within 24h of the person's last message, so cold DMs by API are impossible.
- [ ] Not yet: daily scheduler (needs new laptop), Uplika DM sending (deliberately NOT automatic: Instagram bans bulk cold DMs).
Next up (not started), aimed at REACH: clip-finder (audio spikes, cut clips), hook/caption writer using the Reels playbook, Uplika scheduling with approval, results tracker reading Uplika stats; later the downloadable no-keys product version.

## Done and on main
- Build P (2026-12-03): undo/history for GitHub changes (`/undo`, `/history`), photos for sites (`/photos`, uploaded as real images).
- Builds up to O: OpenRouter backup, resume half-finished jobs, VISION web research for named businesses, stay-in-JARVIS delegation, push-to-main for new repos, lively UI, hands-free voice, rulebooks (design/security/edit), site slop checks.

## Waiting on the user
Test GitHub "Creating new repositories" line (build E+), an OpenRouter key in Settings, live MoCafe build and site-edit results, hard reload (Ctrl+Shift+R) to get new builds.

## Build AA (branch claude/buttons-speed): speed + buttons
- Buttons replace slash commands (slash commands still work): header "Tools" menu + "Quick actions" panel on JARVIS screen: Find cafes (opens a description box), Leads, Today's batch, My offer, NFC card page, Photos, History, Undo last.
- Hunt speed: research tool calls run in parallel; leads_add audits the website itself; FRIDAY saves all drafts with one leads_save_drafts call; VISION told to be quick (3 searches, 4 pages) and to save every cafe and never stop to ask.
- Test feedback: hunt in Amravati returned 2 cafes and VISION asked "want me to dig deeper?" instead of saving them: prompt fixed.

## Build AB (branch claude/menu-fix)
- Tools menu now always opens fully on screen (it was off-screen on narrow windows); scripts load with ?v=AB so the browser cannot mix old and new files. Bump the ?v= in index.html each build.

## Build AC (branch claude/scroll)
- Side columns now scroll when the window is short (Quick actions pushed Agents/Timers out of reach).

## Build AD (branch claude/speed2): slow replies after adding Mistral
- Cause (likely): a slow or rate-limited provider cost 25s x 2 tries x 2 models before the backup was tried (minutes). Now: Mistral first-byte timeout 15s; timeout/429/5xx with a backup goes to the backup at once (no same-provider retries); the struggling provider is skipped for 45-120s (`J.model.isCooling`); chat shows "Using <backup> (the main one is slow right now)".
- Still unknown: why "get ULTRON" took 3-4 minutes (summon speaks a line and waits for voice; if the words did not match the summon phrase it went to JARVIS as a normal model call). Need the status text the user saw.

## Build AE (branch claude/truncation): blank test-site
- Found: the user's Test Cafe page was a 1 KB file cut off mid-CSS ("overflow-x: 1"), so it showed blank. ULTRON's self-check had seen "cut off" but Save to GitHub still pushed it.
- Fixes: (1) a model stream that ends with no finish marker is now retried in full instead of accepted; (2) build self-repair gets one more compact attempt when the page is incomplete; (3) Save to GitHub is disabled and refused for cut-off/too-short pages (`J.build.fatal`); (4) github_propose_change refuses a half-written .html file.
- Tests: 182 checks.

- Build AE addition: after ULTRON opens a pull request his tool result now says NOTHING IS LIVE until the user presses Merge on the PR page (he had listed the site link as live while the PR was unmerged). Note: the Test Cafe PR #1 (test-site) holds a complete 6 KB page; main still has the old 1 KB stub until the user merges it.

## Build AF (branch claude/truncation, on top of AE): ULTRON can merge his own pull requests
- New tool `github_merge_pr` (repo, number): only for a PR in the change history (opened by this app), user approves in the normal dialog, squash-merge, branch deleted, then Pages publish + verifyLive; says CONFIRMED LIVE only if the page loads. Refuses closed/draft/conflicted PRs and PRs not opened by the app. Still never pushes to a repo's main by himself.
- Tests: 183 checks.

## Build AG (branch claude/autopilot, on top of AF): website autopilot
- Trusted website repos (`jarvis.trustedRepos`; repos Jarvis made are trusted automatically): ULTRON edits website files straight to main without asking, then publishes, then calls the new `site_check` tool (opens the LIVE page: loads, complete, placeholder/slop/design checks, expected words) and fixes problems for up to 4 rounds, then gives ONE final message. First change to a new repo shows the normal dialog with an extra button "Yes, and trust ULTRON with this website".
- Never autopilot: repos named jarvis*, clipcore*, desktop-agent*; any file outside web file types; anything under .github/. Merging his own PRs in trusted repos needs no dialog.
- To revoke trust: clear `jarvis.trustedRepos` (no button yet).

## Build AH (branch claude/shorts): Roblox Shorts studio (faceless story + AI voice-over)
- User chose: faceless story/voice-over Shorts, automate everything. First slice built, all in the browser, free: Quick actions > "Roblox Shorts" (`js/shorts.js` pure logic, `js/app-shorts.js` UI + recorder).
- Flow: VISION finds trending ideas (web search) > FRIDAY writes a 95-125 word fiction script with hook, title, description, tags, scene notes (checked: length, hook, no hashtags/emojis/placeholders, no "true story"/official claims; one auto-fix retry) > voice from Gemini speech (Interactions API `gemini-3.8-flash-tts`, fallback `gemini-2.5-flash-preview-tts`; uses the Gemini key in Settings; UNTESTED against the live API) > canvas+MediaRecorder renders 720x1280 captioned video (optional user footage, else moving gradient) > Download + Copy title/tags. Verified in headless Chromium with mocked APIs: 8 s clip, vp9+opus, captions visible.
- NOT yet: posting/scheduling (Uplika needs a hosted media URL), daily auto-run (new laptop), word-exact caption timing (estimated from length), music/sfx, auto background footage (user must supply own Roblox footage; no downloading).
- Keep the tab visible while recording (browsers pause hidden tabs).
- Tests: 185 checks.

## Build AI (branch claude/animated, on top of claude/shorts AH, which was NOT merged: merging claude/animated merges everything at once, builds AE..AI)
- Animated cartoon mode for the Shorts studio (user showed a flat stickman reel and a Roblox gameplay reel; Instagram links cannot be read, user sent screenshots). `js/scenes.js`: library of 8 backgrounds, 12 actions, 10 props, 2 looks (stickman, blocky Roblox-style), skeleton-pose figures; the story writer returns characters + 5-8 scenes (text, bg, per-character act/pos/prop) using ONLY library names (unknown names are replaced); `rescene` re-cuts edited narration over the scenes; scenes timed by narration length. Captions: white with yellow key word, or plain; cartoon captions at 86% height.
- Verified in headless Chromium with mocked AI/voice: both looks render 720x1280 videos with moving characters; frames checked by eye.
- NOT real 3D Roblox gameplay (needs the new laptop: Roblox Studio / recording). Characters are original, not Roblox assets.
- Tests: 186 checks.

## Build AJ: video length choice (30/45/60 s, default 30)
- Studio now has a Length selector; writer rules and the script check use ~2.6 words/s (30 s = 70-86 words). Everything from AE to AJ merged to main at once.

## Build AK (branch claude/nfc-link): NFC tag link for the friend's hosted template
- Friend's `link_generator_v2.html` builds `<template>?name=&type=&city=&wa=&review=&insta=&fb=`. Jarvis now has Tools > "NFC tag link" and a "Make NFC tag link" button on each lead (prefilled name/city/Instagram/phone). `J.nfc.linkFor(base, fields)`: base must be https; review must be a Google link; WhatsApp 10-15 digits; Instagram/Facebook must be real profile links; bad values are left out with a warning. Template address saved in `jarvis.nfcBase`.
- WAITING: the friend's hosted template address (field was blank in the file) and whether the template escapes/validates link values (only https, Google-only review links, no raw HTML).
- Tests: 187 checks.

## Build AL (branch claude/shorts-v2): better stories and visuals (user feedback on a real 24 s video "The Golden Egg Horror in Roblox")
- Feedback: boring script, weak hook, pictures did not match words (ghost for "pet", no egg), stiff characters, captions broke mid-phrase, 24 s not 30.
- Writing: craft rules (hook <=8 words with a stake, setup, 3 escalating beats each with a new concrete detail, twist, loop-back ending, banned filler like "suddenly"/"thin air", every beat must be showable). Pipeline: FRIDAY writes 6 hooks > KHONSHU (critic) picks one > FRIDAY writes the story around it > auto-fix retry. Words per second now 3.0 (30 s = 82-98 words).
- Visuals: per-scene camera (push_in, zoom_in, zoom_out, shake), characters slide/drop in, blinking, new acts (sneak, jump_scare, look_around), new props (egg, glow_egg, red eye, door, note, clock, lamp, gift) and the writer must pick the prop that shows each scene's key noun; vignette on dark scenes; big hook caption + white flash in the first 2.4 s; captions no longer end on a dangling word.
- Sound: synthesised tension drone + thump on scene cuts (bigger on scary scenes), checkbox on by default.
- Verified in headless Chromium with mocked AI: 7-scene egg story renders; frames checked by eye. Tests: 188.
- Still not: real 3D gameplay, character voices/dialogue, posting.

## Build AM (branch claude/faster-shorts): "not making video / too long"
- Cause candidates: the voice request had NO timeout (could hang forever); hook step used 2 extra model calls (hooks, then KHONSHU judge). Fixes: voice gives up after 45 s per try with a clear message; hooks + winner in ONE call (2 model calls total for a story); every step shows step N of 2 and a live seconds counter; recording says it runs in real time (takes as long as the video).
- Still unknown: which step the user saw as too long (needs the on-screen message). Tests: 190.


## Build AV (branch claude/vision-search-upgrade): FRIDAY story and animation quality pass
- FRIDAY's animated-story prompt now treats the output as a miniature film: physical objective, escalating attempts, obstacle pushback, separate reveal/payoff beats, character interaction, purposeful props, varied shot types and visual continuity.
- Added deterministic story quality scoring for hook length, spoken duration, sentence/phrase repetition, scene count, background/action/camera/prop variety, repeated actions, static talking poses and dialogue. The score compares drafts; it does not claim subjective story quality is solved.
- FRIDAY now gets up to two bounded editor passes and retains the strongest draft instead of blindly accepting the latest rewrite. KHONSHU independently critiques the complete animated story for hook, motivation, causality, escalation, twist/payoff, dialogue and visual alignment; his concrete notes feed the repair pass.
- Added character movement cues (enter/exit from either side, cross the frame, jump) to both 2D and Roblox-style 3D renderers. Unsupported movement labels safely fall back to none.
- Added scene-level narration-to-prop checks so a named key/door/pet/phone/etc. must have a matching drawable prop in that scene; this directly targets the earlier problem of captions describing an object that is not on screen.
- The Shorts UI now displays the deterministic storyboard score, and video preflight re-cuts edited narration over the storyboard before validating it so the checks match the actual render.
- Added logic tests for scoring, visible-prop matching and movement normalization. Full Node/browser rendering tests still need to run on a machine with the repo checked out.
- Open-source renderer review: evaluated MIT-licensed givemotion and browser-based animation editors. Not vendored: givemotion is an HTML-to-video Node/Chrome/ffmpeg pipeline, while this Shorts studio is a self-contained browser canvas/WebCodecs renderer; importing a second rendering stack would add runtime and deployment requirements without solving FRIDAY's story or character-animation gaps. Revisit only if a server/desktop rendering mode is deliberately added.


## Build AW: cinematic Roblox animation pass
- Rebuilt the 3D avatar silhouette with upper/lower arm segments, elbow joints, knee caps, shoes, neck and layered shirt details; head turns now react to look-around/thinking actions.
- Fixed scene-level jump arcs in the actual 3D avatar rig, added jump-height-aware contact shadows and camera framing that follows the scene's character grouping.
- Added deterministic ambient particles for forest fireflies, cave/night dust, beach motes and space stars, plus a cinematic grade/vignette pass.
- Replaced the per-scene dip-to-black with a 240 ms cross-dissolve, rendered through offscreen buffers so adjacent animated shots blend smoothly.
- Shared the atmosphere and grade pass with 2D and blocky cartoon styles so the finish is consistent across render looks.
- Kept the pure-canvas engine: no external runtime, GPU dependency or large asset download. The current renderer still uses procedural geometry rather than imported rigged 3D character assets; this is a quality improvement, not a claim of studio-grade character animation.
- Added source-level logic tests. A real MP4 render and visual review on the target browser are still required before merge.

## Shorts animation reliability pass

- Reduced the per-frame 3D floor projection workload by bounding the visible tile grid (larger tiles, fewer mostly off-screen polygons).
- Added prop sprite caching: static props are reused; animated props refresh at 8 fps, avoiding a fresh 420x420 canvas allocation/copy for every prop on every rendered frame.
- Added continuous secondary motion to neutral standing poses (weight shift, breathing/bob, arm sway, leg micro-motion and torso tilt) so quiet dialogue/reaction shots do not look frozen.
- Added automatic physical blocking when FRIDAY omits movement: scene text can trigger running, jumping, entering or exiting; otherwise a travelling walk is inserted periodically. Explicit non-none movement from the storyboard is preserved.
- Added regression tests for neutral-pose motion and automatic movement fallback.
- Verification: changed files were fetched back from the development branch and compared successfully. The full Node test suite and a fresh browser MP4 render have not yet been executed; visual quality and real-device frame rate remain unverified.


## StoryForge research and serialized storytelling engine

- Created isolated development branch \`claude/storyforge\` from \`claude/studio\`; no merge to main.
- Added \`jarvis-web/js/storyforge.js\`: evidence-led VISION research query plan and structured dossier prompt; topic opportunity scoring; season-bible generator; 4-act season architecture; recurring character/world-rule bible; mystery seed/payoff tracker; per-episode hooks, goals, conflicts, escalation, reveals, consequences and cliffhangers; season and episode audits; hook lab and repair prompts.
- Reworked Shorts research to search eight focused query angles (topic demand, opening hooks, audience comments/signals, retention, serial formats, saturation, visual/audio craft), deduplicate source URLs, preserve search provenance, extract page text when possible, and cache by topic/style for six hours. VISION is instructed to distinguish evidence from hypotheses and never invent views, rankings or audience claims.
- Replaced the old flat series plan with StoryForge's season bible and exact episode blueprint. Low-quality seasons get one repair attempt and are rejected below the quality threshold rather than silently saved.
- Hook generation now tests eight distinct cold-open mechanisms for both standalone scripts and series episodes. The winning hook is passed into FRIDAY's script prompt. The full research dossier and continuity bible are supplied to the writer; episode audits feed the existing bounded rewrite loop.
- VISION idea results retain their hook, world rule, hero want, episode engine, emotion, visual signature, evidence note and scores when selected as a seed.
- Added five StoryForge logic tests covering query targeting, season parsing/audit, weak season rejection, hook scoring and continuity prompt construction. Added the engine to the browser script loader and bumped the asset cache key.
- Verification status: GitHub writes succeeded and changed files were fetched back for inspection. The Node suite \`node jarvis-web/tests/logic.test.js\` and a real browser research/season-generation/render pass have **not yet been run** in this environment. Research results depend on live search/page extraction and the configured AI provider; real-world retention cannot be promised by a heuristic score.
- Next validation: run the Node suite; test fresh VISION research for several unrelated topics; generate and inspect a 10-12 episode season; write episodes 1, midpoint and finale to check continuity, then render sample videos and inspect pacing/visual cause-and-effect. Keep branch unmerged until these pass and the user explicitly says \`merge it\`.


## Zero-budget constraint — StoryForge

- User confirmed budget is 0. StoryForge must never call paid APIs, trigger paid fallbacks, or require a paid subscription.
- Added an explicit free-provider allowlist: Google AI Studio free-tier Gemini Flash models only, OpenRouter openrouter/free or :free model IDs only, or local Ollama. All StoryForge calls go through storyforgeAsk with alt=null and fallbacks=""; paid Mistral/Groq/custom/OpenAI endpoints are blocked for this engine. If no allowed free endpoint is configured, StoryForge shows setup guidance instead of spending.
- Google free-tier projects must have billing disabled; the app cannot inspect a user's provider billing state. Quota exhaustion should fail/stop, never upgrade silently. Gemini TTS uses free-tier TTS models but shares Google's free quota.
- Existing Shorts studio's cloud-render checkbox is now off by default. The browser renderer is free. GitHub standard runners are free on public repositories, but the render workflow places draft/audio inputs on the repository's renders branch, so cloud render is opt-in. The zero-subscription workflow is download and upload manually; no Uplika or paid media-generation service is required.
- The existing Plan a series button, series selector, episode selector, Write this episode, saved series store and existing render flow are retained. StoryForge upgrades those controls and displays the saved season bible in the existing series-info panel; no parallel planner was introduced.
- Added tests for the provider allowlist (accept free Gemini Flash / OpenRouter free / localhost and block Mistral, paid OpenAI, paid OpenRouter, Pro-tier Gemini and Groq). Full test suite still awaits execution on a machine with Node.js.


## Roblox Shorts window redesign — StoryForge + zero-budget studio

- Rebuilt the existing \`#shortsDlg\` as a responsive StoryForge studio: strong header, visible ₹0 mode, live provider status, season planner, saved series bible, episode selector, VISION idea lab, script editor, compact production settings, progress, preview and publish/download area.
- Kept the original Shorts workflow IDs and event wiring intact (\`shSeriesPick\`, \`shEps\`, \`shSeriesNew\`, \`shSeriesInfo\`, \`shEpPick\`, \`shEpOpen\`, \`shEpWrite\`, \`shTopic\`, \`shIdeasBtn\`, \`shStyle\`, \`shWrite\`, \`shIdeas\`, title/script/description/tags, production controls, result actions, \`shMake\` and \`shClose\`). This is a redesign of the existing planner and renderer, not a parallel planner.
- Added a live free-provider status line that recognises Google AI Studio Flash free-tier, OpenRouter openrouter/free or :free, and localhost Ollama; it separately warns when no Gemini TTS key is configured and reminds users to keep billing disabled.
- Corrected the StoryForge provider selector to actually use OpenRouter :free when configured. StoryForge provider calls remain isolated from paid fallbacks (alt=null; fallbacks empty). Existing general Jarvis agents are not globally forced onto free providers.
- Cloud render checkbox remains off by default; the zero-cost path is the in-browser renderer and manual download/upload. Uplika scheduling is labelled optional. Service worker cache bumped to v87 and its shell now includes storyforge.js.
- Verification: checked that all IDs from the previous Shorts dialog are preserved with no duplicates; JavaScript syntax compilation passes for app-shorts, storyforge, shorts, logic tests and the service worker; CSS braces balance; script loader and service worker include the engine; OpenRouter route is selected in StoryForge; the cloud checkbox defaults off. Targeted free-provider allowlist smoke cases pass for Gemini Flash/OpenRouter free/Ollama and reject Mistral/Groq/Pro-tier Gemini. The full Node suite and a real browser/visual test remain outstanding; do not claim production verification yet.

## Release — StoryForge fast-forward to main (2026-12-09)
- User explicitly authorized the merge. At release check, `main` was the exact merge base and `claude/storyforge` was 32 commits ahead / 0 behind; no branch divergence was present.
- Fast-forward release includes the StoryForge engine, zero-budget provider guard, existing Plan a series integration, redesigned Roblox Shorts studio, associated UI/service-worker updates, and the other files already present in the development branch.
- Verification remains accurately scoped: JavaScript syntax and targeted provider/UI smoke checks passed; the full `node jarvis-web/tests/logic.test.js` suite and live browser/visual/API tests were not run in this environment.
## Build BE (branch `claude/storyforge-quality`, on top of main): provider endpoint hardening + automated regression checks
- Hardened StoryForge's zero-budget provider allowlist to parse URLs and require exact trusted hostnames, HTTPS for Google/OpenRouter, expected API base paths, and only loopback addresses for local Ollama. Lookalike domains, embedded-userinfo tricks, HTTP OpenRouter, nonstandard hosted ports, query-redirect URLs and non-local private/LAN hosts are rejected.
- Reused the exact Google-host verifier for Gemini TTS key detection so a custom endpoint containing Google's hostname as a substring is not presented as a valid Google TTS key.
- Added regression tests for spoofed/malformed provider endpoints while retaining accepted free Gemini Flash, OpenRouter free and local Ollama cases.
- Added GitHub Actions logic CI for pushes to main/development branches and pull requests to main. It runs the full `node jarvis-web/tests/logic.test.js` suite and JavaScript syntax checks on every app script and service worker. This is intended to expose failures that earlier source-only checks could not catch.
- Bumped the service-worker shell cache to v88.
- Verification: GitHub Actions passed on the final hook-enforcement commit; all 229 logic checks passed and every app JavaScript file plus the service worker passed `node --check`. Live AI-provider, browser rendering and real-device video checks remain separate.

- CI follow-up: first full Node 20 run exposed a pre-existing robustness bug: `auditSeason` dereferenced missing hook fields in malformed model output, causing a crash. The auditor now normalizes incomplete records safely, validates in-season mystery payoffs and hook-mechanism coverage, and reports issues instead of throwing. The old malformed-season test now checks the real rejection threshold; a null-record regression case was added. CI runs syntax checks before the logic suite so both results remain visible.

- Episode hook enforcement: FRIDAY is explicitly instructed to use the selected StoryForge cold-open verbatim, but that was previously only a prompt instruction. The writer loop now checks the first spoken sentence against the approved hook, flags mismatches for repair, and penalizes mismatching candidates so a weaker rewrite cannot replace the correct hook. Punctuation/case differences are tolerated; changed wording is not. Regression coverage added.

- Final source review caught and corrected an over-escaped whitespace regex in the new first-line hook matcher before release; its regression test is included in the CI suite.

- Final CI evidence: [run 48158833828](https://github.com/mayank1530721/jarvis/actions/runs/48158833828) completed successfully on the final StoryForge quality branch commit (229 checks; syntax checks green).


## Build BF — cinematic StoryForge / showrunner pass (branch `claude/cinematic-storyforge`)
- Raised the existing StoryForge season planner into a cinematic showrunner brief: filmable Roblox blocking, visual-first storytelling, spatially legible set-pieces, recurring motifs that evolve in meaning, fair-play clue planting, sound bridges, character-caused reversals and emotionally earned climaxes. No direct imitation of any filmmaker or existing film.
- Added optional nonlinear-time discipline: at most three time layers, clear orientation cues and a chronology ledger; linear storytelling remains preferred whenever it serves clarity and emotion better.
- Extended parsed episode blueprints with visual motif, motif shift, dramatic question, irreversible choice, set-piece, sound bridge, time layer, orientation cue and observable clues. Episode-writing instructions translate these into camera/blocking guidance for Roblox animation.
- Added deterministic cinematic audits for motif variety, clue planting, sound-bridge coverage, timeline legibility and irreversible character choices. The existing Plan a Series quality gate combines structural and cinematic scores; its repair pass remains bounded and free-provider-only.
- The saved-series bible panel now surfaces the season's cinematic motif language. The existing planner, storage format and render pipeline remain in place.
- Verification: GitHub Actions run [48162212223](https://github.com/mayank1530721/jarvis/actions/runs/48162212223) passed on the current cinematic StoryForge head: all 234 logic checks passed and every JavaScript file plus the service worker passed syntax checks. Direct V8 checks also confirm a strong cinematic season scores 100/100 and a deliberately weak season scores 79/100, flagging unchanged motif meaning, missing clues, absent sound bridges and non-irreversible choices. Live free-tier season/episode generation and browser video-render review remain outstanding; heuristic scores are not a guarantee of professional film quality.


## Merge — cinematic StoryForge showrunner layer
- Draft PR #12 was marked ready at the user's explicit request and squash-merged into `main`.
- Merge commit: `43977bc5f595ecf4b374e631eacacdc0121e08a4`.
- Included the cinematic StoryForge season-planning prompts, expanded episode blueprint fields, cinematic audits, integration with the existing Plan a Series flow, regression tests, README updates and service-worker cache refresh.
- CI on the merged head had passed all 234 logic checks and JavaScript syntax checks. Live free-tier generation and browser video-render review remain follow-up validation items.

## Build BR — calendar, alarms, clocks, natural FRIDAY voice, talk-mode strands
- New `calendar.js` + `app-calendar.js`: events (natural-language "when", repeat, reminders), alarms (one-shot, daily, weekdays, snooze), world clocks, `.ics` import/export, per-event Google Calendar link. Tools Menu > "Calendar & alarms". Agents get `calendar_add/list/remove` and `alarm_set/list/cancel`.
- Alarms and reminders ring only while Jarvis is open (sound, pop-up, chat line, spoken line, browser notification if allowed). No live two-way Google sync (needs a Google OAuth client ID).
- FRIDAY no longer reads feelings as code or stage directions: persona cleanup, a "HOW YOU SPEAK" prompt block, and `cleanForSpeech` (drops *actions*, [brackets], (smiles), machine metaphors) before text-to-speech.
- Talk mode: sidebars hide and a glowing-strands core reacts to speech word boundaries.
- Tests: 252 logic checks pass. Not verified live: model obeying the new speaking rules.

## Build BS — acted feelings, no empty shots
- FRIDAY's feelings are acted by the interface instead of read or deleted: she may start a reply with one cue tag ([warm], [flicker], [pulse], [dim]); it is never spoken or shown, and the core really glows, flickers, pulses or dims. Stage directions and "my screen is flickering" lines are also turned into cues (`J.cueScan`) rather than read aloud.
- Video: a shot with no characters now carries the previous speaker forward (`J.scenes.ensureCast`), fixing the empty stage seen in the Dec 12 video. Fragmented captions ("MY ARM INTO FLOATING") come from the script text itself and are not fixed yet.

## Build BT — no clipped sentences in scripts
- `J.shorts.fragments` rejects scripts with clipped or garbled sentences ("My arm into floating.", "Part.", a sentence ending on "the"), and more than two one-word sentences. The writer prompt gets rule 9b (complete sentences). A rejected script is rewritten by the existing retry loop.
- Not verified with a live model.
- Framing (from the Dec 12 video): exit moves used to push the character off stage within 0.35 s and leave the shot empty for the rest of it; they now walk out over the whole shot. The 3D camera never gets closer than 660 and follows the character's side of the frame, so no more giant cropped faces. Checked on a 12-frame contact sheet, 0 fallbacks. Videos already made keep the old look.

## Build BU — separate Local Ollama option
- The old "Use local model" button overwrote the main provider settings (Gemini key). It is gone. There is now a separate "Local Ollama model" field with a Test Ollama button, and "Local Ollama" is a choice in each agent's AI provider list. Gemini, Groq and Mistral keys are untouched. Ollama replies get a 2-minute timeout, no cloud fallback for that agent.
- Checked in a browser: the new controls render, the test reports a clear message when Ollama is unreachable. Not tested against a real Ollama (none in the sandbox).

## Build BV — Ollama for all agents
- Settings > Advanced: "Use Ollama for ALL agents" checkbox. Video-script writing still uses the cloud models (the Shorts studio asks for the cloud config), unless an agent is explicitly set to Local Ollama.

## Build BW — outreach by email and WhatsApp (Gmail section)
- Site building is the friend's work, so the "Build sample site" button and sample-site row are removed from lead cards.
- Each lead now has a phone and an email. The cafe finder reads an email from the cafe's own site when it exists. A lead card shows a WhatsApp button (wa.me link with the drafted message; 10-digit Indian numbers get 91) and an Email button.
- Email dialog: shows To / Subject / Message, adds a "reply stop" line, and sends through the Gmail API only when you press Send now ("Open in Gmail instead" needs no setup). Daily cap of 25 so a small Gmail account is not flagged. Every send is logged (`jarvis.mailLog`). The permission is send-only: it cannot read mail.
- One-time Google setup (free): console.cloud.google.com > new project > enable the Gmail API > OAuth consent screen (External, add your own Gmail as a test user, scope gmail.send) > Credentials > Create OAuth client ID > Web application > under Authorized JavaScript origins add the exact address Jarvis opens from (no path) > copy the client ID into Settings > Advanced > "Google OAuth client ID" > Connect Gmail. Google shows an "unverified app" warning for your own test project; that is expected. Menu names at Google change, so follow the nearest equivalent.
- Verified: address and WhatsApp parsing, the MIME message, header-injection refusal, the daily cap (unit tests) and the lead card / dialog in a browser. Not tested: the live Google sign-in and a real send (no Google account in the sandbox).

- Ironvale look: Kai and bandit 2D looks, necro_sword prop (scenes.js).
- PWA: manifest.webmanifest + icons so Jarvis can be installed as an app (Chrome/Edge address-bar install icon). Cache v104.
## Build BZ — aurora talk mode
- Talk mode's glowing strands are replaced by an aurora: four layered curtains of light (the agent's colour, a lighter tint, a teal tint and a deeper shade) rising from a wavy base line, with light rays and a bright lower edge. Height and the ripple along the strip follow `J.speechLevel()`, so it swells and bounces on every spoken word and settles into a slow glow when quiet.
- Checked on screenshots (calm and loud states). A harness that only flips the page's agent attribute shows the old colour for a moment; in the app the colour follows the agent.
## Build BX — email replies on request, Ollama frees its own memory
- Leads toolbar "Check email replies" (and the tool `leads_check_replies` for JARVIS/FRIDAY): looks in Gmail only for mail FROM the address of each pitched cafe (last 45 days), marks that lead "replied" and saves a short snippet in its notes. Runs only when asked. Needs the Gmail "read" permission, so press Connect Gmail again once (the sign-in now asks for send plus read).
- Ollama: 2.5 minutes after the last local call, Jarvis tells Ollama to unload the model (`keep_alive: 0`), which frees about 1 GB of RAM. Setting: Advanced > "Free the memory after 2.5 minutes". Ollama's small background process stays running; quit it from the tray if you want that memory back too (a browser page cannot close a program).
- Verified: unload request sent to the right address after the delay (browser check with a stub), helper unit tests. Not tested: a real Gmail reply search.

## Build BY — Google Calendar link (joins PR #32)
- A browser page cannot read the laptop's own calendar app. The reliable link is Google Calendar, which the phone and the laptop's calendar app (Windows Calendar / Outlook, once the Google account is added there) already sync.
- Calendar dialog > "Sync with Google Calendar": pushes every Jarvis event and alarm to your primary Google calendar (with popup reminders, repeats as RRULEs; an alarm becomes a short "⏰" event), and reads your other Google events for the next 3 weeks into the agenda and `calendar_list`. While Google is connected in a session, new events and alarms go straight there, and deleting one in Jarvis deletes it from Google. This is the way alarms and reminders reach the phone when Jarvis is closed.
- Setup: same Google client ID as Gmail. In the Google Cloud project also enable the **Google Calendar API**, then press Connect Gmail again (the sign-in now asks for send, read and calendar events). The page must be open and connected for pushes; if it is not, press Sync.
- Verified: event and alarm bodies, reminder and repeat mapping, gid save and delete hook (unit tests), page loads with no errors. Not tested: a real Google push or pull.

- Free voice: desktop-agent voice.py (edge-tts voices, faster-whisper word timings) + /voice/tts, /voice/words; Shorts studio Edge voices; scene cuts follow real word times (timeScenesByWords). Not verified live (sandbox cannot reach Microsoft or Hugging Face).

- Music (free Spotify): agent /media (Windows media keys, fixed whitelist) and /music/open (spotify: links only); Jarvis tool `music` (play opens Spotify search; pause/next/prev/volume). Free accounts cannot be auto-played (Spotify needs Premium for that). Earlier Spotify attempts were removed in 8165bb0; this is a small server-side whitelist version. Removed stale test_media_controls.py line from CI.
- Music: save_playlist / playlist actions store Spotify playlists (jarvis.playlists) and open spotify:playlist:ID:play via the agent. Untested on a real Spotify app.

- Follow-ups: leads.due/nudge/followedUp (nudge 2 days after pitch, last one 3 days later, then give up); Leads > Follow-ups panel with badge, WhatsApp/Email/Copy; tool leads_followups. Browser smoke passed.

- UI polish: removed stray \n text on the left column, phone header (name, clock, 3-column buttons, no clipping), bigger dialog titles, even button rows, card hover, first-run card border.

- Clock is now 12-hour (top clock, activity times, calendar world clocks).

- Five workspaces with jobs + memory: memo.js/app-memo.js. Older chat (beyond the 16 messages the model reads) is merged into per-agent notes by the model (all details kept; extractive fallback), full old messages archived and searchable (recall_memory tool), /fresh and Tools > Fresh start, /memo shows notes. Jobs: JARVIS command, FRIDAY sales, VISION research, KHONSHU video studio + plan reviewer, ULTRON builder. Model-written summaries not tested live (needs a key).

- KHONSHU is the video guru: all Shorts studio research, series planning, hooks and scripts now run as KHONSHU (plain studio persona, not the council roast voice); VISION and FRIDAY are out of the video flow; FRIDAY only posts via Uplika. /studio opens the studio.

- Premium look (css/premium.css, loaded last): readable sans for everything you read, mono only for tiny HUD labels, sentence-case pill controls, layered glass panels, tall input bar with a filled Send, side columns scroll instead of squashing, dialogs restyled. Per-agent colours and shapes unchanged.
- Click feedback (feedback.js): every button dips when pressed, flashes a ring on click, and shows "Clicked: X - working..." when nothing on screen changes within 0.45 s. Disabled buttons look disabled.
