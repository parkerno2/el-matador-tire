/* My team · Squad · Transfer scout (wave 8, 6 to 7 Dec 2026; first called Worth a claim). Parker: free agents that are
   "underrated, trending up, a valuable add to your team"; then "you don't need to have every single fact fit into one
   line ... a summary, then read more, and then actually have some substantive stuff"; "suggest suitable replacements";
   "we don't want to overclaim things, because then you don't trust it".
   On Squad, after your fifteen: squad health says who is fading, your fifteen who you would let go, and this who to
   bring in and for whom, so the decision is made on one page. At most five free agents from src/data/claims.js (the
   rules, the score and the replacement are in its header), each one a summary (who he replaces and the points of both
   over the last four gameweeks) with Read more for the case: his last five gameweeks, points a game against his
   season, starts against the rest of his season, xG plus xA per 90, the next three fixtures and your player's own
   numbers. "Fills your gap" marks a player at the position where your points are furthest below the league's
   average; when all of them do, the header says it once. The name opens the player sheet; claims are made in FPL
   Draft (a link out). */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';
import { claims, CLAIM, startsWords } from '../../data/claims.js';
import { esc, pc, lastN } from './bits.js';

const POSL = { GKP: 'GK', DEF: 'DEF', MID: 'MID', FWD: 'FWD' };
const POSW = { GKP: 'goalkeeper', DEF: 'defender', MID: 'midfielder', FWD: 'forward' };
const AREA = { GKP: 'goal', DEF: 'defence', MID: 'midfield', FWD: 'attack' };
const FDRW = { 1: 'easy', 2: 'easy', 3: 'medium', 4: 'hard', 5: 'very hard' };
/* the rows a viewer opened stay open across re-renders (a live refresh) */
export const OPEN = new Set();

const n = v => '<span class="n">' + v + '</span>';
const f1 = v => (Math.round(v * 10) / 10).toFixed(1);
const f2 = v => (Math.round(v * 100) / 100).toFixed(2);
const pts = v => n(v) + (v === 1 ? ' pt' : ' pts');
const CHEV = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const numbers = s => esc(s).replace(/(\d+(?:\.\d+)?)/g, '<span class="n">$1</span>');

/* the summary: who he replaces and the two totals over the same span */
export function summary(c) {
  return '<span class="tm-clr">In for <b class="tm-clo">' + esc(c.out.name) + '</b>,</span> ' + '<span class="tm-clr">' + pts(c.pts4) + ' to ' + n(c.out.pts4) + '</span> <span class="tm-clr">in the last ' + n(CLAIM.recent) + ' gameweeks</span>';
}
const fact = (k, v) => '<div class="tm-cxr"><span class="t-meta tm-cxk">' + k + '</span><div class="tm-cxv">' + v + '</div></div>';
const line = s => '<span class="t-meta tm-cxl">' + s + '</span>';

function detail(c) {
  const p = UI.player(c.code) || { Code: c.code, Club: c.club };
  const form = '<span class="tm-pcs">' + lastN(p, 5).map(x => pc(x, 1)).join('') + '</span>'
    + line(n(f1(c.ppg)) + ' a game over his last ' + n(c.n) + ' games, ' + n(f1(c.seasonPpg)) + ' this season');
  /* the player sheet's Upcoming: the solid difficulty chip with its number, then the opponent */
  const fx = c.next.length ? '<span class="tm-cxf">' + c.next.map(x => '<span class="tm-cxx"><span class="ps-fdr f' + x.fdr + '" title="Difficulty ' + x.fdr + ' of 5, ' + (FDRW[x.fdr] || '') + '"><b class="n">' + x.fdr + '</b></span>'
    + '<span class="t-meta">' + esc(UI.club(x.opp)) + (x.home ? ' (H)' : ' (A)') + ', GW' + x.gw + '</span></span>').join('') + '</span>' : line('None left');
  const o = c.out, op = UI.player(o.code) || { Code: o.code, Club: o.club };
  const outv = '<span class="tm-pcs">' + lastN(op, 5).map(x => pc(x, 1)).join('') + '</span>'
    + line(pts(o.pts4) + ' in the last ' + n(o.m4) + ' gameweeks, started ' + (o.starts === o.matches ? 'the last ' + n(o.matches) : n(o.starts) + ' of the last ' + n(o.matches)) + ', ' + pts(o.season) + ' this season');
  return fact('Form', form)
    + fact('Starts', line(numbers(cap(startsWords(c)))))
    + fact('xG + xA', line(n(f2(c.xgi)) + ' per 90 over the last ' + n(c.m4) + ' gameweeks, ' + n(f2(c.seasonXgi)) + ' this season'))
    + fact('Next ' + c.next.length, fx)
    + fact(esc(o.name), outv)
    + '<a class="tm-cxa t-lab" href="https://draft.premierleague.com/" target="_blank" rel="noopener">Claim in FPL Draft' + UI.icon('chev', 13, 'currentColor', 2.4) + '</a>';
}

