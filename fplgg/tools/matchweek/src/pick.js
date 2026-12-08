/* pick.js: "Which team is yours?" (wave 13, the Matchweek beta; Parker, 8 Dec 2026: "No sign-in for the beta. Open the
   league link, tap which team is yours, and the phone remembers it"). Only in the product build (UI.PRODUCT). The first
   open of a league asks, full screen, before anything else: every team of the league as a row in its crest lane (the
   crest, the team's name, the manager's first name), in name order so a stranger finds his own, and Just looking under
   them. One tap keeps the answer for this league on this phone (UI.setYou, emt-<id>-myteam; Just looking keeps '' and
   the league shows without a "you") and is never asked again; Menu's Switch team and Home's Pick your team open it
   again, with a close button and the team you follow marked. The teams come from the league's config (LEAGUE, in front
   of the engine), so the question shows while the data loads. El Matador's own flow (Menu, the identity sheet) is
   unchanged and never shows this. */
import * as UI from './ui.js';
import { tab } from './kit.js';

const esc = UI.esc;
let EL = null, OPENER = null;
export const isOpen = () => !!(EL && EL.isConnected);
/* asked on this phone's first open of the league: the product, and nothing kept for this league yet (not even Just looking) */
export const wanted = () => UI.PRODUCT && UI.keptTeam() === null && !isOpen();
/* the league's teams in name order (a stranger looks for his own name, not the table) */
export const teamsOf = () => Object.keys(typeof TEAMS !== 'undefined' ? TEAMS : {}).sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
/* the screen: first is the first open (no close button: a team or Just looking is the answer) */
export function pickHTML(opt = {}) {
  const me = UI.you();
  const rows = teamsOf().map(t => '<button type="button" class="k-row k-lane pk-row' + (t === me ? ' you' : '') + '"' + tab(t) + ' data-pk="' + esc(t) + '" aria-pressed="' + (t === me) + '">'
    + '<span class="k-row-l">' + UI.crest(t, 36) + '</span>'
    + '<span class="k-row-i"><b class="t-lab">' + esc(t) + '</b><span class="t-meta">' + esc(UI.first(t)) + '</span></span></button>').join('');
  return '<div class="pk-p" role="dialog" aria-modal="true" aria-labelledby="pk-t" tabindex="-1">'
    + '<header class="pk-h"><span class="pk-lg">' + UI.leagueCrest(26) + '<span class="pk-ln">' + esc(UI.leagueName()) + '</span></span>'
    + (opt.first ? '' : '<button type="button" class="sheet-x pk-x" data-pk-x aria-label="Close">' + UI.icon('close', 15, 'var(--tx)', 2.6) + '</button>')
    + '<h1 class="pk-t" id="pk-t">Which team is yours?</h1></header>'
    + '<section class="k-box pk-box" aria-labelledby="pk-t"><div class="k-box-b pk-list">' + rows + '</div></section>'
    + '<div class="pk-f"><button type="button" class="btn ghost pk-look" data-pk=""' + (opt.first || me ? '' : ' aria-pressed="true"') + '>Just looking</button></div>'
    + '</div>';
}
function close() {
  if (!EL) return;
  EL.remove(); EL = null;
  document.removeEventListener('keydown', onKey);
  const app = document.getElementById('app'); if (app) app.inert = false;
  document.documentElement.classList.remove('pk-on');
  try { OPENER && OPENER.isConnected && OPENER.focus({ preventScroll: true }); } catch (e) { }
  OPENER = null;
}
function onKey(e) { if (e.key === 'Escape' && EL) { e.preventDefault(); if (EL.dataset.first) choose(''); else close(); } }
/* a team (kept, and the page redrawn as yours) or '' (just looking: kept, so the first open never asks again) */
export function choose(team) {
  if (team && typeof TEAMS !== 'undefined' && TEAMS[team]) UI.setYou(team); else UI.clearYou();
  close();
  try { window.MW && window.MW.render({ keepScroll: false }); } catch (e) { }
  if (team && typeof TEAMS !== 'undefined' && TEAMS[team]) UI.toast('Following ' + team);
}
/* opt.first: the first open of the league. Returns true when it opened */
export function openPicker(opt = {}) {
  if (!UI.PRODUCT || isOpen() || typeof TEAMS === 'undefined' || !Object.keys(TEAMS).length) return false;
  OPENER = document.activeElement;
  EL = document.createElement('div'); EL.className = 'pk';
  if (opt.first) EL.dataset.first = '1';
  EL.innerHTML = pickHTML(opt);
  EL.addEventListener('click', e => {
    if (e.target.closest('[data-pk-x]')) { close(); return; }
    const b = e.target.closest('[data-pk]'); if (b) choose(b.getAttribute('data-pk'));
  });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(EL);
  document.documentElement.classList.add('pk-on');
  const app = document.getElementById('app'); if (app) app.inert = true;
  /* the dialog takes the focus (a screen reader reads the question; Tab goes on to the first team) */
  requestAnimationFrame(() => { const f = EL && EL.querySelector('.pk-p'); try { f && f.focus({ preventScroll: true }); } catch (e) { } });
  return true;
}
