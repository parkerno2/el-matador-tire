/* My team › Players (wave 6, 5 Dec 2026: League > Players moved here, the second review's lanes; it took in what My
   team > Transfers showed for free agents: the claim window at the top, a search by name, your own moves at the foot).
   First built as League › Players (the FPL-parity push, 4 Dec 2026): every player in the league's data, like the FPL
   app's player list. Sorted by any column, filtered by availability (All / Free agents / Owned, the pill row at the top),
   position, club and
   minutes, over the season or the last 6 or 4 gameweeks played (summed from GW Stats, which add up to the Players tab's
   season totals), as totals or per 90. I, C, T and ICT show only when the data has them: the Players tab's season totals
   and GW Stats per gameweek, read by name (src/data/tabs.js SEEN), so old data and the demo simply leave them out. The
   player's name stays in view while the table scrolls sideways; a row opens the player sheet. */
import * as UI from '../../ui.js';
import { SEEN } from '../../data/tabs.js';

const esc = UI.esc;
const KEY = 'emt-lg-pl', PAGE = 50;
export const RANGES = [['season', 'Season'], ['l6', 'Last 6'], ['l4', 'Last 4']];
export const POSS = [['ALL', 'All'], ['GKP', 'GK'], ['DEF', 'DEF'], ['MID', 'MID'], ['FWD', 'FWD']];
export const AVAIL = [['all', 'All'], ['free', 'Free agents'], ['owned', 'Owned']];
export const MINS = [0, 1, 90, 180, 270, 360, 540, 720, 900];
export const PL = { range: 'season', per90: false, pos: 'ALL', club: '', avail: 'all', min: 0, sort: 'pts', dir: -1, n: PAGE, q: '', focus: false };
let PLX = 0, JUMP = false;   /* the table's sideways scroll, kept across redraws; after a sort, the sorted column is brought into view */
try {
  const j = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (j) {
    if (RANGES.some(r => r[0] === j.range)) PL.range = j.range;
    PL.per90 = !!j.per90;
    if (POSS.some(r => r[0] === j.pos)) PL.pos = j.pos;
    if (typeof j.club === 'string') PL.club = j.club;
    if (AVAIL.some(r => r[0] === j.avail)) PL.avail = j.avail;
    if (MINS.includes(j.min)) PL.min = j.min;
    if (typeof j.sort === 'string') PL.sort = j.sort;
    if (j.dir === 1 || j.dir === -1) PL.dir = j.dir;
  }
} catch (e) { }
export function save() { try { localStorage.setItem(KEY, JSON.stringify({ range: PL.range, per90: PL.per90, pos: PL.pos, club: PL.club, avail: PL.avail, min: PL.min, sort: PL.sort, dir: PL.dir })); } catch (e) { } }

/* the columns: k the key, l the header, f the GW Stats field summed, x the I, C, T or ICT column read by name, d the
   decimals of a total and d90 of a per-90 figure (p90: the figure has a per-90 form; minutes, starts and form do not) */
export const COLS = [
  { k: 'pts', l: 'Pts', f: 'Pts', d: 0, d90: 1, p90: 1, name: 'points' },
  { k: 'mins', l: 'Mins', f: 'Mins', d: 0, name: 'minutes' },
  { k: 'starts', l: 'Starts', f: 'Starts', d: 0, name: 'starts' },
  { k: 'form', l: 'Form', d: 1, name: 'form' },
  { k: 'g', l: 'G', f: 'G', d: 0, d90: 2, p90: 1, name: 'goals' },
  { k: 'a', l: 'A', f: 'A', d: 0, d90: 2, p90: 1, name: 'assists' },
  { k: 'xg', l: 'xG', f: 'xG', d: 2, d90: 2, p90: 1, name: 'expected goals' },
  { k: 'xa', l: 'xA', f: 'xA', d: 2, d90: 2, p90: 1, name: 'expected assists' },
  { k: 'xgi', l: 'xGI', d: 2, d90: 2, p90: 1, name: 'expected goal involvements' },
  { k: 'bps', l: 'BPS', f: 'BPS', d: 0, d90: 1, p90: 1, name: 'bonus points system score' },
  { k: 'bonus', l: 'Bonus', f: 'Bonus', d: 0, d90: 2, p90: 1, name: 'bonus points' },
  { k: 'defcon', l: 'DefCon', f: 'DefCon', d: 0, d90: 1, p90: 1, name: 'defensive contributions' },
  { k: 'cs', l: 'CS', f: 'CS', d: 0, d90: 2, p90: 1, name: 'clean sheets' },
  { k: 'saves', l: 'Saves', f: 'Saves', d: 0, d90: 1, p90: 1, name: 'saves' },
  { k: 'i', l: 'I', x: 'I', d: 1, d90: 1, p90: 1, name: 'influence' },
  { k: 'c', l: 'C', x: 'C', d: 1, d90: 1, p90: 1, name: 'creativity' },
  { k: 't', l: 'T', x: 'T', d: 1, d90: 1, p90: 1, name: 'threat' },
  { k: 'ict', l: 'ICT', x: 'ICT', d: 1, d90: 1, p90: 1, name: 'ICT index' },
];
const ICT = ['I', 'C', 'T', 'ICT'];

