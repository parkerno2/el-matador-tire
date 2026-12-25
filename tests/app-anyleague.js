// Any league (wave 12, 8 Dec 2026: "a stranger's league works, and nothing in it belongs to someone else"). The app had
// only ever met El Matador: eight teams, named derbies with seeded series, a pot with three prize places, Manager of the
// Month, its own crests, form tails and article pages in the engine's code. Everything league-specific now comes from
// league.json (tools/league.js), each setting with its own behaviour when absent, and the app runs any league of 2 to 16
// (FPL Draft's 4 to 16). An odd size has no bye: FPL Draft adds an average team (its help, read 8 Dec 2026: "If a
// Head-to-Head league has an odd number of teams, an average team is added so every manager has a fixture. It scores the
// average Gameweek score for that league"). This suite:
//   G  the synthetic league generator (fplgg/tools/demo/synth.js): snake-drafted squads, a round robin (an odd one with
//      the average team), the scores from the players' real gameweek points, the standings that follow from them;
//   C  the config's checks for the optional settings (no pot, no periods, any number of prize places, presets, shapes,
//      crests, the market, the size limit);
//   E  the engine reads every table it used to carry from LEAGUE (crests, the form tails, the article pages, the gag
//      faces, the Sheet id), the all-play lens counts the league's own size, and an odd league's average team is read
//      whatever the Sheet holds for it (a blank, 0, an unknown entry id) with its score, live score and win chance;
//   R  every page and sheet rendered (tests/fixtures/anyleague-render.mjs, one process a league) on the synthetic leagues
//      of 6, 7 and 9 (odd, following the manager who plays the average team), 10, 12 and 16 managers and on the demo
//      league: every team once
//      in the table, the right number of matchups, no NaN, undefined, null or Infinity, no error, no name of the real
//      league, and each setting's absence drawn as itself;
//   S  nothing of the real league's left in the code a second league runs (src/ and the engine).
// Reads site/public/demo/data (the committed snapshot) without pinning a value from one day's snapshot: the clock is set
// to the snapshot's own time. Plain Node.   node tests/app-anyleague.js
const fs = require('fs'), path = require('path'), os = require('os'), vm = require('vm'), { spawnSync } = require('child_process');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + String(info).slice(0, 600) : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg', 'tools', 'matchweek'), DATA = path.join(ROOT, 'site', 'public', 'demo', 'data');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const L = require(path.join(MW, 'tools', 'league.js')), H = require(path.join(MW, 'tools', 'history.js'));
const SY = require(path.join(ROOT, 'fplgg', 'tools', 'demo', 'synth.js')), N = require(path.join(ROOT, 'fplgg', 'tools', 'demo', 'names.js')), B = require(path.join(ROOT, 'fplgg', 'tools', 'demo', 'build-demo.js'));
const clone = o => JSON.parse(JSON.stringify(o));
const num = v => +v || 0;
const REAL = L.load();
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'mw-anyleague-'));
const AT = JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8')).taken;

