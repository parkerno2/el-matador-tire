/* Manager sheet: data-open="manager:<team>", another club's profile.
   Wave 6 (5 Dec 2026, the second review's items 13 and 10): the one context strip at the top (crest, team name, the
   manager, "8th · 4-0-9", form), then Overview / Squad / Results / All-time. The Season tab (luck, season numbers, his
   moves) went to the Stats tab: one row on the Overview opens Stats (wave 8: league-first, no manager to pick, so the row
   carries his Luck and all-play share, the League tab's numbers). His matchup is one 48 px row that opens the Matchup
   (the scoreboard lives on Home). Managers by first name in every list.
   The first-impression pass (7 Dec 2026; a new member found head to head in three places, each its own way): one line
   on the Overview, you against him from your side, this season's record and points and the all-time record ("You v
   Ravi: 1-0-1 this season (92-78) · 5-0-5 all-time"); his Luck in words; the Results table's Pos and xP keyed under it,
   no asterisk. */
import * as UI from '../ui.js';
import * as K from './kit.js';
import { allTime, managerOf, nameOf, f1, f2, pct } from '../alltime.js';
import { mark } from '../pages/league/alltime.js';
import { formStrip } from '../kit.js';   /* the one form indicator (the consistency pass, 5 Dec 2026) */
import { matchRow } from '../matchcard.js';   /* his matchup as one row, "GW14 v Ravi 16-17" (wave 6) */
import { contextStrip, mgrOf } from '../context.js';   /* the one context strip (wave 6) */
import { leaders } from '../data/insights.js';   /* the Stats row: his Luck and all-play share (wave 8) */
import { STATS as STAT, luckWord } from '../pages/stats/board.js';

const esc = UI.esc;
const gwFx = g => (D.fx || []).filter(f => num(f.GW) === g);

/* ---------- data ---------- */
function curFixture(team) { return gwFx(D.gw).find(f => f.Home === team || f.Away === team) || null; }
function nextFixture(team) {
  const cur = (D.fx || []).find(x => num(x.GW) === D.gw && (x.Home === team || x.Away === team) && !mscore(x).done);
  return cur || (typeof nextFixtureOf === 'function' ? nextFixtureOf(team) : null) || null;
}
const posAt = g => K.memo('pos|' + g, () => posAfter(g));
/* results: light for the header (no luck pass), full (league position after, xP) for the Results tab */
function results(team) {
  return K.memo('res|' + team, () => resFixtures(team).map(f => {
    const g = num(f.GW), home = f.Home === team, opp = home ? f.Away : f.Home;
    const my = effPtsOf(f, team), their = effPtsOf(f, opp), live = !fin(f.Finished);
    return { g, f, home, opp, my, their, live, res: my > their ? 'W' : my < their ? 'L' : 'D', nm: derbyName(f.Home, f.Away) };
  }));
}
function resultsFull(team) {
  const agg = (K.luck()[team] || { gws: {} }).gws || {};
  return results(team).map(r => Object.assign({}, r, { pos: posAt(r.g)[team], xp: agg[r.g] ? agg[r.g].x : null }));
}
const shortName = t => UI.first(t);   /* one name per person: the manager's first name in a list */
/* the one context strip (src/context.js): his crest, team name, the manager and what he is to you, record, form */
function header(team) {
  const me = UI.you(), cur = curFixture(team), oppNow = cur ? (cur.Home === team ? cur.Away : cur.Home) : null;
  const meta = esc(mgrOf(team)) + (team === me ? ' · you' : oppNow && oppNow === me ? ' · your opponent' : '');
  return '<header class="ms-cx">' + contextStrip(team, { meta }) + '</header>';
}

/* ---------- overview ---------- */
/* the row that opens Stats: his Luck and his all-play share as the Stats tab and the League tab show them; the label
   alone before a gameweek has finished */
