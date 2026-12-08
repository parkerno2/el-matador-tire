/* stats/board.js: the Stats tab's catalogue (wave 8, 6 Dec 2026). Parker: "Usually people want to see how they stack up
   against others"; "something you can click into and swipe out of, almost like a player [sheet], and you can see where
   you are and where everyone else is"; "We're not trying to build 'you can have everything at a glance'". So Stats is
   league-first, in the spirit of the ESPN app's Stat Leaders: four groups of a few stats each, every stat one number a
   manager (src/data/insights.js leaders()), its leader on a card, and a sheet (src/sheets/stat.js) with the stat's one
   line definition, you, the eight ranked and the one detail that explains it for everyone.

   Each stat: name (the sheet's title), card (the card's label when it differs: a stat where the fewest is the best says
   so), def() (one plain line), fmt(team) (the number as shown), and for the gaps the sheet writes under your figure:
   scale (the share, shown as a percentage), dp (decimals of a gap to the average), unit (after a gap). detail: the
   section that explains the stat for everyone, { title, lines(team) -> [{ html, fig, tone, open }] }: a line's words (meta),
   its small figure, the figure's tone ('up' a signed gain, 'dn' a signed loss) and a player to open.

   Managers by first name; no team name below the header line; the numbers are the module's alone (no engine call
   beyond ORD, mpxRecord and the names). No explanatory subtitles: the definitions are the one line a stat needs.

   The first-impression pass (7 Dec 2026; a new member found every stat, slowly in places): a stat says what it counts
   ("Points from goals", never "Goals", which the matchup uses for a count of goals) and its figures carry their unit
   ("137 pts"; Luck stays in league points, a record and a share say theirs already). you(t): the card's line for you
   when the plain "You 6th, 81 pts" would answer the wrong question: a Decisions card shows the other end of the league
   too ("Most: Callum 97 pts" under the fewest), and Luck says lucky or unlucky in words beside the figure, as its
   sheet's line does (gaps()), never a race behind the luckiest.

   Wave 11 (7 Dec 2026; the audit's item 10): a detail that lists each manager's top player is sorted by that player's
   figure, most first (detail.sort), and says what it is ("Each manager's top scorer from goals"; it read "Most points
   from goals" over the eight in league order). A Decisions stat has no leader, it has two ends (ends: their words): its
   card is the stat's own name with both ends, each labelled ("Fewest  Jonah 14 pts", "Most  Callum 97 pts"), and you
   under them (it read "Fewest left on the bench"). */
import * as UI from '../../ui.js';
import * as I from '../../data/insights.js';

const esc = UI.esc;
const ORDN = v => (typeof ORD === 'function' ? ORD(v) : v + 'th');
export const first = t => UI.first(t);
const MINUS = '−';
/* a whole number as shown: the minus sign, never a hyphen */
export const nm = v => (v < 0 ? MINUS + Math.abs(v) : String(v));
/* a signed figure: + above, the minus sign below, 0 alone */
export const sgn = (v, d = 0) => { const p = Math.pow(10, d), r = Math.round(v * p) / p; return r > 0 ? '+' + r.toFixed(d) : r < 0 ? MINUS + Math.abs(r).toFixed(d) : (0).toFixed(d); };
/* one decimal, the minus sign */
export const f1 = v => { const r = (Math.round(v * 10) / 10).toFixed(1); return r.charAt(0) === '-' ? (r === '-0.0' ? '0.0' : MINUS + r.slice(1)) : r; };
export const rec = o => o.w + '-' + o.d + '-' + o.l;
export const pct = v => Math.round(v * 100) + '%';
/* points with their unit: "137 pts", "1 pt", "−27 pts"; signed: "+68 pts" */
export const pts = v => nm(v) + (Math.abs(v) === 1 ? ' pt' : ' pts');
export const spts = v => sgn(v) + (Math.abs(Math.round(v)) === 1 ? ' pt' : ' pts');
export function span(gws) { return !gws.length ? '' : gws.length === 1 ? 'GW' + gws[0] : 'GW' + gws[0] + '-' + gws[gws.length - 1]; }
/* "Ravi", "Ravi and Owen", "Ravi, Owen and Callum" */
export function names(list) { const f = list.map(first); return f.length < 2 ? f.join('') : f.slice(0, -1).join(', ') + ' and ' + f[f.length - 1]; }
const n = v => '<span class="n">' + v + '</span>';
const RESW = { W: 'won', D: 'drew', L: 'lost' };
const POSW = { GKP: 'goalkeepers', DEF: 'defenders', MID: 'midfielders', FWD: 'forwards' };

