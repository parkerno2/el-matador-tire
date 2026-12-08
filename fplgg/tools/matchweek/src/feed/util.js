/* feed/util.js: small helpers the Show, the articles, the facts and Jive's to-do share (the Feed's own helpers went with
   it, 5 Dec 2026). Engine globals (D, TEAMS, num, fin, …) come from core.js. */
import * as UI from '../ui.js';

export const esc = UI.esc;

/* ---------- local storage (every read and write guarded; the product keeps each league's under its id, UI.lsKey) ---------- */
export function lsGet(k, dflt) { try { const v = localStorage.getItem(UI.lsKey(k)); return v == null ? dflt : JSON.parse(v); } catch (e) { return dflt; } }
export function lsSet(k, v) { try { localStorage.setItem(UI.lsKey(k), JSON.stringify(v)); } catch (e) { } }

/* local state changes (a kept selection call, a new article, a show voiced) bump this so memos rebuild */
let VER = 0;
export const bump = () => { VER++; };

/* ---------- words ---------- */
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export function words(n) {
  n = Math.round(n);
  if (n < 0) return 'minus ' + words(-n);
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
  return String(n);
}
export function list(a) { a = a.filter(Boolean); if (a.length < 2) return a.join(''); return a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
export const ord = n => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');
export const f1 = v => (Math.round(v * 10) / 10).toFixed(1);

/* ---------- teams and people ---------- */
export const short = t => (typeof SHORTOF !== 'undefined' && SHORTOF[t]) || t;
export const firstOf = t => (typeof FIRSTOF === 'function' ? FIRSTOF(t) : t);

/* ---------- time: only from data ---------- */
export const dt = s => { if (!s) return null; const d = new Date(String(s).replace(/^'/, '')); return isNaN(d) ? null : d; };
let LT = { k: -1, m: {} };
function logTime(g) {
  if (LT.k !== LOADED_AT) {
    const m = {};
    (D.gl || []).forEach(r => { const d = dt(r['Logged (UTC)']); if (!d) return; const gg = num(r.GW); if (!m[gg] || d > m[gg]) m[gg] = d; });
    LT = { k: LOADED_AT, m };
  }
  return LT.m[g] || null;
}
const kickoffs = g => (D.cf || []).filter(x => num(x.GW) === g).map(x => dt(x['Kickoff (UTC)'])).filter(Boolean).sort((a, b) => a - b);
/* when a finished gameweek became fact: the GW Log time, else its last kick-off */
export function gwDoneTime(g) { const l = logTime(g); if (l) return l; const k = kickoffs(g); return k.length ? k[k.length - 1] : (gwDeadline(g) || new Date(0)); }
export function relTime(d) {
  if (!d) return '';
  const ms = Date.now() - d.getTime();
  if (ms >= 0 && ms < 3600e3) return Math.max(1, Math.round(ms / 60e3)) + 'm';
  if (ms >= 0 && ms < 864e5) return Math.round(ms / 3600e3) + 'h';
  if (ms >= 0 && ms < 6 * 864e5) return UI.dayHm(d);
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/* ---------- players ---------- */
/* a transaction name (web name) → the player, using the team that moved him to settle namesakes */
export function byName(name, team, gw) {
  const c = (D.plr || []).filter(p => p.Player === name);
  if (c.length === 1) return c[0];
  if (!c.length) return (D.ro || []).find(r => r.Player === name) || null;
  const own = c.find(p => p.Owner === team); if (own) return own;
  const hist = c.filter(p => Object.keys(D.gwsByGw || {}).some(g => (!gw || num(g) <= gw) && ((D.gwsByGw[g] || {})[String(p.Code)] || {}).Owner === team));
  return hist.length === 1 ? hist[0] : null;
}
export function newsWhen(p) { const n = String(p && p.News || ''); const m = n.match(/(?:Expected back|back|until)\s+(\d{1,2}\s+[A-Za-z]{3})/i); return m ? m[1] : ''; }
export function chanceOf(p) { return UI.chance(p); }
export function statusWord(p) {
  const s = p && p.Status;
  if (s === 'd') { const c = chanceOf(p); return c + '%'; }
  if (s === 'i') return 'Out'; if (s === 's') return 'Suspended'; if (s === 'u') return 'Unavailable'; if (s === 'n') return 'Not eligible';
  return '';
}
/* season points over a window of gameweeks, from GW Stats */
export function ptsOver(code, gws) { return gws.reduce((s, g) => s + (((D.gwsByGw[g] || {})[String(code)] || {}).Pts || 0), 0); }
export function minsOver(code, gws) { return gws.reduce((s, g) => s + (((D.gwsByGw[g] || {})[String(code)] || {}).Mins || 0), 0); }
export function startsOver(code, gws) { return gws.reduce((s, g) => s + (((D.gwsByGw[g] || {})[String(code)] || {}).Starts || 0), 0); }
export function finishedGws(n) { const all = Object.keys(D.gwsByGw || {}).map(Number).filter(g => g <= D.gwsDone).sort((a, b) => a - b); return n ? all.slice(-n) : all; }

/* ---------- fixtures ---------- */
export const fxOf = g => (D.fx || []).filter(f => num(f.GW) === g);
export const fxFor = (team, g) => (D.fx || []).find(f => num(f.GW) === g && (f.Home === team || f.Away === team)) || null;
export const oppOf = (f, team) => f.Home === team ? f.Away : f.Home;

