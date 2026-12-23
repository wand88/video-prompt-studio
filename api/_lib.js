// Zajednički kod za sve /api funkcije. Fajlovi sa "_" na početku na Vercelu NISU javne rute.

/* ---------- Dozvoljene vrednosti (moraju se poklapati sa D u index.html) ---------- */
const V = {
  goal: ["Brend awareness", "Lansiranje proizvoda", "Edukativni reel", "Kinematografska scena", "Promo događaja", "Explainer"],
  platform: ["LinkedIn", "TikTok", "Instagram Reels", "YouTube", "Web sajt", "Konferencijski ekran"],
  aspect: ["16:9", "9:16", "1:1", "4:5", "21:9"],
  duration: ["4", "6", "8", "10", "15", "20", "30"],
  inputType: ["Text-to-video", "Image-to-video", "Video-to-video", "Multimodal"],
  dataClass: ["Public", "Internal", "Confidential", "Restricted"],
  shot: ["extreme wide shot", "wide shot", "medium shot", "close-up", "extreme close-up", "two-shot", "over-the-shoulder shot", "POV shot", "aerial drone shot", "top-down shot"],
  angle: ["eye-level", "low angle", "high angle", "top-down angle", "Dutch angle", "side profile", "back shot", "three-quarter angle"],
  move: ["static locked-off camera, no movement", "slow dolly-in toward the subject", "camera slowly pulls back to reveal the full scene", "tracking shot following the subject from the side", "slow pan from left to right", "camera tilts upward from hands to face", "crane shot rising above the subject", "camera orbits 180 degrees around the product", "subtle handheld documentary camera movement", "smooth steadicam movement through the space", "aerial drone shot descending toward the building", "fast whip pan transition into the next scene", "rack focus from the foreground object to the person in the background"],
  lens: ["14mm ultra-wide lens", "24mm wide-angle lens", "35mm lens", "50mm lens", "85mm portrait lens", "100mm macro lens", "telephoto lens"],
  focus: ["shallow depth of field", "deep focus", "rack focus", "soft focus"],
  lighting: ["warm golden hour sunlight", "cool blue hour city light", "large softbox lighting, clean commercial look", "strong rim light separating the subject from the background", "neon magenta and cyan reflections", "warm practical lamps visible in the background", "visible beams of light through haze", "cold fluorescent office lighting", "soft flickering candlelight", "subtle moonlit atmosphere"],
  style: ["clean premium corporate look, neutral colors, polished lighting", "luxury commercial aesthetic, glossy reflections, elegant contrast", "futuristic tech aesthetic, glass, holographic reflections, cool blue tones", "natural documentary realism, handheld subtle camera, available light", "photorealistic cinematic realism, 24fps, natural skin tones", "shot on 35mm film, subtle grain, halation, organic contrast", "neon cyberpunk palette, rain reflections, dense atmosphere", "minimal composition, negative space, soft neutral palette", "high-fashion editorial look, stylized poses, dramatic lighting", "authentic handheld phone video, natural imperfections, social-first style"],
  palette: ["warm amber", "cool blue", "teal-orange", "pastel", "monochrome", "navy, silver and soft blue"],
  mood: ["energetic and dynamic", "calm and elegant", "warm and emotional", "serious and professional", "dramatic and cinematic", "bright and optimistic"],
  texture: ["film grain", "glossy", "matte", "hyperreal", "clean digital"],
  transition: ["cut", "match cut", "whip pan", "cross dissolve", "fade to black", "smash cut", "seamless morph", "first-frame to last-frame transition", "motion blur transition", "object wipe"],
  dialogLang: ["srpski", "engleski", "nemački", "hrvatski", "makedonski"],
  resolution: ["720p", "1080p", "4K"]
};
const TEXT = ["audience", "message", "scene", "subject", "action", "ambient", "sfx", "music", "dialogue", "startFrame", "endFrame"];

