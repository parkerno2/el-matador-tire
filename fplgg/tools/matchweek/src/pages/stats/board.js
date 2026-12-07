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
   beyond ORD, mpxRecord and the names). No explanatory subtitles: the definitions are the one line a stat needs. */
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
const topLine = p => (p ? [{ html: esc(p.name), fig: nm(p.pts), open: p.code }] : [{ html: 'None' }]);
const posTop = k => t => topLine((I.players().teams[t] || []).filter(p => p.pos === k && p.pts)[0]);
const srcTop = k => t => topLine(((I.contributors().teams[t] || {})[k] || [])[0]);
/* a move: who came in and what he scored, who went and what he scored in the same weeks */
const moveWords = m => esc(m.ins.map(p => p.name).join(', ')) + ' ' + n(nm(m.inPts)) + ' for ' + esc(m.outs.map(p => p.name).join(', ')) + ' ' + n(nm(m.outPts));
const tone = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');

export const STATS = {
  /* ---------- Results ---------- */
  pf: { name: 'Points scored', fmt: t => String(val('pf')(t)),
    def: () => 'Your gameweek scores added up, every finished gameweek.',
    detail: { title: 'A gameweek and the best', lines: t => { const R = I.results().teams[t]; return [{ html: n(f1(R.avg)) + ' a gameweek' + (R.hi ? ' · best ' + n(R.hi.me) + ' in GW' + R.hi.gw : '') }]; } } },
  ap: { name: 'All-play', fmt: t => pct(val('ap')(t)), scale: 100, unit: '%',
    def: () => 'The share of games you would have won playing all seven managers every gameweek, a draw counting half.',
    detail: { title: 'All-play record', lines: t => { const a = I.tables().teams[t].ap, r = typeof mpxRecord === 'function' ? mpxRecord(t) : null; return [{ html: n(rec(a)) + ' against the league' + (r && r.played ? ' · ' + n(ORDN(r.pos)) + ' in the table' : '') }]; } } },
  luck: { name: 'Luck', fmt: t => sgn(val('luck')(t), 1), dp: 1, signed: true,
    def: () => 'League points above or below what your scores would have earned against all seven managers every gameweek.',
    detail: { title: 'Table points v all-play points', lines: t => { const X = I.tables().teams[t]; return [{ html: n(X.real.pts) + ' in the table v ' + n(f1(X.ap.pts)) + ' all-play' }]; } } },
  close: { name: 'Close games', fmt: t => rec(I.results().teams[t].close), unit: ' points',
    def: () => 'Your record in matchups decided by ' + I.closeMargin() + ' points or fewer, ranked by the league points they earned.',
    detail: { title: 'Every close game', lines: t => { const RS = I.results(), W = RS.teams[t].weeks.filter(w => Math.abs(w.margin) <= RS.close);
      return [{ html: W.length ? W.map(w => 'GW' + w.gw + ' ' + RESW[w.res] + ' ' + n(w.me + '-' + w.op)).join(', ') : 'None' }]; } } },
  /* ---------- Positions ---------- */
  GKP: { name: 'Goalkeepers' }, DEF: { name: 'Defenders' }, MID: { name: 'Midfielders' }, FWD: { name: 'Forwards' },
  /* ---------- Scoring: FPL's own breakdown of the points that counted ---------- */
  goals: { name: 'Goals', def: () => 'Points your XI earned from goals.', top: 'Top scorer' },
  assists: { name: 'Assists', def: () => 'Points your XI earned from assists.', top: 'Top provider' },
  cs: { name: 'Clean sheets', def: () => 'Points your XI earned from clean sheets.', top: 'Top contributor' },
  bonus: { name: 'Bonus', def: () => 'Bonus points your XI earned.', top: 'Top contributor' },
  defcon: { name: 'Defensive contributions', def: () => 'Points your XI earned for defensive contributions: tackles, blocks, interceptions and clearances.', top: 'Top contributor' },
  cards: { name: 'Cards', def: () => 'Points your XI lost to yellow and red cards.', top: 'Most points lost' },
  /* ---------- Decisions ---------- */
  bench: { name: 'Points left on the bench', card: 'Fewest left on the bench', fmt: t => String(val('bench')(t)),
    def: () => 'How many more points the best legal XI from your fifteen would have scored each week, after automatic subs.',
    detail: { title: 'Results it cost', lines: t => { const C = I.lineups().teams[t].cost;
      return C.length ? C.map(w => ({ html: 'GW' + w.gw + ' v ' + esc(first(w.opp)) + ': ' + RESW[w.res] + ' ' + n(w.act + '-' + w.op) + ', the best XI ' + RESW[w.bestRes] + ' ' + n(w.best + '-' + w.op) })) : [{ html: 'No result changed' }]; } } },
  noshow: { name: 'No-shows', card: 'Fewest no-shows', fmt: t => String(val('noshow')(t)),
    def: () => 'Starters who played no minutes and stayed in your XI because no sub could come on.',
    detail: { title: 'Who and when', lines: t => { const R = I.noShows().teams[t].rows.slice().sort((a, b) => a.gw - b.gw);
      return [{ html: R.length ? R.map(r => esc(r.name) + ' GW' + r.gw).join(', ') : 'None' }]; } } },
  moves: { name: 'Transfers net', fmt: t => sgn(val('moves')(t)), signed: true,
    def: () => 'What the players you brought in scored while in your squad, minus what the players you let go scored in those weeks.',
    detail: { title: 'Best and worst move', lines: t => { const M = I.moves().teams[t];
      if (!M.done) return [{ html: M.pending ? 'No move finished yet' : 'No moves yet' }];
      if (M.done === 1) return [{ html: 'Only move: ' + moveWords(M.best), fig: sgn(M.best.net), tone: tone(M.best.net) }];
      return [{ html: 'Best: ' + moveWords(M.best), fig: sgn(M.best.net), tone: tone(M.best.net) }, { html: 'Worst: ' + moveWords(M.worst), fig: sgn(M.worst.net), tone: tone(M.worst.net) }]; } } },
};
/* the positions and the sources share their shape */
I.POS.forEach(([k]) => Object.assign(STATS[k], { fmt: t => nm(val(k)(t)), def: () => 'Points your ' + POSW[k] + ' scored that counted for you.', detail: { title: 'Top scorer', lines: posTop(k) } }));
['goals', 'assists', 'cs', 'bonus', 'defcon', 'cards'].forEach(k => Object.assign(STATS[k], { fmt: t => nm(val(k)(t)), detail: { title: STATS[k].top, lines: srcTop(k) } }));
export const label = id => STATS[id].card || STATS[id].name;

