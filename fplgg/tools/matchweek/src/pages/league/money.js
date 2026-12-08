/* League › Money's sections, under the table since wave 6 (5 Dec 2026; the tab went, the second review's lanes): Manager
   of the Month month by month, the Baha market (not in the demo), the pot. Who held each prize was the podium's and the
   prize tiles' again, so it went. Managers by first name. */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';   /* the bounded box and the crest lane (wave 11) */
import { table, halfway, motm, payouts, periodTotals, periodState, odds, oddsReady, pctTxt, bahaTeam, PAY, POT, money, perName, dayWord, koOf, words, curPeriodIdx, begun } from './data.js';
import { DEMO } from '../../data/tabs.js';   /* the market is about a real person: not in the demo (S1, 11 Oct 2026) */

const esc = UI.esc;
/* a row that opens the manager sheet (as overview.js has it; not imported from there: overview.js imports this file) */
const tap = (team, label) => ' data-open="manager:' + esc(team) + '" role="button" tabindex="0" aria-label="' + esc(label) + '"';

/* the months (wave 11: a bounded box, a row a month on the kit's zones): the month and its gameweeks, the winner (or
   this month's leader, or the favourite before a point) with his line, the prize once it is paid; the crest lane in
   his colour. A month to come is a quiet row with its start */
export function motmHistory() {
  const cur = curPeriodIdx(), me = UI.you(), m = motm();
  const blank = '<span class="lg-nocr" aria-hidden="true"></span>';
  const rows = PERIODS.map((p, i) => {
    const st = periodState(p), range = 'GW' + p[1] + '-' + p[2];
    if (st.complete) {
      const t = periodTotals(p), order = Object.keys(t).sort((a, b) => t[b] - t[a]), top = t[order[0]], winners = order.filter(x => t[x] === top), next = order.find(x => t[x] < top);
      return K.boxRow({ team: winners.length === 1 ? winners[0] : null, you: winners.includes(me), cls: 'lg-mrow won', lead: winners.map(w => UI.crest(w, 24)).join(''),
        name: perName(p), sub: '<span class="n">' + range + '</span> · ' + esc(winners.map(UI.first).join(' and ')) + ', <span class="n">' + top + '</span> points' + (next ? ', <span class="n">' + (top - t[next]) + '</span> clear of ' + esc(UI.first(next)) : ''),
        figHTML: '<b class="t-sfig amt">' + money(PAY.motm) + '</b>' });
    }
    if (i === cur) {
      const lead = m.rows.slice().sort((a, b) => b.banked - a.banked)[0], fav = m.rows.slice().sort((a, b) => b.win - a.win)[0], who = m.anyBanked ? lead : fav;
      const line = m.anyBanked ? esc(UI.first(lead.t)) + ' leads on <span class="n">' + lead.banked + '</span>'   /* how many are played: the race's own line */
        : esc(UI.first(fav.t)) + ' favourites, <span class="n">' + Math.round(fav.win * 100) + '%</span> · starts ' + esc(dayWord(koOf(p[1], 'first')));
      return K.boxRow({ team: who.t, you: who.t === me, cls: 'lg-mrow cur', lead: UI.crest(who.t, 24), name: perName(p), sub: '<span class="n">' + range + '</span> · ' + line,
        ctx: '<span class="chip ' + (m.anyBanked ? 'sub' : 'mute') + '">' + (m.anyBanked ? 'Leading' : 'Next') + '</span>' });
    }
    const d = koOf(p[1], 'first');
    return K.boxRow({ cls: 'lg-mrow up', lead: blank, name: perName(p), sub: '<span class="n">' + range + '</span> · starts ' + (d ? esc(UI.day(d)) : 'GW' + p[1]) });
  }).join('');
  const won = PERIODS.filter(p => periodState(p).complete).length;
  return K.box({ title: 'Manager of the Month', aside: '<span class="n">' + won + '</span> of <span class="n">9</span> paid', body: rows, cls: 'lg-mhist', id: 'lg-mhist' });
}

