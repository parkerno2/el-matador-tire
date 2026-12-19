/* Player sheet: data-open="player:CODE", owned players and free agents.
   Hero = the locked Plate card under a spotlight; then Overview / Matches / History / ICT (the FPL-app parts,
   4 Dec 2026, and ICT and Upcoming, 6 Dec 2026: player-parity.js). */
import * as UI from '../ui.js';
import * as K from './kit.js';
import * as PP from './player-parity.js';
import { HOUSE } from '../data/tabs.js';   /* house ratings (ROADMAP C3, 9 Oct 2026): the demo and any league on them show no EA figure */
import { playerRole } from '../data/form.js';
import { roleTag } from '../kit.js';

const esc = UI.esc;

/* ---------- who is he ---------- */
function resolve(code) {
  code = String(code || '').trim();
  const raw = UI.player(code);
  if (!raw) return null;
  const own = raw.Team && TEAMS[raw.Team] ? raw : null;
  const prow = (D.plr || []).find(x => String(x.Code) === code) || null;
  const p = own || plrPseudo(raw);                         /* what the card renders */
  const eng = psxRow(own || prow || raw);                  /* what the engine reads (true status for free agents) */
  if (p && !p.Nation && prow && prow.Nation) p.Nation = prow.Nation;
  const status = String((own ? own.Status : (prow || raw).Status) || 'a');
  const news = String((own ? own.News : (prow || raw).News) || '');
  const full = String((prow && prow['Full name']) || '').trim();
  return { code, p, own, prow, eng, status, news, full, club: p.Club, pos: p.Pos };
}
const gwFixtures = (club, g) => (D.cf || []).filter(f => num(f.GW) === g && (f.Home === club || f.Away === club))
  .sort((a, b) => ((K.kickoff(a) || 0) - (K.kickoff(b) || 0)));

/* ---------- hero ---------- */
function draftWords(dr) {
  const m = /^R(\d+)\.(\d+)$/.exec(String(dr || ''));
  if (m) return 'round ' + m[1] + ', pick ' + m[2];
  return String(dr) === 'WV' ? 'waiver add' : '';
}
function ownerChip(x) {
  if (!x.own) return '<span class="ps-own fa">Free agent</span>';
  const t = x.own.Team, w = draftWords(x.own.Drafted);
  return '<button type="button" class="ps-own" data-open="manager:' + esc(t) + '">'
    /* a long team name (any league, wave 12: "The Expected Goals Collective · round 6, pick 10" was cut at 390) goes by its
       short name, so the chip's one line is always whole */
    + UI.crest(t, 20) + '<span class="ell">' + esc((t + (w ? ' · ' + w : '')).length > 38 ? UI.short(t) : t) + (w ? ' · ' + esc(w) : '') + '</span></button>';
}
function hero(x) {
  /* decoded before it paints (Parker, 11 Oct 2026, iPhone: the photo was sometimes missing when a sheet opened); the photo
     is almost always in the cache already, from the pitch or list the sheet was opened from */
  const plate = UI.plate(x.p, 230).replace(/ data-open="[^"]*"/, '').replace('<button class="fc', '<button tabindex="-1" aria-hidden="true" class="fc').replace(/ decoding="async"/g, ' decoding="sync"');
  return '<header class="ps-hero"><i class="ps-beam" aria-hidden="true"></i><i class="ps-floor" aria-hidden="true"></i>'
    + '<div class="ps-top">' + ownerChip(x) + '</div>'
    + '<div class="ps-plate">' + plate + '</div></header>';
}
/* his next fixture, or the one he is in: opponent, H or A, the kick-off, the minute or the score at FT (a blank gameweek
   names the next one) */
function fixtureNow(x) {
  const club = x.club;
  let fs = gwFixtures(club, D.gw), g = D.gw;
  if (!fs.length) {
    const later = (D.cf || []).filter(f => num(f.GW) > D.gw && !fin(f.Finished) && (f.Home === club || f.Away === club)).sort((a, b) => num(a.GW) - num(b.GW) || ((K.kickoff(a) || 0) - (K.kickoff(b) || 0)));
    if (!later.length) return null;
    g = num(later[0].GW); fs = later.filter(f => num(f.GW) === g);
  }
  const f = fs.find(f => !fin(f.Finished)) || fs[fs.length - 1];
  const home = f.Home === club, opp = home ? f.Away : f.Home;
  const started = fin(f.Started) || fin(f.Finished), done = fin(f.Finished);
  const hg = num(f['Home goals']), ag = num(f['Away goals']);
  let when;
  if (done) when = 'FT ' + (home ? hg + '-' + ag : ag + '-' + hg);
  else if (started) when = (num(f.Mins) ? Math.round(num(f.Mins)) + '’' : 'LIVE');
  else when = UI.dayHm(K.kickoff(f)) || 'TBC';
  return { f, g, opp, home, started, done, when, blank: g !== D.gw };
}
function factChips(x) {
  const { p } = x, nx = fixtureNow(x);
  const nat = p.Nation ? '<span class="ps-fc">' + UI.flag(p.Nation, 11) + esc((typeof NAT !== 'undefined' && NAT[p.Nation]) || p.Nation) + '</span>' : '';
  const fx = nx ? '<span class="ps-fc ps-nx' + (nx.started && !nx.done ? ' live' : '') + '" title="' + esc(K.clubName(nx.opp)) + ' (' + (nx.home ? 'home' : 'away') + ')' + (nx.blank ? ', gameweek ' + nx.g : '') + '">' + (nx.blank ? 'GW' + nx.g + ' ' : '') + K.cb(nx.opp, 18) + esc(nx.opp) + '<i>' + (nx.home ? 'H' : 'A') + '</i><em>' + esc(nx.when) + '</em></span>'
    : '<span class="ps-fc">No fixtures left</span>';
  return '<div class="ps-chips">'
    + '<span class="ps-fc">' + K.cb(p.Club, 18) + esc(K.clubName(p.Club)) + '</span>' + nat
    + '<span class="ps-fc">' + esc(K.POSNAME[p.Pos] || p.Pos) + '</span>' + fx
    + '</div>';
}
/* the short name FPL shows (the Plate's name) under the full name only when it is not already part of it: "Jan Paul
   van Hecke" carries "Van Hecke", "Bruno Guimarães" carries "B.Guimaraes", whatever the case, the accents or the dots
   (Parker, 10 Oct 2026: the sheet showed the full name and then the short one under it). Part of: the short name's
   words appear in the full name in order, each one a whole word or an initial of one. */
