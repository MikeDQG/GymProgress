# Naloge za US-08

- [x] Dodaj zaščiteni poti za seznam in podrobnosti. Preveri lastništvo, zaključenost, vlogo, datumske meje ter stabilno branje starejših strani.
- [x] Dodaj zavihek **Zgodovina** s filtrom, ponastavitvijo, branjem starejših strani in podrobnostmi izbrane seje.
- [x] Preveri vse tri kriterije z lokalnimi testnimi podatki. Pokrij tudi prazen rezultat, starejši zadetek, tuj dostop, dneve s premikom ure in zakasnele odzive.
- [x] Zaženi ciljne teste, lint, celotne teste, preverjanje tipov in gradnjo. Zabeleži uporabljena skilla in izid preverjanj.

## Izid preverjanj

- `dodaj-api-endpoint` je vodil spremembe `GET /api/sessions/history` in `GET /api/sessions/history/:id`. [Test pogodbe HTTP](../../../backend/tests/workout-history.test.ts) preverja lastništvo, zaključenost, časovne meje, kazalec in nadaljnji prikaz aktivnih treningov. Izolacijo med uporabnikoma na ravni baze preverja obstoječi [test beleženja treningov](../../../backend/tests/workouts.test.ts).
- `testiraj-uporabnisko-zgodbo` je vodil preverjanje datumskih mej, strani in podrobnosti. [Test prikaza](../../../frontend/tests/workout-history.test.ts) pokriva premik ure, prazen rezultat, ponastavitev, vrstni red serij in zakasnele odzive. Preizkus v Chromu pri širini 390 px je z nadomestnimi API-odzivi potrdil prijavo, zavihek, starejšo stran, prikaz podrobnosti, datumski filter, prehod fokusa in prikaz aktivnega treninga.
- `npm test` je uspešno izvedel 88 testov. `npm run lint`, `npm run typecheck` in `npm run build` so uspeli.
