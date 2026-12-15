/* ucl/live.js: the 2026/27 season of the club draft (wave 17, 15 Dec 2026). Phase 2 holds an empty season, so the page
   has its states before the draft; the data layer (ESPN and Polymarket read in the browser, cached and refreshed)
   arrives with phase 4. The season's dates are the engine's config (ucl/engine.js SEASON). Nothing runs when this
   module loads. */
import { SEASON } from './engine.js';

let NONE = null;
/* the live season as the engine reads it */
export function liveSeason() {
  if (!NONE) NONE = { id: SEASON.id, label: SEASON.label, replay: false, poolFinal: false, loaded: false, table: [], clubs: [], all: [], matches: [], goals: [], assists: [], players: {}, scorers: {}, fixtures: [], odds: null, at: {}, err: {}, start: '' };
  return NONE;
}
