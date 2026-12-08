/* League › Results: scores by gameweek, every gameweek's four results with that week's recap and past Gameweek Show on
   its card where they exist (wave 6, 5 Dec 2026: the Feed went; the articles and the shows stay, on their gameweek),
   season records. Managers by first name (one name per person). */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';   /* the bounded box and the crest lane (wave 11) */
import { table, grid, resultGws, scoreOf, records } from './data.js';
import { tap } from './overview.js';
import { allArticles } from '../../feed/articles.js';   /* the recaps (the sheet's and the built-in pages) */
import { shows, showsWanted } from '../../feed/facts.js';   /* the voiced Gameweek Shows */
import { open as openShow } from '../../feed/showplay.js';

const esc = UI.esc;
const OPEN = new Set();       // which gameweeks are expanded (kept across refreshes)
let TOUCHED = false;          // once the viewer opens or closes one, their choice wins over the default
let GRIDX = null;             // the grid's horizontal scroll, kept across refreshes

const RES = { w: 'Won', d: 'Drew', l: 'Lost' };
/* the manager's first name (one name per person in a list) */
const nm2 = t => '<span class="t">' + esc(UI.first(t)) + '</span>';

function gridCard() {
  const G = grid(), rows = table(), me = UI.you();
  if (!G.gws.length) return '';
  const head = '<tr><th class="tm" scope="col">Team</th>' + G.gws.map(({ g, live, prov }) => '<th scope="col" class="' + (live ? (prov ? 'pv' : 'lv') : '') + '">' + (live ? '<em>' + (prov ? 'FT' : 'LIVE') + '</em>' : '') + 'GW' + g + '</th>').join('') + '<th scope="col" class="pf">PF</th><th scope="col" class="pf pa">PA</th></tr>';
  const body = rows.map(r => {
    const t = r.team;
    const tds = G.gws.map(({ g, live, prov }) => {
      const c = G.cell[t + '|' + g];
      if (!c) return '<td><span class="c none">-</span></td>';
      const hi = !live && c.p === G.top[g], lo = !live && c.p === G.bot[g];
      const showRes = !live || prov;
      const lab = 'GW' + g + ': ' + c.p + ' against ' + c.opp + ' ' + c.op + (showRes ? ', ' + RES[c.r].toLowerCase() : ', live') + (hi ? ', top score of the week' : lo ? ', lowest score of the week' : '');
      return '<td aria-label="' + esc(lab) + '"><span class="c ' + (showRes ? c.r : 'lv') + (hi ? ' hi' : '') + (lo ? ' lo' : '') + '"><b class="n">' + c.p + '</b>' + (showRes ? '<i>' + c.r.toUpperCase() + '</i>' : '') + '</span></td>';
    }).join('');
    /* the crest lane on the sticky name cell (a shadow, so the cell stays sticky) */
    return '<tr class="' + (t === me ? 'you' : '') + '"><th scope="row" class="tm"' + (K.lane(t) ? ' style="--mc:' + K.lane(t) + '"' : '') + tap(t, t + ', open the team') + '>' + UI.crest(t, 18) + '<span>' + esc(UI.first(t)) + '</span></th>' + tds + '<td class="pf n">' + r.pf + '</td><td class="pf pa n">' + r.pa + '</td></tr>';
  }).join('');
  return K.box({ title: 'Scores by gameweek', aside: '<span class="n">' + G.gws.filter(x => !x.live).length + '</span> played', cls: 'lg-grid', id: 'lg-grid',
    body: '<div class="sc" tabindex="0" role="region" aria-label="Scores by gameweek, scrolls sideways"><table><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>',
    foot: '<span class="lg-legend"><span><i class="fm w">W</i>won</span><span><i class="fm d">D</i>drew</span><span><i class="fm l">L</i>lost</span><span><i class="rg hi"></i>week’s top</span><span><i class="rg lo"></i>week’s lowest</span></span>' });
}

/* every gameweek's results (wave 11: one bounded box, a row a gameweek, the latest open): the four results of a week,
   each side in its crest lane at the row's edge, the winner's score bold and the loser's regular, a derby's name under
   its result */