export function statsRow(team) {
  const L = leaders(), has = L.gws.length && L.stats.luck && team in L.stats.luck.v;
  const meta = has ? 'Luck <span class="n">' + STAT.luck.fmt(team) + '</span>, ' + luckWord(L.stats.luck.v[team]) + ' · all-play <span class="n">' + STAT.ap.fmt(team) + '</span>' : '';
  return '<a class="ms-stats" href="#/stats"><b class="t-lab">Stats</b><span class="t-meta">' + meta + '</span>' + UI.icon('chev', 14, 'currentColor', 2.2) + '</a>';
}
/* you against him, from your side: this season's finished meetings (record and points), then the all-time record when
   earlier seasons add to it (alltime.js, the Derbies series); before a first meeting, when it is. '' on your own sheet */
export function youVs(team) {
  const me = UI.you(); if (!me || me === team || !TEAMS[me] || !TEAMS[team]) return '';
  const pair = f => (f.Home === me && f.Away === team) || (f.Home === team && f.Away === me);
  const met = (D.fx || []).filter(f => pair(f) && fin(f.Finished)), T = { w: 0, d: 0, l: 0, pf: 0, pa: 0 };
  met.forEach(f => { const my = num(f.Home === me ? f['Home pts'] : f['Away pts']), his = num(f.Home === me ? f['Away pts'] : f['Home pts']); T.pf += my; T.pa += his; T[my > his ? 'w' : my < his ? 'l' : 'd']++; });
  const a = managerOf(me), b = managerOf(team), at = a && b ? a.h2h[b.code] : null, atN = at ? at.w + at.d + at.l : 0;
  const n = v => '<span class="n">' + v + '</span>', bits = [];
  if (met.length) bits.push(n(T.w + '-' + T.d + '-' + T.l) + ' this season (' + n(T.pf + '-' + T.pa) + ')');
  if (atN > met.length) bits.push(n(at.w + '-' + at.d + '-' + at.l) + ' all-time');
  if (!bits.length) {
    const nx = (D.fx || []).filter(f => pair(f) && !fin(f.Finished)).sort((x, y) => num(x.GW) - num(y.GW))[0];
    if (!nx) return '';
    bits.push('first meeting ' + n('GW' + num(nx.GW)));
  }
  return '<div class="ms-stats ms-vs"><b class="t-lab">You v ' + esc(shortName(team)) + '</b><span class="t-meta">' + bits.join(' · ') + '</span></div>';
}
/* this gameweek's matchup, or his next once his week is over: one row from his side; then the row that opens Stats and
   your record against him */
