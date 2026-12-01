import { hasKey, isLive, provider, modelName } from './_lib.js';
export default function handler(req, res) {
  res.status(200).json({ ok: true, hasKey: hasKey(), live: isLive(), provider: provider(), model: modelName() });
}
