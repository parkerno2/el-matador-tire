/* stats/views.js: the Stats tab's two screens (wave 8, 6 Dec 2026; the catalogue is ./board.js, the numbers
   src/data/insights.js leaders(), the styles src/css/23-stats.css, classes sx-*).

   landing(group): one short line for you (your crest, your team, the table place and the record as My team shows them),
   then the four groups under underline tabs (a style no other screen uses: these are groups of one page, not pages),
   each group a few leader cards. A card is one idea: the stat, its leader (crest, first name, the number) and one line
   for you ("You 6th, 81", "You lead"); the whole card opens the stat's sheet. No manager picker: you are UI.you().

   sheet(id, open): the stat sheet's body (src/sheets/stat.js wraps it): the group and "2 of 6" with the arrows, the
   stat's name and its one line, your figure with your place and the gaps to the leader and the average, the eight
   ranked with a bar each, each row opening in place to what his figure is made of (wave 11b; open: the rows drawn
   open), and the one detail that explains the stat for everyone. One line, one baseline; the five text roles only.
   Design D (7 Dec 2026): each manager's row wears his colour as a 3 px tab (kit.js lane(); Parker: "they serve purposes
   well"); you white, the rest #6F82B5, a negative the same neutral (the side of the axis says it). Every bar grows from
   zero: a signed stat keeps a hairline axis at zero with a 2 px gap on each side, so no line is drawn over a bar's end
   (Parker: "the red bars are under the line, so it looks kind of strange"), and the league's average is a short notch
   with its label above the chart, never a line through the bars. */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';
import * as I from '../../data/insights.js';
import { recordLine } from '../../context.js';
import { GROUPS, STATS, groupOf, label, first, names, span, avgText, gaps, f1, endsOf, lines } from './board.js';

const esc = UI.esc;
const ORDN = v => (typeof ORD === 'function' ? ORD(v) : v + 'th');
const CHEV_L = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const CHEV_R = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
const CHEV_D = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>';
const me = () => { const t = UI.you(); return t && TEAMS[t] ? t : ''; };
export const empty = () => UI.empty('No finished gameweek yet', 'The stats start at full time of gameweek 1.');

/* ---------- the landing ---------- */
/* your line: crest, team, "5th · 6-0-7" on one baseline */
export function youLine() {
  const t = me(); if (!t) return '';
  const r = recordLine(t);
  return '<div class="sx-me">' + UI.crest(t, 28) + '<b class="t-lab sx-mn">' + esc(t) + '</b>' + (r ? '<span class="t-sfig sx-mr">' + r + '</span>' : '') + '</div>';
}
/* the leader card's words for you: "You lead", "You share the lead", "You 6th, 81" */
export function youWords(id) {
  const t = me(), S = I.leaders().stats[id]; if (!t || !S.rank[t]) return '';
  if (STATS[id].you) return STATS[id].you(t);   /* a stat that says it its own way (board.js: Decisions, Luck) */
  if (S.rank[t] === 1) return S.lead.length > 1 ? 'You share the lead' : 'You lead';
  return 'You ' + ORDN(S.rank[t]) + ', <span class="n">' + STATS[id].fmt(t) + '</span>';
}
/* a Decisions card (wave 11): the stat's name, then its two ends a line each, the end's word first ("Fewest", "Most"),
   then you; a decision has no leader, and "Fewest left on the bench" answered the opposite question */