/* the four groups, in the order of their tabs */
export const GROUPS = [
  { id: 'results', label: 'Results', stats: ['pf', 'ap', 'luck', 'close'] },
  { id: 'positions', label: 'Positions', stats: ['GKP', 'DEF', 'MID', 'FWD'] },
  { id: 'scoring', label: 'Scoring', stats: ['goals', 'assists', 'cs', 'bonus', 'defcon', 'cards'] },
  { id: 'decisions', label: 'Decisions', stats: ['bench', 'noshow', 'moves'] },
];
export const groupOf = id => GROUPS.find(g => g.stats.includes(id)) || null;

const board = () => I.leaders().stats;
const val = id => t => board()[id].v[t];
/* the top contributor lines: one player and his points, the row opens him */
const topLine = p => (p ? [{ html: esc(p.name), fig: pts(p.pts), open: p.code, v: p.pts }] : [{ html: 'None' }]);
const posTop = k => t => topLine((I.players().teams[t] || []).filter(p => p.pos === k && p.pts)[0]);
const srcTop = k => t => topLine(((I.contributors().teams[t] || {})[k] || [])[0]);
/* a move: who came in and what he scored, who went and what he scored in the same weeks */
const moveWords = m => esc(m.ins.map(p => p.name).join(', ')) + ' ' + n(nm(m.inPts)) + ' for ' + esc(m.outs.map(p => p.name).join(', ')) + ' ' + n(nm(m.outPts));
const tone = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
/* luck in words beside the figure (a tenth of a point either way is neither) */
export const luckWord = v => (Math.round(v * 10) / 10 > 0 ? 'lucky' : Math.round(v * 10) / 10 < 0 ? 'unlucky' : 'neither lucky nor unlucky');
/* a Decisions stat's two ends (wave 11): the managers at the good end (rank 1) and at the other, each end's figure;
   { a: { teams, fig, word }, b: { teams, fig, word } } with the stat's own words (ends) */
export function endsOf(id) {
  const S = board()[id], M = STATS[id], far = S.order[S.order.length - 1];
  const A = S.lead.length ? S.lead : S.order.slice(0, 1), B = S.order.filter(x => S.v[x] === S.v[far] && !A.includes(x));
  return { a: { teams: A, fig: M.fmt(A[0]), word: M.ends[0] }, b: B.length ? { teams: B, fig: M.fmt(far), word: M.ends[1] } : null };
}
/* a Decisions card's line for you, under the two ends: where you sit, from the good end ("You 5th fewest, 40 pts") */
const youEnd = id => t => {
  const S = board()[id], M = STATS[id], E = endsOf(id); if (!t || !(t in S.v)) return '';
  const w0 = M.ends[0].toLowerCase(), w1 = M.ends[1].toLowerCase();
  if (E.a.teams.includes(t)) return E.a.teams.length > 1 ? 'You share the ' + w0 : 'You have the ' + w0;
  if (E.b && E.b.teams.includes(t)) return E.b.teams.length > 1 ? 'You share the ' + w1 : 'You have the ' + w1;
  return 'You ' + ORDN(S.rank[t]) + (S.low ? ' ' + w0 : '') + ', <span class="n">' + M.fmt(t) + '</span>';
};

