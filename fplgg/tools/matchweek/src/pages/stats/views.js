/* stats/views.js: the Stats tab's five views (wave 6, 5 Dec 2026, the second review's items 8, 9 and 14 on the prototype
   of the same day): Overview, Results, Points, Lineups, Moves, one pill row, the manager picker over all five. Stats is
   why each manager is where he is, for any manager: each view is the picked manager first and the league after.
   Every figure comes from src/data/insights.js (the finished gameweeks only); the styles are src/css/22-insights.css
   (classes ix-*) on the five text roles (t-sec, t-lab, t-meta, t-fig, t-sfig). One name per person: managers by first
   name in every list and table; the team name only in the context strip. No explanatory subtitles. */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';
import * as I from '../../data/insights.js';
import { contextStrip } from '../../context.js';

const esc = UI.esc;
const ORDN = n => (typeof ORD === 'function' ? ORD(n) : n + 'th');
const first = t => UI.first(t);
/* a signed figure: + for above, the minus sign for below (never a hyphen) */
export const sgn = (v, d = 0) => { const p = Math.pow(10, d), r = Math.round(v * p) / p; return r > 0 ? '+' + r.toFixed(d) : r < 0 ? '−' + Math.abs(r).toFixed(d) : (0).toFixed(d); };
export const f1 = v => { const r = (Math.round(v * 10) / 10).toFixed(1); return r.charAt(0) === '-' ? '−' + r.slice(1) : r; };
/* a whole number as shown: the minus sign, never a hyphen */
export const nm = v => (v < 0 ? '−' + Math.abs(v) : String(v));
export const pct1 = v => (Math.round(v * 1000) / 10).toFixed(1) + '%';
export const rec = o => o.w + '-' + o.d + '-' + o.l;
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
export function span(gws) { return !gws.length ? '' : gws.length === 1 ? 'GW' + gws[0] : 'GW' + gws[0] + '-' + gws[gws.length - 1]; }
const chev = () => UI.icon('chev', 14, 'currentColor', 2.2);
const RESW = { W: 'won', D: 'drew', L: 'lost' };
/* "Scored for you" on your own page, "Scored for Ravi" on his */
const forWho = sel => 'for ' + (sel === UI.you() ? 'you' : first(sel));

/* ---------- the views and the manager ---------- */
export const SUBS = [{ id: 'overview', title: 'Overview' }, { id: 'results', title: 'Results' }, { id: 'points', title: 'Points' }, { id: 'lineups', title: 'Lineups' }, { id: 'moves', title: 'Moves' }];
/* the table's order (the real table of the finished weeks), your team first in the switch */
export function order() { return I.tables().order.real.filter(t => TEAMS[t]); }
export function pickerOrder() { const me = UI.you(), o = order(); return me && TEAMS[me] ? [me].concat(o.filter(t => t !== me)) : o; }
export function picker(sel) {
  const me = UI.you();
  return '<div class="ix-pk" role="group" aria-label="Pick a manager">' + pickerOrder().map(t => '<button type="button" class="ix-pkb' + (t === sel ? ' on' : '') + '" data-ix-team="' + esc(t) + '" aria-pressed="' + (t === sel) + '" aria-label="' + esc(first(t) + (t === me ? ', you' : '')) + '">' + UI.crest(t, 28) + '</button>').join('') + '</div>'
    + contextStrip(sel, { cls: 'ix-cx' });
}
const empty = () => UI.empty('No finished gameweek yet', 'The stats start at full time of gameweek 1.');

