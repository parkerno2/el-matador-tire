/* matchday/home.js: the Matchday tab's root (the redesign of 4 Dec 2026; design D, 7 Dec 2026; wave 11). The matchups and
   nothing else (Parker, 7 Dec 2026: "let's just have this be the space to see the matchups, nothing else"): your matchup
   as the hero card (kit.js matchupCard: the score, the form, the To play / Projected / Win chance table, More), the other
   matchups as compact cards that expand the same way, in the one order (yours first), then the Gameweek Show and the
   newest preview, one row each. More's rows follow the week's state (model.js moreRows): before the deadline In form,
   Biggest projection, Doubts and the series, so the To do list left Home (it is My team's, on Lineup; todo() stays here
   for it). Live: in your card's foot, where you would finish if it ended now. Who is on the pitch lives on the Matchup
   page (Parker's change 2: "it seems like it's in an awkward spot"; the minute there wears the green live dot). OPEN holds
   the cards opened this visit, on Home and the Gameweek screen (src/pages/matchday.js). */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';
import { isCommishTeam } from '../../feed/articles.js';
import * as M from './model.js';
import { shows, showPending, mmss } from '../../feed/index.js';
import { pic } from '../../feed/voices.js';
import { showSlot, showNoteHTML } from '../../feed/showsync.js';
import { newestPreview, linesHTML } from '../../feed/gwarticles.js';

const esc = UI.esc;
const nb = s => esc(s).replace(/ /g, ' ');

/* ---------- to do: the starters of your XI who are not plain starters (out, a doubt, fringe, rotation, returning) ----------
   Only while the lineup can still change, and only players whose match has not started; worst first (model.js doubts).
   Not drawn on Home since wave 11 (Home is the matchups; your card's More carries the Doubts row): My team's Lineup. */
export function todo(m) {
  if (!m || !m.mine || m.ph !== 'pre') return [];
  return M.doubts(m.tl.players);
}

/* ---------- live: who is on the pitch in your matchup, both sides, the longest on first (the Matchup page and the
   cards' Playing now count read it; Home no longer lists them: Parker's change 2, 7 Dec 2026) ---------- */
export const playingNow = m => m.tl.playing.map(x => ({ x, mine: true })).concat(m.tr.playing.map(x => ({ x, mine: false }))).sort((a, b) => (b.x.minute || 0) - (a.x.minute || 0) || b.x.pts - a.x.pts);
/* where you would finish if every live score held: a small link in your card's foot (Parker, 5 Dec 2026, after the
   review: it had a 56 px row of its own), and only when it is not where you are now; the table is on the Gameweek screen */
export function ifEndedLink(m) {
  if (m.ph !== 'live' || !m.mine) return '';
  const t = M.liveTable(), r = t && t.find(x => x.t === m.me); if (!r || r.pos === r.was) return '';
  const mv = r.was - r.pos;
  /* one meta line, the place in the sentence's own font at 600 (the second review: "7th" was a Barlow figure 2 px low in
     an Archivo line, Parker's "one of my biggest overarching things") */
  return '<a class="md-ien t-meta" href="#/matchday/gameweek">If it ended now <b>' + ORD(r.pos) + '</b>' + (mv > 0 ? ', up <b>' + mv + '</b>' : ', down <b>' + (-mv) + '</b>') + UI.icon('chev', 12, 'currentColor', 2.4) + '</a>';
}

/* ---------- under the matchups: the newest preview, one line under the Show ----------
   (Parker, 7 Dec 2026, change 3: "I don't think the recap should be at the beginning. You can have the preview at the
   bottom. Previews are more interesting than the recap because if people are paying attention they already know what
   happened." Never a recap here; every recap and preview stays on its gameweek) */
function articleRow() {
  let a = null; try { a = newestPreview(); } catch (e) { console.error(e); }
  return a ? linesHTML([a]) : '';
}
/* the cards opened this visit, by matchup index (a data refresh redraws them open) */
export const OPEN = new Set();

