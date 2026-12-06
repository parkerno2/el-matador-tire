/* League › Table (wave 6, 5 Dec 2026): the table, then the Manager of the Month (the race and the months so far) and the
   prizes (the pool, the Baha market outside the demo, the pot) as sections under it, from the old Money tab. Managers by
   first name in every line (one name per person); the team name stays in the table's team column with the manager
   under it. */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';   /* the one form indicator, the kit's FormStrip (the consistency pass, 5 Dec 2026) */
import { motmHistory, market, pot } from './money.js';   /* the old Money tab's sections, now under the table */
import { table, movement, tableSummary, odds, oddsReady, pctTxt, motm, payouts, halfway, wk, ord, money, perName, PAY, FINAL, POT, dayWord, dayMonth, koOf, begun } from './data.js';
import { tables as apTables } from '../../data/insights.js';   /* the all-play table under the table (6 Dec 2026) */

const esc = UI.esc;
export const tap = (team, label) => ' data-open="manager:' + esc(team) + '" role="button" tabindex="0" aria-label="' + esc(label) + '"';
/* "the Gulls" reads right; "the Palmers" doesn't: the article only for clubs whose full name has one */
export const theShort = t => UI.first(t);   /* one name per person: the manager's first name (never the last word of a team name) */

/* a row's form: the kit's FormStrip at the table's size (15 px circles, the letter in white), the same letters as
   formOf(team); the position is the row's own first column */
export function formDots(team) {
  return K.formStrip(team, { pos: false, sm: true });
}
export function moveTag(n) {
  if (n == null) return '<span class="mv nil" aria-hidden="true"></span>';
  if (n > 0) return '<span class="mv up" aria-label="up ' + n + '">▲' + n + '</span>';
  if (n < 0) return '<span class="mv dn" aria-label="down ' + (-n) + '">▼' + (-n) + '</span>';
  return '<span class="mv eq" aria-label="no change">-</span>';
}

/* ---------- block 1: the table ----------
   Parker, 10 Oct 2026 (Q6): no money in the table, PF as its own column, the line under the name only the manager and
   his form. Columns: #, crest, Team, W-D-L, PF, Pts, Title. */
export function tableBlock() {
  const rows = table(), mv = movement(), sum = tableSummary(), w = wk(), me = UI.you();
  const ready = oddsReady(), od = ready ? odds() : null;
  const maxT = od ? Math.max(1, ...rows.map(r => od.title[r.team] || 0)) : 1;
  const after = w.basis ? 'After gameweek ' + w.basis + ' of 38' : 'Before gameweek 1 of 38';
  const tag = w.prov ? '<span class="chip lg-tag prov">Provisional</span>' : '';   /* live: the pill at the top says it, once (11 Oct 2026) */
  let h = '<section class="lg-hero lg-tbl" aria-labelledby="lg-tbl-h">'
    + '<div class="lg-tbl-hd"><div class="l"><h2 id="lg-tbl-h" class="t-sec">The table</h2><span class="t-meta">' + after + '</span>' + tag + '</div>'
    + '<div class="r"><b class="t-lab">' + esc(sum.big) + '</b><span class="t-meta">' + esc(sum.sub) + '</span></div></div>'
    + '<div class="lg-th" aria-hidden="true"><span>#</span><span></span><span>Team</span><span>W-D-L</span><span>PF</span><span>Pts</span><span>Title</span></div>';
  rows.forEach((r, i) => {
    const you = r.team === me;
    const v = od ? od.title[r.team] || 0 : null;
    const lab = ord(r.pos) + ', ' + r.team + ', ' + r.pts + ' points, ' + r.w + ' won ' + r.d + ' drawn ' + r.l + ' lost, ' + r.pf + ' points for' + (v != null ? ', title chance ' + pctTxt(v) : '');
    h += '<div class="lg-tr' + (you ? ' you' : '') + '" style="--tc:' + UI.tc(r.team) + '"' + tap(r.team, lab) + '>'
      + '<span class="pos"><b class="t-sfig">' + r.pos + '</b>' + moveTag(mv ? mv.by[r.team] : null) + '</span>'
      + UI.crest(r.team, 32)
      + '<span class="nm"><span class="tn t-lab">' + esc(r.team) + '</span><span class="l2">'
      + '<span class="mg t-meta">' + esc(UI.first(r.team)) + (you ? ' · you' : '') + '</span>' + formDots(r.team) + '</span></span>'
      + '<span class="rec t-sfig">' + r.w + '-' + r.d + '-' + r.l + '</span>'
      + '<span class="pf t-sfig">' + r.pf + '</span>'
      + '<span class="pts t-fig">' + r.pts + '</span>'
      + '<span class="tc">' + (od ? '<b class="t-sfig">' + pctTxt(v) + '</b><span class="tb"><i style="width:' + Math.max(2, v / maxT * 100).toFixed(1) + '%"></i></span>'
        : '<b class="t-sfig">' + UI.waitN() + '</b><span class="tb wait"><i></i></span>') + '</span>'
      + '</div>';
    if (i === 2) h += '<div class="lg-zone" aria-hidden="true"></div>';   /* the prize places end here: a line, no text */
  });
  const notes = [];
  if (w.live) notes.push('The table moves when GW' + D.gw + ' is over.');
  if (w.prov) notes.push('GW' + D.gw + ' is in at full time and provisional until FPL confirms it.');
  h += (notes.length ? '<div class="foot lg-foot"><p>' + notes.join(' ') + '</p></div>' : '') + '</section>';   /* every result is right under the table now */
  return h;
}

