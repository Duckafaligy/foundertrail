# FounderTrail

**Type any startup's name. Grok researches it live, and in about a minute you get the real story with the numbers labelled.**

By FounderTrail · Live: https://foundertrail-ai.vercel.app · Code: github.com/Duckafaligy/foundertrail

---

## Inspiration

Young builders learn how others succeeded from hundreds of shallow videos full of unchecked claims. We wanted one deep, sourced breakdown per company, with every number labelled: **"Every success story, researched for you. 10 minutes instead of 100 videos."**

## What it does

You type a startup's name. Grok searches the web and X live, and in about 60 seconds FounderTrail shows a LaunchVault-style breakdown:

- **Stats strip.** 3 to 5 headline numbers, each tagged **Verified** (Stripe- or TrustMRR-verified, or audited), **Claimed** (founder posts) or **Estimate**.
- **"Why the line moved."** A timeline chart of 5 to 10 dated events, with numbered markers for launches, pricing changes and pivots.
- **Key moves.** The 2 to 4 decisions that mattered.
- **Fact check.** Claims compared with public evidence. The wording is always "couldn't verify" or "public numbers show X", never "lied".
- **"Copy it at 15-20."** 4 to 6 steps a teenager could actually do this month.
- **Sources.** Every number links back to where it came from.

Built-in samples (Postiz, Codédex, Rezi) load instantly.

## How we built it

- Plain HTML, CSS and JavaScript on the front end. No framework and no build step.
- One Vercel serverless function, `api/breakdown.js`. It takes `{company}` and calls the **xAI Responses API** with the built-in **`web_search`** and **`x_search`** tools.
- The prompt asks for one strict JSON schema (stats, timeline, moves, fact_check, copy_it, sources) plus the labelling and wording rules; the page draws the result, chart included.
- The API key stays on the server; input is capped at 80 characters, and Grok errors come back as clear messages.

## Why Grok

Founders post their real numbers on X: MRR screenshots, launch threads, pricing changes. Grok's `x_search` reads those posts live, next to `web_search` for everything else, in one API call. X is a first-class source for Grok, and for a product about "how did they actually grow?", that is where the answer is.

## Challenges

- **Honesty at speed.** A live model blends claimed and verified numbers. The prompt fixes it: "verified" only for Stripe/TrustMRR-verified or audited numbers, founder posts are "claimed", every number needs a source.
- **Defamation-safe wording.** The fact check never says anyone lied; it says "couldn't verify" or "public numbers show X".
- **Clean JSON from a tool-using model.** Search-backed replies can arrive wrapped in text, so the function keeps only the JSON object.
- **Data terms.** Some traffic-data providers forbid republishing their numbers, so we leave them out.

## Accomplishments

- A live research product, deployed and working, built during the event.
- Every number carries a label and a source.
- A teen-sized action plan on every breakdown, not just a history lesson.

## What we learned

- Built-in search tools turn a model into a researcher in one request.
- A strict schema with rules in the prompt mattered more than prompt cleverness.
- "Verified vs claimed" is a feature: a page that admits what it couldn't check earns more trust.

## Market

Teens and early-20s builders who want to learn from founders who did it, the audience LaunchVault's research already chose. We favour copyable stories (solo, low cost, started young), and every breakdown ends with what you could do at 15 to 20. Parents often pay; not for under-13s.

## Business model

- **Free:** 5 breakdowns a month. This mirrors LaunchVault's free plan of 5 lessons a month.
- **Pro (~$9-15/month):** unlimited breakdowns and saved trails.
- **B2B:** seats for school entrepreneurship clubs and incubators.

## Traction (prior work by the same team: LaunchVault)

- **launchvault.ca** is live. A full site and dashboard redesign went to the root on 2026-11-24.
- A daily cloud routine drafts founder stories and publishes them once validation and a blog audit pass; an hourly publisher releases them on schedule, and each becomes a public blog post.
- A free plan (5 lessons a month) and a student account tied to a verified school email are in place.
- The site is pre-public-launch (noindex), so we have no user numbers to report yet.

## What's next

- Save and share trails (Pro).
- Feed FounderTrail breakdowns into LaunchVault's story pipeline, with a human check before anything is published.
- Add more verified sources (TrustMRR, Wayback pricing then and now, GitHub star history).
- Pilot with a school entrepreneurship club.

## Built with

- HTML, CSS, JavaScript
- Vercel (serverless functions, hosting)
- xAI Grok API (Responses API, `web_search`, `x_search`)
- Claude Code

## AI-use disclosure

Claude Code was used to write the code and this write-up. Grok (xAI) powers the live research behind every breakdown.

## Prior-work disclosure

LaunchVault (launchvault.ca), including its breakdown format, existed before this event. FounderTrail's live Grok research, its API function and its page were built during the hackathon.
