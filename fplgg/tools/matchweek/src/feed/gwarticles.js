/* feed/gwarticles.js: every recap and preview has a home on its gameweek (Parker, 5 Dec 2026: the Feed is cut, and its
   Articles tab was where they were listed). articlesFor(gw) is a gameweek's articles, the preview first; gwArticles(gw)
   draws them as one line each for the Gameweek screen (src/pages/matchday/gameweek.js calls it, one line); newest() is
   the newest recap or preview; newestPreview() the newest preview of this gameweek or a later one, Home's line under
   the Show (never a recap). League > Results may call articlesFor(gw) as well. The
   commissioner also sees his own queue there: a draft to read, one being written, one that failed (it opens on the
   article's page, which has the Try again). */
import * as UI from '../ui.js';
import { allArticles, drafts, isCommish, KIND, artHref } from './articles.js';

const esc = UI.esc;
const STATE = { draft: 'Draft, only you can see it', writing: 'Being written', failed: 'Couldn’t be written' };

export function articlesFor(gw) {
  const g = +gw, out = allArticles().filter(a => a.gw === g).map(a => Object.assign({ state: 'live' }, a));
  if (isCommish()) drafts().forEach(d => {
    const kind = KIND(d.kind);
    if (+d.gw !== g || out.some(a => a.kind === kind) || !['draft', 'research', 'writing', 'failed'].includes(d.status)) return;
    out.push({ id: d.id, gw: g, kind, href: artHref(d.id, kind), title: (d.a && d.a.title) || '', sub: '', state: d.status === 'failed' ? 'failed' : d.status === 'draft' && d.a ? 'draft' : 'writing' });
  });
  return out.sort((a, b) => (a.kind === 'Recap') - (b.kind === 'Recap'));
}
/* the newest live article: this gameweek's preview, then its recap once written (allArticles is newest first) */
export const newest = () => allArticles()[0] || null;
/* Home's line (Parker, 7 Dec 2026, change 3): the newest preview, never a recap ("previews are more interesting than
   the recap because if people are paying attention they already know what happened"), and only this gameweek's or a
   later one's (an old week's preview is not news; it stays on its gameweek); null when there is none */
export const newestPreview = () => allArticles().find(a => a.kind === 'Preview' && a.gw >= D.gw) || null;

/* one line: the clip mark, "GW13 recap" and the title (a secondary line that gives way at 360 px); the built-in pages of
   GW1 to GW4 open their own HTML page, as they always have */
export function articleLine(a) {
  if (!a) return '';
  const meta = a.state && a.state !== 'live' ? STATE[a.state] + (a.title ? ': ' + a.title : '') : a.title || a.sub || '';
  return '<a class="ar-line' + (a.state && a.state !== 'live' ? ' ar-line-' + a.state : '') + '" href="' + esc(a.href) + '">'
    + '<span class="ar-line-i" aria-hidden="true">' + UI.icon('clip', 15, 'currentColor', 2) + '</span>'
    + '<span class="ar-line-t"><b class="t-lab">GW' + a.gw + ' ' + a.kind.toLowerCase() + '</b>' + (meta ? '<span class="t-meta sub">' + esc(meta) + '</span>' : '') + '</span>'
    + '<span class="ar-line-c" aria-hidden="true">' + UI.icon('chev', 14, 'currentColor', 2.2) + '</span></a>';
}
export const linesHTML = list => (list && list.length ? '<div class="ar-lines">' + list.map(articleLine).join('') + '</div>' : '');

/* the Gameweek screen's block: the week's preview and recap, nothing when it has neither */
export function gwArticles(gw) {
  try { return linesHTML(articlesFor(gw)); } catch (e) { console.error(e); return ''; }
}
