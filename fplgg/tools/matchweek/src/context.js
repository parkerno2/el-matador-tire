/* context.js: the one context strip (wave 6, 5 Dec 2026, the second review's item 13: the team header had four designs
   in My team, the manager sheet, Stats and the Menu). A page about one manager shows it under its pill row: 64 px, the
   crest, the team name (an identity surface, so the team's name and not the manager's first name), one meta line (the
   manager), the record with the table place as small figures ("8th · 4-0-9") on the name's baseline, and the form.
   Styles: src/css/22-insights.css (classes cx-*). */
import * as UI from './ui.js';
import * as K from './kit.js';

const esc = UI.esc;
/* the manager's full name as his profile has it, else the league's */
export const mgrOf = t => ((typeof PROFILE !== 'undefined' && PROFILE && PROFILE[t] && PROFILE[t].manager) || (TEAMS[t] || {}).mgr || UI.first(t));
/* "8th · 4-0-9": the table place and the record (always three parts), or the record alone before a result */
export function recordLine(team) {
  const r = typeof mpxRecord === 'function' ? mpxRecord(team) : null;
  if (!r) return '';
  const rec = r.w + '-' + r.d + '-' + r.l;
  return r.played ? ORD(r.pos) + ' · ' + rec : rec;
}
/* opt.meta: the meta line's HTML (default: the manager, "· you" for yours); opt.lead: HTML in place of the crest (a
   button that edits the club, say); opt.cls: extra classes */
export function contextStrip(team, opt = {}) {
  if (!TEAMS[team]) return '';
  const me = UI.you(), rec = recordLine(team);
  const meta = opt.meta != null ? opt.meta : esc(mgrOf(team)) + (team === me ? ' · you' : '');
  return '<div class="cx' + (opt.cls ? ' ' + opt.cls : '') + '">'
    + '<span class="cx-c">' + (opt.lead || UI.crest(team, 40)) + '</span>'
    + '<span class="cx-m"><span class="cx-l1"><b class="t-lab cx-n">' + esc(team) + '</b>' + (rec ? '<span class="t-sfig cx-r">' + rec + '</span>' : '') + '</span>'
    + '<span class="cx-l2"><span class="t-meta cx-mt">' + meta + '</span>' + K.formStrip(team, { pos: false }) + '</span></span>'
    + '</div>';
}
