# Načrt izvedbe US-08

[Specifikacija](spec.md) · [ADR o REST API-ju](../../adr/0004-komunikacija-prek-rest-api.md) · [ADR o pravicah dostopa](../../adr/0007-dostop-po-vlogah-in-povezavah.md)

## Izhodišče

[`GET /api/sessions`](../../../backend/src/features.ts#L104) že vrača lastne seje skupaj s serijami, urejene po času začetka in omejene na 50 zapisov. [`Workouts.tsx`](../../../frontend/src/features/Workouts.tsx#L84) ta odziv potrebuje za prikaz aktivnega treninga in osveževanje po vpisu serij ali zaključku. Zgodovina potrebuje dostop tudi do starejših zapisov in razvrščanje po zaključku.

## Predlagane spremembe

1. **Seznam.** Dodaj `GET /api/sessions/history`, ki vrne do 25 povzetkov z ID-jem, imenom programa in časom zaključka ter kazalec za naslednjo stran, če obstaja. Supabase naj najprej omeji poizvedbo na `trainee_id` iz preverjenega profila in na zaključene treninge ter uporabi datumski filter. Razvrsti po `completed_at DESC, id DESC`. Kazalec naj zajame oba podatka zadnjega vrnjenega zapisa, tako da enak čas zaključka ali nov vnos med branjem ne preskoči starejših rezultatov. Ob spremembi filtra se branje začne na prvi strani. [Filtri Supabase](https://supabase.com/docs/reference/javascript/using-filters)
2. **Meje obdobja.** Frontend pošlje neobvezna parametra `from` in `before` kot časovna žiga UTC. `from` je lokalna polnoč prvega dne in je vključujoč. `before` je lokalna polnoč dneva po zadnjem dnevu in je izključujoč. Naslednji dan izračunaj koledarsko, da filter zajame celoten dan tudi ob premiku ure. Backend preveri obliko, vrstni red in veljavnost mej ter kazalca. Neveljaven vnos vrne `400`.
3. **Podrobnosti in dostop.** Dodaj `GET /api/sessions/history/:id`. Poizvedba uporabi ID seje, lastništvo iz prijavljenega profila in pogoj zaključenosti. Vrne shranjeni `program_snapshot`, `workout_sets`, `total_volume_kg` in podatek o rekonstruiranem posnetku, kadar je na voljo. Manjkajoča, tuja ali nezaključena seja vrne enak `404`. Za obe novi poti uporabi obstoječi odjemalec prijavljenega uporabnika in preveri normalizirano vlogo `stranka`. Obstoječi RLS lahko potrjenemu trenerju dovoli branje treningov stranke v njegovem toku, zato zgodovina izrecno omeji lastništvo tudi v API-ju. Obstoječa `GET /api/sessions` in trenerjev tok ohranita sedanjo pogodbo.
4. **Prikaz.** V `Dashboard.tsx` dodaj zavihek **Zgodovina** za stranko. Uporabi obstoječi `createApi`, `PageHeading` in sporočila za napake. Prikaži stanje nalaganja, prazen rezultat, gumb **Naloži starejše** in podrobnosti ob izbiri. Sprememba filtra ponastavi seznam in izbor. Pozni odzivi prejšnjega filtra ali izbora ne smejo zamenjati trenutnega prikaza.

Predvideni poseg zajema Express, React in lokalne teste. Obstoječe shranjene seje, serije in pravila dostopa zadoščajo za predlagano izvedbo.

## Preverjanje pred oddajo

| Kriterij | Predvideni preizkus |
| --- | --- |
| Lastni zaključeni treningi | Test API-ja s tujim in aktivnim treningom, enakima časoma zaključka in več kot eno stranjo. Preveri še prikaz aktivnega treninga prek obstoječega API-ja. |
| Datumski filter | Test pretvorbe lokalnih mej, istega dne, premika ure in praznih mej. Test API-ja za vključujočo prvo mejo, izključujočo zadnjo mejo, starejši zadetek in neveljaven interval. V brskalniku preveri še ponastavitev filtra in prazen rezultat. |
| Podrobnosti | Test API-ja z lastnim, tujim in nezaključenim treningom. V brskalniku preveri vrstni red vaj in serij, ponovitve, težo in volumen, tudi po spremembi izvornega programa. |

Pri izvedbi uporabi `dodaj-api-endpoint` za novi poti in `testiraj-uporabnisko-zgodbo` za pokritost kriterijev. Pred `tasks.md` je predviden uporabnikov pregled datumskih mej, dostopa do podatkov in obsega sprememb.
