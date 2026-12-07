# Cloud renderer for Shorts

Why: drawing frames live in a browser on a slow laptop can drop frames. This renders every frame at an exact 30 fps in headless Chromium and encodes with ffmpeg, using the same drawing code as the app.

Local: `node tools/cloud-render/render.js --draft draft.json --voice voice.wav --out short.mp4` (needs Node, `playwright` with Chromium, and ffmpeg).
GitHub: commit `renders/<name>/draft.json` + `voice.wav`, run the "Render a Short in the cloud" workflow with `<name>`, download the artifact.
draft.json: `{ script, title, story:{characters,scenes,whatif?}, look, style, caps, sfx }` (the same data the app makes). Not yet wired to a button in the app, to the Uplika posting, or to a daily schedule: next steps.
