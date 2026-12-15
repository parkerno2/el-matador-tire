/* tests/fixtures/ucl-fixtures.js: ESPN's and Polymarket's answers for the club draft (European Nights, wave 17), built in
   their real shapes from the recorded files in fplgg/tools/matchweek/data/ucl/ (read in Chrome on 15 Dec 2026; the
   cloud sandbox cannot reach either). A helper, not a suite: tests/app-ucl.js and the browser check
   fplgg/tools/matchweek/tools/check-ucl.js build their fixtures here, so the live code is tested on what ESPN and
   Polymarket really send:
     scoreboard  { events: [{ id, date, season { year, slug }, competitions: [{ status { type { name, state, completed,
                 detail }, displayClock }, leg { value, displayValue }, series { title, completed, totalCompetitions,
                 competitors: [{ id, winner, aggregateScore }] }, notes: [{ headline }], competitors: [{ id, homeAway,
                 score, winner, advance, aggregateScore, shootoutScore, team {...} }], details: [{ type { text }, clock
                 { displayValue }, team { id }, scoringPlay, penaltyKick, ownGoal, shootout, athletesInvolved }] }] }] }
     summary     { rosters: [{ team { id }, roster: [{ athlete { id, displayName }, starter, stats: [{ name, value }] }] }] }
     standings   { children: [{ standings { entries: [{ team {...}, note { description, rank }, stats: [{ name, value }] }] } }] }
     roster      { team { id }, athletes: [{ id, displayName, jersey, position { abbreviation } }] }
     market      { title, slug, markets: [{ groupItemTitle, outcomePrices (a JSON string), bestBid, bestAsk, ... }] }
   The flags are ESPN's own as recorded, the trap included: on a second leg `winner` marks the club that won the tie.
   No manager, team or league name appears here: the clubs and players are the record's. */
'use strict';
const fs = require('fs'), path = require('path');
const DATA = path.join(__dirname, '..', '..', 'fplgg', 'tools', 'matchweek', 'data', 'ucl');
const record = () => JSON.parse(fs.readFileSync(path.join(DATA, '2025-26.json'), 'utf8'));
const snapshot = () => JSON.parse(fs.readFileSync(path.join(DATA, '2026-27-snapshot.json'), 'utf8'));