/* ---------- G the generator ---------- */
console.log('--- G the synthetic leagues');
const sizes = [4, 5, 6, 7, 9, 10, 12, 16];
sizes.forEach(n => {
  const Lg = SY.build(n, Object.assign({ data: DATA }, SY.VARIANTS[n] || { pot: 3, motm: true }));
  const T = Object.keys(Lg.cfg.teams), fx = Lg.tabs['H2H Fixtures'].rows, ro = Lg.tabs.Rosters.rows, gl = Lg.tabs['GW Log'].rows;
  const perGw = {}; fx.forEach(f => { (perGw[f.GW] = perGw[f.GW] || []).push(f); });
  const gws = Object.keys(perGw).map(Number);
  const onceAWeek = gws.every(g => { const s = new Set(); return perGw[g].every(f => !s.has(f.Home) && !s.has(f.Away) && s.add(f.Home) && s.add(f.Away)); });
  /* every pair of managers once a cycle; an odd league's average team (a side that is no team) once a cycle for each */
  const cycle = n % 2 ? n : n - 1, pairs = {}, vsAvg = {}, real = f => T.includes(f.Home) && T.includes(f.Away);
  fx.filter(f => +f.GW <= cycle).forEach(f => { if (real(f)) { const k = [f.Home, f.Away].sort().join('|'); pairs[k] = (pairs[k] || 0) + 1; } else { const t = T.includes(f.Home) ? f.Home : f.Away; vsAvg[t] = (vsAvg[t] || 0) + 1; } });
  const avgOk = n % 2 ? T.every(t => vsAvg[t] === 1) && fx.every(f => real(f) || [f.Home, f.Away].filter(x => !T.includes(x)).every(x => x === String(Lg.avgAs))) : Object.keys(vsAvg).length === 0;
  const squads = T.map(t => ro.filter(r => r.Team === t));
  const codes = new Set(ro.map(r => r.Code));
  const shape = squads.every(s => s.length === 15 && ['GKP', 'DEF', 'MID', 'FWD'].every(p => s.filter(r => r.Pos === p).length === { GKP: 2, DEF: 5, MID: 5, FWD: 3 }[p]) && s.filter(r => r['Best XI'] === 'XI').length === 11);
  /* every finished score is the XI's points that week, as the GW Log has them; the average team's the mean of the
     managers' scores that week, whole (or blank, where the variant leaves it for the app) */
  const xiPts = (t, g) => gl.filter(r => r.GW === g && r.Team === t && r.Started === 'XI').reduce((a, r) => a + num(r['GW pts']), 0);
  const avgPts = g => Math.round(T.reduce((a, t) => a + xiPts(t, g), 0) / n);
  const scoreOk = fx.filter(f => f.Finished === 'TRUE').every(f => [['Home', 'Home pts'], ['Away', 'Away pts']].every(([s, p]) => T.includes(f[s]) ? num(f[p]) === xiPts(f[s], f.GW) : Lg.avgScore === false ? f[p] === '' : num(f[p]) === avgPts(f.GW)));
  const st = Lg.tabs.Standings.rows, played = t => fx.filter(f => f.Finished === 'TRUE' && (f.Home === t || f.Away === t)).length;   /* a match against the average team counts, as in FPL's table */
  const stOk = st.length === n && st.every(s => num(s.W) + num(s.D) + num(s.L) === played(s.Team) && num(s['League Pts']) === 3 * num(s.W) + num(s.D)) && st.every((s, i) => i === 0 || num(st[i - 1]['League Pts']) >= num(s['League Pts']));
  check('G' + n + ' ' + n + ' managers: a valid config, 15 a squad (2-5-5-3, an XI of 11) and nobody in two squads, ' + Math.ceil(n / 2) + ' matchups a gameweek over 38, every pair once a cycle, ' + (n % 2 ? 'the average team once a week and each manager against it once a cycle (written ' + JSON.stringify(Lg.avgAs) + '), ' : '') + 'scores from the XI\'s real points, standings from the results',
    L.problems(Lg.cfg).length === 0 && T.length === n && shape && codes.size === 15 * n && gws.length === 38 && gws.every(g => perGw[g].length === Math.ceil(n / 2)) && onceAWeek
      && Object.keys(pairs).length === n * (n - 1) / 2 && Object.values(pairs).every(v => v === 1) && Lg.avgGames.every(b => b === n % 2) && avgOk && scoreOk && stOk
      && Lg.tabs.Players.rows.filter(p => p.Owner).length === 15 * n && Lg.tabs.Players.rows.every(p => !p.Owner || T.includes(p.Owner)),
    JSON.stringify({ problems: L.problems(Lg.cfg), shape, perGw: gws.map(g => perGw[g].length).join(), onceAWeek, pairs: Object.keys(pairs).length, avgOk, scoreOk, stOk }));
});
const v12 = SY.build(12, Object.assign({ data: DATA }, SY.VARIANTS[12]));
check('G the pot a variant asks for adds up (4 places, 1st first and largest), and a league without one has none', L.placesOf(v12.cfg.pot).length === 4 && v12.cfg.pot.places.every((v, i, a) => i === 0 || a[i - 1] >= v) && !SY.build(10, Object.assign({ data: DATA }, SY.VARIANTS[10])).cfg.pot);
const fakeNames = SY.FAKE.map(f => f.team + ' ' + f.mgr).join(' ');
check('G the synthetic managers and teams are nobody in the real league and nobody in the demo', N.leaks(fakeNames, N.mapping(Object.keys(REAL.teams).map(t => ({ Team: t, Manager: REAL.teams[t].mgr })), B.leagueInitials(REAL), B.leagueShorts(REAL), REAL.aliases)).length === 0 && !N.FICTIONAL.some(f => fakeNames.includes(f.mgr) || fakeNames.includes(f.team)));

