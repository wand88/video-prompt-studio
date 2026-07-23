// GET /api/stats — vraća ukupnu (centralnu) statistiku svih korisnika iz Upstash Redis-a.
function redis() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return { url, token };
}

module.exports = async (req, res) => {
  const r = redis();
  if (!r) { res.status(200).json({ ok: false, reason: 'no-db' }); return; }
  try {
    const keys = ['unlocks', 'briefs', 'copies', 'downloads', 'archives'];
    const pipe = keys.map(k => ['GET', 'vps:' + k]);
    pipe.push(['HGETALL', 'vps:models']);
    pipe.push(['GET', 'vps:lastUse']);
    const resp = await fetch(r.url + '/pipeline', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + r.token, 'Content-Type': 'application/json' },
      body: JSON.stringify(pipe)
    });
    const arr = await resp.json();
    const out = { ok: true };
    keys.forEach((k, i) => { out[k] = parseInt((arr[i] && arr[i].result) || 0, 10) || 0; });
    const h = (arr[keys.length] && arr[keys.length].result) || [];
    const models = {};
    for (let i = 0; i < h.length; i += 2) models[h[i]] = parseInt(h[i + 1], 10) || 0;
    out.byModel = models;
    out.lastUse = (arr[keys.length + 1] && arr[keys.length + 1].result) || null;
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(out);
  } catch (e) {
    res.status(200).json({ ok: false, reason: 'error' });
  }
};
