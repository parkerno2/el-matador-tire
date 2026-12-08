/* League › All-time (Parker's Q5, 10 Oct 2026): every manager who has played a season, one table sortable by its main
   columns, the all-time records under it. Numbers from src/alltime.js (the history files plus this season's finished
   matches); this season's new managers are in with their one season. */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';   /* the bounded box and the crest lane (wave 11) */
import { allTime, nameOf, f1, f2, thisSeason } from '../../alltime.js';
import { tap } from './overview.js';

const esc = UI.esc;
const KEY = UI.lsKey('emt-lg-at');
/* wave 11 (the audit: "PTS / A / GAME" took three lines, the name column 58 px at 360): the games played moved to
   the line under the name ("2 seasons · 52 played"), so every head fits its column, Pts a game on two lines by
   design */
export const COLS = [
  { id: 'w', label: 'W-D-L', v: r => r.W },
  { id: 'pts', label: 'Pts', v: r => r.Pts },
  { id: 'ppm', label: 'Pts a game', two: ['Pts', 'a game'], v: r => r.ppm },   /* "PPM" stopped a new member (the first-impression pass, 7 Dec 2026); two lines by design (wave 11: it took three) */
  { id: 'avg', label: 'Avg', v: r => r.avg },
];
const S = { sort: 'pts', dir: -1 };
try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j && COLS.some(c => c.id === j.sort)) { S.sort = j.sort; S.dir = j.dir === 1 ? 1 : -1; } } catch (e) { }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
export const sortState = () => ({ sort: S.sort, dir: S.dir });
export function setSort(id) {
  if (!COLS.some(c => c.id === id)) return;
  if (S.sort === id) S.dir = -S.dir; else { S.sort = id; S.dir = -1; }
  save();
}
/* the rows in the chosen order: the column, then league points, then points per match, then the code */
export function sortedRows(rows, sort, dir) {
  const col = COLS.find(c => c.id === sort) || COLS[2];
  return rows.slice().sort((p, q) => dir * (col.v(p) - col.v(q)) || q.Pts - p.Pts || q.ppm - p.ppm || p.code.localeCompare(q.code));
}
/* a manager's crest: his current team's, else his code in a circle */
export function mark(m, px) {
  return m.team ? UI.crest(m.team, px) : '<span class="at-code" style="width:' + px + 'px;height:' + px + 'px"><em>' + esc(m.code) + '</em></span>';
}
const seasonsWord = n => n + (n === 1 ? ' season' : ' seasons');
const titlesWord = n => n + (n === 1 ? ' title' : ' titles');
const when = (s, g) => s + ' GW' + g;

/* wave 11: the table is a bounded box with the crest lane on every row (his current team's; a past manager has none);
   the heads fit their columns (Pts a game on two lines by design, every other head on one), the sorted column white */
export function tableBlock() {
  const A = allTime(), rows = sortedRows(A.rows, S.sort, S.dir), me = UI.you();
  const th = COLS.map(c => '<button type="button" data-sort="' + c.id + '"' + (c.id === S.sort ? ' class="on" aria-sort="' + (S.dir < 0 ? 'descending' : 'ascending') + '"' : '') + (c.two ? ' aria-label="' + esc(c.label) + '"' : '') + '>' + (c.two ? c.two.map(x => '<span>' + esc(x) + '</span>').join('') : esc(c.label)) + '</button>').join('');
  let h = '<div class="at-th"><span>#</span><span></span><span>Manager</span>' + th + '</div>';
  rows.forEach((r, i) => {
    const you = r.team && r.team === me, name = nameOf(r.code);
    const lab = (i + 1) + ', ' + name + (you ? ' (you)' : '') + (r.team ? ', ' + r.team : '') + ', ' + r.P + ' played, ' + r.W + ' won ' + r.D + ' drawn ' + r.L + ' lost, ' + r.Pts + ' points, ' + f2(r.ppm) + ' a match, ' + f1(r.avg) + ' a gameweek';
    /* the team is the crest and its lane, your row white, a title a trophy beside the name (one per title), so the lines stay whole at 360 px */
    const tt = r.titles ? '<i class="tt" role="img" aria-label="' + titlesWord(r.titles) + '">' + UI.icon('league', 12, 'currentColor', 2.2).repeat(r.titles) + '</i>' : '';
    h += '<div class="at-tr k-lane' + (you ? ' you' : '') + '"' + (r.team ? K.tab(r.team) + tap(r.team, lab) : ' aria-label="' + esc(lab) + '"') + '>'
      + '<span class="pos t-sfig">' + (i + 1) + '</span>' + mark(r, 28)
      + '<span class="nm"><span class="l1"><b class="t-lab">' + esc(name) + '</b>' + tt + '</span><span class="l2 t-meta">' + esc(seasonsWord(r.played)) + ' · <span class="n">' + r.P + '</span> played</span></span>'
      + '<span class="t-cell v rec' + (S.sort === 'w' ? ' on' : '') + '">' + r.W + '-' + r.D + '-' + r.L + '</span>'
      + '<b class="t-cell v pts' + (S.sort === 'pts' ? ' on' : '') + '">' + r.Pts + '</b>'
      + '<span class="t-cell v' + (S.sort === 'ppm' ? ' on' : '') + '">' + f2(r.ppm) + '</span>'
      + '<span class="t-cell v' + (S.sort === 'avg' ? ' on' : '') + '">' + f1(r.avg) + '</span>'
      + '</div>';
  });
  return h;
}
/* the all-time records (wave 11: a bounded box, a row a record on the kit's zones): the record, its figure on the
   name's baseline, a line per holder under it with where (a shared record names every holder, the newest first;
   Parker, 6 Dec 2026: joint highest ever); one holder's record in his crest lane */
