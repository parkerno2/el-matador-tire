# The Supabase project (ROADMAP B, Q8)

The second data pipeline: the project `vcokquhzqpqvwrybndnr` ("matchweek", region ca-central-1, Postgres 17.6, created
30 Aug 2026) ingests the league from FPL on its own and serves it through a public `tabs` function, the same tab names
and columns the Sheet has. The app reads it behind `?data=supabase` (B3); the Sheet stays the default until the parity
report says every tab agrees (B2). Since 10 Oct 2026 (Parker's decision D-2, the manager's item Q8) the code and the
schema live in this repo under `supabase/` and the functions deploy from `main`.

## The inventory (B1, read on 10 Oct 2026, 19:25 to 19:35 UTC)

Read through the Management API (`GET /v1/projects`, `/functions`, `/health`, read-only SQL through
`POST /v1/projects/{ref}/database/query`). Nothing was changed by the reading.

**Project:** `ACTIVE_HEALTHY`; db, rest, auth (GoTrue v2.197.0) and storage all healthy.

**Edge functions** (all five `ACTIVE`, all public, `verify_jwt` off, last deployed 31 Aug 2026 by hand from a folder
that was never in this repo):

| Function | Version | Does |
|---|---|---|
| `ingest` | 2 | the Code.gs `refreshAll` as a Deno function: fetches FPL (draft and classic), runs the pure transform (`transform.esm.js`) and upserts every tab into `tab_snapshots`; writes a row to `ingest_runs` |
| `tabs` | 2 | `GET /league/{fpl id}/tab/{name}` as `{ header, rows }` from `tab_snapshots` (per-league rows first, then the global copy), `/league/{id}/config`, `/health`; cached 60 s |
| `seed-statics` | 2 | one-shot loader of FC27, EA Map, Ratings and Specials from the Sheet into `tab_snapshots` |
| `league-lookup` | 4 | the setup wizard's read of an FPL Draft league (the FPL API has no CORS) |
| `register-league` | 1 | the wizard's create call, gated by the `invites` table; inserts a league and kicks the first ingest |

(The table is the inventory of 10 Oct 2026. What each function does since wave 13 is the section "Any league" below.)

The function secrets are only Supabase's own (`SUPABASE_URL`, the keys, `SUPABASE_DB_URL`, `SUPABASE_JWKS`); no
`FPL_SEASON`, `TABS_SOURCE` or `PULSE_SEASON` is set, so the defaults in the code apply (2026/27, `snapshots`, 841).

**Tables** (17 in `public`, row-level security on for every one, no policies, so only the service role the functions
use can read or write; the anon key sees nothing):

| Table | Rows | Newest row | Holds |
|---|---|---|---|
| `tab_snapshots` | 32 | 2026-10-10 19:10 UTC | the data: one row per (league, season, tab, block), `header` and `rows` as JSON, `final` for a frozen block (a trigger refuses to unfreeze it), `meta` (the Ratings version) |
| `ingest_runs` | 1,312 | 2026-10-10 19:10 UTC | the ingest's log: 1,308 ok, 4 failed (4 to 11 Sep 2026) |
| `leagues` | 1 | 2026-08-31 | El Matador Tire (45380, 2026/27), status active, its config JSON (teams, derbies, pot, periods, seeded series, ratings) |
| `invites` | 1 | | one beta invite code |
| `club_fixtures`, `events`, `gw_log`, `gw_stats`, `h2h_fixtures`, `league_members`, `nation_cache`, `players`, `predictions`, `rosters`, `specials`, `standings`, `transactions` | 0 | | the normalised "v2" schema the ingest never writes (`TABS_SOURCE` stays `snapshots`); `nation_cache` is empty because the ingest's nation top-up called pulselive endpoints that answer empty since September (BUGS.md #29) |

The 32 blocks of `tab_snapshots`: Club Fixtures, Clubs, Draft Board, Grades, H2H Fixtures, Matchweeks, Meta, MOTM,
Players, Ratings, Rosters, Standings, Transactions (one block each, refreshed every run), GW Log 1 to 5 (final), GW
Stats 1 to 5 (final) and 6 (live), Predictions 3 to 7, EA Map, FC27 and Specials (from the seed on 31 Aug 2026,
never refreshed since). The per-league rows carry `league_id`; the global ones (Clubs, Club Fixtures, Matchweeks,
Players, Predictions, GW Stats, EA Map, FC27) carry null and `league_key = 'global'`.