const STATUS = {
  SCHEDULED: { name: 'STATUS_SCHEDULED', state: 'pre', completed: false, detail: 'Scheduled' },
  FIRST_HALF: { name: 'STATUS_FIRST_HALF', state: 'in', completed: false, detail: 'First Half' },
  SECOND_HALF: { name: 'STATUS_SECOND_HALF', state: 'in', completed: false, detail: 'Second Half' },
  POSTPONED: { name: 'STATUS_POSTPONED', state: 'post', completed: false, detail: 'Postponed' },
  FULL_TIME: { name: 'STATUS_FULL_TIME', state: 'post', completed: true, detail: 'FT' },
  FINAL_AET: { name: 'STATUS_FINAL_AET', state: 'post', completed: true, detail: 'AET' },
  FINAL_PEN: { name: 'STATUS_FINAL_PEN', state: 'post', completed: true, detail: 'FT-Pens' },
};
const LEG = { 1: '1st Leg', 2: '2nd Leg' };
/* a club as ESPN's competitor.team */
function team(c) {
  return { id: String(c.id), abbreviation: c.abbr || '', displayName: c.name || '', shortDisplayName: c.short || c.name || '', color: c.color || '', alternateColor: c.alt || '',
    logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/' + c.id + '.png' };
}
/* one scoreboard event. o: { id, date, slug, year, leg, home, away (clubs: { id, abbr, short, name, color, alt }), score:
   [h, a] (left out before kick-off), status (a key of STATUS), clock, winner: 'home' | 'away' | null (ESPN's flag, as
   ESPN sets it), advance, aggregate: [h, a], seriesDone, shootout: [h, a], note,
   goals: [{ clock, team, player, name, kind: 'goal' | 'penalty' | 'own goal' }], kicks: the same for shootout kicks,
   cards: [{ clock, team, player, name }], numeric: true writes every id as a number where ESPN sometimes does } */
function event(o) {
  const st = STATUS[o.status || 'SCHEDULED'], idv = v => (o.numeric && /^\d+$/.test(String(v)) ? Number(v) : String(v));
  const side = (c, ha, i) => {
    const x = { id: idv(c.id), homeAway: ha, score: String(o.score ? o.score[i] : 0), winner: o.winner === ha, team: team(c) };
    if (o.advance) x.advance = o.advance === ha;
    if (o.aggregate) x.aggregateScore = o.aggregate[i];
    if (o.shootout) x.shootoutScore = o.shootout[i];
    return x;
  };
  const detail = (g, extra) => Object.assign({ type: { text: extra.text }, clock: { displayValue: g.clock || '' }, team: { id: idv(g.team) }, scoringPlay: false, penaltyKick: false, ownGoal: false, shootout: false,
    athletesInvolved: g.player ? [{ id: idv(g.player), displayName: g.name || '' }] : [] }, extra.flags);
  const comp = { status: { type: st, displayClock: o.clock || (st.state === 'post' ? "90'" : "0'") }, competitors: [side(o.home, 'home', 0), side(o.away, 'away', 1)],
    details: [].concat(
      (o.goals || []).map(g => detail(g, { text: g.kind === 'own goal' ? 'Own Goal' : g.kind === 'penalty' ? 'Penalty - Scored' : 'Goal', flags: { scoringPlay: true, penaltyKick: g.kind === 'penalty', ownGoal: g.kind === 'own goal' } })),
      (o.cards || []).map(g => detail(g, { text: 'Yellow Card', flags: {} })),
      (o.kicks || []).map(g => detail(g, { text: 'Penalty - Scored', flags: { scoringPlay: true, penaltyKick: true, shootout: true } }))) };
  if (o.leg) comp.leg = { value: o.leg, displayValue: LEG[o.leg] };
  if (o.leg === 2 && o.aggregate) comp.series = { title: 'Round', completed: !!o.seriesDone, totalCompetitions: 2,
    competitors: [{ id: String(o.home.id), winner: o.advance === 'home', aggregateScore: o.aggregate[0] }, { id: String(o.away.id), winner: o.advance === 'away', aggregateScore: o.aggregate[1] }] };
  if (o.note) comp.notes = [{ headline: o.note }];
  return { id: idv(o.id), date: o.date, season: { year: o.year || 2026, slug: o.slug }, competitions: [comp] };
}
/* the recorded season as ESPN's scoreboard answered it: every flag as recorded, every goal as a detail */
function scoreboard(rec, opt) {
  const r = rec || record(), o = opt || {}, club = {};
  r.clubs.forEach(c => { club[c.id] = c; });
  const events = r.matches.map(m => event({
    id: m.id, date: m.date, slug: m.round, year: 2025, leg: m.leg, home: club[m.home], away: club[m.away], score: m.score, status: m.espn.status,
    winner: m.espn.winner, advance: m.espn.advance, aggregate: m.espn.aggregate, seriesDone: m.espn.seriesCompleted, shootout: m.espn.shootout, note: m.espn.note, numeric: o.numeric,
    goals: r.goals.filter(g => g.match === m.id).map(g => ({ clock: g.clock, team: g.team, player: g.player, name: r.players[g.player], kind: g.kind })),
  }));
  return { events };
}
/* a match summary: both rosters, each player who scored or assisted with ESPN's stat names */
function summary(rec, matchId) {
  const r = rec || record(), m = r.matches.filter(x => x.id === String(matchId))[0];
  if (!m) return { rosters: [] };
  const side = t => {
    const ids = new Set(); r.goals.forEach(g => { if (g.match === m.id && g.team === t && g.kind !== 'own goal') ids.add(g.player); }); r.assists.forEach(a => { if (a.match === m.id && a.team === t) ids.add(a.player); });
    return { team: { id: t }, roster: [...ids].map(p => ({ athlete: { id: p, displayName: r.players[p] }, starter: true, stats: [
      { name: 'appearances', value: 1 }, { name: 'totalGoals', value: r.goals.filter(g => g.match === m.id && g.team === t && g.player === p && g.kind !== 'own goal').length },
      { name: 'goalAssists', value: r.assists.filter(a => a.match === m.id && a.team === t && a.player === p).reduce((n, a) => n + a.n, 0) }, { name: 'ownGoals', value: 0 }] })) };
  };
  return { rosters: [side(m.home), side(m.away)] };
}
/* a league phase table as ESPN's standings: rows are { rank, id, abbr, name, w, d, l, gf, ga, pts, gp, note } */
function standings(rows) {
  const stat = (name, value) => ({ name, value });
  return { children: [{ standings: { entries: rows.map(r => ({
    team: { id: String(r.id), abbreviation: r.abbr, displayName: r.name, shortDisplayName: r.short || r.name },
    note: { description: r.note || (r.rank <= 8 ? 'Qualifies for round of 16' : r.rank <= 16 ? 'Knockout phase playoffs - seeded' : r.rank <= 24 ? 'Knockout phase playoffs - unseeded' : 'Eliminated'), rank: r.rank },
    stats: [stat('rank', r.rank), stat('points', r.pts), stat('gamesPlayed', r.gp !== undefined ? r.gp : r.w + r.d + r.l), stat('wins', r.w), stat('ties', r.d), stat('losses', r.l), stat('pointsFor', r.gf), stat('pointsAgainst', r.ga), stat('pointDifferential', r.gf - r.ga)],
  })) } }] };
}
/* a club's squad as ESPN lists it; players: [{ id, name, pos, num }] */
function roster(clubId, players) {
  return { team: { id: String(clubId) }, athletes: (players || []).map((p, i) => ({ id: String(p.id), displayName: p.name, fullName: p.name, jersey: String(p.num !== undefined ? p.num : i + 1), position: { abbreviation: p.pos || 'F', name: p.pos || 'Forward' } })) };
}
/* the players the record holds for a club (its league phase scorers, then everyone who scored or assisted for it in
   the knockouts), as [{ id, name }]: a squad to answer with where a fixture needs real names for a real club */
function recordSquad(rec, clubId) {
  const r = rec || record(), id = String(clubId), seen = {}, out = [];
  const add = (pid, name) => { if (pid && name && !seen[pid]) { seen[pid] = 1; out.push({ id: String(pid), name }); } };
  (r.leaguePhaseScorers[id] || []).forEach(p => add(p.id, p.name));
  r.goals.forEach(g => { if (g.team === id && g.kind !== 'own goal') add(g.player, r.players[g.player]); });
  r.assists.forEach(a => { if (a.team === id) add(a.player, r.players[a.player]); });
  return out;
}
/* Polymarket's event: the outcomes as recorded and the six placeholder outcomes it lists beside them */
const PLACEHOLDERS = ['Other', 'Team H', 'Team I', 'Team J', 'Team K', 'Team L'];
function market(odds, opt) {
  const o = opt || {};
  const one = (title, price, bid, ask) => ({ groupItemTitle: title, outcomePrices: JSON.stringify([String(price), String(Math.round((1 - price) * 1e6) / 1e6)]), bestBid: bid === null ? undefined : bid, bestAsk: ask, lastTradePrice: price, active: true, closed: false, volume: '1000' });
  return { id: '659671', title: 'UEFA Champions League: 2027 Champion', slug: 'uefa-champions-league-2027-champion-20260701202025549',
    markets: (odds || snapshot().odds).map(x => one(x.title, x.price, x.bid, x.ask)).concat(o.placeholders === false ? [] : PLACEHOLDERS.map(t => one(t, 0.5, 0, 1))) };
}
/* the league phase's last two matchdays as scheduled events, so the scoreboard carries all 36 clubs with their colours as
   ESPN's does. The snapshot holds no fixtures, so the pairings here are made up for the fixture (neighbours in the table,
   then the two halves of it) and the kick-offs are the calendar's nights: they are not the real draw. opt.done: the
   same events once played, for the states after Matchday 8 (the page reads no league phase score, so 0-0 stands in). */
function leagueFixtures(snap, opt) {
  const s = snap || snapshot(), o = opt || {}, club = {}; s.clubs.forEach(c => { club[c.id] = c; });
  const ids = s.table.map(r => r.id), events = [];
  const add = (h, a, date, n) => events.push(event(Object.assign({ id: String(790000 + n), date, slug: 'league-phase', year: 2026, home: club[h], away: club[a], status: 'SCHEDULED' }, o.done ? { status: 'FULL_TIME', score: [0, 0] } : {})));
  const md7 = o.md7 || ['2027-01-19T17:45Z', '2027-01-19T20:00Z', '2027-01-20T17:45Z', '2027-01-20T20:00Z'];
  for (let i = 0; i < ids.length; i += 2) add(ids[i], ids[i + 1], md7[Math.min(md7.length - 1, Math.floor(i / 2 / Math.ceil(ids.length / 2 / md7.length)))], i / 2);
  const half = ids.length / 2;
  for (let i = 0; i < half; i++) add(ids[i + half], ids[i], o.md8 || '2027-01-27T20:00Z', 100 + i);
  return { events };
}
/* the snapshot's table as standings rows (gp from the file) */
const snapshotTable = snap => (snap || snapshot()).table.map(r => Object.assign({}, r));
/* the same table taken as the league phase's end, for the states after Matchday 8: every club's played count set to
   eight and nothing else changed. A fixture: the real league phase had two matchdays to play when it was recorded. */
const finishedTable = snap => snapshotTable(snap).map(r => Object.assign(r, { gp: 8 }));
/* a play-off first-leg night for that table's pool, as the year's scoreboard would hold it while the night is on: the
   league phase's matches (played) behind it, then eight first legs over two nights. The pairings (9th v 24th, 10th v 23rd and
   so on, the lower club at home first), the kick-offs and every score are made up for the fixture: they are not the
   draw and they are not results. opt.played first legs are over (in the order of PLAYOFF_SCORES), the next opt.live
   are in their second half at opt.clock, the rest are still to come. */
const PLAYOFF_NIGHTS = ['2027-02-16T17:45Z', '2027-02-16T20:00Z', '2027-02-16T20:00Z', '2027-02-16T20:00Z', '2027-02-17T17:45Z', '2027-02-17T20:00Z', '2027-02-17T20:00Z', '2027-02-17T20:00Z'];
const PLAYOFF_SCORES = [[2, 1], [1, 1], [0, 2], [1, 0], [3, 2], [0, 0], [1, 3], [2, 2]];
function playoffNight(snap, opt) {
  const s = snap || snapshot(), o = opt || {}, club = {}; s.clubs.forEach(c => { club[c.id] = c; });
  const played = o.played === undefined ? 1 : o.played, live = o.live === undefined ? 3 : o.live, rows = s.table;
  const legs = PLAYOFF_NIGHTS.map((date, i) => {
    const home = club[rows[23 - i].id], away = club[rows[8 + i].id], sc = PLAYOFF_SCORES[i], id = String(791000 + i);
    if (i < played) return event({ id, date, slug: 'knockout-round-playoffs', year: 2026, leg: 1, home, away, score: sc, status: 'FULL_TIME', winner: sc[0] > sc[1] ? 'home' : sc[1] > sc[0] ? 'away' : null });
    if (i < played + live) return event({ id, date, slug: 'knockout-round-playoffs', year: 2026, leg: 1, home, away, score: sc, status: 'SECOND_HALF', clock: o.clock || "63'" });
    return event({ id, date, slug: 'knockout-round-playoffs', year: 2026, leg: 1, home, away, status: 'SCHEDULED' });
  });
  return { events: leagueFixtures(s, { done: true }).events.concat(legs) };
}

module.exports = { DATA, record, snapshot, STATUS, team, event, scoreboard, summary, standings, roster, recordSquad, market, PLACEHOLDERS, leagueFixtures, snapshotTable, finishedTable, PLAYOFF_NIGHTS, PLAYOFF_SCORES, playoffNight };
