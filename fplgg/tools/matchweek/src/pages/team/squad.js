/* My team · Squad: squad health, then all fifteen; before the deadline the Transfer scout leads (team.js).
   Wave 11 (7 Dec 2026; Parker: "the squad screen feels pretty dry, like we are using the old number and text size"; the
   audit: three-line rows with seven figures, 63 pastel boxes where a 2-point week read as an error): rebuilt on the
   system, a stack of bounded boxes (kit.js box) with the kit's row (boxRow): the face, the name with his one status
   chip over the position and club, then one line of figures on the name's baseline under column heads: his last five
   gameweeks as plain figures (playerForm, the same five as Home and the player sheet; a dash for a gameweek without
   minutes) and his season's points (the column follows the sort: Rating shows the rating). One home per figure: the
   points he scored for you are Season's (Who scored for you, "in your XI"), so this page shows his season alone and
   says so ("Season").
   Squad health names who is flagged, each a link to his sheet ("1 doubtful: Brobbey 50%", "1 out: Tarkowski,
   suspended"), and who is above or below his usual, with what it compares ("6.7 lately, 1.6 usually": points a
   gameweek over the last three and over the season). */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';
import { esc, memo, f1, sgn, seasonPts, lastFive, lastSum, POSN, chanceOf } from './bits.js';

export const SORT = { squad: 'lineup' };
try { const v = localStorage.getItem(UI.lsKey('emt-tm-ssort')); if (['lineup', 'pts', 'form', 'ovr'].includes(v)) SORT.squad = v; } catch (e) { }

/* squad health: last three counted gameweeks against each player's own mean (production's squadHealth logic, 13 Sep fix).
   l3 and avg are the two figures as shown, to one decimal, and d the gap between them (Parker's review, 8 Dec 2026:
   "8.7 lately, 3.9 usually" showed +4.7, the gap taken before rounding; it is +4.8) */
const r1 = v => Math.round(v * 10) / 10;
export function health(team) {
  return memo('health|' + team, () => {
    const all = Object.keys(D.gwsByGw || {}).map(Number).filter(g => g < D.gw || (g === D.gw && D.dlPassed)).sort((a, b) => a - b);
    if (!all.length) return null;
    const last = all.slice(-3);
    const rows = squadOf(team).map(p => {
      const mine = all.filter(g => g < D.gw || fxStarted(p.Club)); if (mine.length < 2) return null;
      const at = g => ((D.gwsByGw[g] || {})[String(p.Code)] || {}).Pts || 0;
      const win = mine.slice(-3);
      const l3 = r1(win.reduce((s, g) => s + at(g), 0) / win.length);
      const avg = r1(mine.reduce((s, g) => s + at(g), 0) / mine.length);
      return { p, l3, avg, d: r1(l3 - avg) };
    }).filter(r => r && Math.abs(r.d) >= 0.5 && (r.l3 > 0 || r.d < 0));
    return {
      n: last.length,
      up: rows.filter(r => r.d > 0).sort((a, b) => b.d - a.d).slice(0, 3),
      dn: rows.filter(r => r.d < 0).sort((a, b) => a.d - b.d).slice(0, 3),
    };
  });
}
/* why a flagged player is out or doubtful, in a word or two: FPL's chance when it gives one */
const OUTW = { i: 'injured', s: 'suspended', u: 'unavailable', n: 'unavailable' };
export function flagWords(p) {
  const c = chanceOf(p), st = String(p.Status || 'a');
  if (st === 'd') return c === null ? 'doubtful' : c + '%';
  return OUTW[st] || (c === null ? 'out' : c + '%');
}
/* a count and who: "1 doubtful: Brobbey 50%"; each name opens his sheet; one span a player so a long list wraps */
function flagged(dot, list, word, sep) {
  const who = p => '<a href="#" data-open="player:' + esc(p.Code) + '">' + esc(p.Player) + sep + esc(flagWords(p)) + '</a>';
  if (!list.length) return '<span><i class="' + dot + '"></i><b class="n">0</b> ' + word + '</span>';
  /* the spans are inline-flex, so a space at an edge would collapse: the one after the colon is a no-break space */
  return list.map((p, i) => '<span>' + (i ? '' : '<i class="' + dot + '"></i><b class="n">' + list.length + '</b> ' + word + ': ') + who(p) + (i < list.length - 1 ? ',' : '') + '</span>').join('');
}
const ring = p => p.Status === 'd' ? { ring: 'var(--doubt)' } : flaggedOut(p) ? { ring: 'var(--loss)' } : {};
/* a trend row: the face, the name over what it compares, the change in the status colour (a good run green, a poor one
   red) on the name's baseline */