const plain = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
export function webName(full, short) {
  full = String(full || '').trim(); short = String(short || '').trim();
  if (!full || !short || full === short) return false;
  const f = plain(full), s = plain(short);
  if (!s.length || !f.length) return false;
  let i = 0;
  for (const w of s) { while (i < f.length && !(f[i] === w || (w.length === 1 && f[i][0] === w))) i++; if (i >= f.length) return true; i++; }
  return false;
}
/* his role under the chips when it is an exception a list row would flag too (Rotation, Returning, Fringe: the RoleTag
   and its line, 7 Dec 2026); a starter shows none, and FPL's flags have the banner below. A doubt at 75% or more who
   is back from an absence (form.js's returning) shows FPL's doubt chip first, then RETURNING and its line */
const ROLE_NOTE = ['rotation', 'returning', 'fringe'];
export function roleNote(code) {
  const r = playerRole(code);
  if (r && r.key === 'doubt' && r.returning) return '<div class="ps-role">' + roleTag(r) + roleTag({ key: 'returning', label: 'Returning', why: r.returning.why }) + '<span class="t-meta">' + esc(r.returning.why) + '</span></div>';
  return r && ROLE_NOTE.includes(r.key) ? '<div class="ps-role">' + roleTag(r) + '<span class="t-meta">' + esc(r.why) + '</span></div>' : '';
}
function sentence(s) { s = String(s || '').trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1).replace(/\.$/, '') + '.' : ''; }
function banner(x) {
  const st = x.status, news = x.news.trim();
  if (st === 'a' || !st) return '';
  const [why, rest] = news.split(/\s+-\s+/);
  let chip, text, cls = st === 'd' ? 'doubt' : 'out';
  if (st === 'd') { const m = news.match(/(\d+)%/); chip = m ? m[1] + '%' : 'DOUBT'; text = '<b>Doubtful.</b> ' + esc(sentence(why || 'Fitness doubt')); }
  else if (st === 's') { chip = 'OUT'; text = /^suspended/i.test(news) ? '<b>Suspended</b> ' + esc(news.replace(/^suspended\s*/i, '').replace(/\.$/, '')) + '.' : '<b>Suspended.</b> ' + esc(sentence(news)); }
  else if (st === 'i') { chip = 'OUT'; text = '<b>Injured.</b> ' + esc(sentence(why || 'Injury')) + (rest ? ' ' + esc(sentence(rest)) : ''); }
  else { chip = 'OUT'; text = '<b>Unavailable.</b> ' + esc(sentence(news || 'Not available to pick')); }
  return '<div class="ps-ban ' + cls + '" role="note"><span class="chip ' + cls + '">' + chip + '</span><span class="tx">' + text + '</span><span class="src">' + UI.say('FPL news', 'Official news') + '</span></div>';
}

