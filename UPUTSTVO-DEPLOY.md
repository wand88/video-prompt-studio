# Video Prompt Studio — VERZIJA 2 (AI) — deploy na Vercel

Ova verzija je ista kao osnovna, ali režim **„Nemam iskustva"** koristi **pravi AI
model (Google Gemini Flash — besplatan tier)** umesto ugrađenog keyword parsera.
Analiza opisnog briefa se radi na serveru (`/api/analyze`), pa je razumevanje mnogo
bolje i otpornije na loše briefove.

**Bez backenda i dalje radi:** ako AI nije podešen ili je nedostupan, alat automatski
pada na ugrađeni parser — ništa se ne ruši, samo je analiza jednostavnija.

### Prilozi: moodboard i scenario
U režimu „Nemam iskustva" možeš da priložiš:
- **do 3 slike (moodboard)** — AI ih stvarno *gleda* i iz njih izvlači paletu, svetlo, teksturu,
  tip kadra i raspoloženje; ako slike prikazuju konkretan lik/proizvod, prebacuje se na
  `Image-to-video` i predlaže model jak za reference (Seedance / Kling Omni).
- **scenario** (.txt/.md fajl ili nalepljen tekst) — tretira se kao obavezujući izvor radnje,
  redosleda kadrova i dijaloga; više kadrova automatski uključuje multi-shot.

Slike se pre slanja smanjuju u browseru (max 1024px, JPEG) da se ne pređe Vercel limit veličine zahteva.
**Napomena:** moodboard može da pročita samo AI — ako Gemini ne radi, alat te na to jasno upozori,
a scenario se i dalje ubacuje u prompt.

```
verzija-2-AI/
├── index.html        ← aplikacija
├── api/analyze.js    ← AI analiza briefa (zove Claude)   ← NOVO u v2
├── api/track.js      ← centralni brojač korišćenja
├── api/stats.js      ← ukupna statistika svih korisnika
└── UPUTSTVO-DEPLOY.md
```

Node runtime na Vercelu (18+) ima ugrađen `fetch`, pa **nije potreban package.json**.

---

## KORAK 1 — GitHub (kroz browser)

1. github.com → **New repository** → ime `video-prompt-studio-ai`, **Private** ✅ → Create.
2. **uploading an existing file** → prevuci `index.html` i ceo folder `api` → **Commit changes**.

## KORAK 2 — Vercel

1. vercel.com → **Continue with GitHub** → **Add New… → Project** → Import `video-prompt-studio-ai`.
2. Framework: **Other** → **Deploy**. Dobijaš link `https://….vercel.app`.

## KORAK 3 — Gemini ključ za AI (OBAVEZNO za AI analizu, besplatno)

1. Idi na **aistudio.google.com/apikey** (Google AI Studio) → uloguj se Google nalogom →
   **Create API key** → kopiraj ključ (`AIza…`). Besplatan je.
2. U Vercel projektu: **Settings → Environment Variables** → dodaj:
   - Name: `GEMINI_API_KEY` · Value: tvoj `AIza…` ključ → **Save**.
   - (Opciono) `ANALYZE_MODEL` = `gemini-2.0-flash` (podrazumevano) ili npr. `gemini-2.5-flash`.
3. **Deployments → ⋯ → Redeploy** (da funkcija povuče ključ).

✅ Sada „Nemam iskustva" radi na pravom AI-ju. Bez ovog koraka alat i dalje radi,
ali koristi ugrađeni parser (u banneru neće pisati „🤖 Analizirano pravim AI modelom").

## KORAK 4 — Centralni brojač (kao u osnovnoj verziji, opciono)

Vercel projekat → **Storage → Create Database → Upstash (Redis, Free)** → Connect →
**Redeploy**. Statistika „🌐 Svi korisnici" tada broji korišćenje svih zaposlenih.

Ista baza pokreće i **timske ocene modela** (feedback petlja): kad zaposleni oceni brief
u biblioteci (👍/🟡/👎), to se centralno sabira i prikazuje u preporuci modela kao
„🌐 Iskustvo tima sa ovim modelom" + u panelu Statistika („Ocene tima po modelu"). Bez
baze, ocene ostaju lokalne (samo na tom računaru). Nema dodatnog koraka — radi čim je Upstash povezan.

---

## Provera