export const STATS = {
  /* ---------- Results ---------- */
  pf: { name: 'Points scored', fmt: t => pts(val('pf')(t)), unit: ' pts',
    def: () => 'Your gameweek scores added up, every finished gameweek.',
    detail: { title: 'A gameweek and the best', lines: t => { const R = I.results().teams[t]; return [{ html: n(f1(R.avg)) + ' a gameweek' + (R.hi ? ' · best ' + n(R.hi.me) + ' in GW' + R.hi.gw : '') }]; } } },
  ap: { name: 'All-play', fmt: t => pct(val('ap')(t)), scale: 100, unit: ' points',
    def: () => 'The share of games you would have won playing ' + I.allRivals() + ' managers every gameweek, a draw counting half.',
    detail: { title: 'All-play record', lines: t => { const a = I.tables().teams[t].ap, r = typeof mpxRecord === 'function' ? mpxRecord(t) : null; return [{ html: n(rec(a)) + ' against the league' + (r && r.played ? ' · ' + n(ORDN(r.pos)) + ' in the table' : '') }]; } } },
  luck: { name: 'Luck', fmt: t => sgn(val('luck')(t), 1), dp: 1, signed: true,
    you: t => { const S = board().luck; return 'You ' + ORDN(S.rank[t]) + ', <span class="n">' + sgn(S.v[t], 1) + '</span>, ' + luckWord(S.v[t]); },
    def: () => 'League points above or below what your scores would have earned against ' + I.allRivals() + ' managers every gameweek.',
    detail: { title: 'Table points v all-play points', lines: t => { const X = I.tables().teams[t]; return [{ html: n(X.real.pts) + ' in the table v ' + n(f1(X.ap.pts)) + ' all-play' }]; } } },
  close: { name: 'Close games', fmt: t => rec(I.results().teams[t].close), unit: ' points',
    def: () => 'Your record in matchups decided by ' + I.closeMargin() + ' points or fewer, ranked by the league points they earned.',
    detail: { title: 'Every close game', lines: t => { const RS = I.results(), W = RS.teams[t].weeks.filter(w => Math.abs(w.margin) <= RS.close);
      return [{ html: W.length ? W.map(w => 'GW' + w.gw + ' ' + RESW[w.res] + ' ' + n(w.me + '-' + w.op)).join(', ') : 'None' }]; } } },
  /* ---------- Positions ---------- */
  GKP: { name: 'Points from goalkeepers', top: 'Each manager’s top goalkeeper' }, DEF: { name: 'Points from defenders', top: 'Each manager’s top defender' },
  MID: { name: 'Points from midfielders', top: 'Each manager’s top midfielder' }, FWD: { name: 'Points from forwards', top: 'Each manager’s top forward' },
  /* ---------- Scoring: FPL's own breakdown of the points that counted ---------- */
  goals: { name: 'Points from goals', def: () => 'Points your XI earned from goals.', top: 'Each manager’s top scorer from goals' },
  assists: { name: 'Points from assists', def: () => 'Points your XI earned from assists.', top: 'Each manager’s top scorer from assists' },
  cs: { name: 'Points from clean sheets', def: () => 'Points your XI earned from clean sheets.', top: 'Each manager’s top scorer from clean sheets' },
  bonus: { name: 'Bonus points', def: () => 'Bonus points your XI earned.', top: 'Each manager’s top bonus earner' },
  defcon: { name: 'Points from defensive contributions', def: () => 'Points your XI earned for defensive contributions: tackles, blocks, interceptions and clearances.', top: 'Each manager’s top scorer from defensive contributions' },
  cards: { name: 'Points lost to cards', def: () => 'Points your XI lost to yellow and red cards.', top: 'Each manager’s most points lost' },
  /* ---------- Decisions ---------- */
  bench: { name: 'Points left on the bench', ends: ['Fewest', 'Most'], fmt: t => pts(val('bench')(t)), unit: ' pts', you: youEnd('bench'),
    def: () => 'How many more points the best legal XI from your fifteen would have scored each week, after automatic subs.',
    detail: { title: 'Results it cost', lines: t => { const C = I.lineups().teams[t].cost;
      return C.length ? C.map(w => ({ html: 'GW' + w.gw + ' v ' + esc(first(w.opp)) + ': ' + RESW[w.res] + ' ' + n(w.act + '-' + w.op) + ', the best XI ' + RESW[w.bestRes] + ' ' + n(w.best + '-' + w.op) })) : [{ html: 'No result changed' }]; } } },
  noshow: { name: 'No-shows', ends: ['Fewest', 'Most'], fmt: t => String(val('noshow')(t)), you: youEnd('noshow'),
    def: () => 'Starters who played no minutes and stayed in your XI because no sub could come on.',
    detail: { title: 'Who and when', lines: t => { const R = I.noShows().teams[t].rows.slice().sort((a, b) => a.gw - b.gw);
      return [{ html: R.length ? R.map(r => esc(r.name) + ' GW' + r.gw).join(', ') : 'None' }]; } } },
  moves: { name: 'Transfers net', ends: ['Highest', 'Lowest'], fmt: t => spts(val('moves')(t)), signed: true, unit: ' pts', you: youEnd('moves'),
    def: () => 'What the players you brought in scored while in your squad, minus what the players you let go scored in those weeks.',
    detail: { title: 'Best and worst move', lines: t => { const M = I.moves().teams[t];
      if (!M.done) return [{ html: M.pending ? 'No move finished yet' : 'No moves yet' }];
      if (M.done === 1) return [{ html: 'Only move: ' + moveWords(M.best), fig: spts(M.best.net), tone: tone(M.best.net) }];
      return [{ html: 'Best: ' + moveWords(M.best), fig: spts(M.best.net), tone: tone(M.best.net) }, { html: 'Worst: ' + moveWords(M.worst), fig: spts(M.worst.net), tone: tone(M.worst.net) }]; } } },
};
/* the positions and the sources share their shape */
/* their details list each manager's top player, sorted by his figure (sort: most first, by size for the points lost) */
I.POS.forEach(([k]) => Object.assign(STATS[k], { fmt: t => pts(val(k)(t)), unit: ' pts', def: () => 'Points your ' + POSW[k] + ' scored that counted for you.', detail: { title: STATS[k].top, lines: posTop(k), sort: true } }));
['goals', 'assists', 'cs', 'bonus', 'defcon', 'cards'].forEach(k => Object.assign(STATS[k], { fmt: t => pts(val(k)(t)), unit: ' pts', detail: { title: STATS[k].top, lines: srcTop(k), sort: true } }));
export const label = id => STATS[id].card || STATS[id].name;