/* ---------- overview: next match ---------- */
function sideHTML(c, club) {
  return '<div class="ps-side' + (c === club ? ' me' : '') + '">' + K.cb(c, 44) + '<b>' + esc(K.clubName(c)) + '</b></div>';
}
function fxMid(f, club) {
  const started = fin(f.Started) || fin(f.Finished), done = fin(f.Finished);
  if (started) {
    const hg = f['Home goals'], has = hg !== '' && hg !== undefined && hg !== null;
    return '<div class="ps-mid"><b class="n">' + (has ? num(hg) + '-' + num(f['Away goals']) : 'v') + '</b>'
      + (done ? '<span class="sub">Full time</span>' : '<span class="live-dot"><i></i>' + (num(f.Mins) ? Math.round(num(f.Mins)) + '’' : 'LIVE') + '</span>') + '</div>';
  }
  const tp = K.timeParts(K.kickoff(f));
  return '<div class="ps-mid"><b class="n">' + esc(tp.t) + '</b><span class="sub">' + (tp.m ? esc(tp.m) + ' · ' : '') + (f.Home === club ? 'home' : 'away') + '</span></div>';
}
/* the first cell is his points: below zero it wears the one red (src/ui.js); the quiet cells (xP, minutes) never do */
function cell(v, lab, cls) { v = UI.minus(v); return '<div class="ps-cell' + (cls ? ' ' + cls : '') + '"><b class="n' + (cls ? '' : UI.negCls(v)) + '">' + v + '</b><span>' + lab + '</span></div>'; }
function thisMatch(x) {
  const club = x.club, code = x.code;
  const fs = gwFixtures(club, D.gw), g = D.gw;
  if (!fs.length || !fxStarted(club)) return '';   /* before kick-off the header chip names the fixture and the projection row carries the number */
  const done = fxFinished(club);
  const ko = K.kickoff(fs[0]);
  let cells;
  if (done) {
    const r = gwsRow(code), pb = (D.pbonus || {})[code] || 0, pts = Math.round(num(x.eng['GW pts'])) + pb;
    cells = cell(UI.int(pts), pb ? 'points, ' + pb + ' bonus provisional' : 'points') + cell(r ? K.f1(xpOf(r)) : '-', 'xP', 'mute') + cell(Math.round(num(x.eng['GW mins'])), 'minutes', 'mute');
  } else {
    const L = hpLive(x.eng), so = L.pts - L.rem;
    cells = cell(K.f1(so).replace(/\.0$/, ''), 'points so far') + cell(K.f1(L.pts), 'projected final', 'mute') + cell(Math.round(num(x.eng['GW mins'])) + '’', 'minutes', 'mute');
  }
  const head = '<div class="ps-nmh"><span class="k">Gameweek ' + g + (fs.length > 1 ? ' · double' : '') + '</span><span class="sub">' + esc(UI.day(ko)) + '</span></div>';
  const rows = fs.map(f => '<div class="ps-fx">' + sideHTML(f.Home, club) + fxMid(f, club) + sideHTML(f.Away, club) + '</div>').join('');
  return K.box('This match', '<div class="ps-nm">' + head + rows + '<div class="ps-cells">' + cells + '</div></div>');
}

/* ---------- overview: this gameweek, itemised ---------- */
const sgnPts = v => UI.sgn(v, 0);
const sgnX = v => UI.sgn(v, 1);
const PSX_STATE = { live: 'On the pitch', bench: 'On the bench, a cameo still possible', off: 'Subbed off', pre: 'Kicking off', done: 'Full time' };
function gwBlock(x) {
  const club = x.club, code = x.code;
  if (!gwFixtures(club, D.gw).length) return '';
  if (fxStarted(club)) {
    const r = gwsRow(code);
    if (!r) return K.box('Gameweek ' + D.gw, '<div class="k-box-p">' + UI.empty('No numbers yet', 'His stats land a few minutes after kick-off.') + '</div>');
    const rows = bdOf(r), pb = (D.pbonus || {})[code] || 0, xp = xpOf(r);
    const xs = {}; rows.forEach((b, i) => { if (b.x !== null && b.x !== undefined) xs[i] = b.x; });
    const xr = psxRound(xs, xp);
    const done = fxFinished(club);
    let live = '';
    if (!done) {
      const L = hpLive(x.eng);
      if (L.state !== 'done' && L.state !== 'blank') {
        const rm = Math.round(L.rem * 10) / 10;
        /* a man sent off is not live: the words in the status red, no pulse and no green strip (19 Dec 2026) */
        live = (L.sent ? '<div class="ps-live sent"><span class="ps-sent">Sent off</span>' : '<div class="ps-live"><span class="live-dot"><i></i>' + esc(L.state === 'bench' && rm <= 0 ? 'Did not start' : PSX_STATE[L.state] || 'Live') + '</span>')
          + '<span class="sub">Projected final <b class="n">' + K.f1(L.pts) + '</b> · still to come <b class="n">' + sgnX(rm) + '</b></span></div>';
      }
    }
    if (!r.Mins && !r.Pts) {
      return K.box('Gameweek ' + D.gw, '<div class="ps-gw">' + live
        + '<div class="ps-bd two none"><span>' + (done ? 'Did not play.' : 'Not on the pitch yet.') + '</span></div></div>', { aside: done ? 'full time' : 'live' });
    }
    const body = rows.length ? rows.map((b, i) => '<div class="ps-bd"><span>' + esc(b.lbl) + '</span><b class="n">' + sgnPts(b.pts) + '</b><b class="n xv">' + (b.x === null || b.x === undefined ? '-' : sgnX(xr[i])) + '</b></div>').join('')
      : '<div class="ps-bd none"><span>' + (r.Mins ? 'Nothing scored yet' : 'Not on the pitch yet') + '</span></div>';
    const pbRow = pb && !r.Bonus ? '<div class="ps-bd"><span>Bonus, provisional</span><b class="n">' + sgnPts(pb) + '</b><b class="n xv">-</b></div>' : '';
    const cs = r.Mins >= 60 && x.pos !== 'FWD' ? ' · clean-sheet odds ' + Math.round(Math.exp(-r.xGC) * 100) + '%' : '';
    return K.box('Gameweek ' + D.gw, '<div class="ps-gw">' + live
      + '<div class="ps-bd hd"><span></span><b>PTS</b><b class="xv">xP</b></div>' + body + pbRow
      + '<div class="ps-bd tot"><span>Total</span><b class="n' + UI.negCls(UI.int(Math.round(r.Pts) + (r.Bonus ? 0 : pb))) + '">' + UI.int(Math.round(r.Pts) + (r.Bonus ? 0 : pb)) + '</b><b class="n xv">' + K.f1(xp) + '</b></div>'
      + '<div class="foot">xG ' + r.xG.toFixed(2) + ' · xA ' + r.xA.toFixed(2) + cs + '</div></div>', { aside: done ? 'full time' : 'live' });
  }
  const h = hpPlayer(x.eng, D.gw);
  if (!h.nfx) return '';
  const P = psxProjParts(h), fpl = fplEpOf(code);
  const list = P.rows.length
    ? P.rows.map(r => '<div class="ps-bd two"><span>' + esc(r.l) + '</span><b class="n xv">' + sgnX(r.v) + '</b></div>').join('')
      + '<div class="ps-bd two tot"><span>Projected total</span><b class="n xv">' + UI.f1(P.tot) + '</b></div>'
    : '<div class="ps-bd two none"><span>Not expected to play' + (x.news ? ': ' + esc(x.news) : '') + '</span></div>';
  /* one row, closed by default (Parker, 10 Oct 2026): "Projected 4.4"; a tap opens the breakdown */
  const head = '<div class="ps-bd two"><span>Start chance</span><b class="n">' + Math.round(h.pStart * 100) + '%</b></div><div class="ps-bd two"><span>Expected minutes</span><b class="n">' + Math.round(h.eMin) + '</b></div>'
    + (fpl !== null && fpl !== undefined ? '<div class="ps-bd two"><span>' + UI.say('FPL projection', 'Official projection') + '</span><b class="n">' + K.f1(fpl) + '</b></div>' : '');
  return fold('Projected', '<b class="n">' + K.f1(h.pts) + '</b>', head + list, 'ps-proj', 'Gameweek ' + D.gw + (h.nfx > 1 ? ', double' : ''));
}
/* a folded card: one tappable row (label, a figure, a chevron), the body under it hidden until the tap (mount wires it) */
function fold(label, figure, body, cls, aside) {
  return '<div class="k-box ps-fold ' + (cls || '') + '"><button type="button" class="ps-prow" data-ps-fold aria-expanded="false"><span>' + esc(label) + (aside ? '<small>' + esc(aside) + '</small>' : '') + '</span>' + (figure || '') + UI.icon('chev', 16, 'var(--tx3)') + '</button><div class="ps-fbody" hidden>' + body + '</div></div>';
}