/* ---------- Gemini ---------- */
// Google redovno gasi starije modele (2.0 i 2.5 Flash su ugašeni tokom 2026), zato lanac:
// 404 (ugašen), 429 (nema kvote), 5xx (gužva) i istek vremena prelaze na sledeći model.
// "latest" alias je na kraju kao osiguranje da alat preživi i gašenje svih navedenih imena.
const CHAIN = [process.env.ANALYZE_MODEL, "gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-latest"]
  .filter((m, i, a) => m && a.indexOf(m) === i);

function geminiKey() {
  // Prihvata i ime upisano malim slovima — česta greška pri unosu u Vercel.
  return (process.env.GEMINI_API_KEY || process.env.gemini_api_key || process.env.GOOGLE_API_KEY || "").trim();
}

async function callOne(key, model, body, signal) {
  try {
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", {
      method: "POST", signal,
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(body)
    });
    const j = await r.json().catch(() => null);
    if (r.ok) return { ok: true, status: 200, data: j, model };
    return { ok: false, status: r.status, detail: (j && j.error && j.error.message) || "", model };
  } catch (e) {
    const cut = e && e.name === "AbortError";
    return { ok: false, status: cut ? 504 : 0, detail: cut ? "timeout" : "network", model };
  }
}

const cooldown = new Map();               // model → do kada ide na kraj reda (upravo je zakazao)
const HEDGE_MS = 7000;                    // posle koliko čekanja paralelno kreće sledeći model

// body može biti objekat ili lista objekata (od najstrožeg ka najjednostavnijem);
// na 400 (model ne podržava neko podešavanje) proba se sledeća, jednostavnija varijanta.
// Sledeći model kreće kad prethodni padne ILI kad predugo ćuti; prvi uspešan odgovor pobeđuje.
function callGemini(key, bodies, budgetMs) {
  const variants = Array.isArray(bodies) ? bodies : [bodies];
  const now = Date.now(), hot = m => (cooldown.get(m) || 0) > now;
  const queue = CHAIN.filter(m => !hot(m)).concat(CHAIN.filter(hot));
  const ctl = new AbortController(), tried = [];
  return new Promise(resolve => {
    let next = 0, active = 0, last = null, done = false, hedge;
    const finish = out => {
      if (done) return; done = true; clearTimeout(hedge); clearTimeout(limit);
      resolve(Object.assign(out, { tried: tried.slice() })); ctl.abort();
    };
    const limit = setTimeout(() => finish(last && last.status !== 504 ? last : { ok: false, status: 504, detail: "timeout" }), budgetMs || 50000);
    const start = async () => {
      if (done || next >= queue.length) return;
      const model = queue[next++]; active++;
      clearTimeout(hedge); hedge = setTimeout(start, HEDGE_MS);
      let out;
      for (const v of variants) { out = await callOne(key, model, v, ctl.signal); if (done || out.ok || out.status !== 400) break; }
      active--; if (done) return;
      tried.push(model + ":" + (out.ok ? "ok" : out.status));
      if (out.ok) { queue.slice(0, queue.indexOf(model)).forEach(m => cooldown.set(m, Date.now() + 300000)); cooldown.delete(model); return finish(out); }
      last = out;
      if (out.status === 401 || out.status === 403 || (out.status === 400 && /api key/i.test(out.detail))) return finish(out); // ključ odbijen
      if (next < queue.length) start(); else if (!active) finish(last);
    };
    start();
  });
}

function geminiText(data) {
  const c = data && data.candidates && data.candidates[0];
  const parts = (c && c.content && c.content.parts) || [];
  return parts.filter(p => p && !p.thought && typeof p.text === "string").map(p => p.text).join("").trim();
}

