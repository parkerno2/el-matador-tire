// Player form, player roles, the in-form list and a manager's results (src/data/form.js, Parker, 4 Dec 2026: the W-W-L-D
// form on most screens, Starter / Rotation / Fringe / Injured beside the player cards, who has been performing lately
// under the matchup's fixtures). The module is a pure function of the engine's data, so it runs here in a vm the way
// esbuild bundles it (one function scope over the engine's globals): first on a stub engine (a blank, doubles, a new
// signing, every FPL status, the doubt's chance read from News, the live gameweek before and after his club's match,
// the role thresholds, teamForm against the engine's own formOf), then on the whole engine (core.gen.js with the demo's
// LEAGUE header, as fplgg/tools/demo/build-demo.js builds it) loaded with the committed demo tabs, where every owned
// player must get a role (Returning, 7 Dec 2026, recomputed from the raw rows too) and every number in a role's line, a
// form window and a result must match the rows. Returning's own cases are in tests/app-players9.js.
// Plain Node, no network.   node tests/app-form-roles.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + info : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg', 'tools', 'matchweek') + '/';
const rd = f => fs.readFileSync(MW + f, 'utf8');
const SRC = rd('src/data/form.js'), MAIN = rd('src/main.js'), CORE = rd('core.gen.js'), V10 = rd('src-prod/v10.js');
/* a top-level function by name, braces matched */
function lift(src, name) {
  const i = src.search(new RegExp('^function ' + name + '\\(', 'm')); if (i < 0) throw new Error('no ' + name);
  let depth = 0, j = src.indexOf('{', i);
  for (; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}') { depth--; if (!depth) break; } }
  return src.slice(i, j + 1) + '\n';
}
const EXPORTS = ['playerForm', 'playerRole', 'inForm', 'teamForm', 'ROLE', 'ROLE_KEYS'];
/* the module as the bundle holds it: its own function scope, the engine's names global */
const moduleCode = () => '(function(){' + SRC.replace(/^export (function|const|let) /gm, '$1 ') + '\nreturn {' + EXPORTS.join(',') + '};})()';
const AP = '’';   /* the app's apostrophe */

