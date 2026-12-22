/* Manager sheet: data-open="manager:<team>", another club's profile.
   Wave 11 (7 Dec 2026; Parker: "take that same approach [as the player sheet] to the manager screen. Sort by ICT index,
   highest form from 5 games average, minutes played last 5 games, season start % etc."): the player sheet's shape. A
   hero first (his crest under a soft light in his crest's lane, the team name, the manager and what he is to you), then
   Overview / Squad / Results / All-time, every section a bounded box (src/kit.js box, sheets/kit.js box):
   - Overview: Season (the hero box: place, W-D-L, points for and against; his form, his Luck in words, his all-play),
     You v him (the two of you side by side, each side in its crest lane, then the head to head: this season, its
     points, all-time, the next meeting), this gameweek's matchup as one row, the Lineup on his pitch with the bench,
     the Top scorer.
   - Squad: one table, every player a row, sortable by ICT index, form (points a gameweek over his last five), minutes
     over the last five, the share of his club's matches he started this season, season points and this gameweek's
     figure (the projection before his match, his points once it has started). A tap on a column's head sorts by it,
     most first; a second tap turns it round. Then his clubs' next five.
   - Results: every result in his crest lanes, the next five fixtures, actual v expected.
   - All-time (Parker's Q5, 10 Oct 2026): his line, his records, his finishes by season, his drafts, his record against
     every other manager.
   Every figure is read from the data: the Standings tab (place, record, for and against), insights.js (Luck, all-play),
   GW Stats (ICT, form, minutes, starts: data/form.js playerForm), the Players tab (season ICT), the Rosters tab. Managers
   by first name in every list. */
import * as UI from '../ui.js';
import * as K from './kit.js';
import * as PP from './player-parity.js';   /* the season's ICT, as the player sheet reads it */
import { allTime, managerOf, nameOf, f1, f2, pct } from '../alltime.js';
import { mark } from '../pages/league/alltime.js';
import { formStrip, boxRow, roleTag, lane, tab, matchupHref, xiChip } from '../kit.js';   /* the one form indicator, the box's row, the crest lane, a matchup's address (wave 14) */
import { matchRow } from '../matchcard.js';   /* his matchup as one row, "GW14 v Ravi 16-17" (wave 6) */
import { mgrOf } from '../context.js';
import { leaders, tables } from '../data/insights.js';   /* his Luck and all-play share, as Stats shows them (wave 8) */
import { playerForm } from '../data/form.js';
import { STATS as STAT, luckWord } from '../pages/stats/board.js';
import { fdGrid, fdLegend } from '../pages/team/bits.js';   /* the one difficulty scheme: My team's Fixtures draws the same cells and key */

const esc = UI.esc;
const gwFx = g => (D.fx || []).filter(f => num(f.GW) === g);
const n = v => '<span class="n">' + UI.minus(v) + '</span>';   /* one home for a written number (ui.js) */

/* ---------- data ---------- */
function curFixture(team) { return gwFx(D.gw).find(f => f.Home === team || f.Away === team) || null; }
function nextFixture(team) {
  const cur = (D.fx || []).find(x => num(x.GW) === D.gw && (x.Home === team || x.Away === team) && !mscore(x).done);
  return cur || (typeof nextFixtureOf === 'function' ? nextFixtureOf(team) : null) || null;
}
const posAt = g => K.memo('pos|' + g, () => posAfter(g));
/* results: light for the header (no luck pass), full (league position after, xP) for the Results tab */
function results(team) {
  return K.memo('res|' + team, () => resFixtures(team).map(f => {
    const g = num(f.GW), home = f.Home === team, opp = home ? f.Away : f.Home;
    const my = effPtsOf(f, team), their = effPtsOf(f, opp), live = !fin(f.Finished);
    return { g, f, home, opp, my, their, live, res: my > their ? 'W' : my < their ? 'L' : 'D', nm: derbyName(f.Home, f.Away) };
  }));
}
function resultsFull(team) {
  const agg = (K.luck()[team] || { gws: {} }).gws || {};
  return results(team).map(r => Object.assign({}, r, { pos: posAt(r.g)[team], xp: agg[r.g] ? agg[r.g].x : null }));
}
const shortName = t => UI.first(t);   /* one name per person: the manager's first name in a list */
const recOf = r => r.w + '-' + r.d + '-' + r.l;

/* ---------- the hero: his crest under a soft light in his crest's lane, the team name, the manager ---------- */
function hero(team) {
  const me = UI.you(), cur = curFixture(team), oppNow = cur ? (cur.Home === team ? cur.Away : cur.Home) : null;
  const rel = team === me ? 'you' : oppNow && oppNow === me ? 'your opponent this gameweek' : '';
  return '<header class="mh"' + tab(team) + '><i class="mh-l" aria-hidden="true"></i><span class="mh-c">' + UI.crest(team, 72) + '</span>'
    /* the manager, then how he stands to you on a line of its own (wave 11 review: at 360 the one line broke before
       "gameweek") */
    + '<h2 class="mh-n">' + esc(team) + '</h2><span class="t-meta mh-m">' + esc(mgrOf(team)) + '</span>' + (rel ? '<span class="t-meta mh-m mh-r">' + rel.charAt(0).toUpperCase() + rel.slice(1) + '</span>' : '') + '</header>';
}

