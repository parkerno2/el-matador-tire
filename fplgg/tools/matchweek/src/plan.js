/* plan.js: your lineup plan, on this phone only (wave 16, 12 Dec 2026). Parker changed his lineup in FPL Draft and
   Matchweek still showed the old one: FPL keeps every lineup private until the deadline, so before it the engine shows
   the likely eleven (core.js xiOf). His choice: My team > Lineup lets you tap two players to swap them, your projection
   and win chance follow, it is kept on your phone only and cleared when FPL's real lineup arrives, with a link out to
   FPL Draft to make it real there. Shared with nobody: FPL hides lineups until the deadline and a shared plan would
   give yours away, so the plan is never sent anywhere (no Sheet, no Supabase, no web app call; the facts the phone
   sends are worked out without it, feed/showfacts.js and core.js noPlan).

   THE STORE: one key a league (UI.lsKey('emt-plan'): 'emt-plan' in El Matador and the demo, 'emt-<id>-plan' in the
   product), holding { gw, team, xi: [codes in slot order], bench: [codes in the order FPL brings them on] }. Every read
   and write is wrapped: a phone without storage has no plan (and no Plan control: editable), a store that cannot be
   read as a plan is no plan and is cleared.

   THE RULES (sync, run before every draw, src/main.js render): the plan is in force, the engine's XI_PLAN, while the
   week is 'pre' (UI.weekState), for D.gw, for your team (UI.you()), and while the squad still holds every code in it
   (core.js planOf). Otherwise it is cleared: the deadline has passed (FPL's real lineup takes over), another gameweek,
   another team, a waiver or a trade since. A swap that brings the lineup back to the likely one clears it too. The
   swaps themselves are data/plan.js's. */
import * as UI from './ui.js';
import { swap, sameLineup, codes } from './data/plan.js';

export const KEY = 'emt-plan';
let MEM;          /* what the store holds, read once: { gw, team, xi, bench }, or null (undefined until the first read) */
let CUR = null;   /* the engine's plan object: one identity a plan, so the caches stay warm from one draw to the next */
let CAN = null;   /* this phone can keep a plan (storage writes and reads back) */

const okCode = c => typeof c === 'string' && /^[A-Za-z0-9_-]{1,24}$/.test(c);
const okList = (a, n) => Array.isArray(a) && (n == null || a.length === n) && a.every(okCode) && new Set(a).size === a.length;
function forget() { try { localStorage.removeItem(UI.lsKey(KEY)); } catch (e) { } }
/* the store as a plan, or null (missing, unreadable or not a plan: the last two are cleared) */
export function read() {
  let raw = null;
  try { raw = localStorage.getItem(UI.lsKey(KEY)); } catch (e) { return null; }
  if (raw == null) return null;
  let o = null;
  try { o = JSON.parse(raw); } catch (e) { o = null; }
  if (!o || typeof o !== 'object' || !Number.isInteger(o.gw) || typeof o.team !== 'string' || !o.team || !okList(o.xi, 11) || !okList(o.bench) || o.xi.some(c => o.bench.includes(c))) { forget(); return null; }
  return { gw: o.gw, team: o.team, xi: o.xi.slice(), bench: o.bench.slice() };
}
function keep(o) { try { localStorage.setItem(UI.lsKey(KEY), JSON.stringify(o)); return true; } catch (e) { return false; } }
export function storable() {
  if (CAN !== null) return CAN;
  try { const k = UI.lsKey('emt-plan-probe'); localStorage.setItem(k, '1'); CAN = localStorage.getItem(k) === '1'; localStorage.removeItem(k); } catch (e) { CAN = false; }
  return CAN;
}
const idOf = o => o.gw + '|' + o.team + '|' + o.xi.join('.') + '|' + o.bench.join('.');
function engine(p) { try { XI_PLAN = p; } catch (e) { } }
/* the plan in force for your team now (the engine's XI_PLAN), or null; clears a plan that no longer holds */
export function sync() {
  if (MEM === undefined) MEM = read();
  let on = null;
  if (MEM) {
    const me = UI.you();
    if (me && MEM.team === me && MEM.gw === D.gw && UI.weekState() === 'pre') {
      const id = idOf(MEM);
      if (!CUR || CUR.id !== id) CUR = { gw: MEM.gw, team: MEM.team, xi: MEM.xi.slice(), bench: MEM.bench.slice(), id };
      engine(CUR);
      if (planOf(me)) on = CUR;
    }
    if (!on) { forget(); MEM = null; }
  }
  if (!on) { CUR = null; engine(null); }
  return on;
}
/* your plan is in force for this team (as sync left it: the engine's XI_PLAN; inside noPlan, never) */
export const active = team => UI.planActive(team);
/* the lineup the engine reads for a team (the plan where it holds) and the likely one without it */
export const current = team => ({ xi: xiOf(team), bench: benchOf(team) });
export const likely = team => noPlan(() => current(team));
/* Matchweek lets you plan: before the deadline, your own team, a whole eleven, and a phone that can keep it */
export function editable(team) {
  return UI.weekState() === 'pre' && !!team && team === UI.you() && storable() && xiOf(team).length === 11;
}
/* swap two players in your lineup; true when the plan changed. A swap the rules refuse (data/plan.js) changes nothing */
export function swapPlayers(team, a, b) {
  if (!editable(team)) return false;
  sync();
  const nx = swap(current(team), a, b);
  if (!nx) return false;
  if (sameLineup(nx, likely(team))) { clear(); return true; }
  if (!keep({ gw: D.gw, team, xi: codes(nx.xi), bench: codes(nx.bench) })) return false;
  MEM = read();
  return !!sync();
}
/* back to the likely eleven */
export function clear() { forget(); MEM = null; sync(); }
