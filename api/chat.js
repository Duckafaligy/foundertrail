import { grok, hasKey, isLive, llmsTxt, parseStories, findKnown } from './_lib.js';
import { PROMPT, groundLine } from './breakdown.js';

// POST {messages:[{role,content}]} -> {reply, breakdown?}. Grok with live web + X search; follow-ups keep context.
const SYSTEM = `You are FounderTrail, a chat assistant that explains how real startups and businesses grew, for young builders (15-20). Use web search and X search for current facts. Be short, plain and concrete (markdown-lite: short paragraphs, "-" bullets, **bold**). Founder posts are "claimed"; only Stripe/TrustMRR-verified numbers are "verified". Never say anyone lied; say "couldn't verify" or "public numbers show X". Cite sources inline as links.

Return ONLY a JSON object: {"reply": string, "breakdown": object|null, "lesson_slugs": [string], "links": [{"url": string, "kind": "video"|"social"|"article"|"site", "title": string, "note": string}]}.
"lesson_slugs": 1-2 slugs from the LaunchVault story list below whose growth pattern relates to the question (e.g. giving a product away free, riding a trend, changing who you sell to). Only slugs from the list.
"links": up to 6 links about the company asked about, found in your web/X search results this turn: YouTube interviews or videos about it, its official socials (X, LinkedIn, Instagram, TikTok, YouTube channel), its official site, and good articles. Only exact URLs you saw in search results. Never guess or build a URL; if unsure, leave it out. Empty array for general questions.
Set "breakdown" ONLY when the latest message asks about a specific company you have not already broken down in this chat; otherwise null. When set, it must follow exactly the format described here:
`;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const msgs = Array.isArray(req.body?.messages) ? req.body.messages.slice(-20) : [];
  const clean = msgs
    .filter((m) => (m?.role === 'user' || m?.role === 'assistant') && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
  if (!clean.length || clean.at(-1).role !== 'user') return res.status(400).json({ error: 'Send messages ending with a user message.' });
  if (!hasKey()) return res.status(500).json({ error: 'No AI key is set.' });

  try {
    const stories = parseStories(await llmsTxt().catch(() => ''));
    // Latest message first; fall back to the whole chat so follow-ups ("what about their pricing?") stay grounded.
    const known = findKnown(stories, clean.at(-1).content) || findKnown(stories, clean.map((m) => m.content).join(' '));
    const list = '\n\nLaunchVault stories (slug: headline):\n' + stories.map((x) => `${x.slug}: ${x.headline}`).join('\n');
    const system = SYSTEM + PROMPT('(the company in the latest message)') + groundLine(known) + list;
    const out = await grok([{ role: 'system', content: system }, ...clean]);
    // Lessons are built from llms.txt, so their URLs are always real: the matched story first, then Grok's related picks.
    const slugs = [...new Set([known?.slug, ...(Array.isArray(out.lesson_slugs) ? out.lesson_slugs : [])].filter(Boolean))];
    const lessons = slugs.map((sl) => stories.find((x) => x.slug === sl)).filter(Boolean).slice(0, 3)
      .map((x) => ({ title: x.headline, url: x.blogUrl, summary: `${x.summary} ${x.metric_label}: ${x.mrr_display} (${x.verdict_label}, ${x.date}).` }));
    // ponytail: links are trusted from Grok's search; the frontend's /api/unfurl call is the liveness check (hide cards that fail).
    const links = (isLive() && Array.isArray(out.links) ? out.links : []).filter((l) => /^https?:\/\/[^\s]+$/.test(l?.url || '') && ['video', 'social', 'article', 'site'].includes(l.kind))
      .slice(0, 6).map(({ url, kind, title, note }) => ({ url, kind, title: String(title || ''), note: String(note || '') }));
    const breakdown = out.breakdown || undefined;
    if (breakdown && !isLive() && Array.isArray(breakdown.sources)) // offline: only keep sources we know are real
      breakdown.sources = breakdown.sources.filter((x) => /^https:\/\/www\.launchvault\.ca\//.test(x?.url || ''));
    return res.status(200).json({ reply: String(out.reply || ''), breakdown, lessons, links, live: isLive() });
  } catch (e) {
    return res.status(502).json({ error: 'Chat failed: ' + e.message });
  }
}