function nextMatchCard(team) {
  const f = nextFixture(team);
  const stats = statsRow(team) + youVs(team);
  if (!f) return UI.sh('Next match') + UI.empty('Season finished', 'No more fixtures for ' + team + '.') + stats;
  return UI.sh(num(f.GW) === D.gw ? 'This gameweek' : 'Next match') + '<div class="ms-nx">' + matchRow(f, team) + stats + '</div>';
}
function lineup(team) {
  const as = autoSubs(team, true), xi = as.xi;
  if (!xi || xi.length < 11) return UI.sh('Lineup') + UI.empty('No lineup yet', 'Their XI shows once the squad is in.');
  const col = UI.teamColors(team), real = (D.ro || []).some(r => r.Team === team && r['GW XI'] === 'XI');
  const rows = ['FWD', 'MID', 'DEF', 'GKP'].map(pos => { const g = xi.filter(p => p.Pos === pos); return g.length ? '<div class="row">' + g.map(p => UI.plate(p, 64)).join('') + '</div>' : ''; }).join('');
  const inXi = new Set(xi.map(p => String(p.Code)));
  const bench = benchOf(team).filter(p => !inXi.has(String(p.Code))).concat(squadOf(team).filter(p => !inXi.has(String(p.Code)) && !benchOf(team).includes(p)));
  const subs = as.subs.length ? '<div class="ms-subs">' + as.subs.map(s => '<span><b>' + esc(s.inn.Player) + '</b> ' + (s.kind === 'likely' ? 'likely on' : 'on') + ' for ' + esc(s.out.Player) + '</span>').join('') + '</div>' : '';
  return UI.sh('Lineup', { aside: formation(xi).replace(/-/g, '-') + (real ? '' : ' · likely XI') })
    + '<div class="card ms-pitch" style="--pt:' + col.deep + '"><i class="ms-lines" aria-hidden="true"></i>' + rows + '</div>'
    + (bench.length ? '<div class="ms-bench"><span class="k">Bench</span>' + bench.map(p => '<button type="button" data-open="player:' + esc(p.Code) + '">' + UI.face(p, 30) + '<span>' + esc(p.Player) + '</span></button>').join('') + '</div>' : '')
    + subs;
}
function topScorer(team) {
  const ex = K.effXi(team), inEx = new Set(ex.map(p => String(p.Code)));
  const rows = squadOf(team).map(p => { const s = K.xiStarted(p.Code), cur = inEx.has(String(p.Code)) ? num(p['GW pts']) : 0; return { p, xi: s.xi + cur, bench: s.bench + (cur ? 0 : num(p['GW pts'])) }; })
    .sort((a, b) => b.xi - a.xi || ovrOf(b.p) - ovrOf(a.p));
  const h = rows[0]; if (!h || !h.xi) return '';
  const sec = rows[1];
  return UI.sh('Top scorer', { aside: 'started weeks only' }) + '<div class="card ms-top"><span class="ms-tp">' + UI.plate(h.p, 104) + '</span><div class="ms-tt">'
    + '<b class="wide">' + esc(h.p.Player) + '</b><span class="sub">' + esc(K.clubName(h.p.Club)) + ' · ' + esc(K.POSNAME[h.p.Pos] || h.p.Pos) + '</span>'
    + '<div class="ms-tn"><b class="n">' + h.xi + '</b><span>points in the XI</span></div>'
    + '<span class="sub">' + (h.bench ? h.bench + ' more left on the bench · ' : '') + 'season total ' + seasonTot(h.p) + '</span>'
    + (sec && sec.xi ? '<span class="sub">Next: ' + esc(sec.p.Player) + ', ' + sec.xi + '</span>' : '') + '</div></div>';
}