/* ---------- block 1b: the all-play table ----------
   Parker, 6 Dec 2026: "add a section in the table tab to see the all play record and explain what it means", then "it
   should be second" and "they want to know if they have been screwed over, i.e. all play record and luck index". Every
   finished gameweek, each manager's score against all seven others (src/data/insights.js tables(), the numbers Stats
   shows): the share won with the all-play record under the name, his place in the real table, and the luck the fixture
   list has handed him (table points minus all-play points, Stats' schedule luck). Ranked as Stats ranks it. */
const luckTxt = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1);
export function allPlayBlock() {
  const TB = apTables(), gws = TB.gws || [];
  if (!gws.length || !TB.order || !TB.order.ap.length) return '';
  const me = UI.you(), pos = {}; table().forEach(r => { pos[r.team] = r.pos; });
  const span = gws.length === 1 ? 'GW' + gws[0] : 'GW' + gws[0] + '-' + gws[gws.length - 1];
  let h = '<section class="lg-hero lg-ap" aria-labelledby="lg-ap-h"><div class="lg-ap-hd"><h2 id="lg-ap-h" class="t-sec">All-play and luck</h2><span class="t-meta">' + span + '</span></div>'
    + '<p class="t-meta lg-ap-x">Every gameweek, your score against all seven other managers, not just the one you drew. The table with the fixture luck taken out.</p>'
    + '<div class="lg-aph" aria-hidden="true"><span class="t-sec">#</span><span></span><span class="t-sec">Manager</span><span class="t-sec">Won</span><span class="t-sec">Table</span><span class="t-sec">Luck</span></div>';
  TB.order.ap.forEach((t, i) => {
    const X = TB.teams[t], a = X.ap, n = a.w + a.d + a.l, pc = n ? Math.round((a.w + a.d / 2) / n * 100) : 0, you = t === me, p = pos[t], lk = X.luck.sched;
    const lab = ord(i + 1) + ' in all-play, ' + UI.first(t) + ', ' + a.w + ' won ' + a.d + ' drawn ' + a.l + ' lost against the league, ' + pc + ' percent' + (p ? ', ' + ord(p) + ' in the table' : '') + ', luck ' + luckTxt(lk) + ' points';
    h += '<div class="lg-apr' + (you ? ' you' : '') + '"' + tap(t, lab) + '><b class="t-sfig i">' + (i + 1) + '</b>' + UI.crest(t, 28)
      + '<span class="who"><b class="t-lab nm">' + esc(UI.first(t)) + '</b><span class="t-sfig rec">' + a.w + '-' + a.d + '-' + a.l + '</span></span>'
      + '<b class="t-fig pc">' + pc + '%</b><span class="t-sfig tbl">' + (p ? ord(p) : '-') + '</span>'
      + '<span class="t-sfig lk' + (lk >= 0.05 ? ' up' : lk <= -0.05 ? ' dn' : '') + '">' + luckTxt(lk) + '</span></div>';
  });
  return h + '<p class="t-meta lg-ap-f">Luck is table points minus all-play points: what the fixture list has given or taken. Below zero, the fixtures owe you.</p></section>';
}

