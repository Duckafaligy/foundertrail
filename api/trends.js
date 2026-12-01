import { grok, provable } from './_lib.js';
// GET -> 3 startup revenue claims trending on X right now (live x_search).
export default async function handler(req, res) {
  try {
    const { out, seen } = await grok(`Use X search to find 3 indie/startup founders posting revenue or MRR claims on X in the last 7 days that are getting attention. Return ONLY JSON: {"trends":[{"company":string,"headline":string,"claimed_metric":string,"source_url":string}]}. source_url must be the real X post URL.`);
    res.status(200).json({ ok: true, trends: (out.trends || []).filter((t) => provable(t?.source_url, seen)).slice(0, 3) });
  } catch (e) { res.status(502).json({ ok: false, error: e.message }); }
}
