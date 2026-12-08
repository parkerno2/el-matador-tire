// v3.38 tests: app opens per team, for the commissioner (Parker, 7 Dec 2026: per-manager app opens, visible only to him;
// "if they go and read the privacy policy that's fine by me"). hit { gw, team } counts the open in Usage as before and,
// for a league team, in the hidden Usage teams tab (GW, Team, Opens, Last (UTC)); a missing, unknown or malformed team
// counts the open alone; usage gives the commissioner teams: [{ gw, team, opens }] beside rows, and nobody else anything.
//   node tests/codegs/v338.js
const H = require('./harness.js');
const T = H.make();
const { ctx, sheets, props, check, src } = T;
const post = o => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(o) } }).t);
const usage = () => (sheets.Usage ? sheets.Usage.rows : []);
const byTeam = () => (sheets['Usage teams'] ? sheets['Usage teams'].rows : []);
const row = (gw, team) => byTeam().find(r => r[0] === gw && r[1] === team);
const TEAMS = T.sheets.Standings.rows.slice(1).map(r => r[0]);
const A = TEAMS[0], B = TEAMS[1], C = TEAMS[2];

console.log('--- V the version');
check('V1 EMT_VERSION is v3.38 or later and the CHANGELOG opens with it', ctx.emtSelfVersion(src) === ctx.EMT_VERSION && ctx.emtSelfCmp(ctx.EMT_VERSION, 'v3.38') >= 0 && /\* v3\.38 · 7 Dec 2026\n \*   App opens per team, for the commissioner/.test(src));
check('V2 the header line names v3.38 before v3.37', /Google Sheet \+ Apps Script · (v3\.\d+ \([^)]*\) · )*v3\.38 \(app opens per team, for the commissioner\) · v3\.37 \(the preview looks back at the week before\)/.test(src));
check('V3 the self-update still accepts this file', ctx.emtSelfSane(src) === '', ctx.emtSelfSane(src));

