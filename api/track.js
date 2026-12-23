// POST /api/track — beleži jedan događaj korišćenja u centralnu bazu (bez sadržaja brifa).
const { guard, jsonBody, redisPipe } = require("./_lib");
const ALLOWED = ["unlocks", "briefs", "copies", "downloads", "archives", "refines", "templates"];

module.exports = async (req, res) => {
  if (req.method !== "POST") { res.status(405).json({ ok: false, reason: "method" }); return; }
  if (!guard(req, res, 60)) return;
  const b = jsonBody(req), k = String(b.k || "");
  if (!ALLOWED.includes(k)) { res.status(400).json({ ok: false, reason: "bad-key" }); return; }
  const cmds = [["INCR", "vps:" + k], ["SET", "vps:lastUse", new Date().toISOString()]];
  const m = String(b.model || "").slice(0, 40).replace(/[^\w .\-/]/g, "");
  if (m) cmds.push(["HINCRBY", "vps:models", m, 1]);
  try { await redisPipe(cmds); res.status(200).json({ ok: true }); }
  catch (e) { res.status(200).json({ ok: false, reason: e.code || "error" }); }
};