/* ---------- squad ---------- */
function gwBubble(p) {
  if (fxStarted(p.Club)) return '<span class="pb ' + (fxFinished(p.Club) ? 'bk' : 'lv') + '">' + Math.round(num(p['GW pts']) + ((D.pbonus || {})[String(p.Code)] || 0)) + '</span>';
  const e = D.hasEP ? epOf(p.Code) : null;
  return '<span class="pb pj">' + (e === null ? '-' : K.f1(e)) + '</span>';
}
function squadPanel(team) {
  const sq = squadOf(team); if (!sq.length) return UI.empty('No squad', 'This team has no players listed.');
  const inXi = new Set(K.effXi(team).map(p => String(p.Code)));
  const grp = ['GKP', 'DEF', 'MID', 'FWD'].map(pos => {
    const ps = sq.filter(p => p.Pos === pos).sort((a, b) => (inXi.has(String(b.Code)) - inXi.has(String(a.Code))) || num(b['Season pts']) - num(a['Season pts']));
    if (!ps.length) return '';
    return UI.sh(K.POSPL[pos], { aside: ps.length + '' }) + '<div class="card">' + ps.map(p => '<div class="row tap ms-pl" data-open="player:' + esc(p.Code) + '">'
      + UI.face(p, 38) + '<div class="ms-pn"><span class="ms-pnt"><b class="ell">' + esc(p.Player) + '</b>' + UI.statusChip(p) + '</span><span class="sub ell">' + esc(K.clubName(p.Club)) + ' · ' + (inXi.has(String(p.Code)) ? 'XI' : 'bench') + ' · OVR ' + dynOvr(p) + '</span></div>'
      + '<div class="ms-ps"><b class="n">' + seasonTot(p) + '</b><span>season</span></div>' + gwBubble(p) + '</div>').join('') + '</div>';
  }).join('');
  return grp + clubGrid(team);
}
function clubGrid(team) {
  const clubs = [...new Set(squadOf(team).slice().sort((a, b) => (num(a.Slot) || 99) - (num(b.Slot) || 99)).map(p => p.Club))];
  /* the next five start after the gameweek whose deadline has passed, as My team's own grid does (it showed the week just played) */
  const g0 = D.dlPassed ? D.gw + 1 : D.gw, gws = [0, 1, 2, 3, 4].map(i => g0 + i).filter(g => g <= 38);
  if (!clubs.length || !gws.length) return '';
  const cell = (c, g) => {
    const fs = (D.cf || []).filter(x => num(x.GW) === g && (x.Home === c || x.Away === c));
    if (!fs.length) return '<span class="ms-fd none">-</span>';
    return '<span class="ms-fd">' + fs.map(f => { const h = f.Home === c, n = fdrOf(c, f); return '<i class="fd-' + (n <= 2 ? 'e' : n === 3 ? 'n' : n === 4 ? 'h' : 'x') + '" title="' + esc(K.clubName(h ? f.Away : f.Home)) + ' (' + (h ? 'H' : 'A') + '), ' + K.FDRWORD[n] + '">' + esc(h ? f.Away : f.Home) + '<em>' + (h ? 'H' : 'A') + '</em></i>'; }).join('') + '</span>';
  };
  return UI.sh('Their clubs, next five', { aside: 'FPL difficulty' }) + '<div class="card ms-grid"><div class="ms-gr hd"><span></span>' + gws.map(g => '<span>GW' + g + '</span>').join('') + '</div>'
    + clubs.map(c => '<div class="ms-gr"><span class="cl">' + K.cb(c, 22) + '</span>' + gws.map(g => cell(c, g)).join('') + '</div>').join('') + '</div>';
}

