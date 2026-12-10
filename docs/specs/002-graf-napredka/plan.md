# Načrt izvedbe US-09

1. Dodaj zaščiteni poti `GET /api/progress/exercises` in `GET /api/progress/exercises/:id`. Uporabi vlogo stranke, identiteto iz preverjenega profila in obstoječi odjemalec Supabase.
2. Preberi serije z notranjo povezavo na zaključene lastne treninge. Po ID-ju serije preberi vse strani. Za seznam združi vaje po ID-ju, za podrobnosti pa združi teže po datumu v časovnem pasu brskalnika. API sprejme `timeZone` in privzeto uporabi UTC.
3. V zavihku **Napredek** uporabi obstoječi odjemalec API-ja. Ob izbiri vaje naloži in prikaži graf ter omogoči prikaz podatkov v tabeli.
4. Preveri pogodbo API-ja s Supertestom, testnimi odzivi Supabase in obstoječimi preizkusi RLS. V brskalniku preveri prazno stanje, izbiro vaje in osvežitev grafa.
