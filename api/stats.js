// GET /api/stats — zbirna statistika svih korisnika.
const { redisPipe } = require("./_lib");
const KEYS = ["unlocks", "briefs", "copies", "downloads", "archives", "refines", "templates"];

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const r = await redisPipe(KEYS.map(k => ["GET", "vps:" + k]).concat([["HGETALL", "vps:models"], ["GET", "vps:lastUse"]]));
    const out = { ok: true, byModel: {} };
    KEYS.forEach((k, i) => { out[k] = parseInt(r[i], 10) || 0; });
    const h = r[KEYS.length] || [];
    for (let i = 0; i < h.length; i += 2) out.byModel[h[i]] = parseInt(h[i + 1], 10) || 0;
    out.lastUse = r[KEYS.length + 1] || null;
    res.status(200).json(out);
  } catch (e) { res.status(200).json({ ok: false, reason: e.code || "error" }); }
};
