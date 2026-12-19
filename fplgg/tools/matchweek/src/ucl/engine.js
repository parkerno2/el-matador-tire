/* ucl/engine.js: European Nights, the club draft (wave 17, 15 Dec 2026). The owner's ask: "Build the Champions League
   club draft as a hidden page in the league's app: ... the wheel for the pick order, the pick board (clubs, plus one
   player per club as a switchable rule), standings, matches with owners, the bracket, favourites, and a replay of last
   season's knockouts." Eight managers draft the 24 clubs alive after the league phase, three each, and score as their
   clubs go through the knockout rounds.

   This file is the rules and nothing else: no import, no DOM, no global, no clock and no storage, so it runs under
   plain Node (tests/app-ucl.js) and the page can ask it the same question for any date. Every scoring value lives in
   RULES and nowhere else; the page's How points work sheet, the ceilings and the season's total are worked out from it.

   THE SHAPES
   season   { clubs: [C], matches: [M], goals: [G], assists: [A], scorers: { club: [P] }, players: { id: name }, start }
     C  { id, abbr, short, name, color, alt, rank, bye }   the pool: the 24 clubs through the league phase, by its table
     M  { id, date, round, leg, home, away, score: [h, a] | null, state: 'pre' | 'in' | 'post', completed, status,
          clock, shootout: [h, a] | null, adv, win, series }
        round is ESPN's slug (ROUNDS ids); a score includes extra time and never the shootout; adv, win and series are
        ESPN's own flags as club ids ('' when not set): advance, winner, and the series' winner
     G  { match, team, player, kind: 'goal' | 'penalty' | 'own goal', clock }   no shootout kicks; an own goal is listed
        under the club it counted for
     A  { match, team, player, n }
   draft    { pool: [club id], teams: [team, in pick order], picks: [{ team, club, player: { id, name } | null }] }

   WHAT IT ANSWERS
   fromEvents(events) -> { matches, goals, fixtures, players, clubs, unknown }   ESPN's scoreboard events to matches: the
     knockout rounds as M, the league phase as fixtures, every id a string, an event read twice kept once (the later
     read wins), an event of a round this file does not know left out and counted
   ties(season, asOf) -> [T]   legs to ties. T { key, round, a, b, legs: [M, M], played: [bool, bool], agg: [a, b] | null,
     done, winner, loser, by: 'aggregate' | 'penalties' | 'score' | 'flag', pens: [a, b] | null, aet, date }
   score(season, { asOf, rules, players }) -> { log: [E], clubs: { id: { pts, club, player, out, outRound, champion,
     log } }, ties }   every point as a log line; players is { club id: player id } (the player rule)
     E  { club, kind, pts, date, round, leg, match, tie, opp, score, agg, pens, aet, player, clock }
        kind: bye, leg-won, leg-drawn, tie-won, final-won, cup (the 12 for winning it all), goal, assist
   standings(season, draft, { asOf, rules }) -> { rows: [{ team, pos, picks, pts, club, player, alive, of, log }], score }
     a manager's total is the sum of his log and nothing else
   lineText(E) -> "Play-off second leg, drew 2-2"      playerLines([E]) -> the goals and assists of one player by match
   bracket(season, asOf) -> { rounds: [{ id, name, tab, size, known, ties: [T | null] }], at }   the ties in bracket
     order: two neighbours feed the same tie of the next round, worked out from who met whom
   stops(season) -> the replay's ten stops, each with the cut-off that counts exactly its matches and those before
   firstTie(season, club, asOf) -> the club's first tie when its fixture is known, else null
   squad(season, club) -> the players the season holds for a club (the pick board's list when no squad can be read)
   ceilings(rules) -> { playoff, bye }      seasonTotal(rules) -> { min, max }
   order(n, rounds, kind) -> the pick order as indexes (snake)
   newDraft, turn, legal, pick, undo, complete, each      the draft and its rules
   uniformInt(next32) -> n => a whole number from 0 to n - 1 without modulo bias (rejection sampling)
   drawOrder(list, randInt) -> the wheel's draw      shuffle(list, randInt)      mulberry32(seed)
   sampleDraft(season, teams, rules) -> the replay's draft: a seeded order, the best club left, its top scorer
   SEASON   this season (2026/27): its id and label, the calendar years of its knockouts, UEFA's dates for the page

   THE TRAP (data/ucl/README.md): on a second leg ESPN's winner flag marks the club that won the TIE, not the leg. A
   leg's result is its score. A tie's winner is the higher aggregate of its two legs; only when that is level does
   ESPN's advance flag (or the series' winner) decide. Nothing here reads a leg's result from a flag. */