**pg_cron** (jobs active, every run `succeeded`): `ingest-hourly` at :07 calls the ingest; `ingest-live` every 10
minutes calls it with `?mode=live`, and the function exits at once unless a Premier League match is inside its live
window (kick-off minus 15 minutes to plus 2 h 45). pg_net's reply log shows the function answering 200 with
`{ ok: true, leagues: [{ league: 45380, curEv: 6, tabs: 17 }] }` on every call that ran.

**Is the ingest alive?** Yes. The last run finished at 19:10:04 UTC on 10 Oct 2026, 3 to 5 seconds a run, every
run of the day ok, Standings and the live GW Stats block refreshed within the hour, and `tabs/health` says the same.

**What the inventory also found:** the Management API's `logs.all` analytics endpoint has been removed and the
replacement answered that the function log tables do not exist for this project, so the function console logs
were not read; the ingest's own log is `ingest_runs` plus pg_net's reply bodies, which say what each run did.

## Any league (wave 13, the Matchweek beta, 8 Dec 2026)

A stranger's league works end to end: `https://matchweek.gg/l/<FPL Draft league id>/` is the app for that league. No
sign-in; an invite code gates who may add a league. No migration: everything fits `leagues.config` (JSON), `invites`
and `tab_snapshots`. The pure code the functions share is `supabase/functions/_shared/` (an underscore folder: the CLI
bundles it into each function that imports it and never deploys it as a function); `node tests/supabase.js` runs it.

- **The config** (`_shared/leaguecfg.js`): `toLeagueConfig(details, stored)` turns FPL's `league/{id}/details` and the
  league's row into the league.json shape the app reads (`tools/league.js`), sound by its `problems()` (the functions
  carry a copy of `problems()`; the test holds the two to the same answers on 110 configs). The teams as FPL names
  them, in FPL's entry order; `mgr` the first name and the last initial, never a full name; `first`, `ini` and `short`
  kept from the row where it has them, else made from the names, unique; a stored colour keeps the nearest free
  preset, the rest take the presets in a stable order (`PRESET_ORDER`), a 15th and 16th team a colour of their own;
  a team renamed on FPL keeps its settings and its old name becomes an alias; `brand { clean: true, images: 'official' }`
  and `fpl` always, never a `sheet`; derbies, seeded series, periods, a pot, a market and rules only where the row sets
  them, each dropped if unsound. An odd league's average team (an entry with no FPL entry id, a side FPL does not list,
  or an entry named Average with no manager) is no team. El Matador's row (the August shape) converts too.
- **`tabs`** (`_shared/tabsapi.js`): `GET /league/{id}/config` answers `{ ok: true, config }`, made from the row and the
  slim copy of FPL's details the ingest keeps (tab `League`, never served), so the team names are FPL's of the last
  hour; a league not registered, or not active, is a 404 `{ ok: false, error }`; cached 5 minutes. The tab route is as
  before, with one rule more: a product league's `Players`, `GW Stats` and `Matchweeks` come from its own scope only,
  because the global copies carry El Matador's owners and months. CORS stays `*` (public data, no credential), so
  matchweek.gg and El Matador's own page both read it.
- **`register-league` v2** (`_shared/register.js`): `POST { inviteCode, leagueId }` answers `{ ok: true, url, name,
  teams }` (`url` is `https://matchweek.gg/l/<id>/`, `teams` the team names) or `{ ok: false, error, code }` with `code`
  one of `bad-request`, `invite`, `not-found`, `not-drafted`, `scoring`, `size`, `fpl`, `paused`, `server`. A league
  already registered answers its address first and uses no invite (the same call twice is safe, and so is a race). Then
  the invite (uses left, not expired), FPL's details (the league exists, has drafted, is head-to-head, 2 to 16 teams,
  odd sizes too), the config from FPL's details, the row, the invite's use (counted only if nobody used it meanwhile)
  and the first ingest, kicked with the shared secret.
