/* ucl/views.js: the club draft's four reading tabs (wave 17, 15 Dec 2026): Table, Matches, Bracket and Favourites, each a
   stack of the kit's bounded boxes on the five text roles, drawn from ucl/model.js view() as HTML strings. Styles:
   src/css/63-ucl.css. A manager's colour appears only as ownership (his crest lane, his chip, his dot on the bracket
   map); a figure is white or the one grey; nothing here names a manager: they come from the engine's teams.

   tableTab(V)       one row a manager: place, crest lane, first name and team as the League table has them, his three
                     clubs' crests (one that is out dimmed, and "out" in its name), clubs still in, the total; with the
                     player rule on, clubs and players as two small figures beside it. A row opens his sheet.
   matchesTab(V)     the stop's matches by day: both clubs, the score (the kick-off time before it, the minute while it
                     is on), the leg and the aggregate, each club's owner under it and what he took; then the next
                     stop's fixtures. The live season before the knockouts: the next matchday's fixtures.
   bracketTab(V)     the map (five columns of dots, 8, 8, 4, 2 and 1, each the colour of the manager whose club holds
                     that place, hollow while it is open), the round switch, the round's ties as cards in bracket order
   favouritesTab(V)  the live season: every club left in by Polymarket's price with its owner, and each manager's
                     summed chance; the replay (which has no prices) and a config with odds off: the clubs by league
                     phase finish */
import * as UI from '../ui.js';
import * as K from '../kit.js';
import * as E from './engine.js';
import * as M from './marks.js';
import { prices } from './feeds.js';
import { ST } from './model.js';

const esc = s => UI.esc(s);
const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
export const ord = n => { const v = n % 100; return n + (v >= 11 && v <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); };
const CHEV = () => UI.icon('chev', 16, 'var(--tx2)', 2.2);
const roundOf = id => E.ROUNDS.filter(r => r.id === id)[0] || null;
const clubOf = (V, id) => V.clubs[id] || { id, abbr: '', short: '', name: '' };
const dateOf = iso => new Date(E.ms(iso));

/* the row that opens How points work (the foot of Table and of Draft) */
export const howRow = () => K.box({ label: 'How points work', cls: 'ucl-howr', body: '<div class="ucl-row" data-open="ucl:how" role="button" tabindex="0"><b class="t-lab">How points work</b>' + CHEV() + '</div>' });

