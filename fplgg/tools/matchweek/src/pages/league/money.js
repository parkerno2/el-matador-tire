/* League › Money's sections, under the table since wave 6 (5 Dec 2026; the tab went, the second review's lanes): Manager
   of the Month month by month, the Baha market (not in the demo), the pot. Who held each prize was the podium's and the
   prize tiles' again, so it went. Managers by first name. */
import * as UI from '../../ui.js';
import { table, halfway, motm, payouts, periodTotals, periodState, odds, oddsReady, pctTxt, bahaTeam, PAY, POT, money, perName, dayWord, koOf, words, curPeriodIdx, begun } from './data.js';
import { DEMO } from '../../data/tabs.js';   /* the market is about a real person: not in the demo (S1, 11 Oct 2026) */

const esc = UI.esc;
/* a row that opens the manager sheet (as overview.js has it; not imported from there: overview.js imports this file) */
const tap = (team, label) => ' data-open="manager:' + esc(team) + '" role="button" tabindex="0" aria-label="' + esc(label) + '"';

export function motmHistory() {
  const cur = curPeriodIdx(), me = UI.you(), m = motm();
  const rows = PERIODS.map((p, i) => {
    const st = periodState(p), range = 'GW' + p[1] + '-' + p[2];
    const head = '<span class="per"><b>' + esc(perName(p)) + '</b><span class="n">' + range + '</span></span>';
    let body, tag, cls = '';
    if (st.complete) {
      const t = periodTotals(p), order = Object.keys(t).sort((a, b) => t[b] - t[a]), top = t[order[0]], winners = order.filter(x => t[x] === top), next = order.find(x => t[x] < top);
      body = '<span class="w">' + winners.map(w => UI.crest(w, 24)).join('') + '<span class="tx"><b' + (winners.includes(me) ? ' class="you-c"' : '') + '>' + esc(winners.map(UI.first).join(' and ')) + '</b><span>' + top + ' points' + (next ? ' · ' + (top - t[next]) + ' clear of ' + esc(UI.first(next)) : '') + '</span></span></span>';
      tag = '<span class="amt n">' + money(PAY.motm) + '</span>'; cls = 'won';
    } else if (i === cur) {
      const lead = m.rows.slice().sort((a, b) => b.banked - a.banked)[0], fav = m.rows.slice().sort((a, b) => b.win - a.win)[0];
      if (m.anyBanked) body = '<span class="w">' + UI.crest(lead.t, 24) + '<span class="tx"><b' + (lead.t === me ? ' class="you-c"' : '') + '>' + esc(UI.first(lead.t)) + '</b><span>leads on ' + lead.banked + ' · ' + m.gws.filter(x => x.st === 'done').length + ' of ' + m.gws.length + ' played</span></span></span>';
      else body = '<span class="w">' + UI.crest(fav.t, 24) + '<span class="tx"><b' + (fav.t === me ? ' class="you-c"' : '') + '>' + esc(UI.first(fav.t)) + '</b><span>favourites, ' + Math.round(fav.win * 100) + '% · starts ' + esc(dayWord(koOf(p[1], 'first'))) + '</span></span></span>';
      tag = '<span class="chip ' + (m.anyBanked ? 'sub' : 'mute') + '">' + (m.anyBanked ? 'Leading' : 'Next') + '</span>'; cls = 'cur';
    } else {
      const d = koOf(p[1], 'first');
      body = '<span class="w up"><span class="tx"><span>Starts ' + (d ? esc(UI.day(d)) : 'GW' + p[1]) + '</span></span></span>';
      tag = ''; cls = 'up';
    }
    return '<div class="lg-mrow ' + cls + '">' + head + body + tag + '</div>';
  }).join('');
  const won = PERIODS.filter(p => periodState(p).complete).length;
  return UI.sh('Manager of the Month', { aside: won + ' of 9 paid' })
    + '<div class="card lg-mhist">' + rows + '</div>';
}

