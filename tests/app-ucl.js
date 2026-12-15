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
const E = pure('ucl/engine.js'), FD = pure('ucl/feeds.js');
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
  const EXPORTS = ['RULES', 'ROUNDS', 'FORMAT', 'sid', 'ms', 'fromEvents', 'ties', 'score', 'standings', 'lineText', 'playerLines', 'bracket', 'stops', 'firstTie', 'ceilings', 'seasonTotal', 'order', 'each', 'newDraft', 'turn', 'complete', 'legal', 'pick', 'undo', 'uniformInt', 'drawOrder', 'shuffle', 'mulberry32', 'SAMPLE_SEED', 'sampleDraft'];
  check('C2 it exports what its header documents (' + EXPORTS.length + ')', EXPORTS.every(n => new RegExp('^export (function|const) ' + n + '\\b', 'm').test(ENGINE) && E[n] !== undefined), EXPORTS.filter(n => E[n] === undefined).join(' '));
  check('C3 the config is the one the brief gives, value for value: legs 2 and 1; ties 4, 6, 8, 10; the final 2 and 12, a shootout a draw; the bye 4; players off, 2 a goal and 1 an assist; three clubs each on a snake; Polymarket\'s event 659671',
    same(E.RULES, { leg: { win: 2, draw: 1 }, tie: { 'knockout-round-playoffs': 4, 'round-of-16': 6, quarterfinals: 8, semifinals: 10 }, final: { win: 2, trophy: 12, shootout: 'draw' }, bye: 4, players: { on: false, goal: 2, assist: 1 }, draft: { clubsEach: 3, order: 'snake' }, odds: { show: true, source: 'polymarket', event: 659671 } }));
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

console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exit(fails ? 1 : 0);