/* ---------- overview ---------- */
/* his Luck in words: lucky or unlucky and by how many league points (the Stats sheet's own reading) */
function luckWords(v) {
  const r = Math.round(v * 10) / 10, by = Math.abs(r).toFixed(1), unit = Math.abs(r) === 1 ? ' league point' : ' league points';
  return r > 0 ? 'Lucky by ' + n(by) + unit : r < 0 ? 'Unlucky by ' + n(by) + unit : luckWord(v).replace(/^./, c => c.toUpperCase());
}
/* the season, the hero box: place, W-D-L, points for and against; then his form, his Luck and his all-play */
export function seasonBox(team) {
  const r = typeof mpxRecord === 'function' ? mpxRecord(team) : null, s = K.standOf(team);
  if (!r || !r.played) return K.box('Season', '<p class="k-box-p t-meta">No result yet.</p>', { hero: true });
  const L = leaders(), has = L.gws.length && L.stats.luck && team in L.stats.luck.v;
  const rows = boxRow({ name: 'Form', ctx: formStrip(team, { pos: false }), cls: 'ms-fm' })
    + (has ? boxRow({ name: 'Luck', sub: luckWords(L.stats.luck.v[team]), fig: STAT.luck.fmt(team), small: true })
      + boxRow({ name: 'All-play', sub: n(recOf(tables().teams[team].ap)) + ' against the league', fig: STAT.ap.fmt(team), small: true }) : '');
  return K.box('Season', K.cells([[ORD(r.pos), 'Place'], [recOf(r), 'W-D-L'], [s.pf, 'For'], [s.pa, 'Against', 'lo']]) + rows,
    { hero: true, link: { label: 'Stats', href: '#/stats' } });
}
/* you against him, from your side: this season's finished meetings (record and points), the all-time record when earlier
   seasons add to it (alltime.js, the Derbies series), the next meeting. null on your own sheet */
export function h2hOf(team) {
  const me = UI.you(); if (!me || me === team || !TEAMS[me] || !TEAMS[team]) return null;
  const pair = f => (f.Home === me && f.Away === team) || (f.Home === team && f.Away === me);
  const met = (D.fx || []).filter(f => pair(f) && fin(f.Finished)), T = { w: 0, d: 0, l: 0, pf: 0, pa: 0 };
  met.forEach(f => { const my = num(f.Home === me ? f['Home pts'] : f['Away pts']), his = num(f.Home === me ? f['Away pts'] : f['Home pts']); T.pf += my; T.pa += his; T[my > his ? 'w' : my < his ? 'l' : 'd']++; });
  const a = managerOf(me), b = managerOf(team), at = a && b ? a.h2h[b.code] : null, atN = at ? at.w + at.d + at.l : 0;
  const nx = (D.fx || []).filter(f => pair(f) && !fin(f.Finished)).sort((x, y) => num(x.GW) - num(y.GW))[0] || null;
  return { me, met: met.length, T, at: atN > met.length ? at : null, next: nx ? num(nx.GW) : null };
}
/* one line of the two of you: your figure, its label, his; the better one white, the other grey (better: -1 lower wins,
   1 higher wins, 0 neither, both white) */
function vsRow(label, a, b, va, vb, better) {
  const lo = (x, y) => (better && x !== y && (better > 0 ? x < y : x > y) ? ' lo' : '');
  return '<div class="mvs-r"><b class="t-sfig' + lo(va, vb) + '">' + a + '</b><span class="t-sec">' + esc(label) + '</span><b class="t-sfig' + lo(vb, va) + '">' + b + '</b></div>';
}
export function youBox(team) {
  const H = h2hOf(team); if (!H) return '';
  const me = H.me, ra = mpxRecord(me), rb = mpxRecord(team), sa = K.standOf(me), sb = K.standOf(team), L = leaders();
  const lanes = ' style="--mcL:' + (lane(me) || 'transparent') + ';--mcR:' + (lane(team) || 'transparent') + '"';
  const head = '<div class="mvs-h"><span class="mvs-s">' + UI.crest(me, 28) + '<b class="t-lab">You</b></span><span class="mvs-s r"><b class="t-lab">' + esc(shortName(team)) + '</b>' + UI.crest(team, 28) + '</span></div>';
  let rows = '';
  if (ra && rb && ra.played) {
    rows += vsRow('Place', ORD(ra.pos), ORD(rb.pos), ra.pos, rb.pos, -1) + vsRow('W-D-L', recOf(ra), recOf(rb), sa.pts, sb.pts, 1) + vsRow('Points for', sa.pf, sb.pf, sa.pf, sb.pf, 1);
    if (L.gws.length && me in L.stats.luck.v && team in L.stats.luck.v) rows += vsRow('Luck', STAT.luck.fmt(me), STAT.luck.fmt(team), 0, 0, 0) + vsRow('All-play', STAT.ap.fmt(me), STAT.ap.fmt(team), L.stats.ap.v[me], L.stats.ap.v[team], 1);
  }
  const c = [];
  if (H.met) c.push([recOf(H.T), 'This season'], [H.T.pf + '-' + H.T.pa, 'Points']);
  if (H.at) c.push([recOf(H.at), 'All-time']);
  const foot = H.next ? (H.next === D.gw ? 'You meet this gameweek' : 'Next meeting ' + n('GW' + H.next)) : '';
  if (!rows && !c.length && !foot) return '';
  return K.box('You v ' + shortName(team), '<div class="mvs"' + lanes + '>' + head + rows + '</div>' + (c.length ? '<div class="mvs-hh"><span class="t-sec mv-k">Head to head</span>' + K.cells(c) + '</div>' : ''),
    { foot: foot || null, cls: 'ms-vs' });
}
/* this gameweek's matchup, or his next once his week is over: one row from his side (My team's Overview shows yours with
   this same box, wave 11b) */