/* ---------- Table ---------- */
/* "16 and 17 Feb": the nights of a calendar line, the day first whatever the phone's own order */
function nights(pair) {
  const mon = new Date(pair[0] + 'T12:00:00Z').toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' });
  return pair.map(d => +d.slice(8, 10)).join(' and ') + ' ' + mon;
}
/* the live season before its draft: no table to show, so the dates that lead to one */
function noDraft(V) {
  const year = E.SEASON.calendar[0].nights[0][0].slice(0, 4);
  const rows = E.SEASON.calendar.map(c => '<div class="ucl-cal"><b class="t-lab">' + esc(c.name) + '</b><span class="t-meta">' + esc(c.nights.map(nights).join(', ') + (c.place ? ', ' + c.place : '')) + '</span></div>').join('');
  return K.box({ label: 'Table', hero: true, cls: 'ucl-none', body: '<div class="k-box-p"><b class="t-lab">No draft yet</b>' + (V.season.poolFinal ? '<a class="btn ucl-go" href="#/ucl/draft">Go to the draft</a>' : '') + '</div>' })
    + K.box({ title: 'Dates', aside: '<span class="n">' + esc(year) + '</span>', cls: 'ucl-dates', body: rows, foot: 'UEFA marks these dates as subject to change.' })
    + howRow();
}
export function tableTab(V) {
  if (!V.draft) return noDraft(V);
  const on = V.rules.players.on, me = UI.you();
  let body = '<div class="ucl-th' + (on ? ' pl' : '') + '" aria-hidden="true"><span>#</span><span></span><span>Manager</span>' + (on ? '<span>Clubs</span><span>Players</span>' : '') + '<span>Pts</span></div>';
  V.rows.forEach(r => {
    const you = r.team === me;
    const crests = r.picks.map(p => { const c = clubOf(V, p.club), sc = V.score.clubs[p.club] || {}, out = !!sc.out; return M.crest(c, 22, { label: c.name + (out ? ', out' : ''), cls: out ? 'out' : '' }) + (sc.champion ? M.champ() : ''); }).join('');
    const lab = ord(r.pos) + ', ' + UI.first(r.team) + (you ? ' (you)' : '') + ', ' + r.team + ', ' + r.pts + ' points' + (on ? ', ' + r.club + ' from clubs and ' + r.player + ' from players' : '') + ', ' + r.alive + ' of ' + r.of + ' clubs still in';
    body += '<div class="ucl-tr k-lane' + (on ? ' pl' : '') + (you ? ' you' : '') + '"' + M.lane(r.team) + ' data-open="ucl:mgr:' + esc(r.team) + '" role="button" tabindex="0" aria-label="' + esc(lab) + '">'
      + '<b class="pos t-sfig">' + r.pos + '</b>' + UI.crest(r.team, 28)
      + '<b class="mg t-lab">' + esc(UI.first(r.team)) + '</b>'
      + (on ? '<span class="cp t-sfig">' + r.club + '</span><span class="pp t-sfig">' + r.player + '</span>' : '')
      + '<b class="pts t-fig">' + r.pts + '</b>'
      + '<span class="l2"><span class="tn t-meta">' + esc(r.team.length > 20 ? UI.short(r.team) : r.team) + '</span><span class="cl">' + crests + '<span class="al t-meta"><b>' + r.alive + '</b> of <b>' + r.of + '</b></span></span></span>'
      + '</div>';
  });
  return K.box({ label: 'Table', body, hero: true, cls: 'ucl-tbl', id: 'ucl-tbl' }) + howRow();
}

/* ---------- Matches ---------- */
const isPlayed = (m, asOf) => !!m.completed && !!m.score && (asOf === null || asOf === undefined || E.ms(m.date) <= asOf);
/* each match of the season's ties with its tie and leg, at this view's cut-off */
function tieIndex(V) {
  const at = {};
  V.score.ties.forEach(t => t.legs.forEach((m, i) => { at[m.id] = { t, i }; }));
  return at;
}
/* what a club's owner took from a match: the leg's points bare, the tie's, the cup's and his player's each with its word */
function takes(V, m, club) {
  const es = V.score.log.filter(e => e.match === m.id && e.club === club);
  if (!es.length) return '';
  const of = kinds => sum(es.filter(e => kinds.indexOf(e.kind) > -1), e => e.pts);
  const bit = (n, word) => (n ? '<span class="tk"><b>+' + n + '</b>' + (word ? ' ' + word : '') + '</span>' : '');
  return bit(of(['leg-won', 'leg-drawn', 'final-won']), '') + bit(of(['tie-won']), 'tie') + bit(of(['cup']), 'cup') + bit(of(['goal', 'assist']), 'player');
}
function matchMeta(V, m, x, played, day) {
  const r = roundOf(m.round), out = [];
  if (day) out.push(esc(UI.day(dateOf(m.date))));
  if (m.state === 'in' && !V.replay) out.push('<b class="lv">' + K.LIVE_DOT + esc(m.clock || 'Live') + '</b>');
  if (r && r.legs === 2 && x) {
    const second = x.i === 1, agg = x.t.agg, same = m.home === x.t.a;
    out.push((second ? '2nd leg' : '1st leg') + (second && agg ? ', <b>' + (same ? agg[0] : agg[1]) + '-' + (same ? agg[1] : agg[0]) + '</b> on aggregate' : ''));
  }
  if (played && /AET/.test(m.status)) out.push('after extra time');
  if (played && m.shootout) out.push('<b>' + m.shootout[0] + '-' + m.shootout[1] + '</b> on penalties');
  if (!played && m.state === 'post' && !V.replay) out.push(esc(String(m.status || '').toLowerCase() === 'postponed' ? 'Postponed' : 'Not played'));
  return out.join(' · ');
}
/* one match: opt.day puts its day on the meta line (the Next box, where no day heads the rows); opt.owners false for a
   league phase fixture */