/* ---------- the building blocks (each one line on one baseline) ---------- */
/* a rank as a small figure, or a quiet word for a size where first is not best ("2nd most") */
const rankFig = r => (r ? '<span class="t-sfig ix-rk">' + ORDN(r) + '</span>' : '');
/* cells: [{ k (label), v (the figure, HTML), u (unit), r (rank), m (meta HTML) }] */
function cells(list) {
  return '<div class="ix-cells c' + list.length + '">' + list.map(c => '<div class="ix-cell"><span class="ix-ch"><span class="t-sec">' + esc(c.k) + '</span>' + rankFig(c.r) + '</span>'
    + '<span class="ix-fl"><b class="t-fig">' + c.v + '</b>' + (c.u ? '<span class="t-meta">' + esc(c.u) + '</span>' : '') + '</span>'
    + (c.m ? '<span class="t-meta ix-cm">' + c.m + '</span>' : '') + '</div>').join('') + '</div>';
}
/* a summary row: the label and the figure on one baseline, one meta line under; a link when href is given */
function srow(o) {
  const tag = o.href ? 'a' : 'div';
  return '<' + tag + ' class="ix-sr' + (o.href ? ' tap' : '') + '"' + (o.href ? ' href="' + esc(o.href) + '"' : '') + (o.attrs || '') + '>'
    + '<span class="ix-sr1"><b class="t-lab ix-srl">' + o.label + '</b><span class="ix-fl">' + (o.fig != null ? '<b class="t-fig">' + o.fig + '</b>' : '') + (o.unit ? '<span class="t-meta">' + esc(o.unit) + '</span>' : '') + rankFig(o.rank) + '</span>' + (o.href ? chev() : '') + '</span>'
    + (o.meta ? '<span class="t-meta ix-srm">' + o.meta + '</span>' : '') + '</' + tag + '>';
}
const card = (inner, cls) => '<div class="ix-card' + (cls ? ' ' + cls : '') + '">' + inner + '</div>';
const you = t => (t === UI.you() ? ' you' : '');
const on = (t, sel) => (t === sel ? ' on' : '');
/* a league table: head [labels] and rows [{ t, cells: [HTML] }], the picked manager's row white, the rest grey */
function ltable(cls, head, rows, sel) {
  return card('<div class="ix-lt ' + cls + ' hd"><span class="t-sec">#</span><span class="t-sec">Manager</span>' + head.map(h => '<span class="t-sec">' + esc(h) + '</span>').join('') + '</div>'
    + rows.map(r => '<button type="button" class="ix-lr' + on(r.t, sel) + you(r.t) + '" data-ix-team="' + esc(r.t) + '" aria-pressed="' + (r.t === sel) + '" aria-label="' + esc(r.label) + '"><span class="ix-lt ' + cls + '">'
      + '<span class="t-sfig ix-i">' + r.i + '</span><span class="ix-tm">' + UI.crest(r.t, 22) + '<b class="t-lab">' + esc(first(r.t)) + '</b></span>'
      + r.cells.map(c => '<span class="t-sfig ix-v">' + c + '</span>').join('') + '</span></button>').join(''));
}
/* a player row: face, name, a meta line, the row's one figure */
function prow(p, opt = {}) {
  const pl = UI.player(p.code) || { Code: p.code, Player: p.name };
  return '<div class="ix-pr" data-open="player:' + esc(p.code) + '" role="button" tabindex="0" aria-label="' + esc(p.name + (opt.label ? ', ' + opt.label : '')) + '">' + UI.face(pl, 30)
    + '<span class="ix-prt"><b class="t-lab">' + esc(p.name) + '</b>' + (opt.meta ? '<span class="t-meta">' + opt.meta + '</span>' : '') + '</span>'
    + '<span class="ix-fl">' + (opt.unit ? '<span class="t-meta">' + esc(opt.unit) + '</span>' : '') + '<b class="t-fig' + (opt.quiet ? ' q' : '') + '">' + opt.fig + '</b></span></div>';
}
const POSN = { GKP: 'GK', DEF: 'DEF', MID: 'MID', FWD: 'FWD' };

