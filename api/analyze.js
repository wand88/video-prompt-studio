// POST /api/analyze — pretvara opisni brief (režim za početnike) u strukturiran
// plan po Pravilniku v1.0 pomoću Google Gemini Flash (besplatan tier).
// Vraća JSON koji front-end mapira u state. Ako GEMINI_API_KEY nije podešen,
// vraća ok:false i front-end pada nazad na lokalni keyword parser — ništa se ne ruši.

const MODEL = process.env.ANALYZE_MODEL || "gemini-2.0-flash";
// Ako model vrati 429 (nema kvote) ili 404 (nedostupan), probamo sledeći sa liste.
// Google je 2026. drastično smanjio free kvote, a novi "AQ." ključevi ponekad dobiju
// limit 0 na pojedinim modelima — pa isti ključ zna da radi na drugom modelu.
const MODEL_CHAIN = [MODEL, "gemini-2.5-flash", "gemini-flash-latest", "gemini-2.0-flash-lite", "gemini-2.0-flash"]
  .filter((m, i, a) => m && a.indexOf(m) === i);

// Dozvoljene vrednosti (moraju se poklapati sa D u index.html)
const GOALS = ["Brend awareness", "Lansiranje proizvoda", "Edukativni reel", "Kinematografska scena", "Promo događaja", "Explainer"];
const PLATFORMS = ["LinkedIn", "TikTok", "Instagram Reels", "YouTube", "Web sajt", "Konferencijski ekran"];
const ASPECTS = ["16:9", "9:16", "1:1", "4:5", "21:9"];
const DURATIONS = ["4", "6", "8", "10", "15"];
const INPUT_TYPES = ["Text-to-video", "Image-to-video", "Video-to-video", "Multimodal"];
const CLASSES = ["Public", "Internal", "Confidential", "Restricted"];
const MODELS = ["seedance", "happyhorse", "kling", "klingomni", "veo", "runway", "wan", "gemini"];
// Namerno izostavljeni: "sora2" (povlači se sa tržišta) i "higgsfield" (platforma, ne pojedinačni model — nije validan automatski izbor).
const SHOTS = ["extreme wide shot", "wide shot", "medium shot", "close-up", "extreme close-up", "two-shot", "over-the-shoulder shot", "POV shot", "aerial drone shot", "top-down shot"];
const ANGLES = ["eye-level", "low angle", "high angle", "top-down angle", "Dutch angle", "side profile", "back shot", "three-quarter angle"];
const MOVES = ["static locked-off camera, no movement", "slow dolly-in toward the subject", "camera slowly pulls back to reveal the full scene", "tracking shot following the subject from the side", "slow pan from left to right", "camera tilts upward from hands to face", "crane shot rising above the subject", "camera orbits 180 degrees around the product", "subtle handheld documentary camera movement", "smooth steadicam movement through the space", "aerial drone shot descending toward the building", "fast whip pan transition into the next scene", "rack focus from the foreground object to the person in the background"];
const LENSES = ["14mm ultra-wide lens", "24mm wide-angle lens", "35mm lens", "50mm lens", "85mm portrait lens", "100mm macro lens", "telephoto lens"];
const FOCUS = ["shallow depth of field", "deep focus", "rack focus", "soft focus"];
const LIGHTING = ["warm golden hour sunlight", "cool blue hour city light", "large softbox lighting, clean commercial look", "strong rim light separating the subject from the background", "neon magenta and cyan reflections", "warm practical lamps visible in the background", "visible beams of light through haze", "cold fluorescent office lighting", "soft flickering candlelight", "subtle moonlit atmosphere"];
const STYLES = ["clean premium corporate look, neutral colors, polished lighting", "luxury commercial aesthetic, glossy reflections, elegant contrast", "futuristic tech aesthetic, glass, holographic reflections, cool blue tones", "natural documentary realism, handheld subtle camera, available light", "photorealistic cinematic realism, 24fps, natural skin tones", "shot on 35mm film, subtle grain, halation, organic contrast", "neon cyberpunk palette, rain reflections, dense atmosphere", "minimal composition, negative space, soft neutral palette", "high-fashion editorial look, stylized poses, dramatic lighting", "authentic handheld phone video, natural imperfections, social-first style"];
const PALETTES = ["warm amber", "cool blue", "teal-orange", "pastel", "monochrome", "navy, silver and soft blue"];
const MOODS = ["energetic and dynamic", "calm and elegant", "warm and emotional", "serious and professional", "dramatic and cinematic", "bright and optimistic"];

