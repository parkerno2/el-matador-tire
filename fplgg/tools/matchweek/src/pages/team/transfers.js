/* My team · the claim window and your own moves (wave 6, 5 Dec 2026): what Transfers did that nothing else does, now
   at the top and the foot of My team > Players. The free-agent list became the Players table's Free agents filter
   (pages/team/players.js) and everyone's moves live in League > Moves. Claims are made in FPL Draft. */
import * as UI from '../../ui.js';
import { esc, chev, dlText, ord } from './bits.js';
import { moveRow, isTrade } from '../league/moves.js';   /* a trade reads as League > Moves shows it: both sides, every name whole */

const DRAFT = 'https://draft.premierleague.com/';
export const FA = { txAll: false };

/* ---------- your moves (D.tx): raw API codes never reach the screen ---------- */
function txResult(r) {
  r = String(r || '').trim();
  if (/^[a-z]{1,3}$/.test(r)) r = 'Denied';
  r = r.replace(/\s*[—–]\s*/g, ', ');
  const ok = /accept/i.test(r), pend = /pend/i.test(r);
  const m = /^([^(]+)\(([^)]+)\)/.exec(r);
  return { ok, pend, main: (m ? m[1] : r).trim(), why: m ? m[2].trim() : '' };
}
/* one of your moves: the kind as its label (the result only when it is not accepted), IN and OUT; a trade as League >
   Moves draws it, both sides */
function txRow(t) {
  if (isTrade(t)) return moveRow(t, UI.you());
  const R = txResult(t.Result);
  return '<div class="row tm-tx mine' + (R.ok || R.pend ? '' : ' no') + '">'
    + '<div class="tm-txm"><b class="t-lab">' + esc(t.Type || 'Move') + '</b>'
    + (R.ok ? '' : '<span class="t-meta"><span class="' + (R.pend ? 'doubt-c' : 'loss-c') + '">' + esc(R.main) + '</span>' + (R.why ? ' (' + esc(R.why) + ')' : '') + '</span>') + '</div>'   /* accepted is the normal case: only a pending or refused move says its result */
    + '<div class="tm-txio"><span class="in"><i class="chip good" aria-label="In">IN</i>' + esc(t.In || '-') + '</span><span class="out"><i class="chip bad" aria-label="Out">OUT</i>' + esc(t.Out || '-') + '</span></div>'
    + '</div>';
}
/* your moves, newest first: twelve, then all of them */
export function yourMoves(team) {
  const tx = (D.tx || []).filter(t => t.Team === team).sort((a, b) => num(b.GW) - num(a.GW) || String(b['When (UTC)'] || '').localeCompare(String(a['When (UTC)'] || '')));
  if (!tx.length) return UI.sh('Your moves') + UI.empty('No moves from you yet', 'Your waivers, pickups and trades show here.');
  const lim = FA.txAll ? tx.length : 12, show = tx.slice(0, lim);
  let html = '', g = null;
  show.forEach(t => {
    if (t.GW !== g) { if (g !== null) html += '</div>'; g = t.GW; html += '<div class="tm-sgh t-sec">Gameweek ' + esc(t.GW) + '</div><div class="card tm-txl">'; }
    html += txRow(t);
  });
  if (g !== null) html += '</div>';
  return UI.sh('Your moves', { aside: tx.length + ' move' + (tx.length === 1 ? '' : 's') }) + html
    + (tx.length > lim ? '<button class="btn ghost tm-more" data-txall="1">Show all ' + tx.length + '</button>' : '');
}

/* the claim window, in plain words: when waivers close, your place in the order, then free agency until the deadline */
function claimText() {
  const W = UI.waivers();
  if (W && W.phase === 'waivers') {
    const next = W.gw !== D.gw;   /* the gameweek is under way: claims made now wait for next week's run */
    return {
      head: (next ? 'GW' + W.gw + ' waivers' : 'Waivers') + ' close ' + UI.soonWhen(W.wv),
      /* the state and its times only, no how-to (11 Oct 2026; the rules are on How it works) */
      sub: next ? 'Claims made now wait for that run.'
        : dlText(W.wv).replace(/^./, c => c.toUpperCase()) + (W.pick ? '. You’re ' + ord(W.pick) + ' in the order.' : '.'),
    };
  }
  if (W && W.phase === 'free') return { head: 'Free agency is open', sub: 'Until the deadline, ' + UI.soonWhen(W.dl) + ' (' + dlText(W.dl) + ').' };
  return { head: 'Claims are made in FPL Draft', sub: '' };
}
/* the claim window as one card that opens FPL Draft */
export function claimCard() {
  const C = claimText();
  return '<a class="card tm-claim" href="' + DRAFT + '" target="_blank" rel="noopener">'
    + '<span class="tm-claimi" aria-hidden="true">' + UI.icon('info', 18, 'var(--tx2)', 2) + '</span>'
    + '<span><b class="t-lab">' + esc(C.head) + '</b>' + (C.sub ? '<span class="t-meta">' + esc(C.sub) + '</span>' : '') + '</span>'
    + '<span class="tm-claimgo t-lab">Open ' + chev + '</span></a>';
}