/* ---------- Overview: five figures, one meaning each, then the league ---------- */
export function overview(sel) {
  const gws = I.finishedGws(); if (!gws.length) return empty();
  const P = I.profile(sel), R = P.results, TB = P.tables, L = P.lineups, M = P.moves;
  const lg = I.results().teams, avg = I.finishedGws().length ? Object.keys(lg).reduce((s, t) => s + lg[t].avg, 0) / Object.keys(lg).length : 0;
  const n = v => '<span class="n">' + v + '</span>';
  const rows = [
    srow({ href: '#/stats/results', label: 'Results', fig: rec(R), rank: TB.real.rank, meta: n(TB.real.pts) + ' league points · close games ' + n(rec(R.close)) }),
    /* all-play right under the record (Parker, 6 Dec 2026: "elevate it, it's hard to find") */
    srow({ href: '#/stats/results', label: 'All-play', fig: rec(TB.ap), rank: TB.ap.rank, meta: 'Against all seven every week' }),
    srow({ href: '#/stats/points', label: 'Points', fig: String(R.pf), unit: 'pts', rank: R.pfRank, meta: n(f1(R.avg)) + ' a gameweek · league ' + n(f1(avg)) }),
    srow({ href: '#/stats/results', label: 'Luck', fig: sgn(TB.luck.chances), unit: 'pts', rank: TB.luck.rank, meta: 'Table ' + n(ORDN(TB.real.rank)) + ' · xP table ' + n(ORDN(TB.xp.rank)) }),
    srow({ href: '#/stats/lineups', label: 'Lineups', fig: pct1(L.eff), rank: L.rank, meta: n(L.left) + ' points left on the bench' }),
    srow({ href: '#/stats/moves', label: 'Moves', fig: sgn(M.net), unit: 'pts', rank: M.done ? M.rank : 0, meta: M.n ? plural(M.n, 'move', 'moves') + ' · ' + n(M.started) + ' scored ' + esc(forWho(sel)) : 'No moves yet' }),
  ].join('');
  /* the league at a glance: the table's order, the four figures that rank */
  const res = I.results().teams, tb = I.tables().teams, lu = I.lineups().teams, mv = I.moves().teams;
  const glance = ltable('c4', ['Pts', 'Luck', 'Lineup', 'Moves'], order().map(t => ({ t, i: tb[t].real.rank, cells: [res[t].pf, sgn(tb[t].luck.chances), pct1(lu[t].eff), sgn(mv[t].net)],
    label: first(t) + ', ' + ORDN(tb[t].real.rank) + ': ' + res[t].pf + ' points, luck ' + sgn(tb[t].luck.chances) + ', lineup ' + pct1(lu[t].eff) + ', moves ' + sgn(mv[t].net) })), sel);
  return K.section('Season', { aside: span(gws) }) + card(rows) + K.section('League') + glance;
}