/* ---------- the config: the only place a value lives ---------- */
export const RULES = {
  leg: { win: 2, draw: 1 },
  tie: { 'knockout-round-playoffs': 4, 'round-of-16': 6, quarterfinals: 8, semifinals: 10 },
  final: { win: 2, cup: 12, shootout: 'draw' },   /* 'draw': both get leg.draw and the winner the 12; 'win': the shootout winner gets final.win */
  bye: 4,                                             /* the top eight, from the day of the draw */
  players: { on: false, goal: 2, assist: 1 },         /* own goals and shootout kicks never count */
  draft: { clubsEach: 3, order: 'snake' },
  odds: { show: true, source: 'polymarket', event: 659671 },
};
/* the competition's shape: the knockout rounds in order (ESPN's slugs), how many ties each has and over how many legs;
   the pool is the 24 clubs through the league phase and the first eight of them skip the play-offs */
export const ROUNDS = [
  { id: 'knockout-round-playoffs', ties: 8, legs: 2, name: 'Play-offs', one: 'Play-off', tab: 'Play-offs' },
  { id: 'round-of-16', ties: 8, legs: 2, name: 'Round of 16', one: 'Round of 16', tab: 'Last 16' },
  { id: 'quarterfinals', ties: 4, legs: 2, name: 'Quarter-finals', one: 'Quarter-final', tab: 'Quarters' },
  { id: 'semifinals', ties: 2, legs: 2, name: 'Semi-finals', one: 'Semi-final', tab: 'Semis' },
  { id: 'final', ties: 1, legs: 1, name: 'The final', one: 'The final', tab: 'Final' },
];
export const FORMAT = { pool: 24, byes: 8, league: 'league-phase' };
/* this season, and the dates the page prints while it has no draft yet: UEFA's calendar for 2026/27, which UEFA marks
   as subject to change. A night is a day (ISO); a round is played over two pairs of nights. years: the calendar years
   whose scoreboards hold the knockout rounds */
export const SEASON = {
  id: '2026-27', label: '2026/27', years: [2027],
  calendar: [
    { name: 'League phase ends', nights: [['2027-01-27']] },
    { name: 'Play-off draw', nights: [['2027-01-29']] },
    { name: 'Play-offs', nights: [['2027-02-16', '2027-02-17'], ['2027-02-23', '2027-02-24']] },
    { name: 'Round of 16', nights: [['2027-03-09', '2027-03-10'], ['2027-03-16', '2027-03-17']] },
    { name: 'Quarter-finals', nights: [['2027-04-06', '2027-04-07'], ['2027-04-13', '2027-04-14']] },
    { name: 'Semi-finals', nights: [['2027-04-27', '2027-04-28'], ['2027-05-04', '2027-05-05']] },
    { name: 'The final', nights: [['2027-06-05']], place: 'Madrid' },
  ],
};

/* ---------- small helpers ---------- */
/* an id as a string, whatever it arrived as (ESPN sends both) */
export const sid = v => (v === null || v === undefined ? '' : String(v));
/* a time as milliseconds: a number, a Date or an ISO string; NaN for none (which means no cut-off) */
export function ms(d) {
  if (d === null || d === undefined || d === '') return NaN;
  if (typeof d === 'number') return d;
  if (typeof d === 'object' && typeof d.getTime === 'function') return d.getTime();
  return Date.parse(d);
}
const roundOf = id => { for (let i = 0; i < ROUNDS.length; i++) if (ROUNDS[i].id === id) return ROUNDS[i]; return null; };
const roundAt = id => { for (let i = 0; i < ROUNDS.length; i++) if (ROUNDS[i].id === id) return i; return -1; };
const byDate = (x, y) => (ms(x.date) || 0) - (ms(y.date) || 0) || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);
/* a match counts once it is complete, and at a cut-off only when it kicked off by then */
const played = (m, cut) => !!m && !!m.completed && !!m.score && (cut !== cut || ms(m.date) <= cut);