function matchRow(V, m, opt) {
  const o = opt || {}, played = isPlayed(m, V.asOf), live = m.state === 'in' && !V.replay, show = (played || live) && !!m.score;
  const x = o.ties ? o.ties[m.id] : null, own = o.owners !== false;
  const side = (club, mine, theirs) => {
    const c = clubOf(V, club), who = own ? V.owner[club] : '';
    return '<div class="ucl-mx-s">' + M.crest(c, 24)
      + '<b class="nm t-lab">' + esc(c.name || c.short) + '</b>'
      + (show ? '<b class="sc t-sfig' + (played && mine < theirs ? ' lost' : '') + '">' + mine + '</b>' : '')
      + (who ? '<span class="ow">' + M.ownerChip(who) + (played ? '<span class="tks t-meta">' + takes(V, m, club) + '</span>' : '') + '</span>' : '')
      + '</div>';
  };
  const one = own && V.owner[m.home] && V.owner[m.home] === V.owner[m.away];
  const meta = matchMeta(V, m, x, played, o.day);
  const h = clubOf(V, m.home), a = clubOf(V, m.away);
  return '<div class="ucl-mx' + (show ? '' : ' pre') + (live ? ' live' : '') + '" role="group" aria-label="' + esc((h.name || 'Home') + ' v ' + (a.name || 'Away')) + '">'
    + side(m.home, show ? m.score[0] : 0, show ? m.score[1] : 0) + side(m.away, show ? m.score[1] : 0, show ? m.score[0] : 0)
    + (show ? '' : '<span class="ko t-sfig">' + esc(UI.hm(dateOf(m.date))) + '</span>')
    + (meta || one ? '<p class="ucl-mx-m t-meta">' + (meta ? '<span>' + meta + '</span>' : '') + (one ? '<span class="chip">One owner</span>' : '') + '</p>' : '')
    + '</div>';
}
/* a list of matches as a box a day, in kick-off order */
function byDay(V, list, opt) {
  const days = [], at = {};
  list.slice().sort((x, y) => E.ms(x.date) - E.ms(y.date) || (x.id < y.id ? -1 : 1)).forEach(m => {
    const d = dateOf(m.date), k = d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate();
    if (!at[k]) { at[k] = { day: UI.day(d), rows: [] }; days.push(at[k]); }
    at[k].rows.push(m);
  });
  return days.map(d => K.box({ title: d.day, cls: 'ucl-day', body: d.rows.map(m => matchRow(V, m, opt)).join('') })).join('');
}
/* the live season's place in the ten stops: the first stop with a match still to finish, else the last one with matches.
   Before any knockout fixture exists: The draft (0) once the league phase is over and the 24 are known, -1 before that */
export function liveStop(V) {
  let at = -1, last = -1;
  V.stops.forEach((s, i) => { if (!s.matches.length) return; last = i; if (at < 0 && s.matches.some(m => !m.completed)) at = i; });
  return at > -1 ? at : last > -1 ? last : V.season.poolFinal ? 0 : -1;
}
export function matchesTab(V) {
  const ties = tieIndex(V);
  let at = V.at;
  if (!V.replay) {
    at = liveStop(V);
    if (at < 0) {
      /* before the knockouts: the next matchday, which is the fixtures within two days of the next one to kick off */
      const next = (V.season.fixtures || []).filter(m => !m.completed).sort((x, y) => E.ms(x.date) - E.ms(y.date));
      if (!next.length) return K.box({ label: 'Matches', cls: 'ucl-none', body: '<div class="k-box-p"><b class="t-lab">No fixtures to show yet</b></div>' });
      const first = E.ms(next[0].date);
      return byDay(V, next.filter(m => E.ms(m.date) - first <= 2 * 864e5), { owners: false });
    }
  }
  const stop = V.stops[at], next = V.stops.slice(at + 1).filter(s => s.matches.length)[0];
  const now = stop && stop.matches.length ? byDay(V, stop.matches, { ties }) : '';
  const after = next ? K.box({ title: 'Next', aside: esc(next.name), cls: 'ucl-next', body: next.matches.map(m => matchRow(V, m, { ties, day: true })).join('') }) : '';
  return now + after || K.box({ label: 'Matches', cls: 'ucl-none', body: '<div class="k-box-p"><b class="t-lab">No fixtures to show yet</b></div>' });
}

