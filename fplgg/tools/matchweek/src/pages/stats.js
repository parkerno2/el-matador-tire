/* Stats: the fourth tab (5 Dec 2026, in the Feed's place on the bottom bar). Wave 6 (the second review's lane, Parker's
   call that evening): why each manager is where he is, for any manager, as five views on one sticky pill row
   (Overview, Results, Points, Lineups, Moves) with the manager picker over them; switching the view keeps the manager.
   It took in League > Stats, the manager sheet's Season tab and My team's season so far. The numbers are
   src/data/insights.js; the views are ./stats/views.js. The picked manager is this phone's convenience (localStorage
   emt-ix), never shared; the manager sheet's Stats row picks its manager before it opens the tab (pick()). The
   prototype's addresses still land: #/stats/home on Overview, #/stats/luck on Results, #/stats/finishing on Points. */
import * as UI from '../ui.js';
import * as K from '../kit.js';
import * as V from './stats/views.js';

const KEY = 'emt-ix';
const ST = { team: null };
try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j && j.team) ST.team = j.team; if (j && j.lens) V.LUCK.view = j.lens; } catch (e) { }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ team: ST.team, lens: V.LUCK.view })); } catch (e) { } };
/* the manager on show: the one picked here, else you, else the top of the table */
export function picked() {
  if (ST.team && TEAMS[ST.team]) return ST.team;
  const me = UI.you(); if (me && TEAMS[me]) return me;
  return V.order()[0] || Object.keys(TEAMS)[0];
}
/* pick a manager from elsewhere (the manager sheet's Stats row) before the tab opens */
export function pick(team) { if (!TEAMS[team]) return; ST.team = team; V.MOVES.all = false; V.PTS.all = false; save(); }
const VIEWS = { overview: V.overview, results: V.results, points: V.points, lineups: V.lineups, moves: V.moves };

export default {
  title: 'Stats',
  subs: V.SUBS.map(s => ({ id: s.id, label: s.title })),
  alias: { home: 'overview', luck: 'results', finishing: 'points' },
  render(sub) {
    const s = VIEWS[sub] ? sub : 'overview', sel = picked();
    let body;
    try { body = VIEWS[s](sel); }
    catch (e) { console.error(e); body = '<div class="err">Something went wrong drawing these stats. ' + UI.esc(e.message) + '</div>'; }
    return '<div class="ix ix-' + s + '">' + K.appBar({ title: 'Stats' })
      + UI.pills(V.SUBS.map(x => ({ label: x.title, href: '#/stats/' + x.id, on: x.id === s })))
      + V.picker(sel) + body + '<div class="ix-end"></div></div>';
  },
  mount(root) {
    UI.showOn(root);
    const ix = root.querySelector('.ix'); if (!ix) return;
    ix.addEventListener('click', e => {
      const t = e.target.closest('[data-ix-team]');
      if (t) { const team = t.getAttribute('data-ix-team'); if (!TEAMS[team]) return; const top = !t.closest('.ix-pk'); pick(team); window.MW.render({ keepScroll: !top }); if (top) scrollTo(0, 0); return; }
      const l = e.target.closest('[data-ix-lens]');
      if (l) { V.LUCK.view = l.getAttribute('data-ix-lens'); save(); window.MW.render({ keepScroll: true }); return; }
      const m = e.target.closest('[data-ix-more]');
      if (m) { const k = m.getAttribute('data-ix-more'); if (k === 'pts') V.PTS.all = !V.PTS.all; else V.MOVES.all = !V.MOVES.all; window.MW.render({ keepScroll: true }); }
    });
  },
};