/* ---------- ESPN's scoreboard events to matches ---------- */
const num = v => { const n = parseFloat(v); return n === n ? n : 0; };
const has = v => v !== null && v !== undefined && v !== '';
export function fromEvents(events) {
  const ko = new Map(), lp = new Map(), goals = new Map(), players = {}, clubs = {};
  let unknown = 0;
  (events || []).forEach(ev => {
    const c = ev && (ev.competitions || [])[0];
    if (!c) return;
    const slug = (ev.season && ev.season.slug) || '';
    const comps = c.competitors || [], h = comps.filter(x => x && x.homeAway === 'home')[0], a = comps.filter(x => x && x.homeAway === 'away')[0];
    if (!h || !a) return;
    const league = slug === FORMAT.league;
    if (!league && !roundOf(slug)) { unknown++; return; }
    const idOf = x => sid(has(x.id) ? x.id : x.team && x.team.id), home = idOf(h), away = idOf(a);
    const st = (c.status && c.status.type) || (ev.status && ev.status.type) || {}, state = st.state === 'in' || st.state === 'post' ? st.state : 'pre';
    [h, a].forEach(x => { const t = x.team || {}, id = idOf(x); if (id) clubs[id] = { id, abbr: t.abbreviation || '', short: t.shortDisplayName || t.displayName || '', name: t.displayName || '', color: String(t.color || '').toLowerCase(), alt: String(t.alternateColor || '').toLowerCase() }; });
    const win = x => (x.series && x.series.competitors || []).filter(s => s && s.winner)[0];
    const m = {
      id: sid(ev.id), date: ev.date || c.date || '', round: slug, leg: c.leg && +c.leg.value ? +c.leg.value : null, home, away,
      score: state === 'pre' ? null : [num(h.score), num(a.score)], state, completed: !!st.completed,
      status: String(st.name || '').replace(/^STATUS_/, ''), clock: ((c.status || ev.status || {}).displayClock) || '',
      shootout: has(h.shootoutScore) || has(a.shootoutScore) ? [num(h.shootoutScore), num(a.shootoutScore)] : null,
      adv: h.advance ? home : a.advance ? away : '', win: h.winner ? home : a.winner ? away : '', series: win(c) ? sid(win(c).id) : '',
    };
    if (!m.id) return;
    const g = [];
    (c.details || []).forEach(d => {
      if (!d || !d.scoringPlay || d.shootout) return;   /* goals only, never a shootout kick */
      const who = (d.athletesInvolved || [])[0] || {}, pid = sid(who.id);
      if (pid && who.displayName) players[pid] = who.displayName;
      g.push({ match: m.id, clock: (d.clock && d.clock.displayValue) || '', team: sid(d.team && d.team.id), player: pid || null, kind: d.ownGoal ? 'own goal' : d.penaltyKick ? 'penalty' : 'goal' });
    });
    /* an event read twice (the year's answer and today's) is one match: the later read replaces the earlier */
    (league ? lp : ko).set(m.id, m);
    if (!league) goals.set(m.id, g);
  });
  return { matches: [...ko.values()].sort(byDate), goals: [].concat(...[...goals.values()]), fixtures: [...lp.values()].sort(byDate), players, clubs, unknown };
}

/* ---------- legs to ties ---------- */
export function ties(season, asOf) {
  const cut = ms(asOf), groups = new Map();
  ((season && season.matches) || []).forEach(m => {
    const r = roundOf(m.round); if (!r) return;
    const k = r.legs === 1 ? m.round : m.round + ':' + [sid(m.home), sid(m.away)].sort().join('-');
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(m);
  });
  const out = [];
  groups.forEach((g, key) => {
    const r = roundOf(g[0].round);
    const legs = g.slice().sort((x, y) => (x.leg || 9) - (y.leg || 9) || byDate(x, y)).slice(0, r.legs);
    const first = legs[0], last = r.legs === 2 ? legs[1] || null : first, a = sid(first.home), b = sid(first.away);
    const P = legs.map(m => played(m, cut)), agg = [0, 0];
    legs.forEach((m, i) => { if (!P[i]) return; const same = sid(m.home) === a; agg[0] += same ? m.score[0] : m.score[1]; agg[1] += same ? m.score[1] : m.score[0]; });
    const done = !!last && played(last, cut), whole = P.every(Boolean) && legs.length === r.legs;
    let winner = '', by = '';
    if (done) {
      if (whole && agg[0] !== agg[1]) { winner = agg[0] > agg[1] ? a : b; by = r.legs === 1 ? 'score' : 'aggregate'; }
      else {
        /* level, so penalties: ESPN's advance flag, else its series winner, else the shootout's own score; a final has
           no series, and there its winner flag is the match's own (the trap is a second leg's) */
        const so = last.shootout, kicks = so && so[0] !== so[1] ? sid(so[0] > so[1] ? last.home : last.away) : '';
        winner = r.legs === 2 ? sid(last.adv) || sid(last.series) || kicks : kicks || sid(last.win);
        by = whole ? 'penalties' : 'flag';
      }
    }
    const so = done && last.shootout ? (sid(last.home) === a ? [last.shootout[0], last.shootout[1]] : [last.shootout[1], last.shootout[0]]) : null;
    out.push({ key, round: r.id, a, b, legs, played: P, agg: P.some(Boolean) ? agg : null, done, winner, loser: winner ? (winner === a ? b : a) : '', by,
      pens: by === 'penalties' ? so : null, aet: done && /AET|PEN/.test(String(last.status || '')), date: (last || first).date });
  });
  return out.sort((x, y) => roundAt(x.round) - roundAt(y.round) || byDate(x.legs[0], y.legs[0]));
}

