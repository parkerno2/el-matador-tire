/* My team · Squad · Transfer scout (wave 8, 6 to 7 Dec 2026; first called Worth a claim). Parker: free agents that are
   "underrated, trending up, a valuable add to your team"; then "you don't need to have every single fact fit into one
   line ... a summary, then read more, and then actually have some substantive stuff"; "suggest suitable replacements";
   "we don't want to overclaim things, because then you don't trust it".
   On Squad, its first box before the deadline and its last after it (wave 11): squad health says who is fading, your
   fifteen who you would let go, and this who to bring in and for whom, so the decision is made on one page. At most
   five free agents from src/data/claims.js (the rules, the score and the replacement are in its header), each one a
   summary (who he replaces and why: out long term in FPL's words, out of the side in his role's line, else the points of both over the last four gameweeks and the
   season that does not hold yours; 7 Dec: "it should take into account who the player is") with Read more for the
   case: his last five gameweeks, points a game against his season, starts against the rest of his season, xG plus xA
   per 90, the next three fixtures, the standing of both (FPL Draft's rank, the season's points a game) and your
   player's own numbers with FPL's news when he is flagged. One row a pair, one to one (7 Dec: each free agent and each
   player of yours named once at most; a row is keyed by its pair). "Fills your gap" marks a player at the position
   where your points are furthest below the league's average; when all of them do, the box's foot says it once. The name
   opens the player sheet; claims are made in FPL Draft (a link out). */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';
import { claims, CLAIM, startsWords } from '../../data/claims.js';
import { esc, lastFive } from './bits.js';
import { fdrChip } from '../../sheets/player-parity.js';   /* the player sheet's own difficulty chip (wave 11b: one scheme) */

const POSL = { GKP: 'GK', DEF: 'DEF', MID: 'MID', FWD: 'FWD' };
const POSW = { GKP: 'goalkeeper', DEF: 'defender', MID: 'midfielder', FWD: 'forward' };
const AREA = { GKP: 'goal', DEF: 'defence', MID: 'midfield', FWD: 'attack' };
/* the rows a viewer opened stay open across re-renders (a live refresh), by pairKey */
export const OPEN = new Set();
/* a row's key: the free agent and the player of yours in it */
export const pairKey = c => c.code + '-' + c.out.code;

const n = v => '<span class="n">' + UI.minus(v) + '</span>';
const f1 = UI.f1;   /* one home for a written number (ui.js) */
const f2 = v => (Math.round(v * 100) / 100).toFixed(2);
const pts = v => n(v) + (v === 1 ? ' pt' : ' pts');
const CHEV = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const numbers = s => esc(s).replace(/(\d+(?:\.\d+)?)/g, '<span class="n">$1</span>');

/* the summary: who he replaces and why, in plain words (claims.js rule 7): out long term, FPL's words ("injured,
   unknown return"); out of the side, his role's line ("no minutes in Arsenal’s last 6"); else the two totals over the
   same span and the season that does not hold yours ("4.2 a game to 3.6 this season", or the minutes when he has
   played under half the free agent's) */
const low = s => String(s || '').charAt(0).toLowerCase() + String(s || '').slice(1);
export function reason(c) {
  const o = c.out;
  if (o.why === 'out') return o.long.words;
  if (o.why === 'fringe') return low(o.roleWhy);
  return c.pts4 + (c.pts4 === 1 ? ' pt' : ' pts') + ' to ' + o.pts4 + ' in the last ' + CLAIM.recent + ' gameweeks, ' + seasonWords(c);
}
const seasonWords = c => (byPpg(c) ? f1(c.seasonPpg) + ' a game to ' + f1(c.out.ppg) : c.mins + ' minutes to ' + c.out.mins) + ' this season';
const byPpg = c => Math.round(c.out.ppg * 10) < Math.round(c.seasonPpg * 10);
export function summary(c) {
  const o = c.out, head = '<span class="tm-clr">In for <b class="tm-clo">' + esc(o.name) + '</b>,</span> ';
  if (o.why === 'out' || o.why === 'fringe') return head + '<span>' + numbers(reason(c)) + '</span>';
  return head + '<span class="tm-clr">' + pts(c.pts4) + ' to ' + n(o.pts4) + '</span> <span class="tm-clr">in the last ' + n(CLAIM.recent) + ' gameweeks,</span> '
    + (byPpg(c) ? '<span class="tm-clr">' + n(f1(c.seasonPpg)) + ' a game to ' + n(f1(o.ppg)) + '</span>' : '<span class="tm-clr">' + n(c.mins) + ' minutes to ' + n(o.mins) + '</span>') + ' <span class="tm-clr">this season</span>';
}
/* FPL Draft's pre-season rank, or a word when FPL gave none */
const rankW = r => (r ? n(r) : 'unranked');
const fact = (k, v) => '<div class="tm-cxr"><span class="t-meta tm-cxk">' + k + '</span><div class="tm-cxv">' + v + '</div></div>';
const line = s => '<span class="t-meta tm-cxl">' + s + '</span>';