export function market() {
  if (DEMO) return '';
  const t = bahaTeam(), ready = oddsReady(), od = ready ? odds() : null;
  if (!od) return UI.sh('The Baha market') + '<div class="card lg-mkt"><div class="dial wait"><span class="in"><b class="n">' + UI.waitN() + '</b><span>chance</span></span></div><div class="q"><b>Will Baha finish 8th?</b><span class="sub">Pricing 5,000 simulated seasons…</span></div></div>';
  const v = od.last[t] || 0, hot = v >= 25;
  const ranked = Object.keys(od.last).sort((a, b) => od.last[b] - od.last[a]);
  const top = ranked.slice(0, 3);
  if (!top.includes(t)) top.push(t);
  const mx = Math.max(1, ...top.map(x => od.last[x]));
  const verdict = v >= 50 ? 'Trending wooden spoon' : v >= 25 ? 'Genuinely in danger' : v >= 5 ? 'Worth watching' : 'Safe for now';
  const mine = UI.you();
  return UI.sh('The Baha market', { aside: 'Resolves at GW38' })
    + '<div class="card lg-mkt-card"><div class="lg-mkt">'
    + '<div class="dial' + (hot ? ' hot' : '') + '" style="--v:' + Math.min(100, v).toFixed(1) + '" role="img" aria-label="' + esc(pctTxt(v)) + ' chance"><span class="in"><b class="n">' + (v > 0 && v < 1 ? '<1%' : pctTxt(v)) + '</b><span>chance</span></span></div>'
    + '<div class="q"><b>Will Baha finish 8th?</b><span class="sub">Most likely 8th: ' + esc(UI.first(ranked[0])) + ', ' + pctTxt(od.last[ranked[0]]) + '.</span><span class="vd' + (hot ? ' hot' : '') + '">' + verdict + '</span></div></div>'
    + '<div class="lg-odds">' + top.map(x => '<div class="r' + (x === t ? ' baha' : '') + (x === mine ? ' you' : '') + '" style="--tc:' + UI.tc(x) + '"' + tap(x, x + ', ' + pctTxt(od.last[x]) + ' to finish 8th') + '>' + UI.crest(x, 20) + '<span class="nm">' + esc(UI.first(x)) + '</span><span class="bar"><i style="width:' + Math.max(1.5, od.last[x] / mx * 100).toFixed(1) + '%"></i></span><b class="n">' + pctTxt(od.last[x]) + '</b></div>').join('') + '</div>'
    + '<div class="foot">Chance of finishing 8th.</div></div>';
}

export function pot() {
  const parts = [
    { lab: '1st', amt: PAY.first, cls: 'p1' }, { lab: '2nd', amt: PAY.second, cls: 'p2' }, { lab: '3rd', amt: PAY.third, cls: 'p3' },
    { lab: 'Top at GW19', amt: PAY.half, cls: 'p4' }, { lab: 'Manager of the Month, 9\u00a0×\u00a0' + money(PAY.motm), amt: PAY.motm * 9, cls: 'p5' },
  ];
  const P = payouts();
  return UI.sh('The pot') + '<div class="card lg-pot pad">'
    + '<div class="eq"><b class="n">' + money(PAY.buyin) + '</b><span>buy-in</span><i>×</i><b class="n">' + Object.keys(TEAMS).length + '</b><span>managers</span><i>=</i><b class="n gold-c">' + money(POT) + '</b></div>'
    + '<div class="split" role="img" aria-label="How the pot is split">' + parts.map(p => '<i class="' + p.cls + '" style="flex:' + p.amt + '"></i>').join('') + '</div>'
    + '<div class="rows">' + parts.map(p => '<div class="r"><i class="' + p.cls + '"></i><span>' + esc(p.lab) + '</span><b class="n">' + money(p.amt) + '</b><em class="n">' + Math.round(p.amt / POT * 1000) / 10 + '%</em></div>').join('') + '</div>'
    + '<p class="sub">' + money(P.paid) + ' paid so far, ' + money(P.left) + ' still to win.</p></div>';
}