/* ---------- points, every one with its log line ---------- */
const KIND_ORDER = { bye: 0, 'leg-won': 1, 'leg-drawn': 1, 'final-won': 1, 'tie-won': 2, cup: 2, goal: 3, assist: 4 };
export function score(season, opt) {
  const o = opt || {}, rules = o.rules || RULES, cut = ms(o.asOf), picked = o.players || {}, log = [];
  const push = e => { if (e.pts) log.push(e); };
  const clubsIn = (season && season.clubs) || [];
  clubsIn.forEach(c => { if (c.bye) push({ club: sid(c.id), kind: 'bye', pts: rules.bye, date: (season && season.start) || '', round: '', leg: 0, match: '', tie: '', opp: '' }); });
  const TS = ties(season, o.asOf), live = new Map();
  TS.forEach(t => {
    const r = roundOf(t.round), fin = r.legs === 1;
    const line = (club, kind, pts, m, i) => {
      const mine = sid(m.home) === club, isA = club === t.a;
      return { club, kind, pts, date: m.date, round: t.round, leg: fin ? 0 : i + 1, match: sid(m.id), tie: t.key, opp: isA ? t.b : t.a,
        score: mine ? [m.score[0], m.score[1]] : [m.score[1], m.score[0]], agg: t.agg ? (isA ? [t.agg[0], t.agg[1]] : [t.agg[1], t.agg[0]]) : null,
        pens: t.pens ? (isA ? [t.pens[0], t.pens[1]] : [t.pens[1], t.pens[0]]) : null, aet: /AET|PEN/.test(String(m.status || '')) };
    };
    t.legs.forEach((m, i) => {
      if (!t.played[i]) return;
      live.set(sid(m.id), { m, i, t });
      const hg = m.score[0], ag = m.score[1], home = sid(m.home), away = sid(m.away);
      if (hg !== ag) push(line(hg > ag ? home : away, fin ? 'final-won' : 'leg-won', fin ? rules.final.win : rules.leg.win, m, i));
      else if (!fin || rules.final.shootout === 'draw') [home, away].forEach(c => push(line(c, 'leg-drawn', rules.leg.draw, m, i)));
      else if (t.winner) push(line(t.winner, 'final-won', rules.final.win, m, i));   /* 'win': the shootout decides the final's result */
    });
    if (t.done && t.winner) { const m = fin ? t.legs[0] : t.legs[1], i = fin ? 0 : 1; push(line(t.winner, fin ? 'cup' : 'tie-won', fin ? rules.final.cup : rules.tie[t.round] || 0, m, i)); }
  });
  /* the player rule: goals (a penalty is a goal, an own goal never) and assists of the picked player, in knockout
     matches only, for the club he was picked with only */
  if (rules.players && rules.players.on) {
    const hit = (x, kind, pts, n) => {
      const at = live.get(sid(x.match)), club = sid(x.team); if (!at || !has(picked[club]) || sid(picked[club]) !== sid(x.player)) return;
      const r = roundOf(at.t.round);
      for (let k = 0; k < n; k++) push({ club, kind, pts, date: at.m.date, round: at.t.round, leg: r.legs === 1 ? 0 : at.i + 1, match: sid(at.m.id), tie: at.t.key, opp: club === at.t.a ? at.t.b : at.t.a, player: sid(x.player), clock: x.clock || '' });
    };
    ((season && season.goals) || []).forEach(g => { if (g.kind === 'goal' || g.kind === 'penalty') hit(g, 'goal', rules.players.goal, 1); });
    ((season && season.assists) || []).forEach(a => hit(a, 'assist', rules.players.assist, Math.max(0, Math.round(+a.n || 0))));
  }
  const when = e => { const t = ms(e.date); return t === t ? t : -1; };
  log.sort((x, y) => when(x) - when(y) || (x.match < y.match ? -1 : x.match > y.match ? 1 : 0) || KIND_ORDER[x.kind] - KIND_ORDER[y.kind]);
  const clubs = {}, blank = id => ({ id, pts: 0, club: 0, player: 0, out: false, outRound: '', champion: false, log: [] });
  clubsIn.forEach(c => { clubs[sid(c.id)] = blank(sid(c.id)); });
  log.forEach(e => { const c = clubs[e.club] || (clubs[e.club] = blank(e.club)); c.pts += e.pts; if (e.kind === 'goal' || e.kind === 'assist') c.player += e.pts; else c.club += e.pts; c.log.push(e); });
  TS.forEach(t => {
    if (!t.done || !t.winner) return;
    const L = clubs[t.loser] || (clubs[t.loser] = blank(t.loser)); L.out = true; L.outRound = t.round;
    if (t.round === 'final') (clubs[t.winner] || (clubs[t.winner] = blank(t.winner))).champion = true;
  });
  return { log, clubs, ties: TS };
}
/* the managers' table: each row's total is the sum of its own log (the same list its sheet shows) */
export function standings(season, draft, opt) {
  const o = opt || {}, d = draft || { teams: [], picks: [] }, picked = {};
  (d.picks || []).forEach(p => { if (p.player && has(p.player.id)) picked[sid(p.club)] = sid(p.player.id); });
  const S = score(season, { asOf: o.asOf, rules: o.rules, players: picked });
  const none = { pts: 0, club: 0, player: 0, out: false, log: [] };
  const rows = (d.teams || []).map(team => {
    const picks = (d.picks || []).filter(p => p.team === team), cl = picks.map(p => S.clubs[sid(p.club)] || none), log = [].concat(...cl.map(c => c.log));
    return { team, picks, pts: log.reduce((n, e) => n + e.pts, 0), club: cl.reduce((n, c) => n + c.club, 0), player: cl.reduce((n, c) => n + c.player, 0), alive: cl.filter(c => !c.out).length, of: picks.length, log };
  });
  rows.sort((x, y) => y.pts - x.pts || y.alive - x.alive || (x.team < y.team ? -1 : x.team > y.team ? 1 : 0));
  rows.forEach((r, i) => { r.pos = i && rows[i - 1].pts === r.pts ? rows[i - 1].pos : i + 1; });
  return { rows, score: S };
}

