/* League › Derbies: every named rivalry, its all-time series and biggest win, this season's meetings and what's next;
   the rivalries' records of all time at the top. */
import * as UI from '../../ui.js';
import { derbies, derbyRecords, scoreOf, winOf } from './data.js';
import { tap } from './overview.js';

const esc = UI.esc;
/* a meeting's gameweek, an earlier season's with its season ("2025/26 GW8"; this season's "GW8") */
const when = x => (x.cur ? '' : esc(x.season) + ' ') + 'GW' + x.g;

function seriesText(r) {
  const fa = UI.first(r.a), fb = UI.first(r.b), tot = r.aw + r.bw + r.dr;
  if (!tot) return { lead: 'First ever meeting', rec: '' };
  /* the record is a figure; the drawn games a word beside it in the line's own font (no prose in Barlow, wave 6) */
  const dr = r.dr ? r.dr + ' drawn' : '';
  if (r.aw > r.bw) return { lead: fa + ' leads', rec: r.aw + '-' + r.bw, dr };
  if (r.bw > r.aw) return { lead: fb + ' leads', rec: r.bw + '-' + r.aw, dr };
  return { lead: 'Series level', rec: r.aw + '-' + r.bw, dr };
}

function card(r, me) {
  const s = seriesText(r), tot = r.aw + r.bw + r.dr;
  /* in a comparison you are blue and they are grey; a neutral pair reads lilac against grey */
  /* (the bar tokens of 01-tokens.css; --pal-hi and --pal-lo exist only in a trial palette, where a neutral pair reads bright against dim) */
  const aCol = r.a === me ? 'var(--bar-you)' : 'var(--pal-hi,var(--p300))', bCol = r.b === me ? 'var(--bar-you)' : r.a === me ? 'var(--bar-them)' : 'var(--pal-lo,var(--opp))';
  const ca = r.b === me ? 'var(--bar-them)' : aCol;
  /* one name per person (wave 6): the manager's first name under his crest, no team name in the list */
  const side = (t, cls) => '<span class="sd ' + cls + (t === me ? ' me' : '') + '"' + tap(t, t) + '>' + UI.crest(t, 40) + '<b class="t-lab">' + esc(UI.first(t)) + '</b></span>';
  const bar = tot ? '<div class="srb" role="img" aria-label="All-time: ' + esc(UI.first(r.a)) + ' ' + r.aw + ' wins, ' + esc(UI.first(r.b)) + ' ' + r.bw + ' wins, ' + r.dr + ' drawn">'
    + '<i style="flex:' + r.aw + ';background:' + ca + '"></i>' + (r.dr ? '<i style="flex:' + r.dr + ';background:var(--line)"></i>' : '') + '<i style="flex:' + r.bw + ';background:' + bCol + '"></i></div>'
    + '<div class="srl n"><span>' + r.aw + '</span><span>' + r.bw + '</span></div>' : '';
  const meta = [];
  if (r.thisGw) {
    const sc = scoreOf(r.thisGw), flip = r.thisGw.Home !== r.a, l = flip ? sc.a : sc.h, rt = flip ? sc.h : sc.a;
    const wm = UI.week().mode, mode = wm === 'prov' ? 'Full time, provisional' : wm === 'live' ? 'Live' : null;
    let txt;
    if (mode) txt = '<b class="n">' + l + '-' + rt + '</b> <span class="' + (D.provOver ? '' : 'live-c') + '">' + mode.toLowerCase() + '</span>';
    else { const w = mpxWinPct(winOf(r.thisGw)), pa = flip ? w.a : w.h, pb = flip ? w.h : w.a; txt = 'GW' + D.gw + ' · ' + esc(UI.first(r.a)) + ' ' + pa + '%, ' + esc(UI.first(r.b)) + ' ' + pb + '% to win'; }
    meta.push('<span class="m now"><em>This week</em>' + txt + '</span>');
  } else if (r.next) {
    const d = gwDeadline(num(r.next.GW));
    meta.push('<span class="m"><em>Next</em>GW' + num(r.next.GW) + (d ? ' · ' + esc(UI.day(d)) : '') + '</span>');
  } else meta.push('<span class="m"><em>Next</em>not scheduled this season</span>');
  /* the biggest win of all time (6 Dec 2026), an earlier season's with its season; a shared one says so, each win on
     its own line under the label, the newest first */
  const win = w => esc(UI.first(w.w)) + ' by ' + w.m + ', <span class="n">' + w.ws + '-' + w.ls + '</span> in ' + when(w);
  if (r.big && r.big.joint) meta.push('<span class="m jt"><em>Joint biggest win</em>' + r.big.wins.map(w => '<span class="l">' + win(w) + '</span>').join('') + '</span>');
  else if (r.big) meta.push('<span class="m"><em>Biggest win</em>' + win(r.big.wins[0]) + '</span>');
  else if (r.ever.length) meta.push('<span class="m"><em>Biggest win</em>none yet, all square</span>');
  const meets = r.playedFx.map(f => { const flip = f.Home !== r.a, h = num(f['Home pts']), a = num(f['Away pts']); return 'GW' + num(f.GW) + ' <span class="n">' + (flip ? a + '-' + h : h + '-' + a) + '</span>'; });
  const go = r.fxIdx >= 0 ? ' data-go="#/matchday/matchup/' + r.fxIdx + '"' : '';
  return '<article class="card lg-derby' + (r.thisGw ? ' wk' : '') + (r.nm ? '' : ' un') + (r.a === me || r.b === me ? ' mine' : '') + '">'
    + '<div class="hd"><h3 class="wide">' + esc(r.nm || 'Unnamed pairing') + '</h3>' + (go ? '<a class="lg-more"' + go + ' href="#/matchday/matchup/' + r.fxIdx + '">Matchup ' + UI.icon('chev', 14, 'currentColor', 2.4) + '</a>' : '') + '</div>'
    /* the record sits on the names' baseline (one line, one baseline: the row is aligned on each column's last line, so
       the drawn games and the bar go under it, in a row of their own) */
    + '<div class="vs">' + side(r.a, 'l') + '<div class="mid"><span class="k">All-time</span><b>' + esc(s.lead) + '</b><span class="rec n">' + esc(s.rec) + '</span></div>' + side(r.b, 'r')
    + (s.dr || bar ? '<div class="mb">' + (s.dr ? '<span class="t-meta">' + esc(s.dr) + '</span>' : '') + bar + '</div>' : '') + '</div>'
    + '<div class="meta"><span class="m"><em>This season</em>' + (r.played ? r.played + (r.played === 1 ? ' meeting' : ' meetings') + ': ' + meets.join(', ') : 'no meetings yet') + (r.n ? ' · ' + r.n + ' scheduled' : '') + '</span>' + meta.join('') + '</div>'
    + '</article>';
}