/* ---------- Results: the record, week by week, highs and lows, luck, against each manager ---------- */
function marginChart(R) {
  const W = R.weeks; if (!W.length) return '';
  const w = 340, h = 120, mid = 58, col = w / W.length, bw = Math.min(16, col * 0.6), mx = Math.max(1, ...W.map(x => Math.abs(x.margin)));
  const y = v => (v / mx) * 48;
  const bars = W.map((x, i) => {
    const cx = col * i + col / 2, x0 = (cx - bw / 2).toFixed(1), hgt = Math.max(2, y(Math.abs(x.margin)));
    return '<rect class="' + (x.margin > 0 ? 'a' : x.margin < 0 ? 'l' : 'd') + '" x="' + x0 + '" y="' + (x.margin >= 0 ? mid - hgt : mid).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hgt.toFixed(1) + '" rx="2"/>'
      + '<text class="gw" x="' + cx.toFixed(1) + '" y="' + (h - 3) + '">' + x.gw + '</text>';
  }).join('');
  const label = 'Winning margin each gameweek: ' + W.map(x => 'GW' + x.gw + ' ' + sgn(x.margin)).join(', ');
  return '<div class="ix-chart"><svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(label) + '"><line class="z" x1="0" x2="' + w + '" y1="' + mid + '" y2="' + mid + '"/>' + bars + '</svg></div>';
}
/* both scores white, the result dot says who won (Parker, 6 Dec 2026: "keep both scores light") */
function weekRow(x) {
  return '<div class="ix-wk"><span class="t-sfig ix-gw">GW' + x.gw + '</span><span class="t-meta ix-wv">v</span>' + UI.crest(x.opp, 22) + '<b class="t-lab ix-wn">' + esc(first(x.opp)) + '</b>'
    + '<span class="ix-fl"><b class="t-fig">' + x.me + '</b><b class="t-fig ix-dash">-</b><b class="t-fig">' + x.op + '</b></span>' + K.resultDot(x.res) + '</div>';
}
export const LUCK = { view: 'ap' };
const LENS = [['real', 'Table'], ['ap', 'All-play'], ['xp', 'xP']];
export function results(sel) {
  const RS = I.results(), R = RS.teams[sel], TB = I.tables(), X = TB.teams[sel]; if (!RS.gws.length || !R) return empty();
  const n = v => '<span class="n">' + v + '</span>';
  const when = x => 'GW' + x.gw + ' v ' + esc(first(x.opp));
  let html = cells([{ k: 'Record', v: rec(R), r: X.real.rank }, { k: 'All-play', v: rec(X.ap), r: X.ap.rank, m: 'against all seven' }, { k: 'For', v: String(R.pf), r: R.pfRank, m: 'points' }, { k: 'Against', v: String(R.pa), m: ORDN(R.paRank) + ' most' }]);
  html += K.section('Week by week', { aside: span(RS.gws) }) + card(marginChart(R) + R.weeks.slice().reverse().map(weekRow).join(''), 'ix-wks');
  const hl = [
    R.hi ? srow({ label: 'Highest score', fig: String(R.hi.me), meta: when(R.hi) + ', ' + RESW[R.hi.res] + ' ' + n(R.hi.me + '-' + R.hi.op) }) : '',
    R.lo ? srow({ label: 'Lowest score', fig: String(R.lo.me), meta: when(R.lo) + ', ' + RESW[R.lo.res] + ' ' + n(R.lo.me + '-' + R.lo.op) }) : '',
    R.bigWin ? srow({ label: 'Biggest win', fig: '+' + R.bigWin.margin, meta: when(R.bigWin) + ', ' + n(R.bigWin.me + '-' + R.bigWin.op) }) : '',
    R.bigLoss ? srow({ label: 'Heaviest defeat', fig: nm(R.bigLoss.margin), meta: when(R.bigLoss) + ', ' + n(R.bigLoss.me + '-' + R.bigLoss.op) }) : '',
    srow({ label: 'Close games', fig: rec(R.close), meta: 'Decided by ' + n(RS.close) + ' or fewer · ' + plural(R.close.n, 'game', 'games') }),
  ].join('');
  html += K.section('Highs and lows') + card(hl);
  html += K.section('Luck') + card(srow({ label: 'Schedule luck', fig: sgn(X.luck.sched, 1), unit: 'pts', rank: X.luck.schedRank, meta: 'Table ' + n(ORDN(X.real.rank)) + ' · all-play ' + n(ORDN(X.ap.rank)) })
    + srow({ label: 'xP luck', fig: sgn(X.luck.chances), unit: 'pts', rank: X.luck.rank, meta: 'Table ' + n(ORDN(X.real.rank)) + ' · xP table ' + n(ORDN(X.xp.rank)) }));
  /* the three tables */
  const v = LENS.some(([k]) => k === LUCK.view) ? LUCK.view : 'ap';
  const seg = K.seg(LENS.map(([k, l]) => ({ id: k, label: l, on: k === v })), { attr: 'ix-lens', label: 'Table' });
  const rows = TB.order[v].map((t, i) => {
    const o = TB.teams[t][v], d = TB.teams[t].real.rank - o.rank;
    const mv = v === 'real' ? null : (d > 0 ? '▲' + d : d < 0 ? '▼' + (-d) : '=');
    return { t, i: i + 1, cells: [rec(o), v === 'ap' ? f1(o.pts) : String(o.pts)].concat(mv ? ['<span class="ix-mv' + (d > 0 ? ' up' : d < 0 ? ' dn' : '') + '">' + mv + '</span>'] : []),
      label: first(t) + ', ' + ORDN(i + 1) + ', ' + rec(o) + ', ' + (v === 'ap' ? f1(o.pts) : o.pts) + ' points' };
  });
  html += '<div class="k-sec"><h2 class="t-sec">Tables</h2><span class="ix-seg">' + seg + '</span></div>' + ltable(v === 'real' ? 'c2' : 'c3t', ['W-D-L', 'Pts'].concat(v === 'real' ? [] : ['Table']), rows, sel);
  /* this season against each manager, in the table's order */
  const opp = order().filter(t => t !== sel && R.h2h[t]);
  if (opp.length) html += K.section('Against each manager') + card(opp.map(t => { const H = R.h2h[t];
    return '<div class="ix-h2" data-ix-team="' + esc(t) + '" role="button" tabindex="0" aria-label="' + esc(first(t) + ': ' + rec(H) + ', ' + H.pf + ' for, ' + H.pa + ' against') + '">' + UI.crest(t, 22) + '<b class="t-lab ix-wn">' + esc(first(t)) + '</b><span class="t-meta">' + n(H.pf + '-' + H.pa) + '</span><span class="t-sfig ix-v">' + rec(H) + '</span></div>'; }).join(''));
  return html;
}

