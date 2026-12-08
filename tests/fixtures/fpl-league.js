// tests/fixtures/fpl-league.js: synthetic FPL Draft leagues for the backend tests (wave 13, the Matchweek beta). Every
// name is made up (no one in any real league, no footballer's full name). Plain Node, deterministic, no network.
//   details(n, opts)  FPL's league/{id}/details for a league of n teams (2 to 16); an odd league gets FPL's average
//                     team in one of the shapes the engine accepts (opts.avg: 'null' a blank side, 'ghost' a league entry
//                     id FPL does not list, 'entry' a listed entry with no FPL entry id and no manager)
//   world(n, opts)    everything the ingest's transform build(raw, statics, opts) takes, for that league: a 38-gameweek
//                     season with opts.done (14) finished, the next one live, four clubs, four players a team and six
//                     free agents, a snake draft, two transactions, the classic feeds
'use strict';
const TEAMS = [
  ['Harbour Lights', 'Ada', 'Mercer'], ['Copper Kettle', 'Basil', 'Ortega'], ['The Night Shift', 'Cleo', 'Varga'],
  ['Paper Planes', 'Dmitri', 'Okafor'], ['Lantern Rovers', 'Esme', 'Larkin'], ['Quiet Storm', 'Farid', 'Haddou'],
  ['Northern Soul', 'Greta', 'Lindahl'], ['Slow Burn', 'Hugo', 'Pereira'], ['Tin Can Athletic', 'Iris', 'Nakamura'],
  ['Velvet Rope', 'Jonah', 'Whitlock'], ['Second Wind', 'Kemi', 'Adeyemi'], ['Low Tide', 'Luca', 'Bianchi'],
  ['The Long Ball', 'Maren', 'Holt'], ['Midnight Oil', 'Nico', 'Duval'], ['Rain Check', 'Orla', 'Brennan'],
  ['Glass Half Full', 'Pavel', 'Novak'],
];
const AVG_LE = 999;
const NOW = Date.parse('2026-12-08T12:00:00Z');
const iso = ms => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');

/* the circle method: rounds[r] = [[i, j]...] over team indices; an odd league adds index n (the average team) */
function roundRobin(n) {
  const m = n % 2 ? n + 1 : n, idx = Array.from({ length: m }, (_, i) => i), rounds = [];
  for (let r = 0; r < m - 1; r++) {
    const pairs = [];
    for (let i = 0; i < m / 2; i++) { const a = idx[i], b = idx[m - 1 - i]; pairs.push(r % 2 ? [b, a] : [a, b]); }
    rounds.push(pairs);
    idx.splice(1, 0, idx.pop());
  }
  return rounds;
}
const score = (t, g) => 30 + ((t * 7 + g * 11) % 41);

function details(n, opts) {
  const o = Object.assign({ id: 700000 + n, avg: 'null', done: 14, live: true, names: TEAMS }, opts || {});
  const ents = o.names.slice(0, n).map((x, i) => ({ id: 100 + i, entry_id: 5000 + i, entry_name: x[0], player_first_name: x[1], player_last_name: x[2], short_name: (x[1][0] + x[2][0]).toUpperCase(), waiver_pick: n - i }));
  const odd = n % 2 === 1;
  if (odd && o.avg === 'entry') ents.push({ id: AVG_LE, entry_id: null, entry_name: 'Average', player_first_name: '', player_last_name: '', short_name: 'AV', waiver_pick: null });
  const side = i => (i === n ? (o.avg === 'null' ? null : AVG_LE) : 100 + i);
  const rr = roundRobin(n), matches = [];
  for (let g = 1; g <= 38; g++) rr[(g - 1) % rr.length].forEach(([a, b]) => {
    const fin = g <= o.done, started = fin || (o.live && g === o.done + 1);
    const pts = i => (!started ? 0 : i === n ? Math.round(Array.from({ length: n }, (_, t) => score(t, g)).reduce((s, v) => s + v, 0) / n) : score(i, g));
    matches.push({ event: g, league_entry_1: side(a), league_entry_1_points: pts(a), league_entry_2: side(b), league_entry_2_points: pts(b), started, finished: fin, winning_league_entry: null, winning_method: null });
  });
  const tally = {};
  matches.filter(m => m.finished).forEach(m => {
    [[m.league_entry_1, m.league_entry_1_points, m.league_entry_2_points], [m.league_entry_2, m.league_entry_2_points, m.league_entry_1_points]].forEach(([le, f, a]) => {
      if (le == null) return;
      const t = tally[le] = tally[le] || { league_entry: le, matches_won: 0, matches_drawn: 0, matches_lost: 0, points_for: 0, points_against: 0, total: 0 };
      t.points_for += f; t.points_against += a;
      if (f > a) { t.matches_won++; t.total += 3; } else if (f === a) { t.matches_drawn++; t.total += 1; } else t.matches_lost++;
    });
  });
  const standings = Object.values(tally).filter(t => o.avg === 'entry' || t.league_entry !== AVG_LE).sort((x, y) => y.total - x.total || y.points_for - x.points_for).map((t, i) => Object.assign(t, { rank: i + 1, rank_sort: i + 1, last_rank: i + 1 }));
  return { league: { id: o.id, name: o.leagueName || 'Test League ' + n, scoring: o.scoring || 'h', draft_status: o.draftStatus || 'post', closed: false, admin_entry: 5000, transaction_mode: 'wav' }, league_entries: ents, matches, standings };
}

