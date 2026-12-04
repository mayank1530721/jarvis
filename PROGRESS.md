# Jarvis progress log

Read this first when resuming. Newest work at the top. Update it at the end of every piece of work.
Repo layout: browser app in `jarvis-web/` (vanilla JS, no build step), `desktop-agent/`, ClipCore bot. Tests: `node jarvis-web/tests/logic.test.js`.
Release rule: work on a `claude/...` branch, report, wait for the user to say "merge it", then fast-forward `main`.

## Goal (user: Mayank)
Free multi-agent business automation. Businesses: Roblox game (on hold), Roblox Shorts, clipping, websites for cafes, NFC review/ordering cards (with a friend).
Outreach plan: VISION finds cafes with NO website or a DULL website; FRIDAY drafts a message (never wrong; user approves; sends in small daily batches because fully automatic cold DMs risk an Instagram ban); ULTRON builds a sample site. Full scheduler waits for the new laptop.
Later / not now: sellable product with no API keys for buyers; clip-finder from video audio spikes; leads list (CRM); more free API providers spread across agents (ULTRON=Groq, KHONSHU=Gemini, find better free ones for JARVIS/FRIDAY/VISION).

## Phase 1: reliability (in progress, branch `claude/reliability`)
- [x] ULTRON never says "live" without proof: `J.github.verifyLive` + `J.github.publish` (turn on Pages, then fetch the real URL). Tool result says CONFIRMED LIVE or tells him not to claim it. Save-to-GitHub asks public/private, and for public repos publishes and checks the link. (Cause of the earlier 404: Pages off / private repo, never checked.)
- [x] VISION search/reading: 5 search routes (DDG html/lite via jina+allorigins, Mojeek, Brave) and 4 page readers in turn (`J.build.webSearch/readUrl/fetchHtml`). Still UNTESTED live (sandbox cannot reach them): check on the real laptop.
- [x] VISION site scorer `js/sitecheck.js` + tool `site_audit`: 0-100 score, VERIFIED problems (not mobile, dated code, old footer year, few pictures, no https...) and separate sales opportunities (no ordering, no maps/reviews link, no Instagram, no menu). No AI call; deterministic.
- [x] FRIDAY safe drafts: `js/outreach.js` + tool `outreach_check` (must pass before she shows a draft): rejects placeholders, wrong/missing cafe name, claims about the site the audit did not verify, invented numbers (only user-supplied offer text or audit facts allowed), hype/guarantees, fake past contact, no next step/opt-out. She never sends; user sends.
- [x] ULTRON pre-ship checklist `J.build.verify` (no AI call, feeds the one repair pass): dead #anchors, "#" links, duplicate ids, dummy phone/email/address, outside images, missing owner-photo files, real business name missing from title/h1, real phone from facts missing, no hours section, no contact section.
- [ ] JARVIS does quick jobs himself; livelier, less repetitive voice replies
- [ ] More free API providers, spread across agents

Next up (not started): JARVIS doing quick jobs himself + livelier voice; more free API providers; leads list (CRM) + cafe finder + daily pitch batch. Branch `claude/reliability` (build R) awaits the user's "merge it".

## Done and on main
- Build P (2026-12-03): undo/history for GitHub changes (`/undo`, `/history`), photos for sites (`/photos`, uploaded as real images).
- Builds up to O: OpenRouter backup, resume half-finished jobs, VISION web research for named businesses, stay-in-JARVIS delegation, push-to-main for new repos, lively UI, hands-free voice, rulebooks (design/security/edit), site slop checks.

## Waiting on the user
Test GitHub "Creating new repositories" line (build E+), an OpenRouter key in Settings, live MoCafe build and site-edit results, hard reload (Ctrl+Shift+R) to get new builds.
