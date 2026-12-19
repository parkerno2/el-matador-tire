/* ucl/record.js: last season's knockouts, bundled with the app for the replay (wave 17, 15 Dec 2026). The record is
   data/ucl/2025-26.json as data/ucl/build.js writes it from the verified blocks (never edited by hand); only the keys
   the replay reads are imported, so the bundler leaves the rest out. The league's own app and the demo carry it; the
   product build carries none of the club draft (src/main.js). */
import { table, clubs, matches, goals, assists, players, leaguePhaseScorers } from '../../data/ucl/2025-26.json';
import { fromRecord } from './feeds.js';

let SEASON = null;
/* the 2025/26 season as the engine reads it, made once */
export function replaySeason() {
  if (!SEASON) SEASON = Object.assign(fromRecord({ season: '2025-26', table, clubs, matches, goals, assists, players, leaguePhaseScorers }), { label: '2025/26', replay: true });
  return SEASON;
}