/* ---------- the log in words ---------- */
const legWord = e => (e.leg === 1 ? ' first leg' : e.leg === 2 ? ' second leg' : '');
const pair = p => p[0] + '-' + p[1];
export function lineText(e) {
  const r = roundOf(e.round), where = r ? r.one + legWord(e) : '';
  switch (e.kind) {
    case 'bye': return 'Top eight bye';
    case 'leg-won': return where + ', won ' + pair(e.score) + (e.aet ? ' after extra time' : '');
    case 'leg-drawn': return where + ', drew ' + pair(e.score);
    case 'final-won': return where + ', won ' + (e.score[0] === e.score[1] && e.pens ? 'on penalties, ' + pair(e.pens) : pair(e.score) + (e.aet ? ' after extra time' : ''));
    case 'tie-won': return e.pens ? 'Won the tie on penalties, ' + pair(e.pens) : e.agg ? 'Won the tie ' + pair(e.agg) : 'Won the tie';
    case 'cup': return e.pens ? 'Won the cup on penalties, ' + pair(e.pens) : 'Won the cup';
    case 'goal': return where + ', goal';
    case 'assist': return where + ', assist';
    default: return where;
  }
}
/* one player's goals and assists, a line a match and a kind: [{ text: "Round of 16 first leg, 2 goals", pts, n, kind, match }] */
export function playerLines(entries) {
  const out = [], at = {};
  (entries || []).forEach(e => {
    if (e.kind !== 'goal' && e.kind !== 'assist') return;
    const k = e.match + '|' + e.kind;
    if (!at[k]) { at[k] = { match: e.match, kind: e.kind, round: e.round, leg: e.leg, n: 0, pts: 0, text: '' }; out.push(at[k]); }
    at[k].n++; at[k].pts += e.pts;
  });
  out.forEach(l => { const r = roundOf(l.round); l.text = (r ? r.one + legWord(l) : '') + ', ' + l.n + ' ' + (l.kind === 'goal' ? (l.n === 1 ? 'goal' : 'goals') : (l.n === 1 ? 'assist' : 'assists')); });
  return out;
}