- **`league-lookup`**: the same rules (2 to 16, the average team for an odd league, no bye), managers as first name and
  last initial, no dash in its words.
  Since wave 15 it also takes a team: `?entry=<id>` reads FPL Draft's public team body (`/api/entry/<id>/public`,
  its shape verified against the live API on 10 Dec 2026), finds the team's one league and answers what `?id=` answers
  for it plus `via: { entryId, team }`; refusals carry a `code` (`_shared/lookup.js`). Add your league and the landing's
  Open your league use it, so a manager can paste the link to his own team.
- **The ingest**: a league's prizes, Manager of the Month periods and names come from its row (`ingestOptions`); the
  transform's `DEFAULTS` are neutral (no pot, no months, no league id), so a league that sets none gets no Pot line in
  Meta, no MOTM rows and blank MOTM period and Notes in Matchweeks. El Matador's row sets all of them: with it, the new
  transform builds every tab of a league of eight cell for cell as main's did (`tests/fixtures/ingest-before-53dc39d.json`),
  with the same fetch plan, and its run writes the same blocks in the same order (`_shared/ingestplan.js writesFor`),
  plus the `League` block. The Sheet's league is the one whose row names a Sheet (`legacyDatasource.sheetId` or
  `sheet`): it keeps full names, the EA tables and the global copies the parity report compares. A product league
  writes short names, its own `Players`, `GW Stats` (the rows the app reads: minutes or an owner) and `Matchweeks`,
  the shared global tabs (`Clubs`, `Club Fixtures`, `Predictions`, `Fixture BPS`), reads no EA table (its Rosters OVR
  is the house curve; the clean mode rates players itself) and no Specials. Its first run reads every finished
  gameweek's live feed once, for its own GW Stats (owners as they are now). Odd leagues: the average's rows never stop
  a run; `H2H Fixtures` writes its side as FPL gives it (a blank or the entry id), which the engine reads as Average;
  a Standings row for it is left out.