/* ---------- form, season ---------- */
function oppOf(club, g) {
  return gwFixtures(club, g).map(f => ({ o: f.Home === club ? f.Away : f.Home, home: f.Home === club, f }));
}
function apps(x) {
  const out = [];
  Object.keys(D.gwsByGw || {}).map(Number).sort((a, b) => a - b).forEach(g => {
    const r = (D.gwsByGw[g] || {})[x.code]; if (!r) return;
    if (g > D.gw || (g === D.gw && !fxFinished(r.Club))) return;
    const opp = oppOf(r.Club, g); if (!opp.length) return;
    out.push({ g, r, opp });
  });
  return out;
}
/* form, last five: chips green 6 or more, amber 3 to 5, red 0 to 2, grey for no minutes (kit.js ptsCls). Five equal
   columns, each chip, crest and gameweek centred in its own (Parker, 6 Dec 2026: the columns sized to their labels,
   "GW12 · DNP", and sat off centre); the latest on the right, a game he missed says DNP on a line of its own */
function formBlock(x) {
  const all = apps(x), last = all.slice(-5);
  if (!last.length) return K.box('Form', '<div class="k-box-p">' + UI.empty('No matches yet', 'His form shows here after his first finished game.') + '</div>');
  const chips = last.map((a, i) => '<div class="ps-fm"' + (i === 0 && last.length < 5 ? ' style="grid-column-start:' + (6 - last.length) + '"' : '') + '>' + K.pc(a.r.Pts, { dnp: !a.r.Mins, w: 44, h: 34 }) + '<span class="op">' + a.opp.map(o => K.cb(o.o, 22)).join('') + '</span><span class="sub">GW' + a.g + '</span>' + (a.r.Mins ? '' : '<span class="dnp">DNP</span>') + '</div>').join('');
  return K.box('Form', '<div class="ps-form"><div class="ps-fms">' + chips + '</div></div>');
}
/* every player's games: the gameweeks he played (a GW Stats row with minutes), up to now, a match still to come this
   gameweek left out (seasonSums' apps, counted the same way), by code */
function gamesByCode() {
  const m = {};
  Object.keys(D.gwsByGw || {}).map(Number).forEach(g => {
    if (g > D.gw) return;
    Object.entries(D.gwsByGw[g] || {}).forEach(([c, r]) => { if (!r || !(num(r.Mins) > 0) || (g === D.gw && !fxStarted(r.Club))) return; m[c] = (m[c] || 0) + 1; });
  });
  return m;
}
/* points a game (Parker's review, 8 Dec 2026: "Per game 0.2" for Saliba, 3 points in 1 appearance, was his season over
   the finished gameweeks): the season's points over the games he played, the Season card's two figures; null before
   his first game */