/* ---------- Points: where they came from ---------- */
export const PTS = { all: false };
const PL_N = 8;
function bar(v, avg, mx, neg) {
  const w = q => (Math.abs(q) / Math.max(1, mx) * 100).toFixed(1);
  return '<span class="ix-bar' + (neg ? ' neg' : '') + '" aria-hidden="true"><i style="width:' + w(v) + '%"></i><u style="left:' + w(avg) + '%"></u></span>';
}
export function points(sel) {
  const S = I.sources(), T = S.teams[sel], RS = I.results(), R = RS.teams[sel]; if (!S.gws.length || !T) return empty();
  const T8 = Object.keys(S.teams), n = v => '<span class="n">' + v + '</span>';
  const PO = I.positions(), PP = PO.teams[sel], PL = I.players(), mine = PL.teams[sel] || [];
  const bonus = mine.reduce((s, p) => s + p.bonus, 0), bonusAll = {}; T8.forEach(t => { bonusAll[t] = (PL.teams[t] || []).reduce((s, p) => s + p.bonus, 0); });
  const bonusRank = 1 + T8.filter(t => bonusAll[t] > bonus).length;
  let html = cells([{ k: 'Points for', v: String(R.pf), r: R.pfRank, m: n(f1(R.avg)) + ' a gameweek' }, { k: 'Bonus', v: String(bonus), r: bonusRank, m: 'in the XI' }]);
  /* by position, against the league's average */
  const pos = I.POS.map(([k, l]) => {
    const v = PP.v[k], mx = Math.max(1, ...T8.map(t => PO.teams[t].v[k]));
    return '<div class="ix-src">' + '<span class="ix-sr1"><b class="t-lab ix-srl">' + esc(l) + '</b><span class="ix-fl"><b class="t-fig">' + nm(v) + '</b>' + rankFig(PP.rank[k]) + '</span></span>'
      + '<span class="t-meta">League average ' + n(f1(PO.avg[k])) + '</span>' + bar(v, PO.avg[k], mx) + '</div>';
  }).join('');
  html += K.section('By position', { aside: span(S.gws) }) + card(pos);
  /* FPL's own breakdown of every XI row */
  const cats = S.cats.filter(([k]) => k !== 'other' || T8.some(t => S.teams[t].v.other));
  const src = cats.map(([k, l]) => {
    const v = T.v[k];
    return '<div class="ix-cat"><b class="t-lab ix-srl">' + esc(l) + '</b><span class="t-meta">' + n(f1(S.avg[k])) + '</span><b class="t-sfig ix-w">' + nm(v) + '</b><span class="t-sfig ix-ck">' + ORDN(T.rank[k]) + '</span></div>';
  }).join('');
  html += K.section('Where they came from') + card('<div class="ix-cat hd"><span class="t-sec">FPL points</span><span class="t-sec">Avg</span><span class="t-sec">Pts</span><span class="t-sec">#</span></div>' + src);
  /* scored for you */
  const shown = PTS.all ? mine : mine.slice(0, PL_N);
  html += K.section('Scored ' + forWho(sel), { count: mine.length }) + card(shown.map(p => prow(p, { fig: nm(p.pts), meta: plural(p.starts, 'start', 'starts') + ' · ' + n(p.mins) + ' min' + (p.best && p.starts > 1 ? ' · best ' + n(p.best.pts) + ' in GW' + p.best.gw : ''), label: p.pts + ' points in ' + p.starts + ' starts' })).join('')
    + (mine.length > PL_N ? '<button type="button" class="ix-more t-lab" data-ix-more="pts">' + (PTS.all ? 'Fewer' : 'All ' + mine.length) + '</button>' : ''));
  const bon = mine.filter(p => p.bonus > 0).slice().sort((a, b) => b.bonus - a.bonus || b.pts - a.pts).slice(0, 5);
  if (bon.length) html += K.section('Bonus', { aside: '<span class="t-sfig">' + bonus + '</span>' }) + card(bon.map(p => prow(p, { fig: String(p.bonus), meta: plural(p.starts, 'start', 'starts'), label: p.bonus + ' bonus' })).join(''));
  html += finishing(sel) + defence(sel);
  return html;
}
function finishing(sel) {
  const F = I.finishing(), T = F.teams[sel]; if (!T) return '';
  const byCode = {}; F.players.forEach(p => { byCode[p.code] = p; });
  const squad = (D.ro || []).filter(r => r.Team === sel).map(r => byCode[String(r.Code)] || { code: String(r.Code), name: r.Player, pos: r.Pos, club: r.Club, owner: sel, ga: 0, xgi: 0, diff: 0 })
    .filter(p => p.pos !== 'GKP').sort((a, b) => b.ga - a.ga || b.xgi - a.xgi);
  const fa = F.players.filter(p => !p.owner && (p.status === 'a' || p.status === 'd') && p.diff < 0).sort((a, b) => a.diff - b.diff || b.xgi - a.xgi).slice(0, 5);
  const hot = F.players.filter(p => p.owner && p.diff > 0).sort((a, b) => b.diff - a.diff || b.ga - a.ga).slice(0, 5);
  const head = '<div class="ix-ft hd"><span class="t-sec">Player</span><span class="t-sec">G+A</span><span class="t-sec">xGI</span><span class="t-sec">+/-</span></div>';
  const row = (p, owner) => '<div class="ix-ft" data-open="player:' + esc(p.code) + '" role="button" tabindex="0" aria-label="' + esc(p.name + ', ' + p.ga + ' goals and assists from ' + f1(p.xgi) + ' xGI') + '">'
    + '<span class="ix-ftn"><b class="t-lab">' + esc(p.name) + '</b><span class="t-meta">' + (owner && p.owner ? esc(first(p.owner)) + ' · ' : '') + esc(POSN[p.pos] || p.pos) + ' · ' + esc(p.club || '') + '</span></span>'
    + '<span class="t-sfig">' + p.ga + '</span><span class="t-sfig">' + f1(p.xgi) + '</span><b class="t-sfig ix-w">' + sgn(p.diff, 1) + '</b></div>';
  return K.section('Finishing', { aside: span(F.gws) })
    + cells([{ k: 'G+A', v: String(T.ga) }, { k: 'xGI', v: f1(T.xgi) }, { k: '+/-', v: sgn(T.diff, 1), r: T.rank }])
    + '<div class="ix-gap"></div>' + card(head + squad.map(p => row(p)).join(''))
    + (fa.length ? K.section('Due: free agents') + card(head + fa.map(p => row(p)).join('')) : '')
    + (hot.length ? K.section('Running hot') + card(head + hot.map(p => row(p, 1)).join('')) : '');
}
function defence(sel) {
  const DF = I.defence(), T = DF.teams[sel]; if (!T) return '';
  const list = DF.players[sel] || [];
  const head = '<div class="ix-dt hd"><span class="t-sec">Player</span><span class="t-sec">CS</span><span class="t-sec">GC</span><span class="t-sec">xGC</span><span class="t-sec">+/-</span></div>';
  return K.section('Defence', { aside: 'keepers and defenders' })
    + cells([{ k: 'Clean sheets', v: String(T.cs) }, { k: 'Conceded', v: String(T.gc), m: 'xGC <span class="n">' + f1(T.xgc) + '</span>' }, { k: '+/-', v: sgn(T.diff, 1), r: T.rank }])
    + (list.length ? '<div class="ix-gap"></div>' + card(head + list.map(p => '<div class="ix-dt" data-open="player:' + esc(p.code) + '" role="button" tabindex="0" aria-label="' + esc(p.name + ', ' + p.gc + ' conceded from ' + f1(p.xgc) + ' xGC') + '">'
      + '<span class="ix-ftn"><b class="t-lab">' + esc(p.name) + '</b><span class="t-meta">' + esc(POSN[p.pos]) + ' · ' + plural(p.apps, 'start', 'starts') + '</span></span>'
      + '<span class="t-sfig">' + p.cs + '</span><span class="t-sfig">' + p.gc + '</span><span class="t-sfig">' + f1(p.xgc) + '</span><b class="t-sfig ix-w">' + sgn(p.diff, 1) + '</b></div>').join('')) : '');
}

