/* ucl/draft.js: the Draft tab (wave 17, 15 Dec 2026). Its finished state, drawn from ucl/model.js view(): the order the
   wheel drew and the eight squads, three clubs each in the order they were picked, each with its player when the player
   rule is on. A manager's head opens his sheet (ucl/sheet.js), the same one the Table's row opens. Styles:
   src/css/63-ucl.css. Nothing here names a manager: they come from the engine's teams. */
import * as UI from '../ui.js';
import * as K from '../kit.js';
import * as M from './marks.js';
import { howRow } from './views.js';

const esc = s => UI.esc(s);
const clubOf = (V, id) => V.clubs[id] || { id, abbr: '', short: '', name: '' };

/* the order of the draw: first to last down two columns */
export function orderBox(V, draft) {
  const me = UI.you(), n = draft.teams.length, rows = Math.ceil(n / 2);
  const items = draft.teams.map((t, i) => '<li class="ucl-ol-i' + (t === me ? ' you' : '') + '"><b class="t-sfig">' + (i + 1) + '</b>' + UI.crest(t, 24) + '<b class="t-lab">' + esc(UI.first(t)) + '</b></li>').join('');
  return K.box({ title: 'Draw order', cls: 'ucl-ord', body: '<ol class="ucl-ol" style="grid-template-rows:repeat(' + rows + ',auto)">' + items + '</ol>' });
}
/* the squads, in the order of the draw: each manager's clubs in the order he picked them */
export function squadsBox(V, draft) {
  const me = UI.you(), on = !!V.rules.players.on;
  const body = draft.teams.map(t => {
    const picks = [];
    draft.picks.forEach((p, i) => { if (p.team === t) picks.push({ p, n: i + 1 }); });
    const lab = UI.first(t) + (t === me ? ' (you)' : '') + ', ' + t + ', picks ' + picks.map(x => x.n).join(', ');
    return '<div class="ucl-sq k-lane' + (t === me ? ' you' : '') + '"' + M.lane(t) + '>'
      + '<div class="ucl-sq-h" data-open="ucl:mgr:' + esc(t) + '" role="button" tabindex="0" aria-label="' + esc(lab) + '">' + UI.crest(t, 28)
      + '<span class="who"><b class="t-lab">' + esc(UI.first(t)) + '</b><span class="t-meta">' + esc(t.length > 20 ? UI.short(t) : t) + '</span></span>'
      + '<span class="ucl-pk t-meta">' + (picks.length === 1 ? 'Pick ' : 'Picks ') + picks.map(x => '<b>' + x.n + '</b>').join(', ') + '</span></div>'
      + picks.map(x => { const c = clubOf(V, x.p.club); return '<div class="ucl-sq-c">' + M.crest(c, 24) + '<b class="t-lab">' + esc(c.short || c.name) + '</b>' + (on && x.p.player ? '<span class="t-meta">' + esc(x.p.player.name) + '</span>' : '') + '</div>'; }).join('')
      + '</div>';
  }).join('');
  return K.box({ title: 'Squads', cls: 'ucl-sqs', hero: true, body });
}
/* the tab */
export function draftTab(V) {
  if (V.draft) return squadsBox(V, V.draft) + orderBox(V, V.draft) + howRow();
  return K.box({ title: 'The draft', hero: true, cls: 'ucl-none', body: '<div class="k-box-p"><b class="t-lab">' + (V.season.poolFinal ? 'No draft yet' : 'The 24 clubs are not known yet') + '</b></div>' }) + howRow();
}
export function mountDraft() { }
