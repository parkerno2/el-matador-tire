/* My team · Fixtures: your next four league matchups, then your players' clubs over the next five gameweeks.
   The first-impression pass (7 Dec 2026): a new member opened Fixtures for his next opponents and met the club grid,
   with the matchups below it; so the matchups come first and the grid says it is the clubs' ("Club fixtures").
   Wave 11: two bounded boxes; the matchups are the kit's rows with each opponent's crest tab and the kit's win bar. */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';
import { esc, memo, fdK, f1, dayDate } from './bits.js';

export const FIX = { sort: 'players' };
try { const v = localStorage.getItem('emt-tm-fsort'); if (v === 'players' || v === 'easy') FIX.sort = v; } catch (e) { }

function gwsAhead() {
  const max = Math.max(...(D.cf || []).map(x => num(x.GW)), 0) || 38;
  const g0 = D.dlPassed ? D.gw + 1 : D.gw;
  const out = []; for (let g = g0; g <= Math.min(max, g0 + 4); g++) out.push(g);
  return out;
}
function grid(team) {
  const gws = gwsAhead();
  if (!gws.length) return UI.empty('No fixtures left', 'The season’s fixture list is complete.');
  const xi = new Set(xiOf(team).map(p => p.Code));
  const sq = squadOf(team);
  const clubs = [...new Set(sq.map(p => p.Club))].map(c => {
    const ps = sq.filter(p => p.Club === c).sort((a, b) => (xi.has(b.Code) ? 1 : 0) - (xi.has(a.Code) ? 1 : 0));
    const cells = gws.map(g => (D.cf || []).filter(x => num(x.GW) === g && (x.Home === c || x.Away === c)));
    const diff = cells.reduce((s, fs) => s + (fs.length ? fs.reduce((t, f) => t + fdrOf(c, f), 0) / fs.length - (fs.length - 1) * 1.5 : 4.5), 0);
    return { c, ps, cells, diff, nXi: ps.filter(p => xi.has(p.Code)).length };
  });
  clubs.sort(FIX.sort === 'easy' ? (a, b) => a.diff - b.diff || b.ps.length - a.ps.length : (a, b) => b.nXi - a.nXi || b.ps.length - a.ps.length || a.diff - b.diff);
  const cell = (c, fs) => {
    if (!fs.length) return '<span class="tm-gc blank" title="No fixture">-</span>';
    return '<span class="tm-gc' + (fs.length > 1 ? ' dbl' : '') + '">' + fs.map(f => {
      const h = f.Home === c, o = h ? f.Away : f.Home, n = fdrOf(c, f);
      return '<span class="tm-fd fd-' + fdK(n) + '" title="' + esc(clubName(o)) + ' (' + (h ? 'H' : 'A') + '), ' + FDRLAB[n].toLowerCase() + '"><b>' + esc(o) + '</b><i>' + (h ? 'H' : 'A') + '</i></span>';
    }).join('') + '</span>';
  };
  return '<div class="tm-gbody" style="--cols:' + gws.length + '">'
    + '<div class="tm-gr tm-gh"><span></span>' + gws.map(g => '<span class="n">GW' + g + '</span>').join('') + '</div>'
    + clubs.map(r => '<div class="tm-gr"><span class="tm-gcl"><b>' + esc(r.c) + '</b><span class="sub">' + r.ps.map(p => '<span' + (xi.has(p.Code) ? '' : ' class="bn"') + '>' + esc(p.Player) + '</span>').join(', ') + '</span></span>' + r.cells.map(fs => cell(r.c, fs)).join('') + '</div>').join('')
    + '<div class="tm-leg">' + [['e', 'Easy'], ['n', 'Medium'], ['h', 'Hard'], ['x', 'Very hard']].map(([k, l]) => '<span><i class="fd-' + k + '"></i>' + l + '</span>').join('') + '<span class="tm-legn">Grey names are on your bench</span></div>'
    + '</div>';
}

function matchups(team) {
  return memo('next4|' + team, () => (D.fx || []).filter(f => num(f.GW) > D.gw && (f.Home === team || f.Away === team) && !fin(f.Finished))
    .sort((a, b) => num(a.GW) - num(b.GW)).slice(0, 4).map(f => {
      const home = f.Home === team, opp = home ? f.Away : f.Home, w = hpWin(f);
      const pc = w && isFinite(w.h) ? mpxWinPct(w) : null;
      return { f, g: num(f.GW), home, opp, nm: derbyName(f.Home, f.Away), w, me: pc ? (home ? pc.h : pc.a) : null, d: pc ? pc.d : null, them: pc ? (home ? pc.a : pc.h) : null, muMe: w ? (home ? w.muH : w.muA) : null, muThem: w ? (home ? w.muA : w.muH) : null };
    }));
}
/* each matchup a row of the kit's box (wave 11): the opponent's crest tab, the gameweek and his crest, "at Dec" over the
   date and the derby's name (each a line of its own, so neither breaks mid-name), your win chance as the row's figure
   (white when you lead, grey when you trail: design D); under them the kit's win bar (you white v them) with the
   projected score at its end */
function matchupsBlock(team) {
  const rows = matchups(team);
  if (!rows.length) return K.box({ title: 'Your next four matchups', body: '<div class="k-box-p">' + UI.empty('No league matchups left', 'That’s the season. The final table is on League.') + '</div>' });
  return K.box({
    title: 'Your next four matchups', aside: 'win chance', cls: 'tm-nm',
    body: rows.map(r => {
      const dl = gwDeadline(r.g), win = r.me !== null ? { l: r.me, d: r.d, r: r.them } : null;
      return '<button type="button" class="k-row k-lane tm-nmr"' + K.tab(r.opp) + ' data-open="manager:' + esc(r.opp) + '" aria-label="' + esc('Gameweek ' + r.g + ', ' + (r.home ? 'v ' : 'at ') + UI.first(r.opp) + (win ? ', win chance ' + r.me + '%' : '') + (r.muMe !== null ? ', projected ' + f1(r.muMe) + ' to ' + f1(r.muThem) : '')) + '">'
        + '<span class="k-row-l"><span class="t-sfig tm-nmg">GW' + r.g + '</span>' + UI.crest(r.opp, 28) + '</span>'
        + '<span class="k-row-i"><b class="t-lab">' + (r.home ? 'v ' : 'at ') + esc(UI.first(r.opp)) + '</b>' + (dl ? '<span class="t-meta">' + esc(dayDate(dl)) + '</span>' : '') + (r.nm ? '<span class="t-meta">' + esc(r.nm) + '</span>' : '') + '</span>'
        + '<span class="k-row-f"><b class="t-fig' + (win && r.me < r.them ? ' lo' : '') + '">' + (r.me !== null ? r.me + '%' : '-') + '</b></span>'
        + (win || r.muMe !== null ? '<span class="tm-nmx">' + (win ? K.winBar(win, { mine: true }) : '<span></span>') + (r.muMe !== null ? '<span class="t-meta">proj <b>' + f1(r.muMe) + '-' + f1(r.muThem) + '</b></span>' : '') + '</span>' : '')
        + '</button>';
    }).join(''),
  });
}

export function fixturesPage(team) {
  const seg = '<div class="tm-ctl">' + K.seg([{ id: 'players', label: 'Most starters', on: FIX.sort === 'players' }, { id: 'easy', label: 'Easiest run', on: FIX.sort === 'easy' }], { attr: 'fsort', label: 'Sort clubs' }) + '</div>';
  return matchupsBlock(team) + K.box({ title: 'Club fixtures, next five', aside: 'FPL difficulty', cls: 'tm-grid', body: seg + grid(team) });
}