/* ---------- the open row: what a manager's figure is made of (wave 11b, 8 Dec 2026) ----------
   Parker: "it would be interesting to be able to see a dropdown, like who has scored the most goals for CJ, the points
   breakdown ... for everything on the stats page." lines(id, team) -> [L], the lines a manager's row opens to on the
   stat sheet (views.js chart), from insights' breakdown(): L = { lab (a player's name) or gw ("GW14", a week's label),
   meta (HTML), fig (the line's share of the row's figure, as the row shows it), lost (a losing score, regular), tone,
   open (a player code), wide (text that takes the label's room too, "and 6 more") }. The figures add up to the row's
   (tests/app-stats8.js B): the first eight and then "and 6 more" with the rest summed, never an ellipsis; Luck's
   tenths are rounded so they add up to the tenth the row shows. */
const CAP = 8;
const plural = (k, one, many) => n(k) + ' ' + (k === 1 ? one : many);
const weeksW = k => plural(k, 'week', 'weeks');
/* the first eight, then one line for the rest (nine are shown whole: "and 1 more" is never worth a line) */
function cap(items, line, more) { return items.length <= CAP + 1 ? items.map(line) : items.slice(0, CAP).map(line).concat([more(items.slice(CAP))]); }
const sum = (xs, f) => xs.reduce((a, x) => a + f(x), 0);
const COUNT = {
  goals: c => plural(c.n, 'goal', 'goals'), assists: c => plural(c.n, 'assist', 'assists'), cs: c => plural(c.n, 'clean sheet', 'clean sheets'),
  bonus: c => 'in ' + plural(c.n, 'game', 'games'), defcon: c => 'in ' + plural(c.n, 'game', 'games'),
  cards: c => [c.y ? plural(c.y, 'yellow', 'yellows') : '', c.r ? plural(c.r, 'red', 'reds') : ''].filter(Boolean).join(', '),
};
const NONE = { goals: 'No points from goals', assists: 'No points from assists', cs: 'No clean sheets', bonus: 'No bonus points', defcon: 'No points from defensive contributions', cards: 'No cards', GKP: 'No goalkeeper fielded', DEF: 'No defender fielded', MID: 'No midfielder fielded', FWD: 'No forward fielded' };
const player = (p, meta) => ({ lab: p.name, meta, fig: pts(p.v), open: p.code });
const moreP = rest => ({ wide: 'and ' + n(rest.length) + ' more', fig: pts(sum(rest, p => p.v)) });
const score = (w, me, op) => '<span class="n' + (w === 'L' ? ' lost' : '') + '">' + me + '-' + op + '</span>';
/* a name and his figure never part at a line's end (a no-break space): "Osula 24", never "Osula" over "24" */
const NB = '&#160;';
const who = list => list.map(p => esc(p.name) + NB + n(nm(p.pts))).join(', ');
/* tenths that add up: each part rounded, then nudged a tenth at a time (the part furthest the other way first) until
   they add up to the total as shown; no part moves more than a tenth from its own rounding */
