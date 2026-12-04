/* matchday/home.js: the Matchday tab's root (the redesign of 4 Dec 2026). Your matchup as one compact header card,
   what needs doing before the deadline (hidden when there is nothing), the other matchups as rows, the two latest
   from the feed as one line each. Live: who is on the pitch in your matchup, and where you would finish if it ended now. */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';
import { allArticles, isCommishTeam } from '../../feed/articles.js';
import * as M from './model.js';
import { buildPosts, shows, showPending, mmss } from '../../feed/index.js';
import { pic, avatar, VOICES } from '../../feed/voices.js';
import { showSlot, showNoteHTML } from '../../feed/showsync.js';
import { artLeads, railOrder } from '../../feed/curate.js';
import { playerRole } from '../../data/form.js';

const esc = UI.esc;
const nb = s => esc(s).replace(/ /g, ' ');

/* ---------- to do: the starters of your XI who are not plain starters (out, a doubt, fringe, rotation) ----------
   Only while the lineup can still change, and only players whose match has not started. Worst first. */
const RANK = { injured: 0, suspended: 0, unavailable: 0, doubt: 1, fringe: 2, rotation: 3 };
export function todo(m) {
  if (!m || !m.mine || m.ph !== 'pre') return [];
  return m.tl.players.filter(x => !x.started).map(x => ({ x, role: playerRole(x.code) })).filter(o => o.role && o.role.key !== 'starter')
    .sort((a, b) => RANK[a.role.key] - RANK[b.role.key] || b.x.final - a.x.final);
}
function todoBlock(m) {
  const list = todo(m);
  if (!list.length) return '';
  return K.section('To do', { count: list.length, link: { label: 'Lineup', href: '#/team/lineup' } })
    + '<div class="md-todo">' + list.map(o => K.playerRow(o.x.p, { sub: esc(o.role.why), bubble: M.bubble(o.x) })).join('') + '</div>';
}

/* ---------- live: who is on the pitch in your matchup, both sides, the longest on first ---------- */
export const playingNow = m => m.tl.playing.map(x => ({ x, mine: true })).concat(m.tr.playing.map(x => ({ x, mine: false }))).sort((a, b) => (b.x.minute || 0) - (a.x.minute || 0) || b.x.pts - a.x.pts);
function playingBlock(m) {
  if (m.ph !== 'live') return '';
  const list = playingNow(m);
  if (!list.length) return '';
  const side = m.mine ? ['you', 'them'] : ['hi', 'lo'];
  return K.section('Playing now', { count: list.length })
    + '<div class="md-pn">' + list.map(o => '<div class="md-pnc ' + (o.mine ? side[0] : side[1]) + '" data-open="player:' + esc(o.x.code) + '" role="button" tabindex="0">' + UI.face(o.x.p, 28)
      + '<span class="md-pnt"><b>' + esc(o.x.p.Player) + '</b><span class="sub">' + nb(M.oppOf(o.x)) + ' <span class="live-c">' + nb(M.statusLine(o.x, true).t) + '</span>' + K.eventMarks(M.events(o.x)) + '</span></span>'
      + K.bubble(M.bubble(o.x)) + '</div>').join('') + '</div>';
}
/* where you would finish if every live score held; the table itself is on the Gameweek screen */
function ifEndedLine(m) {
  if (m.ph !== 'live' || !m.mine) return '';
  const t = M.liveTable(), r = t && t.find(x => x.t === m.me); if (!r) return '';
  const mv = r.was - r.pos;
  return '<a class="md-ien" href="#/matchday/gameweek"><span>If it ended now</span><b><span class="n">' + ORD(r.pos) + '</span>' + (mv > 0 ? ', up ' + mv : mv < 0 ? ', down ' + (-mv) : '') + '</b>' + UI.icon('chev', 14, 'currentColor', 2.2) + '</a>';
}

/* ---------- latest: two headlines from the feed, one line each ---------- */
/* the article the feed carries: this gameweek's preview until the deadline, else the latest recap; { a, k } or null */
function articleFor() {
  const all = allArticles(), R = all.filter(a => a.kind === 'Recap'), P = all.filter(a => a.kind === 'Preview');
  const rc = R.find(r => r.gw === D.gw && D.provOver) || R.find(r => r.gw === D.gwsDone);
  const pv = P.find(p => p.gw === D.gw && !D.dlPassed);
  const a = pv || rc; if (!a) return null;
  return { a, k: pv ? 'preview' : 'recap' };
}
function articleCard(x) {
  if (!x) return '';
  const a = x.a, k = x.k;
  return '<a class="md-hl" href="' + esc(a.href) + '"><span class="md-hl-i">' + UI.icon('clip', 15, 'currentColor', 2) + '</span><b>GW' + a.gw + ' ' + k + '</b><span class="sub">' + esc(a.title) + '</span></a>';
}
/* variety: the newest post from each league voice first. Jive stays on My team and in Messages. */
function railPosts(n) {
  let posts = [];
  try { posts = (buildPosts() || []).filter(p => p.voice !== 'jive'); } catch (e) { console.error(e); }
  const pick = [], used = new Set();
  posts.forEach(p => { if (pick.length < n && !used.has(p.voice)) { pick.push(p); used.add(p.voice); } });
  for (const p of posts) { if (pick.length >= n) break; if (!pick.includes(p)) pick.push(p); }
  return pick;
}
const plain = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
/* the article leads for its first 24 hours, then follows the newest voice post (artLeads, curate.js) */
function latest() {
  const x = articleFor(), art = articleCard(x);
  const posts = railPosts(art ? 1 : 2);
  const cards = railOrder(art, posts.map(p => {
    const v = VOICES[p.voice]; if (!v) return '';
    return '<div class="md-hl" data-open="post:' + esc(p.id) + '" role="button" tabindex="0">' + avatar(p.voice, 24) + '<b>' + esc(v.first) + '</b><span class="sub">' + esc(plain(p.text)) + '</span></div>';
  }).filter(Boolean), x && artLeads(x.a, Date.now()));
  if (!cards.length) return '';
  return K.section('Latest', { link: { label: 'Feed', href: '#/feed' } }) + '<div class="md-hls">' + cards.slice(0, 2).join('') + '</div>';
}

