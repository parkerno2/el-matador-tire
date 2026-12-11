# Matchweek architecture (ROADMAP C4, 10 Oct 2026)

How the pieces fit, for someone who has to run or change Matchweek without having built it. CLAUDE.md at the repo root has the rules; this page has the shape. Where this page and the code disagree, the code is newer: every path and Script Property named here is checked against the repo by `tests/app-docs.js`, but behaviour is only as current as the last person who read it.

Rule zero (Parker, October 2026): everything runs without his computer. Every piece below runs in Google's, GitHub's or Cloudflare's cloud, and the only hand steps left are a push to `main`, a Script Property in the Apps Script editor, or a tap in the app.

## The pieces

```
FPL Draft API ──> Code.gs (Apps Script, triggers) ──> the Google Sheet (tabs) ──> the app (GitHub Pages)
                     ^   |                                    ^                      |
   phones (logins,   |   |  Claude (articles, the            |                      |  facts (showfacts, artfacts)
   facts) ───────────┘   |  show script), ElevenLabs (voice)  |                      v
                         v                                    |              the Facts bot (Action, facts branch)
                   hidden tabs: Articles, ShowScripts, ShowAudio, Posts ...

GitHub Actions: Build Matchweek app, Code.gs tests and release, Monitor, Facts bot, Supabase parity, Supabase functions
Cloudflare Worker (matchweek.gg): the public site, the demo, the status page, cron that starts the Monitor and the Facts bot
Supabase (vcokquhzqpqvwrybndnr): the second data pipeline (its functions and schema under supabase/), compared with the Sheet by the parity report (ROADMAP B)
```

| Piece | Where | Runs on | Deploys by |
|---|---|---|---|
| The league app | `fplgg/tools/matchweek/` (source), the six root files `index.html app.js app.css core.js sw.js manifest.webmanifest` (build) | GitHub Pages, https://parkerno2.github.io/el-matador-tire/ | a push to `main` under `fplgg/tools/matchweek/` or `fplgg/tools/demo/`; `.github/workflows/matchweek.yml` builds and commits the six files and the demo |
| The backend | `Code.gs` | Google Apps Script bound to the league's Sheet, as a web app | a push to `main`; `.github/workflows/codegs.yml` runs every suite and fast-forwards `release`; the script's hourly self-update installs `release` |
| The data | the public Google Sheet `1rIj4A3-lkSfg1rTuAh3yJL-K7LP4EOYkwWZiItZaoHk` | Google Sheets; read by anyone over gviz | Code.gs writes it |
| matchweek.gg | `site/public/` (pages), `site/worker.mjs`, `site/wrangler.jsonc` | Cloudflare Workers | Cloudflare Workers Builds on every push to `main` that touches `site/` |
| The demo league | `site/public/demo/` (build), `fplgg/tools/demo/` (generator) | matchweek.gg | written by the Build Matchweek app workflow with the root build, and once a day for the snapshot |
| The cloud jobs | `fplgg/tools/monitor/`, `fplgg/tools/factsbot/`, `fplgg/tools/parity/` | GitHub Actions | `.github/workflows/monitor.yml`, `facts.yml`, `parity.yml` |
| The show scripts | `show/gw<N>.json` | read by Code.gs from `main` | a push |
| Player images and voices | `faces/`, `voices/`, `press/` | GitHub Pages with the app | a push |

## The data: the Sheet and its tabs

The Sheet is the data store and the only thing every piece shares. Code.gs rewrites the FPL tabs from the Draft API on a trigger (`refreshAll` every hour, `liveTick` every 10 minutes while a match is on, and since v3.34 the live cells every minute while a match is in play, `liveFastTick`); the app reads them over gviz (`gviz/tq?tqx=out:csv&sheet=<Tab>`, or `out:json` in the app) with no login. Anything not yet public (a draft article, a rewrite in progress) is stored encrypted (`EMT_ART_SEAL`), because a hidden tab is still readable by anyone with the Sheet id.