/* ---------- Lineups: the XI he picked against the best his fifteen allowed ---------- */
function weekChart(T) {
  const W = T.weeks; if (!W.length) return '';
  const w = 340, h = 132, top = 16, base = h - 20, max = Math.max(1, ...W.map(x => x.best)), col = w / W.length, bw = Math.min(18, col * 0.62);
  const y = v => base - (v / max) * (base - top);
  const bars = W.map((x, i) => {
    const cx = col * i + col / 2, x0 = (cx - bw / 2).toFixed(1);
    return '<rect class="a" x="' + x0 + '" y="' + y(x.act).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + (base - y(x.act)).toFixed(1) + '" rx="2"/>'
      + (x.left > 0 ? '<rect class="l" x="' + x0 + '" y="' + y(x.best).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + (y(x.act) - y(x.best)).toFixed(1) + '" rx="2"/><text class="lv" x="' + cx.toFixed(1) + '" y="' + (y(x.best) - 4).toFixed(1) + '">' + x.left + '</text>' : '')
      + '<text class="gw" x="' + cx.toFixed(1) + '" y="' + (h - 5) + '">' + x.gw + '</text>';
  }).join('');
  const label = 'Points per gameweek, picked and left on the bench: ' + W.map(x => 'GW' + x.gw + ' ' + x.act + (x.left ? ' and ' + x.left + ' left' : '')).join(', ');
  return '<div class="ix-chart"><svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(label) + '">' + bars + '</svg>'
    + '<div class="ix-key t-meta"><span><i class="a"></i>Picked</span><span><i class="l"></i>Left on the bench</span></div></div>';
}
const names = (list, k) => list.map(p => '<span class="ix-nw">' + esc(p.name) + ' <span class="n">' + (k === 'ep' ? f1(p.ep) : p.pts) + '</span></span>').join(', ');
/* a week's call: the gameweek, two meta lines (benched, started), the row's figure */
function callRow(gw, l1, l2, fig, extra, lab) {
  return '<div class="ix-call"><span class="t-sfig ix-gw">GW' + gw + '</span><span class="ix-cl"><span class="' + (lab ? 't-lab' : 't-meta') + '">' + l1 + '</span>' + (l2 ? '<span class="t-meta">' + l2 + '</span>' : '') + '</span>' + (extra || '') + '<b class="t-fig">' + fig + '</b></div>';
}
export function lineups(sel) {
  const LU = I.lineups(), T = LU.teams[sel]; if (!LU.gws.length || !T) return empty();
  const left = {}; Object.keys(LU.teams).forEach(t => { left[t] = LU.teams[t].left; });
  const leftRank = 1 + Object.keys(left).filter(t => left[t] > T.left).length;
  let html = cells([{ k: 'Lineup', v: pct1(T.eff), r: T.rank, m: 'of the best XI\'s points' }, { k: 'On the bench', v: String(T.left), u: 'pts', m: ORDN(leftRank) + ' most' }])
    + K.section('Week by week', { aside: span(LU.gws) }) + card(weekChart(T));
  const calls = T.weeks.filter(w => w.left > 0).sort((a, b) => b.left - a.left || b.gw - a.gw).slice(0, 3);
  if (calls.length) html += K.section('Costliest calls') + card(calls.map(w => callRow(w.gw, 'Benched ' + names(w.benched), 'Started ' + names(w.started), String(w.left))).join(''));
  if (T.cost.length) html += K.section('Results thrown away', { count: T.cost.length }) + card(T.cost.map(w => callRow(w.gw, 'v ' + esc(first(w.opp)) + ', ' + RESW[w.res] + ' <span class="n">' + w.act + '-' + w.op + '</span>', 'The best XI <span class="n">' + w.best + '</span>, ' + (w.bestRes === 'W' ? 'a win' : 'a draw'),
    String(w.best - w.act), '<span class="ix-rs" role="img" aria-label="' + esc((w.res === 'L' ? 'Lost' : 'Drew') + ', the best XI ' + (w.bestRes === 'W' ? 'won' : 'drew')) + '">' + K.resultDot(w.res) + chev() + K.resultDot(w.bestRes) + '</span>')).join(''));
  /* pick quality by FPL's expected points */
  const PK = I.picks(), Q = PK.teams[sel];
  if (PK.gws.length && Q) {
    const gaps = Q.weeks.filter(w => w.left > 0).sort((a, b) => b.left - a.left || b.gw - a.gw).slice(0, 3);
    html += K.section('Pick quality', { aside: span(PK.gws) }) + cells([{ k: 'Picked xP', v: f1(Q.xi) }, { k: 'Best xP', v: f1(Q.best) }, { k: 'Quality', v: pct1(Q.eff), r: Q.rank }])
      + (gaps.length ? '<div class="ix-gap"></div>' + card(gaps.map(w => callRow(w.gw, 'Benched ' + names(w.benched, 'ep'), 'Started ' + names(w.started, 'ep'), f1(w.left))).join('')) : '');
  }
  /* no-shows: a starter with no minute that nobody replaced */
  const NS = I.noShows().teams[sel];
  if (NS && NS.n) html += K.section('No-shows', { count: NS.n }) + card(NS.rows.map(r => callRow(r.gw, esc(r.name), esc(POSN[r.pos] || r.pos) + ' · <span class="n">0</span> min' + (r.opp ? ' · v ' + esc(first(r.opp)) + ', ' + RESW[r.res] + ' <span class="n">' + r.me + '-' + r.op + '</span>' : ''), r.ep == null ? '-' : f1(r.ep), '<span class="t-meta ix-u">xP</span>', true)).join(''));
  /* the league */
  html += K.section('League') + ltable('c3', ['Lineup', 'Bench', 'Picks'], LU.order.map(t => ({ t, i: LU.teams[t].rank, cells: [pct1(LU.teams[t].eff), String(LU.teams[t].left), PK.teams[t] && PK.gws.length ? pct1(PK.teams[t].eff) : '-'],
    label: first(t) + ', lineup ' + pct1(LU.teams[t].eff) + ', ' + LU.teams[t].left + ' left on the bench' })), sel);
  return html;
}