/* ---------- Čišćenje AI odgovora ---------- */
const str = (x, n) => (typeof x === "string" ? x : "").replace(/\s+/g, " ").trim().slice(0, n || 900);
function pick(list, x) {
  const s = String(x == null ? "" : x).trim();
  if (list.includes(s)) return s;
  const l = s.toLowerCase();
  return list.find(o => o.toLowerCase() === l) || (l.length > 3 && list.find(o => o.toLowerCase().includes(l) || l.includes(o.toLowerCase()))) || "";
}
function cleanPlan(p) {
  if (!p || typeof p !== "object") return null;
  const o = {};
  Object.keys(V).forEach(k => { o[k] = pick(V[k], p[k]); });
  TEXT.forEach(k => { o[k] = str(p[k]); });
  if (/^(—|-|none|n\/a|nema)$/i.test(o.dialogue)) o.dialogue = "";
  o.lipsync = !!p.lipsync && !!o.dialogue;
  const d = parseInt(o.duration, 10) || 8;
  o.duration = d;
  let shots = (Array.isArray(p.shots) ? p.shots : []).slice(0, 8).map(s => ({
    start: Math.max(0, Math.round(Number(s && s.start) || 0)), end: Math.round(Number(s && s.end) || 0),
    action: str(s && s.action, 500), shot: pick(V.shot, s && s.shot), move: pick(V.move, s && s.move), audio: str(s && s.audio, 300)
  })).filter(s => s.action);
  // Vremena moraju da se nadovezuju i pokriju tačno trajanje; ako nisu ispravna, rasporedi ravnomerno.
  const okTimes = shots.length && shots[0].start === 0 && shots[shots.length - 1].end === d &&
    shots.every((s, i) => s.end > s.start && (i === 0 || s.start === shots[i - 1].end));
  if (shots.length > d) shots = shots.slice(0, d);
  if (!okTimes) shots.forEach((s, i) => { s.start = Math.round(i * d / shots.length); s.end = Math.round((i + 1) * d / shots.length); });
  o.multishot = !!p.multishot && shots.length > 1;
  o.shots = o.multishot ? shots : [];
  o.reasons = (Array.isArray(p.reasons) ? p.reasons : []).map(x => str(x, 260)).filter(Boolean).slice(0, 10);
  o.warnings = (Array.isArray(p.warnings) ? p.warnings : []).map(x => str(x, 260)).filter(Boolean).slice(0, 10);
  if (!o.subject && !o.scene && !o.action && !o.shots.length) return null;
  return o;
}

/* ---------- Zaštita od tuđeg korišćenja (link je javan) ---------- */
const hits = new Map();
function guard(req, res, perMin) {
  const origin = req.headers.origin;
  if (origin) {
    let host = ""; try { host = new URL(origin).host; } catch (e) {}
    if (host !== (req.headers["x-forwarded-host"] || req.headers.host)) { res.status(403).json({ ok: false, reason: "origin" }); return false; }
  }
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "?";
  const now = Date.now(); const arr = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (arr.length >= perMin) { res.status(429).json({ ok: false, reason: "too-many" }); return false; }
  arr.push(now); hits.set(ip, arr); if (hits.size > 500) hits.clear();
  return true;
}
function jsonBody(req) {
  let b = req.body;
  if (typeof b === "string") { try { b = JSON.parse(b || "{}"); } catch (e) { b = {}; } }
  return b && typeof b === "object" ? b : {};
}

/* ---------- Upstash Redis ---------- */
function redisCfg() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  return url && token ? { url, token } : null;
}
async function redisPipe(cmds) {
  const r = redisCfg();
  if (!r) { const e = new Error("no-db"); e.code = "no-db"; throw e; }
  let res;
  try {
    res = await fetch(r.url + "/pipeline", {
      method: "POST", headers: { Authorization: "Bearer " + r.token, "Content-Type": "application/json" },
      body: JSON.stringify(cmds), signal: AbortSignal.timeout(6000)
    });
  } catch (x) { const e = new Error("db-unreachable"); e.code = "db-unreachable"; throw e; }
  if (!res.ok) { const e = new Error("db-" + res.status); e.code = "db-unreachable"; throw e; }
  return (await res.json()).map(x => x && x.result);
}

module.exports = { V, TEXT, CHAIN, geminiKey, callGemini, geminiText, cleanPlan, guard, jsonBody, redisPipe };