export function market() {
  if (DEMO) return '';
  const t = bahaTeam(), ready = oddsReady(), od = ready ? odds() : null;
  if (!od) return K.box({ title: 'The Baha market', cls: 'lg-mkt-card', body: '<div class="lg-mkt"><div class="dial wait"><span class="in"><b class="n">' + UI.waitN() + '</b><span>chance</span></span></div><div class="q"><b>Will Baha finish 8th?</b><span class="sub">Pricing 5,000 simulated seasons…</span></div></div>' });
  const v = od.last[t] || 0, hot = v >= 25;
  const ranked = Object.keys(od.last).sort((a, b) => od.last[b] - od.last[a]);
  const top = ranked.slice(0, 3);
  if (!top.includes(t)) top.push(t);
  const mx = Math.max(1, ...top.map(x => od.last[x]));
  const verdict = v >= 50 ? 'Trending wooden spoon' : v >= 25 ? 'Genuinely in danger' : v >= 5 ? 'Worth watching' : 'Safe for now';
  const mine = UI.you();
  return K.box({ title: 'The Baha market', aside: 'Resolves at GW38', cls: 'lg-mkt-card', foot: 'Chance of finishing 8th.', body: '<div class="lg-mkt">'
    + '<div class="dial' + (hot ? ' hot' : '') + '" style="--v:' + Math.min(100, v).toFixed(1) + '" role="img" aria-label="' + esc(pctTxt(v)) + ' chance"><span class="in"><b class="n">' + (v > 0 && v < 1 ? '<1%' : pctTxt(v)) + '</b><span>chance</span></span></div>'
    + '<div class="q"><b>Will Baha finish 8th?</b><span class="sub">Most likely 8th: ' + esc(UI.first(ranked[0])) + ', ' + pctTxt(od.last[ranked[0]]) + '.</span><span class="vd' + (hot ? ' hot' : '') + '">' + verdict + '</span></div></div>'
    + '<div class="lg-odds">' + top.map(x => '<div class="r k-lane' + (x === t ? ' baha' : '') + (x === mine ? ' you' : '') + '"' + K.tab(x) + tap(x, x + ', ' + pctTxt(od.last[x]) + ' to finish 8th') + '>' + UI.crest(x, 20) + '<span class="nm">' + esc(UI.first(x)) + '</span><span class="bar"><i style="width:' + Math.max(1.5, od.last[x] / mx * 100).toFixed(1) + '%"></i></span><b class="n">' + pctTxt(od.last[x]) + '</b></div>').join('') + '</div>' });
}

export function pot() {
  const parts = [
    { lab: '1st', amt: PAY.first, cls: 'p1' }, { lab: '2nd', amt: PAY.second, cls: 'p2' }, { lab: '3rd', amt: PAY.third, cls: 'p3' },
    { lab: 'Top at GW19', amt: PAY.half, cls: 'p4' }, { lab: 'Manager of the Month, 9\u00a0×\u00a0' + money(PAY.motm), amt: PAY.motm * 9, cls: 'p5' },
  ];
  /* wave 11: a bounded box; what is paid and still to win is the prize pool's line, said once */
  return K.box({ title: 'The pot', cls: 'lg-pot', id: 'lg-pot', body: '<div class="k-box-p">'
    + '<div class="eq"><b class="n">' + money(PAY.buyin) + '</b><span>buy-in</span><i>×</i><b class="n">' + Object.keys(TEAMS).length + '</b><span>managers</span><i>=</i><b class="n gold-c">' + money(POT) + '</b></div>'
    + '<div class="split" role="img" aria-label="How the pot is split">' + parts.map(p => '<i class="' + p.cls + '" style="flex:' + p.amt + '"></i>').join('') + '</div>'
    + '<div class="rows">' + parts.map(p => '<div class="r"><i class="' + p.cls + '"></i><span>' + esc(p.lab) + '</span><b class="n">' + money(p.amt) + '</b><em class="n">' + Math.round(p.amt / POT * 1000) / 10 + '%</em></div>').join('') + '</div></div>' });
}