export const perGame = (p, games) => { const n = games[String(p.Code)] || 0; return n ? seasonTot(p) / n : null; };
/* his season so far, summed from the GW Stats rows up to now (a match still to come this gameweek is left out) */
function seasonSums(x) {
  const o = { G: 0, xG: 0, A: 0, xA: 0, M: 0, B: 0, ap: 0, bg: [] };
  Object.keys(D.gwsByGw || {}).map(Number).forEach(g => {
    if (g > D.gw) return;
    const r = (D.gwsByGw[g] || {})[x.code]; if (!r) return;
    if (g === D.gw && !fxStarted(r.Club)) return;
    o.G += r.G; o.xG += r.xG; o.A += r.A; o.xA += r.xA; o.M += r.Mins; o.B += r.Bonus; if (r.Bonus) o.bg.push(g); if (r.Mins > 0) o.ap++;
  });
  return o;
}
/* the rating's colour (Parker, 10 Oct 2026): green from 78 (the gold tier and up), amber from 70, red under 70 */
export const ratingCls = o => o >= 78 ? 'ok' : o >= 70 ? 'wn' : 'no';
/* the season card, first on the sheet: apps, goals, assists, points and the rating with its badge */
function seasonCard(x) {
  const S = seasonSums(x), p = x.p, o = dynOvr(p), fd = formDelta(p);
  return K.box('Season', '<div class="ps-season"><div class="ps-cells ps-cells5">'
    + cell(S.ap, 'apps') + cell(S.G, 'goals') + cell(S.A, 'assists') + cell(seasonTot(p), 'points')
    + '<div class="ps-cell ps-rating"><b class="n ps-rb ' + ratingCls(o) + '">' + o + '</b><span>rating' + (fd ? ' <em class="' + (fd > 0 ? 'up' : 'dn') + '">' + (fd > 0 ? '▲' : '▼') + Math.abs(fd) + '</em>' : '') + '</span></div>'
    + '</div></div>', { hero: true });
}
/* the rest, folded under More: minutes, bonus, the per-90 rates, floor and ceiling, best and last three, drafted.
   xG and xA per 90 are shown only when the projection rates him and the rate is not 0.00 (nothing to read in a zero) */
function moreBlock(x) {
  const S = seasonSums(x), F = psxForm(x.eng), all = apps(x);
  const best = all.reduce((b, a) => (!b || a.r.Pts > b.r.Pts ? a : b), null);
  const l3 = all.slice(-3).reduce((s, a) => s + a.r.Pts, 0);
  const dr = x.own ? String(x.own.Drafted || '') : 'FA', m = /^R(\d+)\.(\d+)$/.exec(dr);
  const draft = m ? 'round ' + m[1] + ', pick ' + m[2] : dr === 'WV' ? 'waiver add' : 'free agent';
  const row = (l, v) => v === null || v === undefined || v === '' ? '' : '<div class="ps-bd two"><span>' + l + '</span><b class="n">' + UI.minus(v) + '</b></div>';
  const rate = v => v === null || v === undefined || !(v > 0) ? null : v.toFixed(2);
  const body = row('Minutes', S.M + (S.ap ? ' <small>' + Math.round(S.M / S.ap) + ' a game</small>' : ''))
    + row('Bonus', S.B + (S.bg.length === 1 ? ' <small>GW' + S.bg[0] + '</small>' : S.bg.length ? ' <small>in ' + S.bg.length + ' games</small>' : ''))
    + row('xG', S.xG.toFixed(2)) + row('xA', S.xA.toFixed(2))
    + (F ? row('Per start', F.perStart === null ? null : K.f1(F.perStart)) + row('xG per 90', rate(F.xg)) + row('xA per 90', rate(F.xa))
      + row('6+ points', Math.round(F.hitRate * 100) + '% <small>' + F.hits + ' of ' + F.n + '</small>') + row('Floor', F.n >= 3 ? F.floor : null) + row('Ceiling', F.n >= 3 ? F.ceil : null) : '')
    + (best ? row('Best', best.r.Pts + ' <small>v ' + esc(K.clubName(best.opp[0].o)) + '</small>') + row('Last three', l3) + row('Per game', S.ap ? K.f1(seasonTot(x.p) / S.ap) : null) : '')
    + row('Drafted', draft);
  return fold('More', '', body, 'ps-more');
}

