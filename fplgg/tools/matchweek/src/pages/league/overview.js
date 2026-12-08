/* League › Table (wave 6, 5 Dec 2026): the table, then the Manager of the Month (the race and the months so far) and the
   prizes (the pool, the Baha market outside the demo, the pot) as sections under it, from the old Money tab. Managers by
   first name in every line (one name per person); the team name stays in the table's team column with the manager
   under it. */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';   /* the one form indicator, the kit's FormStrip (the consistency pass, 5 Dec 2026) */
import { motmHistory, market, pot } from './money.js';   /* the old Money tab's sections, now under the table */
import { table, movement, tableSummary, odds, oddsReady, pctTxt, motm, payouts, halfway, wk, ord, money, perName, PAY, FINAL, POT, HAS_POT, HAS_MOTM, words, dayWord, dayMonth, koOf, begun } from './data.js';
import { tables as apTables } from '../../data/insights.js';   /* the all-play table under the table (6 Dec 2026) */

const esc = UI.esc;
/* a team opens its sheet; an odd league's average team (wave 12) is nobody's, so it opens nothing */
export const tap = (team, label) => (TEAMS[team] ? ' data-open="manager:' + esc(team) + '" role="button" tabindex="0" aria-label="' + esc(label) + '"' : '');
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

/* ---------- block 1: the table (wave 11: a bounded box, the screen's hero) ----------
   Parker, 10 Oct 2026 (Q6): no money in the table, PF as its own column, the manager and his form on the row. Wave 11
   (the audit's item 6: rows of 69 or 88 px, 105 at 360, as the form fitted or not; W-D-L 2.9 px from PF): every row is
   two fixed lines. Line one: the rank, the manager's first name (one name per person) and the four figures, W-D-L,
   PF, Pts and Title, each in a right-aligned column of its own, W-D-L 12 px clear of PF. Line two, under the name and
   the figures: his team's name and his form, the form at the row's right end. A long team name never pushes the
   figures, so every row is the same height at 360, 390 and 402 px. The crest lane (kit.js tab) on every row, you
   white. The prize places end under 3rd with the line labelled. */
const TH = '<div class="lg-th" aria-hidden="true"><span>#</span><span></span><span>Manager</span><span>W-D-L</span><span>PF</span><span>Pts</span><span>Title</span></div>';
export function tableBlock() {
  const rows = table(), mv = movement(), sum = tableSummary(), w = wk(), me = UI.you();
  const ready = oddsReady(), od = ready ? odds() : null;
  const tag = w.prov ? '<span class="chip lg-tag prov">Provisional</span>' : '';   /* live: the pill at the top says it, once (11 Oct 2026) */
  const np = HAS_POT ? PAY.places.length : 0;
  let body = '<div class="lg-tsum k-box-p"><b class="t-lab">' + esc(sum.big) + '</b><span class="t-meta">' + esc(sum.sub) + '</span></div>' + TH;
  rows.forEach((r, i) => {
    const you = r.team === me;
    const v = od ? od.title[r.team] || 0 : null;
    const lab = ord(r.pos) + ', ' + UI.first(r.team) + (you ? ' (you)' : '') + ', ' + r.team + ', ' + r.pts + ' points, ' + r.w + ' won ' + r.d + ' drawn ' + r.l + ' lost, ' + r.pf + ' points for' + (v != null ? ', title chance ' + pctTxt(v) : '');
    body += '<div class="lg-tr k-lane' + (you ? ' you' : '') + '"' + K.tab(r.team) + tap(r.team, lab) + '>'
      + '<b class="pos t-sfig">' + r.pos + '</b>' + moveTag(mv ? mv.by[r.team] : null)
      + UI.crest(r.team, 28)
      + '<b class="mg t-lab">' + esc(UI.first(r.team)) + '</b>'
      + '<span class="rec t-sfig">' + r.w + '-' + r.d + '-' + r.l + '</span>'
      + '<span class="pf t-sfig">' + r.pf + '</span>'
      + '<b class="pts t-fig">' + r.pts + '</b>'
      + (od ? '<span class="tc t-sfig">' + pctTxt(v) + '</span>' : '<span class="tc t-sfig wait">' + UI.waitN() + '</span>')
      /* a team name longer than FPL's 20 letters (a league's own long name, wave 12) goes by its short name, so the row stays two lines */
      + '<span class="l2"><span class="tn t-meta">' + esc(r.team.length > 20 ? UI.short(r.team) : r.team) + '</span>' + formDots(r.team) + '</span>'
      + '</div>';
    /* the prize places end here (wave 11: the line labelled, the audit's "gold line under 3rd unlabelled"); as many places
       as the league's pot pays (wave 12), none without a pot */
    if (np && i === np - 1 && i < rows.length - 1) body += '<div class="lg-zone" role="separator" aria-label="Prize places: ' + (np === 1 ? '1st' : '1st to ' + ord(np)) + '"><span class="t-sec">' + (np === 1 ? 'Prize place' : 'Prize places') + '</span></div>';
  });
  const notes = [];
  if (w.live) notes.push('The table moves when GW' + D.gw + ' is over.');
  if (w.prov) notes.push('GW' + D.gw + ' is in at full time and provisional until ' + UI.say('FPL confirms it.', 'it is confirmed.'));
  const asideTxt = w.basis ? 'After <span class="n">GW' + w.basis + '</span> of <span class="n">38</span>' : 'Before <span class="n">GW1</span>';
  return K.box({ title: 'The table', aside: asideTxt + tag, body, foot: notes.length ? notes.join(' ') : '', hero: true, cls: 'lg-tbl', id: 'lg-tbl' });
}

