# Jarvis progress log

Read this first when resuming. Newest work at the top. Update it at the end of every piece of work.
Repo layout: browser app in `jarvis-web/` (vanilla JS, no build step), `desktop-agent/`, ClipCore bot. Tests: `node jarvis-web/tests/logic.test.js`.
Release rule: work on a `claude/...` branch, report, wait for the user to say "merge it", then fast-forward `main`.

## Goal (user: Mayank)
Free multi-agent business automation. Businesses: Roblox game (on hold), Roblox Shorts, clipping, websites for cafes, NFC review/ordering cards (with a friend).
Outreach plan: VISION finds cafes with NO website or a DULL website; FRIDAY drafts a message (never wrong; user approves; sends in small daily batches because fully automatic cold DMs risk an Instagram ban); ULTRON builds a sample site. Full scheduler waits for the new laptop.
Later / not now: sellable product with no API keys for buyers; clip-finder from video audio spikes; leads list (CRM); more free API providers spread across agents (ULTRON=Groq, KHONSHU=Gemini, find better free ones for JARVIS/FRIDAY/VISION).

## Phase 1: reliability (builds Q, R, S merged to main)
- [x] ULTRON never says "live" without proof: `J.github.verifyLive` + `J.github.publish` (turn on Pages, then fetch the real URL). Tool result says CONFIRMED LIVE or tells him not to claim it. Save-to-GitHub asks public/private, and for public repos publishes and checks the link. (Cause of the earlier 404: Pages off / private repo, never checked.)
- [x] VISION search/reading: 5 search routes (DDG html/lite via jina+allorigins, Mojeek, Brave) and 4 page readers in turn (`J.build.webSearch/readUrl/fetchHtml`). Still UNTESTED live (sandbox cannot reach them): check on the real laptop.
- [x] VISION site scorer `js/sitecheck.js` + tool `site_audit`: 0-100 score, VERIFIED problems (not mobile, dated code, old footer year, few pictures, no https...) and separate sales opportunities (no ordering, no maps/reviews link, no Instagram, no menu). No AI call; deterministic.
- [x] FRIDAY safe drafts: `js/outreach.js` + tool `outreach_check` (must pass before she shows a draft): rejects placeholders, wrong/missing cafe name, claims about the site the audit did not verify, invented numbers (only user-supplied offer text or audit facts allowed), hype/guarantees, fake past contact, no next step/opt-out. She never sends; user sends.
- [x] ULTRON pre-ship checklist `J.build.verify` (no AI call, feeds the one repair pass): dead #anchors, "#" links, duplicate ids, dummy phone/email/address, outside images, missing owner-photo files, real business name missing from title/h1, real phone from facts missing, no hours section, no contact section.
- [x] JARVIS does quick jobs himself: now has web_search/web_read/site_audit and a prompt to handle lookups, plans, drafts directly and hand off only when another agent is better; prompt also tells him to vary openings and avoid stock phrases (livelier). Not heard live yet.
- [x] Mistral free provider (key in Settings, `jarvis.mistralKey`, console.mistral.ai Experiment plan: ~1 req/s, 1B tokens/month): primary for JARVIS, FRIDAY, VISION with Gemini then OpenRouter as backups. ULTRON stays Groq, KHONSHU stays Gemini. Never used in private chat (free Mistral usage may train their models). `J.model.mistralSafe` fixes tool-call ids (Mistral needs 9 alphanumerics). Cerebras checked and skipped: only $5 trial credits for 30 days, no permanent free tier. Not tested against the live Mistral API.

## Phase 2: outreach machine (builds T, U merged to main)
- [x] Leads list `js/leads.js` (+ panel `js/app-leads.js`): stored in `jarvis.leads`, deduped by website/Instagram/name+city, statuses found > audited > drafted > pitched > replied > sold / dead, CSV export. `/leads` opens it, `/batch` shows today's batch (drafted leads, worst site first, max 20) with Copy message, Open Instagram, "I sent it".
- [x] Tools: VISION `leads_list`, `leads_add` (cafe finder; prompt tells him to search several ways, only record cafes he really read, then `site_audit`); `site_audit` auto-saves score/problems to the matching lead; FRIDAY `leads_list`, `leads_update` (a draft is saved ONLY if that exact text passed `outreach_check`); JARVIS `leads_list`. Only the user marks pitched/replied/sold.
- [x] Follow-ups (build U): pitched/replied leads have a box to paste the cafe's reply and "Draft a reply with FRIDAY" (status becomes replied; FRIDAY uses outreach_check kind=reply, no price unless the user gave one). Replied leads come first in /batch; "I sent the reply" clears the draft. Outreach check now also rejects links that are not the cafe's own site or the lead's saved sample link.
- [x] "Build sample site" button on each lead: runs the normal VISION+ULTRON build with a "Sample design preview" footer; Save to GitHub (public) publishes it, and the confirmed live link is saved on the lead (`sample`) so FRIDAY may mention it.
- [x] NFC/QR card page (build V, branch `claude/nfc`): `js/nfc.js` fixed template, no AI. `/nfc` form (also a "Build NFC card page" button on each lead): Google review (main button, Google links only), Instagram, WhatsApp, call, directions, optional menu from pasted "Item - price" lines, optional table ordering that opens WhatsApp with the order (table from `?table=5` on the card link). All text escaped; bad links dropped with a warning. Goes through the normal build dialog: Save to GitHub (public) -> Pages -> verified link. NOTE: the user's friend is building the NFC product itself; this is only the cafe-facing page. User's own goal is REACH.
- [ ] Not yet: daily scheduler (needs new laptop), Uplika DM sending (deliberately NOT automatic: Instagram bans bulk cold DMs).
Next up (not started), aimed at REACH: clip-finder (audio spikes, cut clips), hook/caption writer using the Reels playbook, Uplika scheduling with approval, results tracker reading Uplika stats; later the downloadable no-keys product version.

## Done and on main
- Build P (2026-12-03): undo/history for GitHub changes (`/undo`, `/history`), photos for sites (`/photos`, uploaded as real images).
- Builds up to O: OpenRouter backup, resume half-finished jobs, VISION web research for named businesses, stay-in-JARVIS delegation, push-to-main for new repos, lively UI, hands-free voice, rulebooks (design/security/edit), site slop checks.

## Waiting on the user
Test GitHub "Creating new repositories" line (build E+), an OpenRouter key in Settings, live MoCafe build and site-edit results, hard reload (Ctrl+Shift+R) to get new builds.
