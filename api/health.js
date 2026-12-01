export default function handler(req, res) {
  res.status(200).json({ ok: true, hasXaiKey: !!process.env.XAI_API_KEY, model: process.env.XAI_MODEL || 'grok-4.7' });
}