function gwCards() {
  const gws = resultGws().slice().reverse(), me = UI.you(), G = grid();
  if (!gws.length) return '';
  if (!TOUCHED) { OPEN.clear(); OPEN.add(gws[0].g); }
  const curRows = D.fx.filter(f => num(f.GW) === D.gw);
  const body = gws.map(({ g, live, prov }) => {
    const fs = D.fx.filter(f => num(f.GW) === g);
    const dl = gwDeadline(g);
    let top = '';
    if (!live && G.top[g] != null) {
      const who = Object.keys(TEAMS).filter(t => (G.cell[t + '|' + g] || {}).p === G.top[g]);
      top = 'Top score <span class="n">' + G.top[g] + '</span> · ' + esc(who.map(UI.first).join(', '));
    } else top = prov ? 'Full time, provisional' : 'Live now';
    const rows = fs.map(f => {
      const s = scoreOf(f), hw = s.h > s.a, aw = s.a > s.h, nm = derbyName(f.Home, f.Away);
      const done = s.done || prov;
      const side = (t, win, cls) => '<span class="side ' + cls + (done && win ? ' win' : done && !(hw || aw) ? ' draw' : done ? ' lose' : '') + (t === me ? ' me' : '') + '"' + tap(t, t) + '>'
        + (cls === 'h' ? UI.crest(t, 24) + nm2(t) : nm2(t) + UI.crest(t, 24)) + '</span>';
      const idx = num(f.GW) === D.gw ? curRows.indexOf(f) : -1;
      const sc = '<span class="sc' + (live && !prov ? ' lv' : '') + '"' + (idx >= 0 ? ' data-go="#/matchday/matchup/' + idx + '" role="button" tabindex="0" aria-label="Open the matchup"' : '') + '>'
        + '<b class="n' + (done && aw ? ' dim' : '') + '">' + s.h + '</b><i>-</i><b class="n' + (done && hw ? ' dim' : '') + '">' + s.a + '</b>'
        + '</span>';
      const ln = [K.lane(f.Home), K.lane(f.Away)];
      return '<div class="lg-rp' + (nm ? ' dby' : '') + '"' + (ln[0] || ln[1] ? ' style="' + (ln[0] ? '--mcL:' + ln[0] + ';' : '') + (ln[1] ? '--mcR:' + ln[1] + ';' : '') + '"' : '') + '><div class="lg-res">' + side(f.Home, hw, 'h') + sc + side(f.Away, aw, 'a') + '</div>' + (nm ? '<div class="lg-dn">' + esc(nm) + '</div>' : '') + '</div>';
    }).join('') + extras(g, live);
    return '<details class="lg-gw" data-gw="' + g + '"' + (OPEN.has(g) ? ' open' : '') + '><summary><span class="g"><b class="t-lab">Gameweek ' + g + '</b><span class="t-meta">' + (dl ? esc(UI.day(dl)) + ' · ' : '') + top + '</span></span>'
      + (live ? '<span class="chip lg-tag ' + (prov ? 'prov' : 'live') + '">' + (prov ? 'Provisional' : '<i></i>Live') + '</span>' : '') + UI.icon('chev', 16, 'var(--tx3)', 2.4) + '</summary>'
      + '<div class="body">' + rows + '</div></details>';
  }).join('');
  return K.box({ title: 'Results', aside: '<span class="n">' + gws.filter(x => !x.live).length + '</span> played', body, cls: 'lg-gws', id: 'lg-gws' });
}

/* a gameweek's recap and its past Show, where they exist: one row each under the four results */
function extras(g, live) {
  let arts = [], sh = null;
  try { arts = allArticles().filter(a => a.gw === g && a.kind === 'Recap'); } catch (e) { }
  try { sh = live ? null : shows().find(x => x.gw === g) || null; } catch (e) { }
  const rows = arts.slice(0, 1).map(a => '<a class="lg-ex" href="' + esc(a.href) + '"><span class="t-sec">Recap</span><b class="t-lab">' + esc(a.title || 'Gameweek ' + g + ' recap') + '</b>' + UI.icon('chev', 14, 'currentColor', 2.4) + '</a>');
  if (sh && sh.j && Array.isArray(sh.j.chapters)) rows.push('<button type="button" class="lg-ex" data-lg-show="' + g + '"><span class="t-sec">Show</span><b class="t-lab">The Gameweek ' + g + ' Show</b>' + UI.icon('play', 14, 'currentColor') + '</button>');
  return rows.length ? '<div class="lg-exs">' + rows.join('') + '</div>' : '';
}

/* the season's records (wave 11: a bounded box, a row a record on the kit's zones): the record's name, its figure on
   the name's baseline, a line per holder under it (three at most, then how many more); the crest lane in the holder's
   colour when one manager holds it */