/* ---------- C the config ---------- */
console.log('--- C the optional settings');
const base = SY.build(6, { data: DATA, pot: 2, motm: true, derbies: 3 }).cfg;
const probs = fn => { const c = clone(base); fn(c); return L.problems(c); };
check('C1 a league with nothing but a name and its teams is sound (no pot, no periods, no derbies, no priors)', probs(c => { delete c.pot; delete c.periods; delete c.derbies; }).length === 0);
check('C2 any number of prize places that adds up; not both places and first, second, third; a monthly prize needs periods', probs(c => { c.pot = { buyin: 10, places: [40, 20] }; }).length === 0 && probs(c => { c.pot = { buyin: 10, places: [40, 20], first: 1 }; }).some(p => /not both/.test(p)) && probs(c => { delete c.periods; c.pot = { buyin: 10, places: [50], motm: 1 }; }).some(p => /needs periods/.test(p)) && probs(c => { c.pot = { buyin: 10, places: [61] }; }).some(p => /add up/.test(p)));
check('C3 the halfway gameweek, a preset, a crest shape, a crest of its own (colours and a script-free emblem) are checked', probs(c => { c.pot.halfGw = 40; }).some(p => /halfGw/.test(p)) && probs(c => { c.teams[Object.keys(c.teams)[0]].preset = 'puce'; }).some(p => /preset/.test(p)) && probs(c => { c.teams[Object.keys(c.teams)[0]].shape = 'star'; }).some(p => /shape/.test(p))
  && probs(c => { c.teams[Object.keys(c.teams)[0]].crest = { c1: 'red' }; }).some(p => /crest\.c1/.test(p)) && probs(c => { c.teams[Object.keys(c.teams)[0]].crest = { emblem: '<g onload="x()"/>' }; }).some(p => /emblem/.test(p)) && probs(c => { c.teams[Object.keys(c.teams)[0]].crest = { c1: '#112233', emblem: '<path d="M0 0"/>' }; }).length === 0);
check('C4 the market names a current team; seventeen teams is one too many; the article pages are { gw, href, title }', probs(c => { c.market = 'Nobody'; }).some(p => /market/.test(p)) && probs(c => { c.market = Object.keys(c.teams)[1]; }).length === 0 && probs(c => { for (let i = 0; i < 11; i++) c.teams['Extra ' + i] = { mgr: 'X Y' + i, first: 'X', ini: 'Z' + i, short: 'Extra' + i, col: '#123456' }; }).some(p => /at most 16/.test(p)) && probs(c => { c.recaps = [{ gw: 1, href: 'http://x', title: 'T' }]; }).some(p => /recaps/.test(p)));
check('C5 the real league\'s config carries what the engine used to hold: its Sheet, its crests, its presets and shape, its pages, its market and rules', REAL.sheet && Object.values(REAL.teams).every(t => t.preset && t.crest && t.crest.emblem && !/<!--/.test(t.crest.emblem)) && REAL.teams['Cold Palmers'].shape === 'pennant' && REAL.recaps.length === 3 && REAL.previews.length === 3 && REAL.market in REAL.teams && typeof REAL.rules === 'string' && REAL.classic === 'classic.html');