/* ---------- Moves: each pickup against what went out, over the weeks he stayed ---------- */
export const MOVES = { all: false };
const MOVE_N = 6;
function moveRow(m, opt = {}) {
  const ins = m.ins.map(p => esc(p.name)).join(', '), outs = m.outs.map(p => esc(p.name)).join(', ');
  const kind = m.type === 'Trade' ? 'Trade' : m.type === 'Free agent' ? 'Free agent' : 'Waiver';
  const who = opt.team ? esc(first(m.team)) + ' · ' : '';
  return '<div class="ix-mvr"><span class="ix-mvt">' + (opt.team ? UI.crest(m.team, 18) : '') + '<b class="t-lab ix-mvi">' + ins + '</b>' + (m.pending ? '' : '<span class="t-sfig">' + nm(m.inPts) + '</span>') + '</span>'
    + '<span class="t-meta">' + who + 'for ' + outs + (m.pending ? '' : ' <span class="n">' + nm(m.outPts) + '</span>') + ' · ' + kind + ' · GW' + m.gw + (m.pending ? '' : ' · <span class="n">' + m.started + '</span> in the XI') + '</span>'
    + (m.pending ? '' : '<b class="t-fig ix-mvn' + (m.net < 0 ? ' neg' : '') + '">' + sgn(m.net) + '</b>') + '</div>';
}
export function moves(sel) {
  const MV = I.moves(), T = MV.teams[sel]; if (!MV.gws.length || !T) return empty();
  const mine = MV.list.filter(m => m.team === sel), pend = mine.filter(m => m.pending), done = mine.filter(m => !m.pending), shown = MOVES.all ? done : done.slice(0, MOVE_N);
  let html = cells([{ k: 'Net', v: sgn(T.net), u: 'pts', r: T.done ? T.rank : 0 }, { k: 'Moves', v: String(T.n) }, { k: 'Scored ' + forWho(sel), v: String(T.started), u: 'pts' }]);
  const gwP = [...new Set(pend.map(m => m.gw))];
  gwP.forEach(g => { html += K.section('GW' + g + ' moves', { aside: 'after full time' }) + card(pend.filter(m => m.gw === g).map(m => moveRow(m)).join('')); });
  html += K.section('Moves', { aside: span(MV.gws) })
    + (done.length ? card(shown.map(m => moveRow(m)).join('') + (done.length > MOVE_N ? '<button type="button" class="ix-more t-lab" data-ix-more="moves">' + (MOVES.all ? 'Fewer' : 'All ' + done.length) + '</button>' : '')) : UI.empty('No moves yet', ''));
  const ord2 = Object.keys(MV.teams).sort((a, b) => MV.teams[b].net - MV.teams[a].net || MV.teams[b].n - MV.teams[a].n);
  html += K.section('League') + ltable('c3', ['Moves', 'Net', 'XI pts'], ord2.map(t => { const x = MV.teams[t]; return { t, i: x.rank, cells: [String(x.n), sgn(x.net), String(x.started)], label: first(t) + ', ' + x.n + ' moves, net ' + sgn(x.net) + ', ' + x.started + ' scored for him' }; }), sel);
  const all = MV.list.filter(m => !m.pending), best = all.slice().sort((a, b) => b.net - a.net || a.gw - b.gw).slice(0, 3), worst = all.slice().sort((a, b) => a.net - b.net || a.gw - b.gw).filter(m => m.net < 0).slice(0, 3);
  if (best.length) html += K.section('Best in the league') + card(best.map(m => moveRow(m, { team: true })).join(''));
  if (worst.length) html += K.section('Worst in the league') + card(worst.map(m => moveRow(m, { team: true })).join(''));
  return html;
}