export function tenths(parts, total) {
  const x = parts.map(v => v * 10), r = x.map(Math.round), want = Math.round(total * 10);
  let d = want - r.reduce((a, b) => a + b, 0);
  const order = x.map((v, i) => i).sort((a, b) => (d > 0 ? (x[b] - r[b]) - (x[a] - r[a]) : (x[a] - r[a]) - (x[b] - r[b])));
  for (let k = 0; d && k < order.length; k++) { const s = d > 0 ? 1 : -1; r[order[k]] += s; d -= s; }
  return r.map(v => v / 10);
}
export function lines(id, t) {
  const B = I.breakdown(id, t); if (!B) return [];
  if (id === 'pf') {
    const gap = B.gaps.map(g => ({ gw: 'GW' + g.gw, meta: 'the score ' + n(g.score) + ', the GW Log XI ' + n(g.log), fig: spts(g.v) }));
    return cap(B.items, p => player(p, weeksW(p.n)), moreP).concat(gap);
  }
  if (I.POS.some(([k]) => k === id)) return B.items.length ? cap(B.items, p => player(p, weeksW(p.n)), moreP) : [{ wide: NONE[id] }];
  if (COUNT[id]) return B.items.length ? cap(B.items, p => player(p, COUNT[id](p)), moreP) : [{ wide: NONE[id] }];
  if (id === 'ap') {
    const r3 = ws => ({ w: sum(ws, w => w.w), d: sum(ws, w => w.d), l: sum(ws, w => w.l) });
    return cap(B.items, w => ({ gw: 'GW' + w.gw, meta: n(nm(w.me)) + (Math.abs(w.me) === 1 ? ' pt' : ' pts'), fig: rec(w) }), rest => ({ wide: 'and ' + plural(rest.length, 'earlier week', 'earlier weeks'), fig: rec(r3(rest)) }));
  }
  if (id === 'luck') {
    const shown = B.items.slice(0, B.items.length <= CAP + 1 ? B.items.length : CAP), folded = B.items.slice(shown.length);
    const rest = { n: B.rest.n + folded.length, v: B.rest.v + sum(folded, w => w.v) };
    const T = tenths(shown.map(w => w.v).concat(rest.n ? [rest.v] : []), B.v);
    const out = shown.map((w, i) => ({ gw: 'GW' + w.gw, meta: RESW[w.res] + ' ' + score(w.res, w.me, w.op) + ', all-play ' + n(rec(w)), fig: sgn(T[i], 1) }));
    if (!shown.length) out.push({ wide: 'No week stands out' });
    if (rest.n) out.push({ wide: (shown.length ? 'The other ' : 'All ') + weeksW(rest.n), fig: sgn(T[T.length - 1], 1) });
    return out;
  }
  if (id === 'close') {
    return B.items.length ? cap(B.items, w => ({ gw: 'GW' + w.gw, meta: RESW[w.res] + ' v ' + esc(first(w.opp)), fig: w.me + '-' + w.op, lost: w.res === 'L' }),
      rest => ({ wide: 'and ' + plural(rest.length, 'earlier game', 'earlier games'), fig: rec({ w: rest.filter(w => w.res === 'W').length, d: rest.filter(w => w.res === 'D').length, l: rest.filter(w => w.res === 'L').length }) })) : [{ wide: 'No close games' }];
  }
  if (id === 'bench') {
    return B.items.length ? cap(B.items, w => ({ gw: 'GW' + w.gw, meta: who(w.benched) + ' for ' + who(w.started), fig: pts(w.v) }),
      rest => ({ wide: 'and ' + plural(rest.length, 'earlier week', 'earlier weeks'), fig: pts(sum(rest, w => w.v)) })) : [{ wide: 'Nothing left on the bench' }];
  }
  if (id === 'noshow') {
    return B.items.length ? cap(B.items, r => ({ gw: 'GW' + r.gw, meta: esc(r.name), open: r.code }), rest => ({ wide: 'and ' + n(rest.length) + ' earlier' })) : [{ wide: 'None' }];
  }
  if (id === 'moves') {
    const nmz = list => esc(list.map(p => p.name).join(', '));
    const done = B.items.length ? cap(B.items, m => ({ gw: span(m.window), meta: nmz(m.ins) + NB + n(nm(m.inPts)) + ' for ' + nmz(m.outs) + NB + n(nm(m.outPts)), fig: spts(m.v), tone: tone(m.v) }),
      rest => ({ wide: 'and ' + n(rest.length) + ' more', fig: spts(sum(rest, m => m.v)) })) : [{ wide: B.pending.length ? 'No move finished yet' : 'No moves yet' }];
    return done.concat(B.pending.map(m => ({ gw: 'GW' + m.gw, meta: nmz(m.ins) + ' for ' + nmz(m.outs) + ', not played yet' })));
  }
  return [];
}