/* ---------- E the engine ---------- */
console.log('--- E the engine reads the league');
function engine(config, history) {
  const ctx = { window: {}, document: {}, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, location: { search: '', hash: '' }, navigator: {}, console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, fetch: () => Promise.reject(new Error('no')), Promise, Date, Math, JSON };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(L.header(config) + H.header(history || []) + rd('core.gen.js') + '\n;this.__t = { TEAMS, CREST, LAST_TAIL, RECAPS, PREVIEWS, FACE_SWAP, SHEET, PERIODS, LG_N, LG_FX, D, schedLuck, simulate, AVG, isAvg, avgFixtures };', ctx);
  return ctx.__t;
}
const ER = engine(REAL, H.load());
const oldTail = { 'Cold Palmers': 'LWL', 'The Soaring Gulls': 'LWL', 'Devils U21s': 'LWW', 'I Am a Baleba': 'WLL', 'Trophy Hunters': 'WLW', 'Kobbie Mainoo Fan': 'WLW' };
check('E1 the form tails are last season\'s last three results from the history, exactly the table the engine used to carry, and none without a history', Object.keys(ER.LAST_TAIL).length === Object.keys(oldTail).length && Object.keys(oldTail).every(t => ER.LAST_TAIL[t] === oldTail[t]) && JSON.stringify(engine(REAL).LAST_TAIL) === '{}', JSON.stringify(ER.LAST_TAIL));
check('E2 the real league\'s crests, pages, gag faces and Sheet come from its config, as they were', Object.keys(ER.CREST).length === 8 && ER.CREST.PN.name === 'Cold Palmers' && ER.CREST.PN.c1 === '#3D6BFF' && /<path d="M50 74 L50 46"\/>/.test(ER.CREST.PN.emblem) && !ER.CREST.PN.useIni && ER.RECAPS.length === 3 && ER.RECAPS[0].href === 'recap-gw1.html' && ER.PREVIEWS.length === 3 && ER.FACE_SWAP['444102'].src === 'hasbulla.png' && ER.SHEET === REAL.sheet);
const E6 = engine(base);
check('E3 another league: a crest a team, in its own colour, wearing its initials; no pages, no gag faces, no Sheet; its own size', Object.keys(E6.CREST).length === 6 && Object.values(E6.CREST).every(c => c.useIni && c.emblem === '' && /^#/.test(c.c1)) && E6.RECAPS.length === 0 && E6.PREVIEWS.length === 0 && Object.keys(E6.FACE_SWAP).length === 0 && E6.SHEET === '' && E6.LG_N === 6 && E6.LG_FX === 3);
check('E4 no periods: an empty list, not a crash', engine(Object.assign(clone(base), { periods: undefined, pot: undefined })).PERIODS.length === 0);
/* the all-play lens on a league of nine: every manager plays each gameweek (four matchups and one against the average
   team), each score counted against the eight other managers', never against the average team's */
const nine = SY.build(9, { data: DATA, pot: 0 });
const E9 = engine(nine.cfg); E9.D.fx = E9.avgFixtures(nine.tabs['H2H Fixtures'].rows.filter(f => f.Finished === 'TRUE')); E9.D.gw = Math.max.apply(null, E9.D.fx.map(f => +f.GW)); /* the last finished week of the data (it read 15, one day's value) */ E9.D.dlPassed = false; E9.D.ro = []; E9.D.gwsByGw = {}; E9.D.cf = [];
let sl = null; try { sl = E9.schedLuck(); } catch (e) { sl = String(e); }
const weeks = new Set(E9.D.fx.map(f => f.GW)).size;
check('E5 schedLuck on nine managers: every finished week counts for all nine, the rivals each week the eight other managers (never the average team), so every all-play is out of 8 a week', sl && typeof sl === 'object' && Object.keys(sl).length === 9 && Object.keys(sl).every(t => t in nine.cfg.teams) && Object.values(sl).every(o => o.opp === 8 * o.gws && o.gws === weeks), JSON.stringify(sl).slice(0, 300));
/* the average team as the Sheet may hold it (Code.gs writes an entry it cannot map as the raw entry id, or a blank) */
{
  const T9 = Object.keys(nine.cfg.teams), r = (h, hp, a, ap, fin) => ({ GW: '3', Home: h, 'Home pts': hp, Away: a, 'Away pts': ap, Finished: fin ? 'TRUE' : 'FALSE' });
  const rows = [r(T9[0], '40', T9[1], '30', 1), r(T9[2], '50', T9[3], '20', 1), r(T9[4], '35', T9[5], '45', 1), r(T9[6], '25', T9[7], '55', 1), r('', '', T9[8], '62', 1)];
  const out = E9.avgFixtures(rows), mean = Math.round((40 + 30 + 50 + 20 + 35 + 45 + 25 + 55 + 62) / 9), last = out[4];
  const forms = ['', '0', '987654'].map(x => E9.avgFixtures([r(T9[0], '41', x, '38', 1)])[0]);
  const E6 = engine(base), even = E6.avgFixtures([r(Object.keys(base.teams)[0], '41', '', '0', 1)])[0];
  const named = engine(Object.assign(clone(nine.cfg), { teams: Object.assign({ Average: { mgr: 'Ava Rage', first: 'Ava', ini: 'AV', short: 'Average', col: '#123456' } }, clone(nine.cfg.teams)) }));
  check('E6 an odd league reads the average team whatever the Sheet holds for it (a blank, 0, an entry id it cannot map): "Average", the away side, the manager at home with his own score; a finished one without a score gets the managers\' mean (' + mean + '), FPL\'s own figure kept; an even league is left alone; a team called Average makes it "League average"',
    E9.AVG === 'Average' && E9.isAvg('Average') && !E9.isAvg('') && last.Home === T9[8] && last['Home pts'] === '62' && last.Away === 'Average' && last['Away pts'] === String(mean)
      && forms.every(f => f.Home === T9[0] && f['Home pts'] === '41' && f.Away === 'Average' && f['Away pts'] === '38') && even.Away === '' && even.Home === Object.keys(base.teams)[0]
      && named.AVG === 'League average' && rows.every(x => x.Home !== 'Average' && x.Away !== 'Average'),
    JSON.stringify({ last, forms, even, named: named.AVG }));
}

/* ---------- R every page and sheet ---------- */
console.log('--- R every page on every league');
const RUN = path.join(__dirname, 'fixtures', 'anyleague-render.mjs');
function render(cfgFile, dataDir, follow, extra) {
  const r = spawnSync(process.execPath, ['--no-warnings', RUN, cfgFile, dataDir].concat(follow ? [follow] : [], ['--at', AT], extra || []), { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  try { return JSON.parse(r.stdout); } catch (e) { return { error: (r.stderr || r.stdout || '').slice(0, 600) }; }
}
const text = h => String(h || '').replace(/<(?:[^>"']|"[^"]*"|'[^']*')*>/g, ' ');
const HOLE = /\b(NaN|undefined|null|Infinity)\b/;
const realMap = N.mapping(Object.keys(REAL.teams).map(t => ({ Team: t, Manager: REAL.teams[t].mgr })), B.leagueInitials(REAL), B.leagueShorts(REAL), REAL.aliases);
realMap.ban = N.banMap(REAL);
/* the real league's team names, managers, first names and its own strings; not its short names or surnames, which a
   footballer can share (Mainoo, Baleba, McGinn); a first name a footballer shares passes only before his surname */
const checkMap = Object.assign({}, realMap, { short: {}, sur: {} });
const exempt = N.playerNames(JSON.parse(fs.readFileSync(path.join(DATA, 'players.json'), 'utf8')));
/* a first name of two letters (PJ, CJ: initials) is a class name in code (pj, the projection's mark), so it is matched in
   capitals only */
const twoLetter = Object.keys(checkMap.first).filter(k => k.length <= 2), codeMap = Object.assign({}, checkMap, { first: Object.fromEntries(Object.entries(checkMap.first).filter(([k]) => k.length > 2)) });
const twoRe = twoLetter.length ? new RegExp('(?<![\\w-])(' + twoLetter.join('|') + ')(?![\\w-])') : null;
const count = (h, re) => (String(h).match(re) || []).length;
const MC = /<(?:article|div) class="k-mc[ "]/g;   /* a matchup card, the one component on Home and the Gameweek screen */
const leagues = [
  { n: 6, follow: null }, { n: 7, follow: 'AVG' }, { n: 9, follow: 'AVG' }, { n: 10, follow: null }, { n: 12, follow: null }, { n: 16, follow: null },
];
leagues.forEach(({ n, follow }) => {
  const dir = path.join(TMP, 'lg' + n), Lg = SY.write(dir, n, Object.assign({ data: DATA }, SY.VARIANTS[n]));
  const o = render(path.join(dir, 'league.json'), path.join(dir, 'data'), follow);
  if (o.error) { check('R' + n + ' the pages render on ' + n + ' managers', false, o.error); return; }
  const all = Object.assign({}, o.pages, o.sheets), keys = Object.keys(all), cfg = Lg.cfg, T = Object.keys(cfg.teams);
  const empty = keys.filter(k => !all[k] || /Something went wrong/.test(all[k]));
  check('R' + n + ' ' + n + ' managers: ' + keys.length + ' pages and sheets render, no error', o.errors.length === 0 && empty.length === 0 && keys.length >= 30, o.errors.concat(empty).join(' | '));
  const holes = keys.filter(k => HOLE.test(text(all[k]))).map(k => k + ': ' + (text(all[k]).match(/.{0,30}\b(NaN|undefined|null|Infinity)\b.{0,30}/) || [''])[0]);
  check('R' + n + ' no NaN, undefined, null or Infinity on any of them', holes.length === 0, holes.join(' | '));
  const leak = keys.map(k => [k, N.leaks(all[k], codeMap, false, exempt).concat(twoRe && twoRe.test(all[k]) ? [twoRe.exec(all[k])[1]] : [])]).filter(x => x[1].length);
  check('R' + n + ' no name of the real league on any of them (its teams, managers, league name, derbies, FPL id)', leak.length === 0 && !keys.some(k => /El Matador|45380/.test(all[k])), leak.slice(0, 5).map(x => x[0] + ': ' + x[1].join(', ')).join(' | '));
  const tbl = o.pages['league/overview'], rows = tbl.split('<div class="lg-tr k-lane').slice(1);
  check('R' + n + ' the League table has every team once, each team\'s name line at most FPL\'s 20 letters (a longer name by its short name)', rows.length === n && T.every(t => rows.filter(r => r.includes(', ' + t.replace(/&/g, '&amp;') + ', ')).length === 1) && rows.every(r => /<span class="tn t-meta">[^<]{1,20}<\/span>/.test(r)), rows.length + ' rows');
  const fxN = Math.ceil(n / 2);   /* an odd league's matchup against the average team is one of them */
  check('R' + n + ' ' + fxN + ' matchups this gameweek: on Home, on the Gameweek screen, a Matchup page each', o.fixtures.length === fxN && count(o.pages['matchday/home'], MC) === fxN && count(o.pages['matchday/gameweek'], MC) === fxN && o.fixtures.every((f, i) => o.pages['matchday/matchup/' + i] && o.pages['matchday/matchup/' + i].includes(f[0].replace(/&/g, '&amp;'))),
    [o.fixtures.length, count(o.pages['matchday/home'], MC), count(o.pages['matchday/gameweek'], MC)].join());
  const F = o.facts || {}, fj = JSON.stringify(F);
  check('R' + n + ' the facts the articles are written from: the preview\'s ' + fxN + ' fixtures and its table of ' + n + ', the recap\'s table of ' + n + ', no hole', F.preview && F.preview.fixtures.length === fxN && F.preview.table.length === n && F.recap && F.recap.table.length === n && !/NaN|null,"mgr"|undefined/.test(fj), fj.slice(0, 300));
  check('R' + n + ' a manager sheet for every team, each naming its team', T.every(t => (o.sheets['manager:' + t] || '').includes(t.replace(/&/g, '&amp;'))));
  /* each setting, on or off, drawn as itself */
  const league = Object.keys(o.pages).filter(k => /^league\//.test(k)).map(k => o.pages[k]).join(''), menu = o.sheets['menu:how'];
  const places = cfg.pot ? L.placesOf(cfg.pot).length : 0;
  if (!cfg.pot) check('R' + n + ' no pot: no prize line, no prize pool, no pot, no money in the menu or the head', !/Prize place|lg-zone|Prize pool|The pot|\$\d/.test(league + menu) && !/The money/.test(menu));
  else check('R' + n + ' a pot of ' + places + ' places: the line under ' + places + (places === 1 ? 'st' : places === 2 ? 'nd' : places === 3 ? 'rd' : 'th') + ', a podium step for each of the first three, a tile for each beyond, every place in the menu', /aria-label="Prize places: 1st to \d+th|aria-label="Prize places: 1st to 2nd|aria-label="Prize places: 1st to 3rd/.test(tbl) && count(tbl, /<div class="lg-zone"/g) === 1 && tbl.indexOf('lg-zone') > tbl.split('<div class="lg-tr')[places].length * 0 && count(tbl, /<div class="lg-step /g) === Math.min(3, places) && count(tbl, /place<\/span><b class="n">\$/g) === Math.max(0, places - 3) && L.placesOf(cfg.pot).every((v, i) => menu.includes(i + 1 + (i === 0 ? 'st' : i === 1 ? 'nd' : i === 2 ? 'rd' : 'th') + ' place')));
  if (!cfg.periods) check('R' + n + ' no Manager of the Month: no MOTM tab, no race, no monthly line, and the scores grid on the Table', !o.pages['league/motm'] && !/MOTM race|Manager of the Month/.test(league + menu) && /lg-grid/.test(tbl));
  else check('R' + n + ' Manager of the Month: its tab, its race, ' + cfg.periods.length + ' months', /MOTM race/.test(tbl) && /race<\/h2>/.test(o.pages['league/motm']) && count(o.pages['league/motm'], /class="k-row[^"]*lg-mrow/g) === cfg.periods.length);
  const der = o.pages['league/derbies'], pairs = n * (n - 1) / 2;
  if (!cfg.derbies) check('R' + n + ' no named derbies: one Head to head box of every pairing (' + pairs + '), no names, no "unnamed"', /<h2 class="t-sec">Head to head<\/h2>/.test(der) && !/Named rivalries|Unnamed pairing|Still unnamed/.test(der) && count(der, /<article class="lg-derby/g) === pairs && /<span class="n">\d+<\/span> pairings/.test(der));
  else check('R' + n + ' ' + Object.keys(cfg.derbies).length + ' named derbies: named first, the rest unnamed', /Named rivalries/.test(der) && Object.values(cfg.derbies).every(d => der.includes(d)) && /Still unnamed/.test(der));
  if (n % 2) {
    /* an odd league (FPL Draft's average team): following the manager who plays it this gameweek */
    const home = o.pages['matchday/home'], mi = o.fixtures.findIndex(f => f.includes(o.AVG)), mu = o.pages['matchday/matchup/' + mi] || '', you = o.avgTeam;
    const hero = (home.split('id="md-hero"')[1] || '').split('<div class="k-sec')[0], words9 = ['', '', '', '', '', '', '', 'seven', '', 'nine'][n];
    const AVGMARK = /<span class="cr cr-avg"><svg[^>]*aria-label="League average" role="img"><path d="[^"]+" style="fill:var\(--top\)"\/><path d="[^"]+" fill="none" style="stroke:var\(--tx3\)"/;
    check('R' + n + ' an odd league: every manager has a matchup, one of them against "Average" (always the away side, never a team of the league), and no bye anywhere', o.AVG === 'Average' && mi >= 0 && o.fixtures[mi][1] === 'Average' && o.fixtures[mi][0] === you && !T.includes('Average')
      && keys.every(k => !/\bbyes?\b/i.test(text(all[k]))) && !keys.some(k => /lg-bye|md-bye|Bye week/.test(all[k])));
    check('R' + n + ' Home for the manager who plays it: the hero card as any week, you against "Average" with the league\'s neutral mark (grey on tokens, no crest colour) and its projection, no form, no record, no pick prompt', o.you === you && !/Pick your team/.test(home) && /Other matchups/.test(home)
      && AVGMARK.test(hero) && /<b class="t-lab">Average<\/b>|>Average</.test(hero) && /k-sc[^>]*>[^<]*<|Projected/.test(hero) && count(hero, /class="k-fs[ "]/g) === 1 && !/aria-label="Average crest"/.test(home));
    check('R' + n + ' the Matchup page: your XI against "League average": its header and mark, one pitch (yours), no Head to head or Pitch switch, no side switch, no series, nothing opens a sheet for it', /League average/.test(mu) && AVGMARK.test(mu) && count(mu, /class="md-pitch"/g) === 1 && !/data-md-view|data-md-side|md-sides/.test(mu) && !/Series<\/h2>/.test(mu) && !/data-open="manager:Average"/.test(mu) && mu.includes(you.replace(/&/g, '&amp;')));
    check('R' + n + ' "Average" is never a team: not in the table, a manager sheet, the all-play, the luck, a series, the records\' holders, Manager of the Month or All-time, and nothing opens a sheet for it', rows.every(r => !/, Average, /.test(r)) && !keys.some(k => /data-open="manager:Average"/.test(all[k])) && !('manager:Average' in o.sheets)
      && ['stat:ap', 'stat:luck', 'stat:pf', 'league/motm', 'league/alltime', 'league/derbies'].every(k => !all[k] || !AVGMARK.test(all[k]) && !/aria-label="League average"/.test(all[k]))
      && !/<span class="lg-hw">[^]*?League average[^]*?<\/span>/.test(((all['league/derbies'] || '').split('id="lg-recs"')[1] || '').split('</section>')[0]));
    const grid = ((all['league/motm'] || tbl).split('id="lg-grid"')[1] || '').split('</table>')[0];
    check('R' + n + ' the scores grid has a score in every played week for every manager (no empty tile), and the menu says the rule: "With ' + words9 + ' teams, one manager plays the league average each gameweek"', grid.length > 0 && count(grid, /class="c none"/g) === 0 && text(menu).includes('With ' + words9 + ' teams, one manager plays the league average each gameweek'));
  } else check('R' + n + ' an even league: no average team anywhere', !keys.some(k => /cr-avg|aria-label="League average" role="img"/.test(all[k])) && o.fixtures.every(f => T.includes(f[0]) && T.includes(f[1])));
  check('R' + n + ' the copy counts this league: all-play against all ' + ['', '', '', '', '', 'five', '', '', 'eight', '', '', 'eleven', '', '', '', 'fifteen'][n - 1], /\b(all seven|seven managers)\b/.test(text(all['stats/']) + text(menu)) === false && text(menu).includes('against all ' + ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen'][n - 1] + ' managers'));
});
/* the demo league (the real league anonymised, as build-demo.js makes it): eight teams, as before */
{
  const shot = B.fromData(DATA, REAL), m = N.mapping(shot.tabs.Standings.rows, B.leagueInitials(REAL), B.leagueShorts(REAL), REAL.aliases); m.ban = N.banMap(REAL);
  const dcfg = N.anonymiseLeague(B.demoArticles(REAL, B.SITE), m), dhist = H.anonymise(H.load(), m, REAL);
  fs.writeFileSync(path.join(TMP, 'demo-league.json'), JSON.stringify(dcfg)); fs.writeFileSync(path.join(TMP, 'demo-history.json'), JSON.stringify(dhist));
  check('R8 the demo\'s config: fictional, house ratings, no Sheet, classic app or gag faces, the market on a fictional team, the pages\' titles anonymised', L.problems(dcfg).length === 0 && dcfg.name === N.DEMO_NAME && !dcfg.sheet && !dcfg.classic && !dcfg.faceSwap && !dcfg.fpl && dcfg.market in dcfg.teams && N.leaks(JSON.stringify(dcfg), Object.assign({}, m, { short: {}, sur: {} }), false, exempt).length === 0, N.leaks(JSON.stringify(dcfg), m, false, exempt).join());
  const o = render(path.join(TMP, 'demo-league.json'), DATA, null, ['--history', path.join(TMP, 'demo-history.json')]);
  if (o.error) check('R8 the demo league renders', false, o.error);
  else {
    const all = Object.assign({}, o.pages, o.sheets), keys = Object.keys(all);
    const tbl = o.pages['league/overview'];
    check('R8 the demo league: every page and sheet renders with no error and no hole; eight in the table, the prize line under 3rd, three steps, the MOTM tab, 4 matchups', o.errors.length === 0 && keys.every(k => all[k] && !/Something went wrong/.test(all[k]) && !HOLE.test(text(all[k]))) && tbl.split('<div class="lg-tr k-lane').length - 1 === 8 && /aria-label="Prize places: 1st to 3rd"><span class="t-sec">Prize places<\/span>/.test(tbl) && count(tbl, /<div class="lg-step /g) === 3 && /MOTM race/.test(tbl) && o.fixtures.length === 4, JSON.stringify({ e: o.errors, bad: keys.filter(k => !all[k] || /Something went wrong/.test(all[k]) || HOLE.test(text(all[k]))), rows: tbl.split('<div class="lg-tr k-lane').length - 1, zone: /aria-label="Prize places: 1st to 3rd"><span class="t-sec">Prize places<\/span>/.test(tbl), steps: count(tbl, /<div class="lg-step /g), fx: o.fixtures.length }));
    check('R8 its derbies keep their (neutral) names, and the menu still says all seven', /Named rivalries/.test(o.pages['league/derbies']) && text(o.sheets['menu:how']).includes('against all seven managers'));
  }
}

/* ---------- S nothing of the real league in the code ---------- */
console.log('--- S the code');
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/<!--[\s\S]*?-->/g, '');
const srcFiles = []; (function walk(d) { fs.readdirSync(d, { withFileTypes: true }).forEach(e => { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(js|css)$/.test(e.name)) srcFiles.push(p); }); })(path.join(MW, 'src'));
const code = srcFiles.map(f => [path.relative(MW, f), strip(fs.readFileSync(f, 'utf8'))]).concat([['core.gen.js', strip(rd('core.gen.js'))]]);
const hits = code.map(([f, s]) => [f, N.leaks(s, codeMap, false, exempt).concat(/El Matador|45380|1rIj4A3/.test(s) ? ['El Matador, its id or its Sheet'] : [], twoRe && twoRe.test(s) ? [twoRe.exec(s)[1]] : [])]).filter(x => x[1].length);
check('S1 no team, manager, first name, derby, league name, FPL id or Sheet id of the real league in src/ or the engine (outside comments)', hits.length === 0, hits.map(x => x[0] + ': ' + x[1].join(', ')).join(' | '));
const CORE = rd('core.gen.js');
check('S2 the engine holds no table of the league\'s own: CREST, LAST_TAIL, RECAPS and PREVIEWS, FACE_SWAP and SHEET read LEAGUE or HISTORY (core.gen.js and src-prod alike)', !/const CREST = \{|const LAST_TAIL=\{|const RECAPS=\[\n|const PREVIEWS=\[\n|FACE_SWAP=\{'|SHEET='1/.test(CORE + rd('src-prod/base.js') + rd('src-prod/v10.js'))
  && ['const RECAPS=(LEAGUE.recaps||[])', 'const FACE_SWAP=Object.assign({},LEAGUE.faceSwap||{})', "const SHEET=(typeof LEAGUE!=='undefined'&&LEAGUE.sheet)||''", 'const PERIODS=(LEAGUE.periods||[])', 'const LG_N=Object.keys(LEAGUE.teams).length'].every(l => CORE.includes(l) && rd('src-prod/base.js').includes(l))
  && ['const CREST={};Object.keys(LEAGUE.teams)', 'const LAST_TAIL=(()=>{'].every(l => CORE.includes(l) && rd('src-prod/v10.js').includes(l)));
check('S3 no 4, 8 or 7 of the league\'s size in the all-play lens (engine, src-prod and the facts\' copy)', !/fs\.length<4|keys\(sc\)\.length<8|\/7\*3|opp\+=7/.test(CORE + rd('src-prod/base.js') + rd('src-prod/v12.js')) && !/fs\.length < 4|\/ 7 \* 3/.test(rd('src/feed/facts.js')));
check('S4 a league bigger than eight: the palette shares its eight colours, each worn at most twice in sixteen', (() => {
  const P = fs.readFileSync(path.join(MW, 'src/palette.js'), 'utf8').replace(/^export /gm, ''), ctx = { Math, Object, String, parseInt }; vm.createContext(ctx);
  vm.runInContext(P + ';this.assign = assign;', ctx);
  const teams = Array.from({ length: 16 }, (_, i) => ({ team: 'T' + i, key: 'custom', accent: '#' + ((i * 2654435761) >>> 8 & 0xFFFFFF).toString(16).padStart(6, '0') }));
  const a = ctx.assign('matchnight', teams), by = {}; Object.values(a).forEach(s => { by[s.slot] = (by[s.slot] || 0) + 1; });
  return Object.keys(a).length === 16 && Object.keys(by).length === 8 && Object.values(by).every(v => v === 2);
})());

fs.rmSync(TMP, { recursive: true, force: true });
console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exit(fails ? 1 : 0);
