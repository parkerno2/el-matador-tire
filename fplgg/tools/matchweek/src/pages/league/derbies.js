/* League › Derbies: this season's records at the top, then every named rivalry, its all-time series and biggest win,
   this season's meetings and what's next. Wave 11 (the audit: 4,900 px, "7-3" three times on a card): the page is three
   bounded boxes, the records, the named rivalries and the unnamed pairings (folded); a rivalry is one row of its box,
   both managers in their crest lanes at the row's edges, the series said once, as the row's figure. 8 Dec 2026 (Parker:
   "The season records thing is being repeated there, but it's so far down it's probably not going to show up. I think
   it should probably be at the top of derbies"): the Season records box left the Table tab for the top of this page,
   in place of the Derby records box, whose two lines All-time's Records already holds. */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';   /* the bounded box and the crest lane (wave 11) */
import { derbies, records, scoreOf, winOf } from './data.js';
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
  const meets = r.playedFx.map(f => { const flip = f.Home !== r.a, h = num(f['Home pts']), a = num(f['Away pts']); return 'GW' + num(f.GW) + ' <span class="n">' + (flip ? UI.int(a) + '-' + UI.int(h) : UI.int(h) + '-' + UI.int(a)) + '</span>'; });
  meta.push('<span class="m"><em>This season</em>' + (r.played ? meets.join(', ') : 'no meetings yet' + (r.n ? ', <span class="n">' + r.n + '</span> to play' : '')) + '</span>');
  if (r.thisGw) {
    const sc = scoreOf(r.thisGw), flip = r.thisGw.Home !== r.a, l = flip ? sc.a : sc.h, rt = flip ? sc.h : sc.a;
    const wm = UI.week().mode, mode = wm === 'final' ? 'Full time' : wm === 'prov' ? 'Full time, provisional' : wm === 'live' ? 'Live' : null;
    let txt;
    if (mode) txt = '<span class="n">' + UI.int(l) + '-' + UI.int(rt) + '</span> <span class="' + (wm === 'live' ? 'live-c' : '') + '">' + mode.toLowerCase() + '</span>';
    else { const w = mpxWinPct(winOf(r.thisGw)), pa = flip ? w.a : w.h, pb = flip ? w.h : w.a; txt = 'GW' + D.gw + ' · win chance <span class="n">' + pa + '%</span> v <span class="n">' + pb + '%</span>'; }   /* in the row's order, the left manager's first */
    meta.push('<span class="m now"><em>This week</em>' + txt + '</span>');
  } else if (r.next) {
    const d = gwDeadline(num(r.next.GW));
    meta.push('<span class="m"><em>Next</em>GW' + num(r.next.GW) + (d ? ' · ' + esc(UI.day(d)) : '') + '</span>');
  }
  /* the biggest win of all time (6 Dec 2026), an earlier season's with its season; a shared one is one Biggest win row
     with every win a line of its own, the newest first (the hands-on review, 8 Dec 2026: "Joint biggest win" broke in
     its column into a JOINT row above a BIGGEST WIN row, one win beside each, which read as two records) */
  const win = w => esc(UI.first(w.w)) + ' by ' + w.m + ', <span class="n">' + UI.int(w.ws) + '-' + UI.int(w.ls) + '</span> in ' + when(w);
  if (r.big && r.big.joint) meta.push('<span class="m jt"><em>Biggest win</em>' + r.big.wins.map(w => '<span class="l">' + win(w) + '</span>').join('') + '</span>');
  else if (r.big) meta.push('<span class="m"><em>Biggest win</em>' + win(r.big.wins[0]) + '</span>');
  else if (r.ever.length) meta.push('<span class="m"><em>Biggest win</em>none yet, all square</span>');
  const ln = [K.lane(r.a), K.lane(r.b)];
  return '<article class="lg-derby' + (r.thisGw ? ' wk' : '') + (r.nm ? '' : ' un') + (r.a === me || r.b === me ? ' mine' : '') + '"' + (ln[0] || ln[1] ? ' style="' + (ln[0] ? '--mcL:' + ln[0] + ';' : '') + (ln[1] ? '--mcR:' + ln[1] + ';' : '') + '"' : '') + '>'
    /* the rivalry's name heads its row; an unnamed pairing (its box says so) has a head only for its matchup link */
    + (r.nm || r.fxIdx >= 0 ? '<div class="hd"><h3 class="t-sec">' + esc(r.nm || (NAMED ? 'Unnamed pairing' : '')) + '</h3>'   /* a league with no names: the head holds the matchup link alone (its row says This week) */ + (r.fxIdx >= 0 ? '<a class="lg-more" href="#/matchday/matchup/' + r.fxIdx + '">Matchup' + UI.icon('chev', 14, 'currentColor', 2.4) + '</a>' : '') + '</div>' : '')
    + '<div class="vs" role="group" aria-label="' + esc(s.lead) + '">' + side(r.a, 'l')
    + '<span class="mid">' + (s.fig ? '<b class="t-fig rec">' + s.fig + '</b>' : '<span class="k-vs">v</span>') + '<span class="t-meta">' + esc(s.sub) + '</span></span>' + side(r.b, 'r') + '</div>'
    + '<div class="meta t-meta">' + meta.join('') + '</div>'
    + '</article>';
}