/* ---------- block 1b: the all-play table ----------
   Parker, 6 Dec 2026: "add a section in the table tab to see the all play record", then "it should be second" and
   "they want to know if they have been screwed over, i.e. all play record and luck index". Every finished gameweek,
   each manager's score against all seven others (src/data/insights.js tables(), the numbers Stats shows): the share won
   with the all-play record under the name, his place in the real table, and the luck the fixture list has handed him
   (table points minus all-play points, Stats' schedule luck). Ranked as Stats ranks it. Wave 11: a bounded box with
   the crest lane on every row; the two explainer paragraphs cut (the brief). */
const luckTxt = v => (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(1);
export function allPlayBlock() {
  const TB = apTables(), gws = TB.gws || [];
  if (!gws.length || !TB.order || !TB.order.ap.length) return '';
  const me = UI.you(), pos = {}; table().forEach(r => { pos[r.team] = r.pos; });
  const span = gws.length === 1 ? 'GW' + gws[0] : 'GW' + gws[0] + '-' + gws[gws.length - 1];
  let body = '<div class="lg-aph" aria-hidden="true"><span>#</span><span></span><span>Manager</span><span>Won</span><span>Table</span><span>Luck</span></div>';
  TB.order.ap.forEach((t, i) => {
    const X = TB.teams[t], a = X.ap, n = a.w + a.d + a.l, pc = n ? Math.round((a.w + a.d / 2) / n * 100) : 0, you = t === me, p = pos[t], lk = X.luck.sched;
    const lab = ord(i + 1) + ' in all-play, ' + UI.first(t) + ', ' + a.w + ' won ' + a.d + ' drawn ' + a.l + ' lost against the league, ' + pc + ' percent' + (p ? ', ' + ord(p) + ' in the table' : '') + ', luck ' + luckTxt(lk) + ' points';
    body += '<div class="lg-apr k-lane' + (you ? ' you' : '') + '"' + K.tab(t) + tap(t, lab) + '><b class="t-sfig i">' + (i + 1) + '</b>' + UI.crest(t, 28)
      + '<span class="who"><b class="t-lab nm">' + esc(UI.first(t)) + '</b><span class="t-sfig rec">' + a.w + '-' + a.d + '-' + a.l + '</span></span>'
      + '<b class="t-fig pc">' + pc + '%</b><span class="t-sfig tbl">' + (p ? ord(p) : '-') + '</span>'
      + '<span class="t-sfig lk' + (lk >= 0.05 ? ' up' : lk <= -0.05 ? ' dn' : '') + '">' + luckTxt(lk) + '</span></div>';
  });
  return K.box({ title: 'All-play and luck', aside: '<span class="n">' + span + '</span>', body, cls: 'lg-ap', id: 'lg-ap' });
}

/* ---------- block 2: Manager of the Month ----------
   Parker, 10 Oct 2026 (Q6): the race leads with real points (the month so far, the live gameweek as it stands, scored
   like the scoreboard), ranked by them with the projection breaking ties; the projection is the secondary figure and
   the marker on the bar; before the month has a point the projection is the main number, labelled Projected. Wave 11
   (the audit: "MOTM dense, 11 to 13 px"): the race is the MOTM tab's hero box on the five type roles. The month's
   gameweeks and the state line head it; each row is the crest lane, the rank, the crest, the first name with the bar
   under it, the points (the row's figure) with the projection under them, and the win chance; the key is its foot.
   The month before lives in the months box under it, once. */
export function motmBlock() {
  const m = motm(), me = UI.you(), w = wk();
  if (!m) return '';   /* no Manager of the Month in this league */
  const range = 'GW' + m.a + '-' + m.b, pn = p => String(p[0]);   /* the period as the sheet names it (Aug & Sep) */
  const byPts = m.anyBanked || m.st.complete;                /* the main number: points, else the projection */
  const leader = m.rows.slice().sort((p, q) => q.banked - p.banked || q.proj - p.proj)[0];
  let when;
  if (m.st.complete) when = 'decided';
  else if (!m.st.started) when = 'starts ' + dayWord(m.firstKo);
  else when = 'ends ' + dayWord(m.lastKo);
  /* a gameweek's pip: its bar (live pulsing green, full time striped) and its number; the state line under them says
     it in words (wave 11: "GW15 LIVE" crowded its neighbours at 390 px) */
  const pips = m.gws.map(x => '<span class="pip ' + x.st + '"' + (x.st === 'live' ? ' aria-label="GW' + x.g + ' live"' : x.st === 'prov' ? ' aria-label="GW' + x.g + ' at full time"' : '') + '><i></i><span class="n">GW' + x.g + '</span></span>').join('');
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
  const maxV = Math.max(1, ...m.rows.map(r => r.hi)) * 1.04;
  const pc = v => Math.max(0, Math.min(100, v / maxV * 100)).toFixed(1);
  const favWin = Math.max(...m.rows.map(r => r.win));
  const colHead = byPts ? 'Points' + (live ? ' <em class="live-c">LIVE</em>' : prov ? ' <em>FT</em>' : '') : 'Projected';
  let body = '<div class="lg-motm-top k-box-p"><div class="lg-pips" aria-label="' + played + ' of ' + m.gws.length + ' gameweeks played">' + pips + '</div>'
    + '<p class="lg-pipnote t-meta"><span>' + esc(state) + '</span></p></div>'
    + '<div class="lg-mh" aria-hidden="true"><span>#</span><span></span><span>Manager</span><span class="ph">' + colHead + '</span><span>Win</span></div>';
  m.rows.forEach((r, i) => {
    const you = r.t === me;
    const winTxt = r.win >= 0.995 && r.win < 1 ? '>99%' : r.win > 0 && r.win < 0.005 ? '<1%' : Math.round(r.win * 100) + '%';
    const main = byPts ? Math.round(r.banked) : Math.round(r.proj);
    const lab = r.t + ': ' + Math.round(r.banked) + ' points, ' + Math.round(r.proj) + ' projected, likely ' + Math.round(r.lo) + ' to ' + Math.round(r.hi) + ', win chance ' + winTxt;
    body += '<div class="lg-mr k-lane' + (you ? ' you' : '') + '"' + K.tab(r.t) + tap(r.t, lab) + '>'
      + '<b class="rk t-sfig">' + (i + 1) + '</b>' + UI.crest(r.t, 28)
      + '<span class="ln"><b class="tn t-lab">' + esc(UI.first(r.t)) + '</b><span class="lane" aria-hidden="true">'
      + (r.sd > 0.01 ? '<span class="rg" style="left:' + pc(r.lo) + '%;width:' + (pc(r.hi) - pc(r.lo)).toFixed(1) + '%"></span>' : '')
      + (r.proj > r.banked + 0.05 ? '<span class="pj" style="left:' + pc(r.banked) + '%;width:' + (pc(r.proj) - pc(r.banked)).toFixed(1) + '%"></span>' : '')
      + (r.banked > 0 ? '<span class="bk" style="width:' + pc(r.banked) + '%"></span>' : '')
      + '<span class="mk" style="left:' + pc(r.proj) + '%"></span></span></span>'
      + '<span class="pv"><b class="t-fig pr">' + main + '</b>' + (byPts && !m.st.complete ? '<small class="t-meta sm"><span class="n">' + Math.round(r.proj) + '</span> proj</small>' : '') + '</span>'
      + '<b class="t-sfig wn' + (r.win === favWin && r.win > 0 ? ' fav' : '') + '">' + winTxt + '</b></div>';
  });
  const key = '<span class="lg-key" aria-hidden="true"><span><i class="k-bk"></i>points</span><span><i class="k-mk"></i>projected</span><span><i class="k-rg"></i>likely range</span></span>';
  return K.box({ title: pn(m.per) + ' race', aside: '<span class="n">' + range + '</span> · ' + esc(when), body, foot: key, hero: true, cls: 'lg-motm', id: 'lg-motm' });
}

/* ---------- block 3: the prize pool ----------
   Any league (wave 12): the podium has a step for each of the first three prize places the pot pays (one, two or
   three), a place beyond the third is a tile beside the halfway and monthly ones; the halfway tile, the monthly tile and
   their marks on the season's track only where the pot pays them; no pot, no box */
export function poolBlock() {
  if (!HAS_POT) return '';
  const P = payouts(), rows = table(), hw = halfway(), m = motm(), done = D.gwsDone, over = done >= 38, np = PAY.places.length, hg = PAY.halfGw;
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
    + P.stops.map(s => '<span class="st' + (s.paid ? ' paid' : '') + (PAY.half && s.gw === hg ? ' half' : '') + (s.gw === 38 ? ' end' : '') + '" style="left:' + pos(s.gw) + '%"></span>').join('')
    + (done > 0 && done < 38 ? '<span class="now" style="left:' + pos(done) + '%"></span>' : '')
    + '</div>';
  const nowAlign = done < 4 ? 'l' : done > 34 ? 'r' : 'c';
  const startTxt = done ? 'GW' + done + ' <b>now</b>' : 'Starts <b>' + esc(dayMonth(koOf(1, 'first'))) + '</b>';
  const labels = '<div class="lg-tlab top"><span class="' + nowAlign + '" style="left:' + pos(done) + '%">' + startTxt + '</span></div>'
    + track
    + '<div class="lg-tlab">' + (PAY.half ? '<span class="c" style="left:' + pos(hg) + '%">GW' + hg + '<br><b>' + money(PAY.half) + ' <br class="hwb">halfway</b></span>' : '') + '<span class="r" style="left:100%">GW38<br><b>' + money(FINAL + (m && PERIODS[PERIODS.length - 1][2] === 38 ? PAY.motm : 0)) + ' final day</b></span></div>';
  /* halfway tile */
  const hwTxt = hw.decided ? UI.first(hw.team) + ' took it' : on ? UI.first(hw.team) + ', for now' : 'Top of the table after GW' + hg;
  /* Manager of the Month tile: this month's leader once points are banked, else the favourite */
  const fav = !m || !PAY.motm ? null : m.anyBanked ? m.rows.slice().sort((p, q) => q.banked - p.banked)[0].t : m.rows.slice().sort((p, q) => q.win - p.win)[0].t;
  const mTxt = !fav ? '' : m.st.complete ? UI.first(fav) + ' took ' + perName(m.per) : m.anyBanked ? UI.first(fav) + ' leads ' + perName(m.per) : UI.first(fav) + ' the favourite for ' + perName(m.per);
  /* a prize place beyond the podium's three: its own tile, the place's holder for now */
  const extra = PAY.places.slice(3).map((amt, j) => { const i = j + 3, t = on ? holder(i) : null;
    return '<div class="lg-pt"><span class="k">' + ord(i + 1) + ' place</span><b class="n">' + money(amt) + '</b><span class="h">' + (t ? UI.crest(t, 18) : '') + '<span>' + esc(t ? UI.first(t) + (over ? '' : ', for now') : 'At GW38') + '</span></span></div>'; });
  const tiles = (PAY.half ? ['<div class="lg-pt"><span class="k">Halfway · GW' + hg + '</span><b class="n">' + money(PAY.half) + '</b><span class="h">' + (on ? UI.crest(hw.team, 18) : '') + '<span>' + esc(hwTxt) + '</span></span></div>'] : [])
    .concat(fav ? ['<div class="lg-pt"><span class="k">Manager of the Month</span><b class="n">' + money(PAY.motm) + ' <small>× ' + PERIODS.length + '</small></b><span class="h">' + UI.crest(fav, 18) + '<span>' + esc(mTxt) + '</span></span></div>'] : [])
    .concat(extra);
  /* next payout */
  let next = '';
  if (P.next) {
    const s = P.next, d = koOf(s.gw, 'last'), parts = [];
    s.items.forEach(x => {
      if (x.kind === 'motm') parts.push(esc(perName(x.per)) + '’s Manager of the Month');
      if (x.kind === 'half') parts.push('the halfway leader’s ' + money(PAY.half));
      if (x.kind === 'final') parts.push('the final ' + money(FINAL) + (np === 1 ? ' for the winner' : ' for the top ' + words(np)));
    });
    const cur = s.items.find(x => x.kind === 'motm');
    const starts = cur && !periodStarted(cur.per) ? ' Starts ' + dayWord(koOf(cur.per[1], 'first')) + '.' : '';
    next = '<span class="lg-next"><i></i><span>Next payout: <b>' + parts.join(' and ') + '</b>, after GW' + s.gw + (d ? ' on ' + esc(dayMonth(d)) : '') + '.' + esc(starts) + '</span></span>';
  } else next = '<span class="lg-next"><i></i><span>Every prize has been paid. See you next season.</span></span>';
  /* wave 11: a bounded box like every other; the pot's figure the one gold figure on the page, the podium's steps gold */
  return K.box({ title: 'Prize pool', aside: '<span class="n">38</span> gameweeks', cls: 'lg-pool', id: 'lg-pool', foot: next,
    body: '<div class="lg-pool-top"><b class="big n">' + money(POT) + '</b>'
      + '<div class="lg-pool-sub"><b>' + money(P.left) + '</b> still to win · ' + money(P.paid) + ' paid so far</div></div>'
      + '<div class="lg-podium">' + (np > 1 ? step(1, 's2', PAY.places[1], '2nd') : '') + (np ? step(0, 's1', PAY.places[0], '1st') : '') + (np > 2 ? step(2, 's3', PAY.places[2], '3rd') : '') + '</div>'
      + '<div class="lg-season"><div class="hd"><span class="t-sec">The season so far</span><span class="sub">' + P.stops.filter(s => s.paid).length + ' of ' + P.stops.length + ' payouts made</span></div>' + labels + '</div>'
      + (tiles.length ? '<div class="lg-ptiles">' + tiles.join('') + '</div>' : '') });
}
function periodStarted(p) { return D.gw > p[1] || (D.gw === p[1] && D.dlPassed) || D.gwsDone >= p[1]; }

/* the Table tab: the table, the all-play and luck table second, each gameweek's results with its recap and Show, then
   the prizes (Parker, 6 Dec 2026; the season records went to the top of Derbies on 8 Dec 2026); the Manager of the
   Month has its own tab with the scores grid */
export function overview(resultsHtml) {
  return tableBlock() + allPlayBlock() + (resultsHtml || '') + poolBlock() + market() + (HAS_POT ? pot() : '');
}
/* the MOTM tab: the month's race, the months so far, and every manager's score each gameweek under them (the race is
   those scores added up; Parker, 6 Dec 2026: the grid was too far down the Table tab) */
export function motmPage(gridHtml) {
  return motmBlock() + motmHistory() + (gridHtml || '');
}