function recordTiles() {
  const R = records();
  if (!R.hi) return '';
  const who = (list, fmt) => {
    const by = {}; list.forEach(x => { (by[x.t] = by[x.t] || []).push(x); });
    const ks = Object.keys(by);
    return { one: ks.length === 1 ? ks[0] : null, html: ks.slice(0, 3).map(t => '<span class="lg-hw">' + UI.crest(t, 16) + '<span>' + esc(UI.first(t)) + ' · ' + by[t].map(fmt).join(', ') + '</span></span>').join('') + (ks.length > 3 ? '<span class="lg-hw more">and ' + (ks.length - 3) + ' more</span>' : '') };
  };
  const row = (lab, fig, w) => K.boxRow({ team: w.one, cls: 'lg-rec', name: lab, sub: w.html, fig });
  const vs = x => '<span class="n">' + x.s + '-' + x.os + '</span> v ' + esc(UI.first(x.o)) + ', GW' + x.g;
  return K.box({ title: 'Season records', cls: 'lg-recs', id: 'lg-recs', foot: 'Finished gameweeks only.', body:
    row('Highest score', String(R.hi.v), who(R.hi.who, x => 'GW' + x.g))
    + row('Lowest score', String(R.lo.v), who(R.lo.who, x => 'GW' + x.g))
    + (R.big ? row('Biggest win', '+' + R.big.v, who(R.big.who, vs)) : '')
    + (R.close ? row('Closest win', '+' + R.close.v, who(R.close.who, vs)) : '') });
}

export function results() {
  if (!resultGws().length) return K.box({ title: 'Results', body: UI.empty('No results yet', 'Scores land here once gameweek 1 kicks off.') });
  return gwCards() + recordTiles();
}
/* every manager's score each gameweek: on the MOTM tab since 6 Dec 2026 */
export function scoresGrid() { return resultGws().length ? gridCard() : ''; }

export function mountResults(root) {
  try { showsWanted(); } catch (e) { }
  if (!root.__lgShow) {
    root.__lgShow = 1;
    root.addEventListener('click', e => { const b = e.target.closest('[data-lg-show]'); if (!b) return; e.preventDefault(); try { openShow(+b.getAttribute('data-lg-show')); } catch (er) { console.error(er); } });
  }
  const sc = root.querySelector('.lg-grid .sc');
  if (sc) {
    /* the grid opens on the latest gameweeks with a whole column against the team names, never a sliver of one
       (11 Oct 2026: the half-hidden cells showed stray W and L letters beside the names): the last column gets just
       enough room after it that the far end lines a column up with the names, so the latest weeks, PF and PA all show
       whole */
    const align = () => {
      if (!sc.isConnected) return;
      const tm = sc.querySelector('tbody .tm'), lasts = sc.querySelectorAll('tr > :last-child');
      if (!tm) return;
      lasts.forEach(c => { c.style.paddingRight = ''; });
      const keep = GRIDX;
      sc.scrollLeft = sc.scrollWidth;
      const edge = tm.getBoundingClientRect().right, tds = [...tm.parentNode.querySelectorAll('td')];
      /* a column's minimum width can swallow part of the added room, so measure again until nothing is cut */
      for (let i = 0; i < 4; i++) {
        sc.scrollLeft = sc.scrollWidth;
        const cut = tds.find(td => { const r = td.getBoundingClientRect(); return r.left < edge - 1 && r.right > edge + 1; });
        if (!cut) break;
        const add = Math.ceil(cut.getBoundingClientRect().right - edge);
        lasts.forEach(c => { c.style.paddingRight = (parseFloat(getComputedStyle(c).paddingRight) + add) + 'px'; });
      }
      sc.scrollLeft = keep == null ? sc.scrollWidth : keep;
    };
    /* measured now, on the next frame and once the fonts are in (the names' width moves the edge) */
    align(); requestAnimationFrame(align);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(align);
    /* a position at the far end means "follow the latest weeks", not a fixed offset */
    sc.addEventListener('scroll', () => { GRIDX = sc.scrollLeft >= sc.scrollWidth - sc.clientWidth - 2 ? null : sc.scrollLeft; }, { passive: true });
  }
  root.querySelectorAll('details.lg-gw').forEach(d => {
    d.addEventListener('toggle', () => { const g = +d.dataset.gw; if (d.open) OPEN.add(g); else OPEN.delete(g); });
    const s = d.querySelector('summary'); s && s.addEventListener('click', () => { TOUCHED = true; });
  });
}
