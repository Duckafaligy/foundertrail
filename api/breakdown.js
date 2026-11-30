// POST {company} -> LaunchVault-style breakdown, researched live by Grok (web + X search).
const PROMPT = (company) => `Research the startup "${company}" using web search and X search. Focus on founder posts on X with real numbers (MRR, users, revenue), TrustMRR / Stripe-verified pages, launches, pricing changes and pivots.

Return ONLY a JSON object, no markdown, matching exactly:
{"company":string,"url":string,"one_liner":string,
"stats":[{"label":string,"value":string,"kind":"verified"|"claimed"|"estimate","source":string}],
"timeline":[{"date":"YYYY-MM","event":string,"metric":number|null,"metric_label":string|null}],
"moves":[{"title":string,"detail":string}],
"fact_check":[{"claim":string,"finding":string,"status":"verified"|"couldn't verify"|"differs"}],
"copy_it":[string],
"sources":[{"title":string,"url":string}]}

Rules: 3-5 stats, 5-10 timeline events in date order (use one consistent metric_label such as "MRR (USD)" wherever a number is known), 2-4 moves, 2-4 fact checks, 4-6 copy_it steps a 15-20 year old could do this month. "verified" only for Stripe/TrustMRR-verified or audited numbers; founder posts are "claimed". Never say anyone lied; say "couldn't verify" or "public numbers show X". Every number needs a source in sources.`;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const company = String(req.body?.company ?? '').trim();
  if (!company || company.length > 80) return res.status(400).json({ error: 'Send a startup name (max 80 chars).' });
  if (!process.env.XAI_API_KEY) return res.status(500).json({ error: 'XAI_API_KEY is not set.' });

  try {
    const r = await fetch('https://api.x.ai/v1/responses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.XAI_API_KEY}` },
      body: JSON.stringify({
        model: process.env.XAI_MODEL || 'grok-4.7',
        input: [{ role: 'user', content: PROMPT(company) }],
        tools: [{ type: 'web_search' }, { type: 'x_search' }],
      }),
    });
    const data = await r.json();
    if (!r.ok) return res.status(502).json({ error: data?.error?.message || data?.error || `Grok error ${r.status}` });
    const text = data.output_text ?? (data.output || [])
      .filter((o) => o.type === 'message').flatMap((o) => o.content || [])
      .map((c) => c.text || '').join('');
    const json = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    return res.status(200).json(json);
  } catch (e) {
    return res.status(502).json({ error: 'Research failed: ' + e.message });
  }
}