/* Luck's line under your figure: lucky or unlucky in plain words and by how many league points, then the two ends of
   the league (Parker's first-impression list, 7 Dec 2026: "5.8 behind Ravi" made luck a race) */
function luckLine(S, me) {
  const v = Math.round(S.v[me] * 10) / 10, by = f1(Math.abs(v)), unit = Math.abs(v) === 1 ? ' league point' : ' league points';
  const head = v > 0 ? 'Lucky by ' + by + unit : v < 0 ? 'Unlucky by ' + by + unit : 'Neither lucky nor unlucky';
  const hi = S.order[0], lo = S.order[S.order.length - 1], bits = [head];
  if (hi !== me) bits.push('luckiest ' + esc(first(hi)) + ' ' + sgn(S.v[hi], 1));
  if (lo !== me && lo !== hi) bits.push('unluckiest ' + esc(first(lo)) + ' ' + sgn(S.v[lo], 1));
  return bits.join(' · ');
}
/* the average as the chart's marker shows it */
export function avgText(id) {
  const S = board()[id], M = STATS[id];
  if (M.scale) return pct(S.avg);
  return f1(S.avg);
}
/* the line under your figure: the gap to the leader (or to the next one when you lead) and to the league's average. A
   share's gap is between two percentages, so it is in percentage points, said "points" (Parker's review, 8 Dec 2026:
   All-play's "34% behind CJ" was 71% less 37%: "34 points behind CJ") */
export function gaps(id, me) {
  const S = board()[id], M = STATS[id];
  if (!S || !(me in S.v)) return '';
  if (id === 'luck') return luckLine(S, me);
  const k = M.scale || 1, show = v => (M.scale ? Math.round(v * k) : v), mine = show(S.v[me]);
  const one = (txt, u) => (u === ' pts' && txt === '1' ? ' pt' : u === ' points' && txt === '1' ? ' point' : u || '');
  const whole = d => { const x = M.dp ? f1(d) : String(Math.round(d)); return x + one(x, M.unit); };
  const bits = [];
  if (S.rank[me] === 1) {
    const co = S.lead.filter(t => t !== me);
    if (co.length) bits.push('Level with ' + esc(names(co)));
    else { const next = S.order.find(t => t !== me); if (next) bits.push(whole(Math.abs(mine - show(S.v[next]))) + (S.low ? ' fewer than ' : ' ahead of ') + esc(first(next))); }
  } else bits.push(whole(Math.abs(show(S.v[S.lead[0]]) - mine)) + (S.low ? ' more than ' : ' behind ') + esc(names(S.lead)));
  const avg = M.scale ? Math.round(S.avg * k) : Math.round(S.avg * 10) / 10, d = Math.round((mine - avg) * 10) / 10;
  const av = v => (M.scale ? whole(v) : f1(v) + (M.unit || ''));
  if (!d) bits.push('on the average');
  else bits.push(av(Math.abs(d)) + (S.low ? (d < 0 ? ' fewer than' : ' more than') : (d > 0 ? ' above' : ' below')) + ' the average');
  return bits.join(' · ');
}
