// Turns the verified raw blocks (raw/part*.txt, checked by verify.js) into the two JSON records the club draft reads.
// Usage: node build.js [outdir]   (default: this folder). Refuses to write anything unless every block verifies.
// Sources, all read in the owner's Chrome on 15 Dec 2026 (the cloud sandbox cannot reach them):
//   ESPN site API, league uefa.champions: scoreboard?dates=2026 and dates=2025 (events), summary?event=<id> (rosters with
//   totalGoals and goalAssists), standings?season=2025 and standings (league phase tables).
//   Polymarket gamma API, event 659671 "UEFA Champions League: 2027 Champion" (outcomePrices, bestBid, bestAsk).
const fs = require('fs'), path = require('path');
const { check } = require('./verify.js');
const r = check();
if (r.bad) { console.error('raw blocks do not verify: nothing written'); process.exit(1); }
const B = {}; for (const k of Object.keys(r.B)) B[k] = r.B[k].lines.map(l => l.slice(0, l.lastIndexOf('|')).split('|'));
const num = v => (v === '-' ? null : Number(v));
const out = path.resolve(process.argv[2] || __dirname); fs.mkdirSync(out, { recursive: true });

// ---- 2025/26: the replay ----
const names = {}; B.A.forEach(([id, name]) => { names[id] = name; }); B.K.forEach(([, , id, name]) => { names[id] = name; });
const table = B.S.map(([rank, id, abbr, name, w, d, l, gf, ga, pts, note]) => ({ rank: +rank, id, abbr, name, w: +w, d: +d, l: +l, gf: +gf, ga: +ga, pts: +pts, note }));
const rankOf = {}; table.forEach(t => { rankOf[t.id] = t.rank; });
const clubs = B.T.map(([id, abbr, short, name, color, alt]) => ({ id, abbr, short, name, color: color.toLowerCase(), alt: alt.toLowerCase(), rank: rankOf[id], bye: rankOf[id] <= 8 }));
const matches = B.M.map(([id, date, round, leg, home, away, hs, as, hw, aw, hadv, aadv, hagg, aagg, done, status, hso, aso, note]) => ({
  id, date, round, leg: num(leg), home, away, score: [+hs, +as],
  // ESPN's own flags, kept as recorded. On a second leg `winner` marks the club that won the TIE, not the leg.
  espn: { winner: hw === '1' ? 'home' : aw === '1' ? 'away' : null, advance: hadv === '1' ? 'home' : aadv === '1' ? 'away' : null, aggregate: hagg === '-' ? null : [+hagg, +aagg], seriesCompleted: done === '-' ? null : done === '1', status, shootout: hso === '-' ? null : [+hso, +aso], note },
}));
const goals = B.G.map(([match, clock, team, player, kind]) => ({ match, clock, team, player: player === '-' ? null : player, kind: { g: 'goal', p: 'penalty', o: 'own goal' }[kind] }));
const assists = B.X.map(([match, team, player, n]) => ({ match, team, player, n: +n }));
const leaguePhaseScorers = {}; B.K.forEach(([team, rank, id, name, g, a, app]) => { (leaguePhaseScorers[team] = leaguePhaseScorers[team] || []).push({ id, name, goals: +g, assists: +a, apps: +app }); });
const replay = {
  season: '2025-26', recorded: '2026-12-15', source: 'ESPN site API (uefa.champions): scoreboard, summary and standings, read in Chrome and verified by SHA-256 (fplgg/tools/matchweek/data/ucl/verify.js)',
  note: 'Goals exclude shootout kicks. An own goal is listed under the club it counted for, with the player who put it in. Extra-time goals are in the leg they were scored in. Scores include extra time and never the shootout.',
  table, clubs, matches, goals, assists, players: names, leaguePhaseScorers,
};
fs.writeFileSync(path.join(out, '2025-26.json'), JSON.stringify(replay, null, 1) + '\n');

