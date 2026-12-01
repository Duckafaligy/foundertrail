import { grok, hasKey, isLive, provable, llmsTxt, parseStories, findKnown } from './_lib.js';
// POST {company} -> LaunchVault-style breakdown, researched live by Grok (web + X search).
export const PROMPT = (company) => `The user asked about: "${company}". Work out which startup or company they mean, then research it using web search and X search. Focus on founder posts on X with real numbers (MRR, users, revenue), TrustMRR / Stripe-verified pages, launches, pricing changes and pivots.

Return ONLY a JSON object, no markdown, matching exactly:
{"company":string,"url":string,"one_liner":string,
"stats":[{"label":string,"value":string,"kind":"verified"|"claimed"|"estimate","evidence":"Verified"|"Live"|"Wayback"|"Claimed"|"Sources differ"|"Couldn't verify"|"Estimate","source":string}],
"timeline":[{"date":"YYYY-MM","event":string,"metric":number|null,"metric_label":string|null}],
"moves":[{"title":string,"detail":string}],
"fact_check":[{"claim":string,"finding":string,"status":"verified"|"couldn't verify"|"differs"}],
"copy_it":[string],
"sources":[{"title":string,"url":string}]}

Rules: 3-5 stats, 5-10 timeline events in date order (use one consistent metric_label such as "MRR (USD)" wherever a number is known), 2-4 moves, 2-4 fact checks, 4-6 copy_it steps a 15-20 year old could do this month. "verified" only for Stripe/TrustMRR-verified or audited numbers; founder posts are "claimed". Never say anyone lied; say "couldn't verify" or "public numbers show X". Every number needs a source in sources.`;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const company = String(req.body?.company ?? '').trim();
  if (!company || company.length > 500) return res.status(400).json({ error: 'Send a startup name or question (max 500 chars).' });
  if (!hasKey()) return res.status(500).json({ error: 'No AI key is set.' });

  try {
    // Ground in LaunchVault's own verified numbers when we already covered this company.
    const known = findKnown(parseStories(await llmsTxt().catch(() => '')), company);
    const ground = groundLine(known);
    const { out, seen } = await grok(PROMPT(company) + ground);
    if (Array.isArray(out.sources)) out.sources = out.sources.filter((x) => provable(x?.url, seen));
    return res.status(200).json({ ...out, live: isLive() });
  } catch (e) {
    return res.status(502).json({ error: 'Research failed: ' + e.message });
  }
}

export const groundLine = (known) => known ? `

LaunchVault already checked this company: ${known.metric_label}: ${known.mrr_display} (${known.verdict_label}, ${known.date}), source ${known.blogUrl}. Use this as the headline stat and include it in sources.` : '';