/* ---------- Bracket ---------- */
/* the round on show: the one picked, else the stop's (the play-offs at the draft), else the one being played */
export function roundOn(V) {
  if (ST.round && roundOf(ST.round)) return ST.round;
  if (V.replay && V.stop && V.stop.round) return V.stop.round;
  return V.bracket.rounds[V.replay ? 0 : V.bracket.at].id;
}
const MAP = { w: 300, h: 132, x: i => 30 + i * 60, r: 5 };
const mapY = n => (n >= 8 ? [10, 26, 42, 58, 74, 90, 106, 122] : n === 4 ? [18, 50, 82, 114] : n === 2 ? [34, 98] : [66]);
function miniMap(V, sel) {
  const R = V.bracket.rounds;
  let wires = '', dots = '', band = '';
  const said = [];
  R.forEach((rd, i) => {
    const y = mapY(rd.size), nx = R[i + 1];
    if (rd.id === sel) band = '<rect class="sel" x="' + (MAP.x(i) - 22) + '" y="1" width="44" height="' + (MAP.h - 2) + '" rx="12"/>';
    if (nx) { const ny = mapY(nx.size), two = rd.size >= 2 * nx.size, x1 = MAP.x(i) + MAP.r, x2 = MAP.x(i + 1) - MAP.r, mid = (x1 + x2) / 2; rd.ties.forEach((t, j) => { wires += '<path d="M' + x1 + ' ' + y[j] + 'H' + mid + 'V' + ny[two ? Math.floor(j / 2) : j] + 'H' + x2 + '"/>'; }); }
    let n = 0;
    rd.ties.forEach((t, j) => {
      const w = t && t.done && t.winner ? t.winner : '', c = w ? M.ownerColour(V.owner[w]) : '';
      if (w) n++;
      dots += '<circle cx="' + MAP.x(i) + '" cy="' + y[j] + '" r="' + MAP.r + '"' + (w ? (c ? ' class="held" style="fill:' + c + '"' : ' class="held"') : ' class="open"') + '/>';
    });
    said.push(rd.name + ' ' + n + ' of ' + rd.size + ' decided');
  });
  return '<svg class="ucl-map" viewBox="0 0 ' + MAP.w + ' ' + MAP.h + '" role="img" aria-label="' + esc('The bracket. ' + said.join(', ')) + '">' + band + '<g class="wires">' + wires + '</g>' + dots + '</svg>';
}
function tieCard(V, t, rd) {
  const row = (club, mine) => {
    const c = clubOf(V, club), lost = t.done && !!t.winner && t.winner !== club;
    return '<div class="ucl-tie-r' + (lost ? ' lost' : '') + (t.agg ? '' : ' pre') + '">' + M.crest(c, 22)
      + '<span class="who"><b class="t-lab">' + esc(c.short || c.name) + '</b>' + (rd.id === 'final' && t.done && t.winner === club ? M.champ() : '') + (rd.id === 'round-of-16' && c.bye ? '<span class="chip">Bye</span>' : '') + M.ownerChip(V.owner[club]) + '</span>'
      + (t.agg ? '<b class="ag t-sfig' + (lost ? ' lost' : '') + '">' + mine + '</b>' : '') + '</div>';
  };
  const one = V.owner[t.a] && V.owner[t.a] === V.owner[t.b];
  const meta = t.done ? (t.pens ? 'On penalties, <b>' + t.pens[0] + '-' + t.pens[1] + '</b>' : t.aet ? 'After extra time' : '') : t.agg ? (rd.id === 'final' ? '' : 'After the first leg') : esc(UI.day(dateOf(t.legs[0].date)));
  const a = clubOf(V, t.a), b = clubOf(V, t.b);
  return '<div class="ucl-tie" role="group" aria-label="' + esc((a.name || '') + ' v ' + (b.name || '')) + '">' + row(t.a, t.agg ? t.agg[0] : 0) + row(t.b, t.agg ? t.agg[1] : 0)
    + (meta || one ? '<p class="ucl-tie-m t-meta">' + (meta ? '<span>' + meta + '</span>' : '') + (one ? '<span class="chip">One owner</span>' : '') + '</p>' : '') + '</div>';
}
/* a place nobody holds yet. In the Last 16 the top eight are known before their opponents are: each waits with its bye */
function openCard(V, rd, k, byes) {
  const c = byes ? byes[k] : null;
  const open = words => '<div class="ucl-tie-r open"><i class="ucl-tbd" aria-hidden="true"></i><span class="who"><span class="t-meta">' + words + '</span></span></div>';
  return '<div class="ucl-tie open">' + (c ? '<div class="ucl-tie-r pre">' + M.crest(c, 22) + '<span class="who"><b class="t-lab">' + esc(c.short || c.name) + '</b><span class="chip">Bye</span>' + M.ownerChip(V.owner[c.id]) + '</span></div>' + open('A play-off winner') : open('To be decided') + open('To be decided')) + '</div>';
}
export function bracketTab(V) {
  const sel = roundOn(V), R = V.bracket.rounds, rd = R.filter(r => r.id === sel)[0] || R[0], i = R.indexOf(rd);
  /* the top eight wait in the Last 16 once they are the top eight for good (the replay, or this season after Matchday 8) */
  const byes = rd.id === 'round-of-16' && !rd.known && (V.replay || V.season.poolFinal) ? (V.season.clubs || []).filter(c => c.bye).sort((x, y) => x.rank - y.rank) : null;
  const cards = rd.ties.map((t, k) => (t ? tieCard(V, t, rd) : openCard(V, rd, k, byes && byes.length === rd.size ? byes : null)));
  /* two neighbours feed one tie of the next round: they stand as a pair */
  const pairs = R[i + 1] && rd.size >= 2 * R[i + 1].size && rd.known;
  let list = '';
  if (pairs) for (let k = 0; k < cards.length; k += 2) list += '<div class="ucl-pair">' + cards[k] + (cards[k + 1] || '') + '</div>';
  else list = cards.join('');
  return K.box({ label: 'Bracket', cls: 'ucl-brk', hero: true, body: '<div class="k-box-p">' + miniMap(V, rd.id) + K.seg(R.map(r => ({ id: r.id, label: r.tab, on: r.id === rd.id })), { attr: 'ucl-round', label: 'Round', cls: 'ucl-rounds' }) + '</div>' })
    + '<div class="ucl-ties" aria-label="' + esc(rd.name) + '">' + list + '</div>';
}