**Najbrže:** otključaj → „Nemam iskustva" → klikni **„🔌 Proveri AI vezu"** (ispod dugmeta za analizu).
Odmah ti kaže da li AI radi i, ako ne radi, **zašto** (nema ključa / ključ odbijen / prekoračen limit / nema backenda)
— uključujući upozorenje ako ključ ne izgleda kao Google ključ.

Ili kroz analizu: upiši opis → **Analiziraj**:
- **Ljubičasti** banner „🤖 Analizirano pravim AI modelom (Google Gemini)" → AI radi ✅
- **Žuti** banner „⚠ Popunjeno bez AI analize" → AI NIJE radio, koristi se ugrađeni parser
  (u samom banneru piše razlog). Proveri `GEMINI_API_KEY` i da li je urađen Redeploy (KORAK 3.3).

> **Ako AI ne radi, alat i dalje daje upotrebljiv rezultat:** tvoj originalni opis se doslovno
> ubacuje u prompt (sekcija `ORIGINAL REQUEST`), pa se konkretni brendovi, gradovi i ideje
> ne gube — ali kroz korake obavezno proveri i doteraj, jer parser ne razume nijanse.

### O formatu ključa (bitno)
Google je 2026. prešao sa starog formata **`AIza…`** (Standard key) na novi **`AQ.…`** (Auth key) —
AI Studio sada svima generiše `AQ.` ključeve, i to je ispravno. Alat podržava **oba formata**
(pokušava `x-goog-api-key`, pa `Authorization: Bearer` ako prvi ne prođe), pa ne treba ništa posebno da radiš.

> Napomena: stari `AIza` ključevi se povlače (Google najavio odbijanje tokom 2026.) — ako negde još
> koristiš stari ključ, pređi na novi `AQ.` iz AI Studija.

### Ako dobiješ HTTP 429 („nema kvote") a nisi ništa trošio
**To najverovatnije nije tvoja greška.** Google je 2026. drastično smanjio besplatne kvote, a novi
`AQ.` ključevi ponekad dobiju **limit 0** na pojedinim modelima (poznat problem prijavljen na Google forumu).

Alat to sam zaobilazi: kad model vrati 429, **automatski proba sledeći** (`gemini-2.5-flash`,
`gemini-flash-latest`, `gemini-2.0-flash-lite`) i koristi prvi koji ima kvotu — u dijagnostici vidiš koji je prošao.

Ako baš nijedan ne prođe:
1. **Napravi nov ključ** u AI Studiju (ponekad novi dobije ispravnu kvotu) i zameni ga u Vercelu → Redeploy.
2. **Sačekaj** — kvote se resetuju dnevno.
3. **Uključi Billing** na Google Cloud projektu — plaćaš striktno po potrošnji, a ovaj alat troši
   zanemarljivo (par analiza dnevno = centi mesečno). Ovo je najpouzdanije rešenje.
4. Alat i dalje radi bez AI-ja (ugrađeni parser + tvoj opis doslovno u promptu).

### Ako je ključ odbijen (HTTP 400/401/403)
1. Proveri da je u Vercelu kopiran **ceo** ključ (bez razmaka na krajevima) i da je urađen **Redeploy**.
2. U Google AI Studiju proveri da ključ nema **restrictions** koje blokiraju pozive sa servera.
3. Ako dobiješ **404 na model** — model iz `ANALYZE_MODEL` nije dostupan tvom ključu;
   probaj `gemini-2.5-flash` ili `gemini-2.0-flash`.

## Troškovi AI analize

**Besplatno** na Gemini free tieru. Postoje dnevni/minutni limiti zahteva (za interni alat
sa par analiza dnevno — više nego dovoljno). Ako prekoračiš limit, analiza samo padne na
ugrađeni parser dok se limit ne resetuje.

## Bezbednost i privatnost

- API ključ je **samo na serveru** (Vercel env var) — nikada ne stiže u browser korisnika.
- ⚠ **Gemini besplatni tier može koristiti unose za poboljšanje modela.** Za baš poverljive
  klijentske brifove imaj to u vidu (ili kasnije pređi na plaćeni tier / Claude, gde se podaci
  ne koriste za treniranje). Za internu upotrebu je u redu.
- Pristupni PIN u aplikaciji je kozmetički; za pravu zaštitu koristi Vercel Pro (Deployment Protection)
  ili kasnije Entra ID login.

## Ažuriranje

Claude ažurira `index.html` u ovom folderu → ti ga uploaduješ preko starog na GitHub →
Vercel sam objavi novu verziju.