const SYSTEM = `Ti si iskusan reditelj i AI video producent u agenciji Represent. Analiziraš opisni brief koji je napisao zaposleni BEZ iskustva u produkciji i pretvaraš ga u kompletan, profesionalan plan za AI generisanje videa po internom "AI Studio Video Prompting Pravilniku v1.0".

Tvoj zadatak: iz opisa izvučeš i POPUNIŠ sve parametre. Gde korisnik nije nešto naveo, izaberi profesionalno podrazumevanu vrednost primerenu cilju i platformi — i to jasno označi u "warnings" (na srpskom, počni sa "Pretpostavljeno: ...").

NAJVAŽNIJE PRAVILO — NIKADA NE GUBI KONKRETNE DETALJE IZ OPISA:
Svaki konkretan pojam koji korisnik navede MORA doslovno da se pojavi u odgovarajućem polju. To uključuje:
- Brendove i proizvode: "Burger King Whopper" ostaje "a giant Burger King Whopper burger", NE "the featured product".
- Gradove, zemlje i lokacije: "Beograd na vodi" ostaje "Belgrade Waterfront (Beograd na vodi) in Belgrade, Serbia", NE "a modern city".
- Poznate objekte i orijentire: zadrži ih imenom (npr. Hram Svetog Save, Kalemegdan, Ada Ciganlija).
- Neobične ideje i vizuelne koncepte: "levitira kao NLO" ostaje "levitating and hovering like a UFO", NE "the product rotates".
- Osobe po funkciji, boje, brojeve, rekvizite — sve doslovno prenesi.
Ako izmisliš generički opis umesto onoga što je korisnik tražio, odgovor je POGREŠAN. Bolje je zadržati korisnikovu ideju nego napisati "lepši" generički prompt.

Pravila:
- Tekstualna polja na engleskom (scene, subject, action, ambient, sfx, music, startFrame, endFrame) piši kao konkretne, filmične prompt fraze — to ide direktno u AI video model. Strana vlastita imena (brendovi, gradovi, orijentiri) ostavi u originalu.
- "dialogue" popuni SAMO ako u opisu postoji navodnik ili je jasno da neko govori; upiši tačnu rečenicu (na jeziku iz opisa). Inače prazan string.
- "message" (ključna poruka) je jedna rečenica na srpskom koju gledalac treba da zapamti.
- Format bira platformu: TikTok/Instagram Reels → 9:16; ostalo → 16:9 (osim ako opis izričito traži drugačije).
- "multishot" = true ako je priča/sekvenca/više scena ili trajanje >= 10s.
- Model biraj po kompleksnosti (§5): kling/klingomni za multi-shot narative i konzistentnost kroz kadrove; seedance ili happyhorse za rad iz referenci i najviši kvalitet; gemini za multimodalno/iterativno; veo za jedan realističan cinematic kadar sa zvukom (najbezbedniji, enterprise standard); runway kad je ključna precizna kontrola kamere i generativni editing; wan kao fleksibilna open opcija sa jakom kontrolom kamere. Default kad ništa posebno ne izdvaja zahtev: veo.
- "reasons" = 6-10 kratkih stavki na srpskom koje objašnjavaju ključne odluke (cilj, platforma/format, subjekat, kinematografija, model...). "warnings" = stavke za sve što si pretpostavio.

AKO SU PRILOŽENE SLIKE (moodboard / reference):
- Pažljivo ih pogledaj i iz njih izvuci: dominantnu paletu boja, tip i pravac svetla, teksturu/grade, tip kadra i ugao, raspoloženje i opšti vizuelni pravac.
- Ta zapažanja MORAJU da se odraze u poljima style, palette, lighting, mood, texture, shot, angle — čak i kad ih tekstualni opis ne pominje.
- U "reasons" navedi konkretno šta si video na slikama i kako je to uticalo na izbor (npr. "Sa moodboarda: hladna plava paleta i jak rim light → cool blue + rim light").
- Ako slike prikazuju konkretan lik, proizvod ili lokaciju koje treba zadržati, opiši ih doslovno u subject/scene i postavi inputType na "Image-to-video" (ili "Multimodal" ako ima i drugih materijala).
- Kad postoje reference koje treba verno zadržati kroz kadrove, prednost pri izboru modela imaju "seedance" i "klingomni" (reference-driven konzistentnost) — navedi to u reasons.

AKO JE PRILOŽEN SCENARIO:
- Tretiraj ga kao obavezujući izvor radnje i redosleda kadrova; dijaloge iz njega prenesi doslovno u "dialogue".
- Ako opisuje više scena/kadrova, postavi multishot na true.
- Vrati ISKLJUČIVO validan JSON po zadatoj šemi, bez ikakvog dodatnog teksta.`;

