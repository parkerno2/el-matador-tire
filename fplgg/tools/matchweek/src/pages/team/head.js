/* My team: the compact club-coloured title row (every tab) and Overview's header under the pill row.
   Wave 6 (5 Dec 2026, the second review's item 13): the club hero (the name at 27 px caps, a glass of four figures, the
   form row) became the one 64 px context strip that the manager sheet and Stats show too (src/context.js). Wave 11b
   (8 Dec 2026; Parker: keep your header "without repeating what the Season box says"): Overview's header keeps the
   strip's crest, the way to the club's identity (colours, shape), your team's name and you; the place, the record and
   the form are the Season box's, the box under it. The strip's own markup and classes (cx-*), its figures left out. */
import * as UI from '../../ui.js';
import { mgrOf } from '../../context.js';
import { frame } from './bits.js';

const PEN = '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';
export function strip(team) {
  if (!TEAMS[team]) return '';
  /* the product (wave 13) has no club identity to edit: the crest alone */
  const lead = UI.PRODUCT ? UI.crest(team, 40) : '<button type="button" class="cx-ed" data-open="identity" aria-label="Edit club identity">' + UI.crest(team, 40) + '<i>' + PEN + '</i></button>';
  return '<div class="cx tm-me"><span class="cx-c">' + lead + '</span>'
    + '<span class="cx-m"><span class="cx-l1"><b class="t-lab cx-n">' + UI.esc(team) + '</b></span>'
    + '<span class="cx-l2"><span class="t-meta cx-mt">' + UI.esc(mgrOf(team)) + ' · you</span></span></span></div>';
}

export function compactHead(team) {
  const F = frame(team);
  /* no crest before the title (wave 6): your crest closes the row and leads the strip, and before the deadline the
     state pill needs the room */
  return '<div class="tm-head tm-head-s" style="' + F.vars + '">' + UI.pageHead('My team', { bg: F.headS }) + '</div>';
}
