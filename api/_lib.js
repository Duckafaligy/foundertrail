// Shared: LaunchVault's verified stories (llms.txt) + one Grok call.
let cache = { at: 0, text: '' };
export async function llmsTxt() {
  if (Date.now() - cache.at < 5 * 60e3 && cache.text) return cache.text; // ponytail: per-instance 5-min cache
  const r = await fetch('https://www.launchvault.ca/llms.txt');
  cache = { at: Date.now(), text: r.ok ? await r.text() : cache.text };
  return cache.text;
}

// "- [Title](https://www.launchvault.ca/blog/slug/): summary. MRR: $X (Verified, Nov 30 2026)."
export function parseStories(text) {
  const section = text.split('## Breakdowns')[1]?.split('\n## ')[0] || '';
  return [...section.matchAll(/^- \[(.+?)\]\((https:\/\/www\.launchvault\.ca\/blog\/([^/]+)\/)\): (.*)$/gm)].map(([, headline, blogUrl, slug, rest]) => {
    const m = rest.match(/^(.*?)\s*((?:MRR|Revenue)[^:]*): (\$[\d,]+) \(([^,]+), ([^)]+)\)\.?$/);
    return {
      slug, headline, blogUrl, appUrl: `https://www.launchvault.ca/app/story/${slug}/`,
      company: headline.split(/[:\s]/)[0].replace(/[^\p{L}\p{N}]+$/u, ''),
      summary: m ? m[1] : rest, metric_label: m?.[2] ?? null, mrr_display: m?.[3] ?? null,
      verdict_label: m?.[4] ?? null, date: m?.[5] ?? null,
    };
  });
}

export async function grok(input) { // input: prompt string or [{role, content}]
  if (!process.env.XAI_API_KEY) throw new Error('XAI_API_KEY is not set.');
  const r = await fetch('https://api.x.ai/v1/responses', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.XAI_API_KEY}` },
    body: JSON.stringify({
      model: process.env.XAI_MODEL || 'grok-4.7',
      input: typeof input === 'string' ? [{ role: 'user', content: input }] : input,
      tools: [{ type: 'web_search' }, { type: 'x_search' }],
    }),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data?.error?.message || data?.error || `Grok error ${r.status}`);
  const text = data.output_text ?? (data.output || []).filter((o) => o.type === 'message')
    .flatMap((o) => o.content || []).map((c) => c.text || '').join('');
  return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
}

// Story LaunchVault already checked that the text mentions, if any.
export function findKnown(stories, text) {
  const t = text.toLowerCase();
  return stories.find((x) => t.includes(x.company.toLowerCase()) || t.includes(x.slug.replace(/-/g, ' ')));
}

if (process.argv[1]?.endsWith('_lib.js')) { // self-check: node api/_lib.js
  const s = parseStories(await llmsTxt());
  const p = s.find((x) => x.slug === 'postiz');
  console.assert(s.length >= 10 && p.company === 'Postiz' && p.mrr_display && p.verdict_label === 'Verified', 'parse failed', p);
  console.assert(findKnown(s, 'how did postiz grow?')?.slug === 'postiz' && !findKnown(s, 'tell me about stripe'), 'findKnown failed');
  console.log(s.length, 'stories ok');
}