/* ---------- the data ---------- */
let MEMO = {}, MKEY = null;
function memo(k, fn) {
  const g = SEEN && SEEN['GW Stats'];
  const key = (typeof LOADED_AT !== 'undefined' ? LOADED_AT : 0) + '|' + D.gw + '|' + (D.plr || []).length + '|' + Object.keys(D.gwsByGw || {}).length + '|' + (g && g.rows ? g.rows.length : -1);
  if (key !== MKEY) { MKEY = key; MEMO = {}; }
  return k in MEMO ? MEMO[k] : (MEMO[k] = fn());
}
/* the Players tab has the column (its rows carry only the columns the tab has) */
export const plrHas = k => !!((SEEN && SEEN.Players && SEEN.Players.cols.includes(k)) || ((D.plr || [])[0] && k in D.plr[0]));
/* GW Stats has the column, per gameweek */
export const gwsHas = k => !!(SEEN && SEEN['GW Stats'] && SEEN['GW Stats'].rows && SEEN['GW Stats'].cols.includes(k));
/* the columns this range can show: I, C, T and ICT over the season from either tab, over the last weeks from GW Stats alone */
export function activeCols(range) {
  return COLS.filter(c => c.x ? (range === 'season' ? plrHas(c.x) || gwsHas(c.x) : gwsHas(c.x)) : c.k === 'form' ? plrHas('Form') : true);
}
/* the gameweeks played so far: up to the current one, with a minute on the pitch, oldest first */
export function playedGws() {
  return memo('gws', () => Object.keys(D.gwsByGw || {}).map(Number).filter(g => g >= 1 && g <= D.gw && Object.values(D.gwsByGw[g] || {}).some(r => r && r.Mins > 0)).sort((a, b) => a - b));
}
export function rangeGws(range) { const all = playedGws(); return range === 'l6' ? all.slice(-6) : range === 'l4' ? all.slice(-4) : all; }
export const rangeLabel = gws => !gws.length ? '' : gws.length === 1 ? 'GW' + gws[0] : 'GW' + gws[0] + '-' + gws[gws.length - 1];
/* GW Stats' I, C, T and ICT by gameweek and code, from the rows as read */
function ictIndex() {
  return memo('ict', () => {
    const s = SEEN && SEEN['GW Stats'];
    if (!s || !s.rows || !ICT.some(k => s.cols.includes(k))) return null;
    const ix = {};
    s.rows.forEach(r => { if (r) ix[num(r.GW) + '|' + String(r.Code)] = { i: num(r.I), c: num(r.C), t: num(r.T), ict: num(r.ICT) }; });
    return ix;
  });
}
const zero = () => ({ pts: 0, mins: 0, starts: 0, g: 0, a: 0, xg: 0, xa: 0, bps: 0, bonus: 0, defcon: 0, cs: 0, saves: 0, i: 0, c: 0, t: 0, ict: 0 });
const ZERO = zero();
/* every player's sums over the range: { gws, by: { code: sums } } */
export function rangeStats(range) {
  return memo('rs|' + range, () => {
    const gws = rangeGws(range), by = {}, ix = ictIndex();
    gws.forEach(g => {
      const blk = D.gwsByGw[g] || {};
      Object.keys(blk).forEach(code => {
        const r = blk[code]; if (!r) return;
        const o = by[code] || (by[code] = zero());
        COLS.forEach(c => { if (c.f) o[c.k] += num(r[c.f]); });
        const x = ix && ix[g + '|' + code];
        if (x) { o.i += x.i; o.c += x.c; o.t += x.t; o.ict += x.ict; }
      });
    });
    return { gws, by };
  });
}
/* one figure: the range's sum (xGI is xG plus xA; form is FPL's own, from the Players tab; I, C, T and ICT over the
   season are the Players tab's totals when it has them), per 90 when asked and the figure has one (null without a minute) */
