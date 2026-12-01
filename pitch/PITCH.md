# FounderTrail: Pitch

Byline: FounderTrail. Live site: https://foundertrail-ai.vercel.app

---

## 1. The 60-second pitch (about 150 words)

**Beat 1: Hook (0-5s)**
> Search "how I hit ten K a month" and you get a hundred videos. Not one shows you the receipts.

*Stage: walk to center, no slide yet, say it straight to the judges.*

**Beat 2: Problem (5-15s)**
> If you're sixteen and want to build, that's your whole education. Shallow videos, unchecked numbers, no timeline.

*Stage: one slow step forward, count "shallow, unchecked, no timeline" on your fingers.*

**Beat 3: Product (15-32s)**
> So we built FounderTrail. Type any startup. Grok researches it live on the web and on X, because X is where founders post their real numbers. In sixty seconds you get the revenue line, a marker for every launch and price change, a fact check, and what you could copy at fifteen.

*Stage: turn to the screen, the homepage is already up, and point at the search box.*

**Beat 4: Trust (32-42s)**
> Every number is tagged Verified, Claimed or Estimate. We never say anyone lied. We say "couldn't verify," or "public numbers show this."

*Stage: back to the judges, slow down, this is the line they remember.*

**Beat 5: Traction (42-52s)**
> It's spun off LaunchVault, live today. A daily routine auto-publishes verified stories, the community chat is AI-moderated, and our verification format is open source on GitHub.

*Stage: three fingers, one per proof point. Don't rush.*

**Beat 6: Close (52-60s)**
> LaunchVault says ten minutes, not a hundred videos. FounderTrail says sixty seconds, any startup. Let me show you.

*Stage: step to the laptop and click into the search box while saying "show you".*

---

## 2. The 2-minute live demo

**Before you go on:** open https://foundertrail-ai.vercel.app in a fresh tab, zoom to 125%, and close every other tab. Run one live search beforehand so the function is warm. Live numbers change from run to run, so read what's on screen. The figures quoted below come from the Postiz sample and only match if the sample is what's showing.

**0:00 | Click the search box, type `Postiz`, click Research.**
> Postiz is a social media scheduler. Its founder posts his numbers on X, so it's a good test. I just sent the name to Grok with web search and X search turned on.

*Stage: say this as you type, then keep your hands off the keyboard.*

**0:10 | Loading screen: the steps tick down and the timer counts.**
> Right now Grok is searching X for the founder's own posts, reading the web, building a timeline, then checking every number it found. That's the work a hundred videos never do for you. Every number has to come back with a source link and a tag.

*Stage: point at each step as it lights up. Glance at the timer, don't stare at it.*

**FALLBACK (if it passes ~35 seconds, or anything errors):**
> Live research can take up to a minute. Here's one it already finished.

*Click "See a finished one" under the progress bar, or the **Postiz** chip under the search box (on the error screen, click the Postiz chip). Then carry on from 0:40 as if nothing happened.*

**0:40 | Result: the stats strip at the top.**
> Top strip: the headline numbers, each with a tag. Green means Verified, read straight from Stripe through TrustMRR. Claimed means the founder said it. Estimate means we worked it out. You always know which kind you're looking at.

*Stage: point at the tags, not the numbers.*

**0:55 | Scroll to "Why the line moved". Hover the numbered markers from left to right.**
> This is the part no video gives you. The line is revenue, and every number on it is something the founder did. Here he open-sources it and runs launch weeks on Hacker News and Product Hunt. That got him about seven hundred a month. Here he builds an n8n plugin for the people automating their posts. And here the AI agent wave hits. He already had an API and an MCP server, so he was ready when it did.

*Stage: hover each marker as you name it. Pause one beat on the flat stretch.*

> And look at this flat part. More than a year of slow growth. Nobody puts that in the thumbnail.

**1:20 | Scroll to the fact check.**
> The fact check. Look at the wording. When sources disagree on when Postiz started, it says "couldn't verify" and lists what each source says. When a case study and the founder give different March numbers, it shows both. It never says anyone lied.

*Stage: read one row out loud, word for word.*

**1:40 | Scroll to "Copy it at 15-20".**
> And this is why you're here. What a fifteen-year-old could actually do this month. "Don't pay for SEO on a brand-new site." He spent twelve thousand dollars learning that one. You can learn it from one line.

*Stage: read one item, then turn back to the judges.*

**1:55 | Scroll past the sources, back to the top.**
> Every claim links to its source. That's Postiz in sixty seconds. Type any startup you want.

*Stage: offer the laptop to the judges if the format allows it.*

---

## 3. Judge questions

**Q1. How do you stop Grok from making up numbers?**
Every number has to come back with a source link and a tag, and only Stripe-verified data like TrustMRR can be marked Verified. A founder's post is only ever Claimed. LaunchVault already runs a validator on every story before it publishes, and it's in our public repo. Running that same check on FounderTrail's live results is the next thing we build.

**Q2. Isn't a "fact check" on real founders a defamation risk?**
The only statuses we allow are "verified", "couldn't verify" and "differs". There's no "false", and the prompt forbids the word "lied". We report what public sources say, link each one, and let readers judge, the same way a reporter writes "couldn't independently confirm".

**Q3. What's the business model?**
Free to try, with the instant samples and a few live searches, and a paid plan for unlimited live research, on the same subscription as LaunchVault. Our audience is teens, so parents are the ones paying. Live search costs us real API money each time, so that's what the paid plan covers.

**Q4. Why not just ask ChatGPT?**
A chat answer gives you a paragraph with no tags, no chart and no consistent shape. FounderTrail returns the same tested structure every time: tagged stats, a dated timeline you can see, a fact check and a checklist. And Grok searches X live, which is where founders actually post their revenue screenshots.

**Q5. What's your moat? Anyone can call an API.**
Anyone can call the API. Not everyone has an open verification format, a library of validated stories on LaunchVault to check live results against, and a community of young builders already using it. The API call is the cheap part. Trust and the audience are what take time.
