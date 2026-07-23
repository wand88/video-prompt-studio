// POST /api/track — prima jedan događaj korišćenja i uvećava centralni brojač (Upstash Redis).
// Ako baza nije povezana, vraća ok:false i ništa se ne ruši — aplikacija i dalje broji lokalno.
const ALLOWED = ['unlocks', 'briefs', 'copies', 'downloads', 'archives'];

function redis() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return { url, token };
}

async function cmd(r, arr) {
  const res = await fetch(r.url, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + r.token, 'Content-Type': 'application/json' },
    body: JSON.stringify(arr)
  });
  return res.json();
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ ok: false, reason: 'method' }); return; }
  const r = redis();
  if (!r) { res.status(200).json({ ok: false, reason: 'no-db' }); return; }
  try {
    let body = req.body;
    if (typeof body === 'string') body = JSON.parse(body || '{}');
    body = body || {};
    const k = String(body.k || '');
    if (!ALLOWED.includes(k)) { res.status(400).json({ ok: false, reason: 'bad-key' }); return; }
    await cmd(r, ['INCR', 'vps:' + k]);
    if (body.model) {
      const m = String(body.model).slice(0, 40).replace(/[^\w .\-]/g, '');
      if (m) await cmd(r, ['HINCRBY', 'vps:models', m, 1]);
    }
    await cmd(r, ['SET', 'vps:lastUse', new Date().toISOString()]);
    res.status(200).json({ ok: true });
  } catch (e) {
    res.status(200).json({ ok: false, reason: 'error' });
  }
};
