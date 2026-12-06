/* My team: the compact club-coloured title row (every tab) and the context strip under the pill row (Overview).
   Wave 6 (5 Dec 2026, the second review's item 13): the club hero (the name at 27 px caps, a glass of four figures, the
   form row) became the one 64 px context strip that the manager sheet and Stats show too (src/context.js): crest,
   team name, the manager, "8th · 4-0-9", the form. The crest is the way to the club's identity (colours, shape). */
import * as UI from '../../ui.js';
import { contextStrip } from '../../context.js';
import { frame } from './bits.js';

const PEN = '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';
export function strip(team) {
  const lead = '<button type="button" class="cx-ed" data-open="identity" aria-label="Edit club identity">' + UI.crest(team, 40) + '<i>' + PEN + '</i></button>';
  return contextStrip(team, { lead });
}

export function compactHead(team) {
  const F = frame(team);
  /* no crest before the title (wave 6): your crest closes the row and leads the strip, and before the deadline the
     state pill needs the room */
  return '<div class="tm-head tm-head-s" style="' + F.vars + '">' + UI.pageHead('My team', { bg: F.headS }) + '</div>';
}