export function recordsBlock() {
  const A = allTime(), R = A.records;
  if (!R.hi) return '';
  const who = code => { const m = A.managers[code]; return '<span class="w">' + mark(m, 16) + '<span>' + esc(nameOf(code)) + '</span></span>'; };
  const row = (lab, rec, v, sub) => { const all = rec.all || [{ code: rec.code, v: rec.v }], m = all.length === 1 ? A.managers[all[0].code] : null;
    return K.boxRow({ team: m && m.team ? m.team : null, cls: 'at-rec' + (all.length > 1 ? ' joint' : ''), name: all.length > 1 ? 'Joint ' + lab.toLowerCase() : lab,
      sub: all.map(h => '<span class="at-hold">' + who(h.code) + '<span class="sub">' + esc(sub(h.v)) + '</span></span>').join(''), fig: String(v(all[0].v)) }); };
  let h = row('Highest score', R.hi, v => v.v, v => when(v.season, v.gw) + ' v ' + nameOf(v.opp));
  if (R.bigWin) h += row('Biggest win', R.bigWin, v => v.my + '-' + v.their, v => 'by ' + v.m + ', ' + when(v.season, v.gw) + ' v ' + nameOf(v.opp));
  if (R.winRun) h += row('Longest winning run', R.winRun, v => v.n, v => when(v.from.season, v.from.gw) + ' to ' + when(v.to.season, v.to.gw));
  if (R.lossRun) h += row('Longest losing run', R.lossRun, v => v.n, v => when(v.from.season, v.from.gw) + ' to ' + when(v.to.season, v.to.gw));
  return h;
}
export function alltimePage() {
  const A = allTime();
  if (!A.rows.length) return K.box({ title: 'All-time', body: UI.empty('No seasons yet', 'The all-time table starts with the first finished gameweek.') });
  const past = A.seasons.filter(s => !s.current).map(s => s.season), cur = thisSeason();
  const aside = past.length ? past.join(', ') + ' and ' + cur + ' so far' : cur + ' so far';
  return K.box({ title: 'All-time table', aside: esc(aside), body: tableBlock(), hero: true, cls: 'at-tbl', id: 'at-tbl', label: 'All-time table' })
    + (A.records.hi ? K.box({ title: 'Records', body: recordsBlock(), foot: 'Finished gameweeks only.', cls: 'at-recs', id: 'at-recs' }) : '');
}
export function mountAlltime(root) {
  if (root.__lgAt) return;
  root.__lgAt = 1;
  root.addEventListener('click', e => {
    if (document.body.dataset.page !== 'league' || document.body.dataset.sub !== 'alltime') return;
    const b = e.target.closest('[data-sort]'); if (!b) return;
    e.preventDefault(); setSort(b.dataset.sort); window.MW.render({ keepScroll: true });
  });
}