/* this season's records (wave 11: a bounded box, a row a record on the kit's zones; on the Table tab until 8 Dec 2026):
   the highest score, the lowest, the biggest win and the closest, finished gameweeks only. The record's name, its figure
   on the name's baseline, a line per holder under it (three at most, then how many more); the crest lane in the
   holder's colour when one manager holds it */
export function seasonRecords() {
  const R = records();
  if (!R.hi) return '';
  const who = (list, fmt) => {
    const by = {}; list.forEach(x => { (by[x.t] = by[x.t] || []).push(x); });
    const ks = Object.keys(by);
    return { one: ks.length === 1 ? ks[0] : null, html: ks.slice(0, 3).map(t => '<span class="lg-hw">' + UI.crest(t, 16) + '<span>' + esc(UI.first(t)) + ' · ' + by[t].map(fmt).join(', ') + '</span></span>').join('') + (ks.length > 3 ? '<span class="lg-hw more">and ' + (ks.length - 3) + ' more</span>' : '') };
  };
  const row = (lab, fig, w) => K.boxRow({ team: w.one, cls: 'lg-rec', name: lab, sub: w.html, fig });
  const vs = x => '<span class="n">' + UI.int(x.s) + '-' + UI.int(x.os) + '</span> v ' + esc(UI.first(x.o)) + ', GW' + x.g;
  return K.box({ title: 'Season records', cls: 'lg-recs', id: 'lg-recs', foot: 'Finished gameweeks only.', body:
    row('Highest score', UI.int(R.hi.v), who(R.hi.who, x => 'GW' + x.g))
    + row('Lowest score', UI.int(R.lo.v), who(R.lo.who, x => 'GW' + x.g))
    + (R.big ? row('Biggest win', '+' + R.big.v, who(R.big.who, vs)) : '')
    + (R.close ? row('Closest win', '+' + R.close.v, who(R.close.who, vs)) : '') });
}

/* a league with no named derbies (wave 12: "no named derbies: Derbies shows the head-to-head series between every
   pair, with no names"): one box of every pairing, this week's meetings first; in a league of more than eight (more than
   28 pairs) the pairings that do not meet this week fold under it, so the page stays a page */
const NAMED = typeof MATCH !== 'undefined' && MATCH && Object.keys(MATCH).length > 0;
const FOLD_OVER = 28;
export function derbiesPage() {
  const rows = derbies(), me = UI.you();
  const named = rows.filter(r => r.nm), un = rows.filter(r => !r.nm), wkN = named.filter(r => r.thisGw).length;
  const CHEV = UI.icon('chev', 14, 'var(--tx3)', 2.4);
  const fold = (title, list) => '<details class="k-box lg-un"><summary class="k-box-h"><h2 class="t-sec">' + title + '</h2><span class="k-box-s t-meta"><span class="n">' + list.length + '</span> pairings ' + CHEV + '</span></summary><div class="k-box-b">' + list.map(r => card(r, me)).join('') + '</div></details>';
  const cap = typeof HISTORY !== 'undefined' && Array.isArray(HISTORY) && HISTORY.length ? '<p class="lg-cap t-meta">All-time series and biggest wins include the league’s earlier seasons.</p>' : '';
  if (!NAMED) {
    const wk = rows.filter(r => r.thisGw), rest = rows.filter(r => !r.thisGw), folds = rows.length > FOLD_OVER;
    const shown = folds ? wk : rows;
    return seasonRecords()
      + (shown.length ? K.box({ title: 'Head to head', aside: '<span class="n">' + rows.length + '</span> pairings' + (wk.length ? ' · <span class="n">' + wk.length + '</span> this week' : ''), cls: 'lg-derbies', id: 'lg-derbies', body: shown.map(r => card(r, me)).join('') }) : '')
      + (folds && rest.length ? fold(wk.length ? 'Every other pairing' : 'Every pairing', rest) : '')
      + cap;
  }
  return seasonRecords()
    + (named.length ? K.box({ title: 'Named rivalries', aside: '<span class="n">' + named.length + '</span> named' + (wkN ? ' · <span class="n">' + wkN + '</span> this week' : ''), cls: 'lg-derbies', id: 'lg-derbies', body: named.map(r => card(r, me)).join('') }) : '')
    + (un.length ? fold('Still unnamed', un) : '')
    + cap;
}