function trendRow(r, up) {
  return K.boxRow({
    cls: 'tm-hr', open: 'player:' + r.p.Code, lead: UI.face(r.p, 32),
    name: r.p.Player, sub: '<span class="n">' + f1(r.l3) + '</span> lately, <span class="n">' + f1(r.avg) + '</span> usually',
    figHTML: '<b class="t-sfig tm-hd ' + (up ? 'win-c' : 'loss-c') + '">' + sgn(r.d) + '</b>',
    label: r.p.Player + ': ' + f1(r.l3) + ' points a gameweek lately, ' + f1(r.avg) + ' usually, ' + sgn(r.d) + ' points',
  });
}
function healthBlock(team) {
  const sq = squadOf(team);
  const outs = sq.filter(p => flaggedOut(p)), dbt = sq.filter(p => p.Status === 'd' && !flaggedOut(p)), fit = sq.length - outs.length - dbt.length;
  const H = health(team);
  const avail = '<div class="tm-avail"><span><i class="ok"></i><b class="n">' + fit + '</b> available</span>'
    + flagged('dbt', dbt, 'doubtful', ' ') + flagged('out', outs, 'out', ', ') + '</div>';
  return K.box({
    title: 'Squad health', cls: 'tm-health',
    body: avail + (H ? trendLane(H.up, 1) + trendLane(H.dn, 0) : '<p class="t-meta tm-hnone pad">' + NO_TREND + '</p>'),
  });
}
export const NO_TREND = 'Form trends show once two gameweeks are played.';
/* each trend a lane of its own: its head (the arrow and the word in the status colour), then its rows. head: the lane's
   word: In form and Fading on Squad health and Overview alike (the wave 11b review: the same rows read the same words) */
export function trendLane(rows, up, head) {
  return '<div class="tm-hlane"><span class="t-sec tm-hk ' + (up ? 'win-c' : 'loss-c') + '">' + UI.icon('up', 12, 'currentColor', 2.6).replace('<svg', '<svg' + (up ? '' : ' style="transform:rotate(180deg)"')) + (head || (up ? 'In form' : 'Fading')) + '</span>'
    + (rows.length ? rows.map(r => trendRow(r, up)).join('') : '<p class="t-meta tm-hnone">Nobody' + (up ? ' above' : ' below') + ' his usual</p>') + '</div>';
}

/* the figure column: the season's points, or the rating when the squad is sorted by it */
const figOf = (p, S) => S === 'ovr' ? String(dynOvr(p)) : UI.int(seasonPts(p));
function sqRow(p, S, bench) {
  const st = UI.statusChip(p);
  return K.boxRow({
    cls: 'tm-sr', open: 'player:' + p.Code, lead: UI.face(p, 36, ring(p)),
    /* his one status chip on the meta line, which has the room (the name never shares its line with it) */
    name: p.Player,
    sub: POSN[p.Pos] + ' · ' + esc(p.Club) + st + (bench ? '<span class="chip mute">BENCH</span>' : ''),
    figHTML: lastFive(p.Code) + '<b class="t-fig tm-sp' + UI.negCls(figOf(p, S)) + '">' + esc(figOf(p, S)) + '</b>',
    label: p.Player + ', ' + POSN[p.Pos] + ', ' + p.Club + ', ' + (S === 'ovr' ? 'rating ' + dynOvr(p) : UI.int(seasonPts(p)) + ' points this season'),
  });
}
/* a lane's head inside the box: its name (Likely XI, Bench) on the left and, over the first lane, the column heads over
   the figures they name, on one baseline (aria-hidden: each row's label says it in words) */
const sub = (t, S) => '<div class="tm-sgh">' + (t ? '<span class="t-sec">' + t + '</span>' : '<span></span>')
  + (S ? '<span class="t-th tm-h5" aria-hidden="true">Last 5</span><span class="t-th tm-hs" aria-hidden="true">' + (S === 'ovr' ? 'Rating' : 'Season') + '</span>' : '') + '</div>';

export function squadPage(team) {
  const xi = xiOf(team), bench = benchOf(team);
  if (!xi.length && !bench.length) return UI.empty('No squad yet', 'Your fifteen show here once the draft is in.');
  const xiSet = new Set(xi.map(p => p.Code));
  const all = xi.concat(bench);
  const S = SORT.squad;
  const seg = '<div class="tm-ctl">' + K.seg([['lineup', 'Lineup'], ['pts', 'Points'], ['form', 'Last 5'], ['ovr', 'Rating']].map(([k, l]) => ({ id: k, label: l, on: S === k })), { attr: 'ssort', label: 'Sort the squad' }) + '</div>';
  let rows;
  if (S === 'lineup') {
    const order = { GKP: 0, DEF: 1, MID: 2, FWD: 3 };
    const x = xi.slice().sort((a, b) => order[a.Pos] - order[b.Pos]);
    rows = sub(lineupsLocked() ? 'Starting XI' : 'Likely XI', S) + x.map(p => sqRow(p, S, false)).join('')
      + sub('Bench') + bench.map(p => sqRow(p, S, false)).join('');
  } else {
    const key = S === 'pts' ? seasonPts : S === 'form' ? lastSum : dynOvr;
    const sorted = all.slice().sort((a, b) => key(b) - key(a) || seasonPts(b) - seasonPts(a));
    rows = sub('', S) + sorted.map(p => sqRow(p, S, !xiSet.has(p.Code))).join('');
  }
  return healthBlock(team)
    + K.box({ title: 'Squad', aside: all.length + ' players', cls: 'tm-sq', body: seg + rows });
}