export function nextBox(team) {
  const f = nextFixture(team);
  if (!f) return K.box('Next match', '<p class="k-box-p t-meta">No more fixtures for ' + esc(team) + '.</p>');
  return K.box(num(f.GW) === D.gw ? 'This gameweek' : 'Next match', matchRow(f, team), { cls: 'ms-nx' });
}
function lineup(team) {
  const as = autoSubs(team, true), xi = as.xi;
  if (!xi || xi.length < 11) return K.box('Lineup', '<p class="k-box-p t-meta">Their XI shows once the squad is in.</p>');
  const col = UI.teamColors(team);
  const rows = ['FWD', 'MID', 'DEF', 'GKP'].map(pos => { const g = xi.filter(p => p.Pos === pos); return g.length ? '<div class="row">' + g.map(p => '<span style="display:contents;--nl:' + Math.max(5, String(p.Player || '').length) + '">' + UI.plate(p, 64) + '</span>').join('') + '</div>' : ''; }).join('');
  const inXi = new Set(xi.map(p => String(p.Code)));
  const bench = benchOf(team).filter(p => !inXi.has(String(p.Code))).concat(squadOf(team).filter(p => !inXi.has(String(p.Code)) && !benchOf(team).includes(p)));
  const subs = as.subs.length ? '<div class="ms-subs">' + as.subs.map(s => '<span class="t-meta"><b>' + esc(s.inn.Player) + '</b> ' + (s.kind === 'likely' ? 'likely on' : 'on') + ' for ' + esc(s.out.Player) + '</span>').join('') + '</div>' : '';
  return K.box('Lineup', '<div class="ms-pitch" style="--pt:' + col.deep + '"><i class="ms-lines" aria-hidden="true"></i>' + rows + '</div>'
    + (bench.length ? '<div class="ms-bench"><span class="k t-sec">Bench</span>' + bench.map(p => '<button type="button" data-open="player:' + esc(p.Code) + '">' + UI.face(p, 30) + '<span class="t-meta">' + esc(p.Player) + '</span></button>').join('') + '</div>' : '')
    + subs, { aside: esc(formation(xi)) + (UI.weekState() === 'pre' ? xiChip(UI.planActive(team)) : ''), cls: 'ms-lu' });   /* before the deadline the likely eleven, or your plan (wave 16, kit.js xiChip) */
}
/* every name on his pitch whole (wave 14, the hands-on review: Calvert-Lewin cut short on a 54 px card). The stylesheet sizes each
   name from its length on a card as wide as Matchday's (60-sheets.css .ms-pitch); a name whose letters still run wider
   than its card (a font's own widths, a phone's minimum size) steps down a quarter pixel at a time until it fits, never
   to an ellipsis. Runs when Overview shows (a hidden pitch measures nothing) and again once the fonts are in.
   FIT_MIN: the floor, a safety stop for a box that measures nothing */
