/* feed/social.js: the press room's quotes, read only. The press room, the reactions, the polls and the rumour mill went
   with the Feed (Parker, 5 Dec 2026); the Social tab keeps what was said, and the Gameweek Show and the gameweek facts
   (showfacts.js) still read a week's quotes from it (D.social, loaded by the engine). Nothing here writes. */

const tsOf = r => { const d = typeof dt === 'function' ? dt(r['When (UTC)']) : null; return d ? d.getTime() : 0; };
let MEMO = { k: null, out: [] };
/* one quote per manager per target, the first one stands, only before that gameweek's deadline */
export function quotes() {
  const srv = (typeof D !== 'undefined' && D && D.social) || [];
  const k = srv.length + '|' + (srv.length ? srv[srv.length - 1]['When (UTC)'] : '');
  if (MEMO.k === k) return MEMO.out;
  const seen = {}, out = [];
  srv.map(r => ({ team: String(r.Team), kind: String(r.Kind), target: String(r.Target), extra: String(r.Extra || ''), at: tsOf(r) })).sort((a, b) => a.at - b.at).forEach(r => {
    if (r.kind !== 'quote' || !TEAMS[r.team]) return;
    const m = /^(q|qr):(\d+)(?::(.+))?$/.exec(r.target); if (!m) return;
    const gw = +m[2], dl = gwDeadline(gw);
    if (dl && r.at > dl.getTime() + 60e3) return;
    const key = r.team + '|' + r.target; if (seen[key]) return; seen[key] = 1;
    let x = {}; try { x = JSON.parse(r.extra || '{}') || {}; } catch (e) { return; }
    const line = String(x.line || '').trim(); if (!line) return;
    out.push({ team: r.team, target: r.target, gw, re: m[1] === 'qr' ? m[3] || null : null, line, claim: x.claim && typeof x.claim === 'object' ? x.claim : null, p: typeof x.p === 'number' ? x.p : null, src: x.src || 'pick', at: r.at });
  });
  MEMO = { k, out };
  return out;
}
