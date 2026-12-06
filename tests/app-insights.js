// The Stats tab's numbers (src/data/insights.js) and screens (src/pages/stats.js, src/pages/stats/views.js), 5 Dec 2026
// (Parker: "deeper insights into how your team and other teams are performing ... pull very advanced stats out of
// everything we have"). Four parts, plain Node, no network:
//   C the code: the module is pure (no import, no DOM), documented, dash-free; the tab is wired in (the bottom bar
//     carries Stats where the Feed was; the Feed itself was cut the same night, #/feed lands on Home), its stylesheet tokens only;
//   U a stub league of four, every figure computed by hand in the comments below: the best XI and its formations,
//     the lineups, the three tables, where the points came from, the moves (a chain folded, a trade counted for both
//     sides, two players called King, a pending move, a name that cannot be placed, a denied claim), finishing;
//   E the whole engine (core.gen.js with the demo's LEAGUE header) on the committed demo tabs, where every figure is
//     recomputed here from the raw tabs by a second, independent method (the best XI by trying every eleven of the
//     fifteen; the tables, the breakdown, the moves and the sums straight from the rows). The demo's snapshot is
//     refreshed daily, so nothing here is a literal of today's data;
//   S the screens drawn in a vm on the demo: every figure on them is the module's, nothing reads NaN or undefined.
//   node tests/app-insights.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + info : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg', 'tools', 'matchweek') + '/';
const rd = f => fs.readFileSync(MW + f, 'utf8');
const SRC = rd('src/data/insights.js'), VIEWS = rd('src/pages/stats/views.js'), PAGE = rd('src/pages/stats.js'), CSS = rd('src/css/22-insights.css');
const MAIN = rd('src/main.js'), UIJS = rd('src/ui.js'), MENU = rd('src/sheets/menu.js'), CORE = rd('core.gen.js');
const EXPORTS = ['finishedGws', 'bestXI', 'lineups', 'tables', 'sources', 'parseExplain', 'moves', 'finishing', 'results', 'positions', 'players', 'defence', 'picks', 'noShows', 'profile', 'CATS', 'FORMATIONS', 'POS', 'closeMargin'];
const moduleCode = () => '(function(){' + SRC.replace(/^export (function|const|let) /gm, '$1 ') + '\nreturn {' + EXPORTS.join(',') + '};})()';
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;
const r1 = v => Math.round(v * 10) / 10;