/* ---------- results ---------- */
function resultsPanel(team) {
  const rs = resultsFull(team);
  let html = '';
  if (!rs.length) html += UI.sh('Results') + UI.empty('No results yet', 'Every gameweek’s score lands here.');
  else {
    const T = { w: 0, d: 0, l: 0, pf: 0, pa: 0 };
    const rows = rs.slice().reverse().map(r => {
      const lv = r.live && !D.provOver; if (!lv) T[r.res.toLowerCase()]++; T.pf += r.my; T.pa += r.their;
      return '<div class="ms-r' + (r.live ? ' lv' : '') + '"><span class="gw sub">GW' + r.g + '</span>' + UI.crest(r.opp, 24)
        + '<div class="ms-ro"><b class="ell">' + (r.home ? 'v ' : 'at ') + esc(shortName(r.opp)) + '</b>' + (r.nm ? '<span class="sub ell">' + esc(r.nm) + '</span>' : '') + '</div>'
        + K.res(r.res, r.my + '-' + r.their, lv) + '<span class="ms-rp n">' + (r.pos ? K.ord(r.pos) : '') + '</span><span class="ms-rx n">' + (r.xp === null ? '-' : K.f1(r.xp)) + '</span></div>';
    }).join('');
    html += UI.sh('Results', { aside: UI.recL(T.w, T.d, T.l) })
      + '<div class="card"><div class="ms-r hd"><span class="gw"></span><span></span><span></span><span>Score</span><span class="ms-rp">Pos</span><span class="ms-rx nt">xP</span></div>' + rows
      + '<div class="ms-r tot"><span class="gw"></span><span></span><b>Points for and against</b><span class="n">' + T.pf + '-' + T.pa + '</span><span class="ms-rp"></span><span class="ms-rx"></span></div></div>'
      /* the two short columns keyed once (the first-impression pass: "1st*" and "xP" stopped a new member); a live row
         wears its LIVE chip, so its place needs no asterisk */
      + K.note('Pos: the place in the table after that week' + (rs.some(r => r.live) ? ', a live week’s moving until FPL confirms' : '') + '. xP: what the week’s chances were worth (xG, xA, clean-sheet odds), bonus left out.');
  }
  const up = (D.fx || []).filter(f => (f.Home === team || f.Away === team) && num(f.GW) > D.gw).sort((a, b) => num(a.GW) - num(b.GW)).slice(0, 5);
  if (up.length) {
    html += UI.sh('Fixtures', { aside: 'next ' + up.length }) + '<div class="card">' + up.map(f => {
      const g = num(f.GW), home = f.Home === team, opp = home ? f.Away : f.Home, nm = derbyName(f.Home, f.Away), dl = gwDeadline(g);
      const w = mpxWinPct(hpWin(f)), p = home ? w.h : w.a;
      return '<div class="ms-r up" data-open="manager:' + esc(opp) + '"><span class="gw sub">GW' + g + '</span>' + UI.crest(opp, 24)
        + '<div class="ms-ro"><b class="ell">' + (home ? 'v ' : 'at ') + esc(shortName(opp)) + '</b><span class="sub ell">' + esc([dl ? UI.day(dl) : '', nm || ''].filter(Boolean).join(' · ')) + '</span></div>'
        + '<span class="ms-wc"><b class="n">' + p + '%</b><span>to win</span></span></div>';
    }).join('') + '</div>';
  }
  return html + chartBlock(team);
}
function chartBlock(team) {
  const A = (K.luck()[team] || { gws: {} }).gws || {}, gws = Object.keys(A).map(Number).sort((a, b) => a - b);
  if (!gws.length) return '';
  const W = 340, H = 156, PL = 28, PR = 30, PT = 22, PB = 24, n = gws.length;
  const max = Math.max(10, ...gws.map(g => Math.max(A[g].act, A[g].x)));
  const top = Math.ceil(max / 10) * 10;
  const x = i => n < 2 ? (PL + W - PR) / 2 : PL + i * (W - PL - PR) / (n - 1), y = v => PT + (1 - v / top) * (H - PT - PB);
  const line = k => gws.map((g, i) => x(i).toFixed(1) + ',' + y(A[g][k]).toFixed(1)).join(' ');
  const grid = [0, .5, 1].map(f => '<line x1="' + PL + '" x2="' + (W - PR) + '" y1="' + y(top * f) + '" y2="' + y(top * f) + '" class="gl"/><text x="' + (PL - 6) + '" y="' + (y(top * f) + 3.5) + '" class="ax" text-anchor="end">' + Math.round(top * f) + '</text>').join('');
  const dots = k => gws.map((g, i) => '<circle cx="' + x(i) + '" cy="' + y(A[g][k]) + '" r="4" class="' + (k === 'x' ? 'xpe' : k) + '"/>').join('');
  const axis = gws.map((g, i) => '<text x="' + x(i) + '" y="' + (H - 6) + '" class="ax" text-anchor="middle">' + g + '</text>').join('');
  const hit = gws.map((g, i) => '<rect class="hit" data-g="' + g + '" x="' + (x(i) - (W - PL - PR) / Math.max(1, n - 1) / 2) + '" y="0" width="' + ((W - PL - PR) / Math.max(1, n - 1)) + '" height="' + H + '"><title>GW' + g + ': actual ' + K.f1(A[g].act) + ', xP ' + K.f1(A[g].x) + '</title></rect>').join('');
  const L = gws[n - 1], la = A[L].act, lx = A[L].x, sep = Math.abs(y(la) - y(lx)) < 12 ? (la >= lx ? [-6, 6] : [6, -6]) : [0, 0];
  const lab = '<text x="' + (x(n - 1) + 8) + '" y="' + (y(la) + 4 + sep[0]) + '" class="dl act">' + Math.round(la) + '</text><text x="' + (x(n - 1) + 8) + '" y="' + (y(lx) + 4 + sep[1]) + '" class="dl xpe">' + K.f1(lx) + '</text>';
  const tot = K.luck()[team] || { act: 0, x: 0 };
  return UI.sh('Actual v expected') + '<div class="card ms-ch"><div class="ms-lg"><span><i class="act"></i>Actual, bonus excluded</span><span><i class="xpe"></i>Expected (xP)</span></div>'
    + '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Actual points without bonus against expected points, by gameweek">' + grid
    + (n > 1 ? '<polyline points="' + line('x') + '" class="ln xpe"/><polyline points="' + line('act') + '" class="ln act"/>' : '') + dots('x') + dots('act') + axis + lab + hit + '</svg>'
    + '<div class="ms-ro2 sub" data-readout>Tap a gameweek for its numbers. Season: actual ' + Math.round(tot.act) + ', xP ' + K.f1(tot.x) + '.</div></div>';
}

