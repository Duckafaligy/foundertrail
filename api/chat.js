import { grok, llmsTxt, parseStories, findKnown } from './_lib.js';
import { PROMPT, groundLine } from './breakdown.js';

// POST {messages:[{role,content}]} -> {reply, breakdown?}. Grok with live web + X search; follow-ups keep context.
const SYSTEM = `You are FounderTrail, a chat assistant that explains how real startups and businesses grew, for young builders (15-20). Use web search and X search for current facts. Be short, plain and concrete (markdown-lite: short paragraphs, "-" bullets, **bold**). Founder posts are "claimed"; only Stripe/TrustMRR-verified numbers are "verified". Never say anyone lied; say "couldn't verify" or "public numbers show X". Cite sources inline as links.

Return ONLY a JSON object: {"reply": string, "breakdown": object|null}.
Set "breakdown" ONLY when the latest message asks about a specific company you have not already broken down in this chat; otherwise null. When set, it must follow exactly the format described here:
`;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const msgs = Array.isArray(req.body?.messages) ? req.body.messages.slice(-20) : [];
  const clean = msgs
    .filter((m) => (m?.role === 'user' || m?.role === 'assistant') && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
  if (!clean.length || clean.at(-1).role !== 'user') return res.status(400).json({ error: 'Send messages ending with a user message.' });
  if (!process.env.XAI_API_KEY) return res.status(500).json({ error: 'XAI_API_KEY is not set.' });

  try {
    const known = findKnown(parseStories(await llmsTxt().catch(() => '')), clean.map((m) => m.content).join(' '));
    const system = SYSTEM + PROMPT('(the company in the latest message)') + groundLine(known);
    const out = await grok([{ role: 'system', content: system }, ...clean]);
    return res.status(200).json({ reply: String(out.reply || ''), breakdown: out.breakdown || undefined });
  } catch (e) {
    return res.status(502).json({ error: 'Chat failed: ' + e.message });
  }
}