/* ---------- matches ---------- */
function histRows(code) {
  const out = [], gws = Object.keys(D.gwsByGw || {}).map(Number).filter(g => g > 0 && g <= D.gw).sort((a, b) => a - b);
  gws.forEach(g => {
    const r = (D.gwsByGw[g] || {})[code]; if (!r) return;
    if (g === D.gw && !fxStarted(r.Club) && !r.Mins && !r.Pts) return;
    const opp = gwFixtures(r.Club, g).map(f => {
      const home = f.Home === r.Club, hg = f['Home goals'], ag = f['Away goals'];
      const has = hg !== '' && hg !== undefined && hg !== null && (fin(f.Started) || fin(f.Finished));
      const me = home ? num(hg) : num(ag), them = home ? num(ag) : num(hg);
      return { o: home ? f.Away : f.Home, home, has, sc: has ? me + '-' + them : '', r: me > them ? 'W' : me < them ? 'L' : 'D', live: fin(f.Started) && !fin(f.Finished) };
    });
    out.push({ g, r, opp, xp: xpOf(r) });
  });
  return out;
}
const BALL = '<svg class="ps-ev" width="12" height="12" viewBox="0 0 12 12" aria-label="goal"><circle cx="6" cy="6" r="5.3" style="fill:var(--ev-ball)"/><path d="M6 3.3 L8.4 5 L7.5 7.8 H4.5 L3.6 5 Z" style="fill:var(--ev-patch)"/></svg>';
const ASSIST = '<span class="ps-ev as" aria-label="assist">A</span>';
function events(r, pos) {
  let s = '';
  for (let i = 0; i < Math.min(r.G, 4); i++) s += BALL;
  for (let i = 0; i < Math.min(r.A, 4); i++) s += ASSIST;
  if (r.CS && r.Mins >= 60 && pos !== 'FWD') s += '<span class="ps-ev cs">CS</span>';
  if ((pos === 'GKP' || pos === 'DEF') && r.GC && r.Mins) s += '<span class="ps-ev gc">' + r.GC + ' conceded</span>';
  if (r.PS) s += '<span class="ps-ev cs">pen saved</span>';
  if (r.PM) s += '<span class="ps-ev rc">pen missed</span>';
  if (r.OG) s += '<span class="ps-ev rc">own goal</span>';
  if (r.YC) s += '<i class="ps-ev yc" aria-label="yellow card"></i>';
  if (r.RC) s += '<i class="ps-ev rd" aria-label="red card"></i>';
  if (r.Bonus) s += '<span class="ps-ev bn">+' + r.Bonus + ' bonus</span>';
  return s;
}
function matchesPanel(x) {
  const rows = histRows(x.code);
  if (!rows.length) return '<div style="height:12px"></div>' + UI.empty('No matches yet', 'Every gameweek he plays lands here: opponent, result, minutes, points and xP.');
  const T = { pts: 0, xp: 0, min: 0, g: 0, a: 0, cs: 0, gc: 0 };
  const list = rows.slice().reverse().map(({ g, r, opp, xp }) => {
    T.pts += r.Pts; T.xp += xp; T.min += r.Mins; T.g += r.G; T.a += r.A; T.cs += r.CS; T.gc += r.GC;
    const live = opp.some(o => o.live) || (g === D.gw && !fxFinished(r.Club));
    const name = opp.length ? opp.map(o => '<b>' + esc(K.clubName(o.o)) + '</b> <span class="sub">(' + (o.home ? 'H' : 'A') + ')</span>').join('<br>') : '<b>No match</b>';
    const resx = opp.filter(o => o.has).map(o => K.res(o.r, o.sc, o.live)).join(' ');
    /* a row with FPL's breakdown (the Explain column) opens it under itself on a tap; the open ones stay open on a refresh */
    const bd = PP.explainHTML(r), open = !!bd && PP.mlOpen(x.code, g);
    return '<div class="ps-ml' + (g === D.gw ? ' cur' : '') + (bd ? ' tap' + (open ? ' open' : '') + '" data-ps-ml="' + g + '" role="button" tabindex="0" aria-expanded="' + open : '') + '"><span class="gw sub">GW' + g + (bd ? UI.icon('chev', 12, 'var(--tx3)') : '') + '</span><span class="bd">' + (opp.length ? opp.map(o => K.cb(o.o, opp.length > 1 ? 22 : 28)).join('') : '') + '</span>'
      + '<div class="mn"><div class="nm">' + name + '</div><div class="l2">' + resx + events(r, x.pos) + '<span class="xp">xP ' + K.f1(xp) + '</span></div></div>'
      + '<span class="mi n">' + r.Mins + '’</span>' + K.pc(r.Pts, { dnp: !r.Mins && !live, live: live && r.Mins > 0, w: 36, h: 28 }) + PP.statLine(r, x.pos) + '</div>'
      + (bd ? '<div class="ps-mlx"' + (open ? '' : ' hidden') + '>' + bd + '</div>' : '');
  }).join('');
  const tt = (l, v, c) => '<div' + (c ? ' class="' + c + '"' : '') + '><b class="n">' + v + '</b><span>' + l + '</span></div>';
  const X = PP.totalsExtra(rows, x.pos);   /* ICT lives on its own tab (6 Dec 2026): one home per figure */
  return K.box('Match log', '<div class="ps-mls">' + list + '</div>', { aside: K.plural(rows.length, 'gameweek') })
    + K.box('Season totals', '<div class="ps-tot">' + tt('points', T.pts) + tt('xP', K.f1(T.xp)) + tt('bonus', X.bonus) + tt('BPS', X.bps)
    + tt('goals', T.g) + tt('assists', T.a) + tt('xG', X.xg) + tt('xA', X.xa)
    + tt('minutes', T.min) + tt('clean sheets', T.cs) + tt('conceded', T.gc) + (X.sv !== null ? tt('saves', X.sv) : '') + '</div>');
}