console.log('--- H the hit, per team');
const propsBefore = JSON.stringify(props);
let locks = { tried: 0, released: 0 };
const L0 = ctx.LockService;
ctx.LockService = { getScriptLock: L0.getScriptLock, getDocumentLock: () => ({ tryLock() { locks.tried++; return true; }, releaseLock() { locks.released++; } }) };
const hits = [
  post({ action: 'hit', gw: 6, team: A, token: 'tok-secret-123', device: 'iphone-abc-999', ip: '203.0.113.7', ua: 'Mozilla/5.0 Personal' }),
  post({ action: 'hit', gw: 6, team: A }), post({ action: 'hit', gw: '6', team: B }), post({ action: 'hit', gw: 7, team: A }),
];
check('H1 each hit with a league team: { ok: true }, counted in Usage as before (GW6 3, GW7 1)', hits.every(x => JSON.stringify(x) === '{"ok":true}') && usage().length === 3 && usage()[1][0] === 6 && usage()[1][1] === 3 && usage()[2][0] === 7 && usage()[2][1] === 1, JSON.stringify(usage()));
check('H2 and in the hidden Usage teams tab, one row a gameweek and team: GW6 ' + A + ' 2, GW6 ' + B + ' 1, GW7 ' + A + ' 1', sheets['Usage teams'].hidden === true && byTeam()[0].join('|') === 'GW|Team|Opens|Last (UTC)' && byTeam().length === 4
  && row(6, A)[2] === 2 && row(6, B)[2] === 1 && row(7, A)[2] === 1 && byTeam().slice(1).every(r => r.length === 4 && /^'\d{4}-\d\d-\d\dT/.test(r[3])), JSON.stringify(byTeam()));
const unknown = [post({ action: 'hit', gw: 6, team: 'Nobody FC' }), post({ action: 'hit', gw: 6, team: '' }), post({ action: 'hit', gw: 6, team: 42 }), post({ action: 'hit', gw: 6, team: [A] }),
  post({ action: 'hit', gw: 6, team: { name: A } }), post({ action: 'hit', gw: 6, team: '=HYPERLINK("x")' }), post({ action: 'hit', gw: 6, team: A.repeat(10) }), post({ action: 'hit', gw: 6 })];
check('H3 a missing, unknown or malformed team: the open still counts in Usage, no team row is made or changed', unknown.every(x => x.ok === true) && usage()[1][1] === 11 && byTeam().length === 4 && row(6, A)[2] === 2 && !byTeam().some(r => /Nobody|HYPERLINK/.test(String(r[1]))), JSON.stringify(byTeam()));
check('H4 a team with spaces around it is the team', post({ action: 'hit', gw: 6, team: '  ' + C + ' ' }).ok && row(6, C) && row(6, C)[2] === 1 && byTeam().length === 5);
const everything = JSON.stringify(sheets) + JSON.stringify(props) + JSON.stringify(T.cache) + T.logs.join('\n');
check('H5 nothing else is kept: no token, device, address or browser in the tabs, properties, cache or log; the Usage tab carries no team', ['tok-secret-123', 'iphone-abc-999', '203.0.113.7', 'Mozilla'].every(x => !everything.includes(x)) && !TEAMS.some(t => JSON.stringify(usage()).includes(t)) && JSON.stringify(props) === propsBefore && usage().every(r => r.length === 4));
check('H6 both counts under the one document lock, taken and released once a hit', locks.tried === 13 && locks.released === 13, JSON.stringify(locks));
const bad = [0, 39, '5a', null].map(g => post({ action: 'hit', gw: g, team: A }));
check('H7 a bad gameweek is still refused with a team: badgw, nothing counted for anyone', bad.every(x => x.ok === false && x.error === 'badgw') && row(6, A)[2] === 2 && byTeam().length === 5 && locks.tried === 13);
T.cache.EMT_HIT_N = '300';
const dropped = post({ action: 'hit', gw: 6, team: A });
check('H8 past the rate limit the open is dropped for the team too', dropped.ok === true && dropped.dropped === true && row(6, A)[2] === 2);
delete T.cache.EMT_HIT_N;
ctx.LockService = { getScriptLock: L0.getScriptLock, getDocumentLock: () => ({ tryLock() { return false; }, releaseLock() { } }) };
const busy = post({ action: 'hit', gw: 6, team: A });
check('H9 no lock: busy, nothing counted for the team either', busy.ok === false && busy.error === 'busy' && row(6, A)[2] === 2);
ctx.LockService = L0;
/* the team list is read once and cached 10 minutes: a burst of opens reads Standings once */
let reads = 0; const st = sheets.Standings, gr = st.getRange.bind(st);
st.getRange = function () { reads++; return gr.apply(null, arguments); };
delete T.cache.EMT_TEAMS_LIST;
for (let i = 0; i < 5; i++) post({ action: 'hit', gw: 8, team: B });
check('H10 the league\'s teams are read once for five opens (cached), and GW8 ' + B + ' has 5', reads === 1 && row(8, B)[2] === 5 && JSON.parse(T.cache.EMT_TEAMS_LIST).length === TEAMS.length, 'reads ' + reads);
st.getRange = gr;
check('H11 the team check is the league\'s own list (Standings, else Rosters), never a hard-coded name', /function emtHitTeam\(raw\) \{[\s\S]*?emtTeams\(\)[\s\S]*?\n\}/.test(src) && !/EMT_USAGE_TEAM[^\n]*Cold Palmers/.test(src));

console.log('--- U usage, the commissioner\'s alone');
const cp = post({ action: 'claim', team: 'Cold Palmers', pin: '4321' }), other = TEAMS.find(t => t !== 'Cold Palmers'), ot = post({ action: 'claim', team: other, pin: '1111' });
let r = post({ action: 'usage', team: 'Cold Palmers', token: cp.token });
const want = byTeam().slice(1).map(x => ({ gw: x[0], team: x[1], opens: x[2] })).sort((a, b) => b.gw - a.gw || b.opens - a.opens || (a.team < b.team ? -1 : 1));
check('U1 the commissioner gets rows as before and teams: { gw, team, opens }, newest gameweek first, most opens first within it', cp.ok && r.ok === true && Array.isArray(r.rows) && r.rows[0].gw === 8
  && JSON.stringify(r.teams) === JSON.stringify(want) && r.teams[0].gw === 8 && r.teams[0].opens === 5 && r.teams.every(x => Object.keys(x).join() === 'gw,team,opens'), JSON.stringify(r.teams));
check('U2 the figures add up: every team row\'s opens are within its gameweek\'s total', r.teams.every(t => t.opens <= (r.rows.find(x => x.gw === t.gw) || { opens: 0 }).opens));
const no = [post({ action: 'usage', team: other, token: ot.token }), post({ action: 'usage', team: 'Cold Palmers', token: 'nope' }), post({ action: 'usage', team: 'Cold Palmers' }), post({ action: 'usage' })];
check('U3 anyone else (another manager signed in, a wrong or missing token, no team): commissioner only, no teams', no.every(x => JSON.stringify(x) === '{"ok":false,"error":"commissioner only"}'), JSON.stringify(no));
props.EMT_COMMISH = other;
check('U4 EMT_COMMISH moves it, per team as well', post({ action: 'usage', team: other, token: ot.token }).teams.length === want.length && post({ action: 'usage', team: 'Cold Palmers', token: cp.token }).error === 'commissioner only');
delete props.EMT_COMMISH;
delete sheets['Usage teams'];
r = post({ action: 'usage', team: 'Cold Palmers', token: cp.token });
check('U5 no Usage teams tab yet (opens counted before v3.38): teams [], rows as before, no tab made by reading', r.ok === true && JSON.stringify(r.teams) === '[]' && r.rows.length > 0 && !sheets['Usage teams']);

console.log('--- P the privacy page says so');
const fs = require('fs');
const priv = fs.readFileSync(__dirname + '/../../privacy.html', 'utf8');
check('P1 the league app\'s privacy page: opens counted per gameweek and team, the commissioner can see opens per team; "anonymous" gone from those lines', /opened each gameweek and for which team/.test(priv) && /commissioner can see the opens per team/.test(priv) && !/as one anonymous number/.test(priv) && !/that anonymous number of app opens/.test(priv));
check('P2 no em or en dash in what this version wrote', !/[–—]/.test(src.slice(src.indexOf(' * v3.38 ·'), src.indexOf(' * v3.37 ·'))) && !/[–—]/.test(src.slice(src.indexOf('function emtHitTeam'), src.indexOf('function emtUsage'))));

T.done();