export const FIT_MIN = 4;
export function fitPitch(root) {
  if (!root || !root.querySelectorAll) return 0;
  let n = 0;
  root.querySelectorAll('.ms-pitch .fc .nm').forEach(nm => {
    nm.style.fontSize = '';
    if (!nm.clientWidth) return;
    for (let px = parseFloat(getComputedStyle(nm).fontSize); nm.scrollWidth > nm.clientWidth && px > FIT_MIN; ) { px = Math.round((px - .25) * 100) / 100; nm.style.fontSize = px + 'px'; n++; }
  });
  return n;
}
function fitLater(el) {
  fitPitch(el);
  try { if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (el.isConnected) fitPitch(el); }); } catch (e) { }
}
/* a turned phone gives the cards another width: the open manager sheet fits its names again */
let FIT_T;
if (typeof addEventListener === 'function') addEventListener('resize', () => { clearTimeout(FIT_T); FIT_T = setTimeout(() => { try { document.querySelectorAll('.sheet.sk-manager').forEach(s => fitPitch(s)); } catch (e) { } }, 150); });
/* his top scorer in the XI (My team's Overview shows yours with this same box, wave 11b) */
export function topScorer(team) {
  const ex = K.effXi(team), inEx = new Set(ex.map(p => String(p.Code)));
  const rows = squadOf(team).map(p => { const s = K.xiStarted(p.Code), cur = inEx.has(String(p.Code)) ? num(p['GW pts']) : 0; return { p, xi: s.xi + cur, bench: s.bench + (cur ? 0 : num(p['GW pts'])) }; })
    .sort((a, b) => b.xi - a.xi || ovrOf(b.p) - ovrOf(a.p));
  const h = rows[0]; if (!h || !h.xi) return '';
  const sec = rows[1];
  return K.box('Top scorer', '<div class="ms-top"><span class="ms-tp" data-open="player:' + esc(h.p.Code) + '">' + UI.plate(h.p, 104) + '</span><div class="ms-tt">'
    + '<b class="t-name">' + esc(h.p.Player) + '</b><span class="t-meta">' + esc(K.clubName(h.p.Club)) + ' · ' + esc(K.POSNAME[h.p.Pos] || h.p.Pos) + '</span>'
    + '<div class="ms-tn"><b class="t-fig">' + h.xi + '</b><span class="t-meta">points in the XI</span></div>'
    + '<span class="t-meta">' + (h.bench ? n(h.bench) + ' more left on the bench · ' : '') + 'season total ' + n(seasonTot(h.p)) + '</span>'
    + (sec && sec.xi ? '<span class="t-meta">Next: ' + esc(sec.p.Player) + ', ' + n(sec.xi) + '</span>' : '') + '</div></div>', { aside: 'started weeks only' });
}

/* ---------- squad: the sortable table (wave 11) ---------- */
/* the columns: [key, head, what it is (the aria label)]. Most first by default; ICT index is the first sort */
export const SQ_COLS = [['ict', 'ICT', 'ICT index this season'], ['form', 'Form', 'points a gameweek, last five'], ['min', 'Min', 'minutes, last five'], ['start', 'Start', 'share of his club’s matches started'], ['pts', 'Pts', 'season points']];
export const SQ = { key: 'ict', dir: -1 };   /* the sort on show: kept while the app is open, so a refresh or another manager keeps it */
/* a player's GW Stats rows, oldest first (the season's ICT when the Players tab has none) */
const gwRows = code => Object.keys(D.gwsByGw || {}).map(Number).sort((a, b) => a - b).map(g => (D.gwsByGw[g] || {})[code]).filter(Boolean);
/* one player's figures: every one a count or a sum of rows in D, null when the data has none */
export function squadFig(p) {
  const code = String(p.Code), prow = (D.plr || []).find(x => String(x.Code) === code) || null;
  const I = PP.seasonIct(gwRows(code), prow), f5 = playerForm(code, 5), all = playerForm(code, 38);
  const matches = all.gws.reduce((s, g) => s + g.matches, 0), starts = all.gws.reduce((s, g) => s + Math.min(g.starts, g.matches), 0);
  let gw = null, gwk = 'pj';
  if (fxStarted(p.Club)) { gw = Math.round(num(p['GW pts']) + ((D.pbonus || {})[code] || 0)); gwk = fxFinished(p.Club) ? 'bk' : 'lv'; }
  else { const e = D.hasEP ? epOf(p.Code) : null; gw = e === null || e === undefined ? null : Math.round(e * 10) / 10; }
  return {
    p, code, ict: I && I.ict !== null ? I.ict : null, form: f5.gws.length ? f5.avg : null, min: f5.gws.length ? f5.gws.reduce((s, g) => s + g.mins, 0) : null,
    start: matches ? starts / matches : null, pts: seasonTot(p), gw, gwk,
  };
}
const SQ_FMT = { ict: v => v.toFixed(1), form: v => UI.f1(v), min: v => String(v), start: v => Math.round(v * 100) + '%', pts: v => UI.int(v) };
/* the columns that are points (his season's, his last five's a gameweek): one below zero wears the one red */
const SQ_PTS = { form: 1, pts: 1 };
/* this gameweek's figure on his meta line, as the squad row's bubble had it: the projection before his match, his points
   once it has started */
const gwText = r => (r.gw === null ? '' : ' · GW' + D.gw + ' ' + (r.gwk === 'pj' ? 'proj ' + n(UI.f1(r.gw)) : n(UI.int(r.gw)) + (r.gwk === 'lv' ? ' pts live' : ' pts')));
/* the rows in the order on show: the sorted column most first (or least, turned round); a player without the figure
   last either way; ties by season points, then name */