/* ---------- block 2: Manager of the Month ----------
   Parker, 10 Oct 2026 (Q6): the race leads with real points (the month so far, the live gameweek as it stands, scored
   like the scoreboard), ranked by them with the projection breaking ties; the projection is the secondary figure and
   the marker on the bar; before the month has a point the projection is the main number, labelled Projected. */
export function motmBlock() {
  const m = motm(), me = UI.you(), w = wk();
  const range = 'GW' + m.a + '-' + m.b, pn = p => String(p[0]);   /* the period as the sheet names it (Aug & Sep) */
  const byPts = m.anyBanked || m.st.complete;                /* the main number: points, else the projection */
  const leader = m.rows.slice().sort((p, q) => q.banked - p.banked || q.proj - p.proj)[0];
  let when;
  if (m.st.complete) when = 'decided';
  else if (!m.st.started) when = 'starts ' + dayWord(m.firstKo);
  else when = 'ends ' + dayWord(m.lastKo);
  const pips = m.gws.map(x => '<span class="pip ' + x.st + '"><i></i><span class="n">' + (x.st === 'live' ? 'GW' + x.g + ' LIVE' : x.st === 'prov' ? 'GW' + x.g + ' FT' : 'GW' + x.g) + '</span></span>').join('');
  const played = m.gws.filter(x => x.st === 'done').length;
  const live = w.live && m.gws.some(x => x.st === 'live'), prov = w.prov && m.gws.some(x => x.st === 'prov');
  const bits = [];
  if (played) bits.push(played + ' of ' + m.gws.length + ' played');
  if (live) bits.push('GW' + D.gw + ' live');
  if (prov) bits.push('GW' + D.gw + ' at full time');
  let state;
  if (m.st.complete) state = UI.first(leader.t) + ' wins it with ' + leader.banked;
  else if (!m.anyBanked) state = played + ' of ' + m.gws.length + ' played · no points yet';
  else state = bits.join(', ') + ' · ' + UI.first(leader.t) + ' leads on ' + leader.banked;
  const last = m.last ? pn(m.last.per) + ' went to ' + m.last.who.map(theShort).join(' and ') + ' (' + m.last.pts + ')' : '';
  const maxV = Math.max(1, ...m.rows.map(r => r.hi)) * 1.04;
  const pc = v => Math.max(0, Math.min(100, v / maxV * 100)).toFixed(1);
  const favWin = Math.max(...m.rows.map(r => r.win));
  const colHead = byPts ? 'Points' + (live ? ' <em class="live-c">LIVE</em>' : prov ? ' <em>FT</em>' : '') : 'Projected';
  let h = '<section class="lg-hero lg-motm" aria-labelledby="lg-motm-h">'
    + '<div class="lg-motm-top"><div class="hd"><div><span class="k">Manager of the Month</span><h2 id="lg-motm-h" class="wide">' + esc(pn(m.per)) + ' race</h2>'
    + '<span class="sub">Most points in ' + range + ' · ' + esc(when) + '</span></div></div>'
    + '<div class="lg-pips" aria-label="' + played + ' of ' + m.gws.length + ' gameweeks played">' + pips + '</div>'
    + '<div class="lg-pipnote"><span>' + esc(state) + '</span>' + (last ? '<span>' + esc(last) + '</span>' : '') + '</div></div>'
    + '<div class="lg-mh" aria-hidden="true"><span></span><span>' + range + '</span><span class="ph">' + colHead + '</span><span>Win</span></div>';
  m.rows.forEach((r, i) => {
    const you = r.t === me;
    const winTxt = r.win >= 0.995 && r.win < 1 ? '>99%' : r.win > 0 && r.win < 0.005 ? '<1%' : Math.round(r.win * 100) + '%';
    const main = byPts ? Math.round(r.banked) : Math.round(r.proj);
    const lab = r.t + ': ' + Math.round(r.banked) + ' points, ' + Math.round(r.proj) + ' projected, likely ' + Math.round(r.lo) + ' to ' + Math.round(r.hi) + ', win chance ' + winTxt;
    h += '<div class="lg-mr' + (you ? ' you' : '') + '" style="--tc:' + UI.tc(r.t) + '"' + tap(r.t, lab) + '>'
      + '<span class="rk n">' + (i + 1) + '</span>' + UI.crest(r.t, 24)
      + '<span class="ln"><span class="tn t-lab">' + esc(UI.first(r.t)) + '</span><span class="lane" aria-hidden="true">'
      + (r.sd > 0.01 ? '<span class="rg" style="left:' + pc(r.lo) + '%;width:' + (pc(r.hi) - pc(r.lo)).toFixed(1) + '%"></span>' : '')
      + (r.proj > r.banked + 0.05 ? '<span class="pj" style="left:' + pc(r.banked) + '%;width:' + (pc(r.proj) - pc(r.banked)).toFixed(1) + '%"></span>' : '')
      + (r.banked > 0 ? '<span class="bk" style="width:' + pc(r.banked) + '%"></span>' : '')
      + '<span class="mk" style="left:' + pc(r.proj) + '%"></span></span></span>'
      + '<span class="pv"><b class="n pr">' + main + '</b>' + (byPts && !m.st.complete ? '<small class="n sm">' + Math.round(r.proj) + ' proj</small>' : '') + '</span>'
      + '<b class="n wn' + (r.win === favWin && r.win > 0 ? ' fav' : '') + '">' + winTxt + '</b></div>';
  });
  h += '<div class="lg-key" aria-hidden="true"><span><i class="k-bk"></i>points</span><span><i class="k-mk"></i>projected</span><span><i class="k-rg"></i>likely range</span></div></section>';
  return h;
}

