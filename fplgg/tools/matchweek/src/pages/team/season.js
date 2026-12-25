/* My team · Season (wave 8, 6 Dec 2026). Parker: "Players should not be in My team. I just tried to find my own results
   so far this season and I couldn't find it ... put results when you go to My team, and some of those in-depth stats
   for you individually on that screen; then the Stats tab is where you see those against everyone else." Your own
   season, calm, one idea per card, the headline figure first:
     Season               the record and the table place, points for (rank), all-play (rank), Luck (League > Table's
                          own number and name, table points minus all-play points); no row of its own for Luck's
                          definition (Parker, 7 Dec 2026: "Don't waste an entire bottom card on luck"; Stats has it)
     Results              every finished gameweek, newest first: the opponent with his colour's tab, both scores white,
                          the winning one bold and the losing one regular (Parker's change 6), the result's chip, and
                          under it your top scorer that week with his points (Parker: "throw in your highest scorer
                          for that week, just for your team"); a row opens the matchup (wave 14: an earlier week's
                          its past matchup page, this gameweek's the Matchup page)
     Highs and lows       highest and lowest score, biggest win, heaviest defeat, close games
     Against each manager this season's record against each of the seven, in the table's order
     Your points v the league   by position and by FPL's breakdown: yours, the league average, your rank, a bar (you
                          white, the average a marker); "See the league" opens Stats
     Who scored for you   your top players by their points in your XI
     Your transfers       the net and each move, best first
   Every number is src/data/insights.js's (results, tables, sources, positions, players, moves), nothing recomputed. */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';
import * as I from '../../data/insights.js';
import { esc, ord } from './bits.js';

export const SEASON = { who: false, moves: false };
const WHO_N = 5, MOVE_N = 5;
const first = t => UI.first(t);
const RESW = { W: 'won', D: 'drew', L: 'lost' };
const rec = o => o.w + '-' + o.d + '-' + o.l;
const n = v => '<span class="n">' + UI.minus(v) + '</span>';
const minus = v => UI.minus(String(v));
/* signed, as League > Table writes luck: +1.2, −1.1, 0.0 (the minus sign, never a dash) */
export const luckTxt = v => UI.sgn(v, 1);
const signed = v => (v > 0 ? '+' : '') + minus(v);
const span = gws => (!gws.length ? '' : gws.length === 1 ? 'GW' + gws[0] : 'GW' + gws[0] + '-' + gws[gws.length - 1]);
const chev = () => UI.icon('chev', 14, 'currentColor', 2.2);
export const LUCK_DEF = 'Luck is table points minus all-play points: what the fixture list has given or taken.';
export const NET_DEF = 'What your signings scored while they were yours, minus what the players you let go scored over the same weeks.';

/* ---------- the summary ---------- */
function cell(k, fig, rank, meta, cls) {
  return '<div class="tm-sc1' + (cls ? ' ' + cls : '') + '"><span class="t-sec">' + esc(k) + '</span>'
    + '<span class="tm-scf"><b class="t-fig">' + fig + '</b>' + (rank ? '<span class="t-sfig">' + ord(rank) + '</span>' : '') + '</span>'
    + (meta ? '<span class="t-meta">' + meta + '</span>' : '') + '</div>';
}
function summary(team) {
  const R = I.results().teams[team], X = I.tables().teams[team];
  return '<div class="tm-scg">'
    + cell('Record', rec(R), X.real.rank, n(X.real.pts) + ' league points')
    + cell('Points for', String(R.pf), R.pfRank, n(R.avg.toFixed(1)) + ' a gameweek')
    + cell('All-play', rec(X.ap), X.ap.rank, 'Against ' + I.allRivals())
    + cell('Luck', luckTxt(X.luck.sched), 0, 'Table ' + n(ord(X.real.rank)) + ' · all-play ' + n(ord(X.ap.rank)), 'lk' + (X.luck.sched >= 0.05 ? ' up' : X.luck.sched <= -0.05 ? ' dn' : ''))
    + '</div>';
}

/* ---------- results ---------- */
/* a row opens its matchup (wave 14, the hands-on review's finding 9: "My team Season do not open the match"): this
   gameweek's on the Matchup page, an earlier one's on its past matchup page (kit.js matchupHref); a week without its
   fixture row the opponent's sheet */
