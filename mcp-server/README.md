# GymProgress MCP

## Kaj MCP omogoča

MCP (Model Context Protocol) je dogovor o tem, kako agent odkrije in uporablja orodja druge aplikacije. Strežnik GymProgress omogoča, da Codex na podlagi uporabnikovega poziva prebere katalog vaj, sestavi in shrani program ter preveri, ali se je program pojavil na seznamu. Vir s podatkovnim modelom agentu pojasni, katere podatke potrebuje pri sestavljanju programa.

## Kako deluje

1. Codex zažene lokalni strežnik, izdelan z uradnim TypeScript SDK-jem. Sporočila MCP si izmenjujeta prek standardnega vhoda in izhoda procesa (`stdio`).
2. Codex izbere orodje in pošlje argumente. Strežnik jih preveri po shemi orodja. Ob prvem veljavnem klicu se z ločenim razvojnim računom prijavi v Supabase Auth in pridobi dostopni žeton.
3. Strežnik pošlje zahtevo obstoječemu Express API-ju GymProgress in ji doda dostopni žeton. API preveri identiteto in dovoljenja računa ter prebere ali shrani podatke.
4. Strežnik vrne rezultat Codexu. Pri sestavljanju programa lahko Codex zato uporabi ID vaje iz prvega odgovora pri naslednjem klicu, nato pa preveri shranjeni program po njegovem ID-ju.

## Namestitev in zagon

Iz korena GymProgress v PowerShellu namesti zaklenjene odvisnosti in zgradi strežnik.

```powershell
Push-Location mcp-server
npm ci
npm run build
Pop-Location
```

Zaženi razvojni backend po [navodilih GymProgress](../README.md) ali uporabi razvojni backend na HTTPS. Ustvari običajen uporabniški račun za MCP v istem razvojnem okolju. Če je omogočena potrditev e-pošte, potrdi naslov računa pred prvim klicem. V okolju procesa, iz katerega zaženeš Codex, nastavi naslednje spremenljivke.

| Spremenljivka                          | Vrednost                                                                          |
| -------------------------------------- | --------------------------------------------------------------------------------- |
| `GYMPROGRESS_API_URL`                  | Osnovni naslov Express API-ja, skupaj z `/api`, npr. `http://localhost:3001/api`. |
| `GYMPROGRESS_SUPABASE_URL`             | Naslov razvojnega projekta Supabase brez `/auth/v1`.                              |
| `GYMPROGRESS_SUPABASE_PUBLISHABLE_KEY` | Javni ključ publishable ali anon istega projekta.                                 |
| `GYMPROGRESS_AGENT_EMAIL`              | E-naslov razvojnega računa za MCP.                                                |
| `GYMPROGRESS_AGENT_PASSWORD`           | Geslo razvojnega računa, podano iz lokalnega okolja.                              |

Geslo lahko v PowerShellu 7 vneseš z zakritim vnosom.

```powershell
$env:GYMPROGRESS_AGENT_PASSWORD = Read-Host 'Geslo razvojnega računa' -MaskInput
codex
```

Codex iz korena projekta zažene `node mcp-server/dist/server.js` prek vnosa `gymprogress` v [projektni konfiguraciji](../.codex/config.toml). V novi seji z `/mcp` preveri povezavo. Vrednosti poverilnic hrani v lokalnem okolju izven repozitorija.

## Orodja in vir

| Orodje           | Argumenti                                                                                                                                                                                                     | Rezultat                                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `list_exercises` | Prazen objekt.                                                                                                                                                                                                | Imena in ID-ji vaj iz `GET /api/exercises`.                                                                |
| `create_program` | `name` z 1–100 znaki, neobvezen `description` do 2.000 znakov in 1–100 postavk v `exercises`. Vsaka vsebuje `exercise_id` (UUID), `target_sets` (celo število 1–100) in `target_reps` (celo število 1–1.000). | ID programa, ki ga ustvari `POST /api/programs`.                                                           |
| `list_programs`  | Prazen objekt.                                                                                                                                                                                                | Programi, dostopni razvojnemu računu prek `GET /api/programs`, z ID-jem, imenom, opisom in postavkami vaj. |

Vir `gymprogress://model/program` pojasni zgradbo programa, pomen ID-jev in način določanja vrstnega reda vaj.

## Primer uporabe v Codexu

> Prek MCP strežnika `gymprogress` preberi vaje. Z ID-jem prve vaje ustvari testni program **MCP demo** s tremi serijami in desetimi ponovitvami. Nato preberi programe in potrdi, da je v seznamu program z istim ID-jem.

V preverjeni seji Codex CLI, povezani z lokalnim nadomestnim API-jem, so uspeli vsi trije klici.

1. `list_exercises` je vrnil vajo **Počep** z ID-jem `c2c299d6-ff85-485e-a84c-0df43352b840`.
2. `create_program` je uporabil ta ID in vrnil ID programa **MCP demo** `dc5a9a2c-fe49-4ecf-98dc-296a5c43ebfb`.
3. `list_programs` je vrnil **MCP demo** z istim ID-jem in potrdil tri serije po deset ponovitev.

Za ponovitev v interaktivni seji potrdi klic `create_program`, ko Codex zahteva dovoljenje za zapis.

### Preizkus z lokalnim GymProgressom

V začasnem okolju z dejanskim Express API-jem, Supabase Auth in PostgreSQL je Codex uporabil ločen testni račun. Iz kataloga je prebral vajo **Mrtvi dvig**, ustvaril program **MCP demo naloga 7** (ID `35cd5c6a-783d-4a70-b5cd-6902c2aef233`) in z `list_programs` potrdil isti ID ter tri serije po deset ponovitev. Ločen drugi račun programa ni videl.

Z ustvarjenim programom sem preveril tudi US-09. Po dveh serijah s 60 in 70 kg je API do zaključka treninga vrnil prazen seznam. Po zaključku je vrnil eno dnevno točko s 70 kg. Drugi testni račun te točke ni videl.

Pri ročnem preizkusu v interaktivni seji Codexa je `list_programs` potrdil program **MCP demo** z ID-jem `7bc70109-2ac0-4aa2-bde4-3c889abc074b` in vajo **Mrtvi dvig**, tri serije po deset ponovitev.

## Preverjanje

Iz korena zaženi `npm test --prefix mcp-server`. Ukaz prevede strežnik in uporabi odjemalca uradnega SDK za klice prek `stdio`. Testi preverijo seznam orodij, branje vira, zaporedje treh klicev, zavrnitev neveljavnih argumentov, zavrnjeno sejo, manjkajoče poverilnice, neuspešno prijavo in nedosegljiv API.
