// /api/feedback — timske ocene modela; iz njih preporuka modela „uči".
//   GET  → {models:{kljuc:{up,mid,down}}}
//   POST {model, rating, prev} → beleži promenu ocene
const { guard, jsonBody, redisPipe } = require("./_lib");
const RATINGS = ["up", "mid", "down"];

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method === "GET") {
      const [arr] = await redisPipe([["HGETALL", "vps:feedback"]]);
      const models = {};
      for (let i = 0; i < (arr || []).length; i += 2) {
        const [m, rt] = String(arr[i]).split(":");
        if (!m || !RATINGS.includes(rt)) continue;
        (models[m] = models[m] || { up: 0, mid: 0, down: 0 })[rt] = Math.max(0, parseInt(arr[i + 1], 10) || 0);
      }
      res.status(200).json({ ok: true, models }); return;
    }
    if (req.method !== "POST") { res.status(405).json({ ok: false, reason: "method" }); return; }
    if (!guard(req, res, 40)) return;
    const b = jsonBody(req);
    const model = String(b.model || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24);
    const rating = RATINGS.includes(b.rating) ? b.rating : null, prev = RATINGS.includes(b.prev) ? b.prev : null;
    if (!model) { res.status(400).json({ ok: false, reason: "bad-model" }); return; }
    const cmds = [];
    if (prev && prev !== rating) cmds.push(["HINCRBY", "vps:feedback", model + ":" + prev, -1]);
    if (rating && rating !== prev) cmds.push(["HINCRBY", "vps:feedback", model + ":" + rating, 1]);
    if (cmds.length) await redisPipe(cmds);
    res.status(200).json({ ok: true });
  } catch (e) { res.status(200).json({ ok: false, reason: e.code || "error" }); }
};
