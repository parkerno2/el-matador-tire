/* Article: one recap or preview, #/article/<recap|preview>/<id> (Parker, 5 Dec 2026: the Feed is cut; its articles stay,
   each on its gameweek). Pushed from the article's line on Home or its Gameweek screen, with a back arrow to that
   gameweek; the bottom bar keeps Matchday lit. The reader is src/feed/article.js; the Feed's old address
   #/feed/articles/<id> lands here (src/main.js). */
import * as UI from '../ui.js';
import * as K from '../kit.js';
import { articlesWanted, KIND } from '../feed/articles.js';
import { reader, restoreNote, gwHref } from '../feed/article.js';

const gwOf = id => +((/-gw(\d+)-/.exec(String(id || '')) || [])[1]) || 0;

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
  },
};