/* ---------- the Gameweek Show: Malcolm's narrated preview, full screen ----------
   Parker, 8 Oct 2026: it was hard to find. The card sits at the top of Matchday from the moment the script exists until
   the deadline; after the deadline a replay row stays until the gameweek is over (showSlot). Until every line is voiced
   there is no card (Parker, 9 Oct 2026); the commissioner sees one line in its place. */
export function showCard() {
  let s = null; try { s = shows().find(x => x.gw === D.gw); } catch (e) { }
  const slot = showSlot(s, D);
  if (!slot) { const p = showPending(D.gw); return p && isCommishTeam() && showSlot({ gw: D.gw }, D) ? showNoteHTML(p) : ''; }
  if (slot === 'replay') {
    return '<button class="md-show md-show-re" data-fx="show:' + s.gw + '" aria-label="Replay the Gameweek ' + s.gw + ' show"><span class="md-show-av">' + pic('malcolm', 38) + '</span><span class="md-show-t"><b>Replay the Gameweek ' + s.gw + ' Show</b><span class="sub">Malcolm Tyre’s preview of all ' + s.j.chapters.length + ' matchups · ' + mmss(s.dur) + '</span></span><span class="md-show-p">' + UI.icon('play', 16) + '</span></button>';
  }
  const dl = M.deadline(), soon = dl && dl > new Date();
  return '<button class="md-showc" data-fx="show:' + s.gw + '" aria-label="Watch the Gameweek ' + s.gw + ' show">'
    + '<span class="md-showc-top"><span class="md-showc-av">' + pic('malcolm', 44) + '</span><span class="md-showc-k">The Gameweek Show</span><span class="md-showc-t n">' + mmss(s.dur) + '</span></span>'
    + '<span class="md-showc-ttl f-cond">Gameweek ' + s.gw + '</span>'
    + '<span class="md-showc-sub">Malcolm Tyre on all ' + s.j.chapters.length + ' matchups' + (soon ? ' · before the deadline ' + esc(M.tWd(dl)) : '') + '</span>'
    + '<span class="md-showc-ch">' + s.j.chapters.map(c => '<span class="md-showc-c">' + UI.crest(c.home, 20) + '<b>' + esc(FIRSTOF(c.home)) + '</b><i>v</i><b>' + esc(FIRSTOF(c.away)) + '</b>' + UI.crest(c.away, 20) + '</span>').join('') + '</span>'
    + '<span class="md-showc-ft"><span class="md-showc-play">' + UI.icon('play', 18) + '</span><span class="md-showc-by">Watch the show</span></span></button>';
}

/* ---------- the page body ---------- */
export function render() {
  const fx = M.gwFx();
  if (!fx.length) return showCard() + UI.empty('No matchups this gameweek', 'The fixtures for Gameweek ' + D.gw + ' aren’t in the sheet yet.') + latest();
  const yi = M.youIndex(), featured = yi < 0;
  const hi = featured ? M.featuredIndex() : yi;
  const hm = M.mx(hi), d = M.rowData(hm);
  const others = fx.map((f, i) => i).filter(i => i !== hi).map(M.mx);
  return showCard()
    + (featured ? '<button class="md-pick" data-open="menu">' + UI.icon('team', 16, 'currentColor') + '<span><b>Pick your team</b> to make this page yours</span>' + UI.icon('chev', 14, 'currentColor', 2.2) + '</button>' : '')
    + '<div class="md-you">' + K.matchupHeader(Object.assign(d, { kicker: [hm.derby, M.seriesLine(hm)].filter(Boolean).join(' · ') }), { card: true, id: 'md-hero' }) + '</div>'
    + playingBlock(hm) + ifEndedLine(hm)
    + todoBlock(hm)
    + K.section(featured ? 'Matchups' : 'Other matchups', { link: { label: 'Gameweek ' + D.gw, href: '#/matchday/gameweek' } })
    + '<div class="md-rows">' + others.map(m => K.matchupRow(M.rowData(m))).join('') + '</div>'
    + latest();
}
