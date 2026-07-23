# Video Prompt Studio — VERZIJA 2 (AI) — deploy na Vercel

Ova verzija je ista kao osnovna, ali režim **„Nemam iskustva"** koristi **pravi AI
model (Google Gemini Flash — besplatan tier)** umesto ugrađenog keyword parsera.
Analiza opisnog briefa se radi na serveru (`/api/analyze`), pa je razumevanje mnogo
bolje i otpornije na loše briefove.

**Bez backenda i dalje radi:** ako AI nije podešen ili je nedostupan, alat automatski
pada na ugrađeni parser — ništa se ne ruši, samo je analiza jednostavnija.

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

- Otvori link → otključaj (`AISTUDIO-2026`) → „Nemam iskustva" → upiši kratak opis → **Analiziraj**.
- Ako u banneru piše **„🤖 Analizirano pravim AI modelom (Google Gemini)"** → AI radi.
- Ako ne piše → proveri `GEMINI_API_KEY` i da li je urađen Redeploy (KORAK 3.3).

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