/* ---------- ICT: the Overview's card and the fourth tab (Parker, 6 Dec 2026: "Instead of the FIFA stats it should be like
   ICT index ... buried at the bottom but it's pretty important. We need to amplify that more") ---------- */
function ictBlock(x) { return PP.ictCard(x, apps(x)); }
/* how the card rating is made, in one line with his own figures: the engine's ovrParts (the base, his ICT rating and the
   base's share, ICT_W while his minutes reach ICT_FULL) and formDelta; the base comes from FC 27 where the league keeps
   it, else from his projected points (house ratings: the demo shows no EA figure) */
function ratingLine(x) {
  const p = x.p, o = dynOvr(p), fd = formDelta(p);
  const P = typeof ovrParts === 'function' ? ovrParts(p) : { base: ovrOf(p), ict: null, w: 1 };
  const ea = !HOUSE && p.OVR !== '' && p.OVR !== undefined && p.OVR !== null && p.OVR != 0;
  const base = 'his base rating ' + P.base + ' (' + (ea ? 'FC 27' : 'projected points') + ')';
  const form = fd ? ', ' + (fd > 0 ? 'plus ' : 'minus ') + Math.abs(fd) + ' for form' : ', with no change for form';
  /* the clean mode (wave 12): the rating is the engine's clean rating, his place in his position by this season's
     numbers (cleanTable: rank of the position's players); under ICT_FULL minutes the official Draft ranking fills in */
  if (P.clean) {
    const e = typeof cleanTable === 'function' ? cleanTable()[String(p.Code)] : null, of = (D.plr || []).filter(q => q.Pos === x.pos).length;
    const full = typeof ICT_FULL !== 'undefined' ? ICT_FULL : 900, mins = num((x.prow || {}).Mins);
    const what = x.pos === 'GKP' ? 'points per 90 and minutes' : 'ICT index, points per 90 and minutes';
    return 'The card’s <b class="n">' + o + '</b> is his rating of ' + P.base + ' from this season’s ' + what + (e ? ', <b class="n">' + K.ord(e.rank) + '</b> of the ' + of + ' ' + (K.POSPL[x.pos] || 'players').toLowerCase() : '') + form
      + (x.prow && mins < full ? '; under ' + full + ' minutes the official Draft ranking fills in the rest' : '') + '.';
  }
  if (P.ict !== null) {
    const bw = Math.round(P.w * 100), full = typeof ICT_FULL !== 'undefined' ? ICT_FULL : 0;
    const mix = bw === 50 ? 'half and half' : bw + ' to ' + (100 - bw) + ' (half and half from ' + full + ' minutes)';
    return 'The card’s <b class="n">' + o + '</b> is ' + base + ' and his ICT rating ' + Math.round(P.ict) + ' weighed ' + mix + form + '.';
  }
  const mins = num((x.prow || {}).Mins), min = typeof ICT_MIN !== 'undefined' ? ICT_MIN : 0;
  const why = x.pos === 'GKP' && typeof ICT_GKP !== 'undefined' && !ICT_GKP ? '; a keeper’s ICT does not count' : x.prow && min && mins < min ? '; his ICT counts from ' + min + ' minutes' : '';
  return 'The card’s <b class="n">' + o + '</b> is ' + base + form + why + '.';
}
/* In this league's lines (Parker's review, 8 Dec 2026): his figure on each against the rostered players at his position
   (leagueStats). A group under PLACE_UNDER (50) gets his place, 1st the best: "40th of 40", "=18th of 40" when others
   share his figure (the engine's places, pl; "=" as the ICT tab's places, player-parity.js placeText, so a tie shares
   the higher place). A percentile there moves in steps of 100 / n, so "Bottom 1%" was the last of 40 and a zero
   shared by 23 of 40 read "Bottom 29%". A larger group keeps the share (BUGS #57: never "1st" for the bottom): top 10%
   at the 90th percentile, bottom 30% at the 30th. The bar is the percentile, and a figure of zero or less draws none.
   pg: his points a game to one decimal (null before his first game), pgs: the group's who have played */
