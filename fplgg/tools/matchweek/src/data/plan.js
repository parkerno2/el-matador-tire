/* data/plan.js: the swaps a lineup plan allows (wave 16, 12 Dec 2026; Parker chose: "Lineup and your matchup say Likely
   XI until the deadline. You can tap two players to swap them in Matchweek, and your projection and win chance follow.
   It's saved on your phone only and cleared when FPL's real lineup arrives, with a button to open FPL Draft.").
   A pure module, as data/bench.js: no DOM, no storage and no engine global. The phone's plan itself (where it is kept,
   when it is cleared, the engine's XI_PLAN) is src/plan.js; the page that taps is src/pages/team/lineup.js.

   THE CONTRACT

   lu = { xi, bench }: the eleven in slot order and the bench in the order FPL brings them on (rows with Code and Pos).
   legal(xi) -> true for one goalkeeper and at least 3 DEF, 2 MID and 1 FWD (the engine's own legal() in autoSubs).
   canSwap(lu, a, b) -> true when the players with codes a and b may change places:
     1. a starter and a bench player, when the eleven stays legal after it and a goalkeeper meets only the other
        goalkeeper;
     2. two bench players, to change the order FPL brings them on, never the bench goalkeeper (his slot is his);
     3. never two starters (nothing would change), never a player with himself or one not in the lineup.
   options(lu, a) -> the codes a may change places with (a Set of strings).
   swap(lu, a, b) -> { xi, bench } with the two exchanged, or null when canSwap says no. The eleven stays in slot order
     (GKP, DEF, MID, FWD, each line in its own order: the man coming on takes the place of the man going off in his line,
     else the end of his line); the bench keeps its order, the man going off in the slot the other left.
   codes(rows) -> the codes as strings, in order. sameLineup(x, y) -> the same eleven (in any order) and the same bench
   order, on codes. */
export const POSMIN = { GKP: 1, DEF: 3, MID: 2, FWD: 1 };
const ORDER = { GKP: 0, DEF: 1, MID: 2, FWD: 3 };
const id = p => String(p && p.Code);
export const codes = rows => (rows || []).map(id);
export function legal(xi) {
  const n = { GKP: 0, DEF: 0, MID: 0, FWD: 0 };
  (xi || []).forEach(p => { if (p && p.Pos in n) n[p.Pos]++; });
  return (xi || []).length === 11 && n.GKP === POSMIN.GKP && n.DEF >= POSMIN.DEF && n.MID >= POSMIN.MID && n.FWD >= POSMIN.FWD;
}
function where(lu, c) {
  c = String(c);
  let i = (lu.xi || []).findIndex(p => id(p) === c);
  if (i > -1) return { side: 'xi', i, p: lu.xi[i] };
  i = (lu.bench || []).findIndex(p => id(p) === c);
  return i > -1 ? { side: 'bench', i, p: lu.bench[i] } : null;
}
const gk = p => p.Pos === 'GKP';
function apply(lu, a, b) {
  const xi = lu.xi.slice(), bench = lu.bench.slice();
  if (a.side === 'bench' && b.side === 'bench') { bench[a.i] = b.p; bench[b.i] = a.p; return { xi, bench }; }
  const s = a.side === 'xi' ? a : b, o = a.side === 'xi' ? b : a;   /* the starter going off, the bench player coming on */
  xi[s.i] = o.p; bench[o.i] = s.p;
  const end = s.p.Pos !== o.p.Pos;   /* another position: he joins the end of his own line */
  return { xi: xi.map((p, k) => ({ p, k: end && p === o.p ? 99 : k })).sort((x, y) => ORDER[x.p.Pos] - ORDER[y.p.Pos] || x.k - y.k).map(x => x.p), bench };
}
export function canSwap(lu, a, b) {
  if (!lu || String(a) === String(b)) return false;
  const A = where(lu, a), B = where(lu, b);
  if (!A || !B || (A.side === 'xi' && B.side === 'xi')) return false;
  if (A.side === 'bench' && B.side === 'bench') return !gk(A.p) && !gk(B.p);
  if (gk(A.p) !== gk(B.p)) return false;
  return legal(apply(lu, A, B).xi);
}
export function options(lu, a) {
  const out = new Set();
  if (!lu) return out;
  (lu.xi || []).concat(lu.bench || []).forEach(p => { if (canSwap(lu, a, id(p))) out.add(id(p)); });
  return out;
}
export function swap(lu, a, b) {
  if (!canSwap(lu, a, b)) return null;
  return apply(lu, where(lu, a), where(lu, b));
}
export function sameLineup(x, y) {
  if (!x || !y) return false;
  const xi = codes(x.xi).sort().join(), yi = codes(y.xi).sort().join();
  return xi === yi && codes(x.bench).join() === codes(y.bench).join();
}
