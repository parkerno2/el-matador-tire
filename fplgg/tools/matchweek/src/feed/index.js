/* feed/index.js: what other pages still take from here once the Feed is gone (Parker, 5 Dec 2026: "cut the Feed
   entirely"; the Gameweek Show, the recaps and previews and Jive's to-do stay).
   warm() · jiveTodo(team) · jiveCall(team) · shows, showPending, mmss
   Jive's to-do on My team is built from the data (flags, the selection call, the waivers, the free agents), never from a
   post. The taps on the Show's row (data-fx show) and on the selection call's Keep are handled here. */
import * as UI from '../ui.js';
import { selectionCall, flagged, freeAgents, simWanted, showsWanted, shows, showPending, mmss } from './facts.js';
import { lsGet, lsSet, bump, esc, list, chanceOf, statusWord, newsWhen, words, ord } from './util.js';
import * as GS from './showplay.js';
import { prefetchNewest } from './articles.js';   /* the newest preview and recap, before the tap (the review, 8 Dec 2026) */
import { DEMO, PREVIEW, PRODUCT } from '../data/tabs.js';

/* start the deferred work (title odds simulation, Gameweek Show lookup, the newest preview and recap fetched ahead of
   the tap, El Matador's alone: the demo, the preview and the product have no articles to fetch); safe to call from any
   page's mount */
export function warm() { try { simWanted(); showsWanted(); if (!DEMO && !PREVIEW && !PRODUCT) prefetchNewest(); } catch (e) { } }

