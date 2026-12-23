# Video Prompt Studio v3: uputstvo

**Adresa za zaposlene:** https://aivideopromptstudio.vercel.app
**Kôd:** https://github.com/wand88/video-prompt-studio (grana `main`)

## Kako se objavljuje izmena
Vercel je povezan sa GitHub-om. Svaka izmena na grani `main` objavljuje se sama za oko 1 minut.
Na GitHub-u: *Add file → Upload files*, prevuci izmenjene fajlove (zadrži folder `api`), pa *Commit changes*.

## Povratak na staru verziju
- Najbrže: Vercel → projekat `ai_video_prompt_studio` → *Deployments* → stariji deployment → *⋯ → Promote / Instant Rollback*.
- Na GitHub-u je stara verzija sačuvana pod oznakom (tag) `v2`.
- Kopija je i na radnoj površini: `Video Prompt Studio - STARA verzija v2 (arhiva)`.

## Podešavanja na Vercelu (Settings → Environment Variables)
| Naziv | Čemu služi | Obavezno |
|---|---|---|
| `GEMINI_API_KEY` | AI analiza i dorada | da |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | zbirna statistika i ocene tima | ne |
| `ANALYZE_MODEL` | prvi Gemini model koji se pokušava | ne |

Posle svake promene ovih vrednosti: *Deployments → ⋯ → Redeploy*.

## Zbirna statistika (baza)
Besplatna Upstash baza se arhivira kad se dugo ne koristi. Tada alat radi normalno, ali se ne vide zbirni brojevi i ocene tima.
1. Vercel → projekat → *Storage → Create Database → Upstash for Redis* (besplatan plan).
2. Poveži je sa projektom `ai_video_prompt_studio`. Ako Vercel prijavi da promenljive već postoje, obriši stare `KV_…`/`UPSTASH_…`.
3. *Redeploy*.

## Provera da li AI radi
U alatu: „Nemam iskustva“ → **Proveri AI vezu**, ili otvori `/api/analyze` u pregledaču.
Ako je prvi Gemini model zauzet ili ugašen, alat sam prelazi na sledeći.

## Privatnost
- Brief, slike i dokumenti idu Google Gemini servisu radi analize. Besplatan nalog dozvoljava Google-u da ih koristi za poboljšanje modela.
- Za poverljive projekte uključi „Brief sadrži poverljive podatke klijenta“; tada se ništa ne šalje.
- Biblioteka i nacrti ostaju u pregledaču. Zbirna statistika beleži samo brojeve i naziv modela.
- Pristupni kôd je zaštita od slučajnih posetilaca, ne prava prijava.

## Kad se pojavi nov video model
U `index.html` nađi `models:{` i dodaj ili izmeni jedan red (naziv, najduži klip, rezolucije, zvuk…). Preporuka, kartice i provere to preuzimaju same. Promeni i `MODELS_DATE`.
