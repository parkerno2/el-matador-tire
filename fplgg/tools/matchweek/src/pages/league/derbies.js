/* League › Derbies: every named rivalry, its all-time series and biggest win, this season's meetings and what's next;
   the rivalries' records of all time at the top. Wave 11 (the audit: 4,900 px, "7-3" three times on a card): the page
   is three bounded boxes, the records, the named rivalries and the unnamed pairings (folded); a rivalry is one row of
   its box, both managers in their crest lanes at the row's edges, the series said once, as the row's figure. */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';   /* the bounded box and the crest lane (wave 11) */
import { derbies, derbyRecords, scoreOf, winOf } from './data.js';
import { tap } from './overview.js';

const esc = UI.esc;
/* a meeting's gameweek, an earlier season's with its season ("2025/26 GW8"; this season's "GW8") */
const when = x => (x.cur ? '' : esc(x.season) + ' ') + 'GW' + x.g;

/* the all-time series, said once (wave 11): the two win counts in the row's own order (the left manager's first), the
   leader's bold and the trailer's regular as a result's are, the drawn games a word under it in the line's own font */
function seriesText(r) {
  const tot = r.aw + r.bw + r.dr;
  if (!tot) return { fig: '', sub: 'First ever meeting', lead: UI.first(r.a) + ' and ' + UI.first(r.b) + ' have never met' };
  const lead = r.aw > r.bw ? UI.first(r.a) + ' leads ' + r.aw + '-' + r.bw : r.bw > r.aw ? UI.first(r.b) + ' leads ' + r.bw + '-' + r.aw : 'Series level at ' + r.aw + '-' + r.bw;
  return { fig: '<span' + (r.aw < r.bw ? ' class="lost"' : '') + '>' + r.aw + '</span><i>-</i><span' + (r.bw < r.aw ? ' class="lost"' : '') + '>' + r.bw + '</span>', sub: 'all-time' + (r.dr ? ', ' + r.dr + ' drawn' : ''), lead };
}

function card(r, me) {
  const s = seriesText(r);
  /* one name per person (wave 6): the manager's first name beside his crest, no team name in the list */
  const side = (t, cls) => '<span class="sd ' + cls + (t === me ? ' me' : '') + '"' + tap(t, t) + '>' + (cls === 'l' ? UI.crest(t, 28) + '<b class="t-lab">' + esc(UI.first(t)) + '</b>' : '<b class="t-lab">' + esc(UI.first(t)) + '</b>' + UI.crest(t, 28)) + '</span>';
  const meta = [];
  /* this season: the meetings so far, each score in the row's order */
  const meets = r.playedFx.map(f => { const flip = f.Home !== r.a, h = num(f['Home pts']), a = num(f['Away pts']); return 'GW' + num(f.GW) + ' <span class="n">' + (flip ? a + '-' + h : h + '-' + a) + '</span>'; });
  meta.push('<span class="m"><em>This season</em>' + (r.played ? meets.join(', ') : 'no meetings yet' + (r.n ? ', <span class="n">' + r.n + '</span> to play' : '')) + '</span>');
  if (r.thisGw) {
    const sc = scoreOf(r.thisGw), flip = r.thisGw.Home !== r.a, l = flip ? sc.a : sc.h, rt = flip ? sc.h : sc.a;
    const wm = UI.week().mode, mode = wm === 'final' ? 'Full time' : wm === 'prov' ? 'Full time, provisional' : wm === 'live' ? 'Live' : null;
    let txt;
    if (mode) txt = '<span class="n">' + l + '-' + rt + '</span> <span class="' + (wm === 'live' ? 'live-c' : '') + '">' + mode.toLowerCase() + '</span>';
    else { const w = mpxWinPct(winOf(r.thisGw)), pa = flip ? w.a : w.h, pb = flip ? w.h : w.a; txt = 'GW' + D.gw + ' · win chance <span class="n">' + pa + '%</span> v <span class="n">' + pb + '%</span>'; }   /* in the row's order, the left manager's first */
    meta.push('<span class="m now"><em>This week</em>' + txt + '</span>');
  } else if (r.next) {
    const d = gwDeadline(num(r.next.GW));
    meta.push('<span class="m"><em>Next</em>GW' + num(r.next.GW) + (d ? ' · ' + esc(UI.day(d)) : '') + '</span>');
  }
  /* the biggest win of all time (6 Dec 2026), an earlier season's with its season; a shared one says so, each win on
     its own line under the label, the newest first */
  const win = w => esc(UI.first(w.w)) + ' by ' + w.m + ', <span class="n">' + w.ws + '-' + w.ls + '</span> in ' + when(w);
  if (r.big && r.big.joint) meta.push('<span class="m jt"><em>Joint biggest win</em>' + r.big.wins.map(w => '<span class="l">' + win(w) + '</span>').join('') + '</span>');
  else if (r.big) meta.push('<span class="m"><em>Biggest win</em>' + win(r.big.wins[0]) + '</span>');
  else if (r.ever.length) meta.push('<span class="m"><em>Biggest win</em>none yet, all square</span>');
  const ln = [K.lane(r.a), K.lane(r.b)];
  return '<article class="lg-derby' + (r.thisGw ? ' wk' : '') + (r.nm ? '' : ' un') + (r.a === me || r.b === me ? ' mine' : '') + '"' + (ln[0] || ln[1] ? ' style="' + (ln[0] ? '--mcL:' + ln[0] + ';' : '') + (ln[1] ? '--mcR:' + ln[1] + ';' : '') + '"' : '') + '>'
    /* the rivalry's name heads its row; an unnamed pairing (its box says so) has a head only for its matchup link */
    + (r.nm || r.fxIdx >= 0 ? '<div class="hd"><h3 class="t-sec">' + esc(r.nm || 'Unnamed pairing') + '</h3>' + (r.fxIdx >= 0 ? '<a class="lg-more" href="#/matchday/matchup/' + r.fxIdx + '">Matchup' + UI.icon('chev', 14, 'currentColor', 2.4) + '</a>' : '') + '</div>' : '')
    + '<div class="vs" role="group" aria-label="' + esc(s.lead) + '">' + side(r.a, 'l')
    + '<span class="mid">' + (s.fig ? '<b class="t-fig rec">' + s.fig + '</b>' : '<span class="k-vs">v</span>') + '<span class="t-meta">' + esc(s.sub) + '</span></span>' + side(r.b, 'r') + '</div>'
    + '<div class="meta t-meta">' + meta.join('') + '</div>'
    + '</article>';
}