/* ---------- Jive: the selection call (My team's Lineup draws it with render.js) ---------- */
const KEPT = 'emt-feed-kept';
export const callKey = c => c.gw + ':' + c.out.p.Code + '>' + c.alt.p.Code;
const pack = x => ({ code: String(x.p.Code), name: x.p.Player, club: x.p.Club, mins: x.mins, starts: x.starts, n: x.n, ps: x.ps, pts: x.pts });
export function jiveCall(team) {
  team = team || UI.you();
  const c = selectionCall(team); if (!c) return null;
  if ((lsGet(KEPT, {}) || {})[callKey(c)]) return null;
  return { id: 'call:' + callKey(c), kind: 'call', media: { type: 'call', out: pack(c.out), alt: pack(c.alt), kind: c.alt.kind, pos: c.out.p.Pos, gw: c.gw, key: callKey(c) } };
}
/* "with a back injury, no return date", "with a knock, back 17 Oct", "until 17 Oct" */
function outWhy(p) {
  const news = String(p.News || ''), n = news.split(/\s+-\s+/)[0].trim(), when = newsWhen(p);
  if (p.Status === 's') return when ? ' until ' + when : '';
  let why = '';
  if (/^ill(ness)?$/i.test(n)) why = ' through illness';
  else if (/injury|knock|strain|problem|surgery/i.test(n)) why = ' with a ' + n.toLowerCase();
  else if (n && !/suspen|unknown|loan|left|transfer/i.test(n)) why = ' with a ' + n.toLowerCase() + ' injury';
  return why + (/unknown return/i.test(news) ? ', no return date' : when ? ', back ' + when : '');
}
export function jiveTodo(team) {
  team = team || UI.you();
  if (!team || !TEAMS[team] || !D || !D.ro || D.dlPassed) return [];
  const out = [], F = flagged(team), W = UI.waivers(), onWaivers = !!(W && W.phase === 'waivers');
  /* the waiver deadline: time-bound, so it leads */
  if (onWaivers) out.push({ html: '<b>Waivers close ' + esc(UI.soonWhen(W.wv)) + '.</b> ' + UI.say('Claims go in on FPL Draft', 'Claims go in on the official Draft game') + (W.pick ? ', and you’re ' + ord(W.pick) + ' in the order' : '') + '. After the run, free agents are instant pickups until the deadline.', faces: [], action: { label: 'Transfers', href: '#/team/transfers' }, kind: 'waivers' });
  if (F.xi.length) {
    const d = F.xi.filter(p => p.Status === 'd'), same = d.length === F.xi.length && d.every(p => chanceOf(p) === chanceOf(d[0]));
    const nm = F.xi.slice(0, 3).map(p => esc(p.Player));
    const html = same
      ? '<b>' + list(nm) + (F.xi.length > 3 ? ' and ' + (F.xi.length - 3) + ' more' : '') + '</b> ' + (F.xi.length === 1 ? 'is ' : 'are ') + chanceOf(d[0]) + '%, and ' + (F.xi.length === 1 ? 'starts.' : F.xi.length === 2 ? 'both start.' : 'all ' + words(F.xi.length) + ' start.')
      : '<b>' + words(F.xi.length).replace(/^./, c => c.toUpperCase()) + ' ' + (F.xi.length === 1 ? 'starter carries' : 'starters carry') + ' a flag:</b> ' + F.xi.slice(0, 3).map(p => esc(p.Player) + ' ' + esc(statusWord(p))).join(', ') + '.';
    out.push({ html, faces: F.xi.slice(0, 3).map(p => String(p.Code)), action: { label: 'Lineup', href: '#/team/lineup' }, kind: 'xi' });
  }
  const hurt = F.bench.filter(p => 'isu'.includes(p.Status));
  if (hurt.length) {
    const p = hurt[0];
    out.push({ html: '<b>' + esc(p.Player) + ' is ' + (p.Status === 's' ? 'suspended' : p.Status === 'u' ? 'unavailable' : 'out') + '</b>' + esc(outWhy(p)) + '.' + (hurt.length > 1 ? ' So ' + (hurt.length > 2 ? 'are ' : 'is ') + esc(list(hurt.slice(1).map(x => x.Player))) + '.' : '') + (hurt.length > 1 ? ' They’re on your bench.' : ' He’s on your bench.'), faces: hurt.slice(0, 2).map(x => String(x.Code)), action: { label: 'Transfers', href: '#/team/transfers' }, kind: 'bench' });
  }
  const c = jiveCall(team);
  if (c) { const m = c.media; out.push({ html: '<b>Selection call:</b> ' + esc(m.out.name) + ' (' + Math.round(m.out.ps * 100) + '% to start) or ' + esc(m.alt.name) + ' (' + Math.round(m.alt.ps * 100) + '%, ' + (m.kind === 'free' ? (onWaivers ? 'on waivers' : 'free agent') : 'your bench') + ').', faces: [m.out.code, m.alt.code], action: m.kind === 'free' ? { label: 'Transfers', href: '#/team/transfers' } : { label: 'Lineup', href: '#/team/lineup' }, kind: 'call' }); }
  const fa = freeAgents(1)[0];
  if (fa && out.length < 3) out.push({ html: '<b>' + esc(fa.p.Player) + '</b> ' + (onWaivers ? 'is on waivers' : 'is a free agent') + ': ' + fa.l3 + ' points in the last ' + words(fa.n) + ' gameweeks.' + (onWaivers ? ' A claim gets him.' : W && W.phase === 'free' ? ' He’s an instant pickup.' : ''), faces: [String(fa.p.Code)], action: { label: fa.p.Player, open: 'player:' + fa.p.Code }, kind: 'fa' });
  return out.slice(0, 3);
}

/* ---------- taps: the Show's row, and Keep on the selection call ---------- */
function rerender() { bump(); if (window.MW) { window.MW.render({ keepScroll: true }); window.MW.refreshSheet && window.MW.refreshSheet(); } }
function onTap(e) {
  const el = e.target.closest('[data-fx]'); if (!el) return;
  const v = el.getAttribute('data-fx'), i = v.indexOf(':'), kind = v.slice(0, i), arg = v.slice(i + 1);
  if (kind === 'show') { e.preventDefault(); e.stopPropagation(); GS.open(+arg); return; }
  if (kind === 'keep') {
    e.preventDefault(); e.stopPropagation();
    const c = jiveCall(); const s = lsGet(KEPT, {}) || {}; s[arg] = Date.now(); lsSet(KEPT, s);
    UI.toast(c && c.media.key === arg ? 'Noted. Keeping ' + c.media.out.name + '.' : 'Noted.'); rerender();
  }
}
if (typeof document !== 'undefined' && !window.__feedTaps) {
  window.__feedTaps = 1;
  document.addEventListener('click', onTap, true);
}
export { shows, showPending, mmss };