/* tag: the gap chip on this row (off when every row fills the gap: the header says it once) */
function row(c, tag) {
  const p = UI.player(c.code) || { Code: c.code, Player: c.name, Club: c.club, Pos: c.pos };
  const chips = (c.gap && tag ? '<span class="chip tm-gap">FILLS YOUR GAP</span>' : '') + (c.status === 'd' && c.chance != null ? '<span class="chip warn">' + c.chance + '%</span>' : '');
  const label = c.name + ', ' + POSW[c.pos] + ', ' + UI.club(c.club) + (c.gap ? ', fills your gap' : '') + ', in for ' + c.out.name + ': ' + c.pts4 + ' points to ' + c.out.pts4 + ' in the last ' + CLAIM.recent + ' gameweeks';
  const open = OPEN.has(c.code), id = 'tm-cx-' + esc(c.code);
  return '<div class="tm-cl">'
    + '<div class="tm-clh" data-open="player:' + esc(c.code) + '" role="button" tabindex="0" aria-label="' + esc(label) + '">' + UI.face(p, 40)
    + '<span class="tm-cl1"><b class="t-lab tm-cln">' + esc(c.name) + '</b>' + chips + '<span class="t-meta tm-clp">' + esc(POSL[c.pos] || c.pos) + ' · ' + esc(c.club) + '</span></span>'
    + '<span class="t-meta tm-clw">' + summary(c) + '</span></div>'
    + '<button type="button" class="tm-clm t-meta" data-sc-more="' + esc(c.code) + '" aria-expanded="' + open + '" aria-controls="' + id + '"><span>' + (open ? 'Show less' : 'Read more') + '</span>' + CHEV + '</button>'
    + '<div class="tm-cx" id="' + id + '"' + (open ? '' : ' hidden') + '>' + detail(c) + '</div></div>';
}

export function worthBlock(team) {
  const C = claims(team);
  /* when all of them fill your gap, a chip on every row says nothing: the header says it once */
  const all = !!C.gap && C.list.length > 1 && C.list.every(c => c.gap);
  const head = K.section('Transfer scout', all ? { id: 'tm-claims', aside: 'Your gap: ' + AREA[C.gap.pos] } : { id: 'tm-claims' });
  if (!C.list.length) return head + UI.empty('No upgrade on the market', 'A free agent shows here once he is starting, scoring above his season and outscoring one of your players at his position.');
  return head + '<div class="card tm-cls">' + C.list.map(c => row(c, !all)).join('') + '</div>';
}

/* Read more, in place: no re-render, so the page does not jump */
export function toggle(b) {
  const code = b.getAttribute('data-sc-more'), box = document.getElementById(b.getAttribute('aria-controls'));
  if (!box) return;
  const open = box.hidden;
  box.hidden = !open; b.setAttribute('aria-expanded', String(open));
  b.querySelector('span').textContent = open ? 'Show less' : 'Read more';
  if (open) OPEN.add(code); else OPEN.delete(code);
}
