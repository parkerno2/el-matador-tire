/* usage.js: how many times the app is opened (Parker, 4 Dec 2026), and by whom (wave 11, 7 Dec 2026: "per-manager app
   opens, visible only to him [the commissioner]"; "if they go and read the privacy policy that's fine by me"). Once per
   app open (sessionStorage, so a tab switch, a redraw or a refresh never counts again) the app posts
   { action: 'hit', gw, team } to the web app: the gameweek and the team this phone follows (UI.you(), signed in or not;
   left out when no team is picked), nothing else (no token, no device id). Never on the demo or the preview, never
   without the web app's address (D.api) and never offline; a failure is silent. The commissioner, signed in on his
   phone, sees the opens in the menu ({ action: 'usage' } with his sign-in; Code.gs v3.38 answers rows, the opens per
   gameweek, and teams, the opens per gameweek and team): a table of each manager's opens in the latest gameweeks. The
   web app answers it for him alone, and nobody else's menu asks or shows it. The menu's Privacy line says so. */
import * as UI from './ui.js';
import { box, lane } from './kit.js';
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
  const team = UI.you(), hit = { action: 'hit', gw: D.gw };
  if (team && typeof TEAMS !== 'undefined' && TEAMS[team]) hit.team = team;
  try { fetch(url, { method: 'POST', body: JSON.stringify(hit), keepalive: true }).catch(() => { }); } catch (e) { }
  return true;
}

/* ---------- the commissioner's view: app opens per gameweek ---------- */
export const U = { rows: null, teams: null, at: 0, q: false, for: null };
const auth = () => { try { return typeof authRead === 'function' ? authRead() : null; } catch (e) { return null; } };
/* ask the web app for the counts when the signed-in team is the commissioner's; done() runs when they land */
export function usageWanted(done) {
  const a = auth();
  if (DEMO || !a || !api() || !isCommishTeam()) { U.rows = null; U.teams = null; U.for = null; return false; }
  if (U.q || (U.for === a.team && Date.now() - U.at < 60e3)) return false;
  U.q = true;
  let ask; try { ask = authPost(authBuildReq('usage', { team: a.team, token: a.token })); } catch (e) { ask = Promise.reject(e); }
  Promise.resolve(ask).then(r => {
    U.q = false; U.at = Date.now(); U.for = a.team;
    U.rows = r && r.ok && Array.isArray(r.rows) ? r.rows.map(x => ({ gw: num(x && x.gw), opens: num(x && x.opens) })).filter(x => x.gw > 0).sort((x, y) => y.gw - x.gw) : null;
    U.teams = U.rows && Array.isArray(r.teams) ? r.teams.map(x => ({ gw: num(x && x.gw), team: String((x && x.team) || ''), opens: num(x && x.opens) })).filter(x => x.gw > 0 && x.team) : [];
    if (done) done();
  }, () => { U.q = false; U.at = Date.now(); });
  return true;
}
/* the menu's box: nothing unless the commissioner is signed in on this phone and the web app answered him. Each manager
   a row in his crest lane, the latest USE_N gameweeks a column each (newest first), his opens in each; then All, the
   gameweek's opens as counted (they include opens from a phone that follows no team, and every open before the counts
   per team began, v3.38). A gameweek with no count per team at all shows "-" for each manager, never a made-up 0 */
export const USE_N = 5;
export function usageHTML() {
  const a = auth();
  if (!a || !isCommishTeam() || !U.rows || U.for !== a.team) return '';
  if (!U.rows.length) return box({ title: 'App opens', body: '<p class="k-box-p t-meta">No opens counted yet.</p>', cls: 'mn-opens' });
  const gws = U.rows.slice(0, USE_N).map(r => r.gw), by = {};
  (U.teams || []).forEach(x => { (by[x.gw] = by[x.gw] || {})[x.team] = (by[x.gw][x.team] || 0) + x.opens; });
  const teams = Object.keys(typeof TEAMS !== 'undefined' ? TEAMS : {}).sort((x, y) => String(UI.first(x)).localeCompare(String(UI.first(y))));
  const cols = ' style="--n:' + gws.length + '"';
  const head = '<div class="mn-or hd"' + cols + '><span class="t-th">Manager</span>' + gws.map(g => '<span class="t-th">GW' + g + '</span>').join('') + '</div>';
  const cell = (g, t) => (by[g] ? String(by[g][t] || 0) : '-');
  const rows = teams.map(t => { const you = t === a.team;
    return '<div class="mn-or k-lane' + (you ? ' you' : '') + '" style="--n:' + gws.length + (lane(t) ? ';--mc:' + lane(t) : '') + '"><span class="mn-on">' + UI.crest(t, 22) + '<b class="t-lab">' + UI.esc(UI.first(t)) + '</b></span>'
      + gws.map(g => '<b class="t-cell' + (by[g] && by[g][t] ? '' : ' q') + '">' + cell(g, t) + '</b>').join('') + '</div>'; }).join('');
  const tot = '<div class="mn-or tot"' + cols + '><span class="t-meta">All opens</span>' + U.rows.slice(0, USE_N).map(r => '<b class="t-cell">' + r.opens + '</b>').join('') + '</div>';
  return box({ title: 'App opens', aside: 'commissioner only', body: '<div class="mn-ot" role="table" aria-label="App opens per manager and gameweek">' + head + rows + tot + '</div>', cls: 'mn-opens' });
}