export const PLACE_UNDER = 50;
export const placeW = pl => (pl.tie > 1 ? '=' : '') + K.ord(pl.at) + ' of ' + pl.of;
export const shareW = pc => pc >= 50 ? 'Top ' + Math.max(1, 100 - pc) + '%' : 'Bottom ' + Math.max(1, pc) + '%';
export function leagueRows(s, pg, pgs) {
  const small = s.n < PLACE_UNDER;
  const pgPl = pg === null ? null : { at: 1 + pgs.filter(v => v > pg).length, tie: pgs.filter(v => v === pg).length, of: pgs.length };
  const line = (l, v, shown, pc, pl) => '<div class="ps-lp"><span>' + l + '</span><b class="n' + (l === 'Points' || l === 'Per game' ? UI.negCls(UI.minus(shown)) : '') + '">' + UI.minus(shown) + '</b><i>' + (v !== null && v > 0 ? '<u style="width:' + Math.max(2, pc) + '%"></u>' : '') + '</i>'
    + '<em>' + (v === null ? '' : small ? placeW(pl) : shareW(pc)) + '</em></div>';
  return line('Points', s.pts, s.pts, s.pc.pts, s.pl.pts)
    + line('Per game', pg, pg === null ? '-' : K.f1(pg), pg === null ? 0 : pctRank(pg, pgs), pgPl)
    + line('Team of the Week', s.totw, s.totw, s.pc.totw, s.pl.totw)
    + line('Impact', s.imp, s.imp, s.imp, s.pl.imp);
}
function ictTab(x) {
  const body = PP.ictSeasonHTML(x, histRows(x.code)) + PP.ictGamesHTML(x);
  let league = '';
  if (x.own) {
    const { p } = x, s = leagueStats(x.own), pool = (D.ro || []).filter(r => r.Pos === p.Pos), games = gamesByCode();
    /* Per game: his points over the games he played (perGame), among the rostered players at his position who have
       played, each to the one decimal shown (equal figures share a place) */
    const r1 = v => Math.round(v * 10) / 10, pg = perGame(x.own, games), pgs = pool.map(r => perGame(r, games)).filter(v => v !== null).map(r1);
    league = K.box('In this league', '<div class="pad ps-lps">' + leagueRows(s, pg === null ? null : r1(pg), pgs)
      + '<div class="sub ps-lpn">Against the league’s ' + s.n + ' rostered ' + (K.POSPL[p.Pos] || 'players').toLowerCase()
      + (pg !== null && pgs.length < s.n ? '; per game, the ' + pgs.length + ' who have played' : '') + '.</div></div>');
  }
  return (body || '<div style="height:12px"></div>' + UI.empty('No ICT yet', ''))
    + league + K.box('Card rating', '<div class="pad ps-rl">' + ratingLine(x) + '</div>');
}

/* ---------- the sheet ---------- */
export default {
  cls: 'sk-player',
  render(arg) {
    const x = resolve(arg);
    if (!x) return '<div class="sk-miss">' + UI.empty('Player not found', UI.say('He may have left the Premier League or the data is still loading.', 'He may have left the league or the data is still loading.')) + '</div>';
    const nm = (x.full || x.p.Player || '').trim(), size = nm.length > 22 ? 24 : nm.length > 15 ? 28 : 34;
    return hero(x)
      + '<div class="ps-id"><h2 class="wide ps-name" style="font-size:' + size + 'px">' + esc(nm) + '</h2>' + (webName(x.full, x.p.Player) ? '<div class="sub ps-web">' + esc(x.p.Player) + '</div>' : '') + factChips(x) + roleNote(x.code) + '</div>'
      + banner(x)
      + K.tabs([['overview', 'Overview'], ['matches', 'Matches'], ['history', 'History'], ['ict', 'ICT']], 'overview')
      + K.panel('overview', seasonCard(x) + ictBlock(x) + formBlock(x) + thisMatch(x) + gwBlock(x) + PP.upcomingBlock(x) + moreBlock(x), true)
      + K.panel('matches', null) + K.panel('history', null) + K.panel('ict', null)
      + '<div class="sk-end"></div>';
  },
  mount(el, arg) {
    const x = () => resolve(arg);
    /* the History tab asks the web app once per player; the answer is drawn into the panel when it lands */
    const past = retry => { const p = el.querySelector('[data-panel="history"]'), y = x(); if (p && p.dataset.done && y) p.innerHTML = PP.historyPanel(y, () => past(), retry); };
    K.wireTabs(el, { matches: () => matchesPanel(x()), history: () => PP.historyPanel(x(), () => past()), ict: () => ictTab(x()) });
    /* a match-log row with FPL's breakdown opens it (a tap, Enter or Space); the History tab's Try again asks once more.
       Wired once per sheet element by a property, as the folds are (#36) */
    if (!el.__psPar) {
      el.__psPar = 1;
      const tog = row => {
        const on = row.getAttribute('aria-expanded') !== 'true', body = row.nextElementSibling;
        row.setAttribute('aria-expanded', String(on)); row.classList.toggle('open', on);
        if (body && body.classList.contains('ps-mlx')) body.hidden = !on;
        PP.mlOpen(arg, row.getAttribute('data-ps-ml'), on);
      };
      el.addEventListener('click', e => {
        if (e.target.closest('[data-ps-past]')) { past(true); return; }
        const row = e.target.closest('[data-ps-ml]'); if (row) tog(row);
      });
      el.addEventListener('keydown', e => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const row = e.target && e.target.matches && e.target.matches('[data-ps-ml]') ? e.target : null;
        if (row) { e.preventDefault(); tog(row); }
      });
    }
    /* the folded cards (the projection row, More): a tap opens or closes the body. The once-only guard is a property,
       never a data-ps-fold attribute on the sheet: that made closest('[data-ps-fold]') match the sheet itself for every
       other tap (a tab, a match row) and throw on .ps-fold (BUGS.md #36) */
    if (!el.__psFold) {
      el.__psFold = 1;
      el.addEventListener('click', e => {
        const b = e.target.closest('[data-ps-fold]'); if (!b) return;
        const body = b.nextElementSibling, open = b.getAttribute('aria-expanded') === 'true';
        b.setAttribute('aria-expanded', String(!open)); b.closest('.ps-fold').classList.toggle('open', !open); if (body) body.hidden = open;
      });
    }
  },
};