function endsCard(id) {
  const E = endsOf(id), yw = youWords(id);
  const end = e => '<span class="sx-c2 sx-e"><span class="t-meta sx-ew">' + esc(e.word) + '</span><span class="sx-cc">' + e.teams.slice(0, 3).map(t => UI.crest(t, 26)).join('') + '</span><b class="t-lab sx-cn">' + esc(e.teams.length > 3 ? e.teams.length + ' tied' : names(e.teams)) + '</b><b class="t-fig sx-cv">' + e.fig + '</b></span>';
  const say = e => e.word + ': ' + (e.teams.length > 3 ? e.teams.length + ' tied' : names(e.teams)) + ', ' + e.fig;
  const aria = label(id) + '. ' + say(E.a) + (E.b ? '. ' + say(E.b) : '') + (yw ? '. ' + yw.replace(/<[^>]+>/g, '') : '');
  return '<button type="button" class="sx-card sx-ends" data-open="stat:' + id + '" aria-label="' + esc(aria) + '">'
    + '<span class="sx-c1"><span class="t-sec">' + esc(label(id)) + '</span>' + CHEV_R + '</span>' + end(E.a) + (E.b ? end(E.b) : '')
    + (yw ? '<span class="t-meta sx-cy">' + yw + '</span>' : '') + '</button>';
}
export function card(id) {
  if (STATS[id].ends) return endsCard(id);
  const S = I.leaders().stats[id], M = STATS[id], lead = S.lead.length ? S.lead : S.order.slice(0, 1);
  const who = lead.length > 3 ? lead.length + ' tied' : names(lead), v = M.fmt(lead[0]), yw = youWords(id);
  const aria = label(id) + ': ' + who + (lead.length > 1 ? ' lead' : ' leads') + ' with ' + v + (yw ? '. ' + yw.replace(/<[^>]+>/g, '') : '');
  return '<button type="button" class="sx-card" data-open="stat:' + id + '" aria-label="' + esc(aria) + '">'
    + '<span class="sx-c1"><span class="t-sec">' + esc(label(id)) + '</span>' + CHEV_R + '</span>'
    + '<span class="sx-c2"><span class="sx-cc">' + lead.slice(0, 3).map(t => UI.crest(t, 26)).join('') + '</span><b class="t-lab sx-cn">' + esc(who) + '</b><b class="t-fig sx-cv">' + v + '</b></span>'
    + (yw ? '<span class="t-meta sx-cy">' + yw + '</span>' : '') + '</button>';
}
export function landing(group) {
  const g = GROUPS.some(x => x.id === group) ? group : GROUPS[0].id;
  const tabs = '<nav class="sx-tabs" role="tablist" aria-label="Stat groups">' + GROUPS.map(x => '<button type="button" role="tab" id="sx-t-' + x.id + '" data-sx-tab="' + x.id + '" aria-controls="sx-g-' + x.id + '" aria-selected="' + (x.id === g) + '"' + (x.id === g ? ' class="on"' : '') + '><span>' + esc(x.label) + '</span></button>').join('') + '</nav>';
  const panels = GROUPS.map(x => '<section class="sx-grp" id="sx-g-' + x.id + '" data-sx-grp="' + x.id + '" role="tabpanel" aria-labelledby="sx-t-' + x.id + '"' + (x.id === g ? '' : ' hidden') + '>' + x.stats.map(card).join('') + '</section>').join('');
  return youLine() + tabs + panels;
}

/* ---------- the stat sheet ---------- */
const arrow = (dir, id) => '<button type="button" class="sx-a" data-sx-go="' + dir + '"' + (id ? ' aria-label="' + (dir === 'prev' ? 'Previous' : 'Next') + ': ' + esc(label(id)) + '"' : ' disabled aria-label="' + (dir === 'prev' ? 'No previous stat' : 'No next stat') + '"') + '>' + (dir === 'prev' ? CHEV_L : CHEV_R) + '</button>';
export function neighbours(id) {
  const G = groupOf(id); if (!G) return { prev: null, next: null, i: 0, n: 0, group: null };
  const i = G.stats.indexOf(id);
  return { prev: G.stats[i - 1] || null, next: G.stats[i + 1] || null, i, n: G.stats.length, group: G };
}
/* where the eight sit on one scale: the domain takes in zero and the average, so a bar starts at zero */
function scale(S) {
  const vs = Object.keys(S.v).map(t => S.v[t]), lo = Math.min(0, S.avg, ...vs), hi = Math.max(0, S.avg, ...vs), w = hi - lo || 1;
  return v => Math.max(0, Math.min(100, (v - lo) / w * 100));
}
const pc = x => x.toFixed(2) + '%';
/* a manager's colour tab (design D): the style that hands it to his row */
const tab = t => { const c = K.lane(t); return c ? ' style="--mc:' + c + '"' : ''; };
/* the open row (wave 11b, 8 Dec 2026; Parker: "a dropdown, like who has scored the most goals for CJ, the points
   breakdown"): under a manager's row, inside the same box and in his crest lane, what his figure is made of
   (board.js lines()): [label: a player or a week][meta][his share of the figure], the figures in the row's own figure
   column. Every row's lines are drawn with the sheet, hidden; a tap (or Enter or Space: the row is a button with
   aria-expanded) shows or hides them in place, so nothing is redrawn and the sheet never moves (sheets/stat.js); more
   than one can be open. open: the teams whose rows start open (a Set, or an array) */