/* ---------- the bracket ---------- */
export function bracket(season, asOf) {
  const cut = ms(asOf), TS = ties(season, asOf), of = {}, now = {};
  ROUNDS.forEach(r => { of[r.id] = []; });
  TS.forEach(t => { of[t.round].push(t); now[t.key] = t; });
  /* a round's fixtures are known once one of its matches has kicked off, or the round before it is settled (the first
     round from the start); with no cut-off, whenever the round has fixtures at all */
  const settled = i => of[ROUNDS[i].id].length >= ROUNDS[i].ties && of[ROUNDS[i].id].every(t => t.done);
  const known = ROUNDS.map((r, i) => {
    const ts = of[r.id]; if (!ts.length) return false;
    if (cut !== cut) return true;
    if (ts.some(t => t.legs.some(m => ms(m.date) <= cut))) return true;
    let p = i - 1; while (p >= 0 && !of[ROUNDS[p].id].length) p--;
    return p < 0 || settled(p);
  });
  /* the places come from everything the season holds, whatever the cut-off, so a tie keeps its place from one stop of
     the replay to the next: the deepest round with fixtures in plain order (by kick-off), and each round before it
     where its clubs' next ties are */
  const all = {}; ROUNDS.forEach(r => { all[r.id] = []; });
  (cut !== cut ? TS : ties(season)).forEach(t => { all[t.round].push(t); });
  const plain = ts => ts.slice().sort((x, y) => byDate(x.legs[0], y.legs[0]) || (x.key < y.key ? -1 : 1));
  const place = ROUNDS.map(r => new Array(r.ties).fill(null));
  let deep = -1; ROUNDS.forEach((r, i) => { if (all[r.id].length) deep = i; });
  if (deep >= 0) {
    plain(all[ROUNDS[deep].id]).slice(0, ROUNDS[deep].ties).forEach((t, j) => { place[deep][j] = t; });
    for (let i = deep - 1; i >= 0; i--) {
      const pool = plain(all[ROUNDS[i].id]), used = {}, two = ROUNDS[i].ties >= 2 * ROUNDS[i + 1].ties;
      /* the tie a club came through sits where its next tie is fed from: two neighbours feed one tie */
      place[i + 1].forEach((t, j) => {
        if (!t) return;
        [t.a, t.b].forEach((c, k) => {
          const f = pool.filter(x => !used[x.key] && (x.a === c || x.b === c))[0], at = two ? j * 2 + k : j;
          if (!f || at >= place[i].length || place[i][at]) return;
          place[i][at] = f; used[f.key] = 1;
        });
      });
      pool.forEach(f => { if (used[f.key]) return; const at = place[i].indexOf(null); if (at > -1) { place[i][at] = f; used[f.key] = 1; } });
    }
  }
  /* the round to open on: the first known round still being played, else the last known one */
  let at = -1, last = 0; known.forEach((k, i) => { if (!k) return; last = i; if (at < 0 && !settled(i)) at = i; }); if (at < 0) at = last;
  return { rounds: ROUNDS.map((r, i) => ({ id: r.id, name: r.name, tab: r.tab, size: r.ties, known: known[i], ties: place[i].map(t => (t && known[i] ? now[t.key] || null : null)) })), at };
}