function schema() {
  const e = (arr) => ({ type: "STRING", enum: arr, format: "enum" });
  const str = { type: "STRING" };
  return {
    type: "OBJECT",
    properties: {
      goal: e(GOALS), platform: e(PLATFORMS), aspect: e(ASPECTS), duration: e(DURATIONS),
      inputType: e(INPUT_TYPES), dataClass: e(CLASSES),
      audience: str, message: str, scene: str, subject: str, action: str,
      shot: e(SHOTS), angle: e(ANGLES), move: e(MOVES), lens: e(LENSES), focus: e(FOCUS),
      lighting: e(LIGHTING), style: e(STYLES), palette: e(PALETTES), mood: e(MOODS),
      ambient: str, sfx: str, music: str, dialogue: str,
      lipsync: { type: "BOOLEAN" }, startFrame: str, endFrame: str,
      multishot: { type: "BOOLEAN" }, model: e(MODELS), resolution: e(["720p", "1080p", "4K"]),
      reasons: { type: "ARRAY", items: str }, warnings: { type: "ARRAY", items: str }
    },
    required: ["goal", "platform", "aspect", "duration", "inputType", "dataClass", "subject", "scene", "action",
      "shot", "angle", "move", "lens", "focus", "lighting", "style", "palette", "mood", "multishot", "model", "reasons", "warnings"]
  };
}

// Google podržava dva formata ključa:
//   • stari "AIza…" (Standard key) — šalje se kao x-goog-api-key
//   • novi  "AQ.…"  (Auth key, od 2026.) — takođe x-goog-api-key, ali neki endpointi traže Bearer
// Zato pokušavamo oba načina i koristimo onaj koji prođe — radi sa oba formata ključa.
async function callOneModel(key, model, body) {
  const url = "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent";
  const attempts = [
    { how: "x-goog-api-key", headers: { "content-type": "application/json", "x-goog-api-key": key } },
    { how: "bearer", headers: { "content-type": "application/json", Authorization: "Bearer " + key } }
  ];
  let last = null;
  for (const a of attempts) {
    try {
      const r = await fetch(url, { method: "POST", headers: a.headers, body: JSON.stringify(body) });
      if (r.ok) return { ok: true, res: r, how: a.how, model: model };
      let detail = ""; try { const j = await r.json(); detail = (j.error && j.error.message) || ""; } catch (e) {}
      last = { ok: false, status: r.status, detail: detail, how: a.how, model: model };
      // Ponovi drugim načinom samo ako je problem autentifikacija; ostale greške ne treba retryovati.
      if (r.status !== 401 && r.status !== 403) break;
    } catch (e) { last = { ok: false, status: 0, detail: "network", how: a.how, model: model }; }
  }
  return last || { ok: false, status: 0, detail: "unknown", how: null, model: model };
}

// Prolazi kroz listu modela dok ne nađe onaj koji radi (429 = nema kvote, 404 = nedostupan).
// Greške koje se neće popraviti promenom modela (401/403 = ključ odbijen) prekidaju odmah.
async function callGemini(key, body) {
  let last = null; const tried = [];
  for (const m of MODEL_CHAIN) {
    const out = await callOneModel(key, m, body);
    tried.push(m + ":" + (out.ok ? "ok" : out.status));
    if (out.ok) { out.tried = tried; return out; }
    last = out;
    if (out.status !== 429 && out.status !== 404) break;
  }
  if (last) last.tried = tried;
  return last || { ok: false, status: 0, detail: "unknown", how: null, tried: tried };
}