console.log('--- C the code');
check('C1 form.js exports playerForm, playerRole, inForm, teamForm and the role thresholds', EXPORTS.every(n => new RegExp('^export (function|const) ' + n + '\\b', 'm').test(SRC)));
check('C2 form.js imports nothing: a pure function of the engine\'s globals (D, num, fin, clubName, liveScoreOf, LAST_TAIL)', !/^\s*import\b/m.test(SRC) && !/document\.|window\.|innerHTML|localStorage/.test(SRC.replace(/\/\*[\s\S]*?\*\//g, '')));
check('C3 no em or en dash in form.js, the test or the main.js line', ![SRC, fs.readFileSync(__filename, 'utf8'), MAIN.split('\n').filter(l => /form/.test(l)).join('\n')].some(s => /[\u2013\u2014]/.test(s)));
check('C4 main.js imports the module and puts it on window.MW.form', /^import \* as form from '\.\/data\/form\.js';/m.test(MAIN) && /window\.MW = \{[^\n]*data: \{ source: dataSource, report: dataReport \}, form \};/.test(MAIN));
check('C5 the module header documents the four functions and their shapes', ['playerForm(code, n = 5) -> { gws: [{ gw, pts, mins, starts, played, matches, club }], total, avg, apps }', 'playerRole(code) -> { key, label, why, chance, counts, returning? } or null', 'inForm(codes, { n = 4, limit = 6 } = {}) -> [{ code, name, club, pos, owner, pts, gws, mins }]', 'teamForm(team, n = 5) -> [{ gw, res, me, op, opp, prov, prior }]'].every(s => SRC.includes(s)));
const coreForm = lift(CORE, 'formOf');
check('C6 formOf is unchanged and the same in core.gen.js and src-prod/v10.js', coreForm === lift(V10, 'formOf') && coreForm.includes("let s=(LAST_TAIL[team]||'')+res.join('');s=s.slice(-5);while(s.length<5)s='-'+s;return s;"));
const squash = s => s.replace(/\s+/g, '');
check('C7 teamForm filters, orders and scores exactly as formOf (the provisional test and the higher of sheet and live points)',
  ["provFx=f=>D.provOver&&num(f.GW)===D.gw&&!fin(f.Finished)", "(fin(f.Finished)||provFx(f))&&(f.Home===team||f.Away===team)).sort((a,b)=>num(a.GW)-num(b.GW))",
    "me>op?'W':me<op?'L':'D'"]
    .every(k => squash(coreForm).includes(k) && squash(lift(SRC.replace(/^export function /gm, 'function '), 'teamForm')).includes(k))
  /* 19 Dec 2026: an open score is the engine's openPts in both (the larger of the Sheet's figure and the live sum; the live sum alone while the Sheet has none) */
  && squash(coreForm).includes("hs=p?openPts(num(f['Homepts']),f.Home):num(f['Homepts'])") && squash(coreForm).includes("p?openPts(num(f['Awaypts']),f.Away):num(f['Awaypts'])")
  && squash(lift(SRC.replace(/^export function /gm, 'function '), 'teamForm')).includes("hs=p?open(num(f['Homepts']),f.Home):num(f['Homepts'])") && /typeof openPts === 'function' \? openPts\(raw, t\) : Math\.max\(raw, liveScoreOf\(t\)\)/.test(SRC));

/* ---------- U: the stub engine ---------- */
console.log('--- U a stub engine');
const CLUBS = { ARS: 'Arsenal', CHE: 'Chelsea', LIV: 'Liverpool', MCI: 'Man City', EVE: 'Everton', TOT: 'Spurs', NFO: 'Nott’m Forest', LEE: 'Leeds' };
function stubCtx() {
  const ctx = { console, Math, JSON, Set, Map, Object, Array, String, Number, RegExp, Error, Infinity, NaN, isNaN, parseFloat,
    D: {}, LAST_TAIL: {}, LIVE: {},
    num: v => { const n = parseFloat(typeof v === 'string' ? v.replace(/,/g, '') : v); return isNaN(n) ? 0 : n; },
    fin: v => v === true || v === 'TRUE', clubName: c => CLUBS[c] || c };
  ctx.liveScoreOf = t => ctx.LIVE[t] || 0;
  ctx.liveHas = t => (ctx.LIVE[t] || 0) !== 0;   /* the live sum has something to say (the engine reads the eleven's minutes and points) */
  vm.createContext(ctx);
  vm.runInContext((CORE.match(/^function openPts\(.*$/m) || [''])[0] + '\n' + coreForm, ctx);
  ctx.F = vm.runInContext(moduleCode(), ctx);
  return ctx;
}
const S = stubCtx(), F = S.F;
/* fixtures: fx(gw, home, away, finished) */
const fx = (GW, Home, Away, done) => ({ GW: String(GW), Home, Away, 'Kickoff (UTC)': '', Started: done ? 'TRUE' : 'FALSE', Finished: done ? 'TRUE' : 'FALSE' });
/* a season of single fixtures for the clubs given, gameweeks 1..upto, all finished */
const season = (clubs, upto, opp = 'OPP') => { const out = []; for (let g = 1; g <= upto; g++) clubs.forEach((c, i) => out.push(fx(g, c, opp + i, true))); return out; };
/* GW Stats rows from a pattern string, oldest gameweek first: S started (90 min), s started (45 min), b off the bench (20 min), . a 0-minute row, _ no row */
const MINS = { S: 90, s: 45, b: 20, '.': 0 };
function rowsOf(code, club, pattern, pts) {
  const out = {};
  [...pattern].forEach((ch, i) => { if (ch === '_') return; const g = i + 1; out[g] = { Code: code, GW: g, Club: club, Mins: MINS[ch], Starts: ch === 'S' || ch === 's' ? 1 : 0, Pts: pts ? pts[i] : (ch === 'S' || ch === 's' ? 2 : ch === 'b' ? 1 : 0), Owner: '' }; });
  return out;
}
function load(o) {
  const g = {};
  (o.rows || []).forEach(byGw => Object.keys(byGw).forEach(k => { const r = byGw[k]; (g[r.GW] = g[r.GW] || {})[r.Code] = r; }));
  S.D = { gw: o.gw, cf: o.cf || [], gwsByGw: g, plr: o.plr || [], ro: o.ro || [], fx: o.fx || [], provOver: !!o.provOver, dlPassed: true };
  S.LAST_TAIL = o.tail || {}; S.LIVE = o.live || {};
}
const P = (Code, Player, Club, Status = 'a', News = '', extra = {}) => Object.assign({ Code, Player, Club, Pos: 'MID', Status, News, Owner: 'FREE', 'Season pts': '10' }, extra);

/* U1 the live gameweek, before and after his club's match */
{
  const cf = season(['ARS'], 6).concat([fx(7, 'ARS', 'OPP0', false)]);
  load({ gw: 7, cf, plr: [P('1', 'Ace', 'ARS')], rows: [rowsOf('1', 'ARS', 'SSSSbS', [1, 2, 3, 4, 5, 6])] });
  let f = F.playerForm('1');
  check('U1 before his club\'s match: the last 5 finished gameweeks, oldest to newest, the live one left out', f.gws.map(x => x.gw).join() === '2,3,4,5,6' && f.total === 20 && f.avg === 4 && f.apps === 5, JSON.stringify(f));
  check('U1 each gameweek carries his row: points, minutes, starts, played, one match, the club', JSON.stringify(f.gws[3]) === JSON.stringify({ gw: 5, pts: 5, mins: 20, starts: 0, played: true, matches: 1, club: 'ARS' }), JSON.stringify(f.gws[3]));
  const live = rowsOf('1', 'ARS', '______S', [0, 0, 0, 0, 0, 0, 9]);
  load({ gw: 7, cf, plr: [P('1', 'Ace', 'ARS')], rows: [rowsOf('1', 'ARS', 'SSSSbS', [1, 2, 3, 4, 5, 6]), live] });
  f = F.playerForm('1');
  check('U1 his live row does not count while the match is on (9 points so far)', f.gws.map(x => x.gw).join() === '2,3,4,5,6' && f.total === 20);
  load({ gw: 7, cf: season(['ARS'], 7), plr: [P('1', 'Ace', 'ARS')], rows: [rowsOf('1', 'ARS', 'SSSSbS', [1, 2, 3, 4, 5, 6]), live] });
  f = F.playerForm('1');
  check('U1 after his club\'s match: the live gameweek counts (GW3 to GW7, 9 points in GW7)', f.gws.map(x => x.gw).join() === '3,4,5,6,7' && f.total === 27 && f.gws[4].pts === 9, JSON.stringify(f.gws));
  const r = F.playerRole('1');
  check('U1 the role reads the live gameweek too once it is finished (GW2 to GW7: 5 starts, 1 sub appearance)', r.key === 'starter' && r.why === 'Started 5 of Arsenal' + AP + 's last 6, 1 sub appearance' && r.counts.gws.join() === '2,3,4,5,6,7', JSON.stringify(r));
  /* a live double: one of the two matches finished is not enough */
  load({ gw: 7, cf: season(['ARS'], 6).concat([fx(7, 'ARS', 'X', true), fx(7, 'Y', 'ARS', false)]), plr: [P('1', 'Ace', 'ARS')], rows: [rowsOf('1', 'ARS', 'SSSSbS'), rowsOf('1', 'ARS', '______S')] });
  check('U1 a live double counts only when both of his club\'s matches are finished', F.playerForm('1').gws.map(x => x.gw).join() === '2,3,4,5,6' && F.playerRole('1').counts.gws.join() === '1,2,3,4,5,6');
}

/* U2 a blank gameweek is skipped, never a zero */
{
  const cf = season(['CHE'], 6).filter(f => f.GW !== '5');
  load({ gw: 7, cf, plr: [P('2', 'Blanky', 'CHE')], rows: [rowsOf('2', 'CHE', 'SSSS_S', [5, 5, 5, 5, 0, 5])] });
  const f = F.playerForm('2');
  check('U2 a blank gameweek is not in the window: GW1 to GW4 and GW6', f.gws.map(x => x.gw).join() === '1,2,3,4,6' && f.total === 25 && f.apps === 5, JSON.stringify(f.gws.map(x => x.gw)));
  const r = F.playerRole('2');
  check('U2 the role counts Chelsea\'s 5 matches, not 6 gameweeks', r.key === 'starter' && r.why === 'Started 5 of Chelsea' + AP + 's last 5' && r.counts.matches === 5, JSON.stringify(r));
}

/* U3 doubles */
{
  /* Liverpool: two matches in GW6 */
  const cf = season(['LIV'], 6).concat([fx(6, 'LIV', 'DBL', true)]);
  load({ gw: 7, cf, plr: [P('3', 'Twice', 'LIV')], rows: [Object.assign(rowsOf('3', 'LIV', 'SSSSS_', [2, 2, 2, 2, 2]), { 6: { Code: '3', GW: 6, Club: 'LIV', Mins: 180, Starts: 2, Pts: 15 } })] });
  const f = F.playerForm('3', 3);
  check('U3 a double is one gameweek holding both matches (15 points, 180 minutes, 2 starts, matches 2)', f.gws.length === 3 && JSON.stringify(f.gws[2]) === JSON.stringify({ gw: 6, pts: 15, mins: 180, starts: 2, played: true, matches: 2, club: 'LIV' }), JSON.stringify(f.gws));
  const r = F.playerRole('3');
  check('U3 the role counts matches: the double and four singles are Liverpool\'s last 6', r.key === 'starter' && r.why === 'Started 6 of Liverpool' + AP + 's last 6' && r.counts.gws.join() === '2,3,4,5,6' && r.counts.recent.matches === 3, JSON.stringify(r));
  /* a double at the window's edge: GW2 to GW6 single, GW1 double, whole gameweeks so 7 matches */
  const cf2 = season(['LIV'], 6).concat([fx(1, 'LIV', 'DBL', true)]);
  load({ gw: 7, cf: cf2, plr: [P('3', 'Twice', 'LIV')], rows: [Object.assign(rowsOf('3', 'LIV', '_SSbSS'), { 1: { Code: '3', GW: 1, Club: 'LIV', Mins: 120, Starts: 0, Pts: 3 } })] });
  const r2 = F.playerRole('3');
  check('U3 a double at the edge of the window is read whole (7 matches), and no start with 120 minutes proves two sub appearances', r2.counts.matches === 7 && r2.counts.subs === 3 && r2.why === 'Started 4 of Liverpool' + AP + 's last 7, 3 sub appearances' && r2.key === 'rotation', JSON.stringify(r2));
  /* one start and 100 minutes in a double: a start and a sub appearance; one start and 80: a start only */
  load({ gw: 3, cf: [fx(1, 'LIV', 'A', true), fx(1, 'B', 'LIV', true), fx(2, 'LIV', 'C', true), fx(2, 'D', 'LIV', true)], plr: [P('3', 'Twice', 'LIV')],
    rows: [{ 1: { Code: '3', GW: 1, Club: 'LIV', Mins: 100, Starts: 1, Pts: 4 }, 2: { Code: '3', GW: 2, Club: 'LIV', Mins: 80, Starts: 1, Pts: 2 } }] });
  const r3 = F.playerRole('3');
  check('U3 one start in a double: more than 90 minutes proves a sub appearance too, 80 does not', r3.counts.starts === 2 && r3.counts.subs === 1 && r3.counts.matches === 4, JSON.stringify(r3.counts));
}

/* U4 a new signing: rows at Everton, then Man City */
{
  const cf = season(['EVE', 'MCI'], 6).concat([fx(7, 'MCI', 'Z', false), fx(7, 'EVE', 'Y', false)]);
  const rows = Object.assign(rowsOf('4', 'EVE', 'SSS', [6, 1, 2]), rowsOf('4', 'MCI', '___S_S', [0, 0, 0, 3, 0, 8]));
  load({ gw: 7, cf, plr: [P('4', 'Mover', 'MCI')], rows: [rows] });
  const f = F.playerForm('4', 6);
  check('U4 his form is his own: Everton\'s gameweeks before the move, Man City\'s after, a missing row a game without minutes', f.gws.map(x => x.gw + x.club + x.mins).join() === '1EVE90,2EVE90,3EVE90,4MCI90,5MCI0,6MCI90' && f.total === 20 && f.apps === 5, JSON.stringify(f.gws));
  const r = F.playerRole('4');
  check('U4 his role reads Man City\'s matches since he joined only (GW4 to GW6)', r.counts.since === 4 && r.counts.gws.join() === '4,5,6' && r.why === 'Started 2 of 3 since joining Man City' && r.key === 'starter', JSON.stringify(r));
  load({ gw: 7, cf, plr: [P('4', 'Mover', 'MCI')], rows: [Object.assign(rowsOf('4', 'EVE', 'SSSSSS'), { 7: { Code: '4', GW: 7, Club: 'MCI', Mins: 0, Starts: 0, Pts: 0 } })] });
  check('U4 a signing yet to play a finished match for his new club has no minutes role (null)', F.playerRole('4') === null && F.playerForm('4').gws.length === 5);
  /* a blank for the old club only */
  load({ gw: 7, cf: cf.filter(x => !(x.GW === '2' && x.Home === 'EVE')), plr: [P('4', 'Mover', 'MCI')], rows: [rows] });
  check('U4 a blank at his old club is skipped by the club he was at that week', F.playerForm('4', 6).gws.map(x => x.gw).join() === '1,3,4,5,6');
}

/* U5 every FPL status, and availability wins over minutes */
{
  const plr = [P('10', 'Hurt', 'ARS', 'i', 'Knee injury \u2013 Expected back 13 Dec'), P('11', 'Maybe', 'ARS', 'd', 'Illness - 75% chance of playing'), P('12', 'Unsure', 'ARS', 'd', ''),
    P('13', 'Banned', 'ARS', 's', 'Suspended until 13 Dec'), P('14', 'Gone', 'ARS', 'u', 'Has joined Rangers on loan for the rest of the season'), P('15', 'Parent', 'ARS', 'n', 'Ineligible to face parent club - Expected back 13 Dec'),
    P('16', 'Quiet', 'ARS', 'i', ''), P('17', 'Low', 'ARS', 'd', 'Calf injury - 25% chance of playing')];
  load({ gw: 7, cf: season(['ARS'], 6), plr, ro: [{ Code: '18', Player: 'Roster', Club: 'ARS', Status: 'i', News: 'Ankle injury - Unknown return date', Team: 'T' }], rows: plr.map(p => rowsOf(p.Code, 'ARS', 'SSSSSS')) });
  const R = c => F.playerRole(c);
  check('U5 injured: the label and FPL\'s news, an en dash in the news made a hyphen', JSON.stringify(R('10')) === JSON.stringify({ key: 'injured', label: 'Injured', why: 'Knee injury - Expected back 13 Dec', chance: null, counts: null }), JSON.stringify(R('10')));
  check('U5 a doubt with a chance: Doubt 75%, the chance read from News', R('11').key === 'doubt' && R('11').label === 'Doubt 75%' && R('11').chance === 75 && R('11').why === 'Illness - 75% chance of playing');
  check('U5 a doubt without a chance: Doubt', R('12').key === 'doubt' && R('12').label === 'Doubt' && R('12').chance === null && R('12').why === 'Flagged doubtful by FPL');
  check('U5 a 25% doubt stays a doubt (Doubt 25%)', R('17').label === 'Doubt 25%' && R('17').chance === 25);
  check('U5 suspended', R('13').key === 'suspended' && R('13').label === 'Suspended' && R('13').why === 'Suspended until 13 Dec');
  check('U5 left or loaned out (u) and not eligible (n) are both Unavailable, with the news', R('14').key === 'unavailable' && R('14').label === 'Unavailable' && R('14').why === 'Has joined Rangers on loan for the rest of the season' && R('15').key === 'unavailable' && R('15').why === 'Ineligible to face parent club - Expected back 13 Dec');
  check('U5 a status without news still says why, from the status', R('16').why === 'Flagged injured by FPL');
  check('U5 availability wins: 6 starts in 6 and injured is Injured', R('10').key === 'injured' && F.playerForm('10').apps === 5);
  check('U5 a player only on the Rosters tab reads its status and news', R('18').key === 'injured' && R('18').why === 'Ankle injury - Unknown return date');
  load({ gw: 7, cf: season(['ARS'], 6), plr: [P('19', 'Both', 'ARS', 'i', 'Hip injury - Unknown return date')], ro: [{ Code: '19', Player: 'Both', Club: 'ARS', Status: 'a', News: '', Team: 'T' }], rows: [rowsOf('19', 'ARS', 'SSSSSS')] });
  check('U5 the Players tab\'s status wins over the Rosters copy', R('19').key === 'injured');
  check('U5 nobody with the code: null, and an empty form', F.playerRole('999') === null && JSON.stringify(F.playerForm('999')) === JSON.stringify({ gws: [], total: 0, avg: null, apps: 0 }));
}

/* U6 the thresholds, one player per rule (Arsenal's GW1 to GW6, oldest first) */
{
  const cases = [
    ['20', 'S.SS.S', 'starter', 'Started 4 of Arsenal' + AP + 's last 6'],
    ['21', '...SSS', 'starter', 'Started Arsenal' + AP + 's last 3'],
    /* a match without a minute is an absence, never a benching (Parker's review, 8 Dec 2026): one missed match and a sub
       appearance on the way back (Rice at GW13) is a starter; so are two starts and a sub appearance in three
       appearances, the other three matches missed */
    ['22', 'SSSS.b', 'starter', 'Started 4 of Arsenal' + AP + 's last 6, 1 sub appearance'],
    ['23', 'S.S.b.', 'starter', 'Started 2 of Arsenal' + AP + 's last 6, 1 sub appearance'],
    ['24', 'bb.b.b', 'rotation', 'No starts in Arsenal' + AP + 's last 6, 4 sub appearances'],
    ['25', 'S.b..b', 'fringe', 'Started 1 of Arsenal' + AP + 's last 6, 2 sub appearances'],
    ['26', 'SSS...', 'fringe', 'No minutes in Arsenal' + AP + 's last 3'],
    ['27', '______', 'fringe', 'No minutes in Arsenal' + AP + 's last 6'],
    ['28', 'SSSSSS', 'starter', 'Started 6 of Arsenal' + AP + 's last 6'],
    ['29', 'bbb...', 'fringe', 'No minutes in Arsenal' + AP + 's last 3'],
    /* real rotation, no absence: a starter who came off the bench in 2 of the last 3, and a 45-minute start does not
       clear it; a full 90 in the latest match clears it for a player who started two thirds of his appearances, not
       for one who mostly comes off the bench; the absences left out, the last 3 appearances all starts is a starter */
    ['36', 'SSSSbb', 'rotation', 'Started 4 of Arsenal' + AP + 's last 6, 1 of the last 3'],
    ['37', 'SSSbbs', 'rotation', 'Started 4 of Arsenal' + AP + 's last 6, 1 of the last 3'],
    ['38', 'SSSbbS', 'starter', 'Started 4 of Arsenal' + AP + 's last 6, 2 sub appearances'],
    ['39', 'bbSbbS', 'rotation', 'Started 2 of Arsenal' + AP + 's last 6, 4 sub appearances'],
    ['40', 'bbS.SS', 'starter', 'Started 3 of Arsenal' + AP + 's last 6, 2 sub appearances'],
    ['41', 'bSb.bS', 'rotation', 'Started 2 of Arsenal' + AP + 's last 6, 3 sub appearances'],
  ];
  load({ gw: 7, cf: season(['ARS'], 6), plr: cases.map(c => P(c[0], 'P' + c[0], 'ARS')), rows: cases.map(c => rowsOf(c[0], 'ARS', c[1])) });
  cases.forEach(([code, pat, key, why]) => { const r = F.playerRole(code); check('U6 ' + pat + ' is ' + key + ': "' + why + '"', r && r.key === key && r.why === why && r.label === key[0].toUpperCase() + key.slice(1), JSON.stringify(r)); });
  const r = F.playerRole('25');
  check('U6 the counts behind a role are returned (matches, starts, subs, minutes, the recent part, the gameweeks)', JSON.stringify(r.counts) === JSON.stringify({ club: 'ARS', matches: 6, starts: 1, subs: 2, mins: 130, recent: { matches: 3, starts: 0, apps: 1 }, gws: [1, 2, 3, 4, 5, 6], since: 0 }), JSON.stringify(r.counts));
  const keep = F.ROLE.recent; F.ROLE.recent = 0;
  const flat = cases.map(c => F.playerRole(c[0]).key).join();
  F.ROLE.recent = keep;
  check('U6 ROLE.recent = 0 is the plain rule (4 of 6 or two thirds of his appearances starter, 2 of 6 or 3 sub appearances rotation, the rest fringe)', flat === 'starter,starter,starter,starter,rotation,fringe,starter,fringe,starter,rotation,starter,starter,starter,rotation,rotation,rotation', flat);
  check('U6 Spurs\' and Nott’m Forest’s possessives', (() => { load({ gw: 7, cf: season(['TOT', 'NFO'], 6), plr: [P('30', 'A', 'TOT'), P('31', 'B', 'NFO')], rows: [rowsOf('30', 'TOT', 'SSSSSS'), rowsOf('31', 'NFO', 'SSSSSS')] }); return F.playerRole('30').why === 'Started 6 of Spurs' + AP + ' last 6' && F.playerRole('31').why === 'Started 6 of Nott’m Forest' + AP + 's last 6'; })());
  /* one finished match so far */
  load({ gw: 2, cf: [fx(1, 'LEE', 'X', true), fx(2, 'LEE', 'Y', false)], plr: [P('32', 'A', 'LEE'), P('33', 'B', 'LEE'), P('34', 'C', 'LEE'), P('35', 'D', 'LEE', 'i', 'Knock - Expected back 1 Sep')], rows: [rowsOf('32', 'LEE', 'S'), rowsOf('33', 'LEE', 'b'), rowsOf('34', 'LEE', '.')] });
  check('U6 one match to read: "Started Leeds’ last match", "Came off the bench in ...", "No minutes in ..."', F.playerRole('32').why === 'Started Leeds' + AP + ' last match' && F.playerRole('32').key === 'starter' && F.playerRole('33').why === 'Came off the bench in Leeds' + AP + ' last match' && F.playerRole('34').why === 'No minutes in Leeds' + AP + ' last match' && F.playerRole('34').key === 'fringe');
  load({ gw: 1, cf: [fx(1, 'LEE', 'X', false)], plr: [P('32', 'A', 'LEE'), P('35', 'D', 'LEE', 'i', 'Knock - Expected back 1 Sep')] });
  check('U6 before any finished match: no minutes role (null), an injury still shows', F.playerRole('32') === null && F.playerRole('35').key === 'injured' && F.playerForm('32').gws.length === 0);
}

/* U9 Rice (Parker's review, 8 Dec 2026: tagged Rotation, the only Lineup To do, "Started 4 of Arsenal's last 6, 1 of the
   last 3"): his real GW Stats minutes, 11 starts (GW1 to GW11), 0 in GW12, 29 off the bench in GW13, 90 in GW14. A match
   without a minute is an absence, never a benching, so it cannot count toward Rotation */
{
  const MIN = [67, 84, 90, 80, 90, 90, 90, 79, 90, 62, 90, 0, 29, 90], ST = MIN.map((m, i) => (i < 11 || i === 13 ? 1 : 0));
  const rice = upto => { const o = {}; MIN.slice(0, upto).forEach((m, i) => { o[i + 1] = { Code: '204480', GW: i + 1, Club: 'ARS', Mins: m, Starts: ST[i], Pts: 2, Owner: 'T' }; }); return o; };
  load({ gw: 14, cf: season(['ARS'], 14), plr: [P('204480', 'Rice', 'ARS')], rows: [rice(14)] });
  const r14 = F.playerRole('204480');
  check('U9 Rice at GW14 (GW9 to 14: 90, 62, 90 started, 0, 29 off the bench, 90 started): Starter, "Started 4 of Arsenal' + AP + 's last 6, 1 sub appearance", the counts his rows', r14.key === 'starter' && r14.label === 'Starter' && r14.why === 'Started 4 of Arsenal' + AP + 's last 6, 1 sub appearance' && r14.counts.starts === 4 && r14.counts.subs === 1 && r14.counts.matches === 6 && r14.counts.mins === 361 && r14.counts.gws.join() === '9,10,11,12,13,14', JSON.stringify(r14));
  load({ gw: 13, cf: season(['ARS'], 13), plr: [P('204480', 'Rice', 'ARS')], rows: [rice(13)] });
  const r13 = F.playerRole('204480');
  check('U9 Rice at GW13, one missed match and a sub appearance on the way back: Starter, not Rotation (4 starts in 5 appearances, 2 of his last 3)', r13.key === 'starter' && r13.why === 'Started 4 of Arsenal' + AP + 's last 6, 1 sub appearance', JSON.stringify(r13));
  load({ gw: 12, cf: season(['ARS'], 12), plr: [P('204480', 'Rice', 'ARS')], rows: [rice(12)] });
  check('U9 Rice at GW12, the week he missed: Starter (5 starts in 6, his last 3 appearances all starts)', F.playerRole('204480').key === 'starter');
  /* his GW13 and GW14 the other way round would be a benching in his latest match: 90 then 29 off the bench is still a
     starter on his appearances (4 of 5, 2 of the last 3); two sub appearances after the miss are Rotation */
  MIN[12] = 90; ST[12] = 1; MIN[13] = 29; ST[13] = 0;
  load({ gw: 14, cf: season(['ARS'], 14), plr: [P('204480', 'Rice', 'ARS')], rows: [rice(14)] });
  const sw = F.playerRole('204480');
  MIN[12] = 29; ST[12] = 0; MIN[13] = 20; ST[13] = 0;
  load({ gw: 14, cf: season(['ARS'], 14), plr: [P('204480', 'Rice', 'ARS')], rows: [rice(14)] });
  const two = F.playerRole('204480');
  check('U9 the same weeks with the sub appearance last is still a Starter; two sub appearances after the miss are Rotation ("Started 3 of Arsenal' + AP + 's last 6, 2 sub appearances")', sw.key === 'starter' && two.key === 'rotation' && two.why === 'Started 3 of Arsenal' + AP + 's last 6, 2 sub appearances', JSON.stringify([sw.why, two.why]));
}

/* U7 the in-form list */
{
  const cf = season(['ARS', 'CHE', 'LIV'], 6);
  const plr = [P('40', 'Top', 'ARS', 'a', '', { Pos: 'FWD', 'Season pts': '50' }), P('41', 'TieMoreMins', 'CHE', 'a', '', { 'Season pts': '20' }), P('42', 'TieFewerMins', 'LIV', 'a', '', { 'Season pts': '90' }),
    P('43', 'TieSeason', 'ARS', 'a', '', { 'Season pts': '95' }), P('44', 'Benched', 'CHE'), P('45', 'Old', 'LIV')];
  const rows = [rowsOf('40', 'ARS', 'SSSSSS', [0, 0, 9, 9, 9, 9]), rowsOf('41', 'CHE', '..SSSS', [0, 0, 5, 5, 5, 5]), rowsOf('42', 'LIV', '..bbbb', [0, 0, 5, 5, 5, 5]),
    rowsOf('43', 'ARS', '..bbbb', [0, 0, 5, 5, 5, 5]), rowsOf('44', 'CHE', '......'), rowsOf('45', 'LIV', 'SS....', [20, 20, 0, 0, 0, 0])];
  load({ gw: 7, cf, plr, ro: [{ Code: '40', Team: 'Gulls' }, { Code: '41', Team: 'Hunters' }], rows });
  const L = F.inForm(['40', '41', '42', '43', '44', '45', '40', 41]);
  check('U7 by points over the last 4, ties by minutes then season points; nobody without minutes; each player once', L.map(x => x.code).join() === '40,41,43,42', JSON.stringify(L.map(x => [x.code, x.pts, x.mins])));
  check('U7 a row: code, name, club, pos, owner (the rostered team, empty for a free agent), points, points per gameweek, minutes', JSON.stringify(L[0]) === JSON.stringify({ code: '40', name: 'Top', club: 'ARS', pos: 'FWD', owner: 'Gulls', pts: 36, gws: [9, 9, 9, 9], mins: 360 }) && L[2].owner === '', JSON.stringify(L[0]));
  check('U7 limit cuts the list; n widens the window (GW1 and GW2 bring the old points back)', F.inForm(['40', '41', '42'], { limit: 1 }).length === 1 && F.inForm(['45'], { n: 6 })[0].pts === 40 && F.inForm(['40', '41', '42', '43'], { limit: null }).length === 4);
  check('U7 no codes means every rostered player', F.inForm(null).map(x => x.code).join() === '40,41');
}

/* U8 teamForm against the engine's formOf */
{
  const H = (GW, Home, hp, Away, ap, done) => ({ GW: String(GW), Home, 'Home pts': String(hp), Away, 'Away pts': String(ap), Finished: done ? 'TRUE' : 'FALSE' });
  const fxs = [H(1, 'A', 40, 'B', 30, true), H(2, 'B', 45, 'A', 35, true), H(3, 'A', 0, 'B', 0, false)];
  load({ gw: 3, fx: fxs, tail: { A: 'WLD' }, live: { A: 52, B: 41 }, provOver: true });
  const tf = F.teamForm('A');
  check('U8 last season\'s tail fills in front, marked prior, with no score', tf.map(r => r.res).join('') === 'WLDWLW'.slice(-5) && tf.filter(r => r.prior).length === 2 && tf[0].gw === null && tf[0].me === null && tf[0].opp === null, JSON.stringify(tf));
  check('U8 the letters are formOf without its dashes (with the tail and the provisional result)', tf.map(r => r.res).join('') === S.formOf('A').replace(/^-+/, '') && S.formOf('A') === 'LDWLW', S.formOf('A'));
  check('U8 the provisional result: the higher of sheet and live points, prov true', JSON.stringify(tf[4]) === JSON.stringify({ gw: 3, res: 'W', me: 52, op: 41, opp: 'B', prov: true, prior: false }), JSON.stringify(tf[4]));
  check('U8 a team without a tail and two results: two entries, formOf padded with dashes', F.teamForm('B').map(r => r.res).join('') === 'LWL' && S.formOf('B') === '--LWL');
  load({ gw: 3, fx: fxs, tail: { A: 'WLD' }, live: { A: 52, B: 41 }, provOver: false });
  check('U8 still live, not at full time: only the finished results, the tail before them', F.teamForm('A').map(r => r.res).join('') === 'WLDWL' && S.formOf('A') === 'WLDWL' && F.teamForm('A').every(r => !r.prov));
  check('U8 n picks the last n, oldest to newest', JSON.stringify(F.teamForm('A', 1)) === JSON.stringify([{ gw: 2, res: 'L', me: 35, op: 45, opp: 'B', prov: false, prior: false }]) && F.teamForm('A', 0).length === 0);
  const many = []; for (let g = 1; g <= 8; g++) many.push(H(g, 'A', 40 + g, 'B', 45, true));
  load({ gw: 9, fx: many, tail: { A: 'DDD' } });
  check('U8 five results or more: no tail, the last five', F.teamForm('A').map(r => r.gw).join() === '4,5,6,7,8' && F.teamForm('A').map(r => r.res).join('') === S.formOf('A') && S.formOf('A') === 'LDWWW');
}

/* ---------- E: the whole engine on the demo data ---------- */
(async () => {
  console.log('--- E the engine on the demo data');
  const names = require(path.join(ROOT, 'fplgg/tools/demo/names.js')), build = require(path.join(ROOT, 'fplgg/tools/demo/build-demo.js')), league = require(MW + 'tools/league.js');
  /* the demo's LEAGUE header and engine, as build-demo.js writes them (the fictional names in front, LAST_TAIL's keys renamed) */
  const cfg = league.load();
  const m = names.mapping(Object.keys(cfg.teams).map(t => ({ Team: t, Manager: cfg.teams[t].mgr })), build.leagueInitials(cfg), build.leagueShorts(cfg), cfg.aliases);
  m.ban = names.banMap(cfg);
  const core = names.substituteCode(build.demoCore(CORE), m);
  const DATA = path.join(ROOT, 'site/public/demo/data') + '/';
  const idx = JSON.parse(fs.readFileSync(DATA + 'index.json', 'utf8'));
  const TABS = {}; Object.keys(idx.tabs).forEach(t => { const f = DATA + names.slug(t); if (fs.existsSync(f)) TABS[t] = JSON.parse(fs.readFileSync(f, 'utf8')).rows; });
  const T = Date.parse(idx.taken);   /* the clock at the snapshot, so the deadline and the live state are the demo's */
  const ctx = { console, Math, JSON, Set, Map, Object, Array, String, Number, parseFloat, parseInt, isNaN, Promise, setTimeout, clearTimeout, setInterval: () => 0, Intl, RegExp, Error, Infinity, NaN, __TABS: TABS,
    window: {}, document: { createElement: () => ({ remove() { } }), head: { appendChild() { } }, body: { getAttribute: () => 'gw' }, getElementById: () => null }, localStorage: { getItem: () => null, setItem() { } }, navigator: {}, location: { search: '' } };
  vm.createContext(ctx);
  ctx.Date = vm.runInContext('(class extends Date { constructor(...a) { if (a.length) super(...a); else super(' + T + '); } static now() { return ' + T + '; } })', ctx);
  vm.runInContext(league.header(names.anonymiseLeague(cfg, m)) + core
    + '\nreadTab=name=>Promise.resolve((__TABS[name]||[]).map(r=>{const o={};Object.keys(r).forEach(k=>{o[k]=canonTeam(r[k])});return o}));'
    + '\nthis.E={get D(){return D},formOf,TEAMS,clubName};', ctx, { filename: 'core.js' });
  const FM = vm.runInContext(moduleCode(), ctx);
  await vm.runInContext('loadData(true)', ctx);
  const E = ctx.E, D = E.D;
  check('E0 the demo loads: ' + D.ro.length + ' rostered players, 8 teams, gameweek ' + D.gw, D.ro.length === 120 && Object.keys(E.TEAMS).length === 8 && D.gw > 1);

  /* the raw tabs, read independently of the engine and the module */
  const gs = {}; TABS['GW Stats'].forEach(r => { (gs[r.Code] = gs[r.Code] || {})[+r.GW] = r; });
  const players = {}; TABS.Players.forEach(p => { players[p.Code] = p; });
  const cfIx = {}; TABS['Club Fixtures'].forEach(f => [f.Home, f.Away].forEach(c => { const k = c + '|' + (+f.GW); const o = cfIx[k] || (cfIx[k] = { n: 0, done: 0 }); o.n++; if (f.Finished === 'TRUE') o.done++; }));
  const done = (c, g) => { const o = cfIx[c + '|' + g]; return g <= D.gw && o && o.done === o.n ? o.n : 0; };
  /* the documented window, recomputed from the raw rows */
  function expected(code) {
    const p = players[code], rows = gs[code] || {}, club = p.Club;
    const other = Object.keys(rows).map(Number).filter(g => rows[g].Club && rows[g].Club !== club);
    const since = other.length ? Math.max(...other) + 1 : 0;
    const x = { m: 0, s: 0, subs: 0, m3: 0, s3: 0, a3: 0, joined: false, p: 0, p3: 0, ps3: 0, full: false };
    for (let g = D.gw; g >= 1 && x.m < 6; g--) {
      if (since && g < since) { x.joined = true; break; }
      const k = done(club, g); if (!k) continue;
      const r = rows[g], mins = r ? +r.Mins : 0, st = Math.min(r ? +r.Starts : 0, k);
      const sub = Math.min(mins > 0 && st < k ? (st === 0 ? (mins > 90 ? 2 : 1) : (mins > 90 * st ? 1 : 0)) : 0, k - st);
      if (!x.m) x.full = st === k && mins >= 90 * k;   /* a full 90 in his club's latest match */
      if (x.m3 < 3) { x.m3 += k; x.s3 += st; x.a3 += st + sub; }
      if (st + sub && x.p3 < 3) { x.p3 += st + sub; x.ps3 += st; }   /* his last 3 appearances, absences left out */
      x.m += k; x.s += st; x.subs += sub; x.p += st + sub;
    }
    x.joined = x.joined && x.m < 6;
    /* Fringe first on every match; then Starter, also on the matches he played (a match without a minute is an absence,
       never a benching: Parker's review, 8 Dec 2026), a full 90 in the latest clearing Rotation for a player who started
       two thirds of his appearances */
    x.key = !x.m ? null : (x.a3 === 0 || (3 * x.s < x.m && 2 * x.subs < x.m)) ? 'fringe'
      : (x.s3 === x.m3 || (3 * x.s >= 2 * x.m && 3 * x.s3 >= 2 * x.m3)) ? 'starter'
      : ((x.p3 && x.ps3 === x.p3) || (x.p && 3 * x.s >= 2 * x.p && (x.full || 3 * x.ps3 >= 2 * x.p3))) ? 'starter' : 'rotation';
    /* the 4 Dec rule alone, every match a benching, for the movers in the report */
    x.old = !x.m ? null : (x.s3 === x.m3 || (3 * x.s >= 2 * x.m && 3 * x.s3 >= 2 * x.m3)) ? 'starter' : (x.a3 === 0 || (3 * x.s < x.m && 2 * x.subs < x.m)) ? 'fringe' : 'rotation';
    x.club = E.clubName(club);
    /* Returning (7 Dec 2026), from the same raw rows, oldest first this time: the club's finished weeks since he joined,
       the latest run of 2 or more matches without a minute he came back from; under 6 of the club's matches since the
       return (that week included); at no week since has he started 3 of the club's last 5 matches (only starts from
       the return on counting); a start in the last 3 once 3 have gone, and 2 of the 3 matches before it started or a
       top 20 Draft rank at his position; a ban when he was sent off the week before (7 Dec 2026, Parker: "disappears
       once they have started 3 of the last 5") */
    const wk = [];
    for (let g = Math.max(1, since); g <= D.gw; g++) { const k = done(club, g); if (!k) continue; const r = rows[g], mins = r ? +r.Mins : 0, st = Math.min(r ? +r.Starts : 0, k); wk.push({ g, k, st, mins, sub: Math.min(mins > 0 && st < k ? (st === 0 ? (mins > 90 ? 2 : 1) : (mins > 90 * st ? 1 : 0)) : 0, k - st) }); }
    let back = null;
    for (let i = wk.length - 1, run = 0, end = -1; i >= -1; i--) {
      if (i >= 0 && wk[i].mins === 0) { if (end < 0) end = i; run += wk[i].k; continue; }
      if (end >= 0 && run >= 2) { if (end < wk.length - 1) back = { from: i + 1, ret: end + 1, out: run }; break; }
      run = 0; end = -1;
    }
    if (back && wk.slice(back.ret).reduce((a, w) => a + w.k, 0) < 6) {
      const aft = wk.slice(back.ret), bef = wk.slice(0, back.from);
      let isFull = false;
      for (let e = back.ret; e < wk.length && !isFull; e++) { let m5 = 0, s5 = 0; for (let j = e; j >= 0 && m5 < 5; j--) { m5 += wk[j].k; if (j >= back.ret) s5 += wk[j].st; } if (s5 >= 3) isFull = true; }
      let lm = 0, ls = 0; for (let i = aft.length - 1; i >= 0 && lm < 3; i--) { lm += aft[i].k; ls += aft[i].st; }
      let bm = 0, bs = 0; for (let i = bef.length - 1; i >= 0 && bm < 3; i--) { bm += bef[i].k; bs += bef[i].st; }
      const dr = +p['Draft rank'] || 0, prank = dr ? 1 + TABS.Players.filter(q => q.Pos === p.Pos && +q['Draft rank'] > 0 && +q['Draft rank'] < dr).length : null;
      if (!isFull && !(lm >= 3 && !ls) && ((bm && 3 * bs >= 2 * bm) || (prank && prank <= 20)))
        x.back = { out: back.out, starts: aft.reduce((a, w) => a + w.st, 0), subs: aft.reduce((a, w) => a + w.sub, 0), gw: wk[back.ret].g, ban: back.from > 0 && !!rows[wk[back.from - 1].g] && +rows[wk[back.from - 1].g].RC > 0 };
    }
    if (x.back && (p.Status || 'a') === 'a') x.key = 'returning';
    return x;
  }
  /* every number in a minutes role's line, read back */
  function readWhy(why) {
    const A = '’s?', C = '(.+?)';
    let r;
    if ((r = new RegExp('^Started (\\d+) of ' + C + A + ' last (\\d+)(?:, (\\d+) of the last (\\d+))?(?:, (\\d+) sub appearances?)?$').exec(why))) return { s: +r[1], club: r[2], m: +r[3], s3: r[4] && +r[4], m3: r[5] && +r[5], subs: +(r[6] || 0) };
    if ((r = new RegExp('^Started (\\d+) of (\\d+) since joining ' + C + '(?:, (\\d+) of the last (\\d+))?(?:, (\\d+) sub appearances?)?$').exec(why))) return { s: +r[1], m: +r[2], club: r[3], joined: true, s3: r[4] && +r[4], m3: r[5] && +r[5], subs: +(r[6] || 0) };
    if ((r = new RegExp('^Started ' + C + A + ' last (\\d+)$').exec(why))) return { run: +r[2], club: r[1] };
    if ((r = new RegExp('^No starts in ' + C + A + ' last (\\d+), (\\d+) sub appearances?$').exec(why))) return { s: 0, club: r[1], m: +r[2], subs: +r[3] };
    if ((r = new RegExp('^No minutes in ' + C + A + ' last (\\d+)$').exec(why))) return { none: +r[2], club: r[1] };
    if ((r = new RegExp('^(Started|Came off the bench in|No minutes in) ' + C + A + ' last match$').exec(why))) return { one: r[1], club: r[2] };
    if ((r = /^Back from (?:(\d+) games? out|(a ban)): (?:(\d+) starts?)?(?:, )?(?:(\d+) sub appearances?)? since$/.exec(why))) return { back: { out: r[1] ? +r[1] : null, ban: !!r[2], starts: +(r[3] || 0), subs: +(r[4] || 0) } };
    return null;
  }
  const dist = {}, flatDist = {}, bad = [], byKey = {};
  D.ro.forEach(ro => {
    const code = String(ro.Code), r = FM.playerRole(code), p = players[code];
    dist[r ? r.key : 'none'] = (dist[r ? r.key : 'none'] || 0) + 1;
    (byKey[r ? r.key : 'none'] = byKey[r ? r.key : 'none'] || []).push({ ro, r });
    const fail = why => bad.push(ro.Player + ' (' + ro.Club + '): ' + why + ' | ' + JSON.stringify(r));
    if (!r || !FM.ROLE_KEYS.includes(r.key)) return fail('no role');
    if (/[\u2013\u2014]/.test(r.why) || !r.why) return fail('empty or dashed line');
    const st = p.Status || 'a', news = String(p.News || '').replace(/\s*[\u2013\u2014]\s*/g, ' - ').replace(/\s+/g, ' ').trim();
    const statusKey = { i: 'injured', d: 'doubt', s: 'suspended', u: 'unavailable', n: 'unavailable' }[st];
    if (statusKey) {
      if (r.key !== statusKey) return fail('status ' + st + ' is not ' + r.key);
      if (news && r.why !== news) return fail('the line is not FPL\'s news');
      if (st === 'd') {
        const c = /(\d+)% chance/.exec(news); if (r.label !== (c ? 'Doubt ' + c[1] + '%' : 'Doubt') || r.chance !== (c ? +c[1] : null)) return fail('the doubt label');
        /* FPL's flag first: a doubt at 75% or more back from an absence carries the Returning line, nothing else does */
        const xb = c && +c[1] >= 75 && expected(code).back, w = r.returning && readWhy(r.returning.why);
        if (!!xb !== !!r.returning || (xb && (!w || !w.back || w.back.starts !== xb.starts || w.back.subs !== xb.subs || w.back.ban !== xb.ban || (!xb.ban && w.back.out !== xb.out)))) return fail('the doubt\'s Returning line');
      }
      return;
    }
    const x = expected(code), w = readWhy(r.why);
    if (r.key !== x.key) return fail('key ' + r.key + ', the rule says ' + x.key);
    if (!w) return fail('a line the reader does not know');
    if (x.back) {
      const b = r.counts.back;
      if (!w.back || w.back.ban !== x.back.ban || (!x.back.ban && w.back.out !== x.back.out) || w.back.starts !== x.back.starts || w.back.subs !== x.back.subs || b.out !== x.back.out || b.gw !== x.back.gw || b.starts !== x.back.starts || b.subs !== x.back.subs || b.ban !== x.back.ban) return fail('the comeback ' + JSON.stringify(w) + ' vs ' + JSON.stringify(x.back));
      if (r.label !== 'Returning' || r.chance !== null) return fail('the Returning label');
      return;
    }
    if (w.club !== x.club) return fail('club ' + w.club + ' is not ' + x.club);
    if (w.one) { if (x.m !== 1 || (w.one === 'Started') !== (x.s === 1) || (w.one === 'No minutes in') !== (x.s + x.subs === 0)) return fail('one-match line'); return; }
    if (w.run !== undefined) { if (w.run !== x.m3 || x.s3 !== x.m3 || r.key !== 'starter') return fail('the run'); return; }
    if (w.none !== undefined) { if (!((w.none === x.m && x.s + x.subs === 0) || (w.none === x.m3 && x.a3 === 0))) return fail('no minutes count'); return; }
    if (w.s !== x.s || w.m !== x.m || !!w.joined !== x.joined) return fail('counts ' + JSON.stringify(w) + ' vs ' + JSON.stringify(x));
    if (w.s3 !== undefined ? (w.s3 !== x.s3 || w.m3 !== x.m3 || w.subs !== 0) : w.subs !== x.subs) return fail('recent or sub counts ' + JSON.stringify(w) + ' vs ' + JSON.stringify(x));
    const c = r.counts; if (c.matches !== x.m || c.starts !== x.s || c.subs !== x.subs || c.recent.matches !== x.m3 || c.recent.starts !== x.s3 || c.recent.apps !== x.a3) return fail('counts object');
  });
  check('E1 every owned player gets a role, each line built from his own rows or FPL\'s news, every number in it matching the tabs (' + D.ro.length + ' players)', !bad.length, bad.slice(0, 5).join(' || '));
  /* who the absence rule moves (8 Dec 2026), from the raw rows: every owned player with a minutes role whose label the 4 Dec
     rule alone (every match without a minute a benching) would give otherwise */
  const absent = D.ro.map(ro => ({ ro, x: (players[String(ro.Code)].Status || 'a') === 'a' ? expected(String(ro.Code)) : null })).filter(o => o.x && o.x.key && o.x.key !== 'returning' && o.x.old !== o.x.key);
  console.log('INFO a match without a minute is an absence: it moves ' + absent.length + ' of the ' + D.ro.length + ' owned players' + (absent.length ? ': ' + absent.map(o => o.ro.Player + ' ' + o.x.old + ' -> ' + o.x.key + ' (' + FM.playerRole(o.ro.Code).why + ')').join('; ') : ''));
  /* the same squads under the plain rule (ROLE.recent = 0), for the comparison in the report */
  const keep = FM.ROLE.recent; FM.ROLE.recent = 0;
  const moved = [];
  D.ro.forEach(ro => { const a = FM.playerRole(ro.Code); flatDist[a ? a.key : 'none'] = (flatDist[a ? a.key : 'none'] || 0) + 1; });
  FM.ROLE.recent = keep;
  D.ro.forEach(ro => { FM.ROLE.recent = 0; const a = FM.playerRole(ro.Code); FM.ROLE.recent = keep; const b = FM.playerRole(ro.Code); if (a.key !== b.key) moved.push(ro.Player + ' ' + a.key + ' -> ' + b.key + ' (' + b.why + ')'); });
  const order = FM.ROLE_KEYS.concat(['none']), show = o => order.filter(k => o[k]).map(k => k + ' ' + o[k]).join(', ');
  console.log('INFO roles of the ' + D.ro.length + ' owned players: ' + show(dist));
  console.log('INFO the plain rule (ROLE.recent = 0) would give: ' + show(flatDist) + '; the recent part moves ' + moved.length + ': ' + moved.join('; '));
  /* ten examples across the roles and the kinds of line (the numbers and the club taken out of the line to group them) */
  const sig = r => r.counts ? r.key + ':' + r.why.replace(/\d+/g, '#').replace(/appearances/, 'appearance').replace(/^(Started|No starts in|No minutes in) .+?\u2019s? last/, '$1 X last') : r.key;
  const kinds = {}; order.forEach(k => (byKey[k] || []).forEach(o => { (kinds[sig(o.r)] = kinds[sig(o.r)] || []).push(o); }));
  const ex = order.map(k => (byKey[k] || [])[0]).filter(Boolean);   /* one of each role first, then one of each other kind of line */
  Object.keys(kinds).forEach(k => { if (ex.length < 10 && !ex.some(o => sig(o.r) === k)) ex.push(kinds[k][0]); });
  ex.forEach(({ ro, r }) => console.log('INFO ' + ro.Player + ' (' + ro.Club + ', ' + ro.Team + '): ' + r.label + ' | ' + r.why));

  /* playerForm against the raw rows, for every owned player */
  const fbad = [];
  D.ro.forEach(ro => {
    const code = String(ro.Code), f = FM.playerForm(code), rows = gs[code] || {};
    const gws = f.gws.map(x => x.gw);
    if (gws.some((g, i) => i && g <= gws[i - 1])) return fbad.push(ro.Player + ': not oldest to newest');
    for (const x of f.gws) {
      const r = rows[x.gw];
      if (x.pts !== (r ? +r.Pts : 0) || x.mins !== (r ? +r.Mins : 0) || x.starts !== (r ? +r.Starts : 0) || x.played !== (x.mins > 0)) return fbad.push(ro.Player + ' GW' + x.gw + ': not his row');
      if (!done(x.club, x.gw) || done(x.club, x.gw) !== x.matches) return fbad.push(ro.Player + ' GW' + x.gw + ': ' + x.club + ' had no finished match');
    }
    /* no finished gameweek of his club skipped between the first and the last, and none after the last */
    const clubs = [...new Set(f.gws.map(x => x.club))];
    if (clubs.length === 1) for (let g = gws[0] || 1; g <= D.gw; g++) if (done(clubs[0], g) && !gws.includes(g)) return fbad.push(ro.Player + ': GW' + g + ' left out');
    if (f.gws.length !== 5 && D.gw > 6) return fbad.push(ro.Player + ': ' + f.gws.length + ' gameweeks');
    if (f.total !== f.gws.reduce((s, x) => s + x.pts, 0) || f.apps !== f.gws.filter(x => x.mins > 0).length || Math.abs(f.avg - f.total / f.gws.length) > 1e-9) return fbad.push(ro.Player + ': total, apps or avg');
  });
  check('E2 every owned player\'s form: his GW Stats rows for his club\'s last 5 finished gameweeks, oldest to newest, with total, average and appearances', !fbad.length, fbad.slice(0, 5).join(' || '));

  /* teamForm and formOf, every team */
  const tbad = [];
  Object.keys(E.TEAMS).forEach(t => {
    const tf = FM.teamForm(t), letters = tf.map(r => r.res).join('');
    if (letters !== E.formOf(t).replace(/^-+/, '')) tbad.push(t + ': ' + letters + ' vs ' + E.formOf(t));
    tf.filter(r => !r.prior).forEach(r => {
      const f = TABS['H2H Fixtures'].find(x => +x.GW === r.gw && (x.Home === t || x.Away === t));
      const me = f && +(f.Home === t ? f['Home pts'] : f['Away pts']), op = f && +(f.Home === t ? f['Away pts'] : f['Home pts']);
      if (!f || (!r.prov && (r.me !== me || r.op !== op)) || r.opp !== (f.Home === t ? f.Away : f.Home) || r.res !== (r.me > r.op ? 'W' : r.me < r.op ? 'L' : 'D')) tbad.push(t + ' GW' + r.gw);
    });
  });
  check('E3 teamForm(team).map(r => r.res).join(\'\') is formOf(team) without its dashes for all 8 teams, each score the H2H Fixtures row', !tbad.length, tbad.join('; '));
  console.log('INFO formOf on the demo: ' + Object.keys(E.TEAMS).map(t => E.formOf(t)).join(' '));

  /* the in-form list over every rostered player */
  const L = FM.inForm(null, { limit: null }), top = FM.inForm(null);
  const sortedOk = L.every((x, i) => !i || L[i - 1].pts > x.pts || (L[i - 1].pts === x.pts && L[i - 1].mins >= x.mins));
  const sumOk = L.every(x => x.mins > 0 && x.pts === FM.playerForm(x.code, 4).total && x.gws.length === FM.playerForm(x.code, 4).gws.length);
  check('E4 inForm: every owned player with minutes, most points over his last 4 first, each total his form\'s; 6 by default', sortedOk && sumOk && top.length === 6 && JSON.stringify(top) === JSON.stringify(L.slice(0, 6)) && L.length <= D.ro.length);
  console.log('INFO in form (last 4): ' + top.map(x => x.name + ' ' + x.pts + ' (' + x.gws.join(' ') + ')').join(', '));

  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
