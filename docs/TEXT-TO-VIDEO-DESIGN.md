# Text-to-video engine for Jarvis: design (2026-12-10)

Goal: a Higgsfield-style engine of our own. Jarvis writes the story, turns each scene into a shot (prompt + camera move), a video model on the user's own GPU makes the clip, ffmpeg joins clips + voice + captions, Uplika posts it. Budget stays 0: open-weights models, run locally, no paid API.

Status: DESIGN ONLY. Nothing here is built or tested. The user's GPU laptop (RTX 5090 class, 64 GB RAM, planned) has not arrived; without a GPU none of the models below run at a useful speed.

## 1. What is realistic (read this first)
- Open models make about **5 seconds per clip** at 480p to 720p. A 30 s Short is therefore ~6-8 clips stitched together, not one generation.
- Rough speed on an RTX 4090 (a 24 GB card, the nearest published reference): Wan class 5B/14B-FP8 about **5-9 minutes per 5 s clip** at 720p; LTX distilled about **45 s** per 5 s clip at lower quality. So one 30 s Short is roughly **40-60 minutes** with the high-quality model or **5-10 minutes** with the fast one. A laptop 5090 is not the same as a desktop card: its speed is **unmeasured** here.
- Characters will drift between clips unless we generate from a fixed starting image (image-to-video) and repeat the same character description in every prompt.
- Camera moves ("crash zoom", "orbit") can be requested in the prompt, but models follow them unreliably. Plan to generate 2 takes and let a checker pick.
- This is the same conclusion as the earlier OpenMontage note: nothing good is free AND unlimited AND GPU-less. The GPU is the unlock.

## 2. Model shortlist (checked against two web articles, Dec 2 and Jun 6 2026; re-check before buying anything)
| Model | Fit for us | Notes |
|---|---|---|
| Wan 2.2 (Alibaba) | Best default: TI2V-5B runs on 24 GB; A14B via GGUF/FP8 | Apache 2.0, image-to-video, ComfyUI templates. No audio listed. |
| LTX-2.x (Lightricks) | Fast "draft" mode; native synced audio | Free under US$10M yearly revenue (community licence). Official minimum is 32 GB+; smaller needs community builds. |
| HunyuanVideo 1.5 (Tencent) | Backup; 14 GB min with offload | Licence excludes the EU, UK and South Korea. Heavy. |
| CogVideoX-5B (8-bit) | Fallback for image-to-video on 16 GB | Older. |
Conflict to resolve: the June article lists "Wan 2.7" as runnable locally, the December article says Wan 2.6/2.7/3.0 are API-only. Treat 2.2 as the safe open choice until verified. Mobile RTX 5090 VRAM (believed 24 GB) must be confirmed on the exact laptop model.

## 3. Architecture
```
jarvis-web (browser)            desktop-agent (the laptop)              
 StoryForge scenes  ──shot spec JSON──>  video_gen tool ──HTTP──> ComfyUI (127.0.0.1:8188)
 shot-list builder                       queue, retries, progress         │ Wan / LTX
 KHONSHU frame check <──clips + stills── ffmpeg: join, voice, captions <──┘
 Uplika post (public, aiGenerated flag)
```
- **Shot spec** (new, per scene): `{ n, text, prompt, camera, duration, seed, keyframe?, character_sheet }`. The prompt builder repeats the character sheet and style line in every shot so clips match.
- **Camera presets** map a short name to prompt wording and, where the model has it, a native camera control: crash_zoom, dolly_zoom, orbit, whip_pan, fpv, low_angle_hero, handheld, slow_push_in. The same names already exist as the renderer's presets idea, so the procedural renderer can remain the free fallback when no GPU is available.
- **Consistency**: make one keyframe image per scene (local image model, to be chosen), then image-to-video from it.
- **Quality gate**: sample 3 frames per clip; KHONSHU (vision model) checks "does it show what the scene says, any broken faces or hands"; one automatic retake, then keep the better take.
- **Backends are swappable**: `procedural` (today's renderer, no GPU), `comfyui` (local), `manual` (writes shots.md with exact prompts for free web sites, the existing ULTRON workflow).

## 4. Build order (each step small, tested and committed alone)
0. **No GPU needed, can start now**: shot-spec format, prompt builder, camera-preset table, `video_gen` agent tool with a dry-run/mock ComfyUI backend, tests. Output a shots.md for manual free-site use.
1. **When the laptop arrives**: install ComfyUI + Wan 2.2, run a hand-made workflow, record real speed and VRAM numbers in PROGRESS.md (replace every guess in section 1).
2. ComfyUI API client in the desktop agent: queue, poll, download, cancel, resume.
3. Keyframes + image-to-video for character consistency; two-take retake gate.
4. Assembly: ffmpeg join, Gemini/local TTS voice, word captions (reuse existing code), upload.
5. Replace the "Make video" renderer choice in the Shorts studio with a backend picker (procedural / ComfyUI / manual).

## 5. Risks and rules
- Licences differ per model (table above); keep a licence line per model in the repo.
- Mark generated video as AI-made: Uplika has `aiGenerated` on media and YouTube has a synthetic-media declaration. Do it by default.
- Never download or train on other people's video; the permission rule for clips stays as is.
- Speed claims here are other people's numbers on other GPUs; measure ours before promising throughput.

## 6. Decisions needed from the user
1. Start step 0 now (works without the laptop)? Recommended.
2. Quality vs speed default once the GPU exists: fast draft model (LTX) for everything, or slow high-quality model (Wan) for the final cut?
3. Keep the procedural renderer as a permanent fallback backend? Recommended.
