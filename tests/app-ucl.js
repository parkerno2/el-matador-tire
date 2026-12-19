// European Nights, the club draft (wave 17, 15 Dec 2026; the owner's ask: "Build the Champions League club draft as a
// hidden page in the league's app ... and a replay of last season's knockouts so I can see it working now"). Plain Node,
// no network: everything runs on the recorded files in fplgg/tools/matchweek/data/ucl/ (which never change) and on
// fixtures built in ESPN's and Polymarket's real shapes (tests/fixtures/ucl-fixtures.js). Nothing here reads
// site/public/demo/data for a value, so the daily demo refresh cannot move a figure.
//   D  the record: verify.js passes, build.js reproduces the two committed JSON files byte for byte
//   C  the code: the engine is pure (no import, no DOM, no clock, no storage), its config is the brief's, no dash or emoji
//   R  the replay's numbers: the season hands out 266; the clubs the manager worked by hand; all 24 clubs by a second
//      method straight from the raw blocks; the log in words; the sample draft's eight totals; the player rule's
//      figures by a second method from the raw goals and assists
//   A  asOf: the ten stops (only the byes at the draft, the full season at the final, never a point lost on the way)
//   H  hand-made events in ESPN's shape: the second-leg winner trap, a leg won in extra time by the club that lost the
//      tie, a tie and a final settled on penalties (both shootout settings), a match in play, a postponed one, a first
//      leg alone, an unknown round, the same event twice, ids as numbers
//   B  the bracket: two neighbours feed the same tie, at every stop; later rounds open until their fixtures exist
//   T  the draft: the snake, whose turn, a legal pick, undo, complete at 24, the player rule
//   W  chance: the wheel's draw on a fixed source, no modulo bias, the seeded sample order
//   X  the config's arithmetic: both ceilings and the season's total, recomputed when a value changes
//   F  the feeds: ESPN's scoreboard, standings, summary and squad, Polymarket's market, the names matched, no price
//   P  the page, drawn in a vm on the demo's fictional league: the five tabs at every stop, the sheets, the switch of
//      the player rule, the figures a row shows against the log it opens, the crests under each brand.images setting,
//      your own row, the two seasons of the league's app and the one of the demo, the words on every screen
//   Q  the Draft tab: one draw at a time against the engine's draw, the wheel, Redo, the board, the club's sheet and
//      its search, the pick's rules, a whole draft of your own kept on the phone, the two questions that ask first
//   L  this season: the reader on fixtures in ESPN's and Polymarket's shapes (what it asks and when, its time limits,
//      the last good copy, a source that does not answer, a match being played, the summaries, a squad), then the page
//      on it before the league phase ends, with a mock draft, after Matchday 8 and after the real draft
//   K  the night skin: Midnight's tokens whole under the page's scope and the night's own over them, the contrast of a
//      figure on every surface, royal blue for the active state, nothing leaking out of the scope, the lanes, the marks
//   N  hidden and never in the product: registered in one place behind the product flag, linked from nowhere, nothing
//      run when a module loads, and (where esbuild is installed) the bundles themselves: the product's without the
//      club draft, the demo's without the reader of ESPN and Polymarket
//   V  the walks: the one module the gallery and the contrast audit walk the page with, and the screens it reads
//   G  the source's words: no dash, no emoji, the cup's key, the two keys of storage, the three hosts
//   node tests/app-ucl.js
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os'), { spawnSync } = require('child_process');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info !== undefined ? '  ' + String(info).slice(0, 700) : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg', 'tools', 'matchweek'), UCL = path.join(MW, 'data', 'ucl');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const F = require('./fixtures/ucl-fixtures.js');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const bare = s => s.replace(/\/\*[\s\S]*?\*\//g, '');

/* the app's ES modules in a vm, as the other suites load them: imports resolved here, a JSON import read from disk */
function modFn(src) {
  const out = [];
  const s = src.replace(/^import \* as (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2");')
    .replace(/^import \{([^}]+)\} from '([^']+)';?/gm, (m, list, p) => 'const {' + list.replace(/(\w+) as (\w+)/g, '$1: $2') + '} = __req("' + p + '");')
    .replace(/^import (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2").default;')
    .replace(/^export (async function|function|const|let) ([\w$]+)/gm, (m, k, n) => { out.push(n); return k + ' ' + n; })
    .replace(/^export default /gm, 'const __default = ');
  return '(function(__req){' + s + '\nreturn {' + out.map(n => 'get ' + n + '(){return ' + n + '}').join(',') + (/const __default = /.test(s) ? (out.length ? ',' : '') + 'default: __default' : '') + '};})';
}
function loader(ctx, stubs) {
  const mods = {};
  const load = file => {
    if (stubs && stubs[file]) return stubs[file];
    if (mods[file]) return mods[file];
    if (/\.json$/.test(file)) { const j = JSON.parse(fs.readFileSync(path.join(MW, 'src', file), 'utf8')); return (mods[file] = Object.assign({ default: j }, j)); }
    mods[file] = {};   /* a cycle sees the module once it has loaded */
    const dir = path.posix.dirname(file), req = p => load(path.posix.normalize(path.posix.join(dir, p)));
    const m = vm.runInContext(modFn(rd('src/' + file)), ctx, { filename: file })(req);
    Object.defineProperties(mods[file], Object.getOwnPropertyDescriptors(m));
    return mods[file];
  };
  return load;
}
/* the pure modules need nothing but the language */
const PURE = vm.createContext({ Math, JSON, Date, Object, Array, String, Number, Map, Set, parseFloat, parseInt, isNaN, Infinity, NaN });
const pure = loader(PURE);
const E = pure('ucl/engine.js'), FD = pure('ucl/feeds.js'), LIVE_HOSTS = pure('ucl/live.js').HOSTS;
const REC = F.record(), SNAP = F.snapshot();
const S = FD.fromRecord(REC);
const ABBR = {}; REC.clubs.forEach(c => { ABBR[c.id] = c.abbr; });
const ID = {}; REC.clubs.forEach(c => { ID[c.abbr] = c.id; });
const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
const withRules = patch => { const r = JSON.parse(JSON.stringify(E.RULES)); Object.keys(patch).forEach(k => { r[k] = patch[k] && typeof patch[k] === 'object' ? Object.assign({}, r[k], patch[k]) : patch[k]; }); return r; };
const PLAYERS_ON = withRules({ players: { on: true } });
/* eight neutral teams: the engine never knows a manager, it is handed the league's own team list at run time */
const TEAMS8 = ['Team One', 'Team Two', 'Team Three', 'Team Four', 'Team Five', 'Team Six', 'Team Seven', 'Team Eight'];

/* ---------- D the record ---------- */
console.log('--- D the record');
{
  const v = spawnSync(process.execPath, [path.join(UCL, 'verify.js')], { encoding: 'utf8' });
  check('D1 verify.js passes: every line and every block of raw/ against the checksums computed in the page', v.status === 0 && /ALL BLOCKS VERIFIED/.test(v.stdout), (v.stdout + v.stderr).slice(-300));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ucl-build-'));
  const b = spawnSync(process.execPath, [path.join(UCL, 'build.js'), tmp], { encoding: 'utf8' });
  const eq = f => fs.existsSync(path.join(tmp, f)) && fs.readFileSync(path.join(tmp, f)).equals(fs.readFileSync(path.join(UCL, f)));
  check('D2 build.js reproduces the committed 2025-26.json and 2026-27-snapshot.json byte for byte (nobody edited them by hand)', b.status === 0 && eq('2025-26.json') && eq('2026-27-snapshot.json'), (b.stdout + b.stderr).slice(-300));
  check('D3 build.js says the record is consistent with itself (goals equal scores, aggregates equal the legs)', /record is consistent/.test(b.stdout));
  fs.rmSync(tmp, { recursive: true, force: true });
  check('D4 the record: 24 clubs, 45 matches, 168 goals, 111 assists, a table of 36, three league phase scorers a club', REC.clubs.length === 24 && REC.matches.length === 45 && REC.goals.length === 168 && sum(REC.assists, a => a.n) === 111 && REC.table.length === 36 && REC.clubs.every(c => (REC.leaguePhaseScorers[c.id] || []).length === 3));
  check('D5 the snapshot: this season after Matchday 6, 36 clubs in the table and 36 prices', SNAP.matchdaysPlayed === 6 && SNAP.table.length === 36 && SNAP.clubs.length === 36 && SNAP.odds.length === 36 && SNAP.table.every(r => r.gp === 6));
}

/* ---------- C the code ---------- */
console.log('--- C the code');
const ENGINE = rd('src/ucl/engine.js'), FEEDS = rd('src/ucl/feeds.js');
{
  const eb = bare(ENGINE);
  check('C1 the engine imports nothing and touches no DOM, global, clock, chance or storage: the same answer for the same question, in Node as on a phone', !/^\s*import\b/m.test(ENGINE) && !/document\.|window\.|localStorage|fetch\(|Date\.now|new Date\(|Math\.random|crypto\b|navigator|setTimeout/.test(eb));
  const EXPORTS = ['RULES', 'ROUNDS', 'FORMAT', 'SEASON', 'sid', 'ms', 'fromEvents', 'ties', 'score', 'standings', 'lineText', 'playerLines', 'bracket', 'stops', 'firstTie', 'ceilings', 'seasonTotal', 'order', 'each', 'newDraft', 'turn', 'complete', 'legal', 'pick', 'undo', 'uniformInt', 'drawOrder', 'shuffle', 'mulberry32', 'SAMPLE_SEED', 'sampleDraft'];
  check('C2 it exports what its header documents (' + EXPORTS.length + ')', EXPORTS.every(n => new RegExp('^export (function|const) ' + n + '\\b', 'm').test(ENGINE) && E[n] !== undefined), EXPORTS.filter(n => E[n] === undefined).join(' '));
  check('C3 the config is the one the brief gives, value for value: legs 2 and 1; ties 4, 6, 8, 10; the final 2 and 12, a shootout a draw; the bye 4; players off, 2 a goal and 1 an assist; three clubs each on a snake; Polymarket\'s event 659671',
    same(E.RULES, { leg: { win: 2, draw: 1 }, tie: { 'knockout-round-playoffs': 4, 'round-of-16': 6, quarterfinals: 8, semifinals: 10 }, final: { win: 2, cup: 12, shootout: 'draw' }, bye: 4, players: { on: false, goal: 2, assist: 1 }, draft: { clubsEach: 3, order: 'snake' }, odds: { show: true, source: 'polymarket', event: 659671 } }));
  check('C4 the rounds are ESPN\'s slugs in order with 8, 8, 4, 2 and 1 ties; the pool is 24 and the first eight take the bye', same(Array.from(E.ROUNDS).map(r => [r.id, r.ties, r.legs]), [['knockout-round-playoffs', 8, 2], ['round-of-16', 8, 2], ['quarterfinals', 4, 2], ['semifinals', 2, 2], ['final', 1, 1]]) && E.FORMAT.pool === 24 && E.FORMAT.byes === 8);
  check('C5 feeds.js is pure too: it imports the engine alone, no DOM, no fetch, no storage', (FEEDS.match(/^import .*$/gm) || []).join() === "import { sid, FORMAT } from './engine.js';" && !/document\.|window\.|localStorage|fetch\(|Date\.now|new Date\(/.test(bare(FEEDS)));
  /* no value of the config is typed a second time in the scoring code: a changed config changes the answer (X checks the sums) */
  const dbl = E.score(S, { rules: withRules({ leg: { win: 4, draw: 2 } }) }).log, base = E.score(S, {}).log;
  check('C6 the points come from the config handed in: with legs worth double, every leg line doubles and nothing else moves', sum(dbl, e => e.pts) - sum(base, e => e.pts) === sum(base.filter(e => /^leg-/.test(e.kind)), e => e.pts) && sum(dbl.filter(e => !/^leg-/.test(e.kind)), e => e.pts) === sum(base.filter(e => !/^leg-/.test(e.kind)), e => e.pts));
}

/* ---------- R the replay's numbers ---------- */
console.log('--- R the replay\'s numbers');
const FULL = E.score(S, {});
const ptsOf = abbr => FULL.clubs[ID[abbr]].pts;
{
  check('R1 the season hands out 266 points (the sum of the whole log)', sum(FULL.log, e => e.pts) === 266, sum(FULL.log, e => e.pts));
  check('R2 Paris Saint-Germain 55 and Arsenal 38', ptsOf('PSG') === 55 && ptsOf('ARS') === 38, ptsOf('PSG') + ' ' + ptsOf('ARS'));
  check('R3 Juventus 2: they lost the tie and won the second leg 3-2 after extra time', ptsOf('JUV') === 2 && FULL.clubs[ID.JUV].out && same(FULL.clubs[ID.JUV].log.map(e => E.lineText(e) + ' +' + e.pts), ['Play-off second leg, won 3-2 after extra time +2']));
  check('R4 Bayer Leverkusen 8: the 0-0 second leg is a draw, not a win (ESPN\'s winner flag there marks the tie)', ptsOf('B04') === 8 && same(FULL.clubs[ID.B04].log.map(e => E.lineText(e) + ' +' + e.pts), ['Play-off first leg, won 2-0 +2', 'Play-off second leg, drew 0-0 +1', 'Won the tie 2-0 +4', 'Round of 16 first leg, drew 1-1 +1']));
  /* the second method: straight from the raw M and S blocks, with none of the engine's code. A leg is its score; a tie is
     the sum of its two legs' goals, and when that is level the club ESPN flags as advancing; the final is one match */
  const { blocks } = require(path.join(UCL, 'verify.js'));
  const B = blocks(), rows = k => B[k].lines.map(l => l.slice(0, l.lastIndexOf('|')).split('|'));
  const hand = {}, add = (c, n) => { hand[c] = (hand[c] || 0) + n; };
  rows('T').forEach(t => { hand[t[0]] = 0; });
  rows('S').forEach(s => { if (+s[0] <= 8) add(s[1], 4); });
  const TIE = { 'knockout-round-playoffs': 4, 'round-of-16': 6, quarterfinals: 8, semifinals: 10 }, goalsIn = {}, adv = {};
  rows('M').forEach(([id, date, round, leg, home, away, hs, as, hw, aw, hadv, aadv, hagg, aagg, done, status, hso, aso]) => {
    hs = +hs; as = +as;
    if (round === 'final') {
      if (hs !== as) { add(hs > as ? home : away, 2); add(hs > as ? home : away, 12); }
      else { add(home, 1); add(away, 1); add(+hso > +aso ? home : away, 12); }
      return;
    }
    if (hs > as) add(home, 2); else if (as > hs) add(away, 2); else { add(home, 1); add(away, 1); }
    const k = round + '|' + [home, away].sort().join('|'), g = goalsIn[k] = goalsIn[k] || {};
    g[home] = (g[home] || 0) + hs; g[away] = (g[away] || 0) + as;
    if (leg === '2') adv[k] = hadv === '1' ? home : aadv === '1' ? away : '';
  });
  Object.keys(goalsIn).forEach(k => { const [a, b] = Object.keys(goalsIn[k]), ga = goalsIn[k][a], gb = goalsIn[k][b]; add(ga > gb ? a : gb > ga ? b : adv[k], TIE[k.split('|')[0]]); });
  const diff = REC.clubs.filter(c => hand[c.id] !== FULL.clubs[c.id].pts).map(c => c.abbr + ' ' + FULL.clubs[c.id].pts + ' v ' + hand[c.id]);
  check('R5 all 24 clubs equal a second method worked straight from the raw M and S blocks with separate code', diff.length === 0 && Object.keys(hand).length === 24 && sum(Object.keys(hand), c => hand[c]) === 266, diff.join(', '));
  console.log('     the 24 clubs: ' + REC.clubs.map(c => c.abbr + ' ' + FULL.clubs[c.id].pts).join(', '));
  check('R6 a club\'s points are the sum of its log, club by club; every line has its club, kind, points and (the bye aside) its match, tie and date',
    REC.clubs.every(c => sum(FULL.clubs[c.id].log, e => e.pts) === FULL.clubs[c.id].pts) && FULL.log.every(e => e.club && e.pts > 0 && ['bye', 'leg-won', 'leg-drawn', 'tie-won', 'final-won', 'cup'].includes(e.kind) && (e.kind === 'bye' || (e.match && e.tie && e.date))));
  check('R7 the eight byes are the table\'s first eight, 4 each, and nobody else\'s', same(FULL.log.filter(e => e.kind === 'bye').map(e => e.club).sort(), REC.table.filter(t => t.rank <= 8).map(t => t.id).sort()) && FULL.log.filter(e => e.kind === 'bye').every(e => e.pts === 4));
  check('R8 the log in words, as the manager\'s sheet prints it (Paris Saint-Germain, play-offs to the cup)', same(FULL.clubs[ID.PSG].log.map(e => E.lineText(e) + ' +' + e.pts), [
    'Play-off first leg, won 3-2 +2', 'Play-off second leg, drew 2-2 +1', 'Won the tie 5-4 +4', 'Round of 16 first leg, won 5-2 +2', 'Round of 16 second leg, won 3-0 +2', 'Won the tie 8-2 +6',
    'Quarter-final first leg, won 2-0 +2', 'Quarter-final second leg, won 2-0 +2', 'Won the tie 4-0 +8', 'Semi-final first leg, won 5-4 +2', 'Semi-final second leg, drew 1-1 +1', 'Won the tie 6-5 +10',
    'The final, drew 1-1 +1', 'Won the cup on penalties, 4-3 +12']), FULL.clubs[ID.PSG].log.map(e => E.lineText(e)).join(' | '));
  check('R9 Arsenal\'s log starts with the bye and ends with the final\'s draw; the champion alone is still in', E.lineText(FULL.clubs[ID.ARS].log[0]) === 'Top eight bye' && E.lineText(FULL.clubs[ID.ARS].log.slice(-1)[0]) === 'The final, drew 1-1' && FULL.clubs[ID.PSG].champion && REC.clubs.filter(c => !FULL.clubs[c.id].out).map(c => c.abbr).join() === 'PSG');

  /* the sample draft: whoever the eight teams are, the manager drawn k-th takes the clubs ranked k, 17 - k and 16 + k */
  const D = E.sampleDraft(S, TEAMS8), ST = E.standings(S, D, {}), row = t => ST.rows.filter(r => r.team === t)[0];
  check('R10 the sample draft\'s eight totals in pick order: 48, 34, 39, 16, 25, 59, 23, 22', same(D.teams.map(t => row(t).pts), [48, 34, 39, 16, 25, 59, 23, 22]), D.teams.map(t => row(t).pts).join(', '));
  check('R11 it is a whole draft: 24 picks, every club owned once, three each, on the snake, each club with its league phase top scorer', D.picks.length === 24 && new Set(D.picks.map(p => p.club)).size === 24 && D.teams.every(t => row(t).of === 3) && E.complete(D) && D.sample === true
    && D.picks.every((p, k) => S.clubs.filter(c => c.id === p.club)[0].rank === k + 1 && p.team === D.teams[E.order(8, 3, 'snake')[k]] && p.player.id === REC.leaguePhaseScorers[p.club][0].id && p.player.name === REC.leaguePhaseScorers[p.club][0].name));
  check('R12 its order is drawn from the teams sorted by name with the fixed seed: the same whatever order the league lists them in, a different one for other teams', same(E.sampleDraft(S, TEAMS8.slice().reverse()).teams, D.teams) && D.teams.slice().sort().join() === TEAMS8.slice().sort().join() && E.SAMPLE_SEED === 20260530 && /export const SAMPLE_SEED = 20260530;/.test(ENGINE));
  check('R13 a row\'s total is the sum of its own log, and the eight rows share the season\'s 266', ST.rows.every(r => sum(r.log, e => e.pts) === r.pts && r.pts === r.club + r.player && r.player === 0) && sum(ST.rows, r => r.pts) === 266 && ST.rows.every((r, i) => !i || ST.rows[i - 1].pts >= r.pts) && ST.rows[0].pos === 1);

  /* the player rule, by a second method from the raw goals (G), assists (X) and league phase scorers (K) */
  const G = rows('G'), X = rows('X'), K = rows('K'), top = {}; K.forEach(k => { if (k[1] === '1') top[k[0]] = k[2]; });
  const handP = {}; REC.clubs.forEach(c => { handP[c.id] = 0; });
  G.forEach(([ev, min, club, player, kind]) => { if (kind !== 'o' && top[club] === player) handP[club] += 2; });
  X.forEach(([ev, club, player, n]) => { if (top[club] === player) handP[club] += +n; });
  const ON = E.standings(S, D, { rules: PLAYERS_ON }), onClub = ON.score.clubs;
  const pd = REC.clubs.filter(c => onClub[c.id].player !== handP[c.id]).map(c => c.abbr + ' ' + onClub[c.id].player + ' v ' + handP[c.id]);
  check('R14 with the player rule on, each club\'s player points equal a second method from the raw goals and assists (2 a goal, a penalty included, 1 an assist, an own goal nothing)', pd.length === 0 && sum(REC.clubs, c => handP[c.id]) > 0, pd.join(', '));
  check('R15 the rule adds to a manager and takes nothing away: the club points are unchanged, the total is clubs plus players', ON.rows.every(r => r.club === row(r.team).pts && r.pts === r.club + r.player && sum(r.log, e => e.pts) === r.pts) && sum(ON.rows, r => r.club) === 266);
  console.log('     the sample draft in pick order, clubs only: ' + D.teams.map(t => row(t).pts).join(', '));
  console.log('     and with the player rule on: ' + D.teams.map(t => { const r = ON.rows.filter(x => x.team === t)[0]; return r.pts + ' (' + r.club + ' + ' + r.player + ')'; }).join(', '));
  console.log('     player points by club: ' + REC.clubs.filter(c => handP[c.id]).map(c => c.abbr + ' ' + REC.players[top[c.id]] + ' ' + handP[c.id]).join(', '));
  /* the one own goal of the record never scores for anyone, even when its scorer is the picked player */
  const og = REC.goals.filter(g => g.kind === 'own goal')[0];
  const ogOnly = E.score(S, { rules: PLAYERS_ON, players: { [og.team]: og.player } });
  check('R16 an own goal never counts: the record\'s one, picked as its club\'s player, earns nothing', !!og && ogOnly.clubs[og.team].player === sum(REC.goals.filter(g => g.team === og.team && g.player === og.player && g.kind !== 'own goal'), () => 2) + sum(REC.assists.filter(a => a.team === og.team && a.player === og.player), a => a.n));
  check('R17 a player scores only for the club he was picked with: the same player named under another club earns nothing there', (() => { const p = D.picks[10], other = D.picks[0].club; return E.score(S, { rules: PLAYERS_ON, players: { [other]: p.player.id } }).clubs[other].player === 0; })());
  check('R18 a player\'s lines read a match and a kind at a time', (() => { const p = D.picks.filter(x => onClub[x.club].player > 0)[0], L = E.playerLines(onClub[p.club].log); return L.length > 0 && L.every(l => /^(Play-off|Round of 16|Quarter-final|Semi-final)( first| second) leg, \d+ (goals?|assists?)$|^The final, \d+ (goals?|assists?)$/.test(l.text)) && sum(L, l => l.pts) === onClub[p.club].player; })());
}

/* ---------- A asOf: the ten stops ---------- */
console.log('--- A asOf: the ten stops');
const STOPS = E.stops(S);
{
  check('A1 ten stops, named as the stepper names them', same(STOPS.map(s => s.name), ['The draft', 'Play-off first legs', 'Play-off second legs', 'Round of 16 first legs', 'Round of 16 second legs', 'Quarter-final first legs', 'Quarter-final second legs', 'Semi-final first legs', 'Semi-final second legs', 'The final']));
  check('A2 each stop holds its own matches: 8, 8, 8, 8, 4, 4, 2, 2 and the final; 45 in all, each once', same(STOPS.map(s => s.matches.length), [0, 8, 8, 8, 8, 4, 4, 2, 2, 1]) && new Set([].concat(...STOPS.map(s => s.matches.map(m => m.id)))).size === 45);
  const at = STOPS.map(s => E.score(S, { asOf: s.asOf })), tot = at.map(x => sum(x.log, e => e.pts));
  check('A3 at the draft only the byes exist: eight clubs on 4, sixteen on nothing', tot[0] === 32 && at[0].log.length === 8 && at[0].log.every(e => e.kind === 'bye' && e.pts === 4) && REC.clubs.filter(c => at[0].clubs[c.id].pts === 4).length === 8 && REC.clubs.filter(c => at[0].clubs[c.id].pts === 0).length === 16);
  check('A4 at the last stop the totals are the full season\'s, club for club', tot[9] === 266 && REC.clubs.every(c => at[9].clubs[c.id].pts === FULL.clubs[c.id].pts));
  check('A5 the season\'s points by stop: 32, 48, 96, 112, 176, 184, 224, 228, 252, 266 (a stop adds its legs, and a second leg its ties)', same(tot, [32, 48, 96, 112, 176, 184, 224, 228, 252, 266]), tot.join(', '));
  check('A6 no club ever loses a point from one stop to the next, and each stop\'s log is the start of the next one\'s', STOPS.every((s, i) => !i || (REC.clubs.every(c => at[i].clubs[c.id].pts >= at[i - 1].clubs[c.id].pts) && at[i - 1].log.every(e => at[i].log.some(x => x.club === e.club && x.kind === e.kind && x.match === e.match && x.pts === e.pts)))));
  check('A7 the clubs still in: 24, 24, 16, 16, 8, 8, 4, 4, 2 and the champion', same(at.map(x => REC.clubs.filter(c => !x.clubs[c.id].out).length), [24, 24, 16, 16, 8, 8, 4, 4, 2, 1]));
  check('A8 a tie exists once its first leg is played and is won only when its second is: after the play-off first legs, eight ties with a score and no winner', (() => { const t = E.ties(S, STOPS[1].asOf).filter(x => x.round === 'knockout-round-playoffs'); return t.length === 8 && t.every(x => x.agg && !x.done && !x.winner && x.played[0] && !x.played[1]); })());
  check('A9 the cut-off takes a number, a Date or an ISO string, and none means the whole season', sum(E.score(S, { asOf: new Date(STOPS[4].asOf) }).log, e => e.pts) === 176 && sum(E.score(S, { asOf: new Date(STOPS[4].asOf).toISOString() }).log, e => e.pts) === 176 && sum(E.score(S, { asOf: null }).log, e => e.pts) === 266 && sum(E.score(S, { asOf: '' }).log, e => e.pts) === 266);
  const D = E.sampleDraft(S, TEAMS8), per = STOPS.map(s => E.standings(S, D, { asOf: s.asOf, rules: PLAYERS_ON }));
  check('A10 the managers\' table answers for any stop too: at the draft the eight share the 32 points of the byes with no player point, and nobody\'s total ever falls', sum(per[0].rows, r => r.pts) === 32 && per[0].rows.every(r => r.player === 0 && r.alive === 3) && STOPS.every((s, i) => !i || per[i].rows.every(r => r.pts >= per[i - 1].rows.filter(x => x.team === r.team)[0].pts)));
}

/* ---------- H hand-made events in ESPN's shape ---------- */
console.log('--- H hand-made events');
const club = (id, abbr) => ({ id, abbr, short: abbr, name: abbr + ' FC', color: '112233', alt: 'ffffff', rank: 20, bye: false });
const C = { a: club('901', 'AAA'), b: club('902', 'BBB'), c: club('903', 'CCC'), d: club('904', 'DDD'), e: club('905', 'EEE'), f: club('906', 'FFF'), g: club('907', 'GGG'), h: club('908', 'HHH') };
const seasonOf = events => { const x = E.fromEvents(events); return { clubs: Object.values(C), matches: x.matches, goals: x.goals, assists: [], scorers: {}, players: x.players, start: '' }; };
const ev = o => F.event(Object.assign({ slug: 'knockout-round-playoffs', year: 2027, status: 'FULL_TIME' }, o));
const text = (sc, id) => sc.clubs[id].log.map(e => E.lineText(e) + ' +' + e.pts);
{
  /* the trap: AAA win 2-0 away, then draw 0-0 at home, and ESPN's winner flag on the second leg is AAA's (the tie's) */
  const trap = seasonOf([ev({ id: 1, date: '2027-02-16T20:00Z', leg: 1, home: C.b, away: C.a, score: [0, 2], winner: 'away' }),
    ev({ id: 2, date: '2027-02-23T20:00Z', leg: 2, home: C.a, away: C.b, score: [0, 0], winner: 'home', advance: 'home', aggregate: [2, 0], seriesDone: true, note: '2nd Leg - AAA FC advance 2-0 on aggregate' })]);
  const st = E.score(trap, {});
  check('H1 the second-leg winner trap: a 0-0 second leg flagged as won is a draw for both clubs, and the tie goes to the aggregate', same(text(st, '901'), ['Play-off first leg, won 2-0 +2', 'Play-off second leg, drew 0-0 +1', 'Won the tie 2-0 +4']) && same(text(st, '902'), ['Play-off second leg, drew 0-0 +1']) && st.clubs['902'].out && !st.clubs['901'].out);
  check('H2 the same answer with the flags the other way round or missing: nothing reads a leg from a flag', ['away', null].every(w => { const s2 = seasonOf([ev({ id: 1, date: '2027-02-16T20:00Z', leg: 1, home: C.b, away: C.a, score: [0, 2], winner: w }), ev({ id: 2, date: '2027-02-23T20:00Z', leg: 2, home: C.a, away: C.b, score: [0, 0], winner: w === 'away' ? 'away' : null })]); const x = E.score(s2, {}); return x.clubs['901'].pts === 7 && x.clubs['902'].pts === 1; }));
  /* a leg won in extra time by the club that lost the tie: CCC win 5-2, DDD win the second leg 3-2 after extra time, CCC go through 7-5 */
  const aet = seasonOf([ev({ id: 3, date: '2027-02-16T20:00Z', leg: 1, home: C.c, away: C.d, score: [5, 2], winner: 'home' }),
    ev({ id: 4, date: '2027-02-23T20:00Z', leg: 2, home: C.d, away: C.c, score: [3, 2], status: 'FINAL_AET', winner: 'away', advance: 'away', aggregate: [5, 7], seriesDone: true })]);
  const sa = E.score(aet, {});
  check('H3 a leg won in extra time by the club that lost the tie: the leg is theirs (the score includes extra time), the tie is not', same(text(sa, '904'), ['Play-off second leg, won 3-2 after extra time +2']) && same(text(sa, '903'), ['Play-off first leg, won 5-2 +2', 'Won the tie 7-5 +4']) && sa.clubs['904'].out);
  /* penalties: EEE win 1-0, FFF win 1-0 back, level at 1-1, EEE go through 4-3 on penalties with ESPN's winner flag on them */
  const legs = extra => [ev({ id: 5, date: '2027-02-16T20:00Z', leg: 1, home: C.e, away: C.f, score: [1, 0], winner: 'home' }),
    ev(Object.assign({ id: 6, date: '2027-02-23T20:00Z', leg: 2, home: C.f, away: C.e, score: [1, 0], status: 'FINAL_PEN', aggregate: [1, 1], seriesDone: true }, extra))];
  const pen = E.score(seasonOf(legs({ winner: 'away', advance: 'away', shootout: [3, 4] })), {});
  check('H4 a tie settled on penalties: level on aggregate, ESPN\'s advance flag decides; both legs keep their points (the shootout is never a leg\'s score)', same(text(pen, '905'), ['Play-off first leg, won 1-0 +2', 'Won the tie on penalties, 4-3 +4']) && same(text(pen, '906'), ['Play-off second leg, won 1-0 after extra time +2']) && pen.clubs['906'].out && pen.ties[0].by === 'penalties' && same(pen.ties[0].agg, [1, 1]) && same(pen.ties[0].pens, [4, 3]));
  const noAdv = legs({ winner: 'away', shootout: [3, 4] }); delete noAdv[1].competitions[0].competitors[0].advance; delete noAdv[1].competitions[0].competitors[1].advance; noAdv[1].competitions[0].series = { completed: true, competitors: [{ id: 906, winner: false, aggregateScore: 1 }, { id: 905, winner: true, aggregateScore: 1 }] };
  const noFlag = legs({ shootout: [3, 4] });
  check('H5 without an advance flag the series\' winner decides, and without either the shootout\'s own score', E.score(seasonOf(noAdv), {}).ties[0].winner === '905' && E.score(seasonOf(noFlag), {}).ties[0].winner === '905' && E.ties(seasonOf(legs({})))[0].winner === '' && E.ties(seasonOf(legs({})))[0].done);
  check('H6 a level tie nobody is yet named the winner of hands out its legs and no bonus', sum(E.score(seasonOf(legs({})), {}).log, e => e.pts) === 4);
  /* the final on penalties, both settings; GGG picked a player who scored in the match and in the shootout */
  const fin = (score, extra) => seasonOf([ev(Object.assign({ id: 7, date: '2027-06-05T19:00Z', slug: 'final', home: C.g, away: C.h, score,
    goals: [{ clock: "30'", team: '907', player: '71', name: 'Player Seven' }, { clock: "80'", team: '908', player: '81', name: 'Player Eight', kind: 'penalty' }].slice(0, score[0] + score[1]),
    kicks: [{ clock: "120'", team: '907', player: '71', name: 'Player Seven' }, { clock: "120'", team: '908', player: '81', name: 'Player Eight' }] }, extra))]);
  const drawn = fin([1, 1], { status: 'FINAL_PEN', winner: 'home', shootout: [4, 3] });
  const fd = E.score(drawn, {}), fw = E.score(drawn, { rules: withRules({ final: { shootout: 'win' } }) });
  check('H7 the final on penalties, shootout a draw: both clubs take the draw and the shootout\'s winner the 12', same(text(fd, '907'), ['The final, drew 1-1 +1', 'Won the cup on penalties, 4-3 +12']) && same(text(fd, '908'), ['The final, drew 1-1 +1']) && fd.clubs['907'].champion && fd.clubs['908'].out);
  check('H8 the same final, shootout a win: the shootout\'s winner takes the final\'s 2 and the 12, the loser nothing', same(text(fw, '907'), ['The final, won on penalties, 4-3 +2', 'Won the cup on penalties, 4-3 +12']) && same(text(fw, '908'), []) && sum(fw.log, e => e.pts) === sum(fd.log, e => e.pts));
  const won = E.score(fin([1, 0], { winner: 'home' }), {});
  check('H9 a final won in normal time: 2 for the match and the 12', same(text(won, '907'), ['The final, won 1-0 +2', 'Won the cup +12']) && won.clubs['908'].pts === 0);
  check('H10 a final\'s winner with no shootout score on it comes from ESPN\'s winner flag (there it is the match\'s own)', E.ties(fin([1, 1], { status: 'FINAL_PEN', winner: 'away' }))[0].winner === '908');
  const fp = E.score(drawn, { rules: PLAYERS_ON, players: { 907: 71, 908: '81' } });
  check('H11 shootout kicks never count for a player: one goal each in the match (a penalty in play is a goal), nothing for the kicks', fp.clubs['907'].player === 2 && fp.clubs['908'].player === 2 && drawn.goals.length === 2);
  /* a match in play and a postponed one */
  const live = seasonOf([ev({ id: 8, date: '2027-02-16T20:00Z', leg: 1, home: C.a, away: C.b, score: [2, 1], status: 'SECOND_HALF', clock: "62'" }), ev({ id: 9, date: '2027-02-16T20:00Z', leg: 1, home: C.c, away: C.d, status: 'POSTPONED' })]);
  check('H12 a match in play and a postponed one give nothing yet; the live one keeps its score and its minute to show', E.score(live, {}).log.length === 0 && same(live.matches.map(m => [m.state, m.completed, m.clock, m.score && m.score.join('-')]), [['in', false, "62'", '2-1'], ['post', false, "90'", '0-0']]) && E.ties(live).every(t => !t.done && !t.agg));
  /* a first leg alone */
  const one = seasonOf([ev({ id: 10, date: '2027-02-16T20:00Z', leg: 1, home: C.a, away: C.b, score: [1, 1] })]);
  check('H13 a first leg alone: its points, a tie with a score and no winner, nobody out', sum(E.score(one, {}).log, e => e.pts) === 2 && E.ties(one).length === 1 && !E.ties(one)[0].done && same(E.ties(one)[0].agg, [1, 1]) && Object.values(E.score(one, {}).clubs).every(c => !c.out));
  /* an unknown round, a league phase match, the same event twice */
  const odd = E.fromEvents([ev({ id: 11, date: '2027-02-16T20:00Z', slug: 'third-place', home: C.a, away: C.b, score: [1, 0] }), ev({ id: 12, date: '2027-01-27T20:00Z', slug: 'league-phase', home: C.a, away: C.b, score: [1, 0] }), null, {}, { id: 13, competitions: [] }]);
  check('H14 an event of a round this file does not know is left out and counted; a league phase match is a fixture, never a knockout match; a broken event is skipped', odd.matches.length === 0 && odd.unknown === 1 && odd.fixtures.length === 1 && odd.fixtures[0].id === '12');
  const twice = E.fromEvents([ev({ id: 14, date: '2027-02-16T20:00Z', leg: 1, home: C.a, away: C.b, score: [1, 0], status: 'FIRST_HALF', goals: [{ clock: "9'", team: '901', player: '11', name: 'Player One' }] }),
    ev({ id: 14, date: '2027-02-16T20:00Z', leg: 1, home: C.a, away: C.b, score: [2, 1], goals: [{ clock: "9'", team: '901', player: '11', name: 'Player One' }, { clock: "50'", team: '902', player: '21', name: 'Player Two' }, { clock: "88'", team: '901', player: '11', name: 'Player One' }] })]);
  check('H15 the same event twice (the year\'s answer and today\'s) is one match, the later read; its goals are not doubled', twice.matches.length === 1 && same(twice.matches[0].score, [2, 1]) && twice.matches[0].completed && twice.goals.length === 3);
  /* ids as numbers: the whole recorded season through ESPN's shape, once with string ids and once with numbers */
  const viaStr = E.fromEvents(F.scoreboard(REC).events), viaNum = E.fromEvents(F.scoreboard(REC, { numeric: true }).events);
  const live1 = m => Object.assign({}, S, { matches: m.matches, goals: m.goals });
  check('H16 the recorded season read through ESPN\'s scoreboard shape gives the record\'s matches, flags and goals exactly', same(viaStr.matches.map(m => [m.id, m.date, m.round, m.leg, m.home, m.away, m.score, m.status, m.shootout, m.adv, m.win]).sort(), S.matches.map(m => [m.id, m.date, m.round, m.leg, m.home, m.away, m.score, m.status, m.shootout, m.adv, m.win]).sort()) && same(viaStr.goals.map(g => [g.match, g.clock, g.team, g.player, g.kind]).sort(), S.goals.map(g => [g.match, g.clock, g.team, g.player, g.kind]).sort()) && viaStr.unknown === 0);
  check('H17 and the same 24 totals, with ids as strings and with ids as numbers', [viaStr, viaNum].every(v => { const x = E.score(live1(v), {}); return REC.clubs.every(c => x.clubs[c.id].pts === FULL.clubs[c.id].pts) && sum(x.log, e => e.pts) === 266; }) && viaNum.matches.every(m => typeof m.id === 'string' && typeof m.home === 'string'));
  check('H18 a second leg\'s series winner is kept as a club id; a first leg carries none', viaStr.matches.filter(m => m.leg === 2).every(m => m.series === m.adv && m.series) && viaStr.matches.filter(m => m.leg === 1).every(m => m.series === ''));
  check('H19 a match before kick-off has no score to show and gives nothing', (() => { const x = E.fromEvents([ev({ id: 15, date: '2027-02-16T20:00Z', leg: 1, home: C.a, away: C.b, status: 'SCHEDULED' })]); return x.matches[0].score === null && x.matches[0].state === 'pre' && E.score(seasonOf([ev({ id: 15, date: '2027-02-16T20:00Z', leg: 1, home: C.a, away: C.b, status: 'SCHEDULED' })]), {}).log.length === 0; })());
}

/* ---------- B the bracket ---------- */
console.log('--- B the bracket');
{
  const B = E.bracket(S), R = B.rounds;
  check('B1 five rounds of 8, 8, 4, 2 and 1 places, every one filled once the season is over', same(R.map(r => [r.tab, r.size, r.ties.filter(Boolean).length, r.known]), [['Play-offs', 8, 8, true], ['Last 16', 8, 8, true], ['Quarters', 4, 4, true], ['Semis', 2, 2, true], ['Final', 1, 1, true]]));
  const feeds = (rounds) => rounds.every((r, i) => i === rounds.length - 1 || !rounds[i + 1].known || r.ties.every((t, j) => { if (!t || !t.winner) return true; const two = r.size >= 2 * rounds[i + 1].size, next = rounds[i + 1].ties[two ? Math.floor(j / 2) : j]; return !next || next.a === t.winner || next.b === t.winner; }));
  check('B2 two neighbours feed the same tie: every winner sits in the tie its place leads to (play-offs one to one, then two to one)', feeds(R));
  check('B3 worked out from who met whom: the two ties above the final\'s two clubs, the four above theirs, in order', R[3].ties.map(t => t.winner).join() === [R[4].ties[0].a, R[4].ties[0].b].join() && R[2].ties.map(t => t.winner).join() === [R[3].ties[0].a, R[3].ties[0].b, R[3].ties[1].a, R[3].ties[1].b].join());
  check('B4 the top eight sit in the Last 16, one a tie, each against a play-off winner', R[1].ties.every(t => [t.a, t.b].filter(c => S.clubs.filter(x => x.id === c)[0].bye).length === 1) && R[0].ties.every(t => [t.a, t.b].every(c => !S.clubs.filter(x => x.id === c)[0].bye)));
  const known = STOPS.map(s => E.bracket(S, s.asOf).rounds.map(r => (r.known ? 1 : 0)).join(''));
  check('B5 a later round is open until its fixtures exist: at the draft the play-offs alone, the next round once the one before is settled', same(known, ['10000', '10000', '11000', '11000', '11100', '11100', '11110', '11110', '11111', '11111']), known.join(' '));
  check('B6 at every stop the neighbours still feed the same tie, and an open round is all open places', STOPS.every(s => { const r = E.bracket(S, s.asOf).rounds; return feeds(r) && r.every(x => x.known || x.ties.every(t => t === null)) && r.every(x => x.ties.length === x.size); }));
  check('B7 the order of a round does not jump about as the season goes on: the play-offs sit where the Last 16 puts them from the moment it is known', STOPS.slice(2).every(s => same(E.bracket(S, s.asOf).rounds[0].ties.map(t => t.key), E.bracket(S, STOPS[2].asOf).rounds[0].ties.map(t => t.key))));
  check('B8 the round to open on: the first one still being played (the play-offs at the draft, the final at the end)', same(STOPS.map(s => E.bracket(S, s.asOf).at), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]), STOPS.map(s => E.bracket(S, s.asOf).at).join());
  check('B9 a club\'s first tie when it is known: a play-off club its play-off, a top eight club its Last 16 tie once that is drawn', E.firstTie(S, ID.PSG, STOPS[0].asOf).opp === ID.MON && E.firstTie(S, ID.PSG, STOPS[0].asOf).round === 'knockout-round-playoffs' && E.firstTie(S, ID.ARS, STOPS[0].asOf) === null && E.firstTie(S, ID.ARS, STOPS[2].asOf).opp === ID.B04 && E.firstTie(S, ID.ARS).round === 'round-of-16');
  check('B10 no fixtures at all: five open rounds and nothing to throw', (() => { const r = E.bracket({ clubs: S.clubs, matches: [] }).rounds; return r.length === 5 && r.every(x => !x.known && x.ties.every(t => t === null)); })());
}

/* ---------- T the draft ---------- */
console.log('--- T the draft');
{
  check('T1 the snake: three rounds of eight turn round at each end', same(E.order(8, 3, 'snake'), [0, 1, 2, 3, 4, 5, 6, 7, 7, 6, 5, 4, 3, 2, 1, 0, 0, 1, 2, 3, 4, 5, 6, 7]) && same(E.order(3, 2, 'linear'), [0, 1, 2, 0, 1, 2]) && E.order(0, 3, 'snake').length === 0);
  const pool = S.clubs.map(c => c.id);
  let d = E.newDraft(pool.map(Number), TEAMS8);
  check('T2 a new draft: the pool as string ids, nobody picked, the first manager on the clock for pick 1 of 24', d.pool.every(x => typeof x === 'string') && d.picks.length === 0 && same(E.turn(d), { n: 1, of: 24, round: 1, team: 'Team One' }) && !E.complete(d));
  check('T3 a pick is legal when it is that manager\'s turn, the club is in the pool and the club is free', E.legal(d, { team: 'Team One', club: pool[0] }) === '' && E.legal(d, { team: 'Team Two', club: pool[0] }) === 'turn' && E.legal(d, { team: 'Team One', club: '999999' }) === 'pool' && E.legal(d, null) === 'turn');
  const p1 = E.pick(d, { team: 'Team One', club: +pool[0] });
  check('T4 a legal pick goes on the end (a club id as a number is the same club) and the draft handed in is not changed', p1.ok && p1.draft.picks.length === 1 && p1.draft.picks[0].club === pool[0] && p1.draft.picks[0].player === null && d.picks.length === 0 && same(E.turn(p1.draft), { n: 2, of: 24, round: 1, team: 'Team Two' }));
  check('T5 a taken club is refused, and the draft comes back as it was', (() => { const r = E.pick(p1.draft, { team: 'Team Two', club: pool[0] }); return !r.ok && r.why === 'taken' && r.draft === p1.draft; })());
  check('T6 undo takes the last pick back and nothing more; undo on an empty draft changes nothing', E.undo(p1.draft).picks.length === 0 && same(E.turn(E.undo(p1.draft)), E.turn(d)) && E.undo(d) === d);
  let full = d; const seq = [];
  for (let k = 0; k < 24; k++) { const t = E.turn(full); seq.push(t.team + ':' + t.round); full = E.pick(full, { team: t.team, club: pool[k] }).draft; }
  check('T7 complete at 24: every manager three clubs, the eighth picks twice in a row at the turn, then nobody is on the clock and nothing more is legal', E.complete(full) && E.turn(full) === null && full.picks.length === 24 && TEAMS8.every(t => full.picks.filter(p => p.team === t).length === 3) && seq[7] === 'Team Eight:1' && seq[8] === 'Team Eight:2' && seq[15] === 'Team One:2' && seq[16] === 'Team One:3' && E.legal(full, { team: 'Team One', club: pool[0] }) === 'done');
  const sq = { [pool[0]]: [{ id: '1001', name: 'Player A' }, { id: 1002, name: 'Player B' }] };
  check('T8 with the player rule on a pick needs a player, and one of that club where its squad is known', E.legal(d, { team: 'Team One', club: pool[0] }, { rules: PLAYERS_ON }) === 'player' && E.legal(d, { team: 'Team One', club: pool[0], player: { id: '', name: '' } }, { rules: PLAYERS_ON }) === 'player'
    && E.legal(d, { team: 'Team One', club: pool[0], player: { id: '7777', name: 'Someone Else' } }, { rules: PLAYERS_ON, squads: sq }) === 'squad' && E.legal(d, { team: 'Team One', club: pool[0], player: { id: 1002, name: 'Player B' } }, { rules: PLAYERS_ON, squads: sq }) === ''
    && E.legal(d, { team: 'Team One', club: pool[1], player: { id: '5', name: 'Player C' } }, { rules: PLAYERS_ON, squads: sq }) === '');
  check('T9 the pick keeps the player\'s id and name with the club', same(E.pick(d, { team: 'Team One', club: pool[0], player: { id: 1002, name: 'Player B' } }, { rules: PLAYERS_ON, squads: sq }).draft.picks[0], { team: 'Team One', club: pool[0], player: { id: '1002', name: 'Player B' } }));
  check('T10 fewer managers than the pool allows still take three each; more than it can serve take what divides evenly', E.turn(E.newDraft(pool, ['Team One', 'Team Two'])).of === 6 && E.each(E.newDraft(pool.slice(0, 5), ['Team One', 'Team Two'])) === 2 && E.turn(E.newDraft(pool, [])) === null && !E.complete(E.newDraft(pool, [])));
}

/* ---------- W chance ---------- */
console.log('--- W chance');
{
  const fixed = seq => { let i = 0; return () => seq[i++ % seq.length]; };
  check('W1 the wheel\'s draw is driven by the source it is handed: a fixed source gives a fixed order, the last manager placed without a draw', same(E.drawOrder(['a', 'b', 'c', 'd'], n => 0), ['a', 'b', 'c', 'd']) && same(E.drawOrder(['a', 'b', 'c', 'd'], n => n - 1), ['d', 'c', 'b', 'a']) && (() => { let calls = 0; E.drawOrder(TEAMS8, n => { calls++; return 0; }); return calls === 7; })() && same(E.drawOrder([], () => 0), []));
  check('W2 it is a permutation of the list and leaves the list as it was', (() => { const src = TEAMS8.slice(), o = E.drawOrder(src, E.uniformInt(E.mulberry32(7))); return o.length === 8 && new Set(o).size === 8 && same(src, TEAMS8); })());
  /* no modulo bias: for n = 3 the last whole multiple of 3 under 2^32 is 4294967295, so 4294967295 itself is thrown away */
  const u3 = E.uniformInt(fixed([4294967295, 4294967295, 5]));
  check('W3 rejection sampling: a draw from the uneven tail of the 32 bits is thrown away and drawn again (4294967295 for n = 3), a draw inside it is taken modulo n', u3(3) === 2 && E.uniformInt(fixed([4294967294]))(3) === 4294967294 % 3 && E.uniformInt(fixed([0]))(8) === 0 && E.uniformInt(fixed([4294967295]))(8) === 7 && E.uniformInt(() => { throw new Error('not asked'); })(1) === 0);
  const counts = [0, 0, 0, 0, 0, 0, 0, 0], r = E.uniformInt(E.mulberry32(12345)); for (let i = 0; i < 80000; i++) counts[r(8)]++;
  check('W4 80,000 draws of 0 to 7 land evenly (each within 3% of 10,000)', counts.every(c => Math.abs(c - 10000) < 300), counts.join(' '));
  check('W5 the seeded generator: the same seed, the same numbers; another seed, others; whole numbers under 2^32', (() => { const a = E.mulberry32(42), b = E.mulberry32(42), c = E.mulberry32(43), xa = [a(), a(), a()], xb = [b(), b(), b()], xc = [c(), c(), c()]; return same(xa, xb) && !same(xa, xc) && xa.every(v => Number.isInteger(v) && v >= 0 && v < 4294967296); })());
  check('W6 the shuffle is Fisher-Yates on the source it is handed', same(E.shuffle([1, 2, 3, 4], n => n - 1), [1, 2, 3, 4]) && same(E.shuffle([1, 2, 3, 4], () => 0), [2, 3, 4, 1]) && same(E.shuffle([], () => 0), []));
  check('W7 the sample draft\'s order is that shuffle of the sorted names under the fixed seed', same(E.sampleDraft(S, TEAMS8).teams, E.shuffle(TEAMS8.slice().sort(), E.uniformInt(E.mulberry32(E.SAMPLE_SEED)))));
}

/* ---------- X the config's arithmetic ---------- */
console.log('--- X the config\'s arithmetic');
{
  check('X1 the most a club can score: 58 from the play-offs, 54 with the bye', same(E.ceilings(), { playoff: 58, bye: 54 }));
  check('X2 a whole season hands out exactly 266 before players, which is what the record\'s log adds up to', same(E.seasonTotal(), { min: 266, max: 266 }) && sum(FULL.log, e => e.pts) === E.seasonTotal().min);
  check('X3 nobody in the record beat a ceiling, and the champion from the play-offs came within 3 of it', REC.clubs.every(c => FULL.clubs[c.id].pts <= (c.bye ? 54 : 58)) && ptsOf('PSG') === 55);
  check('X4 both are worked out from the config: a bye of 6 lifts the bye ceiling and the season by 2 and 16, a semi-final worth 12 lifts both ceilings by 2 and the season by 4', same(E.ceilings(withRules({ bye: 0 })), { playoff: 58, bye: 50 }) && same(E.ceilings(withRules({ bye: 6 })), { playoff: 58, bye: 56 }) && E.seasonTotal(withRules({ bye: 6 })).min === 282 && same(E.ceilings(withRules({ tie: { semifinals: 12 } })), { playoff: 60, bye: 56 }) && E.seasonTotal(withRules({ tie: { semifinals: 12 } })).min === 270);
  check('X5 when a won leg and a drawn one stop handing out the same, the season\'s total is a range and says so', same(E.seasonTotal(withRules({ leg: { win: 3, draw: 1 } })), { min: 266, max: 310 }));
  check('X6 the final\'s two settings hand out the same in all (the 2 goes to one club or is shared as two draws)', E.seasonTotal(withRules({ final: { shootout: 'win' } })).min === 266 && same(E.ceilings(withRules({ final: { shootout: 'win' } })), { playoff: 58, bye: 54 }));
}

/* ---------- F the feeds ---------- */
console.log('--- F the feeds');
{
  const table = FD.fromStandings(F.standings(REC.table));
  check('F1 ESPN\'s standings to the table: 36 rows by rank with the record, the goals and the note', table.length === 36 && table.every((r, i) => { const t = REC.table[i]; return r.rank === t.rank && r.id === t.id && r.abbr === t.abbr && r.w === t.w && r.d === t.d && r.l === t.l && r.gf === t.gf && r.ga === t.ga && r.pts === t.pts && r.gp === 8 && r.note === t.note; }));
  const info = E.fromEvents(F.scoreboard(REC).events).clubs, pool = FD.poolOf(table, info);
  check('F2 the pool from a finished table is the record\'s 24 clubs with their colours from the scoreboard and the bye on the first eight', FD.leagueDone(table) && same(pool, S.clubs));
  const now = FD.fromStandings(F.standings(F.snapshotTable(SNAP)));
  check('F3 this season\'s table after Matchday 6 is not finished: no real pool yet, and the first 24 as it stands are a mock', !FD.leagueDone(now) && now.length === 36 && FD.poolOf(now, {}).length === 24 && FD.poolOf(now, {}).filter(c => c.bye).length === 8 && FD.poolOf(now, {})[0].name === SNAP.table[0].name);
  const assists = [].concat(...REC.matches.map(m => FD.fromSummary(F.summary(REC, m.id), m.id).assists));
  check('F4 a match summary gives the assists (its rosters\' goalAssists), the record\'s 106 rows and 111 assists exactly', same(assists.map(a => [a.match, a.team, a.player, a.n]).sort(), S.assists.map(a => [a.match, a.team, a.player, a.n]).sort()) && sum(assists, a => a.n) === 111 && FD.fromSummary({}, '1').assists.length === 0 && FD.fromSummary(null, '1').assists.length === 0);
  check('F5 a squad is read whether ESPN lists it flat or grouped by position; a player without an id or a name is left out, nobody twice', same(FD.fromRoster(F.roster('1068', [{ id: 1, name: 'Player A', pos: 'G', num: 13 }, { id: 2, name: 'Player B', pos: 'F', num: 9 }])), [{ id: '1', name: 'Player A', pos: 'G', num: '13' }, { id: '2', name: 'Player B', pos: 'F', num: '9' }])
    && same(FD.fromRoster({ athletes: [{ position: 'Goalkeepers', items: [{ id: 1, fullName: 'Player A', jersey: '13', position: { abbreviation: 'G' } }] }, { position: 'Forwards', items: [{ id: 2, displayName: 'Player B' }, { id: 2, displayName: 'Player B' }, { displayName: 'No Id' }, { id: 3 }] }] }).map(p => p.id + p.name), ['1Player A', '2Player B']) && FD.fromRoster(null).length === 0);
  const mk = FD.fromMarket(F.market(SNAP.odds));
  check('F6 Polymarket\'s market: the Yes price of 36 outcomes (outcomePrices is a JSON string), the six placeholder outcomes left out', mk.markets.length === 36 && mk.markets.every((m, i) => m.title === SNAP.odds[i].title && m.price === SNAP.odds[i].price) && F.market(SNAP.odds).markets.length === 42 && !mk.markets.some(m => /^(Other|Team [H-L])$/.test(m.title)) && /2027 Champion/.test(mk.title) && !!mk.slug);
  check('F7 a placeholder is left out by its name or by its shape (0.5 with no bid and an ask of 1), and a real club at 0.5 with a bid is kept', FD.fromMarket({ markets: [{ groupItemTitle: 'Team Z', outcomePrices: '["0.2","0.8"]', bestBid: 0.19, bestAsk: 0.21 }, { groupItemTitle: 'A Club', outcomePrices: '["0.5","0.5"]', bestBid: 0, bestAsk: 1 }, { groupItemTitle: 'B Club', outcomePrices: '["0.5","0.5"]', bestBid: 0.49, bestAsk: 0.51 }, { groupItemTitle: 'C Club', outcomePrices: 'not json' }, { groupItemTitle: '', outcomePrices: '["0.1","0.9"]' }] }).markets.map(m => m.title).join() === 'B Club');
  const pr = FD.prices(mk, SNAP.clubs);
  check('F8 Polymarket\'s names are matched to ESPN\'s through the alias table: all 36 clubs priced, nothing left unmatched (Inter Milan, Roma, Porto, LASK, Viking, Sabah, Fenerbahce, Bodo/Glimt, Feyenoord)', Object.keys(pr.by).length === 36 && pr.unmatched.length === 0 && SNAP.clubs.every(c => typeof pr.by[c.id] === 'number'), pr.unmatched.join(', '));
  const byName = n => pr.by[SNAP.clubs.filter(c => c.name === n)[0].id];
  check('F9 the prices land on the right clubs: Barcelona 0.225, Internazionale 0.014, AS Roma 0.0115, FC Porto 0.0045, Bodo/Glimt 0.0005', byName('Barcelona') === 0.225 && byName('Internazionale') === 0.014 && byName('AS Roma') === 0.0115 && byName('FC Porto') === 0.0045 && byName('Bodo/Glimt') === 0.0005 && byName('LASK Linz') === 0.0005 && byName('Fenerbahce') === 0.0015);
  const less = FD.prices(FD.fromMarket(F.market(SNAP.odds.filter(o => o.title !== 'Como'))), SNAP.clubs), como = SNAP.clubs.filter(c => c.name === 'Como')[0].id;
  check('F10 a club the market does not price has no price, which is not a price of zero; a price of zero is a price', !(como in less.by) && less.by[como] === undefined && Object.keys(less.by).length === 35 && byName('Slovan Bratislava') === 0);
  check('F11 an outcome that is no club of ours is listed as unmatched, never guessed onto a club', FD.prices({ markets: [{ title: 'Some Other Club', price: 0.1 }, { title: 'Bodø/Glimt', price: 0.2 }] }, SNAP.clubs).unmatched.join() === 'Some Other Club' && FD.fold('Atlético Madrid') === 'atletico madrid' && FD.fold('Bodø/Glimt') === 'bodo glimt');
}

/* ====================================================================================================================
   The page, in a vm on the demo's fictional league: the engine with the anonymised config in front and the demo's
   tabs behind it, then the app's own modules, drawn as HTML. Nothing below pins a value of the demo's data (the daily
   build refreshes it): every figure checked is the club draft's own, from the recorded season. */
const LG = require(path.join(MW, 'tools', 'league.js')), NAMES = require(path.join(ROOT, 'fplgg', 'tools', 'demo', 'names.js')), DEMOB = require(path.join(ROOT, 'fplgg', 'tools', 'demo', 'build-demo.js'));
const TK = require('./fixtures/tokens.js'), CL = require('../fplgg/tools/contrast/lib.js'), MS = require('./fixtures/matchday-states.js'), PB = require(path.join(MW, 'tools', 'product.js'));
const CFG = LG.load();
const NMAP = NAMES.mapping(Object.keys(CFG.teams).map(t => ({ Team: t, Manager: CFG.teams[t].mgr })), DEMOB.leagueInitials(CFG), DEMOB.leagueShorts(CFG), CFG.aliases);
NMAP.ban = NAMES.banMap(CFG);
const CORE = NAMES.substituteCode(rd('core.gen.js'), NMAP), DEMO_TABS = MS.read(path.join(ROOT, 'site', 'public', 'demo', 'data'));
const fileOf = name => String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const unesc = s => String(s).replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const plain = h => unesc(String(h).replace(/<svg[^]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const count = (h, re) => (String(h).match(re) || []).length;
/* opt: demo (the demo's build flag), clean and images (league.json's brand), store (what the phone already keeps), you */
async function bootApp(opt) {
  const o = opt || {}, store = Object.assign({}, o.store);
  const ctx = { console: { log() { }, warn() { }, info() { }, error: console.error }, Date, Math, JSON, Set, Map, Object, Array, String, Number, Boolean, parseFloat, parseInt, isNaN, isFinite, Promise, setTimeout, clearTimeout, Intl, RegExp, Error, Infinity, NaN,
    window: {}, document: { documentElement: { getAttribute: k => (k === 'data-pal' ? 'matchnight' : k === 'data-theme' ? (o.theme || 'dark') : null) }, createElement: () => ({ remove() { } }), head: { appendChild() { } }, body: { getAttribute: () => null, dataset: { page: 'ucl' } }, querySelector: () => null, querySelectorAll: () => [], getElementById: () => ({}), addEventListener() { } },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem(k, v) { if (o.noStore) throw new Error('storage refused'); store[k] = String(v); }, removeItem(k) { delete store[k]; } }, navigator: {}, location: { search: '', hash: '#/ucl' } };
  if (o.demo) ctx.__MW_DEMO__ = true;
  vm.createContext(ctx);
  vm.runInContext(LG.header(NAMES.anonymiseLeague(CFG, NMAP, { clean: o.clean !== false, images: o.images || 'official' })) + CORE, ctx, { filename: 'core.js' });
  ctx.__tabs = name => { const t = DEMO_TABS[fileOf(name)]; return Promise.resolve(t ? JSON.parse(JSON.stringify(t.rows)) : []); };
  await vm.runInContext('readTab = __tabs; loadData(true)', ctx);
  const teams = Array.from(vm.runInContext('Object.keys(TEAMS)', ctx));
  if (o.you) store['emt-myteam'] = teams[o.you - 1];
  const load = loader(ctx, { 'data/tabs.js': { DEMO: !!o.demo, PREVIEW: false } });
  const M = { ui: load('ui.js'), palette: load('palette.js') };
  M.ui.setPalette(M.palette);
  ['kit.js', 'ucl/engine.js', 'ucl/model.js', 'ucl/store.js', 'ucl/marks.js', 'ucl/views.js', 'ucl/draft.js', 'ucl/sheet.js', 'pages/ucl.js'].forEach(f => { M[f.replace(/\.js$/, '').replace(/^.*\//, '')] = load(f); });
  return { M, ctx, store, teams, page: M.ucl.default, sheet: M.sheet.default, first: t => vm.runInContext('FIRSTOF', ctx)(t) };
}
/* the Table's rows as drawn */
const tableRows = html => [...html.matchAll(/<div class="ucl-tr([^"]*)"([^>]*)data-open="ucl:mgr:([^"]*)"[^>]*>([\s\S]*?)<\/div>/g)].map(m => {
  const b = m[4], n = re => { const x = re.exec(b); return x ? +x[1] : null; }, al = /<b>(\d+)<\/b> of <b>(\d+)<\/b>/.exec(b);
  return { cls: m[1].trim().split(/\s+/), style: m[2], team: unesc(m[3]), pos: n(/<b class="pos t-sfig">(\d+)<\/b>/), pts: n(/<b class="pts t-fig">(\d+)<\/b>/), club: n(/<span class="cp t-sfig">(\d+)<\/span>/), player: n(/<span class="pp t-sfig">(\d+)<\/span>/),
    name: unesc((/<b class="mg t-lab">([^<]*)<\/b>/.exec(b) || [])[1] || ''), alive: al ? +al[1] : null, of: al ? +al[2] : null, marks: count(b, /class="ucl-c[mb][ "]/g), out: count(b, /class="ucl-c[mb] out"/g) };
});
const STOP_NAMES = ['The draft', 'Play-off first legs', 'Play-off second legs', 'Round of 16 first legs', 'Round of 16 second legs', 'Quarter-final first legs', 'Quarter-final second legs', 'Semi-final first legs', 'Semi-final second legs', 'The final'];
const TABS5 = ['table', 'matches', 'bracket', 'favourites', 'draft'];
const DASH = /[\u{2012}-\u{2015}\u{2212}]/u, EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u, BADWORD = /\b(undefined|NaN|null)\b|\[object /;

(async () => {
  console.log('--- P the page (the demo\'s fictional league, in a vm)');
  const A = await bootApp({ demo: true }), M = A.M, page = A.page, sheet = A.sheet, ST = M.model.ST;
  const at = (stop, round) => { ST.stop = stop; ST.round = round || ''; M.model.touch(); };
  check('P1 the page is European Nights with five tabs at their own addresses, in the brief\'s order, and a plain address settles on its tab', page.title === 'European Nights' && same(page.subs, [{ id: 'table', label: 'Table' }, { id: 'matches', label: 'Matches' }, { id: 'bracket', label: 'Bracket' }, { id: 'favourites', label: 'Favourites' }, { id: 'draft', label: 'Draft' }]) && page.settle === true && !page.tab);
  const open = page.render('table'), V = M.model.view();
  check('P2 it opens on 2025/26 at The final, on the sample draft and says so: the REPLAY pill, the Sample draft chip, the last of ten lights lit', V.replay && V.id === '2025-26' && V.at === 9 && V.kind === 'sample' && /<h1 class="pt-t">European Nights<\/h1>/.test(open) && /<span class="state k-pill ucl-pill">REPLAY<\/span>/.test(open) && /<span class="chip ucl-kind">Sample draft<\/span>/.test(open) && /<b class="ucl-sn t-lab">The final<\/b>/.test(open) && count(open, /<i class="past"><\/i>/g) === 9 && count(open, /<i class="now"><\/i>/g) === 1 && /data-ucl-step="1" aria-label="Forward one stop" disabled/.test(open) && !/data-ucl-step="-1"[^>]*disabled/.test(open));
  check('P3 its pill is its own: no data-k-pill on it (the app\'s timer redraws every such pill as the gameweek\'s), and no player search in the top row', !/data-k-pill/.test(open) && !/data-open="search"/.test(open) && /data-open="menu"/.test(open));
  /* the same figures from the engine alone */
  const season = V.season, draft = M.engine.sampleDraft(season, M.model.teams()), ON = M.engine.standings(season, draft, { rules: PLAYERS_ON }).rows, OFF = M.engine.standings(season, draft, {}).rows;
  const rows = tableRows(open);
  check('P4 the Table opens with the player rule on (the replay\'s first look): eight rows, each a manager of the engine\'s own teams, in the engine\'s order with its total, its clubs\' and its players\' points', rows.length === 8 && same(rows.map(r => [r.team, r.pos, r.pts, r.club, r.player]), Array.from(ON).map(r => [r.team, r.pos, r.pts, r.club, r.player])) && rows.every(r => A.teams.indexOf(r.team) > -1 && r.name === A.first(r.team) && r.cls.indexOf('pl') > -1), JSON.stringify(rows.map(r => [r.pos, r.pts, r.club, r.player])));
  const byPick = list => draft.teams.map(t => list.filter(r => r.team === t)[0]);
  check('P5 the sample draft\'s totals in pick order: 48, 34, 39, 16, 25, 59, 23, 22 from the clubs, and 54, 48, 55, 21, 37, 63, 32, 29 with the players', same(byPick(rows).map(r => r.club), [48, 34, 39, 16, 25, 59, 23, 22]) && same(byPick(rows).map(r => r.pts), [54, 48, 55, 21, 37, 63, 32, 29]) && rows.every(r => r.pts === r.club + r.player));
  check('P6 each row shows its three clubs\' marks, the ones that are out dimmed and named so, and the clubs still in: one club is left at The final', rows.every(r => r.marks === 3 && r.of === 3 && r.alive === 3 - r.out) && sum(rows, r => r.alive) === 1 && count(open, /aria-label="[^"]*, out"/g) === 23 && /class="ucl-th pl"[^>]*><span>#<\/span><span><\/span><span>Manager<\/span><span>Clubs<\/span><span>Players<\/span><span>Pts<\/span>/.test(open));
  /* a row opens its sheet: the same list, line by line */
  const sheets = rows.map(r => ({ r, h: sheet.render('mgr:' + r.team) }));
  const lines = h => [...h.matchAll(/<div class="ucl-ln"><span class="t-meta">([^<]*)<\/span><span class="t-meta fg"><b>\+(\d+)<\/b><\/span><\/div>/g)].map(m => [unesc(m[1]), +m[2]]);
  check('P7 a row opens the manager\'s sheet, and the two agree: the total at its foot is the row\'s, and it is the sum of the lines above it and nothing else', sheets.every(x => +(/<div class="ucl-tot">[\s\S]*<b class="t-fig">(\d+)<\/b>/.exec(x.h) || [])[1] === x.r.pts && sum(lines(x.h), l => l[1]) === x.r.pts && count(x.h, /<section class="k-box ucl-cb1"/g) === 3) && /data-open="ucl:mgr:/.test(open));
  const psg = sheets.filter(x => /Paris Saint-Germain/.test(x.h))[0];
  check('P8 the log reads in words: Paris Saint-Germain\'s 55 is fourteen lines from "Play-off first leg, won 3-2" to "Won the cup on penalties, 4-3", then its player\'s goals under it', !!psg && /<b class="t-lab">Paris Saint-Germain<\/b><i class="ucl-champ" role="img" aria-label="Champions">[\s\S]*?<\/i><span class="chip good">Champions<\/span><\/span><b class="t-sfig fg">55<\/b>/.test(psg.h) && same(lines(psg.h).filter(l => /Play-off|Won the|The final/.test(l[0])).slice(0, 3), [['Play-off first leg, won 3-2', 2], ['Play-off second leg, drew 2-2', 1], ['Won the tie 5-4', 4]]) && lines(psg.h).some(l => l[0] === 'Won the cup on penalties, 4-3' && l[1] === 12) && lines(psg.h).some(l => l[0] === 'The final, drew 1-1' && l[1] === 1) && /<div class="ucl-ch pl"><span class="who"><b class="t-lab">Vitinha<\/b><\/span><b class="t-sfig fg">2<\/b><\/div>/.test(psg.h) && lines(psg.h).some(l => l[0] === 'Round of 16 first leg, 1 goal' && l[1] === 2), psg && JSON.stringify(lines(psg.h).slice(0, 4)));
  check('P9 the sheet says which draft it is and where the manager stands; a club that is out says Out, once a card', sheets.every(x => /<span class="chip">Sample draft<\/span>/.test(x.h) && new RegExp('<b>' + x.r.alive + '</b> of <b>3</b> still in').test(x.h)) && sum(sheets, x => count(x.h, /<span class="chip bad">Out<\/span>/g)) === 23 && sum(sheets, x => count(x.h, /<span class="chip good">Champions<\/span>/g)) === 1);

  /* the switch in How points work: kept on the phone, changing every figure at once */
  const how = () => sheet.render('how');
  check('P10 How points work is drawn from the rules in force: the leg, the four ties, the final and the cup, the bye, both ceilings (58 and 54), the season\'s 266, and the player rule with its switch On', (h => ['A leg Won +2 Drawn +1', 'Winning a tie Play-offs +4 Round of 16 +6 Quarter-finals +8 Semi-finals +10', 'The final Won +2 The cup +12', 'The bye League phase top eight +4', 'From the play-offs 58 With the bye 54 A whole season hands out 266', 'A goal +2 An assist +1'].every(t => plain(h).indexOf(t) > -1) && /data-ucl-rule="on" aria-checked="true" class="on"/.test(h) && /data-ucl-rule="off" aria-checked="false"/.test(h))(how()), plain(how()).slice(0, 400));
  check('P11 "Champions League" is said once, as a plain description in How points work, and nowhere on the page', count(how(), /Champions League/g) === 1 && /<p class="t-meta">Clubs score in the Champions League knockout rounds\.<\/p>/.test(how()) && TABS5.every(t => !/Champions League/.test(page.render(t))));
  { const R = M.engine.RULES, keep = [R.leg.win, R.bye];
    R.leg.win = 3; R.bye = 5; M.model.touch();
    const h = plain(how()), c = M.engine.ceilings(R), t = M.engine.seasonTotal(R);
    check('P12 nothing in it is typed: with a leg won worth 3 and the bye 5 the sheet says so and both ceilings and the season\'s total move with them', /A leg Won \+3 /.test(h) && /top eight \+5/.test(h) && h.indexOf('From the play-offs ' + c.playoff + ' With the bye ' + c.bye) > -1 && c.playoff !== 58 && c.bye !== 54 && h.indexOf('hands out ' + (t.min === t.max ? t.min : t.min + ' to ' + t.max)) > -1, h.slice(0, 300));
    R.leg.win = keep[0]; R.bye = keep[1]; M.model.touch(); }
  M.store.keepRule(false); M.model.touch();
  const off = tableRows(page.render('table'));
  check('P13 the switch turned off is kept on the phone (one key, through UI.lsKey) and changes every figure at once: the Table is the clubs\' points alone, in a new order, without the two small columns', JSON.parse(A.store[M.ui.lsKey('emt-ucl')]).players === 'off' && same(off.map(r => [r.team, r.pos, r.pts]), Array.from(OFF).map(r => [r.team, r.pos, r.pts])) && same(byPick(off).map(r => r.pts), [48, 34, 39, 16, 25, 59, 23, 22]) && off.every(r => r.club === null && r.player === null && r.cls.indexOf('pl') < 0) && !/Players<\/span>/.test(page.render('table')) && /data-ucl-rule="off" aria-checked="true" class="on"/.test(how()) && !/ucl-ch pl/.test(sheet.render('mgr:' + off[0].team)));
  M.store.keepRule(true); M.model.touch();
  { const B = await bootApp({ demo: true, store: { 'emt-ucl': JSON.stringify({ v: 1, players: 'off' }) } });
    const C = await bootApp({ demo: true, noStore: true });
    check('P14 a phone that kept Off opens with it off; a phone that refuses storage still works and opens with the rule on', tableRows(B.page.render('table')).every(r => r.club === null) && C.M.store.keepRule(false) === false && tableRows(C.page.render('table')).every(r => r.club !== null)); }

  /* the ten stops */
  const heads = STOP_NAMES.map((n, i) => { at(i); return page.render('table'); });
  check('P15 the stepper walks the ten stops by name; the rail lights one light a stop; Back is off at the first and Forward at the last', heads.every((h, i) => h.indexOf('<b class="ucl-sn t-lab">' + STOP_NAMES[i] + '</b>') > -1 && count(h, /<i class="past"><\/i>/g) === i && count(h, /<i class="now"><\/i>/g) === 1 && count(h, /<div class="ucl-rail">(<i[^>]*><\/i>){10}<\/div>/g) === 1 && /data-ucl-step="-1"[^>]*disabled/.test(h) === (i === 0) && /data-ucl-step="1"[^>]*disabled/.test(h) === (i === 9)) && /data-ucl-play aria-pressed="false"/.test(heads[9]));
  const tabs = heads.map(tableRows);
  check('P16 every tab shows the season as it stood at the stop: at The draft each manager has his one bye (4, no player points, three clubs in), and no total ever falls on the way to The final', tabs[0].every(r => r.pts === 4 && r.club === 4 && r.player === 0 && r.alive === 3 && r.pos === 1) && A.teams.every(t => tabs.every((rs, i) => i === 0 || rs.filter(r => r.team === t)[0].pts >= tabs[i - 1].filter(r => r.team === t)[0].pts)) && same(tabs.map(rs => sum(rs, r => r.club)), [32, 48, 96, 112, 176, 184, 224, 228, 252, 266]));

  /* Matches */
  at(0); const m0 = page.render('matches');
  check('P17 Matches at The draft is the next stop\'s fixtures alone: eight play-off first legs, each with its kick-off time in the score\'s place, its day, its leg and both owners', count(m0, /<div class="ucl-mx pre"/g) === 8 && count(m0, /<span class="ko t-sfig">/g) === 8 && !/class="sc t-sfig/.test(m0) && /<h2 class="t-sec">Next<\/h2><span class="k-box-s t-meta">Play-off first legs<\/span>/.test(m0) && count(m0, /chip ucl-own/g) === 16 && count(m0, / · 1st leg/g) === 8 && !/class="tks/.test(m0));
  at(2); const m2 = page.render('matches'), t2 = plain(m2);
  const oneOwner = stop => M.model.view().stops[stop].matches.filter(m => draft.picks.filter(p => p.club === m.home)[0].team === draft.picks.filter(p => p.club === m.away)[0].team).length;
  check('P18 at Play-off second legs: the leg and the aggregate ("2nd leg, 7-4 on aggregate"), "after extra time" where there was one, what each owner took (the leg, "+4 tie" on the row that settled it, his player), and a match between two clubs of one manager says so', /2nd leg, 7-4 on aggregate/.test(t2) && count(t2, /after extra time/g) === 1 && count(m2.split('ucl-next')[0], /<b>\+4<\/b> tie/g) === 8 && /<b>\+2<\/b> player/.test(m2), t2.slice(0, 300));
  const decided2 = M.model.view().stops[2].matches.filter(m => m.score[0] !== m.score[1]).length;   /* a drawn leg has no lighter side */
  check('P19 there, eight matches over two days, every score the winner\'s in the heavier weight, the next stop\'s fixtures under them', count(m2, /<section class="k-box ucl-day"/g) === 2 && count(m2, /<div class="ucl-mx"/g) === 8 && count(m2, /<div class="ucl-mx pre"/g) === 8 && count(m2, /class="sc t-sfig lost"/g) === decided2 && count(m2, /class="sc t-sfig"/g) === 16 - decided2 && decided2 === 6 && count(m2.split('ucl-next')[0], /<span class="chip">One owner<\/span>/g) === oneOwner(2) && /<span class="k-box-s t-meta">Round of 16 first legs<\/span>/.test(m2), count(m2, /class="sc t-sfig lost"/g) + ' ' + count(m2, /class="sc t-sfig"/g));
  at(9); const m9 = page.render('matches');
  check('P20 at The final: one match, drawn 1-1, the shootout\'s score beside it, both owners take the draw and the winner\'s the cup', count(m9, /<div class="ucl-mx"/g) === 1 && /<b>4-3<\/b> on penalties/.test(m9) && count(m9, /class="sc t-sfig">1</g) === 2 && count(m9, /<span class="tk"><b>\+1<\/b><\/span>/g) === 2 && count(m9, /<span class="tk"><b>\+12<\/b> cup<\/span>/g) === 1 && !/ucl-next/.test(m9));

  /* Bracket */
  const br = (stop, round) => { at(stop, round); return page.render('bracket'); };
  const map = h => (/<svg class="ucl-map"[\s\S]*?<\/svg>/.exec(h) || [''])[0];
  check('P21 the bracket\'s map is five columns of dots, 8, 8, 4, 2 and 1, at every stop: all hollow at The draft, all held at The final, each held dot in its owner\'s colour', STOP_NAMES.every((n, i) => count(map(br(i)), /<circle /g) === 23 && count(map(br(i)), /<path /g) === 22) && count(map(br(0)), /<circle [^>]*class="open"/g) === 23 && count(map(br(9)), /<circle [^>]*class="held" style="fill:/g) === 23 && same(STOP_NAMES.map((n, i) => count(map(br(i)), /class="held"/g)), [0, 0, 8, 8, 16, 16, 20, 20, 22, 23]) && same([...map(br(9)).matchAll(/cx="(\d+)"/g)].reduce((o, m) => { o[m[1]] = (o[m[1]] || 0) + 1; return o; }, {}), { 30: 8, 90: 8, 150: 4, 210: 2, 270: 1 }) && /role="img" aria-label="The bracket\. /.test(map(br(9))));
  check('P22 the round switch is Play-offs, Last 16, Quarters, Semis, Final; it follows the stop until a round is picked', same([...br(9).matchAll(/data-ucl-round="([^"]+)" aria-selected="(true|false)"[^>]*>([^<]+)</g)].map(m => [m[1], m[3], m[2]]), [['knockout-round-playoffs', 'Play-offs', 'false'], ['round-of-16', 'Last 16', 'false'], ['quarterfinals', 'Quarters', 'false'], ['semifinals', 'Semis', 'false'], ['final', 'Final', 'true']]) && /data-ucl-round="knockout-round-playoffs" aria-selected="true"/.test(br(0)) && /data-ucl-round="quarterfinals" aria-selected="true"/.test(br(5)) && /data-ucl-round="semifinals" aria-selected="true"/.test(br(9, 'semifinals')));
  const cards = h => count(h, /<div class="ucl-tie"/g), pairs = h => count(h, /<div class="ucl-pair">/g);
  check('P23 the round\'s ties are cards in bracket order, two rows each: 8, 8, 4, 2 and 1; two neighbours that feed one tie stand as a pair (4 pairs in the Last 16, 2 in the Quarters, 1 in the Semis)', same(['knockout-round-playoffs', 'round-of-16', 'quarterfinals', 'semifinals', 'final'].map(r => [cards(br(9, r)), pairs(br(9, r)), count(br(9, r), /<div class="ucl-tie-r/g)]), [[8, 0, 16], [8, 4, 16], [4, 2, 8], [2, 1, 4], [1, 0, 2]]));
  check('P24 the top eight show in the Last 16 with their bye: waiting for a play-off winner at The draft, in their ties once the round is drawn; the loser of a tie in the lighter weight', (h => count(h, /<div class="ucl-tie open">/g) === 8 && count(h, /<span class="chip">Bye<\/span>/g) === 8 && count(h, /A play-off winner/g) === 8 && count(h, /chip ucl-own/g) === 8)(br(0, 'round-of-16')) && (h => count(h, /<span class="chip">Bye<\/span>/g) === 8 && count(h, /<div class="ucl-tie-r lost">/g) === 8 && count(h, /class="ag t-sfig lost"/g) === 8 && count(h, /chip ucl-own/g) === 16)(br(4, 'round-of-16')) && count(br(0, 'final'), /To be decided/g) === 2);

  /* Favourites */
  at(9); const fv = page.render('favourites');
  const fvRows = [...fv.matchAll(/<div class="ucl-fv"><b class="rk t-sfig">(\d+)<\/b>[\s\S]*?<b class="t-lab">([^<]*)<\/b>([\s\S]*?)<b class="fg t-sfig">(\d+)<\/b><\/div>/g)].map(m => ({ rank: +m[1], name: unesc(m[2]), bye: /<span class="chip">Bye<\/span>/.test(m[3]), owner: /chip ucl-own/.test(m[3]), pts: +m[4] }));
  check('P25 Favourites in the replay ranks the 24 clubs by league phase finish and says so: place, club, the bye on the top eight, its owner, its league phase points; no price is shown for a season whose market is settled', /<h2 class="t-sec">League phase finish<\/h2>/.test(fv) && fvRows.length === 24 && same(fvRows.map(r => [r.rank, r.name, r.pts, r.bye]), REC.clubs.map(c => [c.rank, c.name, REC.table.filter(t => t.id === c.id)[0].pts, c.rank <= 8])) && fvRows.every(r => r.owner) && !/%/.test(plain(fv)) && !/Polymarket/.test(fv));

  /* Draft (its finished state) */
  const dr = page.render('draft');
  const squads = [...dr.matchAll(/<div class="ucl-sq k-lane[^"]*"[^>]*><div class="ucl-sq-h" data-open="ucl:mgr:([^"]*)"[\s\S]*?<span class="ucl-pk t-meta">Picks ((?:<b>\d+<\/b>(?:, )?)+)<\/span><\/div>((?:<div class="ucl-sq-c">[\s\S]*?<\/div>)+)<\/div>/g)].map(m => ({ team: unesc(m[1]), picks: [...m[2].matchAll(/<b>(\d+)<\/b>/g)].map(x => +x[1]), clubs: [...m[3].matchAll(/<b class="t-lab">([^<]*)<\/b>(?:<span class="t-meta">([^<]*)<\/span>)?/g)].map(x => [unesc(x[1]), x[2] ? unesc(x[2]) : '']) }));
  check('P26 the Draft tab shows the sample draft finished: the eight squads in the order of the draw, each manager\'s three picks by number (a snake: 1, 16, 17 to 8, 9, 24), three clubs each with its player, and the draw order 1 to 8', squads.length === 8 && same(squads.map(s => s.team), Array.from(draft.teams)) && same(squads.map(s => s.picks), draft.teams.map((t, i) => [i + 1, 16 - i, 17 + i])) && squads.every(s => s.clubs.length === 3 && s.clubs.every(c => c[0] && c[1])) && new Set([].concat(...squads.map(s => s.clubs.map(c => c[0])))).size === 24 && same([...dr.matchAll(/<li class="ucl-ol-i[^"]*"><b class="t-sfig">(\d+)<\/b>[\s\S]*?<b class="t-lab">([^<]*)<\/b><\/li>/g)].map(m => [+m[1], unesc(m[2])]), Array.from(draft.teams).map((t, i) => [i + 1, A.first(t)])), JSON.stringify(squads.slice(0, 1)));
  check('P27 the sample draft is the engine\'s: each pick the best club left by league phase rank, each club\'s player its top scorer of the league phase', same(draft.picks.map(p => p.club), REC.clubs.slice().sort((a, b) => a.rank - b.rank).map(c => c.id)) && draft.picks.every(p => p.player && p.player.id === REC.leaguePhaseScorers[p.club][0].id && p.player.name === REC.leaguePhaseScorers[p.club][0].name) && draft.sample === true);

  /* what is drawn, everywhere: the words, the names, the marks */
  const all = [];
  for (const on of [true, false]) { M.store.keepRule(on); for (let i = 0; i < 10; i++) { at(i); TABS5.forEach(t => all.push(page.render(t))); A.teams.forEach(t => all.push(sheet.render('mgr:' + t))); } all.push(sheet.render('how')); ['knockout-round-playoffs', 'round-of-16', 'quarterfinals', 'semifinals', 'final'].forEach(r => { at(0, r); all.push(page.render('bracket')); at(9, r); all.push(page.render('bracket')); }); }
  M.store.keepRule(true); at(9);
  const words = all.map(plain).join(' \n ');
  check('P28 across every tab, stop and sheet, with the rule on and off (' + all.length + ' screens): no dash, no emoji, no undefined, NaN or null', !DASH.test(words) && !EMOJI.test(words) && !BADWORD.test(words), (DASH.exec(words) || EMOJI.exec(words) || BADWORD.exec(words) || [''])[0]);
  const chips = new Set([].concat(...all.map(h => [...h.matchAll(/<span class="chip ucl-own"[^>]*>([^<]*)<\/span>/g)].map(m => unesc(m[1])))));
  check('P29 every manager on the page is one of the engine\'s own teams: each owner chip a first name the engine gives, in a colour of its own; the demo draws our own club marks and asks no other site for a picture', [...chips].every(c => A.teams.some(t => A.first(t) === c)) && chips.size === 8 && all.every(h => !/<img/.test(h) && !/espncdn/.test(h)) && /class="ucl-cm"[^>]*><svg class="crest cm" viewBox="0 0 40 40" aria-hidden="true"><circle class="cm-f" cx="20" cy="20" r="19.25" fill="#E20520"\/>/.test(all.join('')) && new Set([...all.join('').matchAll(/class="chip ucl-own" style="--mc:([^"]+)"/g)].map(m => m[1])).size === 8 && !/--chip-bg/.test(all.join('')));
  { const champs = STOP_NAMES.map((n, i) => { at(i); return [count(page.render('table'), /class="ucl-champ"/g), count(page.render('bracket'), /class="ucl-champ"/g)]; });
    at(9); const t9 = tableRows(page.render('table')), win = t9.filter(r => r.alive === 1)[0], fin = br(9, 'final');
    check('P29b the final has its payoff: the champion is marked with the app\'s own cup (the one League > All-time draws for a title), in gold, beside the club\'s mark on the Table, on the winner\'s row of the final\'s card and in its owner\'s sheet, and nowhere before the final', same(champs, [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [1, 1]]) && /aria-label="Paris Saint-Germain"[\s\S]{0,900}?<\/span><i class="ucl-champ" role="img" aria-label="Champions">/.test(page.render('table')) && /<b class="t-lab">PSG<\/b><i class="ucl-champ"/.test(fin) && count(sheet.render('mgr:' + win.team), /class="ucl-champ"/g) === 1 && A.teams.filter(t => t !== win.team).every(t => !/ucl-champ/.test(sheet.render('mgr:' + t))) && /\.ucl-champ\{[^}]*color:var\(--gold\)/.test(rd('src/css/63-ucl.css')) && /UI\.icon\('league', 12, 'currentColor', 2\.2\)/.test(rd('src/ucl/marks.js')) && /UI\.icon\('league', 12, 'currentColor', 2\.2\)/.test(rd('src/pages/league/alltime.js')));
    /* "yet" only while a club can still score */
    { M.store.keepRule(true); M.model.touch();
      const boxes = i => { at(i); return [].concat(...A.teams.map(t => sheet.render('mgr:' + t).split('<section class="k-box ucl-cb1"').slice(1))); };
      const none = b => [...b.matchAll(/<span class="t-meta">(No (?:points|goals or assists)(?: yet)?)<\/span>/g)].map(m => m[1]);
      const b0 = boxes(0), b2 = boxes(2), b9 = boxes(9), outAt = b => />Out<\/span>/.test(b);
      check('P29d an empty line says "yet" only while its club can still score: at The draft every club without a point says "No points yet"; once a club is out its lines drop the word while the clubs still in keep it; at The final nobody says it', b0.length === 24 && b0.filter(b => none(b).indexOf('No points yet') > -1).length === 16 && b0.every(b => none(b).every(x => / yet$/.test(x)))
        && b2.filter(outAt).length === 8 && b2.filter(outAt).every(b => none(b).every(x => !/ yet$/.test(x))) && b2.some(b => outAt(b) && none(b).indexOf('No goals or assists') > -1) && b2.filter(b => !outAt(b)).every(b => none(b).every(x => / yet$/.test(x))) && b2.some(b => !outAt(b) && none(b).indexOf('No goals or assists yet') > -1)
        && b9.length === 24 && b9.every(b => none(b).every(x => !/ yet$/.test(x))) && b9.filter(b => none(b).indexOf('No points') > -1).length === 3 && b9.filter(b => none(b).indexOf('No goals or assists') > -1).length === 8,
        JSON.stringify([b0.filter(b => none(b).indexOf('No points yet') > -1).length, b2.filter(outAt).length, b9.filter(b => none(b).indexOf('No points') > -1).length, b9.filter(b => none(b).indexOf('No goals or assists') > -1).length])); }
    const titles = new Set([].concat(...all.map(h => [...h.matchAll(/<h2 class="t-sec">([^<]*)</g)].map(m => unesc(m[1])))));
    check('P29c no card is titled with its own tab\'s name: the Table and the Bracket open without a title, and the titles that stay say what the tab does not (' + [...titles].length + ' of them)', !['The table', 'Table', 'The bracket', 'Bracket', 'Matches', 'The draft', 'Draft', 'Favourites'].some(t => titles.has(t)) && ['League phase finish', 'Squads', 'Draw order', 'Next'].every(t => titles.has(t)) && /<section class="k-box hero ucl-tbl" id="ucl-tbl" aria-label="Table"><div class="k-box-b">/.test(page.render('table')) && /<section class="k-box hero ucl-brk" aria-label="Bracket"><div class="k-box-b">/.test(page.render('bracket')), [...titles].join(' | ')); }
  check('P30 an address with a tab it does not know draws the Table, and nothing throws on the way', tableRows(page.render('nope')).length === 8 && tableRows(page.render('')).length === 8);

  /* you, the official badge, the season switch: other phones and other builds */
  { const Y = await bootApp({ demo: true, you: 3 }), ry = tableRows(Y.page.render('table')), me = Y.teams[2];
    check('P31 your own row wears the app\'s mine tint and white for its lane and its chips; the other seven wear their lanes, eight different colours', ry.filter(r => r.cls.indexOf('you') > -1).length === 1 && ry.filter(r => r.cls.indexOf('you') > -1)[0].team === me && /--mc:var\(--you\)/.test(ry.filter(r => r.team === me)[0].style) && new Set(ry.map(r => (/--mc:([^"]+)"/.exec(r.style) || [])[1])).size === 8 && ry.every(r => /--mc:/.test(r.style)) && /ucl-sq k-lane you/.test(Y.page.render('draft')) && Y.sheet.render('mgr:' + me).indexOf('<span class="chip">You</span>') > -1); }
  { const O = await bootApp({ clean: false, images: 'official' }), h = O.page.render('table');
    const img = /<span class="sk-cb im ucl-cb[^"]*" style="width:22px;height:22px" data-ucl-crest="(\d+)"[^>]*><img decoding="async" style="height:16px" src="https:\/\/a\.espncdn\.com\/i\/teamlogos\/soccer\/500\/(\d+)\.png" alt=""><\/span>/.exec(h);
    check('P32 with brand.images official the crest is ESPN\'s badge for the club\'s id on the app\'s light circle, 24 of them on the Table', !!img && img[1] === img[2] && count(h, /a\.espncdn\.com\/i\/teamlogos\/soccer\/500\/\d+\.png/g) === 24 && !/class="ucl-cm"/.test(h));
    /* a badge that fails: our mark in its place, and at once from then on */
    const box = { attrs: { 'data-ucl-crest': img[1] }, cls: new Set(['sk-cb', 'im', 'ucl-cb']), innerHTML: '', getAttribute(k) { return this.attrs[k]; }, hasAttribute(k) { return k in this.attrs; }, classList: { remove: (...c) => c.forEach(x => box.cls.delete(x)), add: (...c) => c.forEach(x => box.cls.add(x)) } };
    const src = 'https://a.espncdn.com/i/teamlogos/soccer/500/' + img[1] + '.png', did = O.M.marks.failed({ target: { tagName: 'IMG', parentNode: box, getAttribute: () => src } }, O.M.model.view().clubs);
    check('P33 a badge that fails to load gives way to our own mark in its circle, and that club is drawn as the mark at once for the rest of the session', did === true && box.cls.has('ucl-cm') && !box.cls.has('sk-cb') && /^<svg class="crest cm/.test(box.innerHTML) && count(O.page.render('table'), /a\.espncdn\.com/g) === 23 && O.M.marks.failed({ target: { tagName: 'DIV' } }, {}) === false);
    const W = await bootApp({ clean: false, images: 'own' });
    check('P34 with brand.images own no picture is asked of any other site: our marks alone', !/<img/.test(W.page.render('table') + W.page.render('matches') + W.page.render('favourites')) && count(W.page.render('table'), /class="ucl-cm/g) === 24);
    /* the league's own app has two seasons */
    const hh = O.page.render('table');
    check('P35 the league\'s app offers two seasons, this one and last season\'s replay, and opens on the replay while no real draft is on the phone; the demo has the replay alone and shows its label, no switch', same(O.M.model.seasons().map(s => s.label), ['2026/27', '2025/26']) && /data-ucl-season="2026-27" aria-selected="false"[^>]*>2026\/27</.test(hh) && /data-ucl-season="2025-26" aria-selected="true"[^>]*>2025\/26</.test(hh) && same(M.model.seasons().map(s => s.id), ['2025-26']) && !/data-ucl-season/.test(open) && /<span class="k-seg ucl-seasons one"><b>2025\/26<\/b><\/span>/.test(open));
    O.M.model.setSeason('2026-27');
    const live = O.page.render('table'), lt = plain(live), mon = d => new Date(d + 'T12:00:00Z').toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' });
    const want = ['League phase ends 27 ' + mon('2027-01-27'), 'Play-off draw 29 ' + mon('2027-01-29'), 'Play-offs 16 and 17 ' + mon('2027-02-16') + ', 23 and 24 ' + mon('2027-02-23'), 'Round of 16 9 and 10 ' + mon('2027-03-09') + ', 16 and 17 ' + mon('2027-03-16'), 'Quarter-finals 6 and 7 ' + mon('2027-04-06') + ', 13 and 14 ' + mon('2027-04-13'), 'Semi-finals 27 and 28 ' + mon('2027-04-27') + ', 4 and 5 ' + mon('2027-05-04'), 'The final 5 ' + mon('2027-06-05') + ', Madrid'];
    check('P36 this season before its draft: the Table says there is no draft yet and gives UEFA\'s dates from the config (the league phase ends 27 Jan 2027, the final 5 Jun in Madrid), marked as subject to change; no stepper, no replay pill', /No draft yet/.test(lt) && want.every(w => lt.indexOf(w) > -1) && /Dates 2027/.test(lt) && /subject to change/.test(lt) && !/data-ucl-step/.test(live) && !/REPLAY/.test(live) && !/data-ucl-play/.test(live) && !/Sample draft/.test(live), lt.slice(0, 600));
  }
  { const K = M.kit, bar = K.appBar({ title: 'T' }), none = K.appBar({ title: 'T', state: '' });
    check('P37 the kit\'s top row takes a page\'s own state in place of the gameweek\'s pill, and is as it was for every page that passes none', /data-k-pill/.test(bar) && /<span class="k-sp"><\/span>/.test(none) && !/data-k-pill/.test(none) && K.appBar({ title: 'T', state: '<i>x</i>' }).indexOf('<span class="k-sp"><i>x</i></span>') > -1); }

  /* ---------- Q the Draft tab: the wheel, the board, a whole draft of your own ---------- */
  console.log('--- Q the Draft tab');
  {
    /* a phone that asks for reduced motion and has the browser's source of chance (a counter here), so a tap on Spin is
       whole in one call; MW is the router's handle the taps redraw through */
    let rnd = 0, renders = 0, closed = 0;
    const Q = await bootApp({ demo: true });
    Q.ctx.crypto = { getRandomValues: a => { a[0] = (rnd++ * 2654435761) >>> 0; return a; } };
    Q.ctx.Uint32Array = Uint32Array;
    Q.ctx.matchMedia = () => ({ matches: true });
    Q.ctx.window.MW = { render() { renders++; }, closeSheet() { closed++; }, refreshSheet() { } };
    const DR = Q.M.draft, MD = Q.M.model, qpage = Q.page, qsheet = Q.sheet, EV = Q.M.engine;
    const V = () => MD.view(), tab = () => qpage.render('draft'), kept = () => (JSON.parse(Q.store['emt-ucl'] || '{}').drafts || {})['2025-26'];
    let click = null;
    DR.mountDraft({ addEventListener(type, f) { if (type === 'click') click = f; }, querySelector: () => null, querySelectorAll: () => [] });
    const tap = act => click({ target: { closest: sel => (sel === '[data-ucl-do]' ? { disabled: false, getAttribute: () => act } : null) }, stopPropagation() { } });
    const segs = h => count((/<g class="segs">([\s\S]*?)<\/g>/.exec(h) || ['', ''])[1], /<path d="M0 0L/g);
    const order = h => [...(/<ol class="ucl-ol"[^>]*>([\s\S]*?)<\/ol>/.exec(h) || ['', ''])[1].matchAll(/<li class="ucl-ol-i([^"]*)"><b class="t-sfig">(\d+)<\/b>(?:[\s\S]*?<b class="t-lab">([^<]*)<\/b>)?[\s\S]*?<\/li>/g)].map(m => (/open/.test(m[1]) ? '' : unesc(m[3] || '')));
    const names = Q.teams.map(Q.first);

    /* chance: one draw at a time is the engine's own draw */
    { const a = E.uniformInt(E.mulberry32(7)), b = E.uniformInt(E.mulberry32(7)); let calls = 0; const counted = n => { calls++; return b(n); };
      const want = E.drawOrder(TEAMS8, a); let left = TEAMS8.slice(); const got = [];
      while (left.length) { const r = DR.drawOne(left, counted); got.push(r.who); if (r.last) got.push(r.last); left = left.filter(t => got.indexOf(t) < 0); }
      check('Q1 one draw at a time is the engine\'s draw: seven spins give the order E.drawOrder gives on the same source, every manager once, and the eighth is placed without a spin (seven calls on chance for eight managers)', same(got, want) && calls === 7 && new Set(got).size === 8 && DR.drawOne(['Team One'], () => { throw new Error('no chance needed'); }).who === 'Team One'); }
    check('Q2 the replay\'s Draft tab opens on the sample draft with Run your own', DR.phase(V()) === 'sample' && /<button type="button" class="btn" data-ucl-do="own">Run your own<\/button>/.test(tab()) && !/ucl-wh/.test(tab()) && /<h2 class="t-sec">Squads<\/h2>/.test(tab()));
    tap('own');
    const w0 = tab();
    check('Q3 Run your own opens the wheel on last season\'s 24 clubs: a disc of the eight managers, each a segment in his colour with his name, a fixed pointer, Spin and Spin the rest, eight open places under it; the Draft tab says Your draft while the other tabs still run on the sample', DR.phase(V()) === 'wheel' && renders === 1 && segs(w0) === 8 && names.every(n => new RegExp('<text [^>]*>' + n + '</text>').test(w0)) && count(w0, /<path class="ptr"/g) === 1 && /data-ucl-do="spin">Spin</.test(w0) && /data-ucl-do="rest">Spin the rest</.test(w0) && same(order(w0), ['', '', '', '', '', '', '', '']) && /<span class="chip ucl-kind">Your draft<\/span>/.test(w0) && /<span class="chip ucl-kind">Sample draft<\/span>/.test(qpage.render('table')) && same(kept(), { pool: REC.clubs.map(c => c.id), drawn: [], picks: [] }) && new Set([...w0.matchAll(/<path d="M0 0L[^"]*" style="fill:([^"]+)"/g)].map(m => m[1])).size === 8);
    check('Q4 a name runs along its segment and none stands on its head at rest: from the hub out on the right half, from the rim in on the left', same([...w0.matchAll(/<text transform="rotate\(([\d.]+)\) translate\(0 -80\) rotate\((-?90)\)"/g)].map(m => [+m[1], +m[2]]), [0, 45, 90, 135, 180, 225, 270, 315].map(a => [a, a > 180 ? 90 : -90])));
    { const fills = [...w0.matchAll(/<path d="M0 0L[^"]*" style="fill:(#[0-9A-F]{6})"/g)].map(m => m[1]), bands = [...((/<g class="bands">([\s\S]*?)<\/g>/.exec(w0) || ['', ''])[1]).matchAll(/style="fill:(#[0-9A-F]{6})"/g)].map(m => m[1]), seps = count((/<g class="seps">([\s\S]*?)<\/g>/.exec(w0) || ['', ''])[1], /<path d="M0 0L/g);
      check('Q4b each segment is its manager\'s colour set into the night (the engine of the page works the mix out: never the full colour as the fill) with the full colour as a band at its rim, and a separator between every two', fills.length === 8 && bands.length === 8 && seps === 8 && fills.every((f, i) => f !== bands[i] && f === Q.M.marks.wheelColours(bands[i]).fill && Q.M.marks.contrast('#FFFFFF', f) >= 4.5) && new Set(bands).size === 8, fills.join(' ') + ' | ' + bands.join(' ')); }
    tap('spin');
    const used1 = rnd, d1 = kept().drawn.slice(), w1 = tab();
    check('Q5 a tap on Spin draws one manager with the phone\'s own chance (crypto.getRandomValues through the engine\'s rejection sampling), keeps the draw at once, and he takes first place and leaves the wheel; with reduced motion asked for the result shows at once', used1 >= 1 && d1.length === 1 && Q.teams.indexOf(d1[0]) > -1 && segs(w1) === 7 && order(w1)[0] === Q.first(d1[0]) && order(w1).slice(1).every(x => x === '') && !new RegExp('<text [^>]*>' + Q.first(d1[0]) + '</text>').test(w1) && renders === 2 && /role="status">[^<]+ picks 1st</.test(w1));
    tap('redo?');
    const ask = tab();
    check('Q6 Redo asks first: the question stands in the actions\' place with its two answers, and Keep it changes nothing', /<div class="ucl-ask" role="group" aria-label="Redo the draw\?"><b class="t-lab">Redo the draw\?<\/b>/.test(ask) && /data-ucl-do="redo">Redo</.test(ask) && /data-ucl-do="no">Keep it</.test(ask) && kept().drawn.length === 1 && (tap('no'), !/ucl-ask/.test(tab())) && kept().drawn.length === 1 && /data-ucl-do="redo\?">Redo</.test(tab()));
    tap('redo?'); tap('redo');
    check('Q7 Redo clears the draw: eight on the wheel again, no place taken', kept().drawn.length === 0 && segs(tab()) === 8 && !/data-ucl-do="redo\?"/.test(tab()));
    /* the draw with a fixed source: who comes out is who the engine says */
    const src = E.uniformInt(E.mulberry32(20261215)), twin = E.uniformInt(E.mulberry32(20261215)), wantOrder = E.drawOrder(Q.teams, twin);
    const s1 = DR.spin(V(), src), s2 = DR.spin(V(), src), s3 = DR.spin(V(), src), w3 = tab();
    check('Q8 three spins: three places filled in the order drawn, five managers left on the wheel, each spin saying where its manager stood on it', same([s1.who, s2.who, s3.who], wantOrder.slice(0, 3)) && s1.left.length === 8 && s1.at === s1.left.indexOf(s1.who) && s3.left.length === 6 && segs(w3) === 5 && same(order(w3), wantOrder.slice(0, 3).map(Q.first).concat(['', '', '', '', ''])) && new RegExp('aria-label="The wheel. Still to be drawn: ' + Q.teams.filter(t => wantOrder.slice(0, 3).indexOf(t) < 0).map(Q.first).join(', ') + '"').test(w3) && !/data-ucl-do="rest" disabled/.test(w3));
    const rest = DR.spinRest(V(), src), wd = tab();
    check('Q9 Spin the rest runs the remaining draws and the eighth is placed without one: the order is the engine\'s for that source, and it stays on show with Start picking', same(kept().drawn, wantOrder) && rest.last === wantOrder[7] && DR.phase(V()) === 'drawn' && same(order(wd), wantOrder.map(Q.first)) && /data-ucl-do="go">Start picking</.test(wd) && !/ucl-wh/.test(wd) && DR.spin(V(), src) === null);
    tap('go');
    const b0 = tab(), strip = h => [...(/<div class="ucl-os"[^>]*>([\s\S]*?)<\/div>/.exec(h) || ['', ''])[1].matchAll(/<span class="ucl-os-r">((?:<i[^>]*><\/i>)+)<\/span>/g)].map(m => [...m[1].matchAll(/<i class="([^"]*)"/g)].map(x => x[1]));
    const tiles = h => [...h.matchAll(/<button type="button" class="ucl-tile([^"]*)" data-open="ucl:club:(\d+)" aria-label="([^"]*)">([\s\S]*?)<\/button>/g)].map(m => ({ taken: /taken/.test(m[1]), id: m[2], label: unesc(m[3]), bye: /<span class="chip">Bye<\/span>/.test(m[4]), owner: unesc((/chip ucl-own"[^>]*>([^<]*)</.exec(m[4]) || [])[1] || ''), rank: (/<span class="rk t-sfig">([^<]*)</.exec(m[4]) || [])[1], name: unesc((/<b class="nm t-lab">([^<]*)</.exec(m[4]) || [])[1] || '') }));
    check('Q10 the board: who is on the clock (the first drawn, "Pick 1 of 24", round 1), the strip of 24 places in three rounds with the first lit, and the pool as 24 tiles by league phase place, each with its mark, short name and place, Bye on the top eight', DR.phase(V()) === 'board' && new RegExp('<b class="t-name">' + Q.first(wantOrder[0]) + '</b><span class="t-meta">Pick <b>1</b> of <b>24</b> · Round <b>1</b></span>').test(b0) && /<h2 class="t-sec">On the clock<\/h2>/.test(b0) && same(strip(b0).map(r => r.length), [8, 8, 8]) && same([].concat(...strip(b0)).filter(Boolean), ['now']) && same(tiles(b0).map(t => [t.id, t.name, t.rank, t.bye, t.taken]), REC.clubs.map(c => [c.id, c.short, c.rank + (c.rank === 1 || c.rank === 21 ? 'st' : c.rank === 2 || c.rank === 22 ? 'nd' : c.rank === 3 || c.rank === 23 ? 'rd' : 'th'), c.rank <= 8, false])) && /data-ucl-do="undo" disabled>Undo last pick</.test(b0) && !/ucl-sort/.test(b0));
    /* the club's sheet */
    const PSG = ID.PSG, ARS = ID.ARS, CHE = ID.CHE, sh = id => qsheet.render('club:' + id), on1 = wantOrder[0];
    const psgSheet = sh(PSG), pls = h => [...h.matchAll(/<button type="button" class="ucl-pl" role="radio" aria-checked="(true|false)" data-ucl-player="(\d+)" data-name="([^"]*)" data-find="([^"]*)">/g)].map(m => ({ on: m[1] === 'true', id: m[2], name: unesc(m[3]), find: m[4] }));
    const mon = REC.clubs.filter(c => c.abbr === 'MON')[0], tb = REC.table.filter(t => t.id === PSG)[0];
    check('Q11 a tile opens the club\'s sheet: its name (each word kept whole, so a title on two lines never breaks at a hyphen), its place and its league phase record from the table, its first opponent when known (Paris Saint-Germain meet AS Monaco in the play-offs, away first), and Pick for the manager on the clock', /<h2 class="ucl-sht"><span class="w">Paris<\/span> <span class="w">Saint-Germain<\/span><\/h2><span class="t-meta"><b>11th<\/b> in the league phase<\/span>/.test(psgSheet) && /\.ucl-sht \.w\{display:inline-block;white-space:nowrap\}/.test(rd('src/css/63-ucl.css')) && plain(psgSheet).indexOf('Won, drawn, lost ' + tb.w + '-' + tb.d + '-' + tb.l + ' Goals for and against ' + tb.gf + '-' + tb.ga + ' Points ' + tb.pts) > -1 && new RegExp('First opponent ' + mon.name + ' Play-offs, [^,]+, [^,]+, away first').test(plain(psgSheet)) && new RegExp('data-ucl-pick disabled>Pick PSG for ' + Q.first(on1) + '<').test(psgSheet) && !/First opponent/.test(sh(ARS)) && /<span class="chip">Bye<\/span>/.test(sh(ARS)) && qsheet.render('club:0') === null, plain(psgSheet).slice(0, 300));
    const sqPSG = EV.squad(V().season, PSG);
    check('Q12 with the player rule on the sheet lists the club\'s players (in the replay, the ones the record holds: its league phase scorers first with their goals and assists, then whoever scored or assisted for it in the knockouts) and Pick waits for one; a search stands above a long list only', same(pls(psgSheet).map(p => [p.id, p.name]), Array.from(sqPSG).map(p => [p.id, p.name])) && sqPSG.length === 12 && same(Array.from(sqPSG).slice(0, 3).map(p => p.id), REC.leaguePhaseScorers[PSG].map(p => p.id)) && pls(psgSheet).every(p => !p.on) && /class="ucl-find-in" data-in="ucl-find"/.test(psgSheet) && /League phase: <b>5<\/b> goals, <b>1<\/b> assist</.test(psgSheet) && pls(sh(CHE)).length === 5 && !/ucl-find/.test(sh(CHE)) && !EV.squad(V().season, PSG).some(p => REC.goals.some(g => g.kind === 'own goal' && g.player === p.id && g.team === PSG && !REC.goals.some(x => x.player === p.id && x.kind !== 'own goal') && !REC.assists.some(x => x.player === p.id) && !REC.leaguePhaseScorers[PSG].some(x => x.id === p.id))));
    /* the sheet's taps, on a stand-in for its element */
    const sheetEl = id => { const h = sh(id), rows = pls(h).map(p => ({ attrs: { 'data-ucl-player': p.id, 'data-name': p.name, 'data-find': p.find, 'aria-checked': 'false' }, hidden: false, getAttribute(k) { return this.attrs[k]; }, setAttribute(k, v) { this.attrs[k] = v; } })), go = { disabled: /data-ucl-pick disabled/.test(h) }, nf = { hidden: true };
      const root = { getAttribute: () => id, querySelectorAll: () => rows, querySelector: s => (s === '[data-ucl-pick]' ? go : null) };
      return { rows, go, nf, el: { querySelector: s => (s === '.ucl-club' ? root : s === '.ucl-nf' ? nf : null), querySelectorAll: () => rows } }; };
    const evOn = (map) => ({ target: { closest: sel => map[sel] || null, matches: () => false }, stopPropagation() { } });
    { const X = sheetEl(PSG);
      DR.clubSheetType({ target: { matches: s => s === '.ucl-find-in', value: 'DEMBELE' } }, X.el);
      const hit = X.rows.filter(r => !r.hidden).map(r => r.attrs['data-name']);
      DR.clubSheetType({ target: { matches: s => s === '.ucl-find-in', value: 'zzz' } }, X.el);
      const none = X.rows.filter(r => !r.hidden).length, nfShown = X.nf.hidden === false;
      DR.clubSheetType({ target: { matches: s => s === '.ucl-find-in', value: '' } }, X.el);
      check('Q13 the search finds a player by any part of his name, accents and case aside, says so when nobody matches, and gives the list back when it is cleared', same(hit, ['Ousmane Dembélé']) && none === 0 && nfShown && X.rows.every(r => !r.hidden) && X.nf.hidden === true);
      const before = kept().picks.length;
      DR.clubSheetTap(evOn({ '[data-ucl-pick]': {} }), X.el);
      const refused = kept().picks.length === before;
      DR.clubSheetTap(evOn({ '[data-ucl-player]': X.rows[2] }), X.el);
      const chosen = X.rows.map(r => r.attrs['aria-checked']).join(), ready = X.go.disabled === false;
      DR.clubSheetTap(evOn({ '[data-ucl-pick]': {} }), X.el);
      check('Q14 Pick does nothing until a player is chosen; choosing one marks him in place and wakes the button; Pick then makes the pick for the manager on the clock with that player, closes the sheet and redraws the page', refused && chosen === 'false,false,true,false,false,false,false,false,false,false,false,false' && ready && same(kept().picks, [{ team: on1, club: PSG, player: { id: sqPSG[2].id, name: sqPSG[2].name } }]) && closed === 1); }
    const b1 = tab(), t1 = tiles(b1).filter(t => t.id === PSG)[0];
    check('Q15 a taken club is dimmed under its owner\'s chip and its sheet offers no pick; the strip has its first place filled and the clock moves to the second manager', t1.taken && t1.owner === Q.first(on1) && /picked by /.test(t1.label) && same([].concat(...strip(b1)).filter(Boolean), ['done', 'now']) && new RegExp('<b class="t-name">' + Q.first(wantOrder[1]) + '</b><span class="t-meta">Pick <b>2</b> of <b>24</b>').test(b1) && !/data-ucl-pick/.test(sh(PSG)) && new RegExp('chip ucl-own"[^>]*>' + Q.first(on1) + '</span><span class="t-meta">Pick <b>1</b>, with ' + sqPSG[2].name).test(sh(PSG)) && /data-ucl-do="undo">Undo last pick</.test(b1));
    const rules = V().rules, why = (club, player) => DR.pickClub(V(), club, player).why;
    check('Q16 the pick\'s rules are the engine\'s: a club already taken, a club outside the pool, no player with the rule on, a player who is not the club\'s', why(PSG, { id: sqPSG[0].id, name: 'x' }) === 'taken' && why('999999', { id: '1', name: 'x' }) === 'pool' && why(ARS, null) === 'player' && why(ARS, { id: sqPSG[0].id, name: 'x' }) === 'squad' && kept().picks.length === 1 && rules.players.on === true);
    tap('undo');
    check('Q17 Undo last pick takes the last pick back: the club is free again and the same manager is on the clock', kept().picks.length === 0 && !tiles(tab()).some(t => t.taken) && new RegExp('<b class="t-name">' + Q.first(on1) + '</b>').test(tab()));
    /* a whole draft: each manager on the clock takes the best club left with its top scorer */
    let guard = 0;
    while (DR.phase(V()) === 'board' && guard++ < 30) { const D = { pool: kept().pool, teams: kept().drawn, picks: kept().picks }, free = REC.clubs.filter(c => !D.picks.some(p => p.club === c.id))[0], top = REC.leaguePhaseScorers[free.id][0]; DR.pickClub(V(), free.id, { id: top.id, name: top.name }); }
    const mine = V(), dn = tab(), own = { pool: kept().pool, teams: kept().drawn, picks: kept().picks };
    const wantRows = EV.standings(mine.season, own, { rules: PLAYERS_ON }).rows;
    check('Q18 24 picks complete the draft: the tab shows the eight squads and the order of the draw, and from then on every tab runs on your draft and says so (the Table is the engine\'s table for it)', guard === 24 && DR.phase(mine) === 'done' && mine.kind === 'own' && kept().picks.length === 24 && /<span class="chip ucl-kind">Your draft<\/span>/.test(qpage.render('table')) && same(tableRows(qpage.render('table')).map(r => [r.team, r.pts, r.club, r.player]), Array.from(wantRows).map(r => [r.team, r.pts, r.club, r.player])) && count(dn, /<div class="ucl-sq k-lane/g) === 8 && count(dn, /<div class="ucl-sq-c">/g) === 24 && same(order(dn), wantOrder.map(Q.first)) && !/Run your own/.test(dn) && /<span class="chip">Your draft<\/span>/.test(qsheet.render('mgr:' + wantOrder[0])) === false);
    { const again = await bootApp({ demo: true, store: { 'emt-ucl': Q.store['emt-ucl'] } }), bad = JSON.parse(Q.store['emt-ucl']); bad.drafts['2025-26'].pool[0] = '999999';
      const other = await bootApp({ demo: true, store: { 'emt-ucl': JSON.stringify(bad) } });
      check('Q19 the draft is kept on the phone: opened again, the page runs on it; a kept draft whose clubs are not the pool is no draft, and the sample stands', again.M.model.view().kind === 'own' && same(tableRows(again.page.render('table')).map(r => r.pts), tableRows(qpage.render('table')).map(r => r.pts)) && other.M.model.view().kind === 'sample' && other.M.draft.phase(other.M.model.view()) === 'sample'); }
    tap('again?');
    const q2 = tab();
    tap('no'); tap('sample?');
    const q3 = tab();
    tap('sample');
    check('Q20 Start again and Use the sample draft both ask first; the sample comes back and your draft is gone from the phone', /aria-label="Start again\? The order and every pick go\."/.test(q2) && /data-ucl-do="again">Start again</.test(q2) && /aria-label="Back to the sample draft\? Your draft goes\."/.test(q3) && /data-ucl-do="sample">Use the sample</.test(q3) && V().kind === 'sample' && DR.phase(V()) === 'sample' && kept() === undefined && /Run your own/.test(tab()));
    tap('own'); DR.spinRest(V(), E.uniformInt(E.mulberry32(3))); tap('go'); tap('again?'); tap('again');
    check('Q21 Start again clears the order and every pick and opens the wheel', DR.phase(V()) === 'wheel' && same(kept(), { pool: REC.clubs.map(c => c.id), drawn: [], picks: [] }) && segs(tab()) === 8);
    /* with the rule off a club is picked alone */
    Q.M.store.keepRule(false); MD.touch(); DR.spinRest(V(), E.uniformInt(E.mulberry32(4))); tap('go');
    const offSheet = sh(ARS), okOff = DR.pickClub(V(), ARS, null);
    check('Q22 with the player rule off the sheet lists no players and a club is picked alone', !/ucl-pl/.test(offSheet) && /data-ucl-pick>Pick Arsenal for /.test(offSheet) && okOff.ok && kept().picks[0].player === null);
    Q.M.store.keepRule(true); MD.touch(); DR.useSample(V());
    /* the source */
    const DSRC = rd('src/ucl/draft.js'), ALLSRC = ['engine', 'feeds', 'record', 'model', 'store', 'marks', 'views', 'draft', 'sheet', 'live'].map(f => bare(rd('src/ucl/' + f + '.js'))).join('\n') + bare(rd('src/pages/ucl.js'));
    check('Q23 the wheel turns for about four seconds on an ease out and stops on the manager the draw picked; the draw is decided and kept before it turns; with reduced motion asked for nothing turns; chance is crypto.getRandomValues through the engine, never Math.random', DR.SPIN_MS === 4000 && DR.FAST_MS < 1000 && /disc\.style\.transition = 'transform ' \+ ms \+ 'ms cubic-bezier\(\.13,\.6,\.1,1\)'/.test(DSRC) && /deg = \(fast \? 2 : 5\) \* 360 - r\.at \* seg \+/.test(DSRC) && DSRC.indexOf('const r = spin(view());') < DSRC.indexOf('disc.style.transform') && /if \(still\(\)\) \{ if \(S\.rest\) spinRest\(view\(\)\); S\.rest = false; redraw\(\); return; \}/.test(DSRC) && /const next32 = \(\) => \{ const a = new Uint32Array\(1\); crypto\.getRandomValues\(a\); return a\[0\]; \};/.test(DSRC) && /const chance = n => E\.uniformInt\(next32\)\(n\);/.test(DSRC) && !/Math\.random/.test(ALLSRC) && !/\bconfirm\(|\balert\(|\bprompt\(/.test(ALLSRC));
  }

  /* ---------- L this season: the reader on fixtures, then the page on it ---------- */
  console.log('--- L this season (the reader on fixtures in ESPN\'s and Polymarket\'s shapes)');
  {
    /* the reader in a context of its own: the language, promises, timers and AbortController, nothing of a browser */
    const NET = vm.createContext({ Math, JSON, Date, Object, Array, String, Number, Map, Set, parseFloat, parseInt, isNaN, Infinity, NaN, Promise, setTimeout, clearTimeout, AbortController, Error, encodeURIComponent });
    const LV = loader(NET)('ucl/live.js'), EN = loader(NET)('ucl/engine.js');
    /* a network of fixtures: each address answers with its fixture, 'down' (the fetch fails), 'hang' (no answer), a
       number (that HTTP status) or 'garbled' (a body that is not JSON) */
    const fakeNet = routes => {
      const N = { calls: [], signals: [], routes };
      N.fetch = (url, opt) => {
        N.calls.push(url); if (opt && opt.signal) N.signals.push(opt.signal);
        const r = N.routes; let m, v;
        if (url === LV.URLS.year(2027)) v = r.year;
        else if (url === LV.URLS.table()) v = r.table;
        else if (url === LV.URLS.market(659671)) v = r.market;
        else if ((m = /scoreboard\?dates=(\d{8})$/.exec(url))) v = r.day ? r.day(m[1]) : undefined;
        else if ((m = /summary\?event=(\d+)$/.exec(url))) v = r.summary ? r.summary(m[1]) : undefined;
        else if ((m = /teams\/(\d+)\/roster$/.exec(url))) v = r.squad ? r.squad(m[1]) : undefined;
        if (v === undefined || v === 'down') return Promise.reject(new TypeError('Failed to fetch'));
        if (v === 'hang') return new Promise(() => { });
        if (typeof v === 'number') return Promise.resolve({ ok: false, status: v, json: () => Promise.reject(new Error('no body')) });
        if (v === 'garbled') return Promise.resolve({ ok: true, status: 200, json: () => Promise.reject(new SyntaxError('Unexpected token <')) });
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(JSON.parse(JSON.stringify(v))) });
      };
      return N;
    };
    const phoneOf = (N, t0, opt) => { const o = opt || {}, P = { T: t0, copy: o.copy || null, saves: 0, rules: o.rules || E.RULES };
      P.R = LV.reader({ fetch: N.fetch, now: () => P.T, load: () => P.copy, save: c => { P.copy = JSON.parse(JSON.stringify(c)); P.saves++; }, rules: () => P.rules, limit: o.limit }); return P; };
    const MIN = 60e3, T0 = Date.parse('2026-12-15T15:00:00Z');
    /* A: today, after Matchday 6 (the snapshot): the table of 36, the last two matchdays to come, the market */
    const NOW = () => ({ year: F.leagueFixtures(SNAP), table: F.standings(F.snapshotTable(SNAP)), market: F.market(SNAP.odds) });
    const NA = fakeNet(NOW()), PA = phoneOf(NA, T0);
    const s0 = PA.R.season();
    check('L1 making the reader asks nothing: this season is empty until the page asks for a read', NA.calls.length === 0 && s0.loaded === false && s0.table.length === 0 && s0.clubs.length === 0 && s0.odds === null && s0.replay === false && s0.id === '2026-27' && s0.poolFinal === false);
    const ch1 = await PA.R.tick(false), sA = PA.R.season();
    check('L2 the first read asks three addresses, the ones the brief names (the year\'s scoreboard, the standings, Polymarket\'s event 659671), each with a time limit of its own', ch1 === true && same(NA.calls.slice().sort(), ['https://gamma-api.polymarket.com/events/659671', 'https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.champions/scoreboard?dates=2027&limit=500', 'https://site.api.espn.com/apis/v2/sports/soccer/uefa.champions/standings']) && NA.signals.length === 3 && same(Object.keys(LV.HOSTS).map(k => LV.HOSTS[k]).sort(), ['https://gamma-api.polymarket.com', 'https://site.api.espn.com']) && Object.keys(LV.LIMIT).every(k => LV.LIMIT[k] >= 5000 && LV.LIMIT[k] <= 30000));
    check('L3 today, after Matchday 6: the table of 36 is in, the league phase is not over so there is no real pool yet, the first 24 as it stands are the mock\'s clubs with their colours, the fixtures to come are the league phase\'s, and every club of the table has its price', sA.loaded && sA.table.length === 36 && sA.poolFinal === false && sA.clubs.length === 24 && sA.clubs.filter(c => c.bye).length === 8 && same(sA.clubs.map(c => c.id), SNAP.table.slice(0, 24).map(r => r.id)) && sA.clubs.every(c => { const k = SNAP.clubs.filter(x => x.id === c.id)[0]; return c.color === k.color && c.alt === k.alt && c.abbr === k.abbr; }) && sA.all.length === 36 && sA.matches.length === 0 && sA.fixtures.length === 36 && sA.odds.market.markets.length === 36 && sA.odds.at === T0 && sA.at.espn === T0 && sA.err.espn === '' && sA.err.odds === '' && FD.leagueDone(sA.table) === false);
    PA.T = T0 + 9 * MIN; const ch2 = await PA.R.tick(false), n2 = NA.calls.length;
    PA.T = T0 + 10 * MIN; const ch3 = await PA.R.tick(false), n3 = NA.calls.length;
    check('L4 nothing is asked again inside ten minutes; at ten minutes the three are asked again, and the same answers change nothing on show but the market\'s time', ch2 === false && n2 === 3 && n3 === 6 && ch3 === true && PA.R.season().odds.at === T0 + 10 * MIN && same(PA.R.season().table, sA.table) && LV.EVERY.board === 600e3 && LV.EVERY.table === 600e3 && LV.EVERY.market === 600e3 && LV.EVERY.day === 60e3);
    check('L5 a good read is the last good copy on the phone: the parsed scoreboard, the table and the market, each with its time', PA.saves === 2 && PA.copy.id === '2026-27' && PA.copy.table.rows.length === 36 && PA.copy.table.at === T0 + 10 * MIN && PA.copy.board.fixtures.length === 36 && PA.copy.market.market.markets.length === 36 && JSON.stringify(PA.copy).length < 200000);
    /* a source that does not answer */
    NA.routes.market = 'down'; PA.T = T0 + 20 * MIN; await PA.R.tick(false);
    const sDown = PA.R.season();
    NA.routes.table = 500; PA.T = T0 + 20 * MIN + 30e3; await PA.R.tick(false); const n5 = NA.calls.length;
    PA.T = T0 + 21 * MIN; await PA.R.tick(false); const n6 = NA.calls.length, sRetry = PA.R.season(), savesDown = PA.saves;
    PA.T = T0 + 30 * MIN; await PA.R.tick(false); const n7 = NA.calls.length, sBoth = PA.R.season();
    NA.routes.market = F.market(SNAP.odds); NA.routes.table = F.standings(F.snapshotTable(SNAP)); PA.T = T0 + 31 * MIN; await PA.R.tick(false);
    check('L6 a source that does not answer leaves its name and the copy stays on show with its time: Polymarket down keeps the prices read ten minutes before; it is tried again after a minute and no sooner; ESPN answering 500 is named too; a good read clears the name', sDown.err.odds !== '' && sDown.err.espn === '' && sDown.odds.at === T0 + 10 * MIN && sDown.odds.market.markets.length === 36 && n5 === 9 && n6 === 10 && /polymarket/.test(NA.calls[9]) && sRetry.err.odds !== '' && savesDown === 3 && n7 === 13 && /HTTP 500/.test(sBoth.err.espn) && sBoth.table.length === 36 && sBoth.at.espn === T0 + 20 * MIN && NA.calls.length === 15 && !/scoreboard/.test(NA.calls.slice(13).join(' ')) && PA.R.season().err.espn === '' && PA.R.season().err.odds === '' && PA.R.season().odds.at === T0 + 31 * MIN && LV.EVERY.retry === 60e3, JSON.stringify([sDown.err, n5, n6, n7, NA.calls.length, sBoth.err, savesDown]));
    /* the copy on a phone with no network; a time limit; an answer that is not what was asked for */
    { const dead = fakeNet({ year: 'down', table: 'down', market: 'down' }), PB = phoneOf(dead, T0 + 3 * 3600e3, { copy: PA.copy }), sb0 = PB.R.season();
      await PB.R.tick(false); const sb = PB.R.season();
      check('L7 a phone that comes back with no network shows the last good copy and says so: the table, the fixtures and the prices are the copy\'s, each source is named, and the copy\'s time is the time it was read', sb0.loaded && sb0.table.length === 36 && dead.calls.length === 3 && sb.table.length === 36 && sb.odds.market.markets.length === 36 && sb.err.espn !== '' && sb.err.odds !== '' && sb.at.espn === Math.min(PA.copy.board.at, PA.copy.table.at) && sb.at.espn === T0 + 30 * MIN && sb.at.odds === PA.copy.market.at && PB.saves === 0);
      const slow = fakeNet({ year: 'hang', table: 'hang', market: 'hang' }), PC = phoneOf(slow, T0, { limit: { board: 40, table: 40, market: 40 } }), t = Date.now();
      await PC.R.tick(false);
      check('L8 every read has a time limit: a source that never answers is given up on (the request aborted) and named, and the page is not left waiting', Date.now() - t < 2000 && /no answer in/.test(PC.R.season().err.espn) && /no answer in/.test(PC.R.state.fail.market) && slow.signals.length === 3 && slow.signals.every(s => s.aborted) && PC.R.season().loaded === false);
      const odd = fakeNet({ year: 'garbled', table: { children: [] }, market: { markets: [] } }), PD = phoneOf(odd, T0);
      await PD.R.tick(false);
      check('L9 an answer that is not what was asked for (a body that is not JSON, a table with no rows, a market with no prices) is a failure, never a crash, never an empty season taken for a real one, and never kept as the copy', PD.R.season().loaded === false && PD.R.state.fail.board !== '' && /no table/.test(PD.R.state.fail.table) && /no prices/.test(PD.R.state.fail.market) && PD.copy === null);
      const quiet = fakeNet(NOW()), PE = phoneOf(quiet, T0, { rules: withRules({ odds: { show: false } }) });
      await PE.R.tick(false);
      check('L10 with the config\'s odds switch off the market is never asked', quiet.calls.length === 2 && !quiet.calls.some(u => /polymarket/.test(u)) && PE.R.season().odds === null); }
    /* B: the knockouts (last season's record as ESPN's answers): after Matchday 8 the pool is real */
    const KO = () => ({ year: F.scoreboard(REC), table: F.standings(REC.table), market: F.market(SNAP.odds), summary: id => F.summary(REC, id) });
    const TB = Date.parse('2026-06-10T12:00:00Z'), NB = fakeNet(KO()), PB2 = phoneOf(NB, TB);
    await PB2.R.tick(false);
    const sB = PB2.R.season(), scB = EN.score(sB, {});
    check('L11 after Matchday 8 the pool is real: the 24 clubs of the finished table with the bye on the first eight, the same clubs the record holds; the scoreboard\'s 45 knockout matches score as the replay does (266 in all, Paris Saint-Germain 55)', sB.poolFinal === true && same(sB.clubs, S.clubs) && sB.matches.length === 45 && sum(scB.log, e => e.pts) === 266 && scB.clubs[ID.PSG].pts === 55 && NB.calls.length === 3 && !NB.calls.some(u => /summary/.test(u)));
    /* the player rule: summaries, a few a tick, each once and kept for good */
    const NC = fakeNet(KO()), PC2 = phoneOf(NC, TB, { rules: PLAYERS_ON });
    await PC2.R.tick(false);
    const first = NC.calls.filter(u => /summary/.test(u)).map(u => /event=(\d+)/.exec(u)[1]);
    for (let i = 1; i < 20; i++) { PC2.T = TB + i * 15e3; await PC2.R.tick(false); }
    /* the same draft, clubs and players (the record's sample), scored on the season as the reader built it */
    const sums = NC.calls.filter(u => /summary/.test(u)), sC = PC2.R.season(), dC = JSON.parse(JSON.stringify(E.sampleDraft(S, TEAMS8)));
    const rowsC = EN.standings(sC, dC, { rules: PLAYERS_ON }).rows, rowsRec = E.standings(S, E.sampleDraft(S, TEAMS8), { rules: PLAYERS_ON }).rows;
    check('L12 with the player rule in force a summary is asked for each completed knockout match, three a read and the latest first, each once (45 in all); the assists they give are the record\'s 111', same(first, REC.matches.slice().sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : x.id < y.id ? 1 : -1)).slice(0, 3).map(m => m.id)) && sums.length === 45 && new Set(sums).size === 45 && sum(sC.assists, a => a.n) === 111 && sC.assists.length === 106 && LV.SUMMARIES_A_TICK === 3);
    check('L13 and the season read this way scores a draft exactly as the record does: the same eight totals, from clubs and from players (63, 55, 54, 48, 37, 32, 29, 21)', same(Array.from(rowsC).map(r => [r.team, r.pts, r.club, r.player]), Array.from(rowsRec).map(r => [r.team, r.pts, r.club, r.player])) && same(Array.from(rowsC).map(r => r.pts), [63, 55, 54, 48, 37, 32, 29, 21]) && same(Array.from(EN.standings(sC, dC, {}).rows).map(r => r.pts), [59, 48, 39, 34, 25, 23, 22, 16]) && same(Array.from(EN.sampleDraft(sC, TEAMS8).picks).map(p => p.club), E.sampleDraft(S, TEAMS8).picks.map(p => p.club)));
    { const ND = fakeNet(KO()), PD2 = phoneOf(ND, TB + 3600e3, { rules: PLAYERS_ON, copy: PC2.copy });
      await PD2.R.tick(false);
      check('L14 a summary is kept for good once read: a phone that has them asks for none again', Object.keys(PC2.copy.sums).length === 45 && !ND.calls.some(u => /summary/.test(u)) && sum(PD2.R.season().assists, a => a.n) === 111); }
    /* a match being played: the day's scoreboard every minute, laid over the year's */
    { const fin = REC.matches.filter(m => m.round === 'final')[0], KICK = Date.parse(fin.date), club = {}; REC.clubs.forEach(c => { club[c.id] = c; });
      const playing = F.scoreboard(REC); playing.events = playing.events.map(ev => (String(ev.id) === fin.id ? F.event({ id: fin.id, date: fin.date, slug: 'final', year: 2025, home: club[fin.home], away: club[fin.away], score: [1, 0], status: 'SECOND_HALF', clock: "67'" }) : ev));
      const full = { events: F.scoreboard(REC).events.filter(ev => String(ev.id) === fin.id) };
      const NE = fakeNet({ year: playing, table: F.standings(REC.table), market: F.market(SNAP.odds), day: d => (d === '20260530' ? full : { events: [] }) }), PE2 = phoneOf(NE, KICK + 67 * MIN);
      await PE2.R.tick(false);
      const sIn = PE2.R.season(), mIn = sIn.matches.filter(m => m.id === fin.id)[0], scIn = EN.score(sIn, {}), inPlay = PE2.R.playing().length;
      PE2.T += 30e3; await PE2.R.tick(false); const nHalf = NE.calls.length;
      PE2.T += 30e3; const chDay = await PE2.R.tick(false), sFt = PE2.R.season(), scFt = EN.score(sFt, {});
      check('L15 while a match is being played the season shows it as it stands and scores nothing for it yet; a minute later, and not before, that day\'s scoreboard is asked and laid over the year\'s, and the points of the finished match are there (the final\'s draw for both, the cup for the winner)', mIn.state === 'in' && mIn.completed === false && mIn.clock === "67'" && same(mIn.score, [1, 0]) && inPlay === 1 && sum(scIn.log, e => e.pts) === 266 - 14 && nHalf === 3 && chDay === true && same(NE.calls.slice(3), ['https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.champions/scoreboard?dates=20260530']) && sFt.matches.filter(m => m.id === fin.id)[0].completed === true && sum(scFt.log, e => e.pts) === 266 && scFt.clubs[ID.PSG].champion === true && sFt.matches.length === 45 && PE2.R.playing().length === 0);
      const at = clock => ({ events: [F.event({ id: fin.id, date: fin.date, slug: 'final', year: 2025, home: club[fin.home], away: club[fin.away], score: [1, 0], status: 'SECOND_HALF', clock })] });
      let minute = "67'";
      const NH = fakeNet({ year: playing, table: F.standings(REC.table), market: F.market(SNAP.odds), day: () => at(minute) }), PH = phoneOf(NH, KICK + 67 * MIN);
      await PH.R.tick(false);
      PH.T += MIN; const quiet = await PH.R.tick(false), nQuiet = NH.calls.length;
      minute = "69'"; PH.T += MIN; const moved = await PH.R.tick(false);
      check('L15b a minute in which nothing moved changes nothing on show (the day was asked, the page is not drawn again); the next minute\'s clock does', quiet === false && nQuiet === 4 && moved === true && NH.calls.length === 5 && PH.R.season().matches.filter(m => m.id === fin.id)[0].clock === "69'" && PH.R.playing().length === 1);
      const due = F.scoreboard(REC); due.events = due.events.map(ev => (String(ev.id) === fin.id ? F.event({ id: fin.id, date: fin.date, slug: 'final', year: 2025, home: club[fin.home], away: club[fin.away], status: 'SCHEDULED' }) : ev));
      const NF = fakeNet({ year: due, table: F.standings(REC.table), market: F.market(SNAP.odds), day: () => full }), PF = phoneOf(NF, KICK - 5 * MIN);
      await PF.R.tick(false); const before = PF.R.playing().length;
      PF.T = KICK + 2 * MIN; const during = PF.R.playing().length; await PF.R.tick(false); const asked = NF.calls.slice(3), done = PF.R.playing().length;
      const NG = fakeNet({ year: due, table: F.standings(REC.table), market: F.market(SNAP.odds), day: () => ({ events: [] }) }), PG = phoneOf(NG, KICK + 3 * 3600e3);
      await PG.R.tick(false); const late = PG.R.playing().length; PG.T = KICK + 4 * 3600e3 + MIN; const gone = PG.R.playing().length;
      check('L16 a kick-off that has passed counts as a match being played even while ESPN\'s year still lists it as scheduled, so the day is asked without waiting for the year\'s ten minutes; a match with no result stops counting four hours after its kick-off', before === 0 && during === 1 && same(asked, ['https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.champions/scoreboard?dates=20260530']) && done === 0 && PF.R.season().matches.length === 45 && late === 1 && gone === 0 && LV.PLAY_WINDOW === 4 * 3600e3, JSON.stringify([before, during, asked, done, late, gone])); }
    /* a club's squad */
    { const squadOf = id => F.roster(id, [{ id: 11, name: 'Player A', pos: 'G', num: 1 }, { id: 12, name: 'Player B', pos: 'F', num: 9 }]);
      const NS = fakeNet(Object.assign(KO(), { squad: squadOf })), PS = phoneOf(NS, TB);
      const a = await PS.R.squad(ID.PSG), b = await PS.R.squad(ID.PSG), calls = NS.calls.slice();
      NS.routes.squad = () => 'down'; const c = await PS.R.squad(ID.ARS);
      PS.T = TB + 25 * 3600e3; const d = await PS.R.squad(ID.PSG);
      check('L17 a club\'s squad is asked of ESPN when its sheet wants it, once a day at most, and kept on the phone; a squad that cannot be read is null (the sheet falls back on the players the season holds) and a kept one outlives a failure', same(calls, ['https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.champions/teams/' + ID.PSG + '/roster']) && same(Array.from(a).map(p => [p.id, p.name, p.pos, p.num]), [['11', 'Player A', 'G', '1'], ['12', 'Player B', 'F', '9']]) && b === a && c === null && same(d, a) && PS.R.season().squads[ID.PSG].length === 2 && PS.copy.squads[ID.PSG].list.length === 2); }
    check('L18 the reader is one module handed its fetch: it imports the engine and the feeds alone and touches no window, document, storage or clock of its own', same((rd('src/ucl/live.js').match(/^import .*$/gm) || []), ["import { RULES, SEASON, fromEvents, ms, sid } from './engine.js';", "import { fromStandings, leagueDone, poolOf, fromSummary, fromRoster, fromMarket } from './feeds.js';"]) && !/window\.|document\.|localStorage|Date\.now|\bfetch\(/.test(bare(rd('src/ucl/live.js')).replace(/env\.fetch\(/g, '')) && /fetch: \(u, o\) => window\.fetch\(u, o\), now: \(\) => Date\.now\(\), load: Store\.liveCopy, save: Store\.keepLiveCopy/.test(rd('src/ucl/model.js')));

    /* ---------- the page on this season ---------- */
    console.log('--- L2 this season on the page');
    const livePhone = async (routes, t0, opt) => {
      const o = opt || {}, A2 = await bootApp(Object.assign({ clean: false, images: 'own' }, o.boot));
      const N = fakeNet(routes); let T = t0;
      class FDate extends Date { constructor(...a) { if (a.length) super(...a); else super(T); } static now() { return T; } }
      A2.ctx.Date = FDate; vm.runInContext('Date = this.Date', A2.ctx);
      Object.assign(A2.ctx, { AbortController, encodeURIComponent, Uint32Array, crypto: { getRandomValues: a => { a[0] = (N.rnd = (N.rnd || 0) + 1) * 2654435761 >>> 0; return a; } }, matchMedia: () => ({ matches: true }) });
      A2.ctx.window.fetch = N.fetch; A2.ctx.window.MW = { render() { N.renders = (N.renders || 0) + 1; }, refreshSheet() { N.refreshed = (N.refreshed || 0) + 1; }, closeSheet() { } };
      return { A: A2, N, M: A2.M, page: A2.page, sheet: A2.sheet, at: t => { T = t; }, V: () => A2.M.model.view(), read: force => A2.M.model.liveTick(force) };
    };
    const LP = await livePhone(NOW(), T0);
    LP.M.model.setSeason('2026-27');
    const pre = LP.page.render('favourites');
    check('L19 nothing is read until the page shows this season and its reader is asked: opening it draws what the phone has (nothing yet) and asks nothing', LP.N.calls.length === 0 && /The table has not been read yet/.test(pre) && /The table has not been read yet/.test(LP.page.render('draft')) && /No draft yet/.test(LP.page.render('table')));
    const got = await LP.read(false);
    const fav = LP.page.render('favourites'), favRows = [...fav.matchAll(/<div class="ucl-fv">[\s\S]*?<b class="t-lab">([^<]*)<\/b>[\s\S]*?(?:<b class="fg t-sfig">([^<]*)<\/b>|<span class="fg t-meta">([^<]*)<\/span>)<\/div>/g)].map(m => [unesc(m[1]), m[2] || m[3]]);
    const byPrice = SNAP.odds.slice().sort((x, y) => y.price - x.price), pctOf = p => { const micro = parseInt(p.toFixed(6).replace('.', ''), 10), t = Math.floor((micro + 500) / 1000); return (t >= 100 ? String(Math.floor((micro + 5000) / 10000)) : Math.floor(t / 10) + (t % 10 ? '.' + (t % 10) : '')) + '%'; };   /* a second method: the price's own decimals and whole-number arithmetic, a half always up */
    { const pc = LP.M.views.pct, HALVES = [[0.225, '23%'], [0.195, '20%'], [0.125, '13%'], [0.145, '15%']];
      const range = []; for (let i = 0; i <= 2000; i++) range.push(i / 2000);   /* every price a market of half-thousandth mids can show */
      check('L20a a price is shown from whole numbers, so a half always goes the same way: 0.225 is 23%, 0.195 is 20%, 0.125 is 13% and 0.145 is 15% (not the 14% its binary fraction gave); one decimal below 10%, a half up there too; each figure rounded once; and every half-thousandth price from 0 to 1 agrees with the second method', HALVES.every(h => pc(h[0]) === h[1] && pctOf(h[0]) === h[1]) && pc(0.0145) === '1.5%' && pc(0.0155) === '1.6%' && pc(0.0005) === '0.1%' && pc(0.0004) === '0%' && pc(0) === '0%' && pc(1) === '100%' && pc(0.07) === '7%' && pc(0.0994) === '9.9%' && pc(0.0996) === '10%' && pc(0.1445) === '14%' && pc(0.1455) === '15%' && pc(0.225 + 0.002 + 0.003) === '23%' && range.every(p => pc(p) === pctOf(p)), HALVES.map(h => h[0] + ' ' + pc(h[0])).join(', ') + ' | ' + range.filter(p => pc(p) !== pctOf(p)).slice(0, 4).join(' ')); }
    check('L20 Favourites this season: every club left in by Polymarket\'s price, as a percentage (whole above 10%, one decimal below), the dearest first, under "To win it"; the source and the time read as one small line, linked to the market', got === true && LP.N.calls.length === 3 && /<h2 class="t-sec">To win it<\/h2>/.test(fav) && favRows.length === 36 && same(favRows.map(r => r[1]), byPrice.map(o => pctOf(o.price))) && same(favRows.slice(0, 4), [['Barcelona', '23%'], ['Real Madrid', '20%'], ['Paris Saint-Germain', '15%'], ['Arsenal', '13%']]) && /<footer class="k-box-f t-meta"><a class="ucl-src" href="https:\/\/polymarket\.com\/event\/uefa-champions-league-2027-champion-20260701202025549" target="_blank" rel="noopener">Polymarket, [^<]+<\/a><\/footer>/.test(fav) && !/Holding the winner/.test(fav) && !/League phase (finish|so far)/.test(fav), JSON.stringify(favRows.slice(0, 3)));
    const mt = LP.page.render('matches'), br2 = LP.page.render('bracket'), tb = LP.page.render('table');
    check('L21 before the league phase ends: the Table gives the dates and no draft; Matches shows the next matchday\'s fixtures with their kick-off times and no owners; the Bracket is open, with no bye given yet; the head has the season switch on this season, no stepper and no rail of lights (there is nothing to step through yet), and names the league phase', /No draft yet/.test(tb) && !/Go to the draft/.test(tb) && /Dates/.test(tb) && count(mt, /<div class="ucl-mx pre"/g) === 18 && count(mt, /<section class="k-box ucl-day"/g) === 2 && !/chip ucl-own/.test(mt) && count(mt, /class="ko t-sfig"/g) === 18 && count(br2, /class="open"/g) === 23 && !/<span class="chip">Bye<\/span>/.test(br2) && /data-ucl-season="2026-27" aria-selected="true"/.test(tb) && !/data-ucl-step/.test(tb) && /<b class="ucl-sn t-lab">League phase<\/b>/.test(tb) && !/ucl-rail|ucl-rl/.test(tb) && /class="ucl-sky bare"/.test(tb) && !/ucl-note/.test(tb) && !/REPLAY|LIVE/.test(tb));
    /* the mock */
    const DL = LP.M.draft, dr0 = LP.page.render('draft');
    check('L22 the Draft tab offers the wheel on the table as it stands and marks it: MOCK in the state pill, there and nowhere else', DL.phase(LP.V()) === 'wheel' && DL.hand(LP.V()).mock === true && DL.hand(LP.V()).key === '2026-27-mock' && /<span class="state k-pill ucl-pill">MOCK<\/span>/.test(dr0) && !/MOCK/.test(tb) && /ucl-wh/.test(dr0) && !/Use the sample draft/.test(dr0));
    DL.spinRest(LP.V(), E.uniformInt(E.mulberry32(11)));
    const mockKept = () => (JSON.parse(LP.A.store['emt-ucl'] || '{}').drafts || {})['2026-27-mock'];
    vm.runInContext('void 0', LP.A.ctx);
    { let click = null; DL.mountDraft({ addEventListener(t, f) { if (t === 'click') click = f; }, querySelector: () => null, querySelectorAll: () => [] });
      click({ target: { closest: sel => (sel === '[data-ucl-do]' ? { disabled: false, getAttribute: () => 'go' } : null) }, stopPropagation() { } });
      const bd = LP.page.render('draft'), tl = [...bd.matchAll(/<button type="button" class="ucl-tile[^"]*" data-open="ucl:club:(\d+)"[^>]*>[\s\S]*?<span class="ft">([\s\S]*?)<\/span><\/button>/g)].map(m => [m[1], (/<b>([^<]*)<\/b>/.exec(m[2]) || [])[1] || '', /Bye/.test(m[2])]);
      const price = id => { const c = SNAP.clubs.filter(x => x.id === id)[0], o = SNAP.odds.filter(x => FD.fold(x.title) === FD.fold(c.name) || FD.ALIAS[FD.fold(x.title)] === FD.fold(c.name))[0]; return o ? pctOf(o.price) : ''; };
      check('L23 the mock board is the first 24 of the table as it stands, each tile with its price and the bye on the first eight, sortable by place or by price', DL.phase(LP.V()) === 'board' && tl.length === 24 && same(tl.map(t => t[0]), SNAP.table.slice(0, 24).map(r => r.id)) && tl.every((t, i) => t[1] === price(t[0]) && t[1] !== '' && t[2] === (i < 8)) && /data-ucl-sort="place" aria-selected="true"/.test(bd) && /data-ucl-sort="price" aria-selected="false"/.test(bd) && mockKept().drawn.length === 8);
      click({ target: { closest: sel => (sel === '[data-ucl-sort]' ? { getAttribute: () => 'price' } : null) }, stopPropagation() { } });
      const sorted = [...LP.page.render('draft').matchAll(/data-open="ucl:club:(\d+)"/g)].map(m => m[1]), P = FD.prices(LP.V().season.odds.market, LP.V().season.clubs).by;
      check('L24 sorted by price the dearest club comes first', sorted.length === 24 && sorted.every((id, i) => i === 0 || P[sorted[i - 1]] >= P[id]) && sorted[0] === SNAP.clubs.filter(c => c.name === 'Barcelona')[0].id);
      LP.M.model.ST.sort = 'place'; }
    /* the club's sheet this season: the price, and the squad from ESPN when the player rule is on */
    { const top = SNAP.table[0].id, noRule = LP.sheet.render('club:' + top);
      check('L25 a club\'s sheet this season: marked Mock, its record from the table, its price under "To win it", no first opponent while none is drawn, and with the player rule off (this season\'s setting) no player to choose', /<span class="chip">Mock<\/span>/.test(noRule) && /To win it/.test(noRule) && /Polymarket/.test(noRule) && !/First opponent/.test(noRule) && !/Choose a player/.test(noRule) && /data-ucl-pick>Pick /.test(noRule) && LP.V().rules.players.on === false);
      LP.M.store.keepRule(true); LP.M.model.touch();
      LP.N.routes.squad = id => F.roster(id, [{ id: 501, name: 'Keeper One', pos: 'G', num: 1 }, { id: 502, name: 'Forward Nine', pos: 'F', num: 9 }]);
      const reading = LP.sheet.render('club:' + top), n0 = LP.N.calls.length;
      LP.sheet.mount({ __ucl: true }, 'club:' + top);
      await new Promise(r => setTimeout(r, 20));
      const withSquad = LP.sheet.render('club:' + top);
      LP.sheet.mount({ __ucl: true }, 'club:' + top); await new Promise(r => setTimeout(r, 10));
      check('L26 with the player rule on, the sheet asks ESPN for the club\'s squad when it opens, once, says it is reading, and lists the squad with each player\'s position and number when it is in', /Reading the squad/.test(reading) && !/ucl-pl"/.test(reading) && LP.N.calls.length === n0 + 1 && /teams\/\d+\/roster$/.test(LP.N.calls[n0]) && LP.N.refreshed >= 1 && /data-ucl-player="501" data-name="Keeper One"/.test(withSquad) && /G, number <b>1<\/b>/.test(withSquad) && /data-ucl-pick disabled/.test(withSquad));
      const other = SNAP.table[1].id; LP.N.routes.squad = () => 'down';
      LP.sheet.mount({ __ucl: true }, 'club:' + other); await new Promise(r => setTimeout(r, 20));
      const failed = LP.sheet.render('club:' + other), n1 = LP.N.calls.length;
      LP.sheet.mount({ __ucl: true }, 'club:' + other); await new Promise(r => setTimeout(r, 10));
      check('L27 a squad ESPN does not send is said so, with Try again, and is not asked for again on its own', /ESPN did not send the squad/.test(failed) && /data-ucl-squad="\d+">Try again</.test(failed) && LP.N.calls.length === n1);
      LP.M.store.keepRule(false); LP.M.model.touch(); }
    /* a source down, on the page */
    const noteOf = h => plain((/<p class="ucl-note t-meta" role="status">[\s\S]*?<\/p>/.exec(h) || [''])[0]), spansOf = h => count((/<p class="ucl-note[\s\S]*?<\/p>/.exec(h) || [''])[0], /<span>/g);
    LP.N.routes.market = 'down'; LP.at(T0 + 11 * MIN); await LP.read(false);
    const one = LP.page.render('favourites');
    LP.N.routes.table = 503; LP.at(T0 + 22 * MIN); await LP.read(false);
    const two = LP.page.render('favourites');
    check('L28 when a source does not answer the page says which and gives its copy\'s time, a notice a line: Polymarket alone, then ESPN too with a copy of another time (two notices, each with its own time); the prices and the table stay on show', /^Polymarket did not answer\. Copy from [^.]+\.$/.test(noteOf(one)) && spansOf(one) === 1 && /^ESPN did not answer\. Copy from ([^.]+)\. Polymarket did not answer\. Copy from ([^.]+)\.$/.test(noteOf(two)) && spansOf(two) === 2 && (m => m[1] !== m[2])(/Copy from ([^.]+)\. Polymarket did not answer\. Copy from ([^.]+)\./.exec(noteOf(two))) && count(two, /<div class="ucl-fv">/g) === 36 && /To win it/.test(two), noteOf(one) + ' | ' + noteOf(two));
    { const both = await livePhone(NOW(), T0); both.M.model.setSeason('2026-27'); await both.read(false);
      Object.assign(both.N.routes, { year: 'down', table: 'down', market: 'down' }); both.at(T0 + 11 * MIN); await both.read(false);
      const h = both.page.render('table');
      check('L28b when neither answers and both copies are of one time it is said once, for the two together', /^ESPN and Polymarket did not answer\. Copy from [^.]+\.$/.test(noteOf(h)) && spansOf(h) === 1 && /No draft yet/.test(h), noteOf(h)); }
    { const dead = await livePhone({ year: 'down', table: 'down', market: 'down' }, T0); dead.M.model.setSeason('2026-27'); await dead.read(false);
      const t = noteOf(dead.page.render('table'));
      check('L29 on a phone that has never read anything the dead sources are named once and nothing is made up: no table, no prices, no draft to make', t === 'ESPN and Polymarket did not answer. Nothing to show yet.' && /The table has not been read yet/.test(dead.page.render('draft')) && /The table has not been read yet/.test(dead.page.render('favourites')) && /No fixtures to show yet/.test(dead.page.render('matches')), t);
      const half = await livePhone({ year: 'down', table: 'down', market: F.market(SNAP.odds) }, T0); half.M.model.setSeason('2026-27'); await half.read(false);
      check('L29a one dead source with nothing kept is named alone', noteOf(half.page.render('table')) === 'ESPN did not answer. Nothing to show yet.', noteOf(half.page.render('table'))); }
    /* the days between Matchday 8 and the play-off draw: the 24 are known, no knockout fixture exists yet */
    { const BP = await livePhone({ year: F.leagueFixtures(SNAP, { done: true }), table: F.standings(F.finishedTable(SNAP)), market: F.market(SNAP.odds) }, Date.parse('2027-01-28T10:00:00Z'));
      BP.M.model.setSeason('2026-27'); await BP.read(false);
      const t = BP.page.render('table'), b = (BP.M.model.ST.round = 'round-of-16', BP.page.render('bracket')), d = BP.page.render('draft');
      check('L29b between Matchday 8 and the play-off draw the head stands at The draft (its name alone: the rail of lights waits for the first knockout fixtures), the Table offers the draft, no fixture is made up, the top eight wait in the Last 16 with their bye and the wheel is the real one', BP.V().season.poolFinal === true && same(BP.V().season.clubs.map(c => c.id), SNAP.table.slice(0, 24).map(r => r.id)) && /<b class="ucl-sn t-lab">The draft<\/b>/.test(t) && !/ucl-rail|ucl-rl/.test(t) && /Go to the draft/.test(t) && /No fixtures to show yet/.test(BP.page.render('matches')) && count(b, /<span class="chip">Bye<\/span>/g) === 8 && /ucl-wh/.test(d) && !/MOCK/.test(d) && BP.M.draft.hand(BP.V()).mock === false);
      BP.M.model.ST.round = ''; }
    /* the play-off fixtures exist: the rail of lights comes in, at its second light */
    { const NP = await livePhone({ year: F.playoffNight(SNAP, { played: 0, live: 0 }), table: F.standings(F.finishedTable(SNAP)), market: F.market(SNAP.odds) }, Date.parse('2027-02-01T10:00:00Z'));
      NP.M.model.setSeason('2026-27'); await NP.read(false);
      const t = NP.page.render('table');
      check('L29c once the first knockout stop has matches the rail of ten lights is on the head, lit at that stop', /<b class="ucl-sn t-lab">Play-off first legs<\/b>/.test(t) && /<div class="ucl-rl"><div class="ucl-rail"><i class="past"><\/i><i class="now"><\/i>(?:<i><\/i>){8}<\/div><\/div>/.test(t) && !/data-ucl-play|data-ucl-step/.test(t) && count(NP.page.render('matches'), /<div class="ucl-mx pre"/g) === 8, (/<div class="ucl-rl">[\s\S]*?<\/div><\/div>/.exec(t) || [''])[0]); }
    /* after Matchday 8, and after the draft */
    const KP = await livePhone(KO(), TB, { boot: { store: { 'emt-ucl': JSON.stringify({ v: 1, drafts: { '2026-27-mock': mockKept() } }) } } });
    KP.M.model.setSeason('2026-27'); await KP.read(false);
    const kd = KP.M.draft, keptK = k => (JSON.parse(KP.A.store['emt-ucl'] || '{}').drafts || {})[k];
    const hadMock = !!keptK('2026-27-mock'), dropped = kd.dropMock(KP.V());
    check('L30 after Matchday 8 the pool is the real 24: the mock is thrown away, the Table offers the draft, the Draft tab is the real one (no MOCK), and the top eight wait in the Last 16 with their bye', hadMock && dropped && keptK('2026-27-mock') === undefined && kd.hand(KP.V()).mock === false && kd.hand(KP.V()).key === '2026-27' && /<a class="btn ucl-go" href="#\/ucl\/draft">Go to the draft<\/a>/.test(KP.page.render('table')) && !/MOCK/.test(KP.page.render('draft')) && KP.V().kind === 'none');
    kd.spinRest(KP.V(), E.uniformInt(E.mulberry32(5)));
    { let g = 0; while (!E.complete({ pool: keptK('2026-27').pool, teams: keptK('2026-27').drawn, picks: keptK('2026-27').picks }) && g++ < 30) { const free = REC.clubs.filter(c => !keptK('2026-27').picks.some(p => p.club === c.id))[0]; kd.pickClub(KP.V(), free.id, null); } }
    const lv = KP.V(), ltab = KP.page.render('table'), lrows = tableRows(ltab), order = keptK('2026-27').drawn;
    check('L31 after the draft everything is as in the replay, on what ESPN says now: the Table is the engine\'s for the real draft (48, 34, 39, 16, 25, 59, 23, 22 in pick order with the player rule off, this season\'s setting), the head stands at the latest stop, and the other tabs have their owners', lv.kind === 'real' && lv.replay === false && same(order.map(t => lrows.filter(r => r.team === t)[0].pts), [48, 34, 39, 16, 25, 59, 23, 22]) && lrows.every(r => r.club === null) && /<b class="ucl-sn t-lab">The final<\/b>/.test(ltab) && count(ltab, /<i class="past">/g) === 9 && !/data-ucl-step/.test(ltab) && !/Sample draft|Your draft|REPLAY/.test(ltab) && count(KP.page.render('matches'), /chip ucl-own/g) === 2 && /<h2 class="t-sec">Holding the winner<\/h2>/.test(KP.page.render('favourites')) && count(KP.page.render('favourites'), /<div class="ucl-hw k-lane/g) === 8 && count(KP.page.render('bracket'), /class="held"/g) === 23);
    { const again = await livePhone(KO(), TB, { boot: { store: { 'emt-ucl': KP.A.store['emt-ucl'], 'emt-ucl-live': KP.A.store['emt-ucl-live'] } } });
      const fresh = await livePhone(KO(), TB, { boot: { store: { 'emt-ucl-live': KP.A.store['emt-ucl-live'] } } });
      check('L32 the page opens on 2025/26 at The final until a real draft of this season is on the phone, and on this season from then on; the copy it opens on is the phone\'s, with nothing asked', again.V().id === '2026-27' && again.V().kind === 'real' && again.N.calls.length === 0 && fresh.V().id === '2025-26' && fresh.V().at === 9 && fresh.N.calls.length === 0 && !!KP.A.store['emt-ucl-live']); }
    /* a match being played, on the page */
    { const fin = REC.matches.filter(m => m.round === 'final')[0], club = {}; REC.clubs.forEach(c => { club[c.id] = c; });
      const playing = F.scoreboard(REC); playing.events = playing.events.map(ev => (String(ev.id) === fin.id ? F.event({ id: fin.id, date: fin.date, slug: 'final', year: 2025, home: club[fin.home], away: club[fin.away], score: [1, 0], status: 'SECOND_HALF', clock: "67'" }) : ev));
      const GP = await livePhone(Object.assign(KO(), { year: playing }), Date.parse(fin.date) + 67 * MIN, { boot: { store: { 'emt-ucl': KP.A.store['emt-ucl'] } } });
      GP.M.model.setSeason('2026-27'); await GP.read(false);
      const gm = GP.page.render('matches');
      check('L33 while a match is being played the state pill says LIVE and its row shows the score and the minute, with nothing taken from it yet', /<span class="state k-pill live ucl-pill" role="img" aria-label="A match is being played"><i><\/i>LIVE<\/span>/.test(gm) && /<div class="ucl-mx live"/.test(gm) && /<b class="lv">[\s\S]*?67(?:'|&#39;)<\/b>/.test(gm) && count(gm, /class="sc t-sfig">/g) === 2 && !/class="tk"/.test(gm) && /<b class="ucl-sn t-lab">The final<\/b>/.test(gm)); }
    /* a read must not cut a spin short or wipe a search */
    { const SP = await livePhone(NOW(), T0); SP.M.model.setSeason('2026-27'); await SP.read(false);
      SP.A.ctx.matchMedia = () => ({ matches: false });
      let click = null; SP.M.draft.mountDraft({ addEventListener(t, f) { if (t === 'click') click = f; }, querySelector: () => null, querySelectorAll: () => [] });
      const idle = SP.M.draft.spinning();
      click({ target: { closest: sel => (sel === '[data-ucl-do]' ? { disabled: false, getAttribute: () => 'spin' } : null) }, stopPropagation() { } });
      const turning = SP.M.draft.spinning(), keptNow = ((JSON.parse(SP.A.store['emt-ucl'] || '{}').drafts || {})['2026-27-mock'] || {}).drawn || [];
      SP.page.render('draft');   /* a draw of the page ends the spin (and its timer) */
      const beat = /liveTick\(false\)\.then\(changed => \{([\s\S]*?)\}, \(\) => \{ \}\);/.exec(rd('src/pages/ucl.js'));
      check('L35 while the wheel turns the draft says so, and the reader\'s beat draws nothing over it (the spin\'s own end draws the page); a sheet whose search is in use is left as it is', idle === false && turning === true && keptNow.length === 1 && SP.M.draft.spinning() === false && !!beat && /if \(!changed \|\| !onPage\(\) \|\| spinning\(\)\) return;\s*redraw\(\); if \(window\.MW && !typing\(\)\) window\.MW\.refreshSheet\(\);/.test(beat[1]) && /const typing = \(\) => \{ const f = document\.querySelector\('\.sheet \.ucl-find-in'\); return !!f && \(f\.value !== '' \|\| document\.activeElement === f\); \};/.test(rd('src/pages/ucl.js')), JSON.stringify([idle, turning, keptNow.length, !!beat])); }
    /* the demo reads nothing */
    { const DM2 = await bootApp({ demo: true }); let asked = 0; DM2.ctx.window.fetch = () => { asked++; return Promise.reject(new Error('the demo must not ask')); };
      const r = await DM2.M.model.liveTick(true), q = await DM2.M.model.liveSquad('160');
      check('L34 the demo never reads any of it: asked to read, it answers at once that nothing changed, and no request is made', r === false && q === null && asked === 0 && same(DM2.M.model.seasons().map(s => s.id), ['2025-26'])); }
  }

  later();
})().catch(e => { console.error(e); console.log('1 FAILED (the page threw)'); process.exit(1); });

function later() {
  /* ---------- K the night skin ---------- */
  console.log('--- K the night skin');
  const PAL = rd('src/css/03-palettes.css'), UCSS = rd('src/css/63-ucl.css'), CSSDIR = path.join(MW, 'src', 'css');
  const decl = body => { const o = {}; TK.strip(body).split(';').forEach(d => { const i = d.indexOf(':'); if (i > 0 && d.slice(0, i).trim().startsWith('--')) o[d.slice(0, i).trim()] = d.slice(i + 1).trim(); }); return o; };
  const scope = [...TK.strip(UCSS).matchAll(/(?<=^|\})\s*body\[data-page="ucl"\]\{([^}]*)\}/g)].map(m => decl(m[1]));
  const MID = TK.blocks(PAL, 'html[data-pal="matchnight"]'), DAY = TK.blocks(PAL, 'html[data-pal][data-theme="light"]'), NIGHT = TK.blocks(UCSS, 'body[data-page="ucl"]');
  check('K1 the page\'s scope opens with Midnight\'s own block, token for token (' + Object.keys(MID).length + ' tokens), so the page is dark in both themes', scope.length === 2 && same(Object.keys(scope[0]).sort(), Object.keys(MID).sort()) && Object.keys(MID).every(k => scope[0][k] === MID[k]) && /color-scheme:dark/.test(TK.strip(UCSS).split('}')[0]), Object.keys(MID).filter(k => scope[0] && scope[0][k] !== MID[k]).join(' '));
  check('K2 every token Daylight changes is set again under the page\'s scope: nothing of the light theme reaches the page, its tabs, the bottom bar or a sheet over it', Object.keys(DAY).every(k => k in NIGHT), Object.keys(DAY).filter(k => !(k in NIGHT)).join(' '));
  const OWN = Object.keys(scope[1] || {}).filter(k => k.indexOf('--ucl-') === 0), MOVED = Object.keys(scope[1] || {}).filter(k => k.indexOf('--ucl-') !== 0);
  check('K3 the night changes the ground, the surfaces, the lines, the accent and the elevation, and adds tokens of its own; the text colours and the status colours stay Midnight\'s (white, the one grey, green, amber, red)', same(MOVED.sort(), ['--acc', '--acc-ct', '--acc-tx', '--bar', '--base', '--card', '--chrome-hair', '--disc-tx', '--el-card', '--el-hero', '--el-raised', '--el-sheet', '--hair', '--hairline', '--hue', '--line', '--lit', '--mine-bg', '--mine-line', '--p500', '--p900', '--pal-scrim', '--raised', '--scrim', '--top', '--wash-s']) && same(OWN.sort(), ['--ucl-edge', '--ucl-flood', '--ucl-royal', '--ucl-royal-hi', '--ucl-silver']) && ['--tx', '--tx2', '--tx3', '--tx4', '--num2', '--win', '--loss', '--doubt', '--gold', '--live', '--you'].every(k => NIGHT[k] === MID[k]), MOVED.sort().join(' '));
  const rgb = h => CL.parseColor(h).slice(0, 3), cr = (a, b) => CL.contrast(rgb(a), rgb(b));
  const SURF = ['--base', '--bar', '--card', '--raised', '--top'];
  check('K4 a figure reads 7:1 in white and in the one grey on every surface of the night up to the strongest, a status colour too; the quiet grey 4.5:1', SURF.every(s => cr(NIGHT['--tx'], NIGHT[s]) >= 7 && cr(NIGHT['--tx2'], NIGHT[s]) >= 7 && cr(NIGHT['--tx4'], NIGHT[s]) >= 4.5 && ['--win', '--loss', '--doubt', '--gold'].every(k => cr(NIGHT[k], NIGHT[s]) >= 7)), SURF.map(s => s + ' ' + cr(NIGHT['--tx2'], NIGHT[s]).toFixed(2)).join(', '));
  check('K5 royal blue is the active state: white on it reads 7:1 (a season\'s label is a number), it is the fill of the accent and of a button, and neither it nor any surface is the app\'s purple', cr(NIGHT['--acc-tx'], NIGHT['--acc']) >= 7 && NIGHT['--acc'] === NIGHT['--ucl-royal'] && NIGHT['--p500'] === NIGHT['--ucl-royal'] && NIGHT['--acc-tx'] === '#FFFFFF' && !CL.isPurple(rgb(NIGHT['--acc'])) && !CL.isPurple(rgb(NIGHT['--ucl-royal-hi'])) && SURF.every(s => !CL.isPurple(rgb(NIGHT[s]))) && (h => h >= 215 && h <= 235)(CL.hsl(rgb(NIGHT['--acc'])).h), cr(NIGHT['--acc-tx'], NIGHT['--acc']).toFixed(2));
  check('K6 the ground is a near black navy and each surface a step above the one before', (L => L[0] < 0.006 && L.every((v, i) => i === 0 || v > L[i - 1]))(['--base', '--bar', '--card', '--raised', '--top', '--line'].map(s => CL.luminance(rgb(NIGHT[s])))) && rgb(NIGHT['--base'])[2] > rgb(NIGHT['--base'])[0] * 3);
  /* nothing leaks: every rule of the stylesheet is the page's own */
  const sels = [...TK.strip(UCSS).replace(/@media[^{]*\{/g, '').matchAll(/([^{}]+)\{/g)].map(m => m[1].trim()).filter(Boolean);
  const stray = [].concat(...sels.map(x => x.split(',').map(y => y.trim()))).filter(x => !/^body\[data-page="ucl"\]/.test(x) && !/^\.ucl[-\w]*/.test(x) && !/^\.sheet\.sk-ucl\b/.test(x) && !/^\.(chip|btn)\.ucl-/.test(x));
  const others = fs.readdirSync(CSSDIR).filter(f => /\.css$/.test(f) && f !== '63-ucl.css');
  check('K7 every rule of the stylesheet is the page\'s own (' + sels.length + ' rules under body[data-page="ucl"], .ucl and its sheet), it names no theme and no palette, and no other stylesheet styles the page', stray.length === 0 && !/data-theme|data-pal/.test(UCSS) && others.every(f => !/\.ucl-|data-page="ucl"|sk-ucl/.test(fs.readFileSync(path.join(CSSDIR, f), 'utf8'))) && fs.readdirSync(CSSDIR).filter(f => /\.css$/.test(f)).sort().pop() === '65-stats.css', stray.slice(0, 5).join(' | '));
  check('K8 the page\'s tokens are set on the element the router marks (body[data-page="ucl"], which src/main.js writes from the address) and the ground is the page\'s: a floodlight from the top, gone within 240 px', /document\.body\.dataset\.page = r\.page/.test(rd('src/main.js')) && /body\[data-page="ucl"\] #app\{background:radial-gradient\(ellipse \d+% 150px at 50% -24px,rgba\(var\(--ucl-flood\),\.\d+\) 0,[^}]*,radial-gradient\(ellipse \d+% 240px at 50% 0,rgba\(var\(--ucl-flood\),\.\d+\) 0,[^}]*rgba\(var\(--ucl-flood\),0\) 100%\),var\(--base\)\}/.test(UCSS));
  check('K9 nothing twinkles and one thing moves: the stylesheet has no animation and no keyframes (the wheel turns on a transition)', !/@keyframes|animation\s*:/.test(TK.strip(UCSS)));
  {
    const P2 = pure('palette.js'), lanesOf = Object.keys(P2.SLOTS.matchnight).filter(k => k !== 'light').map(k => P2.SLOTS.matchnight[k][3] || P2.SLOTS.matchnight[k][1]);
    const MK0 = pure('ucl/marks.js'), every = []; for (let r = 0; r <= 255; r += 51) for (let g = 0; g <= 255; g += 51) for (let b = 0; b <= 255; b += 51) every.push('#' + [r, g, b].map(v => (v < 16 ? '0' : '') + v.toString(16)).join('').toUpperCase());
    const allLanes = [].concat(...Object.keys(P2.SLOTS).map(pal => Object.keys(P2.SLOTS[pal]).map(k => P2.SLOTS[pal][k]).filter(Array.isArray).map(a => a.filter(x => /^#[0-9a-f]{6}$/i.test(String(x)))))).reduce((a, b) => a.concat(b), []);
    const W = c => MK0.wheelColours(c), okW = c => { const w = W(c); return cr('#FFFFFF', w.fill) >= 4.5 && w.share <= MK0.WHEEL_SHARE && w.band === c.toUpperCase() && (w.share === MK0.WHEEL_SHARE || cr('#FFFFFF', MK0.mix(c, MK0.NIGHT_GROUND, Math.min(MK0.WHEEL_SHARE, w.share + 0.02))) < 4.5); };
    check('K10 a manager\'s colour is ownership and never a status. On the wheel it is set into the night: his segment is his colour mixed toward the night\'s ground (six parts in ten where his name then reads 4.5:1 in white, less only for a colour too light for that) and the full colour is the band at the rim. Measured for the eight lanes, for white (you), for every lane of every palette (' + allLanes.length + ') and for ' + every.length + ' colours across the whole range, so for any league\'s colours. No lane is the app\'s purple; his chip is the kit\'s quiet chip with his colour as a 3 px bar at its left edge',
      lanesOf.length === 8 && lanesOf.concat('#FFFFFF', allLanes, every).every(okW) && lanesOf.filter(c => W(c).share === MK0.WHEEL_SHARE).length >= 5 && W('#FFFFFF').share < 0.5 && W('#FFFFFF').share > 0.3 && W('#000000').share === MK0.WHEEL_SHARE && MK0.WHEEL_SHARE >= 0.55 && MK0.WHEEL_SHARE <= 0.65
      && MK0.NIGHT_GROUND === NIGHT['--base'] && MK0.NIGHT_TEXT === NIGHT['--tx'] && MK0.NIGHT_YOU === NIGHT['--you'] && MK0.mix('#FFFFFF', '#000000', 0.5) === '#808080' && W('nonsense').band === '#B9C1D0'
      && lanesOf.every(c => !CL.isPurple(rgb(c))) && /\.ucl-wh text\{[^}]*fill:var\(--tx\)/.test(UCSS) && /\.ucl-wh \.seps path\{fill:none;stroke:var\(--base\)/.test(UCSS) && /\.ucl-wh \.rim\{fill:none;stroke:var\(--ucl-silver\)/.test(UCSS)
      && /\.chip\.ucl-own\{--mc:var\(--tx4\);--chip-tx:var\(--tx\);position:relative;overflow:hidden;padding-left:10px\}\s*\.chip\.ucl-own::before\{content:'';position:absolute;left:0;top:0;bottom:0;width:3px;background:var\(--mc\)\}/.test(UCSS) && !/\.chip\.ucl-own\{[^}]*--chip-bg/.test(UCSS),
      lanesOf.concat('#FFFFFF').map(c => c + ' ' + W(c).share + ' ' + W(c).fill + ' ' + cr('#FFFFFF', W(c).fill).toFixed(2)).join(', ') + ' | failing: ' + lanesOf.concat('#FFFFFF', allLanes, every).filter(c => !okW(c)).slice(0, 5).join(' '));
    const MK = pure('ucl/marks.js'), clubs = REC.clubs.concat(SNAP.clubs);
    const marks = clubs.map(c => ({ c, m: MK.markColours(c) }));
    check('K11 our own club mark is the app\'s club mark drawing with the club\'s two colours: for all ' + clubs.length + ' clubs of the two files the letters read 4.5:1 on the fill, and a club ESPN gives no colour wears the neutral mark', marks.every(x => x.m && MK.contrast(x.m.letters, x.m.fill) >= 4.5 && /^#[0-9A-F]{6}$/.test(x.m.fill) && /^#[0-9A-F]{6}$/.test(x.m.ring)) && MK.markColours({}) === null && /class="crest cm cm-x"/.test(MK.clubMark({ abbr: 'ABC' })) && /class="crest cm cm4"[^>]*>.*textLength="26"/.test(MK.clubMark({ abbr: 'BODO', color: 'fcee33', alt: 'ffffff' })) && /svg\.cm \.cm-t\{font-family:var\(--f-num\)/.test(rd('src/css/16-marks.css')), marks.filter(x => !x.m || MK.contrast(x.m.letters, x.m.fill) < 4.5).map(x => x.c.abbr).join(' '));
  }

  /* ---------- N never in the product, linked from nowhere ---------- */
  console.log('--- N hidden, and never in the product');
  const MAIN = rd('src/main.js'), SRC = path.join(MW, 'src');
  const walk = d => [].concat(...fs.readdirSync(d, { withFileTypes: true }).map(e => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.js$/.test(e.name) ? [path.join(d, e.name)] : [])));
  const MINE = f => /[\\/]src[\\/]ucl[\\/]|[\\/]pages[\\/]ucl\.js$/.test(f), JS = walk(SRC);
  check('N1 the page and its sheet are registered in one place, inside the product flag\'s own test, after the app\'s pages', /\nif \(typeof __MW_PRODUCT__ === 'undefined' \|\| !__MW_PRODUCT__\) \{ PAGES\.ucl = ucl; SHEETS\.ucl = uclSheet; \}\n/.test(MAIN) && count(MAIN, /PAGES\.ucl\b/g) === 1 && count(MAIN, /SHEETS\.ucl\b/g) === 1 && /const PAGES = \{ matchday, team, league, stats, article \};/.test(MAIN) && MAIN.indexOf('PAGES.ucl = ucl') > MAIN.indexOf('const PAGES ='));
  const linkers = JS.filter(f => !MINE(f)).filter(f => { const s = bare(fs.readFileSync(f, 'utf8')); return /#\/ucl\b|['"`]ucl[:'"`]|pages\/ucl|\/ucl\//.test(f === path.join(SRC, 'main.js') ? s.replace(/^import ucl from '\.\/pages\/ucl\.js';.*$/m, '').replace(/^import uclSheet from '\.\/ucl\/sheet\.js';.*$/m, '') : s); });
  check('N2 hidden: nothing in the app links to it or opens its sheets (no address of it, no import of its modules outside its own files and the router\'s two lines); the bottom bar has no tab for it', linkers.length === 0 && !/ucl/.test(rd('src/ui.js')) && !/ucl/i.test(rd('index.template.html')) && !/ucl/i.test(rd('sw.template.js')), linkers.map(f => path.relative(SRC, f)).join(' '));
  check('N3 the product build leaves the page\'s stylesheet out by name, and takes every other stylesheet', same(PB.CSS_SKIP, ['63-ucl.css']) && /filter\(f => f\.endsWith\('\.css'\) && CSS_SKIP\.indexOf\(f\) < 0\)/.test(rd('tools/product.js')) && fs.existsSync(path.join(CSSDIR, '63-ucl.css')));
  /* nothing runs when a module of the club draft loads, so a bundle that never reaches the page drops it whole. Each
     module's top level is run here against globals and imports that refuse to be used: binding a name is fine (an
     import, a function, a literal), and anything that calls, constructs or reads a property while loading is caught */
  const POISON = new Proxy(function () { }, { get(t, k) { if (typeof k === 'symbol') return undefined; throw new Error('reads .' + String(k) + ' while loading'); }, apply() { throw new Error('calls a function while loading'); }, construct() { throw new Error('constructs an object while loading'); } });
  const BOUND = new Proxy({}, { get: () => POISON });
  const GLOBALS = ['Object', 'Array', 'JSON', 'Math', 'String', 'Number', 'Boolean', 'Date', 'RegExp', 'Map', 'Set', 'WeakMap', 'Symbol', 'Promise', 'Reflect', 'Intl', 'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'document', 'window', 'localStorage', 'navigator', 'location', 'matchMedia', 'crypto', 'fetch', 'setTimeout', 'setInterval', 'console', 'history', 'MutationObserver', 'getComputedStyle', 'TEAMS', 'LEAGUE', 'D'];
  const loads = f => { const sb = {}; GLOBALS.forEach(g => { sb[g] = POISON; }); try { vm.runInContext(modFn(fs.readFileSync(f, 'utf8')), vm.createContext(sb), { filename: f })(() => BOUND); return ''; } catch (e) { return path.relative(SRC, f) + ': ' + String(e && e.message).slice(0, 80); } };
  const noisy = JS.filter(MINE).map(loads).filter(Boolean);
  check('N4 nothing runs when a module of the club draft loads (' + JS.filter(MINE).length + ' modules, each loaded against globals and imports that refuse to be used), so a build that never reaches the page can drop it whole', JS.filter(MINE).length >= 9 && noisy.length === 0 && /while loading/.test(loads(path.join(SRC, 'main.js'))), noisy.slice(0, 4).join(' | '));
  const ESB = path.join(MW, 'node_modules', '.bin', 'esbuild');
  if (!fs.existsSync(ESB)) console.log('SKIP N5 to N8, the bundles themselves (esbuild not installed: npm ci in fplgg/tools/matchweek)');
  else {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ucl-bundle-'));
    const bundle = (name, defs) => { const out = path.join(tmp, name + '.js'), r = spawnSync(ESB, ['src/main.js', '--bundle', '--minify-whitespace', '--minify-syntax', '--format=iife', '--target=es2020', '--log-level=warning', '--legal-comments=none', '--outfile=' + out].concat(defs.map(d => '--define:' + d + '=true')), { cwd: MW, encoding: 'utf8' }); return r.status === 0 ? fs.readFileSync(out, 'utf8') : ''; };
    PB.productApp(path.join(tmp, 'product.js'));
    const prod = fs.readFileSync(path.join(tmp, 'product.js'), 'utf8'), own = bundle('own', []), demo = bundle('demo', ['__MW_DEMO__']), prev = bundle('preview', ['__MW_PREVIEW__']);
    const MARKS = ['European Nights', 'ucl-', 'ucl:', 'Sample draft', 'espncdn', 'Galatasaray', REC.matches[0].id, 'How points work', 'emt-ucl', 'Play-off', '2026/27'];
    check('N5 the product\'s bundle carries nothing of the club draft: no route, no code, no data (' + MARKS.length + ' marks looked for, none found)', prod.length > 100000 && MARKS.every(k => prod.indexOf(k) < 0), MARKS.filter(k => prod.indexOf(k) > -1).join(', '));
    check('N6 the league\'s own bundle, the preview\'s and the demo\'s carry all of it (the same marks, every one found)', [own, prev, demo].every(b => b.length > 100000 && MARKS.every(k => b.indexOf(k) > -1)), [own, prev, demo].map(b => MARKS.filter(k => b.indexOf(k) < 0).join(',')).join(' / '));
    const css = PB.stripCss(fs.readdirSync(CSSDIR).filter(f => f.endsWith('.css') && PB.CSS_SKIP.indexOf(f) < 0).sort().map(f => fs.readFileSync(path.join(CSSDIR, f), 'utf8')).join(''));
    check('N7 the product\'s stylesheet has no rule of the page', css.length > 100000 && !/ucl-|data-page="ucl"|sk-ucl/.test(css) && own.length > prod.length);
    const API = [LIVE_HOSTS.espn.replace('https://', ''), LIVE_HOSTS.odds.replace('https://', '')];
    check('N8 the demo\'s bundle holds no address of ESPN\'s API or of Polymarket\'s: the reader is not in it (the league\'s own bundle and the preview\'s carry both, the product\'s neither)', same(API, ['site.api.espn.com', 'gamma-api.polymarket.com']) && API.every(h => demo.indexOf(h) < 0 && prod.indexOf(h) < 0 && own.indexOf(h) > -1 && prev.indexOf(h) > -1) && demo.indexOf('no answer in') < 0 && own.indexOf('no answer in') > -1 && demo.length < own.length);
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  /* ---------- V the two walks of the whole app ---------- */
  console.log('--- V the gallery\'s and the contrast audit\'s walk of the page');
  { const W = require(path.join(MW, 'tools', 'ucl-walk.js')), src = rd('tools/ucl-walk.js'), GAL = fs.readFileSync(path.join(ROOT, 'fplgg', 'tools', 'gallery', 'gallery.js'), 'utf8'), AUD = fs.readFileSync(path.join(ROOT, 'fplgg', 'tools', 'contrast', 'audit.js'), 'utf8'), GL = require(path.join(ROOT, 'fplgg', 'tools', 'gallery', 'lib.js'));
    const has = w => W.SCREENS.some(n => n === W.PREFIX + ' ' + w), scans = [...src.matchAll(/(?:scan|sheet)\(name\('([^']+)'\)/g)].map(m => W.PREFIX + ' ' + m[1]);
    check('V1 the walk reads what the brief asks to be walked: every tab, the manager\'s sheet, the club\'s pick sheet, How points work, the wheel before and after a draw, the board mid-draft, and the replay at The draft, at a middle stop and at The final (' + W.SCREENS.length + ' screens, each walked once, in the order listed)', ['table, the final', 'matches, the final', 'bracket, the final', 'favourites', 'draft, the sample', 'manager sheet', 'club sheet', 'how points work', 'wheel, before a draw', 'wheel, after a draw', 'board, mid-draft', 'table, the draft', 'matches, the draft', 'bracket, the draft', 'table, a middle stop', 'matches, a middle stop', 'bracket, a middle stop'].every(has) && same(scans, W.SCREENS) && new Set(W.SCREENS).size === W.SCREENS.length, scans.filter(n => W.SCREENS.indexOf(n) < 0).concat(W.SCREENS.filter(n => scans.indexOf(n) < 0)).join(' | '));
    check('V2 one module, two walkers: the gallery and the contrast audit both call it after their sheets, neither under the product flag, and the gallery\'s type checks fail on its screens (the prefix is in the scope)', /UCL\.walk\(\{ page, go, scan, sheetOpen, closeSheets, fail:/.test(GAL) && /UCL\.walk\(\{ page, go, scan, sheetOpen, closeSheets, fail:/.test(AUD) && [GAL, AUD].every(t => /if \(!product && only !== 'sheets'\) \{ await closeSheets\(\); await UCL\.walk\(/.test(t)) && GL.TYPE_SCOPE.indexOf(W.PREFIX) > -1 && W.SCREENS.every(n => GL.inTypeScope(n)) && W.PREFIX === 'european nights');
    const page = rd('src/pages/ucl.js') + rd('src/ucl/draft.js') + rd('src/ucl/views.js') + rd('src/ucl/sheet.js');
    const used = [...new Set([...src.matchAll(/data-ucl-[a-z]+/g)].map(m => m[0]))], classes = [...new Set([...src.matchAll(/\.(ucl-[a-z]+)/g)].map(m => m[1]))];
    check('V3 the walk presses the page\'s own controls, and every one it names is in the page (' + used.length + ' attributes, ' + classes.length + ' classes); its ten stops are the engine\'s; it opens the sheets the way the page does and leaves the sample draft as it found it', used.length >= 4 && used.every(a => page.indexOf(a) > -1) && classes.length >= 4 && classes.every(c => page.indexOf(c) > -1) && same(W.STOPS, E.stops(S).map(x => x.name)) && /openSheet\('ucl', 'mgr:' \+ t\)/.test(src) && /openSheet\('ucl', 'how'\)/.test(src) && /openSheet\('ucl', 'club:' \+ id\)/.test(src) && /data-ucl-do="sample\?"/.test(src) && /emulateMedia\(\{ reducedMotion: 'reduce' \}\)/.test(src) && /emulateMedia\(\{ reducedMotion: 'no-preference' \}\)/.test(src), used.filter(a => page.indexOf(a) < 0).concat(classes.filter(c => page.indexOf(c) < 0)).join(' ')); }

  /* ---------- G the words of the source ---------- */
  console.log('--- G the source\'s words');
  const FILES = JS.filter(MINE).concat([path.join(CSSDIR, '63-ucl.css'), __filename, path.join(__dirname, 'fixtures', 'ucl-fixtures.js')]);
  const dirty = FILES.filter(f => { const s = fs.readFileSync(f, 'utf8'); return DASH.test(s) || /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(s); });
  check('G1 no em or en dash and no emoji in anything the club draft is written in (' + FILES.length + ' files: the modules, the stylesheet, this suite and its fixtures)', dirty.length === 0, dirty.map(f => path.basename(f)).join(' '));
  /* the demo's own leak function over the club draft's sources: a word it takes for a league name (a team, a manager,
     a first name, a short name, a banned league string) would be rewritten in the demo's bundle, whatever it means here */
  const named = FILES.map(f => [path.basename(f), NAMES.leaks(fs.readFileSync(f, 'utf8'), NMAP)]).filter(x => x[1].length);
  check('G2 nothing the club draft is written in holds a word the demo takes for a league name, so its anonymiser has nothing of ours to rewrite; the final\'s 12 points are "the cup" in the config (final.cup), in the log ("Won the cup") and in How points work', named.length === 0 && E.RULES.final.cup === 12 && /case 'cup': return e\.pens \? 'Won the cup on penalties, '/.test(ENGINE) && /row\('The cup', plus\(R\.final\.cup\)\)/.test(rd('src/ucl/sheet.js')), named.map(x => x[0] + ' (' + x[1].length + ')').join(' '));
  /* a hyphen is the plain one (U+002D) wherever the page can draw it: no soft, hard or figure hyphen, no narrow or hard
     space, in the modules, the stylesheet or the two recorded files; and tracking is set on capital labels alone, which
     hold no hyphen (a tracked hyphen stands apart from its word) */
  const ODD = /[\u{00AD}\u{2010}\u{2011}\u{2043}\u{FE63}\u{FF0D}\u{00A0}\u{2009}\u{200A}\u{200B}\u{202F}]/u;
  const odd = JS.filter(MINE).concat([path.join(CSSDIR, '63-ucl.css'), path.join(UCL, '2025-26.json'), path.join(UCL, '2026-27-snapshot.json')]).filter(f => { const t = fs.readFileSync(f, 'utf8'); return ODD.test(t) || DASH.test(t); });
  const tracked = [...TK.strip(UCSS).matchAll(/([^{}]+)\{[^{}]*letter-spacing:[^;}]+/g)].map(m => m[1].trim());
  check('G2b every hyphen the page can draw is the plain one, in the modules, the stylesheet and both recorded files, and tracking is set on capital labels and the sheet\'s title alone', odd.length === 0 && same(tracked, ['.ucl .t-sec,.sheet.sk-ucl .t-sec', '.ucl-th', '.ucl-fvh', '.ucl-sht']) && REC.clubs.filter(c => /-/.test(c.name)).length === 1, odd.map(f => path.basename(f)).join(' ') + ' | ' + tracked.join(' ; '));
  { const STORE = bare(rd('src/ucl/store.js')), rest = JS.filter(MINE).filter(f => !/store\.js$/.test(f)).map(f => bare(fs.readFileSync(f, 'utf8'))).join('\n');
    { const hosts = {}; JS.filter(MINE).concat([path.join(CSSDIR, '63-ucl.css')]).forEach(f => (fs.readFileSync(f, 'utf8').match(/https?:\/\/[A-Za-z0-9.-]+/g) || []).forEach(h => { hosts[h] = 1; }));
    const live = rd('src/ucl/live.js'), asks = JS.filter(MINE).filter(f => /\bfetch\b/.test(bare(fs.readFileSync(f, 'utf8')))).map(f => path.relative(SRC, f).replace(/\\/g, '/')).sort();
    check('G4 the club draft names three hosts it may ask and no other (ESPN\'s site API and Polymarket\'s gamma API in the reader, ESPN\'s badge CDN for a crest under brand.images), plus the market\'s own page as a link out; fetch is named in the reader and where the page hands it the phone\'s, nowhere else', same(Object.keys(hosts).sort(), ['https://a.espncdn.com', 'https://gamma-api.polymarket.com', 'https://polymarket.com', 'https://site.api.espn.com']) && /site\.api\.espn\.com/.test(live) && /gamma-api\.polymarket\.com/.test(live) && !/espncdn/.test(live) && /a\.espncdn\.com\/i\/teamlogos\/soccer\/500\//.test(rd('src/ucl/marks.js')) && same(asks, ['ucl/live.js', 'ucl/model.js']) && !/XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts/.test(JS.filter(MINE).map(f => fs.readFileSync(f, 'utf8')).join('')), Object.keys(hosts).sort().join(' ') + ' | ' + asks.join(' ')); }
  check('G3 what the club draft keeps, it keeps on the phone, in one module, under two keys that both go through UI.lsKey (what was made here; the last good copy of what was read); no other module of it touches storage, and nothing of it sends anything anywhere', count(STORE, /localStorage\.(get|set|remove)Item\(/g) === count(STORE, /localStorage\.(get|set|remove)Item\(UI\.lsKey\((KEY|LIVE_KEY)\)/g) && /const KEY = 'emt-ucl', LIVE_KEY = 'emt-ucl-live';/.test(STORE) && !/localStorage|sessionStorage|indexedDB|document\.cookie/.test(rest) && JS.filter(MINE).every(f => !/method:\s*['"](POST|PUT|PATCH|DELETE)|sendBeacon|XMLHttpRequest|WebSocket/.test(fs.readFileSync(f, 'utf8')))); }

  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
}
