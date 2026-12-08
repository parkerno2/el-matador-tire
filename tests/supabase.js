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
check('_shared holds the four pure modules the functions import (no index.ts, so it is never a function)', SHARED.join() === 'ingestplan.js,leaguecfg.js,register.js,tabsapi.js', SHARED.join());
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
  check('transform: with El Matador\'s row, every tab of a league of eight is what main\'s transform (53dc39d, El Matador\'s defaults) built, cell for cell (tests/fixtures/ingest-before-53dc39d.json)', same(JSON.parse(JSON.stringify(T8)), before.tabs), Object.keys(before.tabs).filter(k => !same(JSON.parse(JSON.stringify(T8[k])), before.tabs[k])).join(', '));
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
  check('league-lookup: 2 to 16 teams by the shared rule, odd leagues with the average team (no bye), short manager names, no em or en dash', /entriesOf\(d\)/.test(lookFn) && /MIN_TEAMS/.test(lookFn) && /MAX_TEAMS/.test(lookFn) && !/\bbye/i.test(lookFn) && /average team/.test(lookFn) && /shortMgr\(/.test(lookFn) && noDash(lookFn));
  check('no em or en dash in the shared modules\' messages', ['leaguecfg.js', 'ingestplan.js', 'tabsapi.js', 'register.js'].every(f => noDash(read('supabase/functions/_shared/' + f))));
}
