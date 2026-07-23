// /api/feedback — timske ocene modela (feedback petlja).
//   POST {model, rating, prev}  → beleži promenu ocene (up/mid/down) u Upstash Redis
//   GET                         → vraća agregat po modelu: {model:{up,mid,down}}
// Bez baze (Upstash) → ok:false; front-end tiho pada na lokalne ocene iz biblioteke.

const RATINGS = ["up", "mid", "down"];

function redis() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return { url, token };
}
async function cmd(r, arr) {
  const res = await fetch(r.url, {
    method: "POST",
    headers: { Authorization: "Bearer " + r.token, "Content-Type": "application/json" },
    body: JSON.stringify(arr)
  });
  return res.json();
}
async function pipe(r, cmds) {
  const res = await fetch(r.url + "/pipeline", {
    method: "POST",
    headers: { Authorization: "Bearer " + r.token, "Content-Type": "application/json" },
    body: JSON.stringify(cmds)
  });
  return res.json();
}
function slug(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24); }

module.exports = async (req, res) => {
  const r = redis();

  if (req.method === "GET") {
    if (!r) { res.status(200).json({ ok: false, reason: "no-db" }); return; }
    try {
      const data = await cmd(r, ["HGETALL", "vps:feedback"]);
      const arr = (data && data.result) || [];
      const models = {};
      for (let i = 0; i < arr.length; i += 2) {
        const parts = String(arr[i]).split(":");
        const m = parts[0], rt = parts[1];
        if (!m || RATINGS.indexOf(rt) < 0) continue;
        if (!models[m]) models[m] = { up: 0, mid: 0, down: 0 };
        models[m][rt] = parseInt(arr[i + 1], 10) || 0;
      }
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json({ ok: true, models: models });
    } catch (e) { res.status(200).json({ ok: false, reason: "error" }); }
    return;
  }

  if (req.method === "POST") {
    if (!r) { res.status(200).json({ ok: false, reason: "no-db" }); return; }
    try {
      let body = req.body;
      if (typeof body === "string") body = JSON.parse(body || "{}");
      body = body || {};
      const model = slug(body.model);
      const rating = RATINGS.indexOf(body.rating) >= 0 ? body.rating : null;
      const prev = RATINGS.indexOf(body.prev) >= 0 ? body.prev : null;
      if (!model) { res.status(400).json({ ok: false, reason: "bad-model" }); return; }
      const cmds = [];
      if (prev && prev !== rating) cmds.push(["HINCRBY", "vps:feedback", model + ":" + prev, -1]);
      if (rating && rating !== prev) cmds.push(["HINCRBY", "vps:feedback", model + ":" + rating, 1]);
      if (cmds.length) await pipe(r, cmds);
      res.status(200).json({ ok: true });
    } catch (e) { res.status(200).json({ ok: false, reason: "error" }); }
    return;
  }

  res.status(405).json({ ok: false, reason: "method" });
};
