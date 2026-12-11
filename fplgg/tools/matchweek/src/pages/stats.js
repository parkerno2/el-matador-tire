/* Stats: the fourth tab. Wave 8 (6 Dec 2026, Parker: "I would have to go through eight different pages to see who's
   earned the most points for goals and assists and cards ... people want to see how they stack up against others"):
   league-first, like the ESPN app's Stat Leaders, with no manager picker: you are UI.you(). Your line, then four groups
   under underline tabs (Results, Positions, Scoring, Decisions), each a few leader cards that open the stat's sheet
   (src/sheets/stat.js). The numbers are src/data/insights.js leaders(); the catalogue ./stats/board.js; the screens
   ./stats/views.js.

   Wave 15 (10 Dec 2026; the hands-on review: "Stats sub-tabs are not in the address, so they cannot be linked or
   reached with back (League's are)"): each group has its address, #/stats/<group> (board.js GROUPS: results,
   positions, scoring, decisions), the way League's tabs have theirs. The router (src/main.js parse) names the group on
   show, so a link opens its tab, the lit tab is the address's, Back and Forward walk the tabs, and plain #/stats opens
   the tab this phone last had open, or Results (the router's remembered sub-page, kept with every other page's; this
   module stores nothing). The plain address settles on its tab's in place (settle, main.js render), so Back from the
   next tab returns to the one before it. A tab's tap sets the address (openGroup) and the router draws the group; a stat
   sheet keeps its own history entry over the same address, so closing it leaves the tab it was opened from.
   The addresses of the views that went in wave 8 land on the group that holds their numbers now (ALIAS): the Overview
   and its prototype on Results, Luck on Results, Points and Finishing on Scoring, Lineups and Moves on Decisions. */
import * as UI from '../ui.js';
import * as K from '../kit.js';
import * as I from '../data/insights.js';
import * as V from './stats/views.js';
import { GROUPS } from './stats/board.js';

const SUBS = GROUPS.map(g => ({ id: g.id, label: g.label }));
export const ALIAS = { overview: 'results', home: 'results', luck: 'results', points: 'scoring', finishing: 'scoring', lineups: 'decisions', moves: 'decisions' };
export const href = id => '#/stats/' + id;
/* a tab's tap: the group's address, once (the lit tab's own tap adds no history entry); false for a group that is none */
export function openGroup(id) {
  if (!GROUPS.some(g => g.id === id)) return false;
  if (location.hash !== href(id)) location.hash = href(id);
  return true;
}

export default {
  title: 'Stats',
  subs: SUBS,
  alias: ALIAS,
  settle: true,
  render(sub) {
    const group = GROUPS.some(g => g.id === sub) ? sub : GROUPS[0].id;
    let body;
    try { body = I.finishedGws().length ? V.landing(group) : V.empty(); }
    catch (e) { console.error(e); body = '<div class="err">Something went wrong drawing these stats. ' + UI.esc(e.message) + '</div>'; }
    return '<div class="sx">' + K.appBar({ title: 'Stats' }) + body + '<div class="sx-end"></div></div>';
  },
  mount(root) {
    const sx = root.querySelector('.sx'); if (!sx) return;
    sx.addEventListener('click', e => { const b = e.target.closest('[data-sx-tab]'); if (b) openGroup(b.getAttribute('data-sx-tab')); });
  },
};