/* ---------- the replay's stops ---------- */
export function stops(season) {
  const TS = ties(season), out = [{ id: 'draft', name: 'The draft', round: '', leg: 0, asOf: null, matches: [] }];
  let firstKick = Infinity;
  ROUNDS.forEach(r => {
    for (let leg = 1; leg <= r.legs; leg++) {
      const list = TS.filter(t => t.round === r.id).map(t => t.legs[leg - 1]).filter(Boolean).sort(byDate);
      const times = list.map(m => ms(m.date)).filter(t => t === t);
      if (times.length) firstKick = Math.min(firstKick, Math.min.apply(null, times));
      out.push({ id: r.legs === 1 ? r.id : r.id + ':' + leg, name: r.legs === 1 ? r.one : r.one + (leg === 1 ? ' first legs' : ' second legs'), round: r.id, leg: r.legs === 1 ? 0 : leg,
        asOf: times.length ? Math.max.apply(null, times) : null, matches: list });
    }
  });
  if (firstKick < Infinity) out[0].asOf = firstKick - 1;   /* the draft: before a ball is kicked, so only the byes count */
  return out;
}
/* a club's first tie, once its fixture is known at the cut-off (bracket's rule): { tie, opp, round, date } or null */
export function firstTie(season, club, asOf) {
  const id = sid(club), B = bracket(season, asOf);
  for (let i = 0; i < B.rounds.length; i++) {
    if (!B.rounds[i].known) continue;
    const t = B.rounds[i].ties.filter(x => x && (x.a === id || x.b === id))[0];
    if (t) return { tie: t, opp: t.a === id ? t.b : t.a, round: t.round, date: t.legs[0].date, home: sid(t.legs[0].home) === id };
  }
  return null;
}

/* the players a season holds for a club, for the pick board when the club's squad cannot be read: its league phase
   scorers first (in their order, with their league phase goals and assists), then whoever scored or assisted for it in
   the knockouts, by name. An own goal's scorer is not the club's player. [{ id, name, goals?, assists? }] */
export function squad(season, club) {
  const id = sid(club), names = season.players || {}, out = [], seen = {};
  const add = (pid, name, more) => { const k = sid(pid), n = String(name || names[k] || ''); if (!has(pid) || !n || seen[k]) return; seen[k] = 1; out.push(Object.assign({ id: k, name: n }, more)); };
  ((season.scorers || {})[id] || []).forEach(p => add(p.id, p.name, { goals: num(p.goals), assists: num(p.assists) }));
  const rest = [];
  (season.goals || []).forEach(g => { if (sid(g.team) === id && g.kind !== 'own goal' && has(g.player)) rest.push(sid(g.player)); });
  (season.assists || []).forEach(a => { if (sid(a.team) === id && has(a.player)) rest.push(sid(a.player)); });
  rest.map(k => ({ k, n: String(names[k] || '') })).sort((x, y) => (x.n < y.n ? -1 : x.n > y.n ? 1 : 0)).forEach(x => add(x.k, x.n));
  return out;
}

/* ---------- what the config adds up to ---------- */
export function ceilings(rules) {
  const R = rules || RULES, leg = Math.max(R.leg.win, R.leg.draw);
  const fin = Math.max(R.final.win, R.final.shootout === 'draw' ? R.leg.draw : 0) + R.final.cup;
  const from = i => ROUNDS.slice(i).reduce((n, r) => n + (r.legs === 2 ? 2 * leg + (R.tie[r.id] || 0) : fin), 0);
  return { playoff: from(0), bye: R.bye + from(1) };
}
/* what a whole season hands out before players: one number while a won leg and a drawn one hand out the same (min = max) */
export function seasonTotal(rules) {
  const R = rules || RULES, lo = Math.min(R.leg.win, 2 * R.leg.draw), hi = Math.max(R.leg.win, 2 * R.leg.draw);
  const level = R.final.shootout === 'draw' ? 2 * R.leg.draw : R.final.win;
  let min = FORMAT.byes * R.bye, max = min;
  ROUNDS.forEach(r => {
    if (r.legs === 2) { min += r.ties * (2 * lo + (R.tie[r.id] || 0)); max += r.ties * (2 * hi + (R.tie[r.id] || 0)); }
    else { min += Math.min(R.final.win, level) + R.final.cup; max += Math.max(R.final.win, level) + R.final.cup; }
  });
  return { min, max };
}