function detail(c) {
  const form = lastFive(c.code)
    + line(n(f1(c.ppg)) + ' a game over his last ' + n(c.n) + ' games, ' + n(f1(c.seasonPpg)) + ' this season');
  /* the player sheet's Upcoming: its solid difficulty chip with the number (fdrChip itself), then the opponent */
  const fx = c.next.length ? '<span class="tm-cxf">' + c.next.map(x => '<span class="tm-cxx">' + fdrChip(x.fdr)
    + '<span class="t-meta">' + esc(UI.club(x.opp)) + (x.home ? ' (H)' : ' (A)') + ', GW' + x.gw + '</span></span>').join('') + '</span>' : line('None left');
  const o = c.out;
  /* FPL's own news for one of yours who is not available (the reason's source when he is out long term) */
  const news = o.status !== 'a' && o.news ? line(numbers(o.news)) : '';
  const outv = lastFive(o.code)
    + line(pts(o.pts4) + ' in the last ' + n(o.m4) + ' gameweeks, started ' + (o.starts === o.matches ? 'the last ' + n(o.matches) : n(o.starts) + ' of the last ' + n(o.matches)) + ', ' + pts(o.season) + ' this season') + news;
  /* standing, both players, each figure by its player's name (wave 14, the hands-on review: "Draft rank 166 to 147" did
     not say whose was whose): FPL Draft's rank, then the season's points a game, the free agent first as in the summary */
  const stand = line('Draft rank: ' + esc(c.name) + ' ' + rankW(c.rank) + ', ' + esc(o.name) + ' ' + rankW(o.rank))
    + line('This season: ' + esc(c.name) + ' ' + n(f1(c.seasonPpg)) + ' a game, ' + esc(o.name) + ' ' + n(f1(o.ppg)));
  return fact('Form', form)
    + fact('Starts', line(numbers(cap(startsWords(c)))))
    + fact('xG + xA', line(n(f2(c.xgi)) + ' per 90 over the last ' + n(c.m4) + ' gameweeks, ' + n(f2(c.seasonXgi)) + ' this season'))
    + fact('Next ' + c.next.length, fx)
    + fact('Standing', stand)
    + fact(esc(o.name), outv)
    + '<a class="tm-cxa t-lab" href="https://draft.premierleague.com/" target="_blank" rel="noopener">' + UI.say('Opens FPL Draft', 'Opens the Draft game') + UI.icon('chev', 13, 'currentColor', 2.4) + '</a>';
}

/* tag: the gap chip on this row (off when every row fills the gap: the header says it once) */
function row(c, tag) {
  const p = UI.player(c.code) || { Code: c.code, Player: c.name, Club: c.club, Pos: c.pos };
  const chips = (c.gap && tag ? '<span class="chip tm-gap">FILLS YOUR GAP</span>' : '') + (c.status === 'd' && c.chance != null ? '<span class="chip warn">' + c.chance + '%</span>' : '');
  const label = c.name + ', ' + POSW[c.pos] + ', ' + UI.club(c.club) + (c.gap ? ', fills your gap' : '') + ', in for ' + c.out.name + ': ' + reason(c);
  const key = pairKey(c), open = OPEN.has(key), id = 'tm-cx-' + esc(key);
  return '<div class="tm-cl">'
    + '<div class="tm-clh" data-open="player:' + esc(c.code) + '" role="button" tabindex="0" aria-label="' + esc(label) + '">' + UI.face(p, 40)
    + '<span class="tm-cl1"><b class="t-lab tm-cln">' + esc(c.name) + '</b>' + chips + '<span class="t-meta tm-clp">' + esc(POSL[c.pos] || c.pos) + ' · ' + esc(c.club) + '</span></span>'
    + '<span class="t-meta tm-clw">' + summary(c) + '</span></div>'
    + '<button type="button" class="tm-clm t-meta" data-sc-more="' + esc(key) + '" aria-expanded="' + open + '" aria-controls="' + id + '"><span>' + (open ? 'Show less' : 'Read more') + '</span>' + CHEV + '</button>'
    + '<div class="tm-cx" id="' + id + '"' + (open ? '' : ' hidden') + '>' + detail(c) + '</div></div>';
}

/* the box (wave 11): before the deadline the hero of Squad and its first box (team.js; the audit: the scout sat 2,200 pt
   down), after it the last; its head names what it lists, free agents, with how many ("5 free agents": the audit, the
   scout "never says free agent"); when every row fills your gap the foot says it once */
export function worthBlock(team, opt = {}) {
  const C = claims(team);
  /* when all of them fill your gap, a chip on every row says nothing: the foot says it once */
  const all = !!C.gap && C.list.length > 1 && C.list.every(c => c.gap);
  const n = C.list.length;
  const box = (body, foot) => K.box({ title: 'Transfer scout', aside: n ? n + ' free agent' + (n === 1 ? '' : 's') : 'free agents', id: 'tm-claims', cls: 'tm-cls', hero: !!opt.hero, body, foot });
  if (!n) return box('<div class="k-box-p">' + UI.empty('No upgrade on the market', 'A free agent shows here once he is starting, scoring above his season and outscoring one of your players at his position.') + '</div>');
  return box(C.list.map(c => row(c, !all)).join(''), all ? 'Every one fills your gap: ' + AREA[C.gap.pos] : '');
}

/* Read more, in place: no re-render, so the page does not jump */
export function toggle(b) {
  const key = b.getAttribute('data-sc-more'), box = document.getElementById(b.getAttribute('aria-controls'));
  if (!box) return;
  const open = box.hidden;
  box.hidden = !open; b.setAttribute('aria-expanded', String(open));
  b.querySelector('span').textContent = open ? 'Show less' : 'Read more';
  if (open) OPEN.add(key); else OPEN.delete(key);
}
