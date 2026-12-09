# Navodila za delo na GymProgress

## Zgradba projekta

- `frontend/src/` vsebuje spletni vmesnik React in TypeScript. Funkcionalnosti so v `frontend/src/features/`, testi pa v `frontend/tests/`.
- `backend/src/` vsebuje Express API v TypeScriptu. `app.ts` nastavi avtentikacijo in priklop pod `/api`, `features.ts` vsebuje poti funkcionalnosti. Testi so v `backend/tests/`.
- `supabase/migrations/` vsebuje SQL migracije za shemo, funkcije in pravila dostopa. `supabase/tests/` vsebuje SQL preizkuse.
- Pred načrtovanjem preberi ustrezno zgodbo in sprejemne kriterije v `docs/05-uporabniske-zgodbe.md` ter specifikacijo v `docs/specs/`, kadar obstaja.
- Pred spremembo pravic dostopa ali arhitekture preberi ustrezne zapise v `docs/adr/`.

## Projektni skilli

Codex poišče projektne skille v `.agents/skills/`. Izberi skill glede na nalogo in pred izvedbo preberi njegov `SKILL.md`. Ob izrecni omembi uporabi navedeno datoteko tudi, če skill v seji ni prikazan med samodejno zaznanimi.

- [`testiraj-uporabnisko-zgodbo`](.agents/skills/testiraj-uporabnisko-zgodbo/SKILL.md) uporabi za pretvorbo sprejemnih kriterijev v preverljive teste.
- [`dodaj-api-endpoint`](.agents/skills/dodaj-api-endpoint/SKILL.md) uporabi za dodajanje ali razširitev poti Express API.

## Konvencije

- Uporabljaj TypeScript in sledi obstoječim vzorcem v prizadetem delu projekta. Za nove poti Express uporabi obstoječi usmerjevalnik, preverjeno identiteto in način vračanja napak.
- Teste Vitest poimenuj `*.test.ts` in jih dodaj v `frontend/tests/` ali `backend/tests/`. Uporabljaj testne podatke, nadomestne odjemalce ali obstoječo lokalno testno bazo PGlite.
- Upoštevaj `eslint.config.mjs` in `.prettierrc.json`. Za oblikovanje posameznih datotek uporabi lokalni Prettier.

## Ukazi iz korena repozitorija

| Ukaz | Namen |
| --- | --- |
| `npm ci` | Namesti zaklenjene odvisnosti. |
| `npm run dev` | Zažene frontend in backend v razvojnem načinu. |
| `npm run lint` | Preveri oba dela z ESLintom. |
| `npm test` | Zažene teste Vitest za oba dela. |
| `npm run typecheck` | Preveri tipe v obeh delih. |
| `npm run build` | Zgradi oba dela. |

Pred oddajo sam zaženi `npm run lint` in `npm test` ter poročaj o izidu obeh ukazov. Če preverba odpove ali je okolje ne more izvesti, navedi vzrok.

## Dovoljenja in podatki

- Običajno lokalno urejanje, lint in testi so dovoljeni. Pred spremembo `supabase/migrations/`, `.github/workflows/` ali konfiguracije okolij opiši namen in pridobi potrditev uporabnika. Če je poseg potrjen, uporabi zahtevo za dovoljenje, kadar je pot v aktivnem peskovniku samo za branje.
- Ohrani obstoječe lokalne spremembe. Prisilni push in uničujoče čiščenje delovnega drevesa sta prepovedana.
- V testih uporabljaj testne podatke in testna okolja. Ne odpiraj, izpisuj ali dodajaj v Git datotek s skrivnostmi, zasebnih ključev ali žetonov. Za preverjanje omejitve branja uporabi datoteko z vzorcem `TEST_ONLY`.
