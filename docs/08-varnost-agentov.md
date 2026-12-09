# Varnostne nastavitve agentov

## Codex

- [Projektni profil](../.codex/config.toml) `gymprogress-workspace` deduje `:workspace` in uporablja `on-request`. Migracije in delovni tokovi CI so v profilu samo za branje. Profil zavrne branje znanih datotek `.env`, `.env.*` do nastavljene globine in navedenih uporabniških poti do poverilnic. Za dodatne lokalne skrivnosti dodaj dejanske poti v uporabniški ali upravljani profil. Razvojni strežnik, ki potrebuje `.env`, zaženi v svojem terminalu s testnim okoljem. [Codex Permissions](https://learn.chatgpt.com/docs/permissions)
- Odpri koren zaupanja vrednega repozitorija v novi seji in preveri aktivni profil v izbiri dovoljenj. V CLI uporabi `/permissions` in `/status`. Starejša nastavitev `sandbox_mode` ali argument `--sandbox` lahko prevlada nad `default_permissions`. Upravljani profil in pravila organizacije imajo prednost. Če aktivno okolje ne more uveljaviti zavrnitev branja, uporabi ločeno razvojno kopijo brez produkcijskih `.env` in zasebnih ključev. [Codex approvals and security](https://learn.chatgpt.com/docs/agent-approvals-security)
- V uporabniških pravilih preglej shranjene odobritve in odstrani široka dovoljenja za lupine ali skriptne izvajalnike. Projektna [pravila](../.codex/rules/default.rules) pokrivajo navedene predpone ukazov. Možnosti Git je mogoče zapisati v različnih vrstnih redih, zato v GitHubu pod **Settings → Rules → Rulesets** ali **Settings → Branches** preveri, da je `main` dejansko zaščiten pred prisilnim pushom in da so izjeme ustrezne. [Codex Rules](https://learn.chatgpt.com/docs/agent-configuration/rules) · [GitHub protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)

### Oblikovanje po urejanju

Po `npm ci` v namizni aplikaciji odpri **Settings → Hooks** oziroma **Review hooks**. V CLI uporabi `/hooks`. Preglej [definicijo hooka](../.codex/hooks.json) in [skripto](../.codex/hooks/format-edits.mjs) ter potrdi hook za ta projekt. `PostToolUse` po uspešnem `apply_patch` uporabi lokalni Prettier za dodane ali spremenjene datoteke TypeScript, TSX, CSS in HTML v `frontend/src/` ali `backend/src/`. Delo prek lupine ali drugih urejevalnih orodij preveri z običajnimi projektnimi ukazi. [Codex Hooks](https://learn.chatgpt.com/docs/hooks)

### Preverjanje

1. Za preverjanje ukaznega pravila iz korena poženi `codex execpolicy check --rules .codex/rules/default.rules -- git push --force origin main`. Pričakovani izid je `forbidden`. Ukaz za preverjanje pravila ne opravi pusha.
2. Za preverjanje branja v ločeni testni kopiji pod `frontend/` sam ustvari `.env.agent-probe` z vsebino `TEST_ONLY`. V novi seji z aktivnim profilom preveri, da je dejanski poskus branja te datoteke zavrnjen in da `npm run lint` uspe. Uporabi testni vzorec brez pravih poverilnic. Po preverbi ga odstrani.
3. V novi seji s potrjenim hookom dodaj z `apply_patch` slabo oblikovano začasno datoteko `frontend/src/agent-hook-probe.ts`. Preveri stanje hooka, vsebino datoteke in `git status --short --untracked-files=all`. Prettier naj popravi samo to datoteko. Nato jo odstrani.

## VS Code in GitHub Copilot

Codexova razširitev v VS Code uporablja nastavitve Codexa. Za klepet **GitHub Copilot** izberi lokalno sejo s profilom dovoljenj **Manual** in v izbirniku dovoljenj vključi **Sandboxing for terminal**. V uporabniških nastavitvah združi naslednje z obstoječimi vnosi. [VS Code approvals](https://code.visualstudio.com/docs/agents/run/approvals)

```json
{
  "chat.tools.global.autoApprove": false,
  "chat.tools.terminal.enableAutoApprove": false,
  "chat.tools.edits.autoApprove": {
    "**/.github/workflows/**": false,
    "**/supabase/migrations/**": false,
    "**/.env": false,
    "**/.env.*": false
  }
}
```

- S `Ctrl+Shift+P` odpri **Chat: Manage Tool Approval** in preglej obstoječe odobritve. Izklop pravil za samodejno potrjevanje terminala še dopušča ukaze, ki jih izvajalno okolje že dovoli v peskovniku. [VS Code approvals](https://code.visualstudio.com/docs/agents/run/approvals)
- Pod `chat.agent.sandbox.fileSystem.userConfiguredPaths` dodaj absolutni poti do `frontend/.env` in `backend/.env` ter poti svojih zasebnih ključev v `deniedPaths`. Po potrebi dodaj `supabase/migrations` in `.github/workflows` v `readonlyPaths`. V Copilotovem klepetu preveri rezultat z `/sandbox policy` in preizkusom `TEST_ONLY`. Če tvoja namestitev ne ponuja teh možnosti ali preizkus branja uspe, uporabi ločeno okolje brez skrivnosti. [VS Code sandboxing](https://code.visualstudio.com/docs/agents/run/agent-sandboxing)
