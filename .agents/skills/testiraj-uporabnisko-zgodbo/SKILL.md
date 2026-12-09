---
name: testiraj-uporabnisko-zgodbo
description: Uporabi pri pretvorbi sprejemnih kriterijev GymProgress v teste pred oddajo zgodbe.
---

# Testiraj uporabniško zgodbo GymProgress

1. V korenu repozitorija poišči `docs/specs/<zgodba>/spec.md`. Če specifikacija še ne obstaja, uporabi sprejemne kriterije ustrezne zgodbe iz `docs/05-uporabniske-zgodbe.md`. Za vsak kriterij zapiši testne podatke, pričakovani rezultat in raven preverjanja. Meje, ki vplivajo na rezultat, razjasni po specifikaciji ali z uporabnikom.
2. Poišči obstoječe teste, ki že dokazujejo kriterij. Manjkajoče primere pokrij na ravni, kjer nastaja vedenje. Za čisto logiko vmesnika uporabi vzorec iz `frontend/tests/validation.test.ts`, za pogodbo HTTP vzorec Supertest v `backend/tests/auth.test.ts`, za pravila baze pa PGlite in testne uporabnike iz `backend/tests/helpers/database.ts`. Za vedenje v brskalniku, ki ga avtomatizirani testi ne zajamejo, zapiši ponovljiv ročni preizkus s pripravo podatkov, koraki in pričakovanim rezultatom.
3. Pri zgodovini treningov (US-08) preveri vrstni red zaključenih treningov, meje datumskega filtra, prazen rezultat, prikaz vaj, serij in volumna ter izključitev podatkov drugega uporabnika. Pri grafu napredka (US-09) preveri izbiro vaje in največjo težo iz več serij na isti datum. V podatke dodaj še težjo serijo iz nezaključenega treninga in težjo serijo drugega uporabnika, ki ne smeta vplivati na rezultat.
4. Iz korena najprej zaženi ciljni test z `npm test -- <pot-do-testa>`, nato `npm run lint` in `npm test`. Za vsak kriterij poročaj o poti do testa in izidu ali o korakih ročnega preizkusa ter povej, ali je bil izveden.
