/* My team · Squad: all fifteen with status, rating and form, plus the squad health summary.
   The first-impression pass (7 Dec 2026; a new member counted "1 doubtful · 1 out" but could not see who): squad health
   names them, each a link to his sheet ("1 doubtful: Brobbey 50%", "1 out: Tarkowski, suspended"); a trend says what
   it compares ("6.7 lately, 1.7 usually", points a gameweek over the last three and over the season); each row labels its rating ("Rating", never OVR), its
   last five gameweeks ("Last 5") and, when they differ from his season total, the points he scored for you. */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';
import { players as scoredFor, finishedGws } from '../../data/insights.js';   /* the points each player scored in your XI */
import { esc, memo, f1, sgn, chips, ppg, seasonPts, seasonMins, lastSum, POSN, chanceOf } from './bits.js';

export const SORT = { squad: 'lineup' };
try { const v = localStorage.getItem('emt-tm-ssort'); if (['lineup', 'pts', 'form', 'ovr'].includes(v)) SORT.squad = v; } catch (e) { }

/* squad health: last three counted gameweeks against each player's own mean (production's squadHealth logic, 13 Sep fix) */
export function health(team) {
  return memo('health|' + team, () => {
    const all = Object.keys(D.gwsByGw || {}).map(Number).filter(g => g < D.gw || (g === D.gw && D.dlPassed)).sort((a, b) => a - b);
    if (!all.length) return null;
    const last = all.slice(-3);
    const rows = squadOf(team).map(p => {
      const mine = all.filter(g => g < D.gw || fxStarted(p.Club)); if (mine.length < 2) return null;
      const at = g => ((D.gwsByGw[g] || {})[String(p.Code)] || {}).Pts || 0;
      const win = mine.slice(-3);
      const l3 = win.reduce((s, g) => s + at(g), 0) / win.length;
      const avg = mine.reduce((s, g) => s + at(g), 0) / mine.length;
      return { p, l3, d: l3 - avg };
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
  return list.map((p, i) => '<span>' + (i ? '' : '<i class="' + dot + '"></i><b class="n">' + list.length + '</b> ' + word + ':\u00a0') + who(p) + (i < list.length - 1 ? ',' : '') + '</span>').join('');
}
function healthBlock(team) {
  const sq = squadOf(team);
  const outs = sq.filter(p => flaggedOut(p)), dbt = sq.filter(p => p.Status === 'd' && !flaggedOut(p)), fit = sq.length - outs.length - dbt.length;
  const H = health(team);
  const avail = '<div class="tm-avail"><span><i class="ok"></i><b class="n">' + fit + '</b> available</span>'
    + flagged('dbt', dbt, 'doubtful', ' ') + flagged('out', outs, 'out', ', ') + '</div>';
  const col = (rows, up) => '<div class="tm-hcol"><span class="tm-hk ' + (up ? 'win-c' : 'loss-c') + '">' + UI.icon('up', 12, 'currentColor', 2.6).replace('<svg', '<svg' + (up ? '' : ' style="transform:rotate(180deg)"')) + (up ? 'Trending up' : 'Trending down') + '</span>'
    + (rows.length ? rows.map(r => '<button class="tm-hr" data-open="player:' + esc(r.p.Code) + '">' + UI.face(r.p, 26) + '<span class="tm-hn"><b class="ell">' + esc(r.p.Player) + '</b><span class="sub"><span class="n">' + f1(r.l3) + '</span> lately, <span class="n">' + f1(r.l3 - r.d) + '</span> usually</span></span><span class="tm-hd n ' + (up ? 'win-c' : 'loss-c') + '">' + sgn(r.d) + '</span></button>').join('')
      : '<span class="sub tm-hnone">Nobody' + (up ? ' above' : ' below') + ' his usual</span>') + '</div>';
  return K.section('Squad health')
    + '<div class="card tm-health">' + avail + (H ? '<div class="tm-hcols">' + col(H.up, 1) + col(H.dn, 0) + '</div>' : '<p class="sub tm-hnone pad">Form trends show once two gameweeks are played.</p>') + '</div>';
}

function sqRow(p, bench, mine) {
  const o = dynOvr(p), fd = formDelta(p), a = ppg(p), m = seasonMins(p), sp = seasonPts(p), fy = mine ? mine.pts[String(p.Code)] || 0 : null;
  const st = UI.statusChip(p);
  return '<div class="row tap tm-sr" data-open="player:' + esc(p.Code) + '" role="button" tabindex="0">'
    + UI.face(p, 40, p.Status === 'd' ? { ring: 'var(--doubt)' } : flaggedOut(p) ? { ring: 'var(--loss)' } : {})
    + '<div class="tm-sm"><div class="tm-sn"><b class="ell">' + esc(p.Player) + '</b>' + st + (bench ? '<span class="chip mute">BENCH</span>' : '') + '</div>'
    + '<span class="sub">' + POSN[p.Pos] + ' · ' + esc(p.Club) + ' · <span class="n">' + m + '</span> min</span>'
    /* the five boxes labelled, then the points he scored for you when they are not his season's (Season's Who scored
       for you counts these): on the boxes' line, which has the room */
    + '<div class="tm-sc"><span class="t-meta tm-sck">Last 5</span>' + chips(p, 5, 1)
    + (mine && fy !== mine.done(p.Code) ? '<span class="t-meta tm-scy"><span class="n">' + fy + '</span> for you</span>' : '') + '</div></div>'
    /* two numbers, each labelled (11 Oct 2026: the rating and the points sat side by side in the same big type): the
       rating small and quiet, OVR always under it with the form arrow, no box (5 Dec 2026: the boxed rating still
       competed with the points); the points big, marked pts */
    + '<div class="tm-ovr"><b class="n">' + o + '</b><span class="k">Rating' + (fd ? ' <i class="' + (fd > 0 ? 'win-c' : 'loss-c') + '">' + (fd > 0 ? '▲' : '▼') + Math.abs(fd) + '</i>' : '') + '</span></div>'
    + '<div class="tm-spt"><b class="n">' + sp + '<small>pts</small></b>' + (a ? '<span class="sub"><span class="n">' + f1(a) + '</span> a game</span>' : '<span class="sub">no games</span>') + '</div>'
    + '</div>';
}

export function squadPage(team) {
  const xi = xiOf(team), bench = benchOf(team);
  if (!xi.length && !bench.length) return UI.empty('No squad yet', 'Your fifteen show here once the draft is in.');
  const xiSet = new Set(xi.map(p => p.Code));
  const all = xi.concat(bench);
  const S = SORT.squad;
  /* his points in your XI over the finished gameweeks against all his points in them: a line only when they differ */
  const gws = finishedGws(), mine = { pts: {}, done: c => gws.reduce((t, g) => t + num((((D.gwsByGw || {})[g] || {})[String(c)] || {}).Pts), 0) };
  ((scoredFor().teams || {})[team] || []).forEach(x => { mine.pts[x.code] = x.pts; });
  const seg = '<div class="tm-ctl"><span class="sub">Sort</span><span class="seg" role="tablist" aria-label="Sort the squad">'
    + [['lineup', 'Lineup'], ['pts', 'Points'], ['form', 'Last 5'], ['ovr', 'Rating']].map(([k, l]) => '<button data-ssort="' + k + '" role="tab" aria-selected="' + (S === k) + '"' + (S === k ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</span></div>';
  let rows;
  if (S === 'lineup') {
    const order = { GKP: 0, DEF: 1, MID: 2, FWD: 3 };
    const x = xi.slice().sort((a, b) => order[a.Pos] - order[b.Pos]);
    rows = '<div class="tm-sgh k">' + (lineupsLocked() ? 'Starting XI' : 'Likely XI') + '</div><div class="card tm-sq">' + x.map(p => sqRow(p, false, mine)).join('') + '</div>'
      + '<div class="tm-sgh k">Bench</div><div class="card tm-sq">' + bench.map(p => sqRow(p, false, mine)).join('') + '</div>';
  } else {
    const key = S === 'pts' ? seasonPts : S === 'form' ? lastSum : dynOvr;
    const sorted = all.slice().sort((a, b) => key(b) - key(a) || seasonPts(b) - seasonPts(a));
    rows = '<div class="card tm-sq">' + sorted.map(p => sqRow(p, !xiSet.has(p.Code), mine)).join('') + '</div>';
  }
  const n = all.length;
  return healthBlock(team)
    + K.section('Squad', { aside: n + ' players' })
    + seg + rows;
}