/* ---------- the Gameweek Show: Malcolm's narrated preview, full screen ----------
   One row under the matchups (Parker, 5 Dec 2026: "move Malcolm Tyre out of the way"; it had been a big card at the top
   since 8 Oct, when it was hard to find, and it pushed your matchup down). The row shows from the
   moment the script is voiced until the deadline, then as a replay until the gameweek is over (showSlot). Until every line
   is voiced there is no row (Parker, 9 Oct 2026); the commissioner sees one line in its place. */
export function showCard() {
  let s = null; try { s = shows().find(x => x.gw === D.gw); } catch (e) { }
  const slot = showSlot(s, D);
  if (!slot) { const p = showPending(D.gw); return p && isCommishTeam() && showSlot({ gw: D.gw }, D) ? showNoteHTML(p) : ''; }
  if (slot === 'replay') {
    return '<button class="md-show md-show-re" data-fx="show:' + s.gw + '" aria-label="Replay the Gameweek ' + s.gw + ' show"><span class="md-show-av">' + pic('malcolm', 38) + '</span><span class="md-show-t"><b>Replay the Gameweek ' + s.gw + ' Show</b><span class="sub">Malcolm Tyre’s preview of all ' + s.j.chapters.length + ' matchups · ' + mmss(s.dur) + '</span></span><span class="md-show-p">' + UI.icon('play', 16) + '</span></button>';
  }
  return '<button class="md-show" data-fx="show:' + s.gw + '" aria-label="Watch the Gameweek ' + s.gw + ' show"><span class="md-show-av">' + pic('malcolm', 38) + '</span><span class="md-show-t"><b>The Gameweek ' + s.gw + ' Show</b><span class="sub">Malcolm Tyre on all ' + s.j.chapters.length + ' matchups · ' + mmss(s.dur) + '</span></span><span class="md-show-p">' + UI.icon('play', 16) + '</span></button>';
}
const showRow = () => { const h = showCard(); return h ? '<div class="md-shw">' + h + '</div>' : ''; };

/* ---------- the page body ---------- */
export function render() {
  const fx = M.gwFx();
  if (!fx.length) return UI.empty('No matchups this gameweek', 'The fixtures for Gameweek ' + D.gw + ' aren’t in the sheet yet.') + showRow() + articleRow();
  /* an odd league (wave 12): FPL Draft adds an average team, so every manager has a matchup every gameweek (yours may
     be against League average, on the hero card as ever) */
  const yi = M.youIndex(), featured = yi < 0;
  const hi = yi < 0 ? M.featuredIndex() : yi;
  const hm = M.mx(hi), d = M.rowData(hm);
  const others = M.order().filter(i => i !== hi).map(M.mx);
  /* your card: the derby's name alone over it (the series moved to the Matchup page's header, Parker, 5 Dec 2026); the
     other matchups as compact rows that keep each side's form (Parker: form on most screens), the detail on Gameweek */
  const ien = ifEndedLink(hm);
  return (featured ? '<button class="md-pick" ' + (UI.PRODUCT ? 'data-pickteam' : 'data-open="menu"') + '>' + UI.icon('team', 16, 'currentColor') + '<span><b>Pick your team</b> to make this page yours</span>' + UI.icon('chev', 14, 'currentColor', 2.2) + '</button>' : '')
    + '<div class="md-you' + (ien ? ' ft' : '') + '">' + K.matchupCard(Object.assign(d, { kicker: hm.derby || '' }), { hero: true, id: 'md-hero', open: OPEN.has(hm.i) }) + ien + '</div>'
    + K.section(featured ? 'Matchups' : 'Other matchups', { link: { label: 'Gameweek ' + D.gw, href: '#/matchday/gameweek' } })
    + '<div class="md-rows">' + others.map(m => K.matchupCard(M.rowData(m), { open: OPEN.has(m.i) })).join('') + '</div>'
    + showRow()
    + articleRow();
}