/* ---------- all-time (Parker's Q5, 10 Oct 2026): his line, his records, his finishes by season, his 2025/26 draft, his record against every other manager ---------- */
const whenAt = (s, g) => s + ' GW' + g;
export function alltimePanel(team) {
  const m = managerOf(team);
  if (!m || !m.P) return UI.sh('All-time') + UI.empty('No finished match yet', 'The all-time numbers start with the first finished gameweek.');
  const A = allTime();
  const cell = (v, l) => '<div><b class="n">' + v + '</b><span>' + l + '</span></div>';
  let html = UI.sh('All-time', { aside: m.played + (m.played === 1 ? ' season' : ' seasons') + (m.titles ? ' · ' + m.titles + (m.titles === 1 ? ' title' : ' titles') : '') })
    + '<div class="card at-line">' + cell(m.P, 'played') + cell(m.W + '-' + m.D + '-' + m.L, 'W-D-L') + cell(m.Pts, 'points') + cell(f2(m.ppm), 'per match')
    + cell(m.PF, 'for') + cell(m.PA, 'against') + cell(f1(m.avg), 'a gameweek') + cell(pct(m.winPct), 'won') + '</div>';
  /* records */
  const row = (l, v, c) => '<div class="row ms-sn"><div><b>' + l + '</b><span class="sub">' + esc(c) + '</span></div><span class="ms-snv"><b class="n">' + v + '</b></span></div>';
  let rec = '';
  if (m.hi) rec += row('Highest score', m.hi.v, whenAt(m.hi.season, m.hi.gw) + ' v ' + nameOf(m.hi.opp));
  if (m.lo) rec += row('Lowest score', m.lo.v, whenAt(m.lo.season, m.lo.gw) + ' v ' + nameOf(m.lo.opp));
  if (m.bigWin) rec += row('Biggest win', m.bigWin.my + '-' + m.bigWin.their, 'by ' + m.bigWin.m + ', ' + whenAt(m.bigWin.season, m.bigWin.gw) + ' v ' + nameOf(m.bigWin.opp));
  if (m.bigLoss) rec += row('Heaviest defeat', m.bigLoss.my + '-' + m.bigLoss.their, 'by ' + m.bigLoss.m + ', ' + whenAt(m.bigLoss.season, m.bigLoss.gw) + ' v ' + nameOf(m.bigLoss.opp));
  if (m.winRun) rec += row('Longest winning run', m.winRun.n, whenAt(m.winRun.from.season, m.winRun.from.gw) + ' to ' + whenAt(m.winRun.to.season, m.winRun.to.gw));
  if (m.lossRun) rec += row('Longest losing run', m.lossRun.n, whenAt(m.lossRun.from.season, m.lossRun.from.gw) + ' to ' + whenAt(m.lossRun.to.season, m.lossRun.to.gw));
  /* W-D-L like every record in the app (Parker, 6 Dec 2026: "why is it win loss draw and not wdl"): a tie is a draw */
  rec += row('All-play record', m.allplay.w + '-' + m.allplay.t + '-' + m.allplay.l, 'Against all seven every week');
  html += UI.sh('Records') + '<div class="card">' + rec + '</div>';
  /* finishes by season */
  html += UI.sh('Seasons') + '<div class="card"><div class="at-sr hd"><span>Season</span><span>Team</span><span>Finish</span><span>W-D-L</span><span>Pts</span></div>'
    + m.seasons.slice().reverse().map(s => '<div class="at-sr' + (s.title ? ' ttl' : '') + '"><span class="n">' + esc(s.season) + '</span><span class="tm">' + esc(s.team) + '</span><span class="n">' + (s.P ? K.ord(s.rank) + (s.current && !s.complete ? '*' : '') : '-') + (s.title ? '<i>title</i>' : '') + '</span><span class="n">' + s.W + '-' + s.D + '-' + s.L + '</span><b class="n">' + s.Pts + '</b></div>').join('')
    + '</div>' + (m.seasons.some(s => s.current && !s.complete) ? K.note('* so far, finished gameweeks only.') : '');
  /* the earlier seasons' drafts */
  m.drafts.forEach(d => {
    html += UI.sh(d.season + ' draft') + '<div class="card">'
      + '<div class="row ms-sn"><div><b>First pick</b></div><span class="ms-snv"><b>' + esc(d.pick) + '</b></span></div>'
      + (d.star ? '<div class="row ms-sn"><div><b>Best player</b><span class="sub">' + esc(d.star.pos_club || '') + '</span></div><span class="ms-snv"><b>' + esc(d.star.player) + '</b><span class="sub"><span class="n">' + d.star.pts + '</span> pts</span></span></div>' : '')
      + '</div>';
  });
  /* head to head: the same records as the Derbies page's series */
  const opps = Object.keys(m.h2h).map(c => A.managers[c]).filter(Boolean).sort((p, q) => p.rank - q.rank);
  if (opps.length) html += UI.sh('Head to head', { aside: 'W-D-L' }) + '<div class="card">' + opps.map(o => { const r = m.h2h[o.code];
    return '<div class="at-hr"' + (o.team ? ' data-open="manager:' + esc(o.team) + '" role="button" tabindex="0"' : '') + '>' + mark(o, 24) + '<span class="nm ell">' + esc(nameOf(o.code)) + '</span><b class="n">' + r.w + '-' + r.d + '-' + r.l + '</b><span class="n pf">' + r.pf + '-' + r.pa + '</span></div>'; }).join('') + '</div>';
  return html;
}

