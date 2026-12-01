import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

// GET ?url=https://... -> {title, description, image, site, favicon}. Server-side fetch with SSRF guards.
export function isPrivate(ip) {
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  if (isIP(ip) === 4) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  return v === '::' || v === '::1' || /^f[cd]/.test(v) || /^fe[89ab]/.test(v) || v.startsWith('ff');
}

async function safeUrl(raw) {
  const u = new URL(raw);
  if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) throw new Error('bad url');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  const ips = isIP(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address);
  if (!ips.length || ips.some(isPrivate)) throw new Error('blocked host');
  return u; // ponytail: DNS-rebinding window between lookup and fetch; pin the IP with an undici dispatcher if this ever matters
}

const meta = (html, keys) => {
  for (const k of keys) {
    const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*>`, 'i'));
    const c = m?.[0].match(/content=["']([^"']*)["']/i)?.[1];
    if (c) return c;
  }
  return null;
};
const decode = (s) => s && s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();

export default async function handler(req, res) {
  try {
    let u = await safeUrl(String(req.query?.url || ''));
    let r;
    for (let hop = 0; ; hop++) { // follow up to 3 redirects, re-checking each target
      r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(4000), headers: { 'User-Agent': 'FounderTrailBot/1.0', Accept: 'text/html' } });
      if (r.status < 300 || r.status >= 400) break;
      if (hop === 3 || !r.headers.get('location')) throw new Error('too many redirects');
      u = await safeUrl(new URL(r.headers.get('location'), u).href);
    }
    if (!r.ok) throw new Error(`upstream ${r.status}`);
    let html = '', size = 0;
    const reader = r.body.getReader(), dec = new TextDecoder();
    while (size < 512 * 1024) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length; html += dec.decode(value, { stream: true });
    }
    reader.cancel().catch(() => {});
    const abs = (x) => { try { return x ? new URL(decode(x), u).href : null; } catch { return null; } };
    const icon = html.match(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]*>/i)?.[0].match(/href=["']([^"']+)["']/i)?.[1];
    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=86400');
    res.status(200).json({
      title: decode(meta(html, ['og:title', 'twitter:title']) || html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] || null),
      description: decode(meta(html, ['og:description', 'twitter:description', 'description'])),
      image: abs(meta(html, ['og:image', 'og:image:url', 'twitter:image'])),
      site: decode(meta(html, ['og:site_name'])) || u.hostname.replace(/^www\./, ''),
      favicon: abs(icon) || `${u.origin}/favicon.ico`,
    });
  } catch (e) {
    res.setHeader('Cache-Control', 'public, s-maxage=3600');
    res.status(400).json({ error: 'Could not preview this link: ' + e.message });
  }
}

if (process.argv[1]?.endsWith('unfurl.js')) { // self-check: node api/unfurl.js
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '0.0.0.0'])
    console.assert(isPrivate(ip), 'should block', ip);
  for (const ip of ['8.8.8.8', '172.32.0.1', '2606:4700::1111']) console.assert(!isPrivate(ip), 'should allow', ip);
  const run = (url) => new Promise((ok) => handler({ query: { url } }, { setHeader() {}, status: (c) => ({ json: (j) => ok([c, j]) }) }));
  console.log(await run('http://169.254.169.254/latest/meta-data/'));
  console.log(await run('http://localhost:3000/'));
  console.log(await run('file:///etc/passwd'));
  console.log(await run('https://www.launchvault.ca/blog/postiz/'));
}