export function sortSquad(rows, key, dir) {
  return rows.slice().sort((a, b) => {
    const x = a[key], y = b[key];
    if (x === null && y !== null) return 1;
    if (y === null && x !== null) return -1;
    return (x === y ? 0 : (x - y) * dir) || b.pts - a.pts || String(a.p.Player).localeCompare(String(b.p.Player));
  });
}
const sqName = r => esc(r.p.Player);
export function squadTable(team) {
  const sq = squadOf(team); if (!sq.length) return '<div class="k-box-p">' + UI.empty('No squad', 'This team has no players listed.') + '</div>';
  const inXi = new Set(K.effXi(team).map(p => String(p.Code)));
  const rows = sortSquad(K.memo('msq|' + team, () => sq.map(squadFig)), SQ.key, SQ.dir);
  const head = '<div class="msq-r msq-h" role="row"><span class="t-th" role="columnheader">Player</span>' + SQ_COLS.map(([k, l, w]) => {
    const on = k === SQ.key, label = l;
    return '<span role="columnheader"' + (on ? ' aria-sort="' + (SQ.dir < 0 ? 'descending' : 'ascending') + '"' : '') + '><button type="button" class="t-th msq-s' + (on ? ' on' : '') + '" data-ms-sort="' + k + '" aria-label="Sort by ' + esc(w) + '">' + label + '</button></span>';
  }).join('') + '</div>';
  const body = rows.map(r => {
    const cells = SQ_COLS.map(([k]) => '<b class="t-cell' + (k === SQ.key ? '' : ' q') + (r[k] !== null && SQ_PTS[k] ? UI.negCls(SQ_FMT[k](r[k], r)) : '') + '" role="cell">' + (r[k] === null ? '-' : SQ_FMT[k](r[k], r)) + '</b>').join('');
    const label = r.p.Player + ': ' + SQ_COLS.map(([k, l, w]) => w + ' ' + (r[k] === null ? 'none' : SQ_FMT[k](r[k], r))).join(', ') + gwText(r).replace(/<[^>]+>/g, '').replace(' · ', ', ');
    /* line one: the name (and his RoleTag when he is an exception) and the five figures on its baseline; line two, the
       whole row wide: position, club, XI or bench, the card rating and this gameweek's figure */
    return '<div class="msq-r" role="row" data-open="player:' + esc(r.code) + '" tabindex="0" aria-label="' + esc(label) + '"><span class="msq-nl" role="cell"><b class="t-lab">' + sqName(r) + '</b>' + roleTag(r.code, { exceptions: true }) + '</span>'
      + cells + '<span class="t-meta msq-m">' + esc(r.p.Pos) + ' · ' + esc(K.clubName(r.p.Club)) + ' · ' + (inXi.has(r.code) ? 'XI' : 'bench') + ' · OVR ' + n(dynOvr(r.p)) + gwText(r) + '</span></div>';
  }).join('');
  return '<div class="msq" role="table" aria-label="' + esc(team + ', the squad') + '" data-ms-sq>' + head + body + '</div>';
}
function squadPanel(team) {
  const sq = squadOf(team);
  return K.box('Squad', squadTable(team), { aside: sq.length ? n(sq.length) + ' players' : '', cls: 'ms-sq',
    foot: 'Form: points a gameweek over his last five. Min: minutes over the last five. Start: his club’s matches he started this season.' })
    + clubGrid(team);
}
/* his clubs over the next five gameweeks: the club's badge, then each gameweek's cell, the club code and H or A on FPL's
   difficulty as a solid fill (wave 11b, Parker: "Solid chips everywhere"; the player sheet's chips, one set of tokens in
   02-components.css), the key under it. The cells and the key are My team's Fixtures' own (bits.js fdGrid, fdLegend) */
export function clubGrid(team) {
  const clubs = [...new Set(squadOf(team).slice().sort((a, b) => (num(a.Slot) || 99) - (num(b.Slot) || 99)).map(p => p.Club))];
  /* the next five start after the gameweek whose deadline has passed, as My team's own grid does (it showed the week just played) */
  const g0 = D.dlPassed ? D.gw + 1 : D.gw, gws = [0, 1, 2, 3, 4].map(i => g0 + i).filter(g => g <= 38);
  if (!clubs.length || !gws.length) return '';
  return K.box('Their clubs, next five', fdGrid(gws, clubs.map(c => ({ c, head: '<span class="cl">' + K.cb(c, 22) + '</span>' }))) + fdLegend(),
    { aside: UI.say('FPL difficulty', 'Difficulty'), cls: 'ms-cg' });
}

