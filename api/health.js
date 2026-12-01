import { hasKey, isLive } from './_lib.js';
export default function handler(req, res) {
  res.status(200).json({ ok: true, hasKey: hasKey(), live: isLive(), provider: isLive() ? 'xai' : hasKey() ? 'nvidia' : null,
    model: isLive() ? process.env.XAI_MODEL || 'grok-4.7' : process.env.NIM_MODEL || 'moonshotai/kimi-k3.1-pro' });
}
