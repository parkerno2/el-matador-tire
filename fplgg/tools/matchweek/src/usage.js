/* usage.js: how many times the app is opened (Parker, 4 Dec 2026). Once per app open (sessionStorage, so a tab switch, a
   redraw or a refresh never counts again) the app posts { action: 'hit', gw } to the web app: the gameweek and nothing
   else (no team, no device id). Never on the demo or the preview, never without the web app's address (D.api) and never
   offline; a failure is silent. The commissioner, signed in on his phone, sees the opens per gameweek in the menu
   ({ action: 'usage' } with his sign-in, newest first); the web app answers it for him alone, and nobody else's menu
   asks or shows it. */
import * as UI from './ui.js';
import { DEMO, PREVIEW } from './data/tabs.js';
import { isCommishTeam } from './feed/articles.js';

export const HIT_KEY = 'emt-hit';
let SENT = false;   /* this page load counted already (the guard where sessionStorage is not available) */
const api = () => { try { return typeof D !== 'undefined' && D && D.api ? String(D.api) : ''; } catch (e) { return ''; } };
/* count this app open: true when the hit went out */
export function countOpen() {
  if (DEMO || PREVIEW || SENT) return false;
  const url = api(); if (!url) return false;
  if (typeof navigator !== 'undefined' && navigator && navigator.onLine === false) return false;
  let ss = null;
  try { ss = sessionStorage; if (ss.getItem(HIT_KEY)) { SENT = true; return false; } } catch (e) { ss = null; }
  SENT = true;
  try { if (ss) ss.setItem(HIT_KEY, String(D.gw || '')); } catch (e) { }
  try { fetch(url, { method: 'POST', body: JSON.stringify({ action: 'hit', gw: D.gw }), keepalive: true }).catch(() => { }); } catch (e) { }
  return true;
}

/* ---------- the commissioner's view: app opens per gameweek ---------- */
export const U = { rows: null, at: 0, q: false, for: null };
const auth = () => { try { return typeof authRead === 'function' ? authRead() : null; } catch (e) { return null; } };
/* ask the web app for the counts when the signed-in team is the commissioner's; done() runs when they land */
export function usageWanted(done) {
  const a = auth();
  if (DEMO || !a || !api() || !isCommishTeam()) { U.rows = null; U.for = null; return false; }
  if (U.q || (U.for === a.team && Date.now() - U.at < 60e3)) return false;
  U.q = true;
  let ask; try { ask = authPost(authBuildReq('usage', { team: a.team, token: a.token })); } catch (e) { ask = Promise.reject(e); }
  Promise.resolve(ask).then(r => {
    U.q = false; U.at = Date.now(); U.for = a.team;
    U.rows = r && r.ok && Array.isArray(r.rows) ? r.rows.map(x => ({ gw: num(x && x.gw), opens: num(x && x.opens) })).filter(x => x.gw > 0).sort((x, y) => y.gw - x.gw) : null;
    if (done) done();
  }, () => { U.q = false; U.at = Date.now(); });
  return true;
}
/* the menu's card: nothing unless the commissioner is signed in on this phone and the web app answered him */
export function usageHTML() {
  const a = auth();
  if (!a || !isCommishTeam() || !U.rows || U.for !== a.team) return '';
  const mx = Math.max(1, ...U.rows.map(r => r.opens));
  return UI.sh('App opens') + '<div class="card mn-use">' + (U.rows.length
    ? U.rows.map(r => '<div class="mn-ur"><span>Gameweek <span class="n">' + r.gw + '</span></span><span class="bar"><i style="width:' + (r.opens / mx * 100).toFixed(1) + '%"></i></span><b class="n">' + r.opens + '</b></div>').join('')
    : '<p class="sub">No opens counted yet.</p>') + '</div>';
}
