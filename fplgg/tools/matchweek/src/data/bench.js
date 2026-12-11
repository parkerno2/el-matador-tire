/* data/bench.js: Lineup's bench call (wave 15, 10 Dec 2026; the hands-on review of 8 Dec: "Lineup To do could flag a
   benched player who out-projects a starter at his position: Raya 4.1 on the bench, Petrović 3.2 in goal").
   A pure function: no DOM, no CSS, no storage and no engine global. The page hands it the eleven and the bench it shows
   and the reader of the projection it shows (src/pages/team/lineup.js swapList: the figure on each card, UI.plateNum),
   so the finder never works out a projection of its own and its two figures are the two a manager can see.

   THE CONTRACT

   benchSwaps({ xi, bench, proj, flagged, blank }) -> [S]
     xi, bench: the players on the pitch and on the bench (rows with Code, Pos, Player).
     proj(p): the projection his card shows, a number, or null when it shows none.
     flagged(p): FPL flags him (anything but available: a doubt, injured, suspended, unavailable, not eligible).
     blank(p): his club has no fixture this gameweek.
     S = { pos, inn, out, a, b, gap }: inn the bench player, out the starter he out-projects at the same position, a and
       b their projections as shown, gap = a - b in tenths (0.9).

   THE RULES
     1. The same position only: one for one at a position is always a legal swap and never changes the formation.
     2. The bench player is never one FPL flags (out or doubtful, whatever the chance), never one with no fixture, and
        never one with no projection on his card. The starter needs a projection on his card too.
     3. Worth acting on: a gap of BENCH.min (0.5) or more, on the figures as shown. Half a point, because the figures
        are shown to a tenth and the model is not that sharp (one player's spread is about three points), and because a
        starter's figure already carries the lift the model gives a player who started last week (core.js hpSel,
        HPP.liftProj and xiFactor): a benched player who still leads by half a point leads by more like for like.
        The app's selection call (src/feed/facts.js selectionCall) asks 0.4 of a bench player on the raw figures.
     4. One to one: at a position the best bench player takes the weakest starter, the next best the next weakest, each
        pair while it clears rule 3, so no player is named twice.
     5. Biggest gap first (then the higher bench projection, then GKP, DEF, MID, FWD, then the bench player's code), at
        most BENCH.limit (2). */
export const BENCH = { min: 0.5, limit: 2 };
const POS = ['GKP', 'DEF', 'MID', 'FWD'];
const tenths = v => Math.round(v * 10);
const shown = (p, proj) => { const v = proj(p); return typeof v === 'number' && isFinite(v) ? v : null; };

export function benchSwaps(o = {}) {
  const proj = o.proj || (() => null), flagged = o.flagged || (() => false), blank = o.blank || (() => false);
  const need = tenths(BENCH.min), out = [];
  POS.forEach((pos, k) => {
    /* the bench at this position, best first; the starters, weakest first (ties by code, so the answer never flips) */
    const ins = (o.bench || []).filter(p => p && p.Pos === pos && !flagged(p) && !blank(p)).map(p => ({ p, v: shown(p, proj) })).filter(x => x.v !== null)
      .sort((x, y) => y.v - x.v || String(x.p.Code).localeCompare(String(y.p.Code)));
    const outs = (o.xi || []).filter(p => p && p.Pos === pos).map(p => ({ p, v: shown(p, proj) })).filter(x => x.v !== null)
      .sort((x, y) => x.v - y.v || String(x.p.Code).localeCompare(String(y.p.Code)));
    for (let i = 0; i < ins.length && i < outs.length; i++) {
      const d = tenths(ins[i].v) - tenths(outs[i].v);
      if (d < need) break;   /* the next pair is a weaker bench player against a stronger starter: no gap there either */
      out.push({ pos, k, inn: ins[i].p, out: outs[i].p, a: ins[i].v, b: outs[i].v, gap: d / 10 });
    }
  });
  return out.sort((x, y) => tenths(y.gap) - tenths(x.gap) || y.a - x.a || x.k - y.k || String(x.inn.Code).localeCompare(String(y.inn.Code)))
    .slice(0, BENCH.limit).map(({ pos, inn, out: off, a, b, gap }) => ({ pos, inn, out: off, a, b, gap }));
}
