/* Article: one recap or preview, #/article/<recap|preview>/<id> (Parker, 5 Dec 2026: the Feed is cut; its articles stay,
   each on its gameweek). Pushed from the article's line on Home, its Gameweek screen or a result, with a back arrow that
   goes back (to that gameweek on a cold open, wave 14); the bottom bar keeps Matchday lit. The reader is src/feed/article.js; the Feed's old address
   #/feed/articles/<id> lands here (src/main.js). */
import * as UI from '../ui.js';
import * as K from '../kit.js';
import { articlesWanted, KIND } from '../feed/articles.js';
import { reader, restoreNote, gwHref } from '../feed/article.js';

const gwOf = id => +((/-gw(\d+)-/.exec(String(id || '')) || [])[1]) || 0;

/* Back goes back (wave 14, the hands-on review of 8 Dec 2026: from League > Table's results the arrow landed on the
   gameweek in Matchday, and a back swipe there returned to the article). The arrow's link is the article's gameweek, for
   a cold open (a shared link, the app opened on the article); when the app had a page behind this one, the arrow is the
   browser's Back. Which of the two is kept on the history entry itself (artBack), so a reload, or a return to the article
   by Back or Forward, still knows. NAVS counts the app's address changes: this listener is registered when the module
   loads, before main.js's own (main.js imports this page), so it has counted the change by the time the article renders */
let NAVS = 0;
if (typeof addEventListener === 'function') addEventListener('hashchange', () => { NAVS++; });
/* behind: whether the article's history entry has an app page behind it; the entry's own answer first, else whether the
   app had moved before it drew the article (st: history.state, navs: the count) */
export function backPlan(st, navs) {
  const s = st && typeof st === 'object' ? st : {};
  if (typeof s.artBack === 'boolean') return { behind: s.artBack, state: null };
  const behind = navs > 0;
  return { behind, state: Object.assign({}, s, { artBack: behind }) };
}
/* the article on show and its entry's answer: a redraw while a sheet is open over it (a data refresh) finds the sheet's
   own history entry on top, so it keeps the answer the article's entry gave and writes nothing on the sheet's */
let PLAN = null;
function wireBack(root) {
  let behind;
  try {
    const st = history.state;
    if (st && st.sheet) behind = !!(PLAN && PLAN.hash === location.hash && PLAN.behind);
    else { const plan = backPlan(st, NAVS); if (plan.state) history.replaceState(plan.state, ''); behind = plan.behind; PLAN = { hash: location.hash, behind }; }
  } catch (e) { return; }
  const a = root.querySelector('.arp .k-back');
  if (!a || !behind) return;
  a.addEventListener('click', e => { e.preventDefault(); history.back(); });
}

export default {
  title: 'Article',
  tab: 'matchday',
  subs: [{ id: 'recap', label: 'Recap' }, { id: 'preview', label: 'Preview' }],
  render(sub, args) {
    const id = args[0] || '', g = gwOf(id), kind = KIND(id || sub);
    let body;
    try { body = id ? reader(id) : UI.empty('No article here', 'Every recap and preview is on its gameweek.') + '<div class="arr-mt"><a class="btn ghost" href="' + gwHref(0) + '">Gameweek ' + D.gw + '</a></div>'; }
    catch (e) { console.error(e); body = '<div class="err">Couldn’t open this article. ' + UI.esc(e.message) + '</div>'; }
    return '<div class="arp">' + K.appBar({ title: g ? 'GW' + g + ' ' + kind.toLowerCase() : kind, back: gwHref(g), search: false }) + body + '</div>';
  },
  mount(root, sub, args) {
    articlesWanted();
    if (args[0]) restoreNote();
    wireBack(root);
  },
};