/* the named rivalries' records of all time, once at the top (Parker, 6 Dec 2026: "Also Baha has the joint highest
   ever"): a row per record, its label and figure on one baseline, a line per holder under it, the newest first; a
   shared record says so */
export function recordsBlock() {
  const R = derbyRecords();
  if (!R.big && !R.hi) return '';
  const line = (t, s, os, o, x) => '<span class="t-meta w">' + UI.crest(t, 16) + '<span>' + esc(UI.first(t)) + ' <span class="n">' + s + '-' + os + '</span> ' + esc(UI.first(o)) + ', ' + when(x) + '</span></span>';
  const row = (lab, rec, fig, ln) => '<div class="lg-drec"><span class="r1"><b class="t-lab">' + (rec.who.length > 1 ? 'Joint ' + lab.toLowerCase() : lab) + '</b><b class="t-fig">' + fig + '</b></span>'
    + rec.who.slice(0, 3).map(ln).join('') + (rec.who.length > 3 ? '<span class="t-meta w">and ' + (rec.who.length - 3) + ' more</span>' : '') + '</div>';
  return UI.sh('Derby records') + '<section class="card lg-drecs" aria-label="Derby records">'
    + (R.big ? row('Biggest win', R.big, '+' + R.big.v, x => line(x.w, x.ws, x.ls, x.l, x)) : '')
    + (R.hi ? row('Highest score', R.hi, R.hi.v, x => line(x.t, x.s, x.os, x.o, x)) : '')
    + '</section>';
}

export function derbiesPage() {
  const rows = derbies(), me = UI.you();
  const named = rows.filter(r => r.nm), un = rows.filter(r => !r.nm), wkN = named.filter(r => r.thisGw).length;
  return recordsBlock() + UI.sh('Named rivalries', { aside: named.length + ' named' + (wkN ? ' · ' + wkN + ' this week' : '') })
    + named.map(r => card(r, me)).join('')
    + (un.length ? '<details class="lg-un"><summary class="sh"><h2>Still unnamed</h2><span class="aside">' + un.length + ' pairings ' + UI.icon('chev', 14, 'var(--tx3)', 2.4) + '</span></summary>' + un.map(r => card(r, me)).join('') + '</details>' : '')
    + '<p class="lg-cap">All-time records include the league’s earlier seasons.</p>';
}