function openOf(team, w) {
  const f = (D.fx || []).find(x => num(x.GW) === w.gw && (x.Home === team || x.Away === team)), href = f ? K.matchupHref(f) : '';
  if (href) return { tag: 'a', attrs: 'href="' + esc(href) + '"' };
  if (!TEAMS[w.opp]) return { tag: 'div', attrs: 'role="group"' };   /* League average (an odd league) opens nothing */
  return { tag: 'button', attrs: 'type="button" data-open="manager:' + esc(w.opp) + '"' };
}
const homeAt = (team, g) => (D.fx || []).some(f => num(f.GW) === g && f.Home === team);
/* your top scorer of a gameweek: the XI you fielded (GW Log, Started XI) and its best points; two or more tied are
   all named. null when the week is not logged */
export function topScorer(team, g) {
  const xi = (D.gl || []).filter(r => num(r.GW) === g && r.Team === team && r.Started === 'XI');
  if (!xi.length) return null;
  const best = Math.max(...xi.map(r => num(r['GW pts'])));
  return { pts: best, names: xi.filter(r => num(r['GW pts']) === best).map(r => r.Player) };
}
function resultRow(team, w) {
  const v = homeAt(team, w.gw) ? 'v' : 'at', top = topScorer(team, w.gw);
  const label = 'Gameweek ' + w.gw + ', ' + v + ' ' + first(w.opp) + ', ' + RESW[w.res] + ' ' + minus(w.me) + ' to ' + minus(w.op) + (top ? ', your top scorer ' + top.names.join(' and ') + ' ' + minus(top.pts) : '');
  const o = openOf(team, w), mc = K.lane(w.opp);
  /* the winning score bold, the losing one regular, both white; a draw bold both sides (Parker's change 6). Wave 11: a
     52 px row (design D's height) of two lines, the name over your top scorer; the gameweek, the crest, the score and the
     result centre on the row, the gameweek and its v or at on one baseline */
  return '<' + o.tag + ' class="tm-rw" ' + o.attrs + (mc ? ' style="--mc:' + mc + '"' : '') + ' aria-label="' + esc(label) + '"><span class="tm-rwl"><span class="t-sfig tm-rwg">GW' + w.gw + '</span><span class="t-meta tm-rwv">' + v + '</span></span>'
    + UI.crest(w.opp, 24) + '<b class="t-lab tm-rwn">' + esc(first(w.opp)) + '</b>'
    + '<span class="tm-rwf"><b class="t-fig' + (w.res === 'L' ? ' lost' : '') + UI.negCls(minus(w.me)) + '">' + minus(w.me) + '</b><b class="t-fig tm-rwd">-</b><b class="t-fig' + (w.res === 'W' ? ' lost' : '') + UI.negCls(minus(w.op)) + '">' + minus(w.op) + '</b></span>' + K.resultDot(w.res)
    + (top ? '<span class="t-meta tm-rwt">Top scorer ' + esc(top.names.join(', ')) + ' <b>' + minus(top.pts) + '</b></span>' : '') + '</' + o.tag + '>';
}
function results(team, RS) {
  const R = RS.teams[team];
  return K.box({ title: 'Results', aside: rec(R), cls: 'tm-rws', body: R.weeks.slice().reverse().map(w => resultRow(team, w)).join('') });
}

/* ---------- highs and lows ---------- */
function hrow(label, fig, meta) {
  return '<div class="tm-hl"><span class="tm-hl1"><b class="t-lab">' + esc(label) + '</b><b class="t-fig">' + fig + '</b></span><span class="t-meta">' + meta + '</span></div>';
}
function highs(team, RS) {
  const R = RS.teams[team], when = w => 'GW' + w.gw + ' v ' + esc(first(w.opp));
  const rows = [
    R.hi ? hrow('Highest score', minus(R.hi.me), when(R.hi) + ', ' + RESW[R.hi.res] + ' ' + n(R.hi.me + '-' + R.hi.op)) : '',
    R.lo ? hrow('Lowest score', minus(R.lo.me), when(R.lo) + ', ' + RESW[R.lo.res] + ' ' + n(R.lo.me + '-' + R.lo.op)) : '',
    R.bigWin ? hrow('Biggest win', '+' + R.bigWin.margin, when(R.bigWin) + ', ' + n(R.bigWin.me + '-' + R.bigWin.op)) : '',
    R.bigLoss ? hrow('Heaviest defeat', minus(R.bigLoss.margin), when(R.bigLoss) + ', ' + n(R.bigLoss.me + '-' + R.bigLoss.op)) : '',
    hrow('Close games', rec(R.close), 'Decided by ' + n(RS.close) + ' or fewer · ' + n(R.close.n) + ' game' + (R.close.n === 1 ? '' : 's')),
  ].join('');
  return K.box({ title: 'Highs and lows', cls: 'tm-hls', body: rows });
}