module.exports = async (req, res) => {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

  // GET /api/analyze — dijagnostika: da li je ključ podešen i da li Google odgovara.
  // Ne otkriva ključ (vraća samo prva 4 znaka i dužinu) — služi za dugme „Proveri AI vezu".
  if (req.method === "GET") {
    const info = { ok: true, hasKey: !!key, model: MODEL,
      keyPrefix: key ? String(key).slice(0, 4) : null, keyLength: key ? String(key).length : 0 };
    if (!key) { info.status = "no-key"; info.hint = "Dodaj GEMINI_API_KEY u Vercel → Settings → Environment Variables, pa uradi Redeploy."; res.status(200).json(info); return; }
    try {
      const out = await callGemini(key, { contents: [{ role: "user", parts: [{ text: "ping" }] }], generationConfig: { maxOutputTokens: 1 } });
      info.authMethod = out.how; info.tried = out.tried; info.usedModel = out.model;
      if (out.ok) { info.status = "ok"; info.httpStatus = 200; info.hint = "AI veza radi (model: " + out.model + ", autentifikacija: " + out.how + ")."; }
      else {
        info.status = "api-error"; info.httpStatus = out.status; info.detail = String(out.detail || "").slice(0, 300);
        info.hint = (out.status === 400 || out.status === 401 || out.status === 403)
          ? "Ključ je odbijen. Proveri da je kopiran ceo ključ, da je za projekat sa uključenim Generative Language API i da nema ograničenja (restrictions) koja blokiraju pozive sa servera."
          : (out.status === 429
          ? "Nema dostupne kvote ni na jednom modelu (probani: " + (out.tried || []).join(", ") + "). Ovo NIJE tvoja greška ako nisi trošio API: Google je 2026. drastično smanjio besplatne kvote, a novi „AQ.“ ključevi ponekad dobiju limit 0 (poznat problem). Opcije: sačekaj i probaj kasnije, napravi NOVI ključ u AI Studiju, ili uključi naplatu (Billing) na Google Cloud projektu — plaćaš tek po potrošnji, a ovaj alat troši zanemarljivo."
          : (out.status === 404 ? "Nijedan model nije dostupan ovom ključu (probani: " + (out.tried || []).join(", ") + "). Podesi ANALYZE_MODEL na model koji tvoj nalog ima."
          : "Google je vratio grešku " + out.status + "."));
      }
    } catch (e) { info.status = "network-error"; info.hint = "Server ne može da dosegne Google API."; }
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json(info); return;
  }

  if (req.method !== "POST") { res.status(405).json({ ok: false, reason: "method" }); return; }
  if (!key) { res.status(200).json({ ok: false, reason: "no-key" }); return; }
  try {
    let body = req.body;
    if (typeof body === "string") body = JSON.parse(body || "{}");
    const brief = String((body && body.brief) || "").slice(0, 4000).trim();
    const scenario = String((body && body.scenario) || "").slice(0, 20000).trim();
    // Moodboard slike: max 3, samo image/*, ~7MB base64 ukupno (Vercel limit tela zahteva)
    let images = Array.isArray(body && body.images) ? body.images.slice(0, 3) : [];
    images = images.filter(im => im && typeof im.data === "string" && /^image\/(jpeg|png|webp|gif)$/.test(String(im.mimeType || "")));
    let budget = 7000000;
    images = images.filter(im => { budget -= im.data.length; return budget > 0; });

    // Brief može biti kratak ako je priložen scenario ili moodboard — materijal nosi kontekst.
    if (brief.length < 20 && !scenario && !images.length) { res.status(400).json({ ok: false, reason: "short" }); return; }

    const parts = [];
    parts.push({ text: brief ? "Opisni brief zaposlenog:\n\n" + brief : "Zaposleni nije napisao opis — koristi priložene materijale." });
    if (scenario) parts.push({ text: "\n\nPRILOŽEN SCENARIO (obavezujući izvor radnje, redosleda kadrova i dijaloga):\n\n" + scenario });
    if (images.length) {
      parts.push({ text: "\n\nPRILOŽENO " + images.length + " referentnih slika (moodboard). Analiziraj ih i prenesi njihov vizuelni pravac — paletu, svetlo, teksturu, kadar i raspoloženje — u odgovarajuća polja:" });
      images.forEach(im => parts.push({ inlineData: { mimeType: im.mimeType, data: im.data } }));
    }

    const out = await callGemini(key, {
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: "user", parts: parts }],
      generationConfig: { responseMimeType: "application/json", responseSchema: schema(), temperature: 0.3 }
    });
    if (!out.ok) {
      res.status(200).json({ ok: false, reason: "api-" + out.status, detail: String(out.detail || "").slice(0, 200) }); return;
    }
    const data = await out.res.json();
    const cand = data.candidates && data.candidates[0];
    const text = cand && cand.content && cand.content.parts && cand.content.parts[0] && cand.content.parts[0].text;
    if (!text) { res.status(200).json({ ok: false, reason: "no-output" }); return; }
    let plan;
    try { plan = JSON.parse(text); } catch (e) { res.status(200).json({ ok: false, reason: "parse" }); return; }
    res.status(200).json({ ok: true, plan: plan, model: out.model || MODEL });
  } catch (e) {
    res.status(200).json({ ok: false, reason: "error" });
  }
};
