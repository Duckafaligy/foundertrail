import { llmsTxt, parseStories } from './_lib.js';
// GET -> LaunchVault's verified stories, for the "already researched" strip.
export default async function handler(req, res) {
  try { res.status(200).json({ ok: true, stories: parseStories(await llmsTxt()) }); }
  catch (e) { res.status(502).json({ ok: false, error: e.message }); }
}