export function value(c, s, p, st) {
  let v;
  if (c.k === 'form') v = num(p.Form);
  else if (c.k === 'xgi') v = s.xg + s.xa;
  else if (c.x && st.range === 'season' && plrHas(c.x)) v = num(p[c.x]);
  else v = s[c.k] || 0;
  if (st.per90 && c.p90) return s.mins > 0 ? v * 90 / s.mins : null;
  return v;
}
export const fmt = (c, v, st) => v == null ? '-' : v.toFixed(st.per90 && c.p90 ? c.d90 : c.d);
const owned = p => !!(p && TEAMS[p.Owner]);
/* the rows for a state: filtered, valued and sorted (a missing figure last either way; ties on points, then the name) */
export function plRows(st = PL) {
  const R = rangeStats(st.range), cols = activeCols(st.range), me = UI.you();
  let list = (D.plr || []).filter(p => p && p.Code !== undefined && String(p.Code) !== '' && p.Player);
  const q = String(st.q || '').trim();
  if (q) { const hit = list.filter(p => typeof nameRank !== 'function' || nameRank(p, q) < Infinity); list = typeof nameRank === 'function' ? hit : list.filter(p => String(p.Player).toLowerCase().includes(q.toLowerCase())); }
  if (st.pos !== 'ALL') list = list.filter(p => p.Pos === st.pos);
  if (st.club) list = list.filter(p => p.Club === st.club);
  if (st.avail === 'free') list = list.filter(p => !owned(p));
  else if (st.avail === 'owned') list = list.filter(owned);
  else if (st.avail === 'mine' && me) list = list.filter(p => p.Owner === me);
  const rows = list.map(p => {
    const s = R.by[String(p.Code)] || ZERO, v = {};
    cols.forEach(c => { v[c.k] = value(c, s, p, st); });
    return { p, code: String(p.Code), mins: s.mins, pts: s.pts, v };
  }).filter(r => r.mins >= (st.min || 0));
  const key = sortKey(st, cols), dir = st.dir === 1 ? 1 : -1;
  const name = (a, b) => String(a.p.Player).localeCompare(String(b.p.Player));
  return rows.sort((a, b) => {
    if (key === 'name') return dir * name(a, b);
    const x = a.v[key], y = b.v[key];
    if (x == null || y == null) { if (x == null && y == null) return b.pts - a.pts || name(a, b); return x == null ? 1 : -1; }
    return dir * (x - y) || b.pts - a.pts || name(a, b);
  });
}
/* the column sorted on: the state's when this range shows it, else points */
export const sortKey = (st, cols) => st.sort === 'name' || cols.some(c => c.k === st.sort) ? st.sort : 'pts';
const availNow = () => (AVAIL.some(a => a[0] === PL.avail) ? PL.avail : 'all');