/* ---------- results ---------- */
function resultsPanel(team) {
  const rs = resultsFull(team);
  let html = '';
  if (!rs.length) html += K.box('Results', '<div class="k-box-p">' + UI.empty('No results yet', 'Every gameweek’s score lands here.') + '</div>');
  else {
    const T = { w: 0, d: 0, l: 0, pf: 0, pa: 0 };
    const rows = rs.slice().reverse().map(r => {
      const lv = r.live && !D.provOver; if (!lv) T[r.res.toLowerCase()]++; T.pf += r.my; T.pa += r.their;
      /* a result opens its matchup (wave 14): the sheet closes and the page opens, this gameweek's or a past one's */
      const go = matchupHref(r.f), lab = 'Gameweek ' + r.g + ', ' + (r.home ? 'v ' : 'at ') + shortName(r.opp) + ', ' + (lv ? '' : { W: 'won ', L: 'lost ', D: 'drew ' }[r.res]) + UI.int(r.my) + ' to ' + UI.int(r.their) + (r.pos ? ', ' + K.ord(r.pos) + ' after' : '') + (r.xp === null ? '' : ', xP ' + K.f1(r.xp)) + ', open the matchup';
      return '<div class="ms-r k-lane' + (r.live ? ' lv' : '') + '"' + tab(r.opp) + (go ? ' data-go="' + esc(go) + '" role="button" tabindex="0" aria-label="' + esc(lab) + '"' : '') + '><span class="gw t-cell q">GW' + r.g + '</span>' + UI.crest(r.opp, 24)
        + '<div class="ms-ro"><b class="t-lab">' + (r.home ? 'v ' : 'at ') + esc(shortName(r.opp)) + '</b>' + (r.nm ? '<span class="t-meta">' + esc(r.nm) + '</span>' : '') + '</div>'
        + K.res(r.res, r.my + '-' + r.their, lv) + '<span class="ms-rp t-cell q">' + (r.pos ? K.ord(r.pos) : '') + '</span><span class="ms-rx t-cell q">' + (r.xp === null ? '-' : K.f1(r.xp)) + '</span></div>';
    }).join('');
    html += K.box('Results', '<div class="ms-r hd"><span class="gw"></span><span></span><span></span><span class="t-th">Score</span><span class="ms-rp t-th">Pos</span><span class="ms-rx t-th">xP</span></div>' + rows
      + '<div class="ms-r tot"><span class="gw"></span><span></span><span class="t-meta">Points for and against</span><b class="t-cell">' + T.pf + '-' + T.pa + '</b><span class="ms-rp"></span><span class="ms-rx"></span></div>',
    /* the two short columns keyed once (the first-impression pass: "1st*" and "xP" stopped a new member); a live row
       wears its LIVE chip, so its place needs no asterisk */
    { aside: UI.recL(T.w, T.d, T.l), cls: 'ms-res', foot: 'Pos: the place in the table after that week' + (rs.some(r => r.live) ? ', a live week’s moving until ' + UI.say('FPL confirms', 'it is confirmed') : '') + '. xP: what the week’s chances were worth (xG, xA, clean-sheet odds), bonus left out.' });
  }
  const up = (D.fx || []).filter(f => (f.Home === team || f.Away === team) && num(f.GW) > D.gw).sort((a, b) => num(a.GW) - num(b.GW)).slice(0, 5);
  if (up.length) {
    html += K.box('Fixtures', up.map(f => {
      const g = num(f.GW), home = f.Home === team, opp = home ? f.Away : f.Home, nm = derbyName(f.Home, f.Away), dl = gwDeadline(g);
      const w = mpxWinPct(hpWin(f)), p = home ? w.h : w.a;
      return '<div class="ms-r up k-lane"' + (TEAMS[opp] ? ' data-open="manager:' + esc(opp) + '" role="button" tabindex="0"' : '') + tab(opp) + '><span class="gw t-cell q">GW' + g + '</span>' + UI.crest(opp, 24)
        + '<div class="ms-ro"><b class="t-lab">' + (home ? 'v ' : 'at ') + esc(shortName(opp)) + '</b><span class="t-meta">' + esc([dl ? UI.day(dl) : '', nm || ''].filter(Boolean).join(' · ')) + '</span></div>'
        + '<span class="ms-wc"><b class="t-sfig">' + p + '%</b><span class="t-meta">to win</span></span></div>';
    }).join(''), { aside: 'next ' + up.length, cls: 'ms-fx' });
  }
  return html + chartBlock(team);
}
function chartBlock(team) {
  const A = (K.luck()[team] || { gws: {} }).gws || {}, gws = Object.keys(A).map(Number).sort((a, b) => a - b);
  if (!gws.length) return '';
  const W = 340, H = 156, PL = 28, PR = 30, PT = 22, PB = 24, n = gws.length;
  const max = Math.max(10, ...gws.map(g => Math.max(A[g].act, A[g].x)));
  const top = Math.ceil(max / 10) * 10;
  const x = i => n < 2 ? (PL + W - PR) / 2 : PL + i * (W - PL - PR) / (n - 1), y = v => PT + (1 - v / top) * (H - PT - PB);
  const line = k => gws.map((g, i) => x(i).toFixed(1) + ',' + y(A[g][k]).toFixed(1)).join(' ');
  const grid = [0, .5, 1].map(f => '<line x1="' + PL + '" x2="' + (W - PR) + '" y1="' + y(top * f) + '" y2="' + y(top * f) + '" class="gl"/><text x="' + (PL - 6) + '" y="' + (y(top * f) + 3.5) + '" class="ax" text-anchor="end">' + Math.round(top * f) + '</text>').join('');
  const dots = k => gws.map((g, i) => '<circle cx="' + x(i) + '" cy="' + y(A[g][k]) + '" r="4" class="' + (k === 'x' ? 'xpe' : k) + '"/>').join('');
  const axis = gws.map((g, i) => '<text x="' + x(i) + '" y="' + (H - 6) + '" class="ax" text-anchor="middle">' + g + '</text>').join('');
  const hit = gws.map((g, i) => '<rect class="hit" data-g="' + g + '" x="' + (x(i) - (W - PL - PR) / Math.max(1, n - 1) / 2) + '" y="0" width="' + ((W - PL - PR) / Math.max(1, n - 1)) + '" height="' + H + '"><title>GW' + g + ': actual ' + K.f1(A[g].act) + ', xP ' + K.f1(A[g].x) + '</title></rect>').join('');
  const L = gws[n - 1], la = A[L].act, lx = A[L].x, sep = Math.abs(y(la) - y(lx)) < 12 ? (la >= lx ? [-6, 6] : [6, -6]) : [0, 0];
  const lab = '<text x="' + (x(n - 1) + 8) + '" y="' + (y(la) + 4 + sep[0]) + '" class="dl act">' + UI.int(la) + '</text><text x="' + (x(n - 1) + 8) + '" y="' + (y(lx) + 4 + sep[1]) + '" class="dl xpe">' + K.f1(lx) + '</text>';
  const tot = K.luck()[team] || { act: 0, x: 0 };
  return K.box('Actual v expected', '<div class="ms-ch"><div class="ms-lg t-meta"><span><i class="act"></i>Actual, bonus excluded</span><span><i class="xpe"></i>Expected (xP)</span></div>'
    + '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Actual points without bonus against expected points, by gameweek">' + grid
    + (n > 1 ? '<polyline points="' + line('x') + '" class="ln xpe"/><polyline points="' + line('act') + '" class="ln act"/>' : '') + dots('x') + dots('act') + axis + lab + hit + '</svg>'
    + '<div class="ms-ro2 t-meta" data-readout>Tap a gameweek for its numbers. Season: actual ' + Math.round(tot.act) + ', xP ' + K.f1(tot.x) + '.</div></div>');
}

