// The Supabase side of the repo (ROADMAP B1, Q8): the functions under supabase/functions/ are the ones the deploy
// workflow ships, the folder carries no key, the migrations only add, and the ingest's pure transform builds the
// tabs the Sheet has, column for column (BUGS.md #29). Plain Node, no network.
//   node tests/supabase.js
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + info : '')); };
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const exists = p => fs.existsSync(path.join(ROOT, p));

/* ---------- the folder ---------- */
/* a folder whose name starts with an underscore is shared code the CLI bundles into the functions that import it and
   never deploys as a function (wave 13: _shared) */
const FN = fs.readdirSync(path.join(ROOT, 'supabase/functions')).filter(f => !f.startsWith('_') && fs.statSync(path.join(ROOT, 'supabase/functions', f)).isDirectory()).sort();
check('five functions, each with an index.ts', FN.join() === 'ingest,league-lookup,register-league,seed-statics,tabs' && FN.every(f => exists('supabase/functions/' + f + '/index.ts')), FN.join());
const SHARED = fs.readdirSync(path.join(ROOT, 'supabase/functions/_shared')).sort();
check('_shared holds the five pure modules the functions import (no index.ts, so it is never a function)', SHARED.join() === 'ingestplan.js,leaguecfg.js,lookup.js,register.js,tabsapi.js', SHARED.join());
const cfg = read('supabase/config.toml');
const cfgFns = (cfg.match(/^\[functions\.([a-z-]+)\]/gm) || []).map(l => l.replace(/^\[functions\.|\]$/g, '')).sort();
check('config.toml names exactly those functions', cfgFns.join() === FN.join(), cfgFns.join());
check('every function is called without a JWT in config.toml (verify_jwt = false), as deployed; each is gated in its own code', (cfg.match(/verify_jwt = false/g) || []).length === FN.length && !/verify_jwt = true/.test(cfg) && /INGEST_SECRET/.test(cfg) && /allowlist of tabs/.test(cfg));

