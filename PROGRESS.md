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
- [ ] VISION: robust search and page reading with fallbacks, honest readable/unreadable report
- [ ] VISION: website scorer (dull / outdated / not mobile / no menu / no ordering) for finding upgrade targets
- [ ] FRIDAY: outreach drafts only from verified facts, with a fact-check pass and approval
- [ ] ULTRON: stricter pre-ship checklist for sites
- [ ] JARVIS does quick jobs himself; livelier, less repetitive voice replies
- [ ] More free API providers, spread across agents

## Done and on main
- Build P (2026-12-03): undo/history for GitHub changes (`/undo`, `/history`), photos for sites (`/photos`, uploaded as real images).
- Builds up to O: OpenRouter backup, resume half-finished jobs, VISION web research for named businesses, stay-in-JARVIS delegation, push-to-main for new repos, lively UI, hands-free voice, rulebooks (design/security/edit), site slop checks.

## Waiting on the user
Test GitHub "Creating new repositories" line (build E+), an OpenRouter key in Settings, live MoCafe build and site-edit results, hard reload (Ctrl+Shift+R) to get new builds.
