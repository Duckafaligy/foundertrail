import Anthropic from '@anthropic-ai/sdk';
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

// Provider priority: ANTHROPIC_API_KEY -> Claude (live web search); xai- key -> Grok (live web + X); any other key -> NVIDIA NIM (offline).
const akey = () => process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY || '';
const xkey = () => process.env.XAI_API_KEY || process.env.NVIDIA_API_KEY || '';
export const provider = () => akey() ? 'anthropic' : xkey().startsWith('xai-') ? 'xai' : xkey() ? 'nvidia' : null;
export const isLive = () => provider() === 'anthropic' || provider() === 'xai';
export const hasKey = () => !!provider();
export const modelName = () => ({ anthropic: process.env.CLAUDE_MODEL || 'claude-opus-5', xai: process.env.XAI_MODEL || 'grok-4.7', nvidia: process.env.NIM_MODEL || 'moonshotai/kimi-k3.1-pro' })[provider()] || null;

const OFFLINE = `IMPORTANT: live web and X search are OFF for this answer. Use only the LaunchVault data given here and your own training knowledge. Mark every number that does not come from LaunchVault as "Estimate" or "Couldn't verify" and say it is from memory, not checked live. Do not output any URL except launchvault.ca URLs given here; leave links empty. If you write a "reply", it must say in one short sentence that this answer uses LaunchVault data and model knowledge, not live search.`;

const parseJson = (text) => JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
let claude;

// Claude: web search + fetch, server-side fallback on refusal, pause_turn resume. Returns the JSON and every URL Claude actually saw.
async function askClaude(msgs) {
  claude ??= new Anthropic({ apiKey: akey() });
  const model = modelName();
  const system = msgs.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  const messages = msgs.filter((m) => m.role !== 'system');
  const seen = new Map();
  let msg;
  for (let turn = 0; turn < 4; turn++) {
    msg = await claude.beta.messages.stream({
      model,
      max_tokens: 16000,
      // Haiku has no server-side refusal fallback; every other current model does.
      ...(model.includes('haiku') ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }),
      output_config: { effort: process.env.CLAUDE_EFFORT || 'medium' },
      system,
      messages,
      tools: [
        { type: 'web_search_20260209', name: 'web_search', max_uses: Number(process.env.SEARCH_USES) || 3 },
        { type: 'web_fetch_20260209', name: 'web_fetch', max_uses: Number(process.env.FETCH_USES) || 1 },
      ],
    }).finalMessage();
    for (const b of msg.content) {
      if (b.type === 'web_search_tool_result' && Array.isArray(b.content))
        for (const r of b.content) if (r.url) seen.set(r.url, r.title || '');
      if (b.type === 'text') for (const c of b.citations || []) if (c.url) seen.set(c.url, c.title || '');
    }
    if (msg.stop_reason !== 'pause_turn') break;
    messages.push({ role: 'assistant', content: msg.content }); // resume the server-side search loop
  }
  if (msg.stop_reason === 'refusal') throw new Error('Claude declined this question.');
  // The JSON answer is the text after the last search/fetch step (earlier text is narration between searches).
  const lastTool = msg.content.findLastIndex((b) => b.type.endsWith('tool_result') || b.type === 'server_tool_use');
  const after = msg.content.slice(lastTool + 1).filter((b) => b.type === 'text').map((b) => b.text).join('');
  const text = after.includes('{') ? after : msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  return { out: parseJson(text), seen };
}

// input: prompt string or [{role, content}] (a 'system' entry is allowed). Returns { out, seen: Map<url,title> }.
export async function grok(input) {
  if (!hasKey()) throw new Error('No AI key is set.');
  let msgs = typeof input === 'string' ? [{ role: 'user', content: input }] : input;
  if (provider() === 'anthropic') return askClaude(msgs);
  let r, text;
  if (provider() === 'xai') {
    r = await fetch('https://api.x.ai/v1/responses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${xkey()}` },
      body: JSON.stringify({ model: modelName(), input: msgs, tools: [{ type: 'web_search' }, { type: 'x_search' }] }),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data?.error?.message || data?.error || `Grok error ${r.status}`);
    text = data.output_text ?? (data.output || []).filter((o) => o.type === 'message')
      .flatMap((o) => o.content || []).map((c) => c.text || '').join('');
  } else {
    msgs = [{ role: 'system', content: OFFLINE }, ...msgs];
    r = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${xkey()}` },
      body: JSON.stringify({ model: modelName(), messages: msgs, max_tokens: 4096, temperature: 0.3 }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data?.detail || data?.error?.message || data?.error || `NVIDIA error ${r.status}`);
    text = (data.choices?.[0]?.message?.content || '').replace(/^[\s\S]*<\/think>/, '');
  }
  return { out: parseJson(text), seen: null }; // ponytail: Grok/NIM URLs aren't provable; only Claude returns a seen-URL set
}

// Keep only URLs the model actually saw (Claude) or launchvault.ca (always real). seen=null on Grok keeps everything.
export const provable = (url, seen) => /^https:\/\/www\.launchvault\.ca\//.test(url || '') || (seen ? seen.has(url) || seen.has(String(url).replace(/\/$/, '')) || seen.has(url + '/') : isLive());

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