/* ---------- no key anywhere under supabase/ or in the workflow ---------- */
const walk = d => fs.readdirSync(path.join(ROOT, d)).flatMap(f => { const p = d + '/' + f; return fs.statSync(path.join(ROOT, p)).isDirectory() ? walk(p) : [p]; });
const files = walk('supabase').concat(['.github/workflows/supabase.yml']);
const leaks = files.filter(f => { const t = read(f); return /sbp_[A-Za-z0-9]{20,}/.test(t) || /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/.test(t) || /sb_secret_|sb_publishable_/.test(t) || /postgres(ql)?:\/\/[^\s'"]*:[^\s'"]*@/.test(t); });
check('no access token, API key, JWT or connection string in supabase/ or the workflow (' + files.length + ' files)', leaks.length === 0, leaks.join(', '));
const envOnly = FN.every(f => { const t = read('supabase/functions/' + f + '/index.ts'); return !/SERVICE_ROLE_KEY\s*=|SUPABASE_URL\s*=\s*['"]/.test(t); });
check('the functions read their keys from Deno.env only', envOnly);
/* ---------- S1, 11 Oct 2026: the write functions require the shared secret, the read function serves an allowlist ---------- */
const guardRe = /function secretOk\(req: Request\)[\s\S]*?Deno\.env\.get\('INGEST_SECRET'\)[\s\S]*?status: 503[\s\S]*?x-ingest-secret[\s\S]*?status: 401/;
['ingest', 'seed-statics'].forEach(f => {
  const t = read('supabase/functions/' + f + '/index.ts');
  const serve = t.indexOf('Deno.serve(async (req) => {');
  check(f + ': refuses without the secret (503 when none is set, 401 when wrong), compared in constant time, as the first thing Deno.serve does', guardRe.test(t) && /diff \|= \(a\[i\] \?\? 0\) \^ \(b\[i\] \?\? 0\)/.test(t) && serve > 0 && t.slice(serve, serve + 200).includes('const gate = secretOk(req);\n  if (!gate.ok) return Response.json({ ok: false, error: gate.error }, { status: gate.status });'));
});
const reg = read('supabase/functions/register-league/index.ts');
check('register-league sends the secret when it kicks the first ingest, and its note claims nothing live and has no em dash', /fetch\(ingestUrl, \{ headers: \{ 'x-ingest-secret': Deno\.env\.get\('INGEST_SECRET'\) \?\? '' \} \}\)/.test(reg) && !/is live|goes live|fills in about two minutes/.test(reg) && !/[\u2013\u2014]/.test(reg.replace(/\/\/[^\n]*/g, '')));
const tabsFn = read('supabase/functions/tabs/index.ts');
const tabsSrc = read('fplgg/tools/matchweek/src/data/tabs.js');
const appT = new Function(tabsSrc.replace(/^export (function|const|let)/gm, '$1') + '\n;return { TABS, SHEET_ONLY, DEMO_EMPTY };')();
const servedWant = Object.keys(appT.TABS).filter(t => !appT.SHEET_ONLY.includes(t) && !appT.DEMO_EMPTY.includes(t)).concat('Meta').sort();
const allowM = /const TAB_ALLOW = new Set\(\[([\s\S]*?)\]\);/.exec(tabsFn);
const allowList = allowM ? allowM[1].split(',').map(x => x.trim().replace(/^'|'$/g, '')).filter(Boolean).sort() : [];
check('tabs: TAB_ALLOW is exactly the tabs the app reads from Supabase (src/data/tabs.js TABS less SHEET_ONLY and the EA tabs) plus Meta; FC27, EA Map, Managers, Social, Posts, Specials and Ratings are not on it', allowList.join('|') === servedWant.join('|') && ['FC27', 'EA Map', 'Managers', 'Social', 'Posts', 'Specials', 'Ratings'].every(t => !allowList.includes(t)), allowList.join('|') + ' vs ' + servedWant.join('|'));
/* wave 13: the routes moved to supabase/functions/_shared/tabsapi.js (the 403 and the config are checked on the routes
   themselves below); index.ts hands them TAB_ALLOW and the database */
check('tabs: /health lists no league\'s id or name unless asked for one (?league=<id>, its Standings time without the name; wave 13)', /activeLeagues: \(lgs \?\? \[\]\)\.length/.test(tabsFn) && !/name: lg\.name/.test(tabsFn) && /select\('id, fpl_league_id'\)/.test(tabsFn) && /\/health\?league=' \+ LEAGUE/.test(fs.readFileSync(path.join(__dirname, '..', 'fplgg/tools/parity/parity.js'), 'utf8')));
check('tabs: index.ts routes every GET through tabsapi.js with TAB_ALLOW, and keeps /health', /route\(req\.method, path, store, \{ allow: TAB_ALLOW, season: SEASON, cacheS: CACHE_S \}\)/.test(tabsFn) && /from '\.\.\/_shared\/tabsapi\.js'/.test(tabsFn) && /\/health/.test(tabsFn));
const secMig = 'supabase/migrations/20261011140000_ingest_secret.sql';
const secSql = exists(secMig) ? read(secMig) : '';
check('the migration teaches both cron jobs to send the secret from Vault, by cron.alter_job, and holds no secret itself', (secSql.match(/cron\.alter_job\(/g) || []).length === 2 && (secSql.match(/vault\.decrypted_secrets where name = 'ingest_secret'/g) || []).length === 2 && /ingest-hourly/.test(secSql) && /ingest-live/.test(secSql) && /x-ingest-secret/.test(secSql) && !/unschedule/.test(secSql) && !/[0-9a-f]{32,}/i.test(secSql));
check('no function or file under supabase/ carries the secret\'s value (a 32-byte hex string or longer)', files.every(f => !/\b[0-9a-f]{48,}\b/i.test(read(f))));
check('the ingest imports its transform from the same folder', /from '\.\/transform\.esm\.js'/.test(read('supabase/functions/ingest/index.ts')) && exists('supabase/functions/ingest/transform.esm.js'));


/* ---------- migrations and repairs only add ---------- */
const mig = fs.readdirSync(path.join(ROOT, 'supabase/migrations')).filter(f => /\.sql$/.test(f)).sort();
check('the baseline migration is first', mig[0] === '20260830201232_baseline.sql', mig.join());
const sqlFiles = mig.map(f => 'supabase/migrations/' + f).concat(exists('supabase/repairs') ? walk('supabase/repairs').filter(f => /\.sql$/.test(f)) : []);
const destructive = sqlFiles.filter(f => /\b(drop\s+(table|column|policy|trigger|function|schema|index)|delete\s+from|truncate|disable\s+row\s+level\s+security|alter\s+table\s+\S+\s+drop)\b/i.test(read(f).replace(/--[^\n]*/g, '')));
check('no migration or repair drops, deletes, truncates or turns row-level security off (' + sqlFiles.length + ' files)', destructive.length === 0, destructive.join(', '));
const base = read('supabase/migrations/20260830201232_baseline.sql');
const tables = ['leagues', 'league_members', 'invites', 'tab_snapshots', 'ingest_runs', 'nation_cache', 'players', 'gw_stats', 'predictions', 'club_fixtures', 'events', 'rosters', 'h2h_fixtures', 'standings', 'transactions', 'gw_log', 'specials'];
check('the baseline creates the 17 tables and turns row-level security on for each', tables.every(t => base.includes('create table if not exists public.' + t + ' (') && base.includes('alter table public.' + t + ' enable row level security;')));
check('the baseline carries the freeze trigger and the two cron jobs, guarded', /tab_snapshots_freeze\(\)/.test(base) && /ingest-hourly/.test(base) && /ingest-live/.test(base) && /if not exists \(select 1 from cron\.job/.test(base));

/* ---------- the workflow ---------- */
const wf = read('.github/workflows/supabase.yml');
check('the workflow runs on a push to main touching the functions, and on dispatch', /branches: \[main\]/.test(wf) && /supabase\/functions\/\*\*/.test(wf) && /workflow_dispatch/.test(wf));
check('the test step runs before the deploy', wf.indexOf('run: node tests/supabase.js') > 0 && wf.indexOf('run: node tests/supabase.js') < wf.indexOf('supabase@2.120.0 functions deploy'));
check('the deploy uses the repository secret and the project ref, bundled without Docker', /secrets\.SUPABASE_ACCESS_TOKEN/.test(wf) && /--project-ref vcokquhzqpqvwrybndnr/.test(wf) && /--use-api/.test(wf));
check('the workflow never echoes the token', !/echo[^\n]*\$\{?\{?\s*(SUPABASE_ACCESS_TOKEN|secrets\.)/.test(wf) && !/::debug|set -x|--debug/.test(wf));

/* ---------- the transform: the ingest's pure pipeline on a small league ---------- */
const far = new Date(Date.now() + 7 * 864e5).toISOString().replace(/\.\d{3}Z$/, 'Z');
const el = (id, code, name, type, team, extra) => Object.assign({ id, code, web_name: name, first_name: name, second_name: 'X', element_type: type, team, draft_rank: id * 10, total_points: 50, minutes: 900, status: 'a', news: '', form: '3.0', expected_goal_involvements: '1.0', ep_this: '4.5', ep_next: '5.1' }, extra || {});
const boot = {
  events: [{ id: 1, deadline_time: '2026-08-21T17:30:00Z', finished: true, waivers_time: '2026-08-20T17:30:00Z' }, { id: 2, deadline_time: far, finished: false, waivers_time: '2026-08-27T17:30:00Z' }],
  teams: [{ id: 1, short_name: 'ARS', name: 'Arsenal', code: 3, strength_overall_home: 4, strength_overall_away: 5 }, { id: 2, short_name: 'AVL', name: 'Aston Villa', code: 7, strength_overall_home: 0, strength_overall_away: 0 }],
  elements: [el(1, 1001, 'Raya', 1, 1), el(2, 1002, 'Saka', 3, 1), el(3, 1003, 'Watkins', 4, 2), el(4, 1004, 'Rogers', 3, 2)]
};
const details = {
  league: { id: 1, name: 'Test League', scoring: 'h' },
  league_entries: [{ id: 11, entry_id: 101, entry_name: 'Alpha', player_first_name: 'Al', player_last_name: 'Pha', waiver_pick: 2 }, { id: 12, entry_id: 102, entry_name: 'Beta', player_first_name: 'Be', player_last_name: 'Ta', waiver_pick: 1 }],
  matches: [{ event: 1, league_entry_1: 11, league_entry_2: 12, league_entry_1_points: 40, league_entry_2_points: 30, started: true, finished: true }, { event: 2, league_entry_1: 12, league_entry_2: 11, league_entry_1_points: 0, league_entry_2_points: 0, started: false, finished: false }],
  standings: [{ league_entry: 11, matches_won: 1, matches_drawn: 0, matches_lost: 0, points_for: 40, points_against: 30, total: 3, rank: 1 }, { league_entry: 12, matches_won: 0, matches_drawn: 0, matches_lost: 1, points_for: 30, points_against: 40, total: 0, rank: 2 }]
};
const choices = { choices: [{ index: 1, round: 1, pick: 1, entry: 101, entry_name: 'Alpha', element: 2 }, { index: 2, round: 1, pick: 2, entry: 102, entry_name: 'Beta', element: 3 }, { index: 3, round: 2, pick: 1, entry: 102, entry_name: 'Beta', element: 4 }, { index: 4, round: 2, pick: 2, entry: 101, entry_name: 'Alpha', element: 1 }] };
const estat = { element_status: [{ element: 1, owner: 101 }, { element: 2, owner: 101 }, { element: 3, owner: 102 }, { element: 4, owner: 102 }] };
const tx = { transactions: [
  { event: 2, entry: 101, element_in: 3, element_out: 1, kind: 'w', result: 'di', added: '2026-08-25T10:00:00Z' },
  { event: 2, entry: 101, element_in: 4, element_out: 1, kind: 'w', result: 'do', added: '2026-08-25T10:01:00Z' },
  { event: 2, entry: 102, element_in: 2, element_out: 3, kind: 'f', result: 'dp', added: '2026-08-25T10:02:00Z' },
  { event: 2, entry: 102, element_in: 1, element_out: 4, kind: 'f', result: 'zz', added: '2026-08-25T10:03:00Z' },
  { event: 2, entry: 102, element_in: 1, element_out: 4, kind: 'w', result: 'a', added: '2026-08-25T10:04:00Z' }] };
const fixtures = [{ id: 1, code: 9001, event: 1, team_h: 1, team_a: 2, kickoff_time: '2026-08-22T14:00:00Z', started: true, finished: true, team_h_score: 2, team_a_score: 1, minutes: 90 }, { id: 2, code: 9002, event: 2, team_h: 2, team_a: 1, kickoff_time: far, started: false, finished: false, team_h_score: null, team_a_score: null, minutes: 0 }];
const classic = { boot: { elements: boot.elements.map(e => Object.assign({}, e, { id: e.id + 500 })), teams: boot.teams }, fixtures, dream: null, live: null };
const raw = { boot, details, choices, estat, transactions: tx, fixtures, lineups: {}, finishedLive: {}, finishedLineups: {}, classic, gwLive: null };
const statics = { fc27: {}, fc26: {}, existingRatings: {}, ratingsVersion: null, natMap: { 1001: 'ES' }, gwStatsFinal: { 1: true }, gwLogLogged: { 1: true } };

(async () => {
  const Ingest = (await import(path.join(ROOT, 'supabase/functions/ingest/transform.esm.js'))).default;
  check('the transform exports build, fetchPlan and assemble', typeof Ingest.build === 'function' && typeof Ingest.fetchPlan === 'function' && typeof Ingest.assemble === 'function');
  const T = Ingest.build(raw, statics, { now: new Date(), config: {} });
  const col = (tab, name, row) => { const i = T[tab].header.indexOf(name); return i < 0 ? undefined : T[tab].rows[row][i]; };
  check('the tabs the Sheet has are built', ['Grades', 'Draft Board', 'Rosters', 'Clubs', 'H2H Fixtures', 'Club Fixtures', 'Transactions', 'Standings', 'Matchweeks', 'MOTM', 'Meta', 'Predictions', 'Players', 'GW Stats', 'GW Log', 'Ratings'].every(t => T[t]));
  check('Standings: the Sheet\'s nine columns (Waiver pick from the entry\'s waiver_pick, Code.gs v3.19)', T.Standings.header.join() === 'Team,Manager,W,D,L,Pts For,Pts Against,League Pts,Waiver pick' && col('Standings', 'Team', 0) === 'Alpha' && col('Standings', 'League Pts', 0) === 3 && col('Standings', 'Waiver pick', 0) === 2 && col('Standings', 'Waiver pick', 1) === 1);
  check('Matchweeks: the Sheet\'s six columns, the deadline and the waivers time kept as text (v3.19)', T.Matchweeks.header.join() === 'GW,Deadline (UTC),MOTM period,Finished,Notes,Waivers (UTC)' && col('Matchweeks', 'Deadline (UTC)', 0) === "'2026-08-21T17:30:00Z" && col('Matchweeks', 'Waivers (UTC)', 1) === "'2026-08-27T17:30:00Z");
  check('Clubs: the Sheet\'s six columns, Str H and Str A from the classic team, blank outside 1 to 5 (v3.22)', T.Clubs.header.join() === 'Short,Name,Badge code,Badge URL,Str H,Str A' && col('Clubs', 'Badge URL', 0) === 'https://resources.premierleague.com/premierleague/badges/50/t3.png' && col('Clubs', 'Str H', 0) === 4 && col('Clubs', 'Str A', 0) === 5 && col('Clubs', 'Str H', 1) === '' && col('Clubs', 'Str A', 1) === '');
  check('clubStrengthRow: the classic team first, the draft team per field, 0 or a missing figure blank', Ingest.clubStrengthRow({ strength_overall_home: 3 }, { strength_overall_home: 1, strength_overall_away: 2 }).join() === '3,2' && Ingest.clubStrengthRow(null, { strength_overall_home: 0, strength_overall_away: 6 }).join() === ',' && Ingest.clubStrengthRow(undefined, undefined).join() === ',');
  const results = T.Transactions.rows.map(r => r[T.Transactions.header.indexOf('Result')]);
  check('Transactions: the Sheet\'s eight columns, newest first, Code.gs\'s labels without an em dash, do mapped, an unknown code Denied', T.Transactions.header.join() === 'GW,Team,Manager,In,Out,Type,Result,When (UTC)' && results.join('|') === 'Accepted|Denied|Denied (priority)|Denied (drop gone)|Denied (invalid)' && col('Transactions', 'Type', 0) === 'Waiver' && !/[\u2013\u2014]/.test(JSON.stringify(T.Transactions.rows)));
  check('txResultLabel: every Code.gs code, blank for blank', ['a', 'di', 'dp', 'do', 'pd', 'r', 'o'].map(c => Ingest.txResultLabel(c)).join('|') === 'Accepted|Denied (invalid)|Denied (priority)|Denied (drop gone)|Pending|Rejected|Out-prioritised' && Ingest.txResultLabel('') === '' && Ingest.txResultLabel(null) === '' && Ingest.txResultLabel('x') === 'Denied');
  check('Players: the Sheet\'s 16 columns, the nation from the map', T.Players.header.join() === 'Code,Player,Pos,Club,Owner,Status,News,Draft rank,Season pts,Mins,Form,xGI,EP next,Proj,Nation,Full name' && col('Players', 'Nation', 0) === 'ES' && col('Players', 'Owner', 0) === 'Alpha');
  check('Rosters: the Sheet\'s 20 columns', T.Rosters.header.join() === 'Team,Manager,Player,Pos,Club,FPL rank,Proj pts,Best XI,Status,News,Drafted,Season pts,GW pts,GW mins,Code,Nation,OVR,TOTW,GW XI,Slot' && T.Rosters.rows.length === 4);
  check('Predictions: the block for the next deadline, every player', T.Predictions.gw === 2 && T.Predictions.rows.length === 4 && T.Predictions.header.join() === 'GW,Code,Player,Pos,Club,EP,Proj,Captured (UTC)');
  check('H2H Fixtures and Club Fixtures as the Sheet has them', T['H2H Fixtures'].header.join() === 'GW,Home,Home pts,Away,Away pts,Finished' && T['H2H Fixtures'].rows[0].join() === '1,Alpha,40,Beta,30,true' && T['Club Fixtures'].rows[0].slice(0, 3).join() === '1,ARS,AVL');
  check('a finished gameweek already final and logged is neither rebuilt nor relogged', (T['GW Stats'].blocks || []).length === 0 && T['GW Log'].rows === null);
  check('Fixture BPS: the fixtures listed but no BPS yet (before kick-off): an empty tab, as the Sheet has', T['Fixture BPS'].header.join() === 'GW,Fixture,Home,Away,Kickoff (UTC),Started,Finished,Code,Player,Club,BPS,Bonus' && Array.isArray(T['Fixture BPS'].rows) && T['Fixture BPS'].rows.length === 0 && T['Fixture BPS'].gw === 2);
  check('Fixture BPS: neither feed lists the gameweek: rows null, so the tab is left as it was', Ingest.fixtureBps(boot, null, 2, {}, []).rows === null && Ingest.fixtureBps(boot, null, null, {}, []).rows === null);
  /* the live feed's fixtures (draft ids, stats as s) and the classic fixtures feed (classic ids, stats as identifier) */
  const gwLive = { elements: {}, fixtures: [{ id: 2, code: 9002, event: 2, team_h: 2, team_a: 1, kickoff_time: far, started: true, finished: false, stats: [{ s: 'bps', h: [{ element: 3, value: 30 }, { element: 4, value: 25 }], a: [{ element: 2, value: 28 }] }, { s: 'bonus', h: [], a: [] }] }] };
  const cfx = [{ id: 2, code: 9002, event: 2, team_h: 2, team_a: 1, kickoff_time: far, started: true, finished: false, stats: [{ identifier: 'bps', h: [{ element: 503, value: 31 }, { element: 504, value: 25 }], a: [{ element: 502, value: 28 }, { element: 501, value: 10 }] }, { identifier: 'bonus', h: [{ element: 503, value: 3 }], a: [{ element: 502, value: 2 }] }] }];
  const T2 = Ingest.build(Object.assign({}, raw, { gwLive, classic: Object.assign({}, classic, { fixtures: cfx }) }), statics, { now: new Date(), config: {} });
  const fb = T2['Fixture BPS'];
  check('Fixture BPS: the classic feed wins when it lists more players or has the bonus; rows by BPS, the fixture\'s official bonus beside each', fb.rows.length === 4 && fb.rows[0].join() === "2,2,AVL,ARS,'" + far + ",true,false,1003,Watkins,AVL,31,3" && fb.rows[1].slice(7).join() === '1002,Saka,ARS,28,2' && fb.rows[3].slice(7).join() === '1001,Raya,ARS,10,0');
  const T3 = Ingest.build(Object.assign({}, raw, { gwLive, classic: Object.assign({}, classic, { fixtures: [] }) }), statics, { now: new Date(), config: {} });
  check('Fixture BPS: the draft feed alone, bonus 0 until FPL confirms it', T3['Fixture BPS'].rows.length === 3 && T3['Fixture BPS'].rows[0].slice(7).join() === '1003,Watkins,AVL,30,0' && T3['Fixture BPS'].rows.every(r => r[0] === 2 && r[1] === 2));
  check('Fixture BPS: a fixture of another gameweek is skipped', Ingest.fixtureBps(boot, { fixtures: [Object.assign({}, gwLive.fixtures[0], { event: 1 })] }, 2, {}, []).rows === null);
  const gwLiveWithStats = Object.assign({}, gwLive, { elements: { 3: { stats: { minutes: 90, total_points: 9 } } } });
  const T4 = Ingest.build(Object.assign({}, raw, { gwLive: gwLiveWithStats }), statics, { now: new Date(), config: {} });
  check('the live GW Stats block carries the gameweek\'s stats as before', T4['GW Stats'].blocks.length === 1 && T4['GW Stats'].blocks[0].gw === 2 && T4['GW Stats'].blocks[0].rows[0].slice(0, 3).join() === '2,1003,Watkins');

  /* nations: pulselive's season players list */
  check('pulsePlayersUrl is the list Code.gs pages', Ingest.pulsePlayersUrl('841', 3) === 'https://footballapi.pulselive.com/football/players?pageSize=100&compSeasons=841&altIds=true&type=player&id=-1&page=3');
  const pn = Ingest.pulseNations({ pageInfo: { numEntries: 1126 }, content: [{ altIds: { opta: 'p244719' }, nationalTeam: { isoCode: 'GB-ENG' } }, { altIds: { opta: 'p1' } }, { nationalTeam: { isoCode: 'FR' } }, { altIds: { opta: 'px' }, nationalTeam: { isoCode: 'FR' } }] });
  check('pulseNations: the opta id without its p is the FPL code, a player without one or the other is skipped, the total is the list\'s', pn.total === 1126 && pn.rows.length === 1 && pn.rows[0].code === 244719 && pn.rows[0].iso === 'GB-ENG');
  check('pulseNations: an empty or missing page gives nothing', Ingest.pulseNations(null).rows.length === 0 && Ingest.pulseNations({}).total === 0);

  /* Specials: the POTM rows follow potm.json, everything else is kept */
  const players = [[1002, 'Saka', 'MID'], [1003, 'Watkins', 'FWD']];
  let sp = Ingest.specialsRows([['POTM player', ''], ['POTM month', ''], ['API URL', 'https://x/exec']], { month: 'September 2026', code: '1003', player: 'O. Watkins' }, players);
  check('specialsRows: blank rows and a file: the Players tab\'s own name for the code, the month, the API URL kept', sp.rows.map(r => r.join('=')).join('|') === 'POTM player=Watkins|POTM month=September 2026|API URL=https://x/exec' && sp.wrote.player === 'Watkins');
  sp = Ingest.specialsRows([['POTM player', 'Someone'], ['POTM month', 'September 2026']], { month: 'September 2026', code: '1003', player: 'Watkins' }, players);
  check('specialsRows: a hand edit for the same month is kept', sp.wrote === null && sp.rows[0][1] === 'Someone');
  sp = Ingest.specialsRows([['POTM player', 'Someone'], ['POTM month', 'September']], { month: 'September 2026', code: '1003', player: 'Watkins' }, players);
  check('specialsRows: the month name alone counts as the same month', sp.wrote === null);
  sp = Ingest.specialsRows([['POTM player', 'Someone'], ['POTM month', 'August 2026']], { month: 'September 2026', code: '1003', player: 'Watkins' }, players);
  check('specialsRows: a new month replaces both rows', sp.wrote !== null && sp.rows[0][1] === 'Watkins' && sp.rows[1][1] === 'September 2026');
  sp = Ingest.specialsRows([['API URL', 'u']], null, players);
  check('specialsRows: no file: the two POTM rows are appended blank and nothing is written', sp.wrote === null && sp.rows.map(r => r[0]).join() === 'API URL,POTM month,POTM player' && sp.rows[1][1] === '');
  sp = Ingest.specialsRows([], { month: 'September 2026', code: '9', player: 'Nobody' }, players);
  check('specialsRows: a code not in the Players tab falls back to the file\'s player', sp.rows.find(r => r[0] === 'POTM player')[1] === 'Nobody');
  sp = Ingest.specialsRows([], { month: 'September 2026', code: '', player: '' }, players);
  check('specialsRows: no name at all: nothing written', sp.wrote === null && sp.rows.find(r => r[0] === 'POTM player')[1] === '');
  check('potmFile: the file\'s shape as Code.gs checks it', JSON.stringify(Ingest.potmFile({ month: ' September  2026 ', code: 1003.0, player: 'Watkins', club: 'AVL' })) === JSON.stringify({ month: 'September 2026', code: '1003', player: 'Watkins' }) && Ingest.potmFile(null) === null && Ingest.potmFile([]) === null && Ingest.potmFile({ month: '' }) === null && Ingest.potmFile({ month: 'X' }) === null && Ingest.potmFile({ month: 'X', player: 'P' }).code === '');
  const cgFallback = new Function('return ' + read('Code.gs').match(/var NATFALLBACK = (\{[^\n]*\});/)[1])();
  const trMissing = Object.keys(cgFallback).filter(k => Ingest.NATFALLBACK[k] !== cgFallback[k]);
  check('the nation fallback table carries every Code.gs entry with the same nation (' + Object.keys(cgFallback).length + ')', trMissing.length === 0, trMissing.join(', '));
  const idx = read('supabase/functions/ingest/index.ts');
  /* wave 13: the blocks are listed by _shared/ingestplan.js writesFor (Fixture BPS global there, checked below) */
  check('the ingest writes every block writesFor lists, syncs Specials for the Sheet\'s league and reads potm.json from the release branch', /for \(const w of IP\.writesFor\(T, league\.id, \{ own: o\.own, lite: LC\.liteOf\(details\) \}\)\)\s*await writeBlock\(w\.league, w\.tab, w\.block, w\.header, w\.rows, w\.extra\);/.test(idx) && /o\.own \? null : await syncSpecials\(league\.id/.test(idx) && idx.includes("raw.githubusercontent.com/parkerno2/el-matador-tire/release/fplgg/tools/matchweek/data/potm.json") && /Ingest\.pulsePlayersUrl\(season, page\)/.test(idx));

  const plan = Ingest.fetchPlan(45380, boot, details, statics);
  check('the fetch plan asks for the choices, the element status, the transactions, every gameweek\'s fixtures and the live feed', plan.curEv === 2 && plan.plan.some(p => p.key === 'choices') && plan.plan.some(p => p.key === 'estat') && plan.plan.some(p => p.key === 'transactions') && plan.plan.filter(p => p.key === 'fixtures').length === 2 && plan.plan.some(p => p.key === 'gwLive'));

  await wave13(Ingest);
  await wave15subs(Ingest);

  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

/* ---------- wave 13, the Matchweek beta: any league ---------- */
async function wave13(Ingest) {
  const LC = await import(path.join(ROOT, 'supabase/functions/_shared/leaguecfg.js'));
  const IP = await import(path.join(ROOT, 'supabase/functions/_shared/ingestplan.js'));
  const TA = await import(path.join(ROOT, 'supabase/functions/_shared/tabsapi.js'));
  const RG = await import(path.join(ROOT, 'supabase/functions/_shared/register.js'));
  const LJ = require(path.join(ROOT, 'fplgg/tools/matchweek/tools/league.js'));
  const F = require('./fixtures/fpl-league.js');
  const emtRow = JSON.parse(read('supabase/backups/2026-10-10/leagues.json'))[0];   /* El Matador's stored row (the August shape) */
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const NOT_TEAM = ['manager', 'faqFace', 'legacyDatasource', 'sheet', 'monogram', 'fplEntryId'];
  const noDash = s => !/[\u2013\u2014]/.test(s);
  const idx = read('supabase/functions/ingest/index.ts');

  /* ---- the config converter ---- */
  const rules = c => LJ.problems(c);
  const emtCfg = LC.toLeagueConfig(null, emtRow.config, { id: 45380 });
  const emtTeams = emtRow.config.teams;
  check('config: El Matador\'s stored row (August shape) becomes a league.json config that passes tools/league.js problems()', rules(emtCfg).length === 0, rules(emtCfg).join('; '));
  check('config: El Matador as stored: its 8 teams and names, its monograms as ini, its first names, its colours, the first name and last initial as mgr, fpl 45380, brand clean with official images, no sheet',
    Object.keys(emtCfg.teams).join('|') === emtTeams.map(t => t.name).join('|') && emtTeams.every(t => { const x = emtCfg.teams[t.name]; return x.ini === t.monogram && x.first === t.firstName && x.col === t.color.toUpperCase() && x.mgr === t.firstName + ' ' + t.manager.split(' ').pop()[0] + '.'; }) &&
    emtCfg.fpl === 45380 && same(emtCfg.brand, { clean: true, images: 'official' }) && emtCfg.sheet == null && emtCfg.name === 'El Matador Tire');
  check('config: El Matador keeps what its row sets: the derbies, the seeded series, the nine months and the pot (1st, 2nd, 3rd, the GW19 leader, the monthly prize), all sound',
    Object.keys(emtCfg.derbies).length === Object.keys(emtRow.config.derbies).length && Object.keys(emtCfg.seeded).length === 15 && emtCfg.periods.length === 9 && emtCfg.periods[0].join() === 'Aug & Sep,1,5' &&
    same(emtCfg.pot, { buyin: 150, first: 600, second: 180, third: 60, half: 90, halfGw: 19, motm: 30 }));
  check('config: nothing of anyone\'s full name or picture: no manager, faqFace or legacy datasource, no full name anywhere', !NOT_TEAM.some(k => JSON.stringify(emtCfg).includes('"' + k + '"')) && emtTeams.every(t => !JSON.stringify(emtCfg).includes(t.manager)));
  check('config: the presets are distinct, each the nearest free one to the team\'s own colour', (() => { const p = Object.values(emtCfg.teams).map(t => t.preset); return p.every(Boolean) && new Set(p).size === p.length && emtCfg.teams[emtTeams[0].name].preset === 'steel' && emtCfg.teams[emtTeams[3].name].preset === 'red'; })());
  /* El Matador with FPL's details: one team renamed on FPL since the row was stored */
  const emtDetails = { league: { id: 45380, name: 'El Matador Tire', scoring: 'h', draft_status: 'post' }, league_entries: emtTeams.map((t, i) => ({ id: 60 + i, entry_id: t.fplEntryId || (900000 + i), entry_name: i === 3 ? 'Renamed Side' : t.name, player_first_name: t.manager.split(' ')[0], player_last_name: t.manager.split(' ').slice(1).join(' ') })) };
  const emtCfg2 = LC.toLeagueConfig(emtDetails, emtRow.config, { id: 45380 });
  check('config: with FPL\'s details, the teams as FPL names them; a renamed team keeps its settings (matched by entry id, else name, else manager) and its old name becomes an alias', rules(emtCfg2).length === 0 && 'Renamed Side' in emtCfg2.teams && !(emtTeams[3].name in emtCfg2.teams) && emtCfg2.aliases[emtTeams[3].name] === 'Renamed Side' && emtCfg2.teams['Renamed Side'].ini === emtTeams[3].monogram && emtCfg2.teams['Renamed Side'].col === emtTeams[3].color.toUpperCase() && Object.keys(emtCfg2.derbies).length === Object.keys(emtCfg.derbies).length, rules(emtCfg2).join('; '));
  const emtDetails3 = JSON.parse(JSON.stringify(emtDetails)); emtDetails3.league_entries.forEach((le, i) => { le.entry_id = 800000 + i; le.entry_name = emtTeams[i].name; });
  const emtCfg3 = LC.toLeagueConfig(emtDetails3, emtRow.config, { id: 45380 });
  check('config: a stored entry id FPL does not list holds no team back: every team still matched by name, its monogram and colour kept', rules(emtCfg3).length === 0 && emtTeams.every(t => emtCfg3.teams[t.name] && emtCfg3.teams[t.name].ini === t.monogram && emtCfg3.teams[t.name].col === t.color.toUpperCase()) && emtCfg3.aliases == null);
  /* synthetic leagues */
  const sizes = [4, 6, 9, 12, 16], built = {};
  sizes.forEach(n => { built[n] = LC.toLeagueConfig(F.details(n), null); });
  check('config: synthetic leagues of 4, 6, 9, 12 and 16 teams pass tools/league.js problems()', sizes.every(n => rules(built[n]).length === 0), sizes.map(n => n + ': ' + rules(built[n]).join('; ')).join(' | '));
  check('config: each has its n teams in FPL\'s entry order, named as FPL names them, and fpl, brand clean with official images, no sheet, pot, periods, derbies or seeded series',
    sizes.every(n => { const c = built[n], d = F.details(n); return Object.keys(c.teams).join('|') === d.league_entries.filter(le => le.entry_id).map(le => le.entry_name).join('|') && c.fpl === d.league.id && same(c.brand, { clean: true, images: 'official' }) && ['sheet', 'pot', 'periods', 'derbies', 'seeded', 'aliases', 'market', 'recaps', 'previews', 'ratings'].every(k => c[k] == null); }));
  check('config: mgr is the first name and the last initial, first the first name, ini 2 or 3 capitals and unique, short one word and unique',
    sizes.every(n => { const c = built[n], d = F.details(n); const v = Object.values(c.teams); return d.league_entries.filter(le => le.entry_id).every((le, i) => v[i].mgr === le.player_first_name + ' ' + le.player_last_name[0] + '.' && v[i].first === le.player_first_name) && new Set(v.map(t => t.ini)).size === n && v.every(t => /^[A-Z0-9]{2,3}$/.test(t.ini) && !/\s/.test(t.short)) && new Set(v.map(t => t.short)).size === n; }));
  check('config: colours are distinct presets in a stable order (PRESET_ORDER) up to 14 teams; the 15th and 16th take colours of their own',
    [4, 6, 9, 12].every(n => Object.values(built[n].teams).map(t => t.preset).join() === LC.PRESET_ORDER.slice(0, n).join()) && Object.values(built[16].teams).slice(0, 14).map(t => t.preset).join() === LC.PRESET_ORDER.join() &&
    Object.values(built[16].teams).slice(14).every(t => !t.preset && /^#[0-9A-F]{6}$/.test(t.col)) && new Set(Object.values(built[16].teams).map(t => t.col)).size === 16);
  const shuffled = F.details(9); shuffled.league_entries = shuffled.league_entries.slice().reverse();
  check('config: stable: the same league twice, or its entries in another order, gives the same config', same(LC.toLeagueConfig(F.details(9), null), built[9]) && same(LC.toLeagueConfig(shuffled, null), built[9]));
  check('config: an odd league\'s average team is no team, in each shape the engine accepts (a blank side, an id FPL does not list, a listed entry with no FPL entry)', ['null', 'ghost', 'entry'].every(avg => [5, 7, 9].every(n => { const c = LC.toLeagueConfig(F.details(n, { avg }), null); return Object.keys(c.teams).length === n && !('Average' in c.teams) && rules(c).length === 0; })));
  const tricky = F.details(7, { avg: 'ghost', names: [['Same Name', 'Ada', 'Moss'], ['Same Name', 'Alan', 'Moss'], ['', 'Zoe', 'Angstrom'], ['Supercalifragilisticexpialidocious', 'Ivan', 'Petrov'], ['\u6e56\u4eba', '\u660e', '\u738b'], ['The The', 'A', ''], ['FC', 'Bo', 'Bo']] });
  const tc = LC.toLeagueConfig(tricky, null);
  check('config: awkward names still make a sound config: two teams of one name, one with none, a 34-letter word, no Latin letters, a one-letter manager with no last name, the same initials twice', rules(tc).length === 0 && Object.keys(tc.teams).length === 7 && 'Same Name (Alan)' in tc.teams && 'Team Zoe' in tc.teams, rules(tc).join('; ') + ' ' + Object.keys(tc.teams).join('|'));
  /* a product league's stored row, converted again later with FPL's details: a rename */
  const prodRow = LC.toLeagueConfig(F.details(6), null);
  const later = F.details(6); later.league_entries[2].entry_name = 'Brand New Name';
  const again = LC.toLeagueConfig(later, prodRow);
  check('config: a product row converted again keeps every team\'s ini, short, colour and preset; a team renamed on FPL takes its new name and the old one is an alias', rules(again).length === 0 && 'Brand New Name' in again.teams && again.aliases[F.TEAMS[2][0]] === 'Brand New Name' && same(Object.values(again.teams).map(t => [t.ini, t.short, t.col, t.preset, t.entry]), Object.values(prodRow.teams).map(t => [t.ini, t.short, t.col, t.preset, t.entry])));
  check('config: the stored row alone (no details yet) gives the same teams', same(LC.toLeagueConfig(null, prodRow, { id: prodRow.fpl }).teams, prodRow.teams));
  const badRow = Object.assign({}, prodRow, { pot: { buyin: 10, first: 999 }, periods: [['Only', 1, 10]], derbies: { 'ZZ|AM': 'Nobody' }, market: 'Nobody' });
  const cleaned = LC.toLeagueConfig(F.details(6), badRow);
  check('config: a row\'s unsound settings are dropped, never served (a pot that does not add up, months that stop at GW10, a derby of an unknown monogram, a market on no team)', rules(cleaned).length === 0 && ['pot', 'periods', 'derbies', 'market'].every(k => cleaned[k] == null));
  /* problems(): the ESM copy and tools/league.js agree */
  const corpus = [emtCfg, emtCfg2, tc, cleaned, LJ.load(), JSON.parse(read('fplgg/tools/matchweek/league.json'))].concat(sizes.map(n => built[n]));
  const broken = corpus.flatMap(c => [Object.assign({}, c, { name: '' }), Object.assign({}, c, { pot: { buyin: 1, first: 2 } }), Object.assign({}, c, { periods: [['A', 1, 37]] }), Object.assign({}, c, { brand: { clean: 'yes' } }), Object.assign({}, c, { teams: Object.assign({}, c.teams, { X: { mgr: 'A', first: 'A', ini: 'x', short: 'a b', col: 'red' } }) }), Object.assign({}, c, { seeded: { 'B|A': [1] } }), Object.assign({}, c, { fpl: -1 }), null, 7]);
  check('problems(): the functions\' copy gives tools/league.js\'s answers, word for word, on ' + (corpus.length + broken.length) + ' configs, sound and broken', corpus.concat(broken).every(c => same(LC.problems(c), LJ.problems(c))));
  check('liteOf keeps only the ids, the names and the scoring of FPL\'s details', (() => { const l = LC.liteOf(Object.assign(F.details(4), { extra: 1 })); return same(Object.keys(l), ['league', 'league_entries']) && same(Object.keys(l.league_entries[0]), ['id', 'entry_id', 'entry_name', 'player_first_name', 'player_last_name']) && same(LC.toLeagueConfig(l, null), built[4]); })());

  /* ---- the ingest for any league ---- */
  const emtOpt = LC.ingestOptions(emtRow.config);
  check('ingestOptions: El Matador\'s row is the Sheet\'s league (not own, EA kept) with its prizes, GW19 and nine months, full names', emtOpt.own === false && emtOpt.ea === true && same(emtOpt.config.prizes, { pot: 1200, buyIn: 150, first: 600, second: 180, third: 60, mid: 90, motm: 30 }) && emtOpt.config.midseasonGw === 19 && emtOpt.config.motmPeriods.length === 9 && emtOpt.config.managerName == null);
  const prodOpt = LC.ingestOptions(prodRow);
  check('ingestOptions: a product row: its own scope, no EA, short names, no prizes and no months', prodOpt.own === true && prodOpt.ea === false && prodOpt.config.managerName === 'short' && prodOpt.config.prizes == null && prodOpt.config.motmPeriods == null && prodOpt.config.midseasonGw == null);
  const potRow = Object.assign({}, prodRow, { pot: { buyin: 20, places: [80, 40], half: 0 }, periods: null });
  check('ingestOptions: a product row that sets a pot gets its prizes (any number of places), and the explicit ingest block still wins', same(LC.ingestOptions(potRow).config.prizes, { pot: 120, buyIn: 20, places: [80, 40], mid: 0, motm: 0 }) && LC.ingestOptions(Object.assign({}, potRow, { ingest: { midseasonGw: 7 } })).config.midseasonGw === 7);
  check('transform: DEFAULTS are neutral (no prizes, no months, no league id)', Ingest.DEFAULTS.prizes === null && Ingest.DEFAULTS.motmPeriods.length === 0 && Ingest.DEFAULTS.leagueId === undefined && Ingest.DEFAULTS.midseasonGw === null);
  const before = require('./fixtures/ingest-before-53dc39d.json');
  const w8 = F.world(8);
  const T8 = Ingest.build(w8.raw, w8.statics, { now: w8.now, config: emtOpt.config });
  /* 10 Dec 2026 (the GW Log's Sub column): the fixture is main's output before the column existed, so the GW Log is held to
     it apart from that one column, and every other tab cell for cell as before */
  const T8j = JSON.parse(JSON.stringify(T8)), gl8 = T8j['GW Log'], glB = before.tabs['GW Log'], rest = Object.keys(before.tabs).filter(k => k !== 'GW Log');
  check('transform: with El Matador\'s row, every tab of a league of eight but the GW Log is what main\'s transform (53dc39d, El Matador\'s defaults) built, cell for cell (tests/fixtures/ingest-before-53dc39d.json)', same(Object.keys(T8j).sort(), Object.keys(before.tabs).sort()) && rest.every(k => same(T8j[k], before.tabs[k])), rest.filter(k => !same(T8j[k], before.tabs[k])).join(', '));
  check('transform: and the GW Log is that fixture\'s apart from the new column: its eleven names then Sub, the same gameweek, the same ' + glB.rows.length + ' rows in the same order, each its eleven cells as they were and the Sub cell after them',
    same(gl8.header, glB.header.concat('Sub')) && gl8.gw === glB.gw && gl8.rows.length === glB.rows.length && gl8.rows.every((r, i) => r.length === 12 && same(r.slice(0, 11), glB.rows[i]) && typeof r[11] === 'string'), JSON.stringify(gl8.rows.find((r, i) => !same(r.slice(0, 11), glB.rows[i]))));
  check('transform: the fixture\'s lineups carry no subs list, so every Sub cell is blank (nothing is claimed) and the block is left open for the backfill', gl8.rows.every(r => r[11] === '') && gl8.subs === 'open' && gl8.fill === null && same(Object.keys(gl8).sort(), ['fill', 'gw', 'header', 'rows', 'subs']));
  check('transform: and the same fetch plan as before', same(JSON.parse(JSON.stringify(Ingest.fetchPlan(w8.details.league.id, w8.raw.boot, w8.details, w8.statics))), before.plan));
  const TN = Ingest.build(w8.raw, w8.statics, { now: w8.now, config: prodOpt.config });
  const mwCol = (T, i) => T.Matchweeks.rows.map(r => r[i]);
  check('transform: a league with no prizes or months: no Pot line in Meta, no MOTM rows, blank MOTM period and Notes in Matchweeks, the MOTM header without a prize', !TN.Meta.rows.some(r => r[0] === 'Pot') && TN.Meta.rows.map(r => r[0]).join() === 'League,Updated,Current GW' && TN.MOTM.rows.length === 0 && TN.MOTM.header[2] === 'Leader' && mwCol(TN, 2).every(v => v === '') && mwCol(TN, 4).every(v => v === ''));
  check('transform: a product league names managers by first name and last initial in Standings, Rosters, Transactions and Grades', TN.Standings.rows.every(r => /^\S+ [A-Z]\.$/.test(r[1])) && TN.Rosters.rows.every(r => /^\S+ [A-Z]\.$/.test(r[1])) && TN.Transactions.rows.every(r => /^\S+ [A-Z]\.$/.test(r[2])) && TN.Grades.rows.every(r => /^\S+ [A-Z]\.$/.test(r[2])));
  const potT = Ingest.build(w8.raw, w8.statics, { now: w8.now, config: { prizes: { pot: 120, places: [70, 30, 20], mid: 0, motm: 0 } } });
  check('transform: a league\'s own pot in Meta, without the parts it does not have', potT.Meta.rows.find(r => r[0] === 'Pot')[1] === '$120 \u00b7 1st $70 \u00b7 2nd $30 \u00b7 3rd $20' && mwCol(potT, 4)[37] === '\ud83c\udfc6 Final GW' && mwCol(potT, 4)[18] === '');
  /* odd leagues: the average's rows never stop a run, and H2H Fixtures carries it the way the engine accepts */
  const oddOk = ['null', 'ghost', 'entry'].every(avg => [5, 7, 9].every(n => {
    const w = F.world(n, { avg });
    let T; try { T = Ingest.build(w.raw, w.statics, { now: w.now, config: LC.ingestOptions(LC.toLeagueConfig(w.details, null)).config }); } catch (e) { console.log('  ' + n + ' ' + avg + ': ' + e.message); return false; }
    const names = new Set(T.Standings.rows.map(r => r[0]));
    const avgRows = T['H2H Fixtures'].rows.filter(r => !names.has(r[1]) || !names.has(r[3]));
    return names.size === n && T.Standings.rows.length === n && avgRows.length === 38 && avgRows.every(r => (names.has(r[1]) ? !names.has(r[3]) : names.has(r[3])) && (r[1] === null || r[1] === F.AVG_LE || names.has(r[1])) && (r[3] === null || r[3] === F.AVG_LE || names.has(r[3]))) &&
      T.Rosters.rows.every(r => names.has(r[0])) && T['GW Log'].rows.every(r => names.has(r[1])) && (T._meta && Object.keys(T._meta.teams).length === n);
  }));
  check('transform: odd leagues of 5, 7 and 9 in each average shape: the run never stops, Standings, Rosters and the GW Log hold the league\'s teams only, and each gameweek\'s match against the average has one team side and the other as FPL gave it (a blank or the entry id, which the engine reads as Average)', oddOk);
  /* the same rows through the tabs function's wire (src/data/tabs.js sbCell: null is a blank, a number a string) into
     the engine itself (core.gen.js under the converted config, as the Worker composes core.js): avgFixtures names the
     average side Average, every time, and the team side is the league's */
  const vm = require('vm');
  const engineOk = ['null', 'ghost', 'entry'].every(avg => {
    const w = F.world(9, { avg }), cfgN = LC.toLeagueConfig(w.details, null);
    const T = Ingest.build(w.raw, w.statics, { now: w.now, config: LC.ingestOptions(cfgN).config });
    const cell = v => (v === null || v === undefined ? '' : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : String(v));
    const h = T['H2H Fixtures'], rows = h.rows.map(r => Object.fromEntries(h.header.map((c, i) => [c, cell(r[i])])));
    const ctx = { window: {}, document: {}, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, location: { search: '', hash: '' }, navigator: {}, console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, fetch: () => Promise.reject(new Error('no')), Promise, Date, Math, JSON };
    ctx.window = ctx; vm.createContext(ctx);
    vm.runInContext(LJ.header(cfgN) + 'const HISTORY=[];\n' + read('fplgg/tools/matchweek/core.gen.js') + '\n;this.__t = { TEAMS, AVG, avgFixtures, LG_N };', ctx);
    const E = ctx.__t, out = E.avgFixtures(rows), vsAvg = out.filter(f => f.Away === E.AVG || f.Home === E.AVG);
    return E.LG_N === 9 && vsAvg.length === 38 && vsAvg.every(f => f.Away === E.AVG && !!E.TEAMS[f.Home]) && out.filter(f => f.Away !== E.AVG).every(f => E.TEAMS[f.Home] && E.TEAMS[f.Away]) && vsAvg.filter(f => f.Finished === 'TRUE').every(f => Number(f['Away pts']) > 0);
  });
  check('engine: an odd league\'s H2H Fixtures from the transform, as the tabs function serves them, read by core.gen.js under its converted config: one match a gameweek against Average (the away side), every other side a team of the league, a finished one scored', engineOk);

  /* the FPL requests a league asks for in one run */
  const planOf = (n, statics, opts) => { const w = F.world(n); return Ingest.fetchPlan(w.details.league.id, w.raw.boot, w.details, statics || Object.assign({}, w.statics, { gwStatsFinal: Object.fromEntries(Array.from({ length: 14 }, (_, i) => [i + 1, true])), gwLogLogged: Object.fromEntries(Array.from({ length: 14 }, (_, i) => [i + 1, true])) }), opts).plan.length; };
  const GLOBAL = 5;   /* draft bootstrap, classic bootstrap, classic fixtures, dream team, classic live: once a call */
  const steady = n => GLOBAL + 1 + planOf(n, null, { classicFixtures: true });
  check('requests: with the classic fixtures feed in hand the 38 draft fixture requests are left out; a steady run is 5 a call plus 5 and one a team a league (details, choices, element status, transactions, the live feed, the lineups)', [4, 6, 9, 10, 12, 16].every(n => steady(n) === GLOBAL + 5 + n) && planOf(10) - planOf(10, null, { classicFixtures: true }) === 38);
  const firstRun = n => { const w = F.world(n); return GLOBAL + 1 + Ingest.fetchPlan(w.details.league.id, w.raw.boot, w.details, { gwStatsFinal: {}, gwLogLogged: {} }, { classicFixtures: true }).plan.length; };
  check('requests: a product league\'s first run also reads every finished gameweek\'s live feed (its own GW Stats) and the lineups of the last one (its GW Log): 5 + 5 + n + 14 + n at GW15', [4, 10, 16].every(n => firstRun(n) === GLOBAL + 5 + n + 14 + n));
  check('requests: an odd league asks for no lineup of the average team (it has no FPL entry)', (() => { const w = F.world(9, { avg: 'entry' }); const p = Ingest.fetchPlan(1, w.raw.boot, w.details, { gwStatsFinal: {}, gwLogLogged: {} }, { classicFixtures: true }).plan; return !p.some(x => /entry\/(null|undefined)\//.test(x.path)) && p.filter(x => x.key === 'lineup').length === 9 && p.filter(x => x.key === 'finishedLineup').length === 9; })());
  console.log('  FPL requests a call (GW15, 14 finished): ' + [4, 6, 8, 10, 12, 16].map(n => n + ' teams ' + steady(n) + ' (before wave 13: ' + (GLOBAL + 1 + planOf(n)) + '), first run ' + firstRun(n)).join('; '));
  /* the blocks a run writes */
  const key = w => (w.league === null ? 'global' : w.league === 'L' ? 'league' : w.league) + ':' + w.tab + ':' + w.block;
  const W8 = IP.writesFor(T8, 'L', { own: false, lite: LC.liteOf(w8.details) });
  const oldOrder = ['league:Grades:all', 'league:Draft Board:all', 'league:Rosters:all', 'league:H2H Fixtures:all', 'league:Transactions:all', 'league:Standings:all', 'league:MOTM:all', 'league:Meta:all', 'league:Ratings:all', 'league:GW Log:14', 'global:Clubs:all', 'global:Club Fixtures:all', 'global:Matchweeks:all', 'global:Players:all', 'global:Predictions:15', 'global:GW Stats:14', 'global:GW Stats:15', 'global:Fixture BPS:all'];
  check('writes: the Sheet\'s league writes exactly the blocks it wrote before wave 13, in the same order and with the same rows (Fixture BPS global), then its slim details (League)', same(W8.slice(0, -1).map(key), oldOrder.filter(k => k !== 'global:Fixture BPS:all' || T8['Fixture BPS'].rows)) && W8.slice(0, -1).every(w => w.tab === 'GW Stats' ? same(w.rows, T8['GW Stats'].blocks.find(b => String(b.gw) === w.block).rows) : w.tab === 'GW Log' || w.tab === 'Predictions' || same(w.rows, T8[w.tab].rows)) && key(W8[W8.length - 1]) === 'league:League:all' && W8[W8.length - 1].extra.meta.league_entries.length === 8, W8.map(key).join(' '));
  const WP = IP.writesFor(TN, 'P', { own: true, lite: LC.liteOf(w8.details) });
  const wk = WP.map(w => (w.league === null ? 'global' : 'own') + ':' + w.tab);
  check('writes: a product league keeps Players, GW Stats and Matchweeks in its own scope and never writes their global copies; Clubs, Club Fixtures, Predictions and Fixture BPS stay global', ['own:Players', 'own:Matchweeks', 'own:GW Stats', 'global:Clubs', 'global:Club Fixtures', 'global:Predictions'].every(k => wk.includes(k)) && !['global:Players', 'global:Matchweeks', 'global:GW Stats'].some(k => wk.includes(k)) && IP.OWN_TABS.join() === 'Players,GW Stats,Matchweeks');
  const gsOwn = WP.filter(w => w.tab === 'GW Stats'), gsAll = TN['GW Stats'].blocks;
  check('writes: a product league\'s GW Stats keeps the rows the app reads (minutes or an owner), the app\'s own trim', gsOwn.length === gsAll.length && gsOwn.every((w, i) => w.rows.length === gsAll[i].rows.filter(r => r[6] > 0 || r[5] !== '').length && w.rows.length < gsAll[i].rows.length));
  check('fanout: one league, or a call that names one, runs inline; two or more: one call each to ?league=<id>, spaced', IP.fanout([{ fpl_league_id: 1 }], null, 'B', 1500) === null && IP.fanout([{ fpl_league_id: 1 }, { fpl_league_id: 2 }], '2', 'B', 1500) === null && same(IP.fanout([{ fpl_league_id: 1 }, { fpl_league_id: 2 }, { fpl_league_id: 3 }], null, 'B', 1500), [{ league: 1, url: 'B?league=1', delayMs: 0 }, { league: 2, url: 'B?league=2', delayMs: 1500 }, { league: 3, url: 'B?league=3', delayMs: 3000 }]));
  check('ingest: index.ts takes each league\'s options, skips the draft fixtures when the classic feed is in hand, memoises and counts FPL reads, fans out with the secret, and keeps EA tables to the Sheet\'s league', /LC\.ingestOptions\(league\.config\)/.test(idx) && /classicFixtures: global\.classic\.fixtures != null/.test(idx) && /run\.memo\.has\(url\)/.test(idx) && /run\.requests\+\+/.test(idx) && /IP\.fanout\(leagues \?\? \[\], only,/.test(idx) && /fetch\(f\.url, \{ headers: \{ 'x-ingest-secret': Deno\.env\.get\('INGEST_SECRET'\) \?\? '' \} \}\)/.test(idx) && /rt\.waitUntil\(calls\)/.test(idx) && /o\.ea \? await tbl\('FC27'/.test(idx) && /o\.own \? gq\.eq\('league_id', leagueId\)/.test(idx));

  /* ---- the tabs function's routes ---- */
  const prodUuid = 'u-prod', emtUuid = 'u-emt';
  const leagues = { 701: { id: prodUuid, name: 'Test League 6', config: prodRow, status: 'active' }, 45380: { id: emtUuid, name: 'El Matador Tire', config: emtRow.config, status: 'active' }, 702: { id: 'u-off', name: 'Off', config: prodRow, status: 'paused' } };
  const data = { 'u-prod|Standings': { header: ['Team'], rows: [['a']] }, 'u-prod|Players': { header: ['Code', 'Owner'], rows: [[1, 'FREE']] }, 'global|Players': { header: ['Code', 'Owner'], rows: [[1, 'Somebody Else']] }, 'global|GW Stats': { header: ['GW'], rows: [[1]] }, 'global|Matchweeks': { header: ['GW'], rows: [[1]] }, 'global|Clubs': { header: ['Short'], rows: [['AAA']] } };
  const calls = [];
  const store = { league: async id => { calls.push('league:' + id); return leagues[id] || null; }, read: async (u, tab) => { calls.push('read:' + (u || 'global') + ':' + tab); return data[(u || 'global') + '|' + tab] || null; }, lite: async u => (u === prodUuid ? LC.liteOf(later) : null) };
  const allow = new Set(['Standings', 'Players', 'GW Stats', 'Matchweeks', 'Clubs']);
  const go = (p, m) => TA.route(m || 'GET', '/functions/v1/tabs' + p, store, { allow, season: '2026/27' });
  let r = await go('/league/701/config');
  check('tabs /config: { ok: true, config } in the league.json shape, made from the row and the slim details (FPL\'s names now), passing tools/league.js problems(), cached 5 minutes', r.status === 200 && r.body.ok === true && rules(r.body.config).length === 0 && 'Brand New Name' in r.body.config.teams && r.body.config.fpl === 701 && same(r.body.config.brand, { clean: true, images: 'official' }) && r.headers['Cache-Control'] === 'public, max-age=300');
  r = await go('/league/45380/config');
  check('tabs /config: El Matador\'s row served the same way: sound, no full name, no picture, no Sheet', r.status === 200 && rules(r.body.config).length === 0 && !NOT_TEAM.some(k => JSON.stringify(r.body.config).includes('"' + k + '"')) && emtTeams.every(t => !JSON.stringify(r.body).includes(t.manager)));
  const liteWas = store.lite; store.lite = async () => ({ league: { id: 701, name: 'X' }, league_entries: [] });
  r = await go('/league/701/config'); store.lite = liteWas;
  check('tabs /config: slim details that make no sound config (no entries) fall back to the row alone', r.status === 200 && rules(r.body.config).length === 0 && Object.keys(r.body.config.teams).length === 6);
  const r404 = await go('/league/123/config'), rOff = await go('/league/702/config');
  check('tabs /config: a league that is not registered, or not active, is a 404 { ok: false, error }', r404.status === 404 && r404.body.ok === false && /not on Matchweek/.test(r404.body.error) && rOff.status === 404);
  calls.length = 0; r = await go('/league/701/tab/FC27');
  check('tabs: a tab off the allowlist is a 403 before anything is read', r.status === 403 && calls.length === 0);
  calls.length = 0; r = await go('/league/701/tab/Players');
  const r2 = await go('/league/701/tab/GW%20Stats'), r3 = await go('/league/701/tab/Matchweeks');
  check('tabs: a product league\'s Players, GW Stats and Matchweeks come from its own scope only: never the global copy with the Sheet\'s league\'s owners and months (a 404 before its first ingest)', r.status === 200 && r.body.rows[0][1] === 'FREE' && r2.status === 404 && r3.status === 404 && !calls.some(c => c === 'read:global:GW Stats' || c === 'read:global:Matchweeks' || c === 'read:global:Players'));
  r = await go('/league/45380/tab/Players');
  const rc = await go('/league/701/tab/Clubs');
  check('tabs: the Sheet\'s league still reads its global copies, and every league reads the shared global tabs (Clubs)', r.status === 200 && r.body.rows[0][1] === 'Somebody Else' && rc.status === 200 && rc.body.rows[0][0] === 'AAA' && rc.headers['Cache-Control'] === 'public, max-age=60');
  const ro = await go('/league/701/tab/Players', 'OPTIONS'), rp = await go('/league/701/config', 'POST');
  check('tabs: CORS lets matchweek.gg (any origin) read, the preflight answers 204, and anything but GET is a 405', ro.status === 204 && r.headers['Access-Control-Allow-Origin'] === '*' && rc.headers['Access-Control-Allow-Origin'] === '*' && rp.status === 405);
  check('tabs: a path it does not route is left to index.ts (null)', (await go('/health')) === null && (await go('/nothing')) === null);

  /* ---- register-league v2 ---- */
  const mk = (over) => {
    const st = { inserted: [], used: [], kicked: [], invites: [], leagues: Object.assign({}, over && over.leagues) };
    const deps = Object.assign({
      now: () => Date.parse('2026-12-08T12:00:00Z'),
      findLeague: async id => st.leagues[id] || null,
      getInvite: async code => { st.invites.push(code); return { 'beta-1': { code: 'beta-1', max_uses: 3, uses: 1, expires_at: null }, old: { code: 'old', max_uses: 3, uses: 0, expires_at: '2026-01-01T00:00:00Z' }, full: { code: 'full', max_uses: 2, uses: 2, expires_at: null } }[code] || null; },
      useInvite: async inv => { st.used.push(inv.code); },
      fetchDetails: async id => ({ status: 200, json: F.details(9, { id }) }),
      insertLeague: async row => { st.inserted.push(row); st.leagues[row.fpl_league_id] = { id: 'new', name: row.name, config: row.config, status: 'active' }; return { error: null }; },
      kick: async id => { st.kicked.push(id); },
    }, over && over.deps);
    return { st, deps };
  };
  let t = mk(); r = await RG.register({ inviteCode: 'beta-1', leagueId: '709' }, t.deps);
  check('register: a new league of nine (odd is fine): { ok, url, name, teams }, the config made from FPL\'s details and sound, the invite used once, the first ingest kicked once', r.status === 200 && r.body.ok === true && r.body.url === 'https://matchweek.gg/l/709/' && r.body.name === 'Test League 9' && r.body.teams.length === 9 && t.st.inserted.length === 1 && rules(t.st.inserted[0].config).length === 0 && t.st.inserted[0].config.fpl === 709 && t.st.used.join() === 'beta-1' && t.st.kicked.join() === '709', JSON.stringify(r.body));
  const again2 = await RG.register({ inviteCode: 'whatever', leagueId: 709 }, t.deps);
  check('register: the same league again answers its address and uses no invite (none read, none counted, nothing inserted or kicked)', again2.status === 200 && again2.body.url === 'https://matchweek.gg/l/709/' && again2.body.teams.length === 9 && t.st.invites.length === 1 && t.st.used.length === 1 && t.st.inserted.length === 1 && t.st.kicked.length === 1);
  t = mk({ leagues: { 45380: { id: 'x', name: 'El Matador Tire', config: emtRow.config, status: 'active' } } });
  r = await RG.register({ leagueId: 45380 }, t.deps);
  check('register: a league already on Matchweek in the August shape answers too, with its team names', r.status === 200 && r.body.teams.length === 8 && t.st.invites.length === 0);
  const cases = [
    [{ inviteCode: 'beta-1', leagueId: 'abc' }, null, 400, 'bad-request'], [{ inviteCode: 'beta-1', leagueId: -3 }, null, 400, 'bad-request'],
    [{ leagueId: 709 }, null, 400, 'invite'], [{ inviteCode: 'nope', leagueId: 709 }, null, 403, 'invite'], [{ inviteCode: 'old', leagueId: 709 }, null, 403, 'invite'], [{ inviteCode: 'full', leagueId: 709 }, null, 403, 'invite'],
    [{ inviteCode: 'beta-1', leagueId: 709 }, { fetchDetails: async () => ({ status: 404, json: null }) }, 404, 'not-found'],
    [{ inviteCode: 'beta-1', leagueId: 709 }, { fetchDetails: async () => ({ status: 503, json: null }) }, 502, 'fpl'],
    [{ inviteCode: 'beta-1', leagueId: 709 }, { fetchDetails: async () => { throw new Error('down'); } }, 502, 'fpl'],
    [{ inviteCode: 'beta-1', leagueId: 709 }, { fetchDetails: async () => ({ status: 200, json: F.details(8, { draftStatus: 'pre', done: 0, live: false }) }) }, 422, 'not-drafted'],
    [{ inviteCode: 'beta-1', leagueId: 709 }, { fetchDetails: async () => ({ status: 200, json: F.details(8, { scoring: 'c' }) }) }, 422, 'scoring'],
    [{ inviteCode: 'beta-1', leagueId: 709 }, { fetchDetails: async () => ({ status: 200, json: Object.assign(F.details(16), { league_entries: F.details(16).league_entries.concat([{ id: 300, entry_id: 9300, entry_name: 'One Too Many', player_first_name: 'Quinn', player_last_name: 'Ross' }]) }) }) }, 422, 'size'],
    [{ inviteCode: 'beta-1', leagueId: 709 }, { fetchDetails: async () => ({ status: 200, json: Object.assign(F.details(2), { league_entries: F.details(2).league_entries.slice(0, 1) }) }) }, 422, 'size'],
  ];
  const outs = [];
  for (const [body, deps, status, code] of cases) { const x = mk({ deps }); const y = await RG.register(body, x.deps); outs.push({ ok: y.status === status && y.body.ok === false && y.body.code === code && typeof y.body.error === 'string' && noDash(y.body.error) && x.st.inserted.length === 0 && x.st.used.length === 0 && x.st.kicked.length === 0, got: y.status + ' ' + y.body.code }); }
  check('register: refused with the page\'s reason and nothing saved or used: not an id, no code, a wrong, expired or used-up code, no such league, FPL down (an error status or no answer), not drafted, scored on points, 17 teams, one team', outs.every(o => o.ok), outs.map(o => o.got).join(', '));
  t = mk(); r = await RG.register({ inviteCode: 'beta-1', leagueId: 709 }, Object.assign({}, t.deps, { insertLeague: async () => { t.st.leagues[709] = { id: 'raced', name: 'Raced', config: prodRow, status: 'active' }; return { error: { message: 'duplicate key value violates unique constraint' } }; } }));
  check('register: two calls racing for one league: the second answers the league\'s address and uses no invite', r.status === 200 && r.body.name === 'Raced' && t.st.used.length === 0 && t.st.kicked.length === 0);
  t = mk({ leagues: { 709: { id: 'p', name: 'Paused', config: prodRow, status: 'paused' } } }); r = await RG.register({ inviteCode: 'beta-1', leagueId: 709 }, t.deps);
  check('register: a league switched off says so', r.status === 409 && r.body.code === 'paused');
  const regFn = read('supabase/functions/register-league/index.ts'), lookFn = read('supabase/functions/league-lookup/index.ts');
  check('register-league: index.ts runs register.js with the database, FPL\'s details and the kick, sends no em or en dash, and takes { inviteCode, leagueId }', /await register\(body, deps\)/.test(regFn) && /from '\.\.\/_shared\/register\.js'/.test(regFn) && /inviteCode, leagueId/.test(regFn) && !/config\.league\.fplDraftLeagueId/.test(regFn) && noDash(read('supabase/functions/_shared/register.js')));
  /* wave 15: the lookup's rules moved to _shared/lookup.js (index.ts gives it FPL), so the same words are looked for there */
  const lookRules = read('supabase/functions/_shared/lookup.js');
  check('league-lookup: 2 to 16 teams by the shared rule, odd leagues with the average team (no bye), short manager names, no em or en dash', /entriesOf\(d\)/.test(lookRules) && /MIN_TEAMS/.test(lookRules) && /MAX_TEAMS/.test(lookRules) && !/\bbye/i.test(lookRules + lookFn) && /average team/.test(lookRules) && /shortMgr\(/.test(lookRules) && noDash(lookFn) && noDash(lookRules));
  check('no em or en dash in the shared modules\' messages', ['leaguecfg.js', 'ingestplan.js', 'tabsapi.js', 'register.js', 'lookup.js'].every(f => noDash(read('supabase/functions/_shared/' + f))));
  await wave15lookup(F, noDash);
}

/* ---------- wave 15: league-lookup takes a team (?entry=<id>) ---------- */
async function wave15lookup(F, noDash) {
  const LK = await import(path.join(ROOT, 'supabase/functions/_shared/lookup.js'));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const clone = o => JSON.parse(JSON.stringify(o));
  /* FPL's public team body: built from community documentation, not recorded (the file says so until it is verified) */
  const E = require('./fixtures/fpl-entry-public.json');
  const ENTRY = E.body.entry.id, LEAGUE = E.body.entry.league_set[0];
  check('the team fixture says whether its shape was checked against FPL: SHAPE TO VERIFY until it is', typeof E.verified === 'boolean' && (E.verified || /SHAPE TO VERIFY/.test(E._note)) && Number.isInteger(ENTRY) && Number.isInteger(LEAGUE));
  const body = over => { const b = clone(E.body); Object.assign(b.entry, over || {}); return b; };

  /* ---- the one reader of FPL's team body ---- */
  check('entryLeague: the documented body gives the team\'s one league and its name', same(LK.entryLeague(E.body, ENTRY), { ok: true, leagueId: LEAGUE, team: E.body.entry.name }));
  check('entryLeague: a league listed twice is still one league; a team with no name is read all the same', same(LK.entryLeague(body({ league_set: [LEAGUE, LEAGUE] }), ENTRY), { ok: true, leagueId: LEAGUE, team: E.body.entry.name }) && same(LK.entryLeague(body({ name: null }), ENTRY), { ok: true, leagueId: LEAGUE, team: '' }) && LK.entryLeague({ entry: { league_set: [LEAGUE] } }, ENTRY).ok === true);
  check('entryLeague: no league is team-none, more than one is team-many (never the first of them)', same(LK.entryLeague(body({ league_set: [] }), ENTRY), { ok: false, code: 'team-none', team: E.body.entry.name }) && (() => { const r = LK.entryLeague(body({ league_set: [LEAGUE, LEAGUE + 1] }), ENTRY); return r.ok === false && r.code === 'team-many' && r.leagues === 2 && !('leagueId' in r); })());
  const odd = [null, undefined, 7, 'entry', [], {}, { entry: null }, { entry: [] }, { entry: 'x' }, { entry: {} }, { detail: 'Not found.' },
    body({ league_set: undefined }), body({ league_set: null }), body({ league_set: LEAGUE }), body({ league_set: String(LEAGUE) }), body({ league_set: { 0: LEAGUE } }),
    body({ league_set: [String(LEAGUE)] }), body({ league_set: [LEAGUE + 0.5] }), body({ league_set: [0] }), body({ league_set: [-LEAGUE] }), body({ league_set: [LEAGUE, null] }), body({ league_set: [{ id: LEAGUE }] }), body({ league_set: [[LEAGUE]] }), body({ league_set: [LK.MAX_ID + 1] }),
    body({ id: ENTRY + 1 }), body({ id: String(ENTRY) })];
  delete odd[11].entry.league_set;
  check('entryLeague: any other shape is fpl and names no league (' + odd.length + ' shapes: no entry, league_set missing or not a list, an id that is not a whole number in range, another team\'s body)', odd.every(b => { const r = LK.entryLeague(b, ENTRY); return r.ok === false && r.code === 'fpl' && !('leagueId' in r); }), odd.map((b, i) => i + ':' + JSON.stringify(LK.entryLeague(b, ENTRY))).filter(x => !/"code":"fpl"/.test(x)).join(' '));
  check('idOf: a query value is an id only as digits, in range', LK.idOf('709') === 709 && LK.idOf(' 709 ') === 709 && LK.idOf(709) === 709 && [null, undefined, '', 'abc', '12.5', '-3', '0', '1e3', '7 8', String(LK.MAX_ID + 1), '1234567890123'].every(v => LK.idOf(v) === null));

  /* ---- the routes, with FPL stubbed ---- */
  /* the league of the fixture's team: nine teams, the fixture's team one of them under its own entry id and name */
  const league = (n, opts) => { const d = F.details(n, Object.assign({ id: LEAGUE }, opts)); d.league_entries[3].entry_id = ENTRY; d.league_entries[3].entry_name = E.body.entry.name; return d; };
  const mk = over => {
    const calls = [], o = over || {};
    const deps = {
      fetchEntry: async id => { calls.push('entry:' + id); return o.fetchEntry ? o.fetchEntry(id) : { status: 200, json: clone(E.body) }; },
      fetchDetails: async id => { calls.push('league:' + id); return o.fetchDetails ? o.fetchDetails(id) : { status: 200, json: league(9) }; },
    };
    return { calls, deps };
  };
  let t = mk(); const byId = await LK.lookup({ id: String(LEAGUE), entry: null }, t.deps);
  check('lookup ?id=: the answer a page had before: { ok, league: { id, name, draftStatus, scoring, size, transactionMode, average }, teams: [{ fplEntryId, name, manager, firstName }], warnings }, one read of the league and none of a team',
    byId.status === 200 && same(Object.keys(byId.body), ['ok', 'league', 'teams', 'warnings']) && same(byId.body.league, { id: LEAGUE, name: 'Test League 9', draftStatus: 'post', scoring: 'h', size: 9, transactionMode: 'wav', average: true }) &&
    byId.body.teams.length === 9 && same(Object.keys(byId.body.teams[0]), ['fplEntryId', 'name', 'manager', 'firstName']) && same(byId.body.teams[0], { fplEntryId: 5000, name: F.TEAMS[0][0], manager: F.TEAMS[0][1] + ' ' + F.TEAMS[0][2][0] + '.', firstName: F.TEAMS[0][1] }) &&
    byId.body.warnings.length === 1 && /average team/.test(byId.body.warnings[0]) && !/\bbye/i.test(JSON.stringify(byId.body)) && same(t.calls, ['league:' + LEAGUE]), JSON.stringify(byId.body).slice(0, 300));
  check('lookup ?id=: no full name leaves the function (the first name and the last initial only)', F.TEAMS.slice(0, 9).every(x => !JSON.stringify(byId.body).includes(x[2])));
  t = mk(); const byEntry = await LK.lookup({ id: null, entry: String(ENTRY) }, t.deps);
  check('lookup ?entry=: the team\'s league, exactly what ?id= answers for it, plus via: { entryId, team }; FPL is read twice, the team then its league', byEntry.status === 200 && same(byEntry.body, Object.assign({}, byId.body, { via: { entryId: ENTRY, team: E.body.entry.name } })) && same(t.calls, ['entry:' + ENTRY, 'league:' + LEAGUE]), JSON.stringify(byEntry.body.via) + ' ' + t.calls.join());
  t = mk(); const both = await LK.lookup({ id: '12', entry: String(ENTRY) }, t.deps);
  check('lookup: ?entry= wins when both are given', both.status === 200 && both.body.league.id === LEAGUE && both.body.via.entryId === ENTRY);
  t = mk({ fetchDetails: async () => { const d = league(9); d.league_entries[3].entry_name = 'Renamed Since'; return { status: 200, json: d }; } });
  const renamed = await LK.lookup({ entry: ENTRY }, t.deps);
  check('lookup ?entry=: via.team is the team as its league names it (the name the app shows), the team body\'s own name only when the league gives none', renamed.body.via.team === 'Renamed Since' && (await LK.lookup({ entry: ENTRY }, mk({ fetchDetails: async () => { const d = league(9); d.league_entries[3].entry_name = ''; return { status: 200, json: d }; } }).deps)).body.via.team === E.body.entry.name);

  const refused = async (q, over) => { const x = mk(over); const r = await LK.lookup(q, x.deps); return { r, calls: x.calls }; };
  const bad = [];
  const want = async (label, q, over, status, code, more) => {
    const { r, calls } = await refused(q, over);
    const ok = r.status === status && r.body.ok === false && r.body.code === code && typeof r.body.error === 'string' && r.body.error.length > 10 && noDash(r.body.error) && (!more || more(r, calls));
    if (!ok) bad.push(label + ': ' + r.status + ' ' + r.body.code + ' ' + calls.join());
  };
  const noLeague = (r, calls) => !('league' in r.body) && !('via' in r.body) && !calls.some(c => /^league:/.test(c));
  await want('no id', {}, null, 400, 'bad-request', noLeague);
  await want('an id that is no number', { id: 'abc' }, null, 400, 'bad-request', noLeague);
  await want('an entry that is no number', { entry: '12x' }, null, 400, 'bad-request', (r, calls) => calls.length === 0);
  await want('an entry of 0', { entry: '0' }, null, 400, 'bad-request', (r, calls) => calls.length === 0);
  await want('no such league', { id: '12' }, { fetchDetails: async () => ({ status: 404, json: { detail: 'Not found.' } }) }, 404, 'not-found');
  await want('FPL down for the league', { id: '12' }, { fetchDetails: async () => { throw new Error('down'); } }, 502, 'fpl');
  await want('FPL answers 503 for the league', { id: '12' }, { fetchDetails: async () => ({ status: 503, json: null }) }, 502, 'fpl');
  await want('FPL answers a page that is no league', { id: '12' }, { fetchDetails: async () => ({ status: 200, json: null }) }, 502, 'fpl');
  await want('FPL answers JSON that is no league', { id: '12' }, { fetchDetails: async () => ({ status: 200, json: { detail: 'x' } }) }, 502, 'fpl');
  await want('a league not drafted', { id: String(LEAGUE) }, { fetchDetails: async () => ({ status: 200, json: league(8, { draftStatus: 'pre', done: 0, live: false }) }) }, 422, 'not-drafted', r => same(r.body.league, { id: LEAGUE, name: 'Test League 8' }) && !('via' in r.body));
  await want('a league of one', { id: String(LEAGUE) }, { fetchDetails: async () => { const d = league(4); d.league_entries = d.league_entries.slice(3, 4); return { status: 200, json: d }; } }, 422, 'size', r => /this one has 1\./.test(r.body.error));
  await want('no such team', { entry: ENTRY }, { fetchEntry: async () => ({ status: 404, json: { detail: 'Not found.' } }) }, 404, 'team-none', noLeague);
  await want('FPL down for the team', { entry: ENTRY }, { fetchEntry: async () => { throw new Error('down'); } }, 502, 'fpl', noLeague);
  await want('FPL answers 500 for the team', { entry: ENTRY }, { fetchEntry: async () => ({ status: 500, json: null }) }, 502, 'fpl', noLeague);
  await want('FPL answers a page for the team', { entry: ENTRY }, { fetchEntry: async () => ({ status: 200, json: null }) }, 502, 'fpl', noLeague);
  await want('a team body of another shape (no league_set)', { entry: ENTRY }, { fetchEntry: async () => ({ status: 200, json: { entry: { id: ENTRY, name: 'X', leagues: [LEAGUE] } } }) }, 502, 'fpl', noLeague);
  await want('a team body for another team', { entry: ENTRY }, { fetchEntry: async () => ({ status: 200, json: body({ id: ENTRY + 1 }) }) }, 502, 'fpl', noLeague);
  await want('a team in no league', { entry: ENTRY }, { fetchEntry: async () => ({ status: 200, json: body({ league_set: [] }) }) }, 404, 'team-none', noLeague);
  await want('a team in two leagues', { entry: ENTRY }, { fetchEntry: async () => ({ status: 200, json: body({ league_set: [LEAGUE, LEAGUE + 1] }) }) }, 422, 'team-many', noLeague);
  const unnamed = r => !('league' in r.body) && !('via' in r.body);
  await want('the league the team names does not exist', { entry: ENTRY }, { fetchDetails: async () => ({ status: 404, json: { detail: 'Not found.' } }) }, 502, 'fpl', unnamed);
  await want('the league the team names does not list the team', { entry: ENTRY }, { fetchDetails: async () => { const d = league(9); d.league_entries[3].entry_id = ENTRY + 4000; return { status: 200, json: d }; } }, 502, 'fpl', unnamed);
  await want('the league FPL answers with is another league', { entry: ENTRY }, { fetchDetails: async () => ({ status: 200, json: league(9, { id: LEAGUE + 1 }) }) }, 502, 'fpl', unnamed);
  await want('FPL down for the team\'s league', { entry: ENTRY }, { fetchDetails: async () => { throw new Error('down'); } }, 502, 'fpl', unnamed);
  await want('the team\'s league has not drafted', { entry: ENTRY }, { fetchDetails: async () => ({ status: 200, json: league(8, { draftStatus: 'pre', done: 0, live: false }) }) }, 422, 'not-drafted', r => same(r.body.league, { id: LEAGUE, name: 'Test League 8' }) && same(r.body.via, { entryId: ENTRY, team: E.body.entry.name }));
  await want('the team\'s league is too big', { entry: ENTRY }, { fetchDetails: async () => { const d = league(16); d.league_entries.push({ id: 300, entry_id: 9300, entry_name: 'One Too Many', player_first_name: 'Quinn', player_last_name: 'Ross' }); return { status: 200, json: d }; } }, 422, 'size', r => r.body.league.id === LEAGUE && r.body.via.entryId === ENTRY && /this one has 17\./.test(r.body.error));
  check('lookup: every refusal carries register-league\'s kind of code and words with no dash, and never a league it is not sure of: a bad request, no such league, FPL down or answering something else, not drafted, the size; no such team, a team in no league or in two, a team body of another shape or another team\'s, a league that does not list the team or is not the one asked for; a league found but not drafted or too big keeps its id and via', bad.length === 0, bad.join(' | '));

  const lookFn = read('supabase/functions/league-lookup/index.ts');
  const reads = [...lookFn.matchAll(/read\(`([^`]+)`\)/g)].map(m => m[1]).sort();
  check('league-lookup: index.ts runs lookup.js with FPL\'s two read-only endpoints and nothing else (the league\'s details, the team\'s public body), one fetch, GET, CORS for any origin, a code on its own failure',
    /from '\.\.\/_shared\/lookup\.js'/.test(lookFn) && /await lookup\(\{ id: q\.get\('id'\), entry: q\.get\('entry'\) \}, deps\)/.test(lookFn) && same(reads, ['entry/${id}/public', 'league/${id}/details']) && (lookFn.match(/\bfetch\(/g) || []).length === 1 && !/method:/.test(lookFn) && /'Access-Control-Allow-Origin': '\*'/.test(lookFn) && /code: 'server'/.test(lookFn) && !/createClient|SERVICE_ROLE/.test(lookFn), reads.join());
  check('lookup.js marks the team body\'s shape as to verify, as the fixture does', /SHAPE TO VERIFY/.test(read('supabase/functions/_shared/lookup.js')) === !E.verified);
}

/* ---------- 10 Dec 2026, the GW Log's Sub column: FPL's automatic substitutions (Code.gs v3.40) ---------- */
async function wave15subs(Ingest) {
  const IP = await import(path.join(ROOT, 'supabase/functions/_shared/ingestplan.js'));
  const LC = await import(path.join(ROOT, 'supabase/functions/_shared/leaguecfg.js'));
  const F = require('./fixtures/fpl-league.js');
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const idx = read('supabase/functions/ingest/index.ts');
  const HEAD11 = ['GW', 'Team', 'Player', 'Code', 'Pos', 'Club', 'GW pts', 'GW mins', 'Started', 'TOTW', 'Logged (UTC)'];
  check('sub: the GW Log\'s header is the eleven names it had, in their order, and Sub on the end', same(Ingest.GWLOG_HEAD, HEAD11.concat('Sub')) && Ingest.SUB_NONE === '-' && Ingest.SUBS_TRIES === 3);

  /* a league of three with squads of fifteen: element ids 1 to 15, 21 to 35, 41 to 55; codes 9000 + id (the body of
     entry/<entry>/event/<gw> with picks and subs, its shape verified against the live API on 10 Dec 2026) */
  const ENT = [101, 102, 103], NAMES = { 101: 'Harbour Lights', 102: 'Copper Kettle', 103: 'The Night Shift' };
  const squad = e => Array.from({ length: 15 }, (_, j) => ENT.indexOf(e) * 20 + j + 1);
  const elements = []; ENT.forEach(e => squad(e).forEach((id, j) => elements.push({ id, code: 9000 + id, web_name: 'P' + id, first_name: 'G' + id, second_name: 'F' + id, element_type: j === 0 || j === 11 ? 1 : j < 5 || j === 12 ? 2 : j < 9 || j === 13 ? 3 : 4, team: 1 + (id % 2), draft_rank: id, total_points: 60, minutes: 900, status: 'a', news: '', form: '3.0', expected_goal_involvements: '1.0', ep_this: '3.0', ep_next: '3.0' })));
  const SUBS = { 1: { 101: [[13, 4]] }, 2: {}, 3: { 101: [[12, 1]], 103: [[53, 46], [55, 50]] } };
  const slotsOf = (e, gw) => { const m = {}; squad(e).forEach((id, j) => { m[id] = j + 1; }); ((SUBS[gw] || {})[e] || []).forEach(([a, b]) => { const x = m[a]; m[a] = m[b]; m[b] = x; }); return m; };
  const body = (e, gw) => ({ picks: Object.entries(slotsOf(e, gw)).map(([el, position]) => ({ element: Number(el), position })), entry_history: {}, subs: ((SUBS[gw] || {})[e] || []).map(([a, b]) => ({ element_in: a, element_out: b, event: gw })) });
  const far = new Date(Date.now() + 7 * 864e5).toISOString().replace(/\.\d{3}Z$/, 'Z');
  const mkBoot = done => ({ events: [1, 2, 3, 4].map(id => ({ id, deadline_time: id <= done ? '2026-08-2' + id + 'T17:30:00Z' : far, finished: id <= done, waivers_time: '2026-08-2' + id + 'T10:00:00Z' })), teams: [{ id: 1, short_name: 'ARS', name: 'Arsenal', code: 3 }, { id: 2, short_name: 'AVL', name: 'Aston Villa', code: 7 }], elements });
  const details = { league: { id: 9, name: 'Sub League', scoring: 'h' }, league_entries: ENT.map((e, i) => ({ id: 11 + i, entry_id: e, entry_name: NAMES[e], player_first_name: 'A' + i, player_last_name: 'B' + i, waiver_pick: i + 1 })), matches: [], standings: [] };
  const choices = { choices: [] }; let k = 0;
  ENT.forEach(e => squad(e).forEach((id, j) => { k++; choices.choices.push({ index: k, round: j + 1, pick: ENT.indexOf(e) + 1, entry: e, entry_name: NAMES[e], element: id }); }));
  const estat = { element_status: elements.map(p => ({ element: p.id, owner: ENT[Math.floor((p.id - 1) / 20)] })) };
  const live = gw => { const el = {}; elements.forEach(p => { el[p.id] = { stats: { total_points: (p.id + gw) % 9, minutes: (p.id + gw) % 7 ? 90 : 0 } }; }); return { elements: el, fixtures: [] }; };
  const codeOf = {}; elements.forEach(p => { codeOf[p.id] = p.code; });
  /* a run through the real plan: every item answered from the bodies above; fail names the entry reads that answer nothing, nolist the bodies sent without a subs list */
  function runOnce(done, statics, opts) {
    const o = opts || {}, boot = mkBoot(done), plan = Ingest.fetchPlan(9, boot, details, statics, { classicFixtures: true, subsBackfill: o.subsBackfill });
    const results = plan.plan.map(it => {
      let m, json = null;
      if (it.key === 'choices') json = choices; else if (it.key === 'estat') json = estat; else if (it.key === 'transactions') json = { transactions: [] };
      else if ((m = /^event\/(\d+)\/live$/.exec(it.path))) json = live(Number(m[1]));
      else if ((m = /^entry\/(\d+)\/event\/(\d+)$/.exec(it.path))) { const key = m[1] + '|' + m[2]; if (!(o.fail || []).includes(key)) { json = body(Number(m[1]), Number(m[2])); if ((o.nolist || []).includes(key)) delete json.subs; } }
      return { item: it, json };
    });
    const raw = Ingest.assemble(boot, details, results); raw.classic = { boot: null, fixtures: [], dream: null, live: null };
    return { plan, T: Ingest.build(raw, statics, { now: new Date('2026-12-10T12:00:00Z'), config: {} }) };
  }
  const base = () => ({ fc27: {}, fc26: {}, existingRatings: {}, ratingsVersion: null, natMap: {}, gwStatsFinal: { 1: true, 2: true, 3: true }, gwLogLogged: {} });
  const cellOf = (rows, id) => { const r = rows.find(x => x[3] === 9000 + id); return r ? r[11] : null; };
  const want = (gw, e, id) => { const p = ((SUBS[gw] || {})[e] || []).find(x => x.includes(id)); return p ? String(9000 + (p[0] === id ? p[1] : p[0])) : '-'; };

  /* ---- the append ---- */
  let st = Object.assign(base(), { gwLogLogged: { 1: true, 2: true } });
  let R = runOnce(3, st, { nolist: ['102|3'] });
  let G = R.T['GW Log'];
  check('sub append: the gameweek is logged with twelve cells a row; the plan is the one it was (the live feed and one lineup a team for the gameweek, no backfill beside an append)', G.gw === 3 && G.rows.length === 45 && G.rows.every(r => r.length === 12) && R.plan.plan.filter(p => p.key === 'finishedLineup').length === 3 && !R.plan.plan.some(p => p.key === 'subsLineup') && !('subsBackfill' in R.plan));
  check('sub append: each substitution is paired (the sub, XI, holds the man he replaced; that man, BEN, holds the sub), every other lineup row a hyphen, all text', cellOf(G.rows, 12) === '9001' && cellOf(G.rows, 1) === '9012' && cellOf(G.rows, 53) === '9046' && cellOf(G.rows, 46) === '9053' && cellOf(G.rows, 55) === '9050' && G.rows.find(r => r[3] === 9012)[8] === 'XI' && G.rows.find(r => r[3] === 9001)[8] === 'BEN' && [101, 103].every(e => squad(e).every(id => cellOf(G.rows, id) === want(3, e, id))) && G.rows.every(r => typeof r[11] === 'string'));
  check('sub append: a team whose body has no subs list keeps its lineup and a blank Sub (no hyphen, no guess), and the block is left open', squad(102).every(id => { const r = G.rows.find(x => x[3] === 9000 + id); return (r[8] === 'XI' || r[8] === 'BEN') && r[11] === ''; }) && G.subs === 'open');
  R = runOnce(3, st, { fail: ['102|3'] });
  check('sub append: a team whose lineup read fails is logged as before (Started blank) with a blank Sub; with every other list read the block is done', squad(102).every(id => { const r = R.T['GW Log'].rows.find(x => x[3] === 9000 + id); return r[8] === '' && r[11] === ''; }) && R.T['GW Log'].subs === 'done');
  R = runOnce(3, st);
  const W = IP.writesFor(R.T, 'L', { own: false, lite: LC.liteOf(details) }).filter(w => w.tab === 'GW Log');
  check('sub append: the block is written once, final, its meta saying every lineup row has its Sub', W.length === 1 && W[0].block === '3' && W[0].extra.final === true && same(W[0].extra.meta, { subs: 'done' }) && same(W[0].header, Ingest.GWLOG_HEAD) && R.T['GW Log'].rows.filter(r => r[11] !== '-').length === 6);

  /* ---- the backfill of stored blocks ---- */
  /* GW1 to GW3 as stored before the column: eleven names, eleven cells; GW1 logged while entry 102 went by another name */
  const stored = {};
  [1, 2, 3].forEach(gw => { const T0 = runOnce(gw, Object.assign(base(), { gwLogLogged: Object.fromEntries(Array.from({ length: gw - 1 }, (_, i) => [i + 1, true])) })).T['GW Log'];
    stored[gw] = { header: HEAD11.slice(), rows: T0.rows.map(r => { const o = r.slice(0, 11); if (gw === 1 && o[1] === NAMES[102]) o[1] = 'Kettle Rovers'; return o; }), meta: null }; });
  const blocksOf = () => IP.logBlocks(Object.keys(stored).map(b => ({ block: b, header: stored[b].header, meta: stored[b].meta })));
  const logged3 = { 1: true, 2: true, 3: true };
  /* one ingest run on the stored blocks, as index.ts does it: the plan picks the gameweek, the block is read, the
     transform fills it, writesFor writes it back */
  function ingestRun(opts) {
    const statics = Object.assign(base(), { gwLogLogged: logged3, gwLogBlocks: blocksOf() });
    const plan = Ingest.fetchPlan(9, mkBoot(3), details, statics, { classicFixtures: true, subsBackfill: (opts || {}).subsBackfill });
    if (plan.subsBackfill != null) { const b = stored[plan.subsBackfill]; statics.gwLogFill = { gw: plan.subsBackfill, header: b.header, rows: b.rows, tries: Number(b.meta && b.meta.tries) || 0 }; }
    const R2 = runOnce(3, statics, opts), writes = IP.writesFor(R2.T, 'L', { own: false, lite: LC.liteOf(details) }).filter(w => w.tab === 'GW Log');
    writes.forEach(w => { stored[w.block] = { header: w.header, rows: w.rows, meta: w.extra.meta }; });
    return { plan, T: R2.T, writes, asked: plan.plan.filter(p => p.key === 'subsLineup').map(p => p.path) };
  }
  const frozen = gw => JSON.stringify(stored[gw].rows.map(r => r.slice(0, 11)));
  const was = { 1: frozen(1), 2: frozen(2), 3: frozen(3) };
  check('sub backfill: logBlocks reads the stored blocks (no Sub in the header, no meta: to do), and the plan leaves the backfill out on a live call or with a match in its window', same(blocksOf()['1'], { sub: false, subs: null, tries: 0 }) && ingestRun({ subsBackfill: false }).asked.length === 0 && !('subsBackfill' in ingestRun({ subsBackfill: false }).plan) && frozen(1) === was[1] && stored[1].header.length === 11);
  const steady = Ingest.fetchPlan(9, mkBoot(3), details, Object.assign(base(), { gwLogLogged: logged3 }), { classicFixtures: true }).plan.length;
  let run1 = ingestRun({ fail: ['103|1'] });
  /* the plan holds 4 and one a team (choices, element status, transactions, the live feed, a lineup a team); the league's details, read before it, make the 5 */
  check('sub backfill: one gameweek a run, one request a team, named in the plan (subsBackfill): the steady 5 and one a team, plus one a team', run1.plan.subsBackfill === 1 && same(run1.asked, ['entry/101/event/1', 'entry/102/event/1', 'entry/103/event/1']) && run1.plan.plan.length === steady + 3 && 1 + steady === 5 + 3);
  check('sub backfill: the lowest stored gameweek goes first (the tabs function serves the first block\'s header for the whole tab, so the column shows at once)', run1.writes.length === 1 && run1.writes[0].block === '1' && same(stored[1].header, Ingest.GWLOG_HEAD));
  check('sub backfill: the block is its own rows with one more cell: the first eleven cells of every row untouched, still final', frozen(1) === was[1] && stored[1].rows.every(r => r.length === 12) && run1.writes[0].extra.final === true);
  check('sub backfill: a team renamed since the log was written is found by the Codes of its picks; the substitution is paired', squad(102).every(id => cellOf(stored[1].rows, id) === '-') && cellOf(stored[1].rows, 13) === '9004' && cellOf(stored[1].rows, 4) === '9013' && stored[1].rows.filter(r => r[1] === 'Kettle Rovers').length === 15);
  check('sub backfill: a team whose lineup read fails gets no cell (no marker written), the block stays open with its try counted', squad(103).every(id => cellOf(stored[1].rows, id) === '') && same(stored[1].meta, { subs: 'open', tries: 1 }) && run1.T['GW Log'].fill.open === 15 && run1.T['GW Log'].fill.cells === 30);
  let run2 = ingestRun();
  check('sub backfill: then the newest stored gameweek (GW3), whole in one run: both of entry 103\'s substitutions, done', run2.plan.subsBackfill === 3 && ENT.every(e => squad(e).every(id => cellOf(stored[3].rows, id) === want(3, e, id))) && same(stored[3].meta, { subs: 'done', tries: 1 }) && frozen(3) === was[3]);
  let run3 = ingestRun();
  check('sub backfill: a week with no substitution (GW2): every lineup row a hyphen, so "none" and "not checked" differ', run3.plan.subsBackfill === 2 && stored[2].rows.every(r => r[11] === '-') && same(stored[2].meta, { subs: 'done', tries: 1 }) && frozen(2) === was[2]);
  const before4 = JSON.stringify(stored[1].rows);
  let run4 = ingestRun();
  check('sub backfill: the open gameweek is retried on the next run, and the team that failed is filled; the cells already written are kept (idempotent)', run4.plan.subsBackfill === 1 && ENT.every(e => squad(e).every(id => cellOf(stored[1].rows, id) === want(1, e, id))) && same(stored[1].meta, { subs: 'done', tries: 2 }) && JSON.stringify(stored[1].rows.filter(r => r[1] !== NAMES[103])) === JSON.stringify(JSON.parse(before4).filter(r => r[1] !== NAMES[103])) && frozen(1) === was[1]);
  let run5 = ingestRun();
  check('sub backfill: it stops for good once every stored gameweek is checked: the plan is the steady one, nothing is written', !('subsBackfill' in run5.plan) && run5.asked.length === 0 && run5.plan.plan.length === steady && run5.writes.length === 0 && run5.T['GW Log'].fill === null);
  /* a gameweek that never answers: three runs, then left */
  stored[2] = { header: HEAD11.slice(), rows: JSON.parse(was[2]), meta: null };
  const tries = [1, 2, 3, 4].map(() => { const r = ingestRun({ fail: ['101|2', '102|2', '103|2'] }); return r.plan.subsBackfill == null ? 0 : r.asked.length; });
  check('sub backfill: a gameweek FPL never answers for gets three runs (the Sub name written, every cell blank, nothing claimed), then no more requests', tries.join() === '3,3,3,0' && same(stored[2].meta, { subs: 'open', tries: 3 }) && same(stored[2].header, Ingest.GWLOG_HEAD) && stored[2].rows.every(r => r[11] === '') && frozen(2) === was[2]);
  check('subsNext: nothing stored, or everything done or out of tries: null; an open block that is not the first: the newest open one', Ingest.subsNext({}) === null && Ingest.subsNext(null) === null && Ingest.subsNext({ 1: { sub: true, subs: 'done', tries: 1 }, 2: { sub: true, subs: 'open', tries: 3 } }) === null && Ingest.subsNext({ 4: { sub: true, subs: 'done' }, 5: { sub: false, subs: null }, 6: { sub: false, subs: null }, 7: { sub: true, subs: 'open', tries: 1 } }) === 7 && Ingest.subsNext({ 4: { sub: false, subs: null }, 5: { sub: false, subs: null } }) === 4 && Ingest.subsNext({ 4: { sub: true, subs: 'open', tries: 1 }, 5: { sub: false, subs: null } }) === 5);
  check('subsOf and subCells read FPL\'s list defensively: no list, another shape, a man outside the picks or two men on one side of the line give null, never a guess', Ingest.subsOf({ picks: [] }, 3) === null && Ingest.subsOf({ subs: [{ element_in: 1 }] }, 3) === null && same(Ingest.subsOf({ subs: [{ element_in: 12, element_out: 1, event: 3 }, { element_in: 13, element_out: 2, event: 2 }] }, 3), [[12, 1]]) && Ingest.subCells(slotsOf(101, 2), [[99, 1]], codeOf) === null && Ingest.subCells(slotsOf(101, 2), [[2, 3]], codeOf) === null && Ingest.subCells(null, [], codeOf) === null);
  check('liveWindow: a match from 15 minutes before kick-off to 2 h 45 after it, not finished, holds the backfill; a finished one or none does not', IP.liveWindow([{ kickoff_time: new Date(Date.now() + 10 * 60e3).toISOString() }], Date.now()) === true && IP.liveWindow([{ kickoff_time: new Date(Date.now() - 100 * 60e3).toISOString(), finished: false }], Date.now()) === true && IP.liveWindow([{ kickoff_time: new Date(Date.now() - 100 * 60e3).toISOString(), finished: true }], Date.now()) === false && IP.liveWindow([{ kickoff_time: new Date(Date.now() + 3 * 3600e3).toISOString() }], Date.now()) === false && IP.liveWindow(null, Date.now()) === false);
  /* the budget on a league of the wave 13 sizes, at GW15 */
  const budget = [4, 10, 16].every(n => { const w = F.world(n), logged = Object.fromEntries(Array.from({ length: 14 }, (_, i) => [i + 1, true])), blocks = Object.fromEntries(Array.from({ length: 14 }, (_, i) => [i + 1, { sub: false, subs: null, tries: 0 }]));
    const p = Ingest.fetchPlan(w.details.league.id, w.raw.boot, w.details, Object.assign({}, w.statics, { gwStatsFinal: logged, gwLogLogged: logged, gwLogBlocks: blocks }), { classicFixtures: true });
    return p.subsBackfill === 1 && 1 + p.plan.length === 5 + n + n && p.plan.filter(x => x.key === 'subsLineup').length === n; });
  check('requests: a backfill run is the steady 5 and one a team a league plus one a team for one gameweek (leagues of 4, 10 and 16 at GW15), and an odd league asks nothing of the average team', budget && (() => { const w = F.world(9, { avg: 'entry' }); const lg = Object.fromEntries(Array.from({ length: 14 }, (_, i) => [i + 1, true])); const p = Ingest.fetchPlan(1, w.raw.boot, w.details, { gwStatsFinal: lg, gwLogLogged: lg, gwLogBlocks: { 14: { sub: false } } }, { classicFixtures: true }).plan.filter(x => x.key === 'subsLineup'); return p.length === 9 && !p.some(x => /entry\/(null|undefined)\//.test(x.path)); })());
  check('ingest: index.ts reads the stored blocks\' headers and meta, holds the backfill on a live call and in a match window, reads the one block the plan names and reports what it filled', /select\('block, header, meta'\)\.eq\('tab', 'GW Log'\)/.test(idx) && /st\.gwLogBlocks = IP\.logBlocks\(gl \?\? \[\]\)/.test(idx) && /const subsBackfill = !live && !IP\.liveWindow\(global\.classic\.fixtures, Date\.now\(\)\);/.test(idx) && /\.eq\('block', String\(plan\.subsBackfill\)\)\.maybeSingle\(\)/.test(idx) && /ingestLeague\(lg, global, run, mode === 'live'\)/.test(idx) && /subsBackfill: fill \? \{ gw: fill\.gw, cells: fill\.cells, open: fill\.open, tries: fill\.tries \} : null/.test(idx));
  check('sub: no em or en dash in what the ingest gained', !/[\u2013\u2014]/.test(read('supabase/functions/_shared/ingestplan.js')) && !/[\u2013\u2014]/.test(read('supabase/functions/ingest/transform.esm.js').split('GW Log\'s Sub column')[1].split('the pipeline')[0]));
}