export function tray(id, t) {
  return '<div class="sx-bs">' + lines(id, t).map(x => {
    const fig = x.fig != null ? '<b class="t-sfig sx-bf' + (x.lost ? ' lost' : '') + (x.tone ? ' ' + x.tone : '') + '">' + x.fig + '</b>' : '';
    if (x.wide != null) return '<div class="sx-bi"><span class="t-meta sx-bw">' + x.wide + '</span>' + fig + '</div>';
    const say = (x.gw || x.lab) + ', ' + String(x.meta || '').replace(/<[^>]+>/g, '').replace(/&#160;/g, ' ') + (x.fig != null ? ', ' + x.fig : '');
    return '<div class="sx-bi"' + (x.open ? ' data-open="player:' + esc(x.open) + '" role="button" tabindex="0" aria-label="' + esc(say) + '"' : '') + '>' + (x.gw ? '<b class="t-sfig sx-bk">' + esc(x.gw) + '</b>' : '<b class="t-lab sx-bn">' + esc(x.lab) + '</b>')
      + '<span class="t-meta sx-bm">' + (x.meta || '') + '</span>' + fig + '</div>';
  }).join('') + '</div>';
}
export function chart(id, open) {
  const S = I.leaders().stats[id], M = STATS[id], you = me(), P = scale(S), z = P(0), a = P(S.avg);
  const isOpen = t => !!open && (typeof open.has === 'function' ? open.has(t) : open.indexOf(t) > -1);
  const al = a < 20 ? ' l' : a > 80 ? ' r' : '';
  /* a signed stat (a value below zero): the axis at zero, the bars kept 2 px off it on each side */
  const signed = Object.keys(S.v).some(t => S.v[t] < 0), gap = signed ? 2 : 0;
  const axis = signed ? '<s class="sx-ax" style="left:' + pc(z) + '"></s>' : '';
  const head = '<div class="sx-r sx-rh" aria-hidden="true"><span></span><span></span><span></span><span class="sx-b"><span class="t-meta sx-al' + al + '" style="left:' + pc(a) + '">Average <span class="n">' + avgText(id) + '</span></span></span><span></span><span></span></div>';
  const rows = S.order.map((t, i) => {
    const v = S.v[t], p = P(v), x = Math.min(p, z), w = Math.abs(p - z), mine = t === you, on = isOpen(t), oid = 'sx-o-' + id + '-' + i;
    /* a bar below zero is anchored at the axis (right), so its least length (8 px, 65-stats.css: a +0.2 read as a
       sliver) grows away from the axis, never across it */
    const bar = !gap ? 'left:' + pc(x) + ';width:' + pc(w) : v < 0 ? 'right:calc(' + pc(100 - z) + ' + ' + gap + 'px);width:calc(' + pc(w) + ' - ' + gap + 'px)' : 'left:calc(' + pc(x) + ' + ' + gap + 'px);width:calc(' + pc(w) + ' - ' + gap + 'px)';
    const cls = [v < 0 ? 'neg' : '', mine ? 'me' : ''].filter(Boolean).join(' ');
    return '<div class="sx-li' + (on ? ' open' : '') + '" role="listitem"' + tab(t) + '>'
      + '<button type="button" class="sx-r' + (mine ? ' you' : '') + '" data-sx-row="' + esc(t) + '" aria-expanded="' + on + '" aria-controls="' + oid + '" aria-label="' + esc(ORDN(S.rank[t]) + ', ' + first(t) + (mine ? ', you' : '') + ', ' + M.fmt(t)) + '">'
      + '<span class="t-sfig sx-i">' + S.rank[t] + '</span>' + UI.crest(t, 22) + '<b class="t-lab sx-n">' + esc(first(t)) + '</b>'
      + '<span class="sx-b" aria-hidden="true">' + axis + (v ? '<i class="' + cls + '" style="' + bar + '"></i>' : '') + '</span>'
      + '<b class="t-sfig sx-v">' + M.fmt(t) + '</b><span class="sx-x" aria-hidden="true">' + CHEV_D + '</span></button>'
      + '<div class="sx-bd" id="' + oid + '"' + (on ? '' : ' hidden') + '>' + tray(id, t) + '</div></div>';
  }).join('');
  return '<div class="sx-ch' + (signed ? ' signed' : '') + '" role="list" aria-label="' + esc(STATS[id].name + ', the league ranked') + '">' + head + rows + '</div>';
}
/* Luck's detail as a table (design D, 7 Dec 2026): the two figures it is made of in two columns under their own heads,
   table points and all-play points (I.tables(), the numbers Luck is the difference of), instead of a sentence a row */
function luckTable(id) {
  const S = I.leaders().stats[id], M = STATS[id], you = me(), T = I.tables().teams;
  const rows = S.order.map(t => '<div class="sx-d sx-dr' + (t === you ? ' you' : '') + '" role="row"' + tab(t) + ' aria-label="' + esc(first(t) + ': ' + T[t].real.pts + ' table points, ' + f1(T[t].ap.pts) + ' all-play') + '">'
    + UI.crest(t, 22) + '<b class="t-lab sx-dn" role="cell">' + esc(first(t)) + '</b><b class="t-sfig sx-dc" role="cell">' + T[t].real.pts + '</b><b class="t-sfig sx-dc lo" role="cell">' + f1(T[t].ap.pts) + '</b></div>').join('');
  return K.section(M.detail.title) + '<div class="sx-dt sx-tbl" role="table" aria-label="' + esc(M.detail.title) + '"><div class="sx-th t-th" role="row"><span></span><span role="columnheader">Manager</span><span role="columnheader">Table</span><span role="columnheader">All-play</span></div>' + rows + '</div>';
}
export function detail(id) {
  if (id === 'luck') return luckTable(id);
  const S = I.leaders().stats[id], M = STATS[id], you = me();
  /* a list of each manager's top player is sorted by that player's figure, most first (by size: points lost are below
   zero); a manager with nobody last; the chart's order breaks a tie */
  const mag = t => { const L = M.detail.lines(t); return L[0] && L[0].v != null ? Math.abs(L[0].v) : -1; };
  const order = M.detail.sort ? S.order.map((t, i) => ({ t, i, m: mag(t) })).sort((a, b) => b.m - a.m || a.i - b.i).map(o => o.t) : S.order;
  const rows = order.map(t => {
    const L = M.detail.lines(t), open = L.length === 1 && L[0].open ? L[0].open : '';
    const attrs = open ? ' data-open="player:' + esc(open) + '" role="button" tabindex="0" aria-label="' + esc(first(t) + ': ' + L[0].html.replace(/<[^>]+>/g, '') + ', ' + (L[0].fig || '')) + '"' : '';
    return '<div class="sx-d' + (t === you ? ' you' : '') + '"' + attrs + tab(t) + '>' + UI.crest(t, 22) + '<b class="t-lab sx-dn">' + esc(first(t)) + '</b><span class="sx-dl">'
      + L.map(x => '<span class="sx-dli"><span class="t-meta">' + x.html + '</span>' + (x.fig != null ? '<b class="t-sfig sx-df' + (x.tone ? ' ' + x.tone : '') + '">' + x.fig + '</b>' : '') + '</span>').join('')
      + '</span></div>';
  }).join('');
  return K.section(M.detail.title) + '<div class="sx-dt">' + rows + '</div>';
}
export function sheet(id, open) {
  const M = STATS[id];
  if (!M) return '<div class="sk-miss">' + UI.empty('Stat not found', 'That stat is not on the board.') + '</div>';
  if (!I.finishedGws().length) return '<div class="sx-sheet">' + empty() + '</div>';
  const N = neighbours(id), S = I.leaders().stats[id], t = me();
  const head = '<header class="sx-hd"><span class="t-sec sx-k">' + esc(N.group.label) + ' · ' + (N.i + 1) + ' of ' + N.n + '</span>'
    + '<div class="sx-tr"><h2 class="sx-t">' + esc(M.name) + '</h2><span class="sx-nav">' + arrow('prev', N.prev) + arrow('next', N.next) + '</span></div>'
    + '<p class="t-meta sx-def">' + M.def() + '</p></header>';
  const you = t ? '<div class="sx-you" aria-label="' + esc('You: ' + M.fmt(t) + ', ' + ORDN(S.rank[t])) + '">' + UI.crest(t, 32) + '<span class="sx-yv"><b class="t-fig">' + M.fmt(t) + '</b><span class="t-sfig">' + ORDN(S.rank[t]) + '</span></span>'
    + '<span class="t-meta sx-yg">' + gaps(id, t) + '</span></div>' : '';
  return '<div class="sx-sheet" data-stat="' + esc(id) + '">' + head + you
    + K.section('League', { aside: (S.low ? 'Fewest first · ' : '') + span(I.leaders().gws) }) + chart(id, open) + detail(id) + '</div>';
}
