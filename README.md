# GymProgress

[![CI/CD](https://github.com/MikeDQG/GymProgress/actions/workflows/ci-cd.yml/badge.svg?branch=main)](https://github.com/MikeDQG/GymProgress/actions/workflows/ci-cd.yml)

[Odpri aplikacijo GymProgress](https://mikedqg.github.io/GymProgress/)

Spletna aplikacija za načrtovanje treningov in spremljanje napredka.
Implementirane so **US-01 do US-09**: registracija in prijava, lastni programi,
povabila in potrditev povezave s trenerjem, dodelitev programa, beleženje serij,
zaključek treninga z volumnom, osebni rekordi, zgodovina zaključenih treningov in graf napredka.

## CI/CD

Vsak pull request v `main` in vsak push na `main` sproži tri obvezne preverbe.

- **lint** z ESLintom preveri TypeScript na frontendu in backendu.
- **build** uporabi npm cache, zgradi frontend za GitHub Pages ter zapakira in preizkusi Docker sliko za Render. Oba rezultata shrani kot artefakta.
- **test** zažene Vitest za oba dela aplikacije ter shrani pokritost v formatih HTML in LCOV.

Po uspešnih preverjanjih na pushu v `main` job **deploy** v okolju `production` prevzame zgrajeno sliko, jo objavi v GHCR in na Renderju preveri različico API-ja ter povezavo s Supabase Auth. Nato objavi zgrajeni frontend na Pages. Potek blokirane in nato uspešne združitve prikazuje [demonstracijski PR #2](https://github.com/MikeDQG/GymProgress/pull/2).

## Lokalni zagon

Potrebujete **Node.js 20.19 ali Node.js 22.12 ali novejši**, npm in gostovani projekt Supabase.
Lokalna podatkovna baza ni potrebna.

   ```powershell
   npm install
   ```

   Ustvarite `frontend/.env` (obstoječe datoteke ne prepisujte):

   ```dotenv
   VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
   ```

   Ustvarite `backend/.env`:

   ```dotenv
   SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
   PORT=3001
   ```

 Zaženite oba procesa:

   ```powershell
   npm run dev
   ```

   Odprite `http://127.0.0.1:5173`. API posluša na `127.0.0.1:3001`;
   Vite posreduje `/api` backendu. Vrata 5173 naj bodo prosta, da naslov
   ustreza dovoljenim preusmeritvam v Supabase.

Registrirajte se, potrdite povezavo v e-pošti in se prijavite. Če v razvoju
izklopite potrditev e-pošte, registracija uporabnika prijavi takoj. Pri omejitvi
pošiljanja Supabase e-pošte počakajte ali nastavite lasten SMTP.

Če pri testiranju dobite `over_email_send_rate_limit`, je dosežena projektna
omejitev potrditvenih e-poštnih sporočil. Vgrajeni ponudnik dovoli 2 sporočili
na uro.
## Preverjanje in gradnja

```powershell
npm test
npm run typecheck
npm run build
```

Za enotno oblikovanje TypeScript, TSX, HTML, CSS in JSON datotek uporabite
`npm run format`. Ukaz `npm run format:check` preveri oblikovanje brez spreminjanja datotek.

Frontend se zgradi v `frontend/dist`, backend v `backend/dist`. Zgrajeni backend
zaženete z `npm start -w backend`. Produkcijski frontend ob gradnji prebere naslov
backenda iz `VITE_API_BASE_URL`. Lokalno Vite posreduje zahteve `/api` na Express.


## Programi in treningi

Po prijavi so uporabniku na voljo zavihki **Programi, Povezave, Dodelitve in Treningi**.

Uporabnik lahko ustvarja in ureja programe treningov ter dodaja vaje iz obstoječega kataloga. Vaje lahko išče in filtrira po imenu, mišični skupini in opremi.

Stranka se lahko poveže s trenerjem, ki ji po potrditvi povezave dodeli program. Dodeljeni program lahko stranka uporabi za začetek treninga.

Med treningom uporabnik beleži serije, ponovitve in težo v kilogramih. Podatke lahko spreminja do zaključka treninga. Ob zaključku se samodejno izračuna skupni volumen in preverijo novi osebni rekordi.

Stranka v zavihku **Zgodovina** filtrira svoje zaključene treninge po datumu in odpre shranjene vaje, serije ter skupni volumen. Datumski filter vključuje oba izbrana dneva in uporablja časovni pas brskalnika.

Podatki se shranjujejo v PostgreSQL (Supabase). Dostop je zaščiten z avtentikacijo in pravili RLS, ki zagotavljajo, da uporabniki dostopajo samo do dovoljenih podatkov. Vsa pisanja potekajo prek preverjenih SQL funkcij in Express API-ja.

Funkcionalnosti US-02 do US-07 so preverjene z avtomatiziranimi in ročnimi testi.


## Agentno programiranje

Odprite novo sejo Codexa v korenu repozitorija `GymProgress`, kjer je `package.json`.
Codex projektne skille poišče v `.agents/skills/`. Izrecno jih lahko zahtevate po imenu, na primer »Uporabi skill `testiraj-uporabnisko-zgodbo` za sprejemne kriterije US-08.«

| Pot | Vsebina |
| --- | --- |
| [`AGENTS.md`](AGENTS.md) | Projektna navodila, ukazi za preverjanje in meje dovoljenj. |
| [`docs/05-uporabniske-zgodbe.md`](docs/05-uporabniske-zgodbe.md) in [`docs/adr/`](docs/adr/) | Sprejemni kriteriji in arhitekturne odločitve. |
| [`testiraj-uporabnisko-zgodbo`](.agents/skills/testiraj-uporabnisko-zgodbo/SKILL.md) | Pretvorba sprejemnih kriterijev v avtomatizirane ali ročne preizkuse. |
| [`dodaj-api-endpoint`](.agents/skills/dodaj-api-endpoint/SKILL.md) | Dodajanje ali razširitev poti Express API, preverjanje dostopa in testi pogodbe HTTP. |
| `docs/specs/` | Mesto za specifikacije posameznih zgodb, začenši z US-08 v 5. fazi. |
| [Varnostne nastavitve agentov](docs/08-varnost-agentov.md) | Projektni profil Codexa, ukazna pravila, oblikovalni hook in nastavitve VS Code/Copilot. |

## Dokumentacija

- [Zasnova rešitve](docs/01-zasnova-resitve.md)
- [Funkcionalnosti in obseg](docs/02-funkcionalnosti-in-obseg.md)
- [Podatkovni model](docs/03-podatkovni-model.md)
- [Arhitektura in sklad](docs/04-arhitektura-in-tehnoloski-sklad.md)
- [Uporabniške zgodbe](docs/05-uporabniske-zgodbe.md)
- [Wireframe-i](docs/06-wireframes.md)
- [Arhitekturne odločitve](docs/adr/)