// ---- 2026/27: a dated snapshot for tests and screenshots (the live page fetches all of this itself) ----
const liveTable = B.L.map(([rank, id, abbr, name, gp, w, d, l, gf, ga, pts]) => ({ rank: +rank, id, abbr, name, gp: +gp, w: +w, d: +d, l: +l, gf: +gf, ga: +ga, pts: +pts }));
const liveClubs = B.C.map(([id, abbr, short, name, color, alt]) => ({ id, abbr, short, name, color: color.toLowerCase(), alt: alt.toLowerCase() }));
const odds = B.O27.map(([title, price, bid, ask]) => ({ title, price: +price, bid: num(bid), ask: num(ask) }));
const snap = {
  season: '2026-27', recorded: '2026-12-15T14:40Z', matchdaysPlayed: 6,
  source: 'ESPN site API standings and scoreboard (uefa.champions); Polymarket gamma API event 659671 "UEFA Champions League: 2027 Champion" (slug uefa-champions-league-2027-champion-20260701202025549)',
  note: 'The market also lists placeholder outcomes ("Other", "Team H" to "Team L") at 0.5 with no bids: they are left out here and the page must leave them out too. Polymarket names differ from ESPN names (Inter Milan v Internazionale, Roma v AS Roma, Porto v FC Porto, LASK v LASK Linz, Viking v Viking FK, Sabah v Sabah FK, Fenerbahçe v Fenerbahce, Bodø/Glimt v Bodo/Glimt, Feyenoord v Feyenoord Rotterdam).',
  table: liveTable, clubs: liveClubs, odds,
};
fs.writeFileSync(path.join(out, '2026-27-snapshot.json'), JSON.stringify(snap, null, 1) + '\n');

// ---- consistency of the record with itself ----
const problems = [];
matches.forEach(m => {
  const by = { [m.home]: 0, [m.away]: 0 }; goals.filter(g => g.match === m.id).forEach(g => { by[g.team]++; });
  if (by[m.home] !== m.score[0] || by[m.away] !== m.score[1]) problems.push('goals do not add up to the score in ' + m.id);
  const as = {}; assists.filter(a => a.match === m.id).forEach(a => { as[a.team] = (as[a.team] || 0) + a.n; });
  [m.home, m.away].forEach((t, i) => { if ((as[t] || 0) > m.score[i]) problems.push('more assists than goals in ' + m.id + ' for ' + t); });
});
const ties = {}; matches.filter(m => m.leg).forEach(m => { const k = m.round + ':' + [m.home, m.away].sort().join('-'); (ties[k] = ties[k] || []).push(m); });
Object.entries(ties).forEach(([k, legs]) => {
  if (legs.length !== 2) { problems.push('tie without two legs: ' + k); return; }
  const [a, b] = legs.sort((x, y) => x.leg - y.leg); const agg = { [a.home]: a.score[0] + b.score[1], [a.away]: a.score[1] + b.score[0] };
  if (b.espn.aggregate && (agg[b.home] !== b.espn.aggregate[0] || agg[b.away] !== b.espn.aggregate[1])) problems.push('aggregate differs from the legs in ' + k);
});
if (clubs.length !== 24 || matches.length !== 45 || Object.keys(ties).length !== 22) problems.push('unexpected counts');
console.log('wrote ' + out + ': 2025-26.json (' + clubs.length + ' clubs, ' + matches.length + ' matches, ' + Object.keys(ties).length + ' two-legged ties, ' + goals.length + ' goals, ' + assists.reduce((n, a) => n + a.n, 0) + ' assists, ' + Object.keys(names).length + ' players) and 2026-27-snapshot.json (' + liveTable.length + ' clubs, ' + odds.length + ' prices)');
if (problems.length) { console.error('PROBLEMS:\n ' + problems.join('\n ')); process.exit(1); }
console.log('record is consistent: goals equal scores, aggregates equal the legs');