/* ---------- against each manager ---------- */
function against(team, RS) {
  const R = RS.teams[team], order = I.tables().order.real.filter(t => t !== team && R.h2h[t]);
  if (!order.length) return '';
  /* the opponent's colour tab on each row (Parker, 7 Dec 2026: the stat sheets' tab, "you can probably use that in
     screenshot 4 also"); column heads over the figures */
  return K.box({ title: 'Against each manager', cls: 'tm-vss', body: '<div class="tm-vsh t-th" aria-hidden="true"><span>Manager</span><span>Points</span><span>W-D-L</span></div>' + order.map(t => {
    const H = R.h2h[t], label = first(t) + ': ' + rec(H) + ', ' + H.pf + ' for, ' + H.pa + ' against';
    const mc = K.lane(t);
    return '<button type="button" class="tm-vs" data-open="manager:' + esc(t) + '"' + (mc ? ' style="--mc:' + mc + '"' : '') + ' aria-label="' + esc(label) + '">' + UI.crest(t, 24) + '<b class="t-lab tm-vsn">' + esc(first(t)) + '</b>'
      + '<span class="t-meta tm-vsp">' + n(H.pf + '-' + H.pa) + '</span><b class="t-sfig tm-vsr">' + rec(H) + '</b></button>';
  }).join('') });
}

/* ---------- your points v the league ---------- */
/* a bar: yours white (a loss of points red), the league's average a marker; the scale is the league's biggest */
function bar(v, avg, mx) {
  const w = q => Math.min(100, Math.abs(q) / Math.max(1, mx) * 100).toFixed(1);
  return '<span class="tm-pvb' + (v < 0 ? ' neg' : '') + '" aria-hidden="true"><i style="width:' + w(v) + '%"></i><u style="left:' + w(avg) + '%"></u></span>';
}
function pvRow(label, v, avg, rank, mx) {
  const a = Math.round(avg * 10) / 10;
  return '<div class="tm-pv" role="img" aria-label="' + esc(label + ': ' + minus(v) + ' points, league average ' + minus(a) + ', ' + ord(rank)) + '">'
    + '<span class="tm-pv1"><b class="t-lab tm-pvl">' + esc(label) + '</b><b class="t-sfig tm-pvv">' + minus(v) + '</b><span class="t-meta tm-pva">avg ' + n(minus(a)) + '</span><span class="t-sfig tm-pvr">' + ord(rank) + '</span></span>'
    + bar(v, avg, mx) + '</div>';
}
const POSL = { GKP: 'GK', DEF: 'DEF', MID: 'MID', FWD: 'FWD' };
/* FPL's breakdown, the parts that read at a glance (appearances, saves, goals conceded and other stay on Stats) */
export const SRC_SHOWN = ['goals', 'assists', 'cs', 'defcon', 'bonus', 'cards'];
function versus(team) {
  const PO = I.positions(), PP = PO.teams[team], S = I.sources(), T = S.teams[team], all = Object.keys(PO.teams);
  const pos = I.POS.map(([k]) => pvRow(POSL[k], PP.v[k], PO.avg[k], PP.rank[k], Math.max(...all.map(t => Math.abs(PO.teams[t].v[k])), Math.abs(PO.avg[k])))).join('');
  const lab = {}; S.cats.forEach(([k, l]) => { lab[k] = l; });
  const src = SRC_SHOWN.filter(k => k in T.v).map(k => pvRow(lab[k], T.v[k], S.avg[k], T.rank[k], Math.max(...all.map(t => Math.abs(S.teams[t].v[k])), Math.abs(S.avg[k])))).join('');
  const key = '<span class="t-meta tm-pvk" aria-hidden="true"><i class="me"></i>You<i class="av"></i>League average</span>';
  /* one box, two lanes under their own heads (wave 11) */
  return K.box({
    title: 'Your points v the league', link: { label: 'See the league', href: '#/stats' }, cls: 'tm-pvs',
    body: '<div class="tm-pvh"><h3 class="t-sec">By position</h3>' + key + '</div>' + pos
      + '<div class="tm-pvh"><h3 class="t-sec">Where they came from</h3></div>' + src,
  });
}

