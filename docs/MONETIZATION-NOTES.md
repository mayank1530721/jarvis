# Staying monetizable on YouTube (notes, 2026-12-11)

What YouTube says and what we do about it. Sources are YouTube's own help pages plus one compiled article (Cliptude, unverified, it says YouTube made no announcement). This is not a ruling on our channel.

## What YouTube's policy says
- "Repetitious content" was renamed **inauthentic content** (July 15, 2025). It covers content that looks template-made or feels repetitive after several videos in a row. Reviewers judge the whole channel.
- Not allowed (list not exhaustive): characters repeatedly placed in the same situation with the same outcome; templated storylines; AI content built on generic templates that looks mass-produced.
- Allowed: a series with recurring characters if each episode has a distinct storyline; AI tools themselves; the same intro/outro if the bulk differs. Realistic synthetic content must be disclosed (our stylised cartoon characters are not realistic).
- Advertiser-friendly rules: animated/fictional violence can earn ads, severe shocking injuries get limited ads, graphic game violence in the thumbnail or first 7 seconds gets none. Guns outside a controlled setting get limited ads. Realistic weapons in content made for kids get limited or no ads.
- Reported by Cliptude (unverified): story channels (AI films, animated dramas, scripted fiction, manhwa recaps) were hit hardest, mostly for "generic or repetitive" and "interchangeable stories".

## What the code now does (`jarvis-web/js/variety.js`)
- Every new episode's writer prompt gets a VARIETY block: a story shape and ending type that were not used in the last episodes, settings and openers to avoid, first-line words to avoid, and a weapon rule.
- The finished draft is checked against the last 4 episodes: weapon in the first scene, weapons in three episodes running, same opening background and camera, near-identical settings, same first words, 30%+ matching phrases. Those go back to the writer for a rewrite; milder repeats are shown as notes.
- The "Part N of M. Follow for part N+1" line is rotated (8 phrasings) and hashtags rotate, so descriptions are not identical.

## What the code cannot do
- It cannot make a story good. A varied but dull story still gets low viewer satisfaction.
- It does not check the thumbnail (no graphic violence there) or upload pace.
- It does not touch the Lacy Tokyo Shorts, which were not made by Jarvis.

## Things to do by hand
- Check YouTube Studio > Earn for the channel's real status before spending effort on this.
- Keep a human decision in every video: pick the idea, read the script, change something. Fully unreviewed pipelines are what the policy targets.
- Do not upload many episodes a day; pace matters for "mass-produced".