/* ---------- C the code ---------- */
console.log('--- C the code');
check('C1 insights.js exports the documented functions', EXPORTS.every(n => new RegExp('^export (function|const) ' + n + '\\b', 'm').test(SRC)));
const bare = SRC.replace(/\/\*[\s\S]*?\*\//g, '');
check('C2 insights.js imports nothing and touches no DOM or storage: a pure function of the engine\'s globals', !/^\s*import\b/m.test(SRC) && !/document\.|window\.|innerHTML|localStorage/.test(bare));
check('C3 the header documents every function\'s shape', ['finishedGws() -> [gw, ...]', 'bestXI(squad) -> { pts, xi: [code, ...] }', 'lineups() -> { gws, teams: { team: T }, order:', 'tables() -> { gws, teams: { team: { real, ap, xp, luck } }, order: { real, ap, xp } }', 'sources() -> { gws, cats:', 'moves() -> { gws, list: [M], teams:', 'finishing() -> { gws, players: [F], teams:', 'results() -> { gws, close, teams: { team: R } }', 'positions() -> { gws, teams:', 'players() -> { gws, teams: { team: [P] } }', 'defence() -> { gws, teams: { team: D }, players:', 'picks() -> { gws, teams: { team: K }, order }', 'noShows() -> { gws, teams:', 'profile(team) ->'].every(s => SRC.includes(s)));
check('C4 no em or en dash in the module, the screens, the page, their stylesheet or this test', ![SRC, VIEWS, PAGE, CSS, fs.readFileSync(__filename, 'utf8')].some(s => /[\u2013\u2014]/.test(s)));
check('C5 no emoji in the screens', !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}]/u.test(VIEWS + PAGE));
check('C6 the bottom bar carries Stats where the Feed was: Matchday, My team, League, Stats', /const items = \[\['matchday', 'Matchday', '#\/matchday'\], \['team', 'My team', '#\/team'\], \['league', 'League', '#\/league'\], \['stats', 'Stats', '#\/stats'\]\];/.test(UIJS) && /\n  stats: '<path /.test(UIJS));
check('C7 the router knows Stats; the Feed is no page (cut 5 Dec 2026, #/feed lands on Home)', /^import stats from '\.\/pages\/stats\.js';/m.test(MAIN) && /const PAGES = \{ matchday, team, league, stats\b[^}]*\};/.test(MAIN) && !/const PAGES = \{[^}]*\bfeed\b/.test(MAIN));
check('C8 the Menu has no Feed row (the Feed is cut)', !/#\/feed/.test(MENU));
check('C9 the Gameweek Show keeps its row on Home (showRow after the matchups, the newest article under it)', /\+ showRow\(\)\n    \+ articleRow\(\);/.test(rd('src/pages/matchday/home.js')));
const cssBare = CSS.replace(/\/\*[\s\S]*?\*\//g, '');
check('C10 the stylesheet is tokens only: no hex colour, no rgb', !/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(cssBare));
const small = []; cssBare.replace(/font(?:-size)?:[^;}]*?(\d+(?:\.\d+)?)px/g, (m, n) => { if (+n < 11) small.push(m); });
check('C11 nothing under 11 px in the stylesheet', small.length === 0, small.join(' | '));
const cssFiles = fs.readdirSync(MW + 'src/css').filter(f => f.endsWith('.css')).sort();
check('C12 22-insights.css sorts before 65-stats.css (the stats scope stays the last stylesheet)', cssFiles.indexOf('22-insights.css') > -1 && cssFiles[cssFiles.length - 1] === '65-stats.css');
check('C13 the page reads its numbers from the module only: no engine call in the screens beyond the roster and the table names', !/luckAgg|tsxCalc|schedLuck|xiPtsMap|benchByGw/.test(VIEWS + PAGE));
check('C14 the picked manager is a per-phone convenience in localStorage (emt-ix), read and written in try', /const KEY = 'emt-ix';/.test(PAGE) && /try \{ const j = JSON\.parse\(localStorage\.getItem\(KEY\)/.test(PAGE) && /const save = \(\) => \{ try \{ localStorage\.setItem\(KEY/.test(PAGE));
check('C15 the gallery and the contrast audit walk the five Stats views', ['fplgg/tools/gallery/gallery.js', 'fplgg/tools/contrast/audit.js'].every(f => /for \(const s of \['overview', 'results', 'points', 'lineups', 'moves'\]\) \{ await go\('#\/stats\/' \+ s\); await scan\('stats ' \+ s\); \}/.test(fs.readFileSync(path.join(ROOT, f), 'utf8'))));
check('C16 Stats is five views on one pill row (Overview, Results, Points, Lineups, Moves), the prototype\'s addresses kept as aliases, the picker above every view', /SUBS = \[\{ id: 'overview', title: 'Overview' \}, \{ id: 'results', title: 'Results' \}, \{ id: 'points', title: 'Points' \}, \{ id: 'lineups', title: 'Lineups' \}, \{ id: 'moves', title: 'Moves' \}\];/.test(VIEWS) && /alias: \{ home: 'overview', luck: 'results', finishing: 'points' \}/.test(PAGE) && /UI\.pills\(V\.SUBS\.map/.test(PAGE) && /\+ V\.picker\(sel\) \+ body/.test(PAGE));
check('C17 one name per person: no team short name (the last word of a team name) anywhere in the views; managers by first name', !/UI\.short\(/.test(VIEWS) && /const first = t => UI\.first\(t\);/.test(VIEWS));
check('C18 the views write the five text roles and no retired grey (--tx3, --num2) or faked Barlow weight in their stylesheet', /class="t-fig/.test(VIEWS) && /class="t-sfig/.test(VIEWS) && /class="t-lab/.test(VIEWS) && /class="t-meta/.test(VIEWS) && /class="t-sec/.test(VIEWS) && !/var\(--tx3\)|var\(--num2\)/.test(cssBare) && !/font-weight:\s*(400|800|900)[^}]*var\(--f-num\)|var\(--f-num\)[^}]*font-weight:\s*(400|800|900)/.test(cssBare));

/* ---------- U a stub league of four, by hand ---------- */
console.log('--- U a stub league, every figure by hand');
const num = v => { const n = parseFloat(typeof v === 'string' ? v.replace(/,/g, '') : v); return isNaN(n) ? 0 : n; };
function stub(world, x) {
  const ctx = { console, Math, JSON, Set, Map, Object, Array, String, Number, RegExp, Error, Infinity, NaN, isNaN, parseFloat, Date,
    num, fin: v => v === true || v === 'TRUE', TEAMS: world.TEAMS, D: world.D, luckAgg: () => x };
  vm.createContext(ctx);
  return vm.runInContext(moduleCode(), ctx);
}
const sq = (team, gw, xi, bench) => xi.map(([Player, Pos, pts, Code]) => ({ GW: String(gw), Team: team, Player, Code: Code || team + '-' + Player, Pos, 'GW pts': String(pts), Started: 'XI' }))
  .concat(bench.map(([Player, Pos, pts, Code]) => ({ GW: String(gw), Team: team, Player, Code: Code || team + '-' + Player, Pos, 'GW pts': String(pts), Started: 'BEN' })));
const xi442 = (p, pts, swap) => { const base = [[p + 'G1', 'GKP'], [p + 'D1', 'DEF'], [p + 'D2', 'DEF'], [p + 'D3', 'DEF'], [p + 'D4', 'DEF'], [p + 'M1', 'MID'], [p + 'M2', 'MID'], [p + 'M3', 'MID'], [p + 'M4', 'MID'], [p + 'F1', 'FWD'], [p + 'F2', 'FWD']]; Object.keys(swap || {}).forEach(i => { base[i] = swap[i]; }); return base.map((r, i) => [r[0], r[1], pts[i], r[2]]); };
const benchOf = (p, extra) => [[p + 'G2', 'GKP', 0], [p + 'D5', 'DEF', 0], [p + 'M5', 'MID', 0]].concat([extra || [p + 'F3', 'FWD', 0]]);
/* A, GW1: XI G1 2 | D1 1, D2 2, D3 6 | M1 3, M2 5, M3 2, M4 1 | F1 4, F2 0, F3 1 (1-3-4-3) = 27; bench G2 9, D4 8, D5 0, M5 7.
   The best XI: keeper G2 9; defence 8 6 2 1 0, midfield 7 5 3 2 1, attack 4 1 0. 3-5-2 = 16+18+5, 4-4-2 = 17+17+5 and
   4-5-1 = 17+18+4 all make 39 outfield, so 48 in all, 21 left; each keeps eight of his eleven, so the first in FORMATIONS'
   order, 3-5-2, stands: G2, D4 D3 D2, M5 M2 M1 M3 M4, F1 F3. Benched G2 9, D4 8, M5 7; started G1 2, D1 1, F2 0. Lost 27-40
   to B, the best XI 48 would have won: a result thrown away. GW2: F2 out, Smith in (6), every bench player 0: 30, best 30. */
const A1 = sq('A', 1, [['G1', 'GKP', 2], ['D1', 'DEF', 1], ['D2', 'DEF', 2], ['D3', 'DEF', 6], ['M1', 'MID', 3], ['M2', 'MID', 5], ['M3', 'MID', 2], ['M4', 'MID', 1], ['F1', 'FWD', 4], ['F2', 'FWD', 0], ['F3', 'FWD', 1]], [['G2', 'GKP', 9], ['D4', 'DEF', 8], ['D5', 'DEF', 0], ['M5', 'MID', 7]]);
const A2 = sq('A', 2, [['G1', 'GKP', 3], ['D1', 'DEF', 3], ['D2', 'DEF', 3], ['D3', 'DEF', 3], ['M1', 'MID', 3], ['M2', 'MID', 3], ['M3', 'MID', 3], ['M4', 'MID', 3], ['F1', 'FWD', 0], ['Smith', 'FWD', 6, 'S1'], ['F3', 'FWD', 0]], [['G2', 'GKP', 0], ['D4', 'DEF', 0], ['D5', 'DEF', 0], ['M5', 'MID', 0]]);
/* B: 40 in GW1 (4 a man, Kane 0; Dee on the bench, 0); GW2 50 (5 a man, Brown 0) with Cee, from the trade, on the bench
   with 7: the best XI plays Cee for Brown in a 4-4-2, 57, 7 left; still a win, nothing thrown away */
const B1 = sq('B', 1, xi442('B', [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 0], { 10: ['Kane', 'FWD'] }), benchOf('B', ['Dee', 'FWD', 0]));
const B2 = sq('B', 2, xi442('B', [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 0], { 10: ['Brown', 'FWD'] }), benchOf('B', ['Cee', 'FWD', 7]));
/* C: 35 in GW1 (King K1 in midfield, Cee up front), 30 in GW2 with Dee for Cee; D: 35 with the other King (K2), then 20
   with Lee for him. Every bench 0, every best XI the XI. */
const C1 = sq('C', 1, xi442('C', [3, 3, 3, 3, 3, 3, 3, 3, 3, 5, 3], { 6: ['King', 'MID', 'K1'], 10: ['Cee', 'FWD'] }), benchOf('C'));
const C2 = sq('C', 2, xi442('C', [3, 3, 3, 3, 3, 3, 3, 3, 0, 1, 5], { 6: ['King', 'MID', 'K1'], 10: ['Dee', 'FWD'] }), benchOf('C'));
const D1 = sq('D', 1, xi442('D', [3, 3, 3, 3, 3, 3, 5, 3, 3, 3, 3], { 6: ['King', 'MID', 'K2'] }), benchOf('D'));
const D2 = sq('D', 2, xi442('D', [2, 2, 2, 2, 2, 2, 1, 2, 2, 1, 2], { 6: ['Lee', 'MID'] }), benchOf('D'));
/* the trade: Dee keeps his code from B to C and Cee his from C to B */
[B1, B2, C1, C2].forEach(s => s.forEach(r => { if (r.Player === 'Dee') r.Code = 'B-Dee'; if (r.Player === 'Cee') r.Code = 'C-Cee'; }));
const GL = [].concat(A1, A2, B1, B2, C1, C2, D1, D2);
const fx = (GW, Home, hp, Away, ap, done) => ({ GW: String(GW), Home, 'Home pts': String(hp), Away, 'Away pts': String(ap), Finished: done ? 'TRUE' : 'FALSE' });
const FX = [fx(1, 'A', 27, 'B', 40, 1), fx(1, 'C', 35, 'D', 35, 1), fx(2, 'A', 30, 'C', 30, 1), fx(2, 'B', 50, 'D', 20, 1), fx(3, 'A', 0, 'D', 0, 0), fx(3, 'B', 0, 'C', 0, 0)];
/* GW Stats: A's GW1 XI with FPL's breakdowns (D1 none, D2 one that does not add up, M1 a key FPL may add later, F2 no row);
   GW2: the players of the moves, no breakdowns. A free agent FA1 (xG 1.25, no goal) and an injured one, FA2. */
const gs = (GW, Code, Player, Pts, Explain, o) => Object.assign({ Code, GW, Player, Pos: '', Club: 'XXX', Owner: '', Mins: 90, Pts, G: 0, A: 0, xG: 0, xA: 0, Explain }, o || {});
const GWS = { 1: {}, 2: {} };
[gs(1, 'A-G1', 'G1', 2, 'minutes:90:2'), gs(1, 'A-D1', 'D1', 1, ''), gs(1, 'A-D2', 'D2', 2, 'minutes:90:2,saves:3:1'), gs(1, 'A-D3', 'D3', 6, 'minutes:90:2,clean_sheets:1:4'),
  gs(1, 'A-M1', 'M1', 3, 'minutes:90:2,new_thing:1:1', { xG: 0.3 }), gs(1, 'A-M2', 'M2', 5, 'minutes:90:2,assists:1:3', { A: 1, xA: 0.2 }), gs(1, 'A-M3', 'M3', 2, 'minutes:75:2'), gs(1, 'A-M4', 'M4', 1, 'minutes:20:1', { Mins: 20 }),
  gs(1, 'A-F1', 'F1', 4, 'minutes:90:2,goals_scored:1:4,yellow_cards:1:-1,own_goals:1:-2,bonus:1:1', { G: 1, xG: 0.4 }), gs(1, 'A-F3', 'F3', 1, 'minutes:10:1', { Mins: 10 }),
  gs(1, 'A-G2', 'G2', 9, 'minutes:90:2,saves:9:3,clean_sheets:1:4'), gs(1, 'FA1', 'Freeman', 2, 'minutes:90:2', { xG: 1.25 }), gs(1, 'FA2', 'Hurt', 2, 'minutes:90:2', { xG: 2 }),
  gs(2, 'S1', 'Smith', 6, ''), gs(2, 'A-F2', 'F2', 2, ''), gs(2, 'B-Dee', 'Dee', 5, ''), gs(2, 'C-Cee', 'Cee', 7, ''), gs(2, 'K1', 'King', 3, ''), gs(2, 'K2', 'King', 8, ''), gs(2, 'D-Lee', 'Lee', 1, '')]
  .forEach(r => { GWS[r.GW][r.Code] = r; });
/* the Transactions tab, newest first as Code.gs writes it */
const tx = (GW, Team, In, Out, Type, at, Result) => ({ GW: String(GW), Team, In, Out, Type, Result: Result || 'Accepted', 'When (UTC)': new Date(Date.UTC(2026, 8, 1, 0, at)).toISOString() });
const TX = [tx(2, 'A', 'X', 'Y', 'Waiver', 170, 'Denied (invalid)'), tx(2, 'A', 'Ghost', 'Nobody', 'Waiver', 160), tx(3, 'C', 'Zed', 'CM4', 'Free agent', 150), tx(2, 'C', 'Dee', 'Cee', 'Trade', 140),
  tx(2, 'D', 'Lee', 'King', 'Waiver', 130), tx(2, 'B', 'Brown', 'Jones', 'Free agent', 120), tx(2, 'B', 'Jones', 'Kane', 'Waiver', 110), tx(2, 'A', 'Smith', 'F2', 'Waiver', 100)];
const RO = A2.map(r => ({ Team: 'A', Player: r.Player, Code: r.Code, Pos: r.Pos })).concat([{ Team: 'C', Player: 'Zed', Code: 'Z1', Pos: 'MID' }]);
const PLR = [{ Code: 'FA1', Player: 'Freeman', Pos: 'MID', Club: 'XXX', Status: 'a' }, { Code: 'FA2', Player: 'Hurt', Pos: 'FWD', Club: 'XXX', Status: 'i' }, { Code: 'A-F1', Player: 'F1', Pos: 'FWD', Club: 'XXX', Status: 'a' }, { Code: 'A-M1', Player: 'M1', Pos: 'MID', Club: 'XXX', Status: 'a' }, { Code: 'A-M2', Player: 'M2', Pos: 'MID', Club: 'XXX', Status: 'a' }];
/* wave 6: the minutes in GW Log for the no-shows (A's F2 in GW1: 0 and no GW Stats row, a no-show; A's M4 in GW1: 0 in
   GW Log but 20 in GW Stats, not one; A's F3: blank, unknown, not one; C's CM4 in GW2: 0, a no-show without a prediction);
   the defenders' CS, GC and xGC and F1's bonus in GW Stats; FPL's expected points for GW1 (none for GW2) */
const glRow = (t, g, p) => GL.find(r => r.Team === t && r.GW === String(g) && r.Player === p);
glRow('A', 1, 'F2')['GW mins'] = '0'; glRow('A', 1, 'M4')['GW mins'] = '0'; glRow('A', 1, 'F3')['GW mins'] = ''; glRow('C', 2, 'CM4')['GW mins'] = '0'; glRow('A', 1, 'D3')['GW mins'] = '90';
Object.assign(GWS[1]['A-G1'], { CS: 0, GC: 2, xGC: 1.1 }); Object.assign(GWS[1]['A-D1'], { GC: 2, xGC: 1.1 }); Object.assign(GWS[1]['A-D2'], { GC: 1, xGC: 0.6 }); Object.assign(GWS[1]['A-D3'], { CS: 1, GC: 0, xGC: 0.35 });
GWS[1]['A-F1'].Bonus = 1;
const EP1 = { 'A-G1': 4, 'A-G2': 2, 'A-D1': 3, 'A-D2': 3, 'A-D3': 3, 'A-D4': 5, 'A-D5': 1, 'A-M1': 4, 'A-M2': 4, 'A-M3': 4, 'A-M4': 2, 'A-M5': 3, 'A-F1': 6, 'A-F2': 5, 'A-F3': 1.5 };
const WORLD = { TEAMS: { A: {}, B: {}, C: {}, D: {} }, D: { fx: FX, gl: GL, gwsByGw: GWS, ro: RO, tx: TX, plr: PLR, gw: 3, predByGw: { 1: EP1 } } };
/* xP (luckAgg's shape): GW1 A 33.3 v B 30.0, C 20 v D 25; GW2 A 28 v C 28.04 (28.0 to one decimal: level), B 41 v D 22 */
const XP = { A: { gws: { 1: { x: 33.3 }, 2: { x: 28 } } }, B: { gws: { 1: { x: 30 }, 2: { x: 41 } } }, C: { gws: { 1: { x: 20 }, 2: { x: 28.04 } } }, D: { gws: { 1: { x: 25 }, 2: { x: 22 } } } };
const U = stub(WORLD, XP);

check('U1 the finished gameweeks: 1 and 2 (GW3 unfinished and not logged)', U.finishedGws().join() === '1,2');
check('U2 FORMATIONS: the eight FPL allows, 3-4-3 first', JSON.stringify(Array.from(U.FORMATIONS, f => Array.from(f))) === '[[3,4,3],[3,5,2],[4,3,3],[4,4,2],[4,5,1],[5,2,3],[5,3,2],[5,4,1]]');
{
  const s = (code, pos, pts, xi) => ({ code, pos, pts, xi });
  /* every man 1 point: nothing beats the XI, and the best XI is his own eleven (no swap of equals) */
  const eq = [s('g1', 'GKP', 1, 1), s('g2', 'GKP', 1, 0), s('d1', 'DEF', 1, 1), s('d2', 'DEF', 1, 1), s('d3', 'DEF', 1, 1), s('d4', 'DEF', 1, 0), s('d5', 'DEF', 1, 0), s('m1', 'MID', 1, 1), s('m2', 'MID', 1, 1), s('m3', 'MID', 1, 1), s('m4', 'MID', 1, 1), s('m5', 'MID', 1, 0), s('f1', 'FWD', 1, 1), s('f2', 'FWD', 1, 1), s('f3', 'FWD', 1, 1)];
  const e = U.bestXI(eq);
  check('U3 equal points: the best XI is his own eleven, 11 points, no swap', e.pts === 11 && Array.from(e.xi).sort().join() === eq.filter(p => p.xi).map(p => p.code).sort().join(), JSON.stringify(e));
  /* one keeper only: a benched keeper with 10 replaces the keeper (1), never an outfielder */
  const gk = eq.map(p => Object.assign({}, p, { pts: p.code === 'g2' ? 10 : 0 }));
  check('U4 one keeper: the benched keeper with 10 replaces the starting one, 10 in all', U.bestXI(gk).pts === 10 && Array.from(U.bestXI(gk).xi).includes('g2') && !Array.from(U.bestXI(gk).xi).includes('g1'));
  /* four forwards on 10, everyone else 0: three forwards at most, 30 */
  const fw = [s('g1', 'GKP', 0, 1), s('g2', 'GKP', 0, 0), s('d1', 'DEF', 0, 1), s('d2', 'DEF', 0, 1), s('d3', 'DEF', 0, 1), s('d4', 'DEF', 0, 0), s('m1', 'MID', 0, 1), s('m2', 'MID', 0, 1), s('m3', 'MID', 0, 1), s('m4', 'MID', 0, 1), s('m5', 'MID', 0, 0), s('f1', 'FWD', 10, 1), s('f2', 'FWD', 10, 1), s('f3', 'FWD', 10, 1), s('f4', 'FWD', 10, 0)];
  const f = U.bestXI(fw);
  check('U5 three forwards at most: 30, not 40', f.pts === 30 && Array.from(f.xi).filter(c => c[0] === 'f').length === 3);
  const nok = U.bestXI([s('d1', 'DEF', 5, 1), s('m1', 'MID', 2, 1), s('f1', 'FWD', 9, 0)]);
  check('U6 no legal XI (no keeper): the started men as they were', nok.pts === 7 && Array.from(nok.xi).join() === 'd1,m1');
}
{
  const L = U.lineups(), A = L.teams.A, B = L.teams.B, w1 = A.weeks[0];
  check('U7 A: 27 + 30 picked, 48 + 30 best, 21 left, 57/78', A.act === 57 && A.best === 78 && A.left === 21 && near(A.eff, 57 / 78), JSON.stringify({ act: A.act, best: A.best, left: A.left }));
  check('U8 A GW1: lost 27-40 to B, the best XI 48 wins: one result thrown away, the costliest week GW1', w1.act === 27 && w1.best === 48 && w1.op === 40 && w1.opp === 'B' && w1.res === 'L' && w1.bestRes === 'W' && A.cost.length === 1 && A.cost[0].gw === 1 && A.worst.gw === 1 && A.worst.left === 21);
  check('U9 A GW1: benched G2 9, D4 8, M5 7; started G1 2, D1 1, F2 0 (the 3-5-2)', w1.benched.map(p => p.name + p.pts).join() === 'G29,D48,M57' && w1.started.map(p => p.name + p.pts).join() === 'G12,D11,F20', w1.benched.map(p => p.name + p.pts).join() + ' / ' + w1.started.map(p => p.name + p.pts).join());
  check('U10 B: 90 picked, 97 best (Cee 7 on the bench in GW2), 7 left, still a win: nothing thrown away', B.act === 90 && B.best === 97 && B.left === 7 && B.cost.length === 0 && B.worst.gw === 2 && B.weeks[1].benched.map(p => p.name).join() === 'Cee');
  check('U11 C and D picked their best every week: 100%, nothing left, no worst week', ['C', 'D'].every(t => L.teams[t].eff === 1 && L.teams[t].left === 0 && L.teams[t].worst === null));
  check('U12 ranks: C and D share 1st, B 3rd, A 4th; the order C, D, B, A', L.teams.C.rank === 1 && L.teams.D.rank === 1 && B.rank === 3 && A.rank === 4 && L.order.join() === 'C,D,B,A');
}
{
  const T = U.tables(), t = k => T.teams[k];
  /* real: A L, D (1 pt, 57 for); B W, W (6, 90); C D, D (2, 65); D D, L (1, 55): B, C, A, D */
  check('U13 the real table: B 6, C 2, A 1 (57 for), D 1 (55 for)', T.order.real.join() === 'B,C,A,D' && t('A').real.pts === 1 && t('A').real.pf === 57 && [t('A').real.w, t('A').real.d, t('A').real.l].join() === '0,1,1' && t('B').real.pts === 6 && t('C').real.pts === 2 && t('D').real.pts === 1);
  /* all-play: GW1 27 40 35 35, GW2 30 50 30 20. A beats nobody then D and ties C: 0 + 1.5 = 1.5 (1-1-4); B 3 + 3 (6-0-0);
     C 1.5 + 1.5 (2-2-2); D 1.5 + 0 (1-1-4) */
  check('U14 all-play: A 1.5 (1-1-4), B 6 (6-0-0), C 3 (2-2-2), D 1.5 (1-1-4); B, C, A, D', t('A').ap.pts === 1.5 && [t('A').ap.w, t('A').ap.d, t('A').ap.l].join() === '1,1,4' && t('B').ap.pts === 6 && t('C').ap.pts === 3 && [t('C').ap.w, t('C').ap.d, t('C').ap.l].join() === '2,2,2' && t('D').ap.pts === 1.5 && T.order.ap.join() === 'B,C,A,D');
  /* xP: GW1 A 33.3 beats B 30, D 25 beats C 20; GW2 A 28.0 level with C 28.0, B 41 beats D 22. A 4 (61.3 for, 58 against),
     B 3 (71), D 3 (47), C 1 */
  check('U15 the xP table: A 4, B 3 (71 xP for), D 3 (47), C 1; a draw at 28.0 each', T.order.xp.join() === 'A,B,D,C' && t('A').xp.pts === 4 && [t('A').xp.w, t('A').xp.d, t('A').xp.l].join() === '1,1,0' && t('A').xp.xf === 61.3 && t('A').xp.xa === 58 && t('C').xp.xf === 48 && t('C').xp.d === 1 && t('D').xp.xa === 61);
  check('U16 luck: A -0.5 from the schedule and -3 from the chances; B 0 and +3; C -1 and +1; D -0.5 and -2', t('A').luck.sched === -0.5 && t('A').luck.chances === -3 && t('B').luck.sched === 0 && t('B').luck.chances === 3 && t('C').luck.sched === -1 && t('C').luck.chances === 1 && t('D').luck.sched === -0.5 && t('D').luck.chances === -2);
  check('U17 ranks are each table\'s order', T.order.xp.every((k, i) => t(k).xp.rank === i + 1) && T.order.real.every((k, i) => t(k).real.rank === i + 1));
}
{
  const p = U.parseExplain('minutes:90:2,goals_scored:1:4,penalties_saved:1:5,saves:3:1,unknown_key:1:2,bad');
  check('U18 parseExplain: minutes, goals, both kinds of save, an unknown key to other, a broken part skipped', p.app === 2 && p.goals === 4 && p.saves === 6 && p.other === 2 && Object.keys(p).length === 4, JSON.stringify(p));
  const S = U.sources(), a = S.teams.A.v;
  /* A's XI. GW1: appearances G1 2, D3 2, M1 2, M2 2, M3 2, M4 1, F1 2, F3 1 = 14; clean sheets 4 (D3); assists 3 (M2); goals 4
     (F1); cards -1; bonus 1; other: F1's own goal -2, M1's new key 1, D1 1 (no breakdown), D2 2 (3 in the breakdown, 2 counted),
     F2 0 (no row). GW2 30, no breakdowns: other. Other = -2 + 1 + 1 + 2 + 30 = 32. 57 in all. */
  check('U19 A: appearances 14, goals 4, assists 3, clean sheets 4, bonus 1, cards -1, other 32: 57, his points for', a.app === 14 && a.goals === 4 && a.assists === 3 && a.cs === 4 && a.bonus === 1 && a.cards === -1 && a.other === 32 && a.saves === 0 && S.teams.A.total === 57, JSON.stringify(a));
  check('U20 B, C, D (no breakdowns): everything in other, 90, 65, 55; every team\'s ten add up to its points for', S.teams.B.v.other === 90 && S.teams.C.v.other === 65 && S.teams.D.v.other === 55 && ['A', 'B', 'C', 'D'].every(t => Object.values(S.teams[t].v).reduce((x, y) => x + y, 0) === S.teams[t].total));
  check('U21 the average and the leaders: other 60.5, led by B; appearances led by A alone; A 4th in other', S.avg.other === 60.5 && S.lead.other.join() === 'B' && S.lead.app.join() === 'A' && S.teams.A.rank.other === 4 && S.lead.saves.length === 4);
}
{
  const M = U.moves(), L = M.list, by = (t, n) => L.find(m => m.team === t && m.ins.map(p => p.name).join() === n);
  check('U22 six moves: the denied claim and the name nobody has (Ghost) left out, the Jones chain folded into one', L.length === 6 && !L.some(m => m.ins.some(p => /Ghost|Jones|^X$/.test(p.name))), L.map(m => m.team + ':' + m.ins.map(p => p.name) + '<' + m.outs.map(p => p.name)).join(' '));
  const sm = by('A', 'Smith'), br = by('B', 'Brown'), le = by('D', 'Lee'), de = by('C', 'Dee'), ce = by('B', 'Cee'), ze = by('C', 'Zed');
  check('U23 A: Smith for F2, GW2: 6 against 2, +4, all 6 started', sm && sm.outs[0].code === 'A-F2' && sm.window.join() === '2' && sm.inPts === 6 && sm.outPts === 2 && sm.net === 4 && sm.started === 6 && !sm.pending);
  check('U24 B: Jones in for Kane, then Brown for Jones: one move, Brown for Kane, the later type (Free agent), 0 and 0', br && br.outs[0].name === 'Kane' && br.type === 'Free agent' && br.net === 0 && br.window.join() === '2');
  check('U25 D: Lee for King is D\'s King (K2, 8 points), not C\'s (K1, 3): 1 against 8, -7', le && le.outs[0].code === 'K2' && le.inPts === 1 && le.outPts === 8 && le.net === -7 && le.started === 1);
  check('U26 the trade counts for both: C gets Dee (5) for Cee (7), -2, 5 started; B gets Cee for Dee, +2, Cee on the bench', de && de.type === 'Trade' && de.net === -2 && de.started === 5 && ce && ce.type === 'Trade' && ce.net === 2 && ce.started === 0 && ce.outs[0].code === 'B-Dee');
  check('U27 C: Zed for CM4, made for GW3 (not finished): pending, no window, placed from the Rosters', ze && ze.pending && ze.window.length === 0 && ze.ins[0].code === 'Z1' && ze.outs[0].code === 'C-CM4');
  check('U28 newest first: the GW3 move leads', L[0] === ze);
  const T = M.teams;
  check('U29 per team: A 1 move +4; B 2 moves +2; C 2 moves, 1 done, 1 pending, -2; D 1 move -7; ranks A, B, C, D', T.A.n === 1 && T.A.net === 4 && T.A.best === sm && T.B.n === 2 && T.B.net === 2 && T.C.n === 2 && T.C.done === 1 && T.C.pending === 1 && T.C.net === -2 && T.D.net === -7 && [T.A.rank, T.B.rank, T.C.rank, T.D.rank].join() === '1,2,3,4');
}
{
  const F = U.finishing(), pl = c => F.players.find(p => p.code === c);
  check('U30 players: F1 1 G+A from 0.4 (+0.6), M2 1 from 0.2 (+0.8), M1 0 from 0.3 (-0.3), the free agent FA1 0 from 1.25 (-1.25), owners from the Rosters', pl('A-F1').ga === 1 && pl('A-F1').diff === 0.6 && pl('A-M2').diff === 0.8 && pl('A-M1').diff === -0.3 && pl('FA1').diff === -1.25 && pl('FA1').owner === '' && pl('A-F1').owner === 'A' && pl('FA2').status === 'i');
  check('U31 A\'s XI: 2 goals and assists from 0.9 xGI, +1.1, 1st; the others 0 from 0, 2nd', F.teams.A.ga === 2 && F.teams.A.xgi === 0.9 && F.teams.A.diff === 1.1 && F.teams.A.rank === 1 && ['B', 'C', 'D'].every(t => F.teams[t].diff === 0 && F.teams[t].rank === 2));
  const P = U.profile('A');
  check('U32 profile: one team\'s five, the same objects', P.lineups === U.lineups().teams.A && P.moves === U.moves().teams.A && U.profile('Z') === null);
}
{
  /* Results. GW1 A 27-40 B (A lost by 13), C 35-35 D; GW2 A 30-30 C, B 50-20 D.
     A: 0-1-1, 57 for, 70 against, 28.5 a week; highest GW2 30, lowest GW1 27; no win; heaviest defeat GW1 by 13; one close
     game (GW2, level); against B 0-0-1 27-40, against C 0-1-0. B: 2-0-0, 90-47, biggest win GW2 by 30. C: 0-2-0, 65-65,
     both close, highest GW1 35. D: 0-1-1, 55-85, heaviest defeat GW2 by 30. Points for: B 90, C 65, A 57, D 55; against
     (the most first): D 85, A 70, C 65, B 47 */
  const R = U.results(), a = R.teams.A, b = R.teams.B, c = R.teams.C, d = R.teams.D;
  check('U35 results: A 0-1-1, 57 for and 70 against, 28.5 a week; B 2-0-0 90-47; C 0-2-0 65-65; D 0-1-1 55-85', [a.w, a.d, a.l, a.pf, a.pa].join() === '0,1,1,57,70' && a.avg === 28.5 && [b.w, b.d, b.l, b.pf, b.pa].join() === '2,0,0,90,47' && [c.w, c.d, c.l, c.pf, c.pa].join() === '0,2,0,65,65' && [d.w, d.d, d.l, d.pf, d.pa].join() === '0,1,1,55,85' && R.close === 5);
  check('U36 results: the weeks and their margins, the highs and lows (the earliest on a tie), no win means no biggest win', a.weeks.map(w => w.gw + w.opp + w.me + '-' + w.op + w.res + w.margin).join() === '1B27-40L-13,2C30-30D0' && a.hi.gw === 2 && a.lo.gw === 1 && a.bigWin === null && a.bigLoss.margin === -13 && b.bigWin.gw === 2 && b.bigWin.margin === 30 && b.bigLoss === null && c.hi.gw === 1 && c.lo.gw === 2 && d.bigLoss.margin === -30);
  check('U37 results: close games of 5 or fewer (A 0-1-0, C 0-2-0, D 0-1-0, B none); the head to head against each manager', [a.close.w, a.close.d, a.close.l, a.close.n].join() === '0,1,0,1' && c.close.d === 2 && b.close.n === 0 && d.close.n === 1 && a.h2h.B.l === 1 && a.h2h.B.pf === 27 && a.h2h.B.pa === 40 && a.h2h.C.d === 1 && Object.keys(a.h2h).length === 2);
  check('U38 results: points for ranked B, C, A, D; points against (the most first) D, A, C, B', [b.pfRank, c.pfRank, a.pfRank, d.pfRank].join() === '1,2,3,4' && [d.paRank, a.paRank, c.paRank, b.paRank].join() === '1,2,3,4');
  /* luck ranks: xP luck A -3, B +3, C +1, D -2 (B, C, D, A); schedule luck A -0.5, B 0, C -1, D -0.5 (B 1st, A and D 2nd, C 4th) */
  const L = U.tables().teams;
  check('U39 luck ranks: by the xP table B, C, D, A; by the schedule B 1st, A and D 2nd, C 4th', [L.B.luck.rank, L.C.luck.rank, L.D.luck.rank, L.A.luck.rank].join() === '1,2,3,4' && [L.B.luck.schedRank, L.A.luck.schedRank, L.D.luck.schedRank, L.C.luck.schedRank].join() === '1,2,2,4');
  /* By position (XI rows). A: GK 2+3 5, DEF 1+2+6 + 3x3 18, MID 3+5+2+1 + 4x3 23, FWD 4+0+1 + 0+6+0 11 = 57. B: 9, 36, 36,
     9 = 90. C: 6, 24, 21, 14 = 65. D: 5, 20, 21, 9 = 55. Averages 6.3 (6.25), 24.5, 25.3 (25.25), 10.8 (10.75) */
  const P = U.positions(), pa = P.teams.A.v;
  check('U40 points by position: A GK 5, DEF 18, MID 23, FWD 11, 57 in all, his points for; every team\'s four add up', [pa.GKP, pa.DEF, pa.MID, pa.FWD].join() === '5,18,23,11' && P.teams.A.total === 57 && ['A', 'B', 'C', 'D'].every(t => Object.values(P.teams[t].v).reduce((x, y) => x + y, 0) === R.teams[t].pf), JSON.stringify(pa));
  check('U41 points by position: the ranks (ties shared) and the league\'s averages', [P.teams.B.rank.GKP, P.teams.C.rank.GKP, P.teams.A.rank.GKP, P.teams.D.rank.GKP].join() === '1,2,3,3' && P.teams.A.rank.DEF === 4 && P.teams.C.rank.FWD === 1 && P.avg.GKP === 6.3 && P.avg.DEF === 24.5 && P.avg.MID === 25.3 && P.avg.FWD === 10.8, JSON.stringify(P.avg));
  /* Scored for you, A: D3 6+3 9, M2 5+3 8, M1 3+3 6 (two starts) before Smith 6 (one), D2 2+3 5 before G1 2+3 5 (the name);
     F1 4 in GW1 with 1 bonus; minutes from GW Log (D3 90, the rest blank) */
  const pl = U.players().teams.A, by = n => pl.find(p => p.name === n);
  check('U42 scored for you: A\'s players by the points they scored in his XI, the starts and the tie order; they add up to his points for', pl.slice(0, 6).map(p => p.name + p.pts).join() === 'D39,M28,M16,Smith6,D25,G15' && by('M1').starts === 2 && by('Smith').starts === 1 && pl.reduce((x, p) => x + p.pts, 0) === 57 && ['B', 'C', 'D'].every(t => U.players().teams[t].reduce((x, p) => x + p.pts, 0) === R.teams[t].pf), pl.map(p => p.name + p.pts).join());
  check('U43 scored for you: the bonus from GW Stats (F1 1), the minutes from GW Log (D3 90), the best week (D3 6 in GW1)', by('F1').bonus === 1 && by('D3').mins === 90 && by('D3').best.pts === 6 && by('D3').best.gw === 1 && by('M2').bonus === 0);
  /* Defence, A's GK and DEF with minutes in GW1 (GW2 has no rows): G1 0 CS, 2 GC, 1.1 xGC; D1 2, 1.1; D2 1, 0.6; D3 1 CS, 0,
     0.35. A: 4 apps, 1 CS, 5 GC, 3.15 xGC to one decimal 3.2 (3.1500000000000004), 3.2 - 5 = -1.8, 4th; the others 0, 1st */
  const DF = U.defence(), da = DF.teams.A, dp = DF.players.A;
  check('U44 defence: A 4 appearances, 1 clean sheet, 5 conceded against 3.2 xGC, -1.8, 4th; the others nothing, 1st', [da.apps, da.cs, da.gc, da.xgc, da.diff, da.rank].join() === '4,1,5,3.2,-1.8,4' && ['B', 'C', 'D'].every(t => DF.teams[t].apps === 0 && DF.teams[t].rank === 1), JSON.stringify(da));
  check('U45 defence by player: D3 +0.35, D2 -0.4, then G1 and D1 -0.9; the bench keeper (G2) is not his XI', dp.map(p => p.name + ':' + p.diff).join() === 'D3:0.35,D2:-0.4,G1:-0.9,D1:-0.9' && !dp.some(p => p.name === 'G2'), dp.map(p => p.name + ':' + p.diff).join());
  /* Pick quality, GW1 only (GW2 has no predictions). A's XI by EP: G1 4, D1-D3 9, M1-M4 14, F1 6, F2 5, F3 1.5 = 39.5. The
     best by EP: 4-4-2, G1 4, D4 5 D1 D2 D3 9, M1 M2 M3 12 M5 3, F1 6 F2 5 = 44 (3-5-2 43, 3-4-3 and 4-3-3 42.5). Benched
     D4 5.0, M5 3.0; started M4 2.0, F3 1.5; 4.5 left; 39.5/44. The others have no EP: 0 of 0, rank 2 */
  const K = U.picks(), ka = K.teams.A, kw = ka.weeks[0];
  check('U46 pick quality: GW1 only (GW2 has no predictions); A picked 39.5 xP against the best XI\'s 44, 4.5 left', K.gws.join() === '1' && ka.xi === 39.5 && ka.best === 44 && ka.left === 4.5 && near(ka.eff, 39.5 / 44) && ka.weeks.length === 1, JSON.stringify({ xi: ka.xi, best: ka.best }));
  check('U47 pick quality: benched D4 5.0 and M5 3.0, started M4 2.0 and F3 1.5; A 1st, the teams without predictions 2nd', kw.benched.map(p => p.name + p.ep).join() === 'D45,M53' && kw.started.map(p => p.name + p.ep).join() === 'M42,F31.5' && ka.rank === 1 && K.teams.B.rank === 2 && K.order[0] === 'A', kw.benched.map(p => p.name + p.ep).join() + ' / ' + kw.started.map(p => p.name + p.ep).join());
  /* No-shows: A's F2 in GW1 (0 in GW Log, no GW Stats row; EP 5.0, lost 27-40 to B) and C's CM4 in GW2 (no EP, drew with A);
     not A's M4 (20 minutes in GW Stats) or F3 (minutes blank) */
  const NS = U.noShows().teams;
  check('U48 no-shows: A\'s F2 (GW1, 5.0 expected, lost 27-40 to B) and C\'s CM4 (GW2, no prediction); not M4 (GW Stats has his 20 minutes) or F3 (blank)', NS.A.n === 1 && NS.A.rows[0].name === 'F2' && NS.A.rows[0].ep === 5 && NS.A.rows[0].opp === 'B' && NS.A.rows[0].res === 'L' && NS.A.rows[0].me === 27 && NS.A.ep === 5 && NS.C.n === 1 && NS.C.rows[0].ep === null && NS.C.rows[0].res === 'D' && NS.C.ep === 0, JSON.stringify(NS.A.rows));
  check('U49 no-shows ranked the fewest first: B and D 1st, A and C 3rd', [NS.B.rank, NS.D.rank, NS.A.rank, NS.C.rank].join() === '1,1,3,3');
}
{
  /* the memo follows the data: a new GW Log array is a new answer */
  const before = U.lineups();
  WORLD.D.gl = GL.slice();
  check('U33 a reload (new tab arrays) recomputes; the same arrays reuse the answer', U.lineups() !== before && U.lineups() === U.lineups());
  const empty = stub({ TEAMS: { A: {}, B: {} }, D: { fx: [fx(1, 'A', 0, 'B', 0, 0)], gl: [], gwsByGw: {}, ro: [], tx: [], plr: [], gw: 1 } }, {});
  check('U34 before any finished gameweek: empty lists, zero figures, nothing thrown', empty.finishedGws().length === 0 && empty.lineups().teams.A.eff === 0 && empty.tables().teams.A.real.pts === 0 && empty.moves().list.length === 0 && empty.finishing().players.length === 0 && empty.sources().teams.A.total === 0);
}

/* ---------- E the engine on the demo data, recomputed by a second method ---------- */
(async () => {
  console.log('--- E the engine on the demo data');
  const names = require(path.join(ROOT, 'fplgg/tools/demo/names.js')), build = require(path.join(ROOT, 'fplgg/tools/demo/build-demo.js')), league = require(MW + 'tools/league.js');
  const cfg = league.load();
  const m = names.mapping(Object.keys(cfg.teams).map(t => ({ Team: t, Manager: cfg.teams[t].mgr })), build.leagueInitials(cfg), build.leagueShorts(cfg), cfg.aliases);
  m.ban = names.banMap(cfg);
  const ENGINE = league.header(names.anonymiseLeague(cfg, m)) + names.substituteCode(build.demoCore(CORE), m);
  const DATA = path.join(ROOT, 'site/public/demo/data') + '/';
  const idx = JSON.parse(fs.readFileSync(DATA + 'index.json', 'utf8'));
  const TABS = {}; Object.keys(idx.tabs).forEach(t => { const f = DATA + names.slug(t); if (fs.existsSync(f)) TABS[t] = JSON.parse(fs.readFileSync(f, 'utf8')).rows; });
  const NOW = Date.parse(idx.taken);
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const store = {};
  const ctx = { console: { log() { }, warn() { }, error: console.error }, Math, JSON, Set, Map, Object, Array, String, Number, Boolean, parseFloat, parseInt, isNaN, isFinite, Promise, setTimeout, clearTimeout, setInterval: () => 0, Intl, RegExp, Error, Infinity, NaN, Date: FD, __TABS: TABS,
    window: {}, document: { createElement: () => ({ remove() { } }), head: { appendChild() { } }, body: { getAttribute: () => 'gw' }, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem(k, v) { store[k] = String(v); } }, navigator: {}, location: { search: '', hash: '' } };
  vm.createContext(ctx);
  vm.runInContext(ENGINE + '\nreadTab=name=>Promise.resolve((__TABS[name]||[]).map(r=>{const o={};Object.keys(r).forEach(k=>{o[k]=canonTeam(r[k])});return o}));', ctx, { filename: 'core.js' });
  const I = vm.runInContext(moduleCode(), ctx);
  await vm.runInContext('loadData(true)', ctx);
  const D = vm.runInContext('D', ctx), TEAMS = Object.keys(vm.runInContext('TEAMS', ctx));
  check('E0 the demo loads: 8 teams, gameweek ' + D.gw, TEAMS.length === 8 && D.gw >= 1);

  /* the raw tabs, read here without the engine or the module */
  const n = v => +v || 0;
  const H2H = TABS['H2H Fixtures'], LOG = TABS['GW Log'] || [], GS = TABS['GW Stats'] || [], TXR = TABS.Transactions || [];
  const byG = {}; H2H.forEach(f => { (byG[+f.GW] = byG[+f.GW] || []).push(f); });
  const logged = new Set(LOG.map(r => +r.GW));
  const FIN = Object.keys(byG).map(Number).filter(g => byG[g].every(f => f.Finished === 'TRUE') && logged.has(g)).sort((a, b) => a - b);
  check('E1 the finished gameweeks: every H2H fixture finished and the GW Log written (' + (FIN.length ? 'GW' + FIN[0] + ' to GW' + FIN[FIN.length - 1] : 'none') + ')', I.finishedGws().join() === FIN.join());
  const fset = new Set(FIN);
  const squad = {}; LOG.forEach(r => { const k = r.GW + '|' + r.Team; (squad[k] = squad[k] || []).push(r); });
  const score = {}; H2H.forEach(f => { if (f.Finished !== 'TRUE') return; score[f.GW + '|' + f.Home] = [n(f['Home pts']), n(f['Away pts']), f.Away]; score[f.GW + '|' + f.Away] = [n(f['Away pts']), n(f['Home pts']), f.Home]; });

  /* lineups: the best XI by trying every eleven of the fifteen (a second method: no formation table) */
  function brute(rows) {
    let best = -1;
    const k = rows.length, idx2 = [];
    const legal = s => { const c = { GKP: 0, DEF: 0, MID: 0, FWD: 0 }; s.forEach(i => c[rows[i].Pos]++); return c.GKP === 1 && c.DEF >= 3 && c.DEF <= 5 && c.MID >= 2 && c.MID <= 5 && c.FWD >= 1 && c.FWD <= 3; };
    (function rec(start) {
      if (idx2.length === 11) { if (legal(idx2)) best = Math.max(best, idx2.reduce((s, i) => s + n(rows[i]['GW pts']), 0)); return; }
      for (let i = start; i <= k - (11 - idx2.length); i++) { idx2.push(i); rec(i + 1); idx2.pop(); }
    })(0);
    return best;
  }
  const L = I.lineups();
  let wk = 0, badWeek = [], badTeam = [], badCost = [];
  TEAMS.forEach(t => {
    let act = 0, best = 0, cost = 0;
    FIN.forEach(g => {
      const rows = squad[g + '|' + t], s = score[g + '|' + t]; if (!rows || !s) return;
      const a = rows.filter(r => r.Started === 'XI').reduce((x, r) => x + n(r['GW pts']), 0), b = brute(rows), w = L.teams[t].weeks.find(x => x.gw === g);
      wk++;
      if (!w || w.act !== a || w.best !== b || a !== s[0] || w.op !== s[1] || w.opp !== s[2] || w.left !== b - a || w.benched.reduce((x, p) => x + p.pts, 0) - w.started.reduce((x, p) => x + p.pts, 0) !== b - a) badWeek.push(t + ' GW' + g + ' ' + a + '/' + b + ' v ' + JSON.stringify(w && { act: w.act, best: w.best }));
      act += a; best += b;
      const rs = (x, y) => x > y ? 2 : x === y ? 1 : 0;
      if (rs(b, s[1]) > rs(a, s[1])) cost++;
    });
    const T = L.teams[t];
    if (T.act !== act || T.best !== best || T.left !== best - act || !near(T.eff, best ? act / best : 0)) badTeam.push(t);
    if (T.cost.length !== cost) badCost.push(t + ' ' + T.cost.length + ' v ' + cost);
  });
  check('E2 every team-week (' + wk + '): the XI adds up to the H2H score, the best XI equals the best of every legal eleven of the fifteen, benched minus started is what was left', wk > 0 === FIN.length > 0 && badWeek.length === 0, badWeek.slice(0, 3).join(' | '));
  check('E3 every team: picked, best, left and the lineup share are the sums of its weeks', badTeam.length === 0, badTeam.join());
  check('E4 the results thrown away: the weeks the best XI beats a score the XI did not', badCost.length === 0, badCost.join(' | '));
  const effs = TEAMS.map(t => L.teams[t].eff);
  check('E5 the order is the lineup share, best first, and the ranks follow it', L.order.every((t, i) => i === 0 || L.teams[L.order[i - 1]].eff >= L.teams[t].eff) && L.order.every(t => L.teams[t].rank === 1 + TEAMS.filter(u => Math.round(L.teams[u].eff * 1000) > Math.round(L.teams[t].eff * 1000)).length) && effs.every(e => e > 0 && e <= 1));

  /* tables: real and all-play from the H2H rows, xP against the engine's own luckAgg */
  const TB = I.tables(), LA = vm.runInContext('luckAgg()', ctx);
  let badReal = [], badAp = [], badXp = [];
  TEAMS.forEach(t => {
    let w = 0, d = 0, l = 0, pf = 0, apw = 0, apd = 0, apl = 0, ap = 0, xw = 0, xd = 0, xl = 0, xf = 0;
    FIN.forEach(g => {
      const s = score[g + '|' + t]; if (!s) return;
      if (s[0] > s[1]) w++; else if (s[0] < s[1]) l++; else d++; pf += s[0];
      let b = 0, tie = 0, k = 0;
      byG[g].forEach(f => [[f.Home, f['Home pts']], [f.Away, f['Away pts']]].forEach(([u, p]) => { if (u === t) return; k++; if (s[0] > n(p)) b++; else if (s[0] === n(p)) tie++; }));
      apw += b; apd += tie; apl += k - b - tie; ap += (b + tie / 2) / k * 3;
      const mx = r1(((LA[t] || {}).gws || {})[g] ? LA[t].gws[g].x : 0), ox = r1(((LA[s[2]] || {}).gws || {})[g] ? LA[s[2]].gws[g].x : 0);
      if (mx > ox) xw++; else if (mx < ox) xl++; else xd++; xf += mx;
    });
    const X = TB.teams[t];
    if (X.real.w !== w || X.real.d !== d || X.real.l !== l || X.real.pts !== 3 * w + d || X.real.pf !== pf) badReal.push(t);
    if (X.ap.w !== apw || X.ap.d !== apd || X.ap.l !== apl || X.ap.pts !== r1(ap) || X.luck.sched !== r1(X.real.pts - r1(ap))) badAp.push(t + ' ' + X.ap.pts + ' v ' + r1(ap));
    if (X.xp.w !== xw || X.xp.d !== xd || X.xp.l !== xl || X.xp.pts !== 3 * xw + xd || !near(X.xp.xf, r1(xf), 0.05) || X.luck.chances !== X.real.pts - X.xp.pts) badXp.push(t + ' ' + JSON.stringify(X.xp) + ' v ' + [xw, xd, xl, r1(xf)]);
  });
  check('E6 the real table from the H2H rows: W-D-L, 3 a win and 1 a draw, points for', badReal.length === 0, badReal.join());
  const st = TABS.Standings || [];
  const sameSpan = FIN.length && Object.keys(byG).map(Number).filter(g => byG[g].every(f => f.Finished === 'TRUE')).length === FIN.length;
  check('E7 the real table agrees with the Standings tab when every finished gameweek is logged' + (sameSpan ? '' : ' (not the case in this snapshot: skipped)'), !sameSpan || st.every(r => !TB.teams[r.Team] || (TB.teams[r.Team].real.pts === n(r['League Pts']) && TB.teams[r.Team].real.pf === n(r['Pts For']))), st.map(r => r.Team + ' ' + r['League Pts']).join());
  check('E8 all-play: each week against the seven other scores, 3 x (beaten + half the tied) / 7, as the engine\'s schedLuck counts it', badAp.length === 0, badAp.join(' | '));
  check('E9 the xP table: each matchup decided by the two XIs\' xP to one decimal (the engine\'s luckAgg), luck the real points less the xP points', badXp.length === 0, badXp.slice(0, 2).join(' | '));
  check('E10 each table\'s order by its points, and every manager once', ['real', 'ap', 'xp'].every(k => TB.order[k].length === 8 && new Set(TB.order[k]).size === 8 && TB.order[k].every((t, i) => i === 0 || TB.teams[TB.order[k][i - 1]][k].pts >= TB.teams[t][k].pts)));

  /* sources: FPL's breakdown of every XI row, parsed here on its own */
  const KEY = { minutes: 'app', goals_scored: 'goals', assists: 'assists', clean_sheets: 'cs', defensive_contribution: 'defcon', bonus: 'bonus', saves: 'saves', penalties_saved: 'saves', goals_conceded: 'gc', yellow_cards: 'cards', red_cards: 'cards' };
  const gsRow = {}; GS.forEach(r => { gsRow[r.GW + '|' + r.Code] = r; });
  const S = I.sources(); let badSrc = [], nRows = 0, nExp = 0;
  TEAMS.forEach(t => {
    const v = {}; I.CATS.forEach(([k]) => { v[k] = 0; }); let tot = 0;
    LOG.forEach(r => {
      if (r.Team !== t || r.Started !== 'XI' || !fset.has(+r.GW)) return;
      nRows++; const p = n(r['GW pts']); tot += p;
      const g = gsRow[r.GW + '|' + r.Code], parts = {}; let sum = 0;
      if (g && g.Explain) g.Explain.split(',').forEach(x => { const b = x.split(':'); if (b.length < 3) return; const k = KEY[b[0]] || 'other'; parts[k] = (parts[k] || 0) + n(b[b.length - 1]); sum += n(b[b.length - 1]); });
      if (g && g.Explain && sum === p) { nExp++; Object.keys(parts).forEach(k => { v[k] += parts[k]; }); } else v.other += p;
    });
    const T = S.teams[t];
    if (T.total !== tot || I.CATS.some(([k]) => !near(T.v[k], v[k], 1e-6)) || !near(Object.values(T.v).reduce((a, b) => a + b, 0), tot, 1e-6) || T.total !== TB.teams[t].real.pf) badSrc.push(t + ' ' + JSON.stringify(T.v) + ' v ' + JSON.stringify(v));
  });
  check('E11 where the points came from: ' + nExp + ' of ' + nRows + ' XI rows by FPL\'s own breakdown, the rest in other; every team\'s ten add up to its points for', badSrc.length === 0, badSrc.slice(0, 2).join(' | '));
  check('E12 the averages and the leaders follow the figures', I.CATS.every(([k]) => near(S.avg[k], r1(TEAMS.reduce((a, t) => a + S.teams[t].v[k], 0) / 8)) && S.lead[k].every(t => S.teams[t].v[k] === Math.max(...TEAMS.map(u => S.teams[u].v[k])))));

  /* moves: every one placed and priced again from the raw rows */
  const MV = I.moves(); let badMv = [];
  const inLog = (g, t, code) => (squad[g + '|' + t] || []).some(r => String(r.Code) === code);
  const ptsOf = (g, code) => n((gsRow[g + '|' + code] || {}).Pts);
  MV.list.forEach(mv => {
    const win = []; for (const g of FIN) { if (g < mv.gw) continue; if (!mv.ins.some(p => inLog(g, mv.team, p.code))) break; win.push(g); }
    const ip = win.reduce((s, g) => s + mv.ins.reduce((x, p) => x + (inLog(g, mv.team, p.code) ? ptsOf(g, p.code) : 0), 0), 0), op = win.reduce((s, g) => s + mv.outs.reduce((x, p) => x + ptsOf(g, p.code), 0), 0);
    const placedIn = mv.ins.every(p => (squad[mv.gw + '|' + mv.team] || []).some(r => String(r.Code) === p.code && r.Player === p.name) || (TABS.Rosters || []).some(r => r.Team === mv.team && String(r.Code) === p.code));
    const placedOut = mv.outs.every(p => (squad[(mv.gw - 1) + '|' + mv.team] || []).some(r => String(r.Code) === p.code && r.Player === p.name));
    if (win.join() !== mv.window.join() || ip !== mv.inPts || op !== mv.outPts || mv.net !== ip - op || !placedIn || !placedOut || mv.pending !== (!win.length && mv.gw > (FIN[FIN.length - 1] || 0))) badMv.push(mv.team + ' GW' + mv.gw + ' ' + mv.ins.map(p => p.name) + ' for ' + mv.outs.map(p => p.name));
  });
  const accepted = TXR.filter(r => r.Result === 'Accepted').length;
  check('E13 every move (' + MV.list.length + ' from ' + accepted + ' accepted rows): the in placed in his fifteen that week, the out in the week before, the window, both points and the net recomputed', badMv.length === 0, badMv.slice(0, 3).join(' | '));
  check('E14 per team: the moves, the net and the started points are the sums of its moves; best and worst are the extremes', TEAMS.every(t => { const mine = MV.list.filter(x => x.team === t), done = mine.filter(x => !x.pending), T = MV.teams[t]; return T.n === mine.length && T.done === done.length && T.net === done.reduce((s, x) => s + x.net, 0) && T.started === done.reduce((s, x) => s + x.started, 0) && (!done.length || (T.best.net === Math.max(...done.map(x => x.net)) && T.worst.net === Math.min(...done.map(x => x.net)))); }));
  check('E15 no move is listed twice, and the newest come first', new Set(MV.list.map(x => x.team + x.gw + x.ins.map(p => p.code) + x.outs.map(p => p.code))).size === MV.list.length && MV.list.every((x, i) => i === 0 || MV.list[i - 1].gw >= x.gw));

  /* finishing: the sums of the GW Stats rows */
  const F = I.finishing(); let badPl = [], badFt = [];
  const agg = {}; GS.forEach(r => { if (!fset.has(+r.GW) || !(n(r.Mins) > 0)) return; const o = agg[r.Code] || (agg[r.Code] = { g: 0, a: 0, x: 0, m: 0 }); o.g += n(r.G); o.a += n(r.A); o.x += n(r.xG) + n(r.xA); o.m += n(r.Mins); });
  F.players.forEach(p => { const o = agg[p.code]; if (!o || p.ga !== o.g + o.a || !near(p.xgi, o.x, 0.006) || !near(p.diff, o.g + o.a - o.x, 0.006) || p.mins !== o.m) badPl.push(p.name); });
  TEAMS.forEach(t => { let ga = 0, x = 0; LOG.forEach(r => { if (r.Team !== t || r.Started !== 'XI' || !fset.has(+r.GW)) return; const g = gsRow[r.GW + '|' + r.Code]; if (g) { ga += n(g.G) + n(g.A); x += n(g.xG) + n(g.xA); } }); const T = F.teams[t]; if (T.ga !== ga || !near(T.xgi, r1(x), 0.051) || !near(T.diff, r1(ga - r1(x)), 0.051)) badFt.push(t + ' ' + JSON.stringify(T) + ' v ' + ga + '/' + x.toFixed(2)); });
  check('E16 finishing, player by player (' + F.players.length + ' with minutes): goals and assists, xGI and the difference are his rows\' sums', badPl.length === 0 && F.players.length === Object.keys(agg).filter(c => F.players.some(p => p.code === c)).length, badPl.slice(0, 4).join());
  check('E17 finishing, team by team: his XI rows\' goals and assists against their xG and xA', badFt.length === 0, badFt.slice(0, 2).join(' | '));
  check('E18 every owned player\'s owner is his Rosters team', F.players.filter(p => p.owner).every(p => (TABS.Rosters || []).some(r => String(r.Code) === p.code && r.Team === p.owner)));

  /* wave 6: results, points by position, scored for you, defence, pick quality and no-shows, again from the raw rows */
  const RS = I.results(), CM = vm.runInContext('CLOSE_MARGIN', ctx); let badRs = [];
  TEAMS.forEach(t => {
    const wk2 = FIN.map(g => score[g + '|' + t] && { g, me: score[g + '|' + t][0], op: score[g + '|' + t][1], opp: score[g + '|' + t][2] }).filter(Boolean);
    const R = RS.teams[t], W = wk2.filter(x => x.me > x.op).length, Dr = wk2.filter(x => x.me === x.op).length, Lo = wk2.length - W - Dr;
    const pf = wk2.reduce((x, y) => x + y.me, 0), pa = wk2.reduce((x, y) => x + y.op, 0), cl = wk2.filter(x => Math.abs(x.me - x.op) <= CM);
    const hi = Math.max(...wk2.map(x => x.me)), lo = Math.min(...wk2.map(x => x.me)), mw = Math.max(...wk2.map(x => x.me - x.op)), ml = Math.min(...wk2.map(x => x.me - x.op));
    const h2hN = Object.values(R.h2h).reduce((x, y) => x + y.n, 0), h2hPf = Object.values(R.h2h).reduce((x, y) => x + y.pf, 0);
    if (R.w !== W || R.d !== Dr || R.l !== Lo || R.pf !== pf || R.pa !== pa || R.weeks.length !== wk2.length || R.close.n !== cl.length || R.close.w !== cl.filter(x => x.me > x.op).length
      || R.hi.me !== hi || R.lo.me !== lo || (mw > 0 ? R.bigWin.margin !== mw : R.bigWin !== null) || (ml < 0 ? R.bigLoss.margin !== ml : R.bigLoss !== null) || h2hN !== wk2.length || h2hPf !== pf
      || R.w !== TB.teams[t].real.w || R.pf !== TB.teams[t].real.pf || R.pfRank !== 1 + TEAMS.filter(u => RS.teams[u].pf > pf).length) badRs.push(t);
  });
  check('E19 Results from the H2H rows: the record, points for and against, every week, highs and lows, close games of ' + CM + ' or fewer, the head to head sums, the ranks', badRs.length === 0, badRs.join());
  const PO = I.positions(), PLs = I.players(); let badPo = [], badPl2 = [];
  TEAMS.forEach(t => {
    const v = { GKP: 0, DEF: 0, MID: 0, FWD: 0 }, per = {};
    LOG.forEach(r => { if (r.Team !== t || r.Started !== 'XI' || !fset.has(+r.GW)) return; v[r.Pos] += n(r['GW pts']); const o = per[r.Code] || (per[r.Code] = { pts: 0, st: 0, m: 0, b: 0 }); o.pts += n(r['GW pts']); o.st++; o.m += n(r['GW mins']); o.b += n((gsRow[r.GW + '|' + r.Code] || {}).Bonus); });
    if (['GKP', 'DEF', 'MID', 'FWD'].some(k => PO.teams[t].v[k] !== v[k]) || PO.teams[t].total !== RS.teams[t].pf) badPo.push(t);
    const L2 = PLs.teams[t];
    if (L2.length !== Object.keys(per).length || L2.some(p => { const o = per[p.code]; return !o || o.pts !== p.pts || o.st !== p.starts || o.m !== p.mins || o.b !== p.bonus; }) || L2.some((p, i) => i && L2[i - 1].pts < p.pts)) badPl2.push(t);
  });
  check('E20 points by position from the GW Log XI rows, and the four add up to the points for of the H2H rows', badPo.length === 0, badPo.join());
  check('E21 scored for you: every player\'s XI points, starts, minutes and bonus are his rows\' sums, most points first', badPl2.length === 0, badPl2.join());
  const DF = I.defence(); let badDf = [];
  TEAMS.forEach(t => {
    let apps = 0, cs = 0, gc = 0, x = 0;
    LOG.forEach(r => { if (r.Team !== t || r.Started !== 'XI' || !fset.has(+r.GW) || (r.Pos !== 'GKP' && r.Pos !== 'DEF')) return; const g = gsRow[r.GW + '|' + r.Code]; if (!g || !(n(g.Mins) > 0)) return; apps++; cs += n(g.CS); gc += n(g.GC); x += n(g.xGC); });
    const T = DF.teams[t];
    if (T.apps !== apps || T.cs !== cs || T.gc !== gc || !near(T.xgc, r1(x), 0.051) || !near(T.diff, r1(T.xgc - gc), 1e-9) || DF.players[t].reduce((s2, p) => s2 + p.apps, 0) !== apps) badDf.push(t + ' ' + JSON.stringify(T) + ' v ' + [apps, cs, gc, x.toFixed(2)]);
  });
  check('E22 defence finishing: keepers and defenders in the XI with minutes, their clean sheets and goals conceded against xGC, from GW Stats', badDf.length === 0, badDf.slice(0, 2).join(' | '));
  /* the expected points as the Predictions tab has them (the engine keeps the last row of a gameweek and player), the
     best XI by EP tried by every eleven of the fifteen */
  const EPm = {}; (TABS.Predictions || []).forEach(r => { (EPm[+r.GW] = EPm[+r.GW] || {})[String(r.Code)] = r.EP === '' ? null : n(r.EP); });
  const PK = I.picks(), pkG = FIN.filter(g => EPm[g] && Object.keys(EPm[g]).length); let badPk = [];
  check('E23 pick quality covers the finished gameweeks with predictions (' + (pkG.length ? 'GW' + pkG[0] + ' to GW' + pkG[pkG.length - 1] : 'none') + ')', PK.gws.join() === pkG.join());
  TEAMS.forEach(t => {
    let xi10 = 0, b10 = 0;
    pkG.forEach(g => {
      const rows = (squad[g + '|' + t] || []).map(r => Object.assign({}, r, { 'GW pts': String(Math.round(n((EPm[g] || {})[String(r.Code)]) * 10)) }));
      if (!rows.length) return;
      xi10 += rows.filter(r => r.Started === 'XI').reduce((x, r) => x + n(r['GW pts']), 0); b10 += brute(rows);
    });
    const K = PK.teams[t];
    if (!near(K.xi, xi10 / 10, 1e-9) || !near(K.best, b10 / 10, 1e-9) || !near(K.eff, b10 ? xi10 / b10 : 0, 1e-9) || K.weeks.some(w => !near(w.left, w.best - w.xi, 1e-9) || !near(w.benched.reduce((x, p) => x + p.ep, 0) - w.started.reduce((x, p) => x + p.ep, 0), w.left, 1e-9))) badPk.push(t + ' ' + K.xi + '/' + K.best + ' v ' + xi10 / 10 + '/' + b10 / 10);
  });
  check('E24 pick quality: the XI\'s expected points and the best eleven of the fifteen by expected points (every eleven tried), benched minus started is what was left', badPk.length === 0, badPk.slice(0, 2).join(' | '));
  const NS = I.noShows(); let badNs = [], nsAll = 0;
  TEAMS.forEach(t => {
    const rows = LOG.filter(r => r.Team === t && r.Started === 'XI' && fset.has(+r.GW) && String(r['GW mins']).trim() === '0' && !(n((gsRow[r.GW + '|' + r.Code] || {}).Mins) > 0));
    nsAll += rows.length;
    const T = NS.teams[t];
    if (T.n !== rows.length || T.rows.some(x => { const e = (EPm[x.gw] || {})[x.code]; return e == null ? x.ep !== null : !near(x.ep, r1(e), 1e-9); })) badNs.push(t + ' ' + T.n + ' v ' + rows.length);
  });
  check('E25 no-shows (' + nsAll + '): starters with 0 minutes in GW Log and none in GW Stats, each priced at his expected points that week', badNs.length === 0, badNs.join());

  /* ---------- S the screens ---------- */
  console.log('--- S the screens on the demo');
  function modFn(src) {
    const out = [];
    const s = src.replace(/^import \* as (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2");')
      .replace(/^import \{([^}]+)\} from '([^']+)';?/gm, (m2, list, p) => 'const {' + list.replace(/(\w+) as (\w+)/g, '$1: $2') + '} = __req("' + p + '");')
      .replace(/^export (async function|function|const|let) ([\w$]+)/gm, (m2, k, nm) => { out.push(nm); return k + ' ' + nm; })
      .replace(/^export default /gm, 'const __default = ');
    return '(function(__req){' + s + '\nreturn {' + out.map(x => 'get ' + x + '(){return ' + x + '}').join(',') + (/const __default = /.test(s) ? (out.length ? ',' : '') + 'default: __default' : '') + '};})';
  }
  const mods = {};
  const req = p => { const b = path.basename(p, '.js'); if (!mods[b]) throw new Error('module not loaded: ' + p); return mods[b]; };
  const load = (key, file) => { mods[key] = vm.runInContext(modFn(rd('src/' + file)), ctx, { filename: file })(req); return mods[key]; };
  load('ui', 'ui.js'); load('form', 'data/form.js'); load('kit', 'kit.js'); load('context', 'context.js'); load('insights', 'data/insights.js'); load('views', 'pages/stats/views.js'); const page = load('stats', 'pages/stats.js').default;
  const V = mods.views, I2 = mods.insights, first = t => vm.runInContext('FIRSTOF', ctx)(t);
  const text = h => h.replace(/<svg[^]*?<\/svg>/g, ' ').replace(/ (onerror|aria-label|title)="[^"]*"/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&#39;/g, "'").replace(/\s+/g, ' ');
  const SUBS = ['overview', 'results', 'points', 'lineups', 'moves'];
  /* the league rows of a screen (after its marker), in order: { team, text } */
  const lrows = (h, mark) => { const out = [], re = /<button type="button" class="ix-lr[^"]*" data-ix-team="([^"]+)"[^>]*>([\s\S]*?)<\/button>/g; const s2 = mark ? h.slice(h.indexOf(mark)) : h; let x; while ((x = re.exec(s2))) out.push({ team: x[1].replace(/&amp;/g, '&'), text: text(x[2]).trim() }); return out; };
  const me = TEAMS[0]; store['emt-myteam'] = me;
  const ORDF = vm.runInContext('ORD', ctx);
  let bad = [];
  for (const t of TEAMS) {
    store['emt-ix'] = JSON.stringify({ team: t });
    for (const s2 of SUBS) {
      const h = V.picker(t) + V[s2](t), tx2 = text(h);
      if (/\bNaN\b|\bundefined\b|\bnull\b|Infinity|\[object/.test(tx2) || /[\u2013\u2014]/.test(tx2) || !h.includes('data-ix-team="' + t.replace(/&/g, '&amp;') + '" aria-pressed="true"')) bad.push(s2 + ' for ' + t + ': ' + (tx2.match(/.{0,30}(NaN|undefined|null|Infinity).{0,30}/) || [''])[0]);
    }
  }
  check('S1 every view for every manager draws, the manager picked in the switch, with no NaN, undefined, null or dash', bad.length === 0, bad.slice(0, 3).join(' | '));
  const ov = page.render('overview');
  check('S2 the page: Stats with its five views on one pill row, the title row, the picker and the context strip on every view; an old address is an alias', page.title === 'Stats' && page.subs.map(x => x.id).join() === SUBS.join() && /<h1 class="pt-t">Stats<\/h1>/.test(ov) && (ov.match(/<nav class="pills"/g) || []).length === 1 && SUBS.every(x => ov.includes('href="#/stats/' + x + '"')) && /class="cx ix-cx"/.test(page.render('moves')) && page.alias.luck === 'results' && page.alias.home === 'overview');
  const sel = TEAMS[2], P = I2.profile(sel), TBs = I2.tables().teams[sel], ov2 = text(V.overview(sel));
  check('S3 Overview: five figures with one meaning each, each with its rank: the record, the points for, the xP luck, the lineup share, the moves\' net', ov2.includes('Results ' + V.rec(P.results) + ' ' + ORDF(TBs.real.rank)) && ov2.includes('Points ' + P.results.pf + ' pts ' + ORDF(P.results.pfRank)) && ov2.includes('Luck ' + V.sgn(TBs.luck.chances) + ' pts ' + ORDF(TBs.luck.rank)) && ov2.includes('Lineups ' + V.pct1(P.lineups.eff) + ' ' + ORDF(P.lineups.rank)) && ov2.includes('Moves ' + V.sgn(P.moves.net) + ' pts'), ov2.slice(0, 500));
  const gl = lrows(V.overview(sel));
  check('S4 Overview: the league at a glance, a # column and a row a manager in the table\'s order, first names, the four figures', gl.map(r => r.team).join() === V.order().join() && gl.every(r => r.text === I2.tables().teams[r.team].real.rank + ' ' + first(r.team) + ' ' + I2.results().teams[r.team].pf + ' ' + V.sgn(I2.tables().teams[r.team].luck.chances) + ' ' + V.pct1(I2.lineups().teams[r.team].eff) + ' ' + V.sgn(I2.moves().teams[r.team].net)), gl.map(r => r.text).join(' | '));
  const rs = V.results(sel), R = I2.results().teams[sel], rsT = text(rs);
  check('S5 Results: the record, points for and against with ranks, a row for every week (newest first), highs and lows, close games, the all-play record, against each manager', rsT.includes('Record ' + ORDF(TBs.real.rank) + ' ' + V.rec(R)) && rsT.includes('For ' + ORDF(R.pfRank) + ' ' + R.pf + ' points') && rsT.includes('Against ' + R.pa + ' ' + ORDF(R.paRank) + ' most') && (rs.match(/class="ix-wk"/g) || []).length === R.weeks.length && rsT.includes('Close games ' + V.rec(R.close)) && rsT.includes('All-play ' + ORDF(TBs.ap.rank) + ' ' + V.rec(TBs.ap) + ' against all seven') && !rsT.includes('All-play record') && (rs.match(/class="ix-h2"/g) || []).length === Object.keys(R.h2h).length, rsT.slice(0, 600));
  { const ov = text(V.overview(sel)); check('S5b All-play is elevated (Parker, 6 Dec 2026): on the Overview right under Results, first in the Results cells beside the record, and the tables open on the all-play lens', /Results [\s\S]*?All-play [0-9]+-[0-9]+-[0-9]+ [0-9]+(st|nd|rd|th)/.test(ov) && ov.indexOf('All-play') < ov.indexOf('Points') && /ix-cells c4/.test(V.results(sel)) && /export const LUCK = \{ view: 'ap' \};/.test(require('fs').readFileSync(__dirname + '/../fplgg/tools/matchweek/src/pages/stats/views.js', 'utf8')), ov.slice(0, 160)); }
  let lensOk = true;
  for (const k of ['real', 'ap', 'xp']) { V.LUCK.view = k; const rows = lrows(V.results(sel), 'Tables'), O = I2.tables().order[k]; if (rows.map(r => r.team).join() !== O.join() || !rows.every((r, i) => { const o = I2.tables().teams[r.team][k]; return r.text.startsWith((i + 1) + ' ' + first(r.team) + ' ' + o.w + '-' + o.d + '-' + o.l + ' '); })) lensOk = false; }
  V.LUCK.view = 'xp';
  check('S6 Results: each of the three tables (real, all-play, xP) lists the eight in its own order', lensOk);
  const pv = V.points(sel), pvT = text(pv), PO2 = I2.positions(), SS = I2.sources().teams[sel];
  const catRows = pv.split('<div class="ix-cat">').slice(1).map(x => text(x.split('</div>')[0]).trim()), mn = v => String(v).replace('-', '−');
  check('S7 Points: the points for, by position against the league average with ranks, FPL\'s breakdown with its average and rank, scored for you, finishing and defence', pvT.includes('Points for ' + ORDF(R.pfRank) + ' ' + R.pf) && I2.POS.every(([k, l]) => pvT.includes(l + ' ' + PO2.teams[sel].v[k] + ' ' + ORDF(PO2.teams[sel].rank[k]))) && I2.CATS.filter(([k]) => k !== 'other' || TEAMS.some(t => I2.sources().teams[t].v.other)).every(([k, l], i) => catRows[i] === l + ' ' + mn(r1(I2.sources().avg[k]).toFixed(1)) + ' ' + mn(SS.v[k]) + ' ' + ORDF(SS.rank[k])) && pvT.includes('Scored for ' + (sel === me ? 'you' : first(sel))) && /Finishing/.test(pvT) && /Defence/.test(pvT), catRows.slice(0, 3).join(' | '));
  const lu = V.lineups(sel), LT = I2.lineups().teams[sel], luT = text(lu);
  check('S8 Lineups: the share and the bench, a bar for every week, the league in lineup order with the pick quality, the no-shows when there are any', luT.includes('Lineup ' + ORDF(LT.rank) + ' ' + V.pct1(LT.eff)) && (lu.match(/<text class="gw"/g) || []).length === LT.weeks.length && lrows(lu, '>League<').map(r => r.team).join() === I2.lineups().order.join() && (!I2.noShows().teams[sel].n || (lu.match(/<span class="t-lab">/g) || []).length >= I2.noShows().teams[sel].n) && (I2.picks().gws.length ? luT.includes('Quality ' + ORDF(I2.picks().teams[sel].rank) + ' ' + V.pct1(I2.picks().teams[sel].eff)) : true));
  const mvh = V.moves(sel), mine = I2.moves().list.filter(x => x.team === sel), done = mine.filter(x => !x.pending), pend = mine.filter(x => x.pending);
  check('S9 Moves: up to six of his finished moves, then the button for all; this gameweek\'s under their own label with no figures; Scored for you; no raw move log', (mvh.match(/class="ix-mvr"/g) || []).length >= Math.min(6, done.length) + pend.length && (done.length > 6 ? /data-ix-more="moves">All \d+</.test(mvh) : !/data-ix-more="moves"/.test(mvh)) && pend.every(m => mvh.includes('GW' + m.gw + ' moves')) && text(mvh).includes('Scored for ' + (sel === me ? 'you' : first(sel))) && text(V.moves(me)).includes('Scored for you') && !/class="lg-mv/.test(mvh));
  check('S10 a signed figure carries + or the minus sign, never a hyphen', V.sgn(3) === '+3' && V.sgn(-2.5, 1) === '−2.5' && V.sgn(0) === '0' && V.sgn(-0.04, 1) === '0.0');
  check('S11 one name per person: every manager in the five views is his first name; the team name only in the context strip', SUBS.every(x => { const h = V[x](sel).replace(/<div class="cx[\s\S]*?<\/span><\/span><\/div>/, ''); return TEAMS.every(t => !text(h).includes(t)); }));

  console.log(fails ? '\n' + fails + ' FAILED' : '\nALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