/* ---------- Favourites ---------- */
/* a price as a share: whole from 10% up, one decimal below it. Worked from the price as a whole number (millionths,
   then thousandths), never from the binary fraction, so a half always rounds the same way: 0.145 times 100 is
   14.499... in binary and read 14% beside 0.225 at 23%; it reads 15%. Each figure is rounded once (0.1445 is 14%) */
export const pct = p => { const m = Math.round(p * 1e6), t = Math.round(m / 1000); return (t >= 100 ? String(Math.round(m / 10000)) : String(t / 10)) + '%'; };
function clubRow(V, c, lead, fig, tags) {
  return '<div class="ucl-fv">' + (lead !== '' ? '<b class="rk t-sfig">' + lead + '</b>' : '') + M.crest(c, 24)
    + '<span class="who"><b class="t-lab">' + esc(c.name || c.short) + '</b>' + (tags ? '<span class="tags">' + tags + '</span>' : '') + '</span>' + fig + '</div>';
}
function finishBox(V) {
  const pts = {}; (V.season.table || []).forEach(r => { pts[r.id] = r.pts; });
  const clubs = (V.season.clubs || []).slice().sort((x, y) => x.rank - y.rank);
  if (!clubs.length) return K.box({ title: 'League phase finish', cls: 'ucl-none', body: '<div class="k-box-p"><b class="t-lab">The table has not been read yet</b></div>' });
  const body = '<div class="ucl-fvh" aria-hidden="true"><span>#</span><span></span><span>Club</span><span>Pts</span></div>'
    + clubs.map(c => clubRow(V, c, c.rank, '<b class="fg t-sfig">' + (pts[c.id] !== undefined ? pts[c.id] : '') + '</b>', (c.bye && (V.replay || V.season.poolFinal) ? '<span class="chip">Bye</span>' : '') + M.ownerChip(V.owner[c.id]))).join('');
  /* a table still being played is the league phase so far, and its top eight have no bye yet */
  return K.box({ title: V.replay || V.season.poolFinal ? 'League phase finish' : 'League phase so far', cls: 'ucl-fin', hero: true, body });
}
export function favouritesTab(V) {
  const mk = V.season.odds && V.season.odds.market;
  if (V.replay || !V.rules.odds.show || !mk) return finishBox(V);
  /* every club left in: the pool once it is known (less the clubs that are out), the whole table before that */
  const field = (V.season.poolFinal ? V.season.clubs : V.season.all || []).filter(c => !(V.score.clubs[c.id] || {}).out);
  const P = prices(mk, field).by, has = c => typeof P[c.id] === 'number';
  const order = field.slice().sort((x, y) => (has(y) ? P[y.id] : -1) - (has(x) ? P[x.id] : -1) || (x.rank || 99) - (y.rank || 99));
  const src = '<a class="ucl-src" href="' + esc(mk.slug ? 'https://polymarket.com/event/' + encodeURIComponent(mk.slug) : 'https://polymarket.com') + '" target="_blank" rel="noopener">Polymarket, ' + esc(UI.hm(new Date(V.season.odds.at))) + '</a>';
  let hold = '';
  if (V.draft) {
    const me = UI.you();
    const rows = V.rows.map(r => ({ r, list: r.picks.filter(p => field.some(c => c.id === p.club)), p: sum(r.picks.filter(p => typeof P[p.club] === 'number' && field.some(c => c.id === p.club)), p => P[p.club]) })).sort((x, y) => y.p - x.p || (x.r.team < y.r.team ? -1 : 1));
    hold = K.box({ title: 'Holding the winner', cls: 'ucl-hold', body: rows.map(x => '<div class="ucl-hw k-lane' + (x.r.team === me ? ' you' : '') + '"' + M.lane(x.r.team) + '>' + UI.crest(x.r.team, 28)
      + '<span class="who"><b class="t-lab">' + esc(UI.first(x.r.team)) + '</b><span class="t-meta">' + (x.list.map(p => esc(clubOf(V, p.club).short) + (typeof P[p.club] === 'number' ? ' <b>' + pct(P[p.club]) + '</b>' : '')).join(', ') || 'No club left in') + '</span></span>'
      + '<b class="fg t-fig">' + pct(x.p) + '</b></div>').join('') });
  }
  const body = order.map(c => clubRow(V, c, '', has(c) ? '<b class="fg t-sfig">' + pct(P[c.id]) + '</b>' : '<span class="fg t-meta">No price</span>', M.ownerChip(V.owner[c.id]))).join('');
  return hold + K.box({ title: 'To win it', cls: 'ucl-odds', hero: !hold, body, foot: src });
}
