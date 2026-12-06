# Research: Roblox / stickman story Shorts (what works, what Jarvis does about it)

Researched 2026-12-06. Findings are from the pages listed under Sources; statistics are quoted from those pages and not independently verified.

## 1. The format in the user's Roblox reference
The reference reel ("In this world every pet can turn human.. so why did my cat never change?") is the **"In this town / In this world" rule story**. A video on how these are made (Highlight summary of a creator's video) describes it as: build a simple Roblox town, then film a story built around **one simple rule** that changes normal life.
Structure: (1) introduce the rule, (2) show daily life under the rule, (3) introduce one unique character, (4) build conflict then resolve, (5) end on a cliffhanger. Rule design: one rule only, simple but intriguing, makes viewers ask "what happens then?", shown on screen early. Camera: frequent dynamic movement. Voice: free tools first (Google AI Studio), upgrade later. Edit for retention: voice tightly aligned to visuals, captions, sound effects.
-> Jarvis: new default style **"In this world..." rule story**; 3D look with a moving camera.

## 2. Hooks and pacing (faceless Shorts)
- Hook formulas that recur: Bold claim, Curiosity gap, Result-first, Direct callout, **Start mid-story** (open on the tension peak, add context after), Cost of inaction. Shorts hook = first 3 s, 8-15 words.
- Visual rules: change or animate something in the first 2 s; never open on a static shot; **change visuals every 2-3 s** (new image, text burst, zoom, music shift, sound effect at turning points).
- The payoff must match the hook's promise; any curiosity gap opened must be closed (or, in a series, deliberately left as the cliffhanger).
- Keep sentences short (< 20 words, ours < 10), read aloud; cut filler ("in this video"); one idea, one loop, one close per Short.
- Narration speed ~140-150 words/min for long form; our AI voice reads ~3 words/s.
- Cited data (unverified): >80% of Shorts engagement happens in the first 10 s; an immediate hook retains ~19% more viewers; reveal-style hooks ~41% higher watch time.
-> Jarvis: CRAFT rules 7-9, scenes of ~3 s (9-11 scenes for a 30 s video, was 4-6), camera and background change per scene, pattern interrupt every 3rd scene.

## 3. Looping
Ending that flows into the opening raises replays: callback line (echo a word or question from the hook), visual match cut, audio continuity, cliffhanger reversal. Write the ending first, then the hook. Best under 20-25 s (loops rarely work past ~35 s). Put "follow" calls to action in the caption, not the video; no goodbyes; no hard stop. Benchmarks cited: completion > 60% under 30 s, intro retention > 70% past second 3, replay rate > 10% is excellent.
-> Jarvis: rule 9 (loop line for single stories, cliffhanger for series; no CTA in the script; CTA goes in the description).

## 4. Roblox story scripting
Three acts (hook, conflict, resolution); open with action or a striking line, cut routine setup (waking up, breakfast); one genre/vibe; short natural lines with contractions; show don't tell; note delivery (whispering, angry), camera angles, time of day/lighting; keep the same character looks across scenes; multi-part "Part 1 / Part 2" is common for Roblox storytime.
-> Jarvis: consistent characters in series, delivery by voice style, part numbers in titles/descriptions.

## 5. Stickman story format
Flat 2D stick figures, simple backgrounds, big captions, narrated twist stories; popular because it is cheap to make. (The user's flat reel: pale sky, bunting, houses, bold white captions.) The existing Stickman look follows it.

## 6. Free tools considered
- **Own 3D engine in canvas (chosen):** the CDN libraries (three.js etc.) cannot be downloaded or tested from the build sandbox, so `js/world3d.js` is a small dependency-free perspective engine (boxes, shading, jointed avatars, floor, orbiting camera). Works offline and on weak laptops (~15 ms/frame in a software-rendered test).
- **WebCodecs + own MP4 muxer (done, build AO):** exact 30 fps H.264/AAC without live recording. Mediabunny (free JS media toolkit) is an alternative muxer if ours ever fails.
- **Kokoro TTS in the browser / Chrome built-in voices:** free local voices exist; not adopted yet (large download, slow on 4 GB RAM). Gemini TTS stays the voice (free key, style notes).
- **Roblox Studio + screen recording** gives real gameplay footage (new laptop); the Studio MCP route in the source video lets Claude Code build the town. Parked for the new laptop.

## Sources
- Faceless script structure and hook formulas: https://syllaby.io/blog/faceless-video-script-structure-hook-formulas/
- Viral Shorts structures for faceless channels: https://virvid.ai/blog/viral-shorts-structures-faceless-2026
- Looping structure: https://virvid.ai/blog/looping-structure-shorts-retention-2026
- "In This Town" Roblox Shorts method (video summary): https://videohighlight.com/v/qGhhl_mp5Pk
- Roblox story scriptwriting rules: https://robloxmoviescript.pages.dev
- Roblox story video maker features/format notes: https://www.anijam.ai/tools/roblox-story-video-maker/
- WebCodecs / Mediabunny: https://github.com/Vanilagy/mediabunny , https://developer.mozilla.org/Web/API/WebCodecs_API