/* the average as the chart's marker shows it */
export function avgText(id) {
  const S = board()[id], M = STATS[id];
  if (M.scale) return pct(S.avg);
  return f1(S.avg);
}
/* the line under your figure: the gap to the leader (or to the next one when you lead) and to the league's average */
export function gaps(id, me) {
  const S = board()[id], M = STATS[id];
  if (!S || !(me in S.v)) return '';
  const k = M.scale || 1, show = v => (M.scale ? Math.round(v * k) : v), mine = show(S.v[me]);
  const whole = d => (M.dp ? f1(d) : String(Math.round(d))) + (M.unit || '');
  const bits = [];
  if (S.rank[me] === 1) {
    const co = S.lead.filter(t => t !== me);
    if (co.length) bits.push('Level with ' + esc(names(co)));
    else { const next = S.order.find(t => t !== me); if (next) bits.push(whole(Math.abs(mine - show(S.v[next]))) + (S.low ? ' fewer than ' : ' ahead of ') + esc(first(next))); }
  } else bits.push(whole(Math.abs(show(S.v[S.lead[0]]) - mine)) + (S.low ? ' more than ' : ' behind ') + esc(names(S.lead)));
  const avg = M.scale ? Math.round(S.avg * k) : Math.round(S.avg * 10) / 10, d = Math.round((mine - avg) * 10) / 10;
  const av = v => (M.scale ? String(Math.round(v)) + '%' : f1(v)) + (M.scale ? '' : M.unit || '');
  if (!d) bits.push('on the average');
  else bits.push(av(Math.abs(d)) + (S.low ? (d < 0 ? ' fewer than' : ' more than') : (d > 0 ? ' above' : ' below')) + ' the average');
  return bits.join(' · ');
}