/* ---------- who scored for you ---------- */
function who(team) {
  const mine = I.players().teams[team] || [];
  if (!mine.length) return '';
  const shown = SEASON.who ? mine : mine.slice(0, WHO_N);
  /* his points in your XI (insights.players: the gameweeks he started for you), which is why a player's figure here can be
     under his season's on Squad (Vuskovic 77 here, 85 there): the head names it (wave 11; the audit: "unexplained") */
  return K.box({ title: 'Who scored for you', aside: 'points in your XI', cls: 'tm-whos', body: shown.map(p => {
    const pl = UI.player(p.code) || { Code: p.code, Player: p.name };
    return '<div class="tm-who" data-open="player:' + esc(p.code) + '" role="button" tabindex="0" aria-label="' + esc(p.name + ', ' + p.pts + ' points in ' + p.starts + ' starts') + '">' + UI.face(pl, 36)
      + '<span class="tm-whot"><b class="t-lab">' + esc(p.name) + '</b><span class="t-meta">' + esc(POSL[p.pos] || p.pos) + ' · ' + n(p.starts) + ' start' + (p.starts === 1 ? '' : 's') + (p.best && p.starts > 1 ? ' · best ' + n(p.best.pts) + ' in GW' + p.best.gw : '') + '</span></span>'
      + '<b class="t-fig">' + minus(p.pts) + '</b></div>';
  }).join('')
    + (mine.length > WHO_N ? '<button type="button" class="tm-more2 t-lab" data-tm-more="who">' + (SEASON.who ? 'Fewer' : 'All ' + mine.length) + '</button>' : '') });
}

/* ---------- your transfers ---------- */
function moveRow(m) {
  const ins = m.ins.map(p => esc(p.name)).join(', '), outs = m.outs.map(p => esc(p.name)).join(', ');
  const kind = m.type === 'Trade' ? 'trade' : m.type === 'Free agent' ? 'free agent' : 'waiver';
  const meta = 'GW' + m.gw + ' ' + kind + (m.pending ? ' · counts after full time' : ' · in ' + n(minus(m.inPts)) + ', out ' + n(minus(m.outPts)));
  const label = ins + ' for ' + outs + (m.pending ? ', pending' : ', net ' + signed(m.net) + ' points');
  return '<div class="tm-mv" role="group" aria-label="' + label + '"><span class="tm-mv1"><span class="tm-mvio"><b class="t-lab">' + ins + '</b> <span class="t-meta">for ' + outs + '</span></span>'
    + (m.pending ? '' : '<b class="t-fig tm-mvn' + (m.net > 0 ? ' up' : m.net < 0 ? ' dn' : '') + '">' + signed(m.net) + '</b>') + '</span>'
    + '<span class="t-meta">' + meta + '</span></div>';
}
function transfers(team) {
  const MV = I.moves(), T = MV.teams[team], mine = MV.list.filter(m => m.team === team);
  if (!mine.length) return K.box({ title: 'Your transfers', body: '<div class="k-box-p">' + UI.empty('No transfers yet', '') + '</div>' });
  const done = mine.filter(m => !m.pending).sort((a, b) => b.net - a.net || b.gw - a.gw), pend = mine.filter(m => m.pending);
  const list = done.concat(pend), shown = SEASON.moves ? list : list.slice(0, MOVE_N);
  const head = '<div class="tm-mvh"><span class="tm-scf"><b class="t-fig tm-mvn' + (T.net > 0 ? ' up' : T.net < 0 ? ' dn' : '') + '">' + signed(T.net) + '</b><span class="t-meta">pts net</span>' + (T.done ? '<span class="t-sfig">' + ord(T.rank) + '</span>' : '') + '</span>'
    + '<span class="t-meta">' + n(T.n) + ' move' + (T.n === 1 ? '' : 's') + ' · ' + n(minus(T.started)) + ' of those points came in your XI</span>'
    + '<p class="t-meta tm-sdef">' + NET_DEF + '</p></div>';
  return K.box({ title: 'Your transfers', aside: span(MV.gws), cls: 'tm-mvs', body: head + shown.map(moveRow).join('')
    + (list.length > MOVE_N ? '<button type="button" class="tm-more2 t-lab" data-tm-more="moves">' + (SEASON.moves ? 'Fewer' : 'All ' + list.length) + '</button>' : '') });
}

export function seasonPage(team) {
  const RS = I.results();
  if (!RS.gws.length || !RS.teams[team]) return K.box({ title: 'Season', body: '<div class="k-box-p">' + UI.empty('No finished gameweek yet', 'Your season starts at full time of gameweek 1.') + '</div>' });
  /* a stack of bounded boxes (wave 11), the summary the screen's one hero */
  return K.box({ title: 'Season', aside: span(RS.gws), hero: true, cls: 'tm-ssum', label: 'Your season', body: summary(team) })
    + results(team, RS) + highs(team, RS) + against(team, RS) + versus(team) + who(team) + transfers(team);
}