/* ---------- the page ---------- */
const seg = (attr, cur, items, lab) => '<span class="seg" role="group" aria-label="' + lab + '">' + items.map(([k, l]) => '<button type="button" data-' + attr + '="' + k + '" aria-pressed="' + (cur === k) + '"' + (cur === k ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</span>';
const select = (attr, cur, items, lab) => '<label class="lg-sel"><select data-' + attr + ' aria-label="' + lab + '">' + items.map(([k, l]) => '<option value="' + esc(k) + '"' + (String(cur) === String(k) ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>' + UI.icon('chev', 14, 'var(--tx3)', 2.4) + '</label>';
function clubs() { return [...new Set((D.plr || []).map(p => p.Club).filter(Boolean))].sort((a, b) => String(UI.club(a)).localeCompare(String(UI.club(b)))); }
function controls() {
  return '<div class="lg-plctl">'
    + '<div class="r">' + seg('plav', availNow(), AVAIL, 'Availability') + '</div>'
    + '<label class="tm-search">' + UI.icon('search', 16, 'var(--tx2)', 2.2) + '<input type="search" id="tm-plq" placeholder="Search players" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(PL.q) + '" aria-label="Search players"></label>'
    + '<div class="r">' + seg('plrange', PL.range, RANGES, 'Gameweeks') + seg('pl90', PL.per90 ? 'p90' : 'tot', [['tot', 'Total'], ['p90', 'Per 90']], 'Totals or per 90') + '</div>'
    + '<div class="r">' + seg('plpos', PL.pos, POSS, 'Position') + '</div>'
    + '<div class="r sl">' + select('plclub', PL.club, [['', 'All clubs']].concat(clubs().map(c => [c, UI.club(c)])), 'Club')
    + select('plmin', PL.min, MINS.map(m => [m, m === 0 ? 'Any minutes' : m + '+ min']), 'Minimum minutes') + '</div>'
    + '</div>';
}
function head(cols, key) {
  const th = (k, l, name, cls) => {
    const on = key === k, srt = on ? (PL.dir === 1 ? 'ascending' : 'descending') : '';
    return '<th scope="col" class="' + (cls || '') + (on ? ' on' : '') + '"' + (srt ? ' aria-sort="' + srt + '"' : '') + '><button type="button" data-plsort="' + k + '" aria-label="Sort by ' + esc(name) + '">' + esc(l) + (on ? '<i class="ar' + (PL.dir === 1 ? ' up' : '') + '" aria-hidden="true"></i>' : '') + '</button></th>';
  };
  return '<tr>' + th('name', 'Player', 'name', 'nm') + cols.map(c => th(c.k, c.l, c.name + (PL.per90 && c.p90 ? ' per 90' : ''))).join('') + '</tr>';
}
function row(r, cols, key, me) {
  const p = r.p, mine = me && p.Owner === me, own = owned(p);
  const ring = p.Status === 'd' ? { ring: 'var(--doubt)' } : 'isun'.includes(p.Status || 'a') ? { ring: 'var(--loss)' } : {};
  const pos = { GKP: 'GK', DEF: 'DEF', MID: 'MID', FWD: 'FWD' }[p.Pos] || p.Pos || '';
  const label = p.Player + ', ' + UI.club(p.Club) + ', ' + pos + (own ? ', ' + p.Owner : ', free agent');
  return '<tr data-open="player:' + esc(r.code) + '" tabindex="-1"' + (mine ? ' class="you"' : '') + '>'
    + '<th scope="row" class="nm"><button type="button" data-open="player:' + esc(r.code) + '" aria-label="' + esc(label) + '">' + UI.face(p, 26, ring)
    + '<span class="tx"><b>' + esc(p.Player) + '</b><span class="sub">' + esc(p.Club || '') + ' · ' + esc(pos) + (own ? UI.crest(p.Owner, 13) : ' · Free') + '</span></span></button></th>'
    + cols.map(c => { const v = r.v[c.k]; return '<td class="n' + (c.k === key ? ' on' : '') + (!v ? ' z' : '') + '">' + fmt(c, v, PL) + '</td>'; }).join('')
    + '</tr>';
}
export function playersPage() {
  if (!(D.plr || []).length) return '<div style="height:12px"></div>' + UI.empty('No players yet', 'The player list fills in with the league data.');
  if (!AVAIL.some(a => a[0] === PL.avail)) PL.avail = 'all';
  if (PL.club && !clubs().includes(PL.club)) PL.club = '';   /* a kept club that is no longer in the data (a new season) */
  const cols = activeCols(PL.range), key = sortKey(PL, cols), R = rangeStats(PL.range), rows = plRows(PL), show = rows.slice(0, PL.n), me = UI.you();
  const lab = rangeLabel(R.gws);
  const top = controls() + UI.sh('Players', lab ? { aside: esc(lab) } : {});
  if (!rows.length) return top + UI.empty('Nobody fits all of that', 'Loosen a filter and they come back.');
  return top
    + '<p class="lg-plc"><span class="n">' + rows.length + '</span> player' + (rows.length === 1 ? '' : 's') + (rows.length > show.length ? ', first <span class="n">' + show.length + '</span>' : '') + (PL.per90 ? ', per 90 minutes' : '') + '</p>'
    + '<div class="card lg-pl"><div class="sc" tabindex="0" role="region" aria-label="Players, scrolls sideways"><table><thead>' + head(cols, key) + '</thead><tbody>'
    + show.map(r => row(r, cols, key, me)).join('') + '</tbody></table></div></div>'
    + (rows.length > show.length ? '<button type="button" class="btn ghost lg-plmore" data-plmore>Show ' + Math.min(PAGE, rows.length - show.length) + ' more</button>' : '');
}

/* ---------- interactions ---------- */
const redraw = () => { save(); window.MW.render({ keepScroll: true }); };
export function setSort(k) {
  if (PL.sort === k) PL.dir = -PL.dir;
  else { PL.sort = k; PL.dir = k === 'name' ? 1 : -1; }
}
export function setPer90(on) {
  PL.per90 = !!on;
  if (PL.per90 && PL.min < 90) PL.min = 90;   /* a one-minute cameo with a goal is 90 a game: per 90 starts at 90 minutes */
}
export function mountPlayers(root) {
  if (PL.focus) { const i = document.getElementById('tm-plq'); if (i) { i.focus({ preventScroll: true }); const n = i.value.length; try { i.setSelectionRange(n, n); } catch (e) { } } }
  const sc = root.querySelector('.lg-pl .sc');
  if (sc) {
    /* a sideways scroll settles with a whole column against the names (the name column's width is the snap padding) */
    const nm = sc.querySelector('thead .nm'); if (nm) sc.style.scrollPaddingLeft = nm.getBoundingClientRect().width + 'px';
    /* the far end lines a column up with the names too (as the Results grid does): the last column gets just the room
       that puts the column before it wholly under the names, never a sliver of its figures beside them */
    const align = () => {
      if (!sc.isConnected || !nm) return;
      const lasts = sc.querySelectorAll('tr > :last-child'), keep = sc.scrollLeft;
      lasts.forEach(c => { c.style.paddingRight = ''; });
      sc.scrollLeft = sc.scrollWidth;
      const edge = nm.getBoundingClientRect().right;
      const cut = [...sc.querySelectorAll('thead th:not(.nm)')].find(th => { const r = th.getBoundingClientRect(); return r.left < edge - 1 && r.right > edge + 1; });
      if (cut) { const add = Math.ceil(cut.getBoundingClientRect().right - edge); lasts.forEach(c => { c.style.paddingRight = (parseFloat(getComputedStyle(c).paddingRight) + add) + 'px'; }); }
      sc.scrollLeft = keep;
    };
    align();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { const k = sc.scrollLeft; align(); sc.scrollLeft = k; });
    sc.scrollLeft = PLX;
    const on = JUMP && nm && sc.querySelector('thead th.on:not(.nm)');
    if (on) {
      const box = sc.getBoundingClientRect(), r = on.getBoundingClientRect(), left = box.left + nm.getBoundingClientRect().width;
      if (r.left < left) sc.scrollLeft -= left - r.left; else if (r.right > box.right) sc.scrollLeft += r.right - box.right;
    }
    JUMP = false; PLX = sc.scrollLeft;
    sc.addEventListener('scroll', () => { PLX = sc.scrollLeft; }, { passive: true });
  }
  if (root.__lgPl) return;
  root.__lgPl = 1;
  const here = () => document.body.dataset.page === 'team' && document.body.dataset.sub === 'players';
  root.addEventListener('click', e => {
    if (!here()) return;
    let b;
    if ((b = e.target.closest('[data-plsort]'))) { setSort(b.dataset.plsort); PL.n = PAGE; JUMP = true; redraw(); return; }
    if ((b = e.target.closest('[data-plrange]'))) { PL.range = b.dataset.plrange; PL.n = PAGE; redraw(); return; }
    if ((b = e.target.closest('[data-pl90]'))) { setPer90(b.dataset.pl90 === 'p90'); PL.n = PAGE; redraw(); return; }
    if ((b = e.target.closest('[data-plpos]'))) { PL.pos = b.dataset.plpos; PL.n = PAGE; redraw(); return; }
    if ((b = e.target.closest('[data-plav]'))) { PL.avail = b.dataset.plav; PL.n = PAGE; redraw(); return; }
    if (e.target.closest('[data-plmore]')) { PL.n += PAGE; redraw(); }
  });
  /* the search box: the list follows each letter; a redraw keeps the box focused with the caret at the end */
  root.addEventListener('input', e => { if (!here() || e.target.id !== 'tm-plq') return; PL.q = e.target.value; PL.n = PAGE; PL.focus = true; window.MW.render({ keepScroll: true }); });
  root.addEventListener('focusout', e => { if (e.target.id !== 'tm-plq') return; const t = e.target; queueMicrotask(() => { if (t.isConnected) PL.focus = false; }); });
  root.addEventListener('change', e => {
    if (!here()) return;
    const s = e.target;
    if (s.matches('[data-plclub]')) PL.club = s.value;
    else if (s.matches('[data-plmin]')) PL.min = +s.value || 0;
    else return;
    PL.n = PAGE; redraw();
  });
}