function world(n, opts) {
  const o = Object.assign({ done: 14 }, opts || {});
  const d = details(n, o), done = o.done, cur = done + 1;
  const events = Array.from({ length: 38 }, (_, i) => { const id = i + 1; return { id, deadline_time: iso(NOW + (id - cur) * 7 * 864e5 + (id <= done ? -864e5 : 3600e3)), finished: id <= done, waivers_time: iso(NOW + (id - cur) * 7 * 864e5 - 864e5) }; });
  const clubs = [{ id: 1, short_name: 'AAA', name: 'Alder Athletic', code: 91, strength_overall_home: 4, strength_overall_away: 3 }, { id: 2, short_name: 'BBB', name: 'Birch Borough', code: 92, strength_overall_home: 3, strength_overall_away: 3 }, { id: 3, short_name: 'CCC', name: 'Cedar City', code: 93, strength_overall_home: 2, strength_overall_away: 5 }, { id: 4, short_name: 'DDD', name: 'Dogwood Dynamo', code: 94, strength_overall_home: 5, strength_overall_away: 1 }];
  const N = n * 4 + 6, elements = [];
  for (let i = 1; i <= N; i++) elements.push({ id: i, code: 80000 + i, web_name: 'Player' + i, first_name: 'Given' + i, second_name: 'Family' + i, element_type: ((i - 1) % 4) + 1, team: ((i - 1) % 4) + 1, draft_rank: i * 3, total_points: 120 - i, minutes: 1400 - i * 10, status: i % 9 ? 'a' : 'd', news: i % 9 ? '' : 'Knock - 75% chance of playing', form: String((i % 6) + 0.5), expected_goal_involvements: String((i % 5) / 2), ep_this: '4.0', ep_next: '4.5' });
  const ents = d.league_entries.filter(le => le.entry_id);
  /* a snake draft over the element ids, four rounds */
  const choices = [];
  let k = 0;
  for (let r = 1; r <= 4; r++) { const order = r % 2 ? ents : ents.slice().reverse(); order.forEach((le, p) => { k++; choices.push({ index: k, round: r, pick: p + 1, entry: le.entry_id, entry_name: le.entry_name, element: k }); }); }
  const estat = { element_status: choices.map(c => ({ element: c.element, owner: c.entry, status: 'o', in_accepted_trade: false })).concat(Array.from({ length: 6 }, (_, i) => ({ element: n * 4 + 1 + i, owner: null, status: 'a' }))) };
  const tx = { transactions: [
    { event: done, entry: ents[0].entry_id, element_in: n * 4 + 1, element_out: 1, kind: 'w', result: 'a', added: iso(NOW - 3 * 864e5) },
    { event: done, entry: ents[1].entry_id, element_in: n * 4 + 2, element_out: 2, kind: 'f', result: 'di', added: iso(NOW - 2 * 864e5) }] };
  const fixtures = [];
  events.forEach(e => { [[1, 2], [3, 4]].forEach(([h, a], j) => fixtures.push({ id: e.id * 10 + j, code: 2000 + e.id * 10 + j, event: e.id, team_h: e.id % 2 ? h : a, team_a: e.id % 2 ? a : h, kickoff_time: iso(Date.parse(e.deadline_time) + 2 * 3600e3), started: e.id <= done, finished: e.id <= done, finished_provisional: e.id <= done, team_h_score: e.id <= done ? e.id % 3 : null, team_a_score: e.id <= done ? (e.id + 1) % 3 : null, minutes: e.id <= done ? 90 : 0 })); });
  const live = g => { const el = {}; elements.forEach(p => { if (p.id % 5 === 0 && g > done) return; el[p.id] = { stats: { minutes: (p.id + g) % 4 ? 90 : 0, total_points: (p.id + g) % 4 ? 2 + ((p.id + g) % 7) : 0, goals_scored: (p.id + g) % 11 ? 0 : 1, bonus: (p.id + g) % 13 ? 0 : 2, bps: 10 + (p.id % 20) } }; }); return { elements: el, fixtures: [] }; };
  const lineup = () => { const m = {}; ents.forEach(le => { const own = choices.filter(c => c.entry === le.entry_id).map(c => c.element); m[le.entry_id] = {}; own.forEach((el, j) => { m[le.entry_id][el] = j + 1; }); }); return m; };
  const classic = { boot: { elements: elements.map(e => Object.assign({}, e, { id: e.id + 500 })), teams: clubs }, fixtures, dream: { team: [{ element: 501 }, { element: 503 }] }, live: null };
  const raw = { boot: { events, teams: clubs, elements }, details: d, choices: { choices }, estat, transactions: tx, fixtures, lineups: lineup(), finishedLive: { [done]: live(done) }, finishedLineups: { [done]: lineup() }, classic, gwLive: live(cur) };
  const fin = {}; for (let g = 1; g < done; g++) fin[g] = true;
  const statics = { fc27: { 80001: 86, 80002: 79 }, fc26: { 80003: 75 }, existingRatings: {}, ratingsVersion: null, natMap: { 80001: 'ES' }, gwStatsFinal: Object.assign({}, fin), gwLogLogged: Object.assign({}, fin) };
  return { raw, statics, now: new Date(NOW), details: d };
}
module.exports = { TEAMS, AVG_LE, NOW, details, world, roundRobin };