/* ---------- block 3: the prize pool ---------- */
export function poolBlock() {
  const P = payouts(), rows = table(), hw = halfway(), m = motm(), done = D.gwsDone, over = done >= 38;
  const holder = i => rows[i] ? rows[i].team : null;
  const on = begun();
  const step = (i, cls, amt, lab) => {
    const t = on ? holder(i) : null;
    return '<div class="lg-step ' + cls + '"' + (t ? ' data-open="manager:' + UI.esc(t) + '"' : '') + '>' + (t ? UI.crest(t, i === 0 ? 48 : 40) : '<span class="lg-ghost"><svg width="' + (i === 0 ? 48 : 40) + '" height="' + Math.round((i === 0 ? 48 : 40) * 1.08) + '" viewBox="0 0 100 108" aria-hidden="true"><path d="' + UI.SHAPES.shield + '"/></svg></span>') + '<span class="who"><b>' + esc(t ? UI.first(t) : 'Up for grabs') + '</b><span>' + (t ? (over ? 'champions' : 'for now') : '&nbsp;') + '</span></span>'
      + '<div class="blk"><b class="n">' + money(amt) + '</b><span>' + lab + '</span></div></div>';
  };
  const pos = g => (g / 38 * 100).toFixed(2);
  const track = '<div class="lg-track" role="img" aria-label="' + P.stops.length + ' payouts across 38 gameweeks, ' + P.stops.filter(s => s.paid).length + ' paid">'
    + '<div class="ln"></div><div class="fill" style="width:' + pos(done) + '%"></div>'
    + P.stops.map(s => '<span class="st' + (s.paid ? ' paid' : '') + (s.gw === 19 ? ' half' : '') + (s.gw === 38 ? ' end' : '') + '" style="left:' + pos(s.gw) + '%"></span>').join('')
    + (done > 0 && done < 38 ? '<span class="now" style="left:' + pos(done) + '%"></span>' : '')
    + '</div>';
  const nowAlign = done < 4 ? 'l' : done > 34 ? 'r' : 'c';
  const startTxt = done ? 'GW' + done + ' <b>now</b>' : 'Starts <b>' + esc(dayMonth(koOf(1, 'first'))) + '</b>';
  const labels = '<div class="lg-tlab top"><span class="' + nowAlign + '" style="left:' + pos(done) + '%">' + startTxt + '</span></div>'
    + track
    + '<div class="lg-tlab"><span class="c" style="left:' + pos(19) + '%">GW19<br><b>' + money(PAY.half) + ' halfway</b></span><span class="r" style="left:100%">GW38<br><b>' + money(FINAL + PAY.motm) + ' final day</b></span></div>';
  /* halfway tile */
  const hwTxt = hw.decided ? UI.first(hw.team) + ' took it' : on ? UI.first(hw.team) + ', for now' : 'Top of the table after GW19';
  /* Manager of the Month tile: this month's leader once points are banked, else the favourite */
  const fav = m.anyBanked ? m.rows.slice().sort((p, q) => q.banked - p.banked)[0].t : m.rows.slice().sort((p, q) => q.win - p.win)[0].t;
  const mTxt = m.st.complete ? UI.first(fav) + ' took ' + perName(m.per) : m.anyBanked ? UI.first(fav) + ' leads ' + perName(m.per) : UI.first(fav) + ' the favourite for ' + perName(m.per);
  /* next payout */
  let next = '';
  if (P.next) {
    const s = P.next, d = koOf(s.gw, 'last'), parts = [];
    s.items.forEach(x => {
      if (x.kind === 'motm') parts.push(esc(perName(x.per)) + '’s Manager of the Month');
      if (x.kind === 'half') parts.push('the halfway leader’s ' + money(PAY.half));
      if (x.kind === 'final') parts.push('the final ' + money(FINAL) + ' for the top three');
    });
    const cur = s.items.find(x => x.kind === 'motm');
    const starts = cur && !periodStarted(cur.per) ? ' Starts ' + dayWord(koOf(cur.per[1], 'first')) + '.' : '';
    next = '<div class="lg-next"><i></i><span>Next payout: <b>' + parts.join(' and ') + '</b>, after GW' + s.gw + (d ? ' on ' + esc(dayMonth(d)) : '') + '.' + esc(starts) + '</span></div>';
  } else next = '<div class="lg-next"><i></i><span>Every prize has been paid. See you next season.</span></div>';
  return '<section class="lg-hero lg-pool" aria-labelledby="lg-pool-h">'
    + '<div class="lg-pool-top"><span id="lg-pool-h" class="k">Prize pool · 38 gameweeks</span><b class="big n">' + money(POT) + '</b>'
    + '<div class="lg-pool-sub"><b>' + money(P.left) + '</b> still to win · ' + money(P.paid) + ' paid so far</div></div>'
    + '<div class="lg-podium">' + step(1, 's2', PAY.second, '2nd') + step(0, 's1', PAY.first, '1st') + step(2, 's3', PAY.third, '3rd') + '</div>'
    + '<div class="lg-season"><div class="hd"><span class="k">The season so far</span><span class="sub">' + P.stops.filter(s => s.paid).length + ' of ' + P.stops.length + ' payouts made</span></div>' + labels + '</div>'
    + '<div class="lg-ptiles">'
    + '<div class="lg-pt"><span class="k">Halfway · GW19</span><b class="n">' + money(PAY.half) + '</b><span class="h">' + (on ? UI.crest(hw.team, 18) : '') + '<span>' + esc(hwTxt) + '</span></span></div>'
    + '<div class="lg-pt"><span class="k">Manager of the Month</span><b class="n">' + money(PAY.motm) + ' <small>× 9</small></b><span class="h">' + UI.crest(fav, 18) + '<span>' + esc(mTxt) + '</span></span></div>'
    + '</div>' + next
    + '</section>';
}
function periodStarted(p) { return D.gw > p[1] || (D.gw === p[1] && D.dlPassed) || D.gwsDone >= p[1]; }

/* the Table tab: the table, the all-play and luck table second, each gameweek's results with its recap and Show and the
   season records, then the prizes (Parker, 6 Dec 2026); the Manager of the Month has its own tab with the scores grid */
export function overview(resultsHtml) {
  return tableBlock() + allPlayBlock() + (resultsHtml || '') + poolBlock() + market() + pot();
}
/* the MOTM tab: the month's race, the months so far, and every manager's score each gameweek under them (the race is
   those scores added up; Parker, 6 Dec 2026: the grid was too far down the Table tab) */
export function motmPage(gridHtml) {
  return motmBlock() + motmHistory() + (gridHtml || '');
}