- **FPL requests a league asks for in one run** (counted from the fetch plan at GW15 with 14 finished, and named in the
  ingest's reply as `fplRequests`): 5 a call (the draft bootstrap, the classic bootstrap, fixtures, dream team and live
  feed) plus 5 and one a team a league (details, choices, element status, transactions, the live feed, a lineup a team):
  18 for a league of 8, 20 for 10, 26 for 16. Before wave 13 it was 38 more (every gameweek's draft fixtures, which
  `build()` reads only when the classic fixtures feed failed, so they are now asked for only then): 56 for 8. Once a
  gameweek the GW Log adds 1 and one a team; a product league's first run adds every finished gameweek (14 at GW15).
  Since wave 15 (the GW Log's Sub column) a quiet run may also fill one stored gameweek's substitutions: one more
  request a team, named `subsBackfill` in the plan and the reply, never on a live call, in a match window or on a run
  that appends, and it ends once every stored gameweek is checked.
- **Ten leagues in one run?** Not inline: El Matador alone took 3 to 5 s a run (4.8 s on 11 Oct), the cron's
  `net.http_post` waits 8 s, and a function call has 2 s of CPU (150 s of wall clock on the free plan). So a cron call
  with more than one active league fans out (`ingestplan.js fanout`): one call per league to `ingest?league=<id>`, with
  the secret, 1.5 s apart (`INGEST_FANOUT_GAP_MS`), kept alive by `EdgeRuntime.waitUntil`; the cron's call answers at
  once with `{ ok, fanout: [ids] }` and each league's call writes its own `ingest_runs` row. The live gate
  (`?mode=live`) is checked once, before the fan-out. Ten leagues: the last call starts 13.5 s after the first, each
  takes a few seconds, inside the existing cron jobs, no migration. One league runs inline, as before.
- **matchweek.gg's Worker** (`site/worker.mjs`) composes `/l/<id>/` from the product build in `site/public/app/` and
  `/config` (5 minutes in the edge cache); an unregistered league goes to `/join/?l=<id>`. `node tests/worker.js`.

## Who may call what (S1, 11 Oct 2026, after the release-readiness review)

- **`ingest` and `seed-statics`** write with the service-role key, so they answer only a call that carries the shared
  secret in the header `x-ingest-secret` (or as a Bearer token). The value lives in two places and nowhere else: the
  function secret `INGEST_SECRET` (set through the Management API, `POST /v1/projects/{ref}/secrets`, by the session;
  never in the repo, never printed) and Vault, as the secret `ingest_secret` (`select vault.create_secret(...)` through
  the query endpoint), which the two pg_cron jobs read on every call (`migrations/20261011140000_ingest_secret.sql`,
  `cron.alter_job`, the jobs keep their ids and schedules). A wrong or missing header is a 401; no secret set is a 503,
  so a fresh project is closed until someone opens it on purpose. The comparison is constant time. To rotate: a new
  `vault.update_secret` plus the same value in the function secret, in that order, and the next cron call carries it.
- **`register-league`** (gated by the invite code) sends the secret when it kicks a league's first ingest.
- **`tabs`** is public and read only, and serves only `TAB_ALLOW`: the tabs the app reads from Supabase behind
  `?data=supabase` (`src/data/tabs.js` `TABS` less `SHEET_ONLY` and the EA tabs, plus Meta). Anything else is a 403:
  FC27 and EA Map (EA data), Managers (logins), Social and Posts (the web app's own tabs, never on Supabase anyway),
  Specials (the web app's address; the app reads it from the Sheet whatever the source), Ratings, Grades, Draft Board,
  MOTM, League. `/league/{id}/config` serves the league config without `manager`, `faqFace` or `legacyDatasource` (since
  wave 13 it is the league.json shape, with `mgr` as the first name and the last initial). The parity
  report compares the served tabs only (`parity.js` `UNSERVED`).
- **Running the ingest by hand** needs the secret: a session that holds it in a file sends
  `curl -H "x-ingest-secret: $(cat FILE)" https://vcokquhzqpqvwrybndnr.supabase.co/functions/v1/ingest`; without it the
  function says so. Proof after the deploy of 11 Oct 2026: see `docs/runs/2026-10-11-s1-privacy-security.md`.

## Working on the project from a session (no PC)

- **Read anything:** the Management API with the environment's network secret for `api.supabase.com` (the proxy
  adds the token; never print it). Read-only SQL: `POST /v1/projects/vcokquhzqpqvwrybndnr/database/query` with
  `{ "query": "select ..." }`.
- **Change the code:** edit `supabase/functions/<name>/`, run `node tests/supabase.js`, push to `main`. The workflow
  `.github/workflows/supabase.yml` (Actions: Supabase functions) tests the folder and deploys every function with the
  CLI (`supabase functions deploy --use-api`, the settings in `supabase/config.toml`) using the repository secret
  `SUPABASE_ACCESS_TOKEN`. The run's last step lists each function's new version. A function is live the moment the
  run is green; the next cron call runs it. Never deploy by hand from a laptop again: the repo is the source of truth.
- **Change the schema:** write `supabase/migrations/<timestamp>_<name>.sql` (additive only: the test refuses a drop,
  a delete, a truncate or row-level security turned off), apply it through the query endpoint, and commit the file.
  The workflow does not apply migrations (that needs the database password, which no session holds).
- **Repair data:** a one-off fix (a block rewritten from the Sheet, a row added) is a file under `supabase/repairs/`
  with the SQL or the script that made it, dated, applied through the query endpoint by the session, and noted in
  BUGS.md. Take a backup first: `select * from public.<table>` as JSON under `supabase/backups/<date>/`.
- **Check the result:** `node fplgg/tools/parity/parity.js` compares every tab with the Sheet now; the workflow
  Supabase parity does the same every 3 hours.
- **Run the ingest now:** `GET https://vcokquhzqpqvwrybndnr.supabase.co/functions/v1/ingest` with the header `x-ingest-secret` (what the cron calls; without the header it refuses, S1).

## Where the ingest and the Sheet differ (BUGS.md #29) and what fixes each

| Gap | Fix |
|---|---|
| Standings `Waiver pick`, Matchweeks `Waivers (UTC)`, Clubs `Str H` and `Str A` | the transform writes the columns Code.gs v3.19 and v3.22 added |
| Transactions `Result` with an em dash, `do` unmapped | the transform carries Code.gs's `TX_RESULT` labels |
| Players and Rosters `Nation` blank for 510 players | the nation top-up reads pulselive's season players list, as Code.gs does since September |
| Fixture BPS missing | the transform builds the tab from the live feed's fixtures (Code.gs v3.21) |
| Specials: no `API URL` row, POTM rows blank | the ingest keeps the rows it has, syncs POTM from `potm.json` on `release` as Code.gs v3.30 does, and the API URL row is a one-off repair |
| Predictions GW2 missing, GW Stats and GW Log GW1 differing (written on 31 Aug from the then-current feed) | one-off repairs from the Sheet's rows (`supabase/repairs/`) |
| Managers, Social, Posts | not the ingest's: the web app writes them (logins, social); they move with Code.gs's jobs later (B3) |
| The classic feeds missing from an hourly run (11 Oct 2026: 14:07, 16:07, 19:07 UTC), which blanks Clubs `Str H` and `Str A`, Players `EP next`, the next Predictions block's `EP`, Rosters `TOTW` and sets Club Fixtures `Mins` to the draft feed's 0 | `getJson` asks a feed up to four times (waits of 1, 3 and 8 s) on an error status or a failed fetch, and the reply names each classic feed's last status and tries (the branch `claude/vigilant-euler-vu7rh7`, 7f2b8a6, for main after the GW6 window) |

## What was done on 10 Oct 2026 (Q8) and what is left

- 19:38 UTC: the five functions redeployed from the repo unchanged (Supabase functions run 1, every function one
  version up). 19:42: the ingest fixes deployed (run 2). 19:44 and 19:46: the ingest run by hand (`GET .../ingest`,
  what the cron calls): 18 tabs, Fixture BPS 186 rows, the POTM rows written (Groß, September 2026), 944 nations
  cached. Repairs through the query endpoint: the `API URL` row appended to Specials (19:42), Predictions GW2 inserted
  from the Sheet (19:45, `supabase/repairs/sheet-block.js`). The parity report: 7 of 18 agreeing at 19:28, 11 at the
  end (the two Nation cells left were players pulselive's list lacks; the fallback table carries them since the third
  commit, so the next hourly run closes them; confirmed at 19:51 after one more run: 0 Nation cells differ).
- Left: the frozen GW1 blocks of GW Stats (22 cells) and GW Log (6 rows each way, 17 cells), both written by the
  ingest on 31 Aug 2026 from the then-current feed. The repair is one command each, generated from the Sheet:
  `node supabase/repairs/sheet-block.js --tab "GW Stats" --gw 1 --block 1 --final --apply` and
  `node supabase/repairs/sheet-block.js --tab "GW Log" --gw 1 --block 1 --final --league-key dfb6f97f-9dbf-419e-ac49-2f725cdf4423 --apply`;
  the builder's permission check refused a rewrite of existing rows in this run, so the manager or Parker runs them
  (without `--apply` the script prints the SQL). Managers, Social and Posts are the web app's tabs (B3).

## What the reports over GW6 found (11 Oct 2026, B2)

- The parity report of 19:41 UTC (run 12) read 5 of 12 served tabs agreeing. The new gaps all come from one cause: pg_net's log of the ingest's
  replies (`select created, content::text from net._http_response where content::text like '%classicOverlay%' order by id desc`, through the
  Management API's query endpoint) shows `classicOverlay {used 0, seen 0}` on the hourly runs of 14:07, 16:07 and 19:07 and seen 667 on every
  other run of the day, so three hourly runs had no classic bootstrap, and `getJson` gave null for an optional feed on any error status without a
  retry or a record of the status. `ingest_runs` shows every run ok.
- The fix (the branch `claude/vigilant-euler-vu7rh7`, commit 7f2b8a6; `tests/supabase.js`): every feed is asked for up to four times (waits of
  1, 3 and 8 s) on an error status or a failed fetch, a 4xx other than 429 is final, and the reply carries
  `classic: { boot, fixtures, dream, live }` with each feed's last `status` and `tries` (`null` when it was not asked for). After the merge, the
  :07 replies say what FPL answers; a 403 or 429 there means moving the hourly job off :07 (`cron.alter_job`, a migration).
- To read the statuses: `select created, content->'classic' as classic from net._http_response where content ? 'classic' order by id desc limit 12`.