/* the named rivalries' records of all time, once at the top (Parker, 6 Dec 2026: "Also Baha has the joint highest
   ever"): a row per record, its label and figure on one baseline, a line per holder under it, the newest first; a
   shared record says so. Wave 11: a bounded box; one holder's record in his crest lane */
export function recordsBlock() {
  const R = derbyRecords();
  if (!R.big && !R.hi) return '';
  const line = (t, s, os, o, x) => '<span class="t-meta w">' + UI.crest(t, 16) + '<span>' + esc(UI.first(t)) + ' <span class="n">' + s + '-' + os + '</span> ' + esc(UI.first(o)) + ', ' + when(x) + '</span></span>';
  const row = (lab, rec, fig, ln, who) => { const one = new Set(rec.who.map(who)).size === 1 ? who(rec.who[0]) : null;
    return '<div class="lg-drec k-lane"' + (one ? K.tab(one) : '') + '><span class="r1"><b class="t-lab">' + (rec.who.length > 1 ? 'Joint ' + lab.toLowerCase() : lab) + '</b><b class="t-fig">' + fig + '</b></span>'
    + rec.who.slice(0, 3).map(ln).join('') + (rec.who.length > 3 ? '<span class="t-meta w">and ' + (rec.who.length - 3) + ' more</span>' : '') + '</div>'; };
  return K.box({ title: 'Derby records', cls: 'lg-drecs', id: 'lg-drecs', label: 'Derby records', body:
    (R.big ? row('Biggest win', R.big, '+' + R.big.v, x => line(x.w, x.ws, x.ls, x.l, x), x => x.w) : '')
    + (R.hi ? row('Highest score', R.hi, R.hi.v, x => line(x.t, x.s, x.os, x.o, x), x => x.t) : '') });
}

export function derbiesPage() {
  const rows = derbies(), me = UI.you();
  const named = rows.filter(r => r.nm), un = rows.filter(r => !r.nm), wkN = named.filter(r => r.thisGw).length;
  const CHEV = UI.icon('chev', 14, 'var(--tx3)', 2.4);
  return recordsBlock()
    + (named.length ? K.box({ title: 'Named rivalries', aside: '<span class="n">' + named.length + '</span> named' + (wkN ? ' · <span class="n">' + wkN + '</span> this week' : ''), cls: 'lg-derbies', id: 'lg-derbies', body: named.map(r => card(r, me)).join('') }) : '')
    + (un.length ? '<details class="k-box lg-un"><summary class="k-box-h"><h2 class="t-sec">Still unnamed</h2><span class="k-box-s t-meta"><span class="n">' + un.length + '</span> pairings ' + CHEV + '</span></summary><div class="k-box-b">' + un.map(r => card(r, me)).join('') + '</div></details>' : '')
    + '<p class="lg-cap t-meta">All-time records include the league’s earlier seasons.</p>';
}