/* ---------- the draft ---------- */
/* the pick order as indexes into the drawn order: a snake turns round at each end */
export function order(n, rounds, kind) {
  const out = [];
  for (let r = 0; r < rounds; r++) for (let i = 0; i < n; i++) out.push(kind === 'snake' && r % 2 ? n - 1 - i : i);
  return out;
}
/* how many clubs each manager takes: the config's, or fewer when the pool cannot give everyone that many */
export function each(draft, rules) {
  const R = rules || RULES, n = (draft.teams || []).length;
  return n ? Math.min(R.draft.clubsEach, Math.floor((draft.pool || []).length / n)) : 0;
}
export function newDraft(pool, teams) { return { pool: (pool || []).map(sid), teams: (teams || []).slice(), picks: [] }; }
/* who is on the clock: { n, of, round, team }, or null when the draft is complete (or cannot start) */
export function turn(draft, rules) {
  const R = rules || RULES, n = (draft.teams || []).length, per = each(draft, R), of = n * per, k = (draft.picks || []).length;
  if (!n || k >= of) return null;
  return { n: k + 1, of, round: Math.floor(k / n) + 1, team: draft.teams[order(n, per, R.draft.order)[k]] };
}
export const complete = (draft, rules) => (draft.teams || []).length > 0 && !turn(draft, rules);
/* '' when the pick is legal, else why not: done, turn, pool, taken, player (the rule is on and none was named), squad */
export function legal(draft, p, opt) {
  const o = opt || {}, R = o.rules || RULES, t = turn(draft, R), club = sid(p && p.club);
  if (!t) return 'done';
  if (!p || p.team !== t.team) return 'turn';
  if ((draft.pool || []).map(sid).indexOf(club) < 0) return 'pool';
  if ((draft.picks || []).some(x => sid(x.club) === club)) return 'taken';
  if (R.players && R.players.on) {
    if (!p.player || !has(p.player.id)) return 'player';
    const sq = o.squads && o.squads[club];
    if (sq && sq.map(x => sid(x && typeof x === 'object' ? x.id : x)).indexOf(sid(p.player.id)) < 0) return 'squad';
  }
  return '';
}
/* { ok, why, draft }: the draft with the pick on the end when it is legal, else the draft as it was */
export function pick(draft, p, opt) {
  const why = legal(draft, p, opt);
  if (why) return { ok: false, why, draft };
  const one = { team: p.team, club: sid(p.club), player: p.player && has(p.player.id) ? { id: sid(p.player.id), name: String(p.player.name || '') } : null };
  return { ok: true, why: '', draft: Object.assign({}, draft, { picks: (draft.picks || []).concat(one) }) };
}
export function undo(draft) { return (draft.picks || []).length ? Object.assign({}, draft, { picks: draft.picks.slice(0, -1) }) : draft; }

/* ---------- chance ---------- */
/* next32() hands over 32 random bits as a whole number from 0 to 4294967295; the answer is uniform on 0 to n - 1 because
   a draw from the uneven tail of the range is thrown away and drawn again (no modulo bias) */
export function uniformInt(next32) {
  return n => {
    n = Math.floor(n); if (!(n > 1)) return 0;
    const limit = 4294967296 - (4294967296 % n);
    let x; do { x = next32() >>> 0; } while (x >= limit);
    return x % n;
  };
}
/* the wheel: one manager leaves the list on each draw, the last is placed without one */
export function drawOrder(list, randInt) {
  const left = (list || []).slice(), out = [];
  while (left.length) out.push(left.splice(left.length === 1 ? 0 : randInt(left.length), 1)[0]);
  return out;
}
/* Fisher-Yates */
export function shuffle(list, randInt) {
  const a = (list || []).slice();
  for (let i = a.length - 1; i > 0; i--) { const j = randInt(i + 1), x = a[i]; a[i] = a[j]; a[j] = x; }
  return a;
}
/* a small seeded generator (mulberry32): the same seed, the same 32-bit numbers, on every machine */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return (t ^ (t >>> 14)) >>> 0; };
}
/* ---------- the replay's sample draft ----------
   The order: the league's teams sorted by name, shuffled (Fisher-Yates) by the seeded generator. Every pick is the best
   club left by league phase rank, and each club's player its top scorer of the league phase. The seed is the date of
   the 2025/26 final; any fixed number would do, and changing it changes who drew which place, never a club's points. */
export const SAMPLE_SEED = 20260530;
export function sampleDraft(season, teams, rules) {
  const R = rules || RULES;
  const sorted = (teams || []).slice().sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
  const drawn = shuffle(sorted, uniformInt(mulberry32(SAMPLE_SEED)));
  const clubs = ((season && season.clubs) || []).slice().sort((x, y) => x.rank - y.rank);
  const d = newDraft(clubs.map(c => c.id), drawn), per = each(d, R);
  order(drawn.length, per, R.draft.order).forEach((ti, k) => {
    const c = clubs[k]; if (!c) return;
    const top = ((season.scorers || {})[sid(c.id)] || [])[0];
    d.picks.push({ team: drawn[ti], club: sid(c.id), player: top ? { id: sid(top.id), name: top.name } : null });
  });
  d.sample = true;
  return d;
}