/* ---------- all-time (Parker's Q5, 10 Oct 2026): his line, his records, his finishes by season, his 2025/26 draft, his record against every other manager ---------- */
/* every other manager in words (wave 12: "all seven" in a league of eight, "all fifteen" in sixteen) */
const allOthers = () => { const n = Object.keys(TEAMS).length - 1; return n === 1 ? 'the other one' : 'all ' + (['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen'][n] || String(n)); };
const whenAt = (s, g) => s + ' GW' + g;
export function alltimePanel(team) {
  const m = managerOf(team);
  if (!m || !m.P) return K.box('All-time', '<div class="k-box-p">' + UI.empty('No finished match yet', 'The all-time numbers start with the first finished gameweek.') + '</div>');
  const A = allTime();
  const cell = (v, l) => '<div><b class="t-fig">' + v + '</b><span class="t-sec">' + l + '</span></div>';
  let html = K.box('All-time', '<div class="at-line">' + cell(m.P, 'played') + cell(m.W + '-' + m.D + '-' + m.L, 'W-D-L') + cell(m.Pts, 'points') + cell(f2(m.ppm), 'per match')
    + cell(m.PF, 'for') + cell(m.PA, 'against') + cell(f1(m.avg), 'a gameweek') + cell(pct(m.winPct), 'won') + '</div>',
  { aside: m.played + (m.played === 1 ? ' season' : ' seasons') + (m.titles ? ' · ' + m.titles + (m.titles === 1 ? ' title' : ' titles') : ''), hero: true });
  /* records */
  const row = (l, v, c) => '<div class="ms-sn"><div><b class="t-lab">' + l + '</b><span class="t-meta">' + esc(c) + '</span></div><span class="ms-snv"><b class="t-sfig">' + v + '</b></span></div>';
  let rec = '';
  if (m.hi) rec += row('Highest score', UI.int(m.hi.v), whenAt(m.hi.season, m.hi.gw) + ' v ' + nameOf(m.hi.opp));
  if (m.lo) rec += row('Lowest score', UI.int(m.lo.v), whenAt(m.lo.season, m.lo.gw) + ' v ' + nameOf(m.lo.opp));
  if (m.bigWin) rec += row('Biggest win', UI.int(m.bigWin.my) + '-' + UI.int(m.bigWin.their), 'by ' + m.bigWin.m + ', ' + whenAt(m.bigWin.season, m.bigWin.gw) + ' v ' + nameOf(m.bigWin.opp));
  if (m.bigLoss) rec += row('Heaviest defeat', UI.int(m.bigLoss.my) + '-' + UI.int(m.bigLoss.their), 'by ' + m.bigLoss.m + ', ' + whenAt(m.bigLoss.season, m.bigLoss.gw) + ' v ' + nameOf(m.bigLoss.opp));
  if (m.winRun) rec += row('Longest winning run', m.winRun.n, whenAt(m.winRun.from.season, m.winRun.from.gw) + ' to ' + whenAt(m.winRun.to.season, m.winRun.to.gw));
  if (m.lossRun) rec += row('Longest losing run', m.lossRun.n, whenAt(m.lossRun.from.season, m.lossRun.from.gw) + ' to ' + whenAt(m.lossRun.to.season, m.lossRun.to.gw));
  /* W-D-L like every record in the app (Parker, 6 Dec 2026: "why is it win loss draw and not wdl"): a tie is a draw */
  rec += row('All-play record', m.allplay.w + '-' + m.allplay.t + '-' + m.allplay.l, 'Against ' + allOthers() + ' every week');
  html += K.box('Records', rec);
  /* finishes by season */
  html += K.box('Seasons', '<div class="at-sr hd"><span class="t-th">Season</span><span class="t-th">Team</span><span class="t-th">Finish</span><span class="t-th">W-D-L</span><span class="t-th">Pts</span></div>'
    + m.seasons.slice().reverse().map(s => '<div class="at-sr' + (s.title ? ' ttl' : '') + '"><span class="t-cell q">' + esc(s.season) + '</span><span class="tm t-lab">' + esc(s.team) + '</span><span class="t-cell q">' + (s.P ? K.ord(s.rank) + (s.current && !s.complete ? '*' : '') : '-') + (s.title ? '<i class="t-th">title</i>' : '') + '</span><span class="t-cell q">' + s.W + '-' + s.D + '-' + s.L + '</span><b class="t-cell">' + s.Pts + '</b></div>').join(''),
  { foot: m.seasons.some(s => s.current && !s.complete) ? '* so far, finished gameweeks only.' : null });
  /* the earlier seasons' drafts */
  m.drafts.forEach(d => {
    html += K.box(d.season + ' draft', '<div class="ms-sn"><div><b class="t-lab">First pick</b></div><span class="ms-snv"><b class="t-lab">' + esc(d.pick) + '</b></span></div>'
      + (d.star ? '<div class="ms-sn"><div><b class="t-lab">Best player</b><span class="t-meta">' + esc(d.star.pos_club || '') + '</span></div><span class="ms-snv"><b class="t-lab">' + esc(d.star.player) + '</b><span class="t-meta">' + n(d.star.pts) + ' pts</span></span></div>' : ''));
  });
  /* head to head: the same records as the Derbies page's series, each row in his crest lane */
  const opps = Object.keys(m.h2h).map(c => A.managers[c]).filter(Boolean).sort((p, q) => p.rank - q.rank);
  if (opps.length) html += K.box('Head to head', opps.map(o => { const r = m.h2h[o.code];
    return '<div class="at-hr k-lane"' + (o.team ? tab(o.team) + ' data-open="manager:' + esc(o.team) + '" role="button" tabindex="0"' : '') + '>' + mark(o, 24) + '<span class="nm t-lab">' + esc(nameOf(o.code)) + '</span><b class="t-sfig">' + r.w + '-' + r.d + '-' + r.l + '</b><span class="pf t-meta">' + n(r.pf + '-' + r.pa) + '</span></div>'; }).join(''), { aside: 'W-D-L' });
  return html;
}