/* ---------- the sheet ---------- */
export default {
  cls: 'sk-manager',
  render(team) {
    if (!TEAMS[team]) return '<div class="sk-miss">' + UI.empty('Team not found', 'That club isn’t in this league.') + '</div>';
    return header(team)
      + K.tabs([['overview', 'Overview'], ['squad', 'Squad'], ['results', 'Results'], ['alltime', 'All-time']], 'overview')
      + K.panel('overview', nextMatchCard(team) + lineup(team) + topScorer(team), true)
      + K.panel('squad', null) + K.panel('results', null) + K.panel('alltime', null)
      + '<div class="sk-end"></div>';
  },
  mount(el, team) {
    if (!TEAMS[team]) return;
    K.wireTabs(el, { squad: () => squadPanel(team), results: () => resultsPanel(team), alltime: () => alltimePanel(team) });
    const rp = el.querySelector('[data-panel="results"]');
    if (rp) rp.addEventListener('click', e => {
      const h = e.target.closest('.ms-ch .hit'); if (!h) return;
      const g = h.dataset.g, A = ((K.luck()[team] || {}).gws || {})[g]; const o = el.querySelector('[data-readout]');
      el.querySelectorAll('.ms-ch .hit').forEach(r => r.classList.toggle('on', r === h));
      if (A && o) o.innerHTML = '<b>GW' + g + '</b>: actual ' + Math.round(A.act) + ', xP ' + K.f1(A.x) + ' (' + K.sgn(A.act - A.x) + ')';
    });
  },
};
