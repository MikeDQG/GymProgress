---
name: dodaj-api-endpoint
description: Uporabi pri dodajanju ali razširitvi REST končne točke GymProgress, vključno s preverjanjem dostopa in testi.
---

# Dodaj ali razširi končno točko GymProgress

1. Preberi sprejemni kriterij v `docs/specs/` ali `docs/05-uporabniske-zgodbe.md`. V `backend/src/features.ts` poišči najbližjo obstoječo pot, v `backend/src/app.ts` pa preveri priklop pod `/api` in avtentikacijo. V `frontend/src/features/` poišči klicatelje. Obstoječo pot uporabi ali razširi, če lahko ohraniš vedenje, ki ga potrebujejo. Pri US-08 zavihek Treningi prek `GET /api/sessions` bere tudi aktivne treninge, zato mora ostati dostop do njih. Če mora datumski filter zajeti celotno zgodovino, ga uporabi pred omejitvijo nabora rezultatov.
2. Opredeli metodo, pot, parametre ali telo zahteve, obliko uspešnega odziva in napake. Pri spremembi obstoječe poti določi tudi vedenje klicev brez novih parametrov. Za zaščitene poti uporabi obstoječi odjemalec prijavljenega uporabnika in identiteto iz `res.locals.profile`. Sledi vzorcu `databaseResponse` in ob spremembi dostopa preberi `docs/adr/0007-dostop-po-vlogah-in-povezavah.md`.
3. V `backend/tests/` preveri pogodbo poti po vzorcu Supertest v `auth.test.ts`. Glede na pogodbo pokrij veljaven in neveljaven vnos, status in vsebino odziva ter vedenje brez prijave. Pri virih z omejenim dostopom preveri tudi izključitev ali zavrnitev tujega zapisa. Kadar dostop uveljavljajo pravila baze, uporabi PGlite z ločenima testnima uporabnikoma po vzorcu v `workouts.test.ts`.
4. Zaženi ciljni test z `npm test -- <pot-do-testa>`. Pred oddajo zaženi še preverbe iz `AGENTS.md` in povzemi metodo, pot, vpliv na obstoječe klicatelje ter izide testov.