/* ---------- the sheet ---------- */
export default {
  cls: 'sk-manager',
  render(team) {
    if (!TEAMS[team]) return '<div class="sk-miss">' + UI.empty('Team not found', 'That club isn’t in this league.') + '</div>';
    return hero(team)
      + K.tabs([['overview', 'Overview'], ['squad', 'Squad'], ['results', 'Results'], ['alltime', 'All-time']], 'overview')
      + K.panel('overview', seasonBox(team) + youBox(team) + nextBox(team) + lineup(team) + topScorer(team), true)
      + K.panel('squad', null) + K.panel('results', null) + K.panel('alltime', null)
      + '<div class="sk-end"></div>';
  },
  mount(el, team) {
    if (!TEAMS[team]) return;
    K.wireTabs(el, { squad: () => squadPanel(team), results: () => resultsPanel(team), alltime: () => alltimePanel(team) }, id => { if (id === 'overview') fitLater(el); });
    /* wired once per sheet element (a refresh mounts again on the same element), reading the team it shows now */
    el.__msTeam = team;
    if (el.__ms) return;
    el.__ms = 1;
    el.addEventListener('click', e => {
      const t = el.__msTeam;
      /* a column's head sorts the squad by it, most first; the same head again turns it round */
      const s = e.target.closest('[data-ms-sort]');
      if (s) {
        const k = s.getAttribute('data-ms-sort');
        if (SQ.key === k) SQ.dir = -SQ.dir; else { SQ.key = k; SQ.dir = -1; }
        const tb = el.querySelector('[data-ms-sq]'); if (tb) tb.outerHTML = squadTable(t);
        const b = el.querySelector('[data-ms-sort="' + k + '"]'); if (b) b.focus({ preventScroll: true });
        return;
      }
      const h = e.target.closest('.ms-ch .hit'); if (!h) return;
      const g = h.dataset.g, A = ((K.luck()[t] || {}).gws || {})[g]; const o = el.querySelector('[data-readout]');
      el.querySelectorAll('.ms-ch .hit').forEach(r => r.classList.toggle('on', r === h));
      if (A && o) o.innerHTML = '<b>GW' + g + '</b>: actual ' + Math.round(A.act) + ', xP ' + K.f1(A.x) + ' (' + K.sgn(Math.round(A.act) - Math.round(A.x * 10) / 10) + ')'   /* the gap of the two figures as shown (wave 14) */;
    });
  },
};