The tabs the app's engine reads, with the columns the header guard requires, are the `TABS` list in `fplgg/tools/matchweek/src/data/tabs.js`: Rosters, Standings, H2H Fixtures, Matchweeks, Club Fixtures, Clubs, Specials, EA Map, FC27, Transactions, Predictions, GW Stats, Players, GW Log, Managers, Social, Posts, Fixture BPS. A tab whose header does not match is refused (the app shows an empty state, never another sheet's rows: gviz answers an unknown tab name with the first sheet, BUGS.md #5). GW Stats is read with a query that leaves out rows nothing uses (#3).

Who writes what:
- **From FPL, by Code.gs:** Rosters, Standings, H2H Fixtures, Matchweeks (with the waiver deadline), Club Fixtures, Clubs (with FPL's difficulty in `Str H` and `Str A`), Transactions (the waiver and free-agent moves and, since v3.33, the league's trades: Type `Trade`, `In` and `Out` the players the proposing team received and gave), Predictions, GW Stats (since v3.33 with `I`, `C`, `T`, `ICT` and `Explain`, the gameweek's points breakdown, after `Final`), Players (since v3.33 with the season's `I`, `C`, `T`, `ICT` and `ICT rank` on the end), GW Log (one block a finished gameweek, appended once: each team's lineup after FPL's automatic substitutions, `Started` `XI` or `BEN`; since v3.40 with `Sub` on the end, FPL's own list of those substitutions from the same read: on a lineup row the `Code` of the other man, so an `XI` row with one came on for him and a `BEN` row with one was replaced by him, a hyphen when the list was read and he is in none, blank when nothing is known, which is a row logged before v3.40 and not checked yet, a team whose list could not be read, or a row with no place in that week's lineup; always text; the gameweeks logged before v3.40 are filled in place by `emtSubsBackfill`, the `Sub` cells only, two gameweeks a refresh, never beside a match, until `EMT_GWLOG_SUBS` says every one is done; the Supabase ingest writes the same cells, `supabase/functions/ingest/transform.esm.js`, and fills its stored blocks one gameweek a run; the app's past matchup page reads it, `src/pages/matchday/past.js`), Fixture BPS (per-match BPS for a double gameweek), Meta (the last refresh, read by the app's stale banner and the parity report). Columns added later always go on the end and every reader finds a column by its name.
- **By phones through the web app:** Managers (logins, colours, display names), Specials (the `API URL` row the app reads the web app's address from; its `POTM player` and `POTM month` rows are written by Code.gs from `fplgg/tools/matchweek/data/potm.json` on the `release` branch, v3.30, a hand edit for the same month kept), Errors (what phones reported), Usage (hidden, v3.33: app opens counted per gameweek, `GW`, `Opens`, `First (UTC)`, `Last (UTC)`), Usage teams (hidden, v3.38: the same opens per gameweek and the team the app follows, `GW`, `Team`, `Opens`, `Last (UTC)`; read by the commissioner alone).
- **No longer written (the Feed, cut on 5 Dec 2026, Code.gs v3.36):** Social (the press room's quotes, reactions, poll votes, the rumour mill) and Posts (the voices' posts). Both stay as they are: the show writer still reads a week's quotes from Social and the notes (running jokes, storylines) in Posts.
- **By the pipelines:** Articles and ArticleWork (recaps and previews), ShowScripts, ShowAudio and ShowFacts (the Gameweek Show), RecapFacts (recap facts). The engine never reads these; the app asks the web app for them.
- **Frozen:** EA Map and FC27 (the EA ratings for the league's own app; the demo and any `house` league read neither, ROADMAP C3).

## The app

`fplgg/tools/matchweek/` is the source of truth (its README has the file map). `ci-build.sh` bundles `src/` with esbuild into `app.js`, concatenates `src/css/*.css` into `app.css`, and writes `core.js` as the `const LEAGUE={...}` header from `league.json` (checked by `tools/league.js`) followed by the engine `core.gen.js`. The engine is a classic script extracted from the old app's source in `src-prod/` (`tools/extract.js`); an engine change goes in both `src-prod/` and `core.gen.js` by hand, and the tests hold them in step.

The app is four pages on the bottom bar behind a hash router (`src/main.js`: Matchday, My team, League, Stats) plus an article page (`src/pages/article.js`, `#/article/<recap|preview>/<id>`, pushed from Matchday) with bottom sheets (`src/sheets/`: player, manager, identity, search, menu, kit). The Feed was cut on 5 Dec 2026 (its old addresses land on Home, an old article address on the article). `src/feed/` keeps what outlived it: the articles' reader (`src/feed/article.js`, `src/feed/articles.js`) and each article's line on Home and on its gameweek (`src/feed/gwarticles.js`), the Gameweek Show's player and its facts (`src/feed/showplay.js`, `src/feed/showsync.js`, `src/feed/facts.js`, `src/feed/showfacts.js`), and Jive's to-do and selection call on My team (`src/feed/index.js`, `src/feed/render.js`). Stats (`src/pages/stats.js`, `src/pages/stats/views.js`, the catalogue `src/pages/stats/board.js`; league-first since wave 8, 6 Dec 2026) draws `src/data/insights.js` `leaders()`, one number a manager for each of seventeen stats over the finished gameweeks, as leader cards in four groups (Results, Positions, Scoring, Decisions); each card opens the stat sheet (`src/sheets/stat.js`: the stat's one line definition, your place and the gaps, the eight ranked, the detail that explains it, a swipe or the arrows to the next stat of the group). `src/data/tabs.js` is the data layer: the Sheet by default, Supabase behind `?data=supabase` (ROADMAP B3), the frozen JSON tabs in the demo (`__MW_DEMO__`), the header guard, the stale banner. `src/errors.js` posts script errors to the web app (`clienterror`), rate-limited, with no personal data.

The config is `league.json` (ROADMAP C1): teams, aliases, derbies, seeded series, Manager of the Month periods, the pot and `ratings` (`ea` or `house`). Another league is another `league.json` and another Sheet. Since wave 12 (8 Dec 2026, "a stranger's league works") nothing league-specific is left in the code: the Sheet id (`sheet`), the FPL id (`fpl`), each team's crest (`crest`: its colours and SVG emblem; a team without one wears its initials), colour preset (`preset`) and shape (`shape`), the hand-built article pages (`recaps`, `previews`), the market on one team finishing last (`market`), the league's rules sentence (`rules`), the classic app (`classic`) and the gag faces (`faceSwap`) are all in `league.json`, and last season's form tails come from the history. Everything but the name and the teams' `mgr`, `first`, `ini`, `short` and `col` is optional, each with its own behaviour when absent (`tools/league.js` lists them): no `pot`, no prize lines and no money boxes; any number of prize places (`pot.places`) and the halfway gameweek (`pot.halfGw`); no `periods`, no Manager of the Month (no MOTM tab; the scores grid moves to the Table); no `derbies`, Derbies is the head-to-head of every pair, unnamed. A league is 2 to 16 teams. An odd one has no bye: FPL Draft adds an average team so every manager has a fixture, scoring the league's average for the gameweek (the FAQ at draft.premierleague.com/en/help, read 8 Dec 2026). The engine's `avgFixtures` (core.gen.js, src-prod/v12.js) names that side `AVG` ("Average") whatever the Sheet holds for it (a blank, 0 or an entry id the league does not know), always as the away side, and fills a finished one's missing score with the rounded mean of the managers' scores; its live score, projection and win chance are the managers' means (`isAvg` wrappers). The match counts for the real side in every table; League average has a neutral grey mark (`UI.avgMark`, on tokens), no record, no form, no sheet, and is never in the all-play, the luck, a series, the records, Manager of the Month or All-time. `fplgg/tools/demo/synth.js` builds a synthetic league of any size from the demo snapshot (`tests/app-anyleague.js` renders every page on 6, 7, 9, 10, 12 and 16 managers).

The service worker (`sw.js`) is network-first for pages and code and cache-first for images; `?v=BUILD` on the two scripts busts caches on every build. The demo has no service worker.

## The rights-clean mode and the clean rating

The commercial review (27 Sep 2026) named four things that belong to someone else: EA-style ratings under the cards, Premier League photos and crests hot-linked from `resources.premierleague.com`, "FPL" in names and copy, and copy that claims the data comes live from FPL's API. Two settings in `league.json`'s `brand` (wave 12, 8 Dec 2026) answer them. El Matador has no `brand` and keeps today's app.

`"clean": true` is the rights-clean mode, on in the demo (`fplgg/tools/demo/names.js`; `fplgg/tools/demo/build-demo.js` with `--no-clean` builds today's ratings and words for a side-by-side):

- **The rating** is the clean rating below; no EA tab is read (`src/data/tabs.js` `HOUSE`) and no Rosters OVR or FC27 figure can move a card.
- **The words** name nobody else's product as ours: every string that said FPL or the Premier League goes through `UI.say(today's, clean)` (`src/ui.js`), so "Opens FPL Draft" becomes "Opens the Draft game" and the data paragraph no longer says the FPL Draft API. The link out to the official game stays.

`"images": "official" | "own"` is the pictures, `official` when missing and in the demo (Parker, 8 Dec 2026: "I'd prefer to use the API photos and badges and favicons and nationalities wherever possible for the actual product"):

- **official**: FPL's player photos (an FC cutout first where the league keeps one), the Premier League's club badges (a club's favicon where the Clubs tab has no badge code), and the app's own flags under `icons/flags/` with flagcdn.com behind them, as before. Our own designs stand in only where one is missing or fails to load, so a failed picture always looks designed: a badge's `onerror` (`CMFAIL`) puts our club mark in its place (`CLUBMARK`, `clubMark`: the three-letter code on the club's colours, an inline SVG, the letters 4.5:1 on the fill), and a face or Plate without its photo wears the player's two initials on a designed disc or medallion (`faceIni`: the first and last word of his full name, or the two of a short name like J.Timber). A failed badge (`BADGEBAD`) or photo (`FACEBAD`) is drawn as the fallback at once on the next redraw, and both sets are emptied every ten minutes and when the phone comes back online, so no failure is pinned; the image warm-up and the service worker's image cache work as they did.
- **own**: no picture from another site at all: no photo (`faceUrls` is empty), every club wears its mark, a flag is the app's own file with no flagcdn.com fallback, and nothing is warmed from the Premier League. `fplgg/tools/demo/build-demo.js` with `--own-images` builds it; the gallery fails on any picture requested from another site under it.

`src/css/16-marks.css` styles the marks, faces and medallions on the tokens.

**The clean rating** (`cleanTable`, `cleanOvr` in `core.gen.js`, the same in `src-prod/base.js`) is built from FPL's own public numbers alone, position by position, from the Players tab:

1. The reference set is the position's regulars, the players with 270 minutes or more (`ICT_MIN`); in the first weeks, while fewer than ten have that many, everyone who has played.
2. Three numbers are each placed among the reference set as a share from 0 (the lowest) to 1 (the highest), ties at their middle: his season ICT index, his points per 90 (his points plus 270 minutes at the regulars' average rate, over his minutes plus 270, so a few good games cannot top the list) and his minutes.
3. His form score weighs them 45, 35 and 20 (`CLEAN_W`); a keeper's ICT is mostly saves, so a keeper is points per 90 and minutes, 60 and 40.
4. The form counts in full from 900 minutes (`ICT_FULL`); below that, the rest is his place in FPL Draft's own ranking (the Draft rank column) among the same players, so a new signing or a star back from injury starts where the game ranks him. A player FPL marks unavailable (status `u`, gone from the league) gets no such start.
5. The position is ranked by that score, ties sharing a place, and the place is read off the house ladder (`HOUSE_POOL`, `CLEAN_CURVE`): the place as a share of a club XI's worth of the position (keepers 20, defenders 80, midfielders 80, forwards 40), with straight lines between the anchors 94, 85, 78, 65, 62, 55 and 40 at 0, a tenth, a half, the whole pool, an eighth past it, twice and four times it. So the best at a position is 94, the top tenth of the pool is 85 and over (elite), the top half 78 and over (gold), and the Plates' tiers keep their meaning on the same 40 to 99 scale (form adds -3 to +5). It replaces the ICT blend: the ICT index is inside it already.

On the demo league (GW15 snapshot of 7 Dec 2026) it ranks the 333 regulars much as the projection-based house rating did (Spearman 0.91; all 679 players 0.84; the 120 rostered 0.66); the movers are performance over reputation (a midfielder with 106 ICT and 69 points in 1,062 minutes rises from 74 to 88; the keeper the projection rated best, at 94, falls to 81 on 68 points in 1,239 minutes, behind keepers with more points per 90).

## The backend: Code.gs

One Apps Script file bound to the Sheet, deployed as a web app (Execute as Me, Anyone). Its address is the Specials tab's `API URL` row. Three time-based triggers, installed by `setup()`:

| Trigger | Every | Does |
|---|---|---|
| `refreshAll` | hour | rewrites the FPL tabs, Meta's `updated`; the Player of the Month rows of Specials from the repo's `fplgg/tools/matchweek/data/potm.json` (`emtPotmSync`, one read an hour; `?health=1` `potm`) |
| `liveTick` | 10 min | keeps `liveFastTick` on while a club match is on or 15 minutes away, by the Club Fixtures tab's kick-off times (`liveWindow`), and runs the full refresh when the light one has not worked for 12 minutes (v3.34; before, every 10 minutes); `?health=1` `data.live` and `liveWhy` say so |
| `liveFastTick` | 1 min, only around matches | the light refresh (`emtLiveRefresh`, v3.34): the draft and classic live feeds and the gameweek's fixtures in, the live cells out (Rosters GW pts and GW mins, Club Fixtures, the gameweek's GW Stats block, Fixture BPS in a double gameweek, Meta's Updated); every minute in play, every 5 minutes otherwise; turns itself off; `?health=1` `data.fast` and `data.runtime` |
| `aiTick` | 15 min | `showWriterTick` (the show script), `showTick` (the voice), `articleTick` (recaps and previews), `selfUpdateTick` (install `release`), each in its own try and its own lock |

The web app answers `GET` with `?health=1` (the pipelines' state, no secrets), `?articles=1` and `?article=<id>` (live articles), `?show=<gw>` (the show's takes); and `POST` actions through `emtHandle`: `login`, `claim`, `save`, `reset`, `status`, `refresh` (logins and profiles), `social` (the Feed's reactions, votes, quotes and rumours until v3.36; now answered closed and nothing written, for a phone still on the old app), `showfacts`, `artfacts` (the facts), `articles`, `articlemod` (the commissioner's approve, rewrite, take down), `clienterror`, and since v3.33 `past` (a player's earlier seasons from FPL's classic element-summary, cached; no login), `hit` (one app open for a gameweek, counted in the Usage tab; no login; since v3.38 with the team the app follows, also counted in the hidden Usage teams tab) and `usage` (the opens per gameweek and, since v3.38, per team, the commissioner only, signed in). A manager signs in with a team and a PIN; PIN hashes live only in Script Properties (`EMT_SECRET`, `EMT_PIN_<team>`), never in a tab.

The writers and their contracts are in ARTICLES.md (recap and preview: the facts, the research through the Message Batches API with web search, the article JSON, the checks, auto-publish and review mode) and in the Code.gs header's CHANGELOG (the show's writer, punch-up, voicing cap and credit guard; the feed writer, retired in v3.36). Every writer has a model chain (`EMT_SHOW_MODEL`, `EMT_ARTICLE_MODEL`, `EMT_PUNCH_MODEL` first, then the defaults in the code), so a retired model falls through by itself. TONE.md is the voice bible every prompt carries.

The keys live in Script Properties and nowhere else: `ANTHROPIC_API_KEY` (every writer) and `ELEVENLABS_API_KEY` (the show's voice). Nothing in the repo, the Actions or the Worker holds either. The Script Properties that change behaviour are listed in RUNBOOK.md.

The self-update (`selfUpdateTick`, since v3.16): every hour the script fetches `Code.gs` from the `release` branch on raw.githubusercontent.com, and when the copy differs from the editor's and the first `vX.Y` after `CHANGELOG` in its header is not older than the running `EMT_VERSION`, saves it through the Apps Script API, makes a new version and redeploys the web app in place (the deployment at the `API URL`, or `EMT_SELF_DEPLOYMENT`). `?health=1` `self` says `current: vX.Y`, `updated to`, `refused` (the repo copy throws as it loads, or carries an older version; nothing changed), `off` (not set up), `half` (the code is in, the web app switches on the next check), `drift` (edited by hand since the last update; left alone until the repo changes) or `error`. The version is why every Code.gs change bumps the first CHANGELOG entry and `EMT_VERSION` together.

## The cloud jobs (GitHub Actions)

| Workflow | File | When | What |
|---|---|---|---|
| Build Matchweek app | `.github/workflows/matchweek.yml` | a push under `fplgg/tools/matchweek/` (docs excepted) or `fplgg/tools/demo/`; daily 06:41 UTC; dispatch | `npm ci`, `ci-build.sh`, `fplgg/tools/demo/build-demo.js`, then commits the six root files and `site/public/demo/` as `el-matador-build` |
| Code.gs tests and release | `.github/workflows/codegs.yml` | a push touching `Code.gs`, `tests/`, the app's `src/`, the engine, the cloud jobs or the Worker; dispatch | `node --check`, every `tests/codegs/*.js` and `tests/*.js` by pattern (helpers skipped, at least 20 suites), then fast-forwards `release` to the commit |
| Monitor | `.github/workflows/monitor.yml` | every 15 min; dispatch | `fplgg/tools/monitor/monitor.js`: the app loads, the Sheet and `?health=1` answer, the data is fresh (2 h, 20 min live), the FPL API answers, the self-update is not refused or in error, no error spike; a check that fails twice 4 min apart opens one issue labelled `outage` assigned to the repo owner, closed on recovery |
| Facts bot | `.github/workflows/facts.yml` | minute 23 every 3 h; dispatch | `fplgg/tools/factsbot/factsbot.js`: loads the live app headless, computes the preview and recap facts with the app's engine, commits `facts/*.json` and `facts/index.json` to the orphan `facts` branch |
| Supabase parity | `.github/workflows/parity.yml` | minute 41 every 3 h; dispatch | `fplgg/tools/parity/parity.js`: every engine tab from the Sheet and from Supabase's public `tabs` function, compared; the report is the run's summary and an artifact |
| Supabase functions | `.github/workflows/supabase.yml` | a push to `main` under `supabase/functions/` or `supabase/config.toml`; dispatch | `node tests/supabase.js`, then the Supabase CLI deploys every function under `supabase/functions/` to the project with the repository secret `SUPABASE_ACCESS_TOKEN` (bundled server side); the last step lists each function's version. The schema (`supabase/migrations/`) is applied by the session that writes it, through the Management API (`docs/SUPABASE.md`) |
| Preview Matchweek app | `.github/workflows/preview.yml` | a push to the `preview` branch; dispatch | the same gate as Code.gs tests and release, `ci-build.sh` (the six files restored), then `fplgg/tools/preview/build-preview.js` and a commit of the folder `/preview/` on `main`, so GitHub Pages serves that branch's app at `/el-matador-tire/preview/` for Parker's eye on the live data; the league app is untouched (`sw.js` passes `/preview/` requests straight to the network) |
| Build app | `.github/workflows/build.yml` | the old app's paths; dispatch | the classic app (`classic.html`), kept for rollback; it never writes `index.html` |

GitHub runs this repo's scheduled workflows hours late (BUGS.md #26). The Worker's cron (`site/wrangler.jsonc`) starts the Monitor and the Facts bot on time through the workflow_dispatch API once its `GITHUB_TOKEN` secret is set; `https://matchweek.gg/__worker` says whether it is.

## Branches

| Branch | Holds | Written by |
|---|---|---|
| `main` | everything; the app's source, Code.gs, the site, the docs, the builds | people and Claude sessions (pushes), the build workflow (the six root files and the demo), the preview workflow (the folder `/preview/`) |
| `preview` | a build for Parker's eye before it reaches the league: the app's source with a change he asked to see first | Claude sessions; the preview workflow publishes it as the folder `/preview/` on `main`, and a merge into `main` ships it |
| `release` | the last `Code.gs` that passed every suite; the live script installs from it | the Code.gs tests and release workflow only, fast-forward only |
| `facts` | `facts/*.json`, the Facts bot's output; orphan, so `main` stays clean | the Facts bot only |

Never push to `release` or `facts` by hand, and never force-push.

## The public site and the demo

`site/public/` is matchweek.gg: the landing page (Add your league and Open your league), `join/` (Add your league: an invite code and the league's link or id, posted to Supabase's `register-league`; wave 13. A team's link works too since wave 15: `league-id.js` reads whatever is pasted, and for a team's link its `resolve` asks Supabase's `league-lookup?entry=<team id>` which league the team plays in; the rules are `supabase/functions/_shared/lookup.js`, which reads FPL Draft's public team endpoint and the league's details, names a league only when FPL lists exactly one for the team and that league lists the team, and answers what `league-lookup?id=<league id>` answers plus `via`), `setup.html` (retired, forwards to `join/`), app/ (the product build, written by `fplgg/tools/matchweek/product-build.sh`; the Worker serves it at `/l/<league id>/` with the league's config composed in front of the engine, `site/README.md`), `status.html` (reads `?health=1`, the facts index and the open outage issues in the browser and says in words what is working), the legal pages, the sample recaps and `demo/`. The Worker serves them untouched and answers `/__worker`. The demo is the current app built with `__MW_DEMO__` on a frozen, anonymised snapshot: every real team, manager and first name becomes a fictional one derived from the rows themselves, players and clubs stay real, no EA asset is carried, every write is off; the build's leak check reads the real names from the live Standings tab when it runs and fails on any of them under `site/public` (`fplgg/tools/demo/README.md`).

## The trust model

- The Sheet is public and read only to the world; only Code.gs writes it.
- The web app writes only what a signed-in manager asked for; the commissioner (`EMT_COMMISH`, Cold Palmers by default) alone can approve, rewrite or take down an article.
- The repo is the trust anchor for code and facts: the live script installs only a commit that passed the gate, and reads facts files from a branch only the Facts bot writes.
- No secret is in the repo, a prompt, a message, an Action or the Worker, apart from the Worker's own `GITHUB_TOKEN` for dispatching workflows. The two API keys are Script Properties Parker sets.
- Nothing fetches new player faces; the public demo carries no EA asset.

## Tests

Plain Node, no dependencies, all in `tests/`: `tests/codegs/*.js` load Code.gs in a vm with mocked Apps Script services (one file per version, `harness.js` shared); `tests/app-*.js` load the app's modules in a vm; `tests/factsbot.js`, `tests/monitor.js`, `tests/parity.js`, `tests/worker.js`, `tests/status.js` cover the cloud jobs, the Worker and the status page; `tests/app-docs.js` checks that this page, RUNBOOK.md and the READMEs name only files, workflows and Script Properties that exist. CLAUDE.md lists what to run before a push; the gate runs all of it.
