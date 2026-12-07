/* Stats: the fourth tab. Wave 8 (6 Dec 2026, Parker: "I would have to go through eight different pages to see who's
   earned the most points for goals and assists and cards ... people want to see how they stack up against others"):
   league-first, like the ESPN app's Stat Leaders. One page, #/stats, with no manager picker and nothing saved: you are
   UI.you(). Your line, then four groups under underline tabs (Results, Positions, Scoring, Decisions), each a few leader
   cards that open the stat's sheet (src/sheets/stat.js). The group on show is this visit's (module memory, never
   stored), so a refresh keeps it and a new visit opens on Results. Every old Stats address (#/stats/overview, results,
   points, lineups, moves, home, luck, finishing) lands on #/stats: the page has no sub-pages (main.js parse). The
   numbers are src/data/insights.js leaders(); the catalogue ./stats/board.js; the screens ./stats/views.js. */
import * as UI from '../ui.js';
import * as K from '../kit.js';
import * as I from '../data/insights.js';
import * as V from './stats/views.js';
import { GROUPS } from './stats/board.js';

const ST = { group: GROUPS[0].id };
export const group = () => ST.group;
export function show(root, id) {
  if (!GROUPS.some(g => g.id === id)) return;
  ST.group = id;
  root.querySelectorAll('[data-sx-tab]').forEach(b => { const on = b.getAttribute('data-sx-tab') === id; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
  root.querySelectorAll('[data-sx-grp]').forEach(p => { p.hidden = p.getAttribute('data-sx-grp') !== id; });
}

export default {
  title: 'Stats',
  subs: [],
  render() {
    let body;
    try { body = I.finishedGws().length ? V.landing(ST.group) : V.empty(); }
    catch (e) { console.error(e); body = '<div class="err">Something went wrong drawing these stats. ' + UI.esc(e.message) + '</div>'; }
    return '<div class="sx">' + K.appBar({ title: 'Stats' }) + body + '<div class="sx-end"></div></div>';
  },
  mount(root) {
    const sx = root.querySelector('.sx'); if (!sx) return;
    sx.addEventListener('click', e => { const b = e.target.closest('[data-sx-tab]'); if (b) show(sx, b.getAttribute('data-sx-tab')); });
  },
};
