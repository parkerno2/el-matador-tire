/* ucl/feeds.js: what the club draft reads, turned into the shapes ucl/engine.js works on (wave 17, 15 Dec 2026). Pure:
   no import but the engine, no DOM, no fetch, no storage (ucl/live.js does the reading), so tests/app-ucl.js runs it on
   fixtures in ESPN's and Polymarket's own shapes.

   fromRecord(rec) -> season          the recorded season (data/ucl/2025-26.json, built by data/ucl/build.js) as the
     engine's season, with the league phase table and each club's league phase scorers
   fromStandings(json) -> [row]       ESPN's standings: { rank, id, abbr, name, short, gp, w, d, l, gf, ga, gd, pts, note }
   leagueDone(table) -> bool          every club has played its eight league phase matches
   poolOf(table, clubs) -> [C]        the first 24 of a table as the engine's clubs (the first eight with the bye);
     clubs is { id: { abbr, short, name, color, alt } } from the scoreboard's events
   fromSummary(json, match) -> { assists: [A], players }   a match summary's rosters: the only source of assists
   fromRoster(json) -> [{ id, name, pos, num }]            a club's squad
   fromMarket(json) -> { title, slug, markets: [{ title, price, bid, ask }] }   Polymarket's event: the Yes price of
     every outcome, the placeholder outcomes left out
   prices(market, clubs) -> { by: { club id: price }, unmatched: [title] }   Polymarket's names matched to the clubs
     through ALIAS; a club the market does not price has no entry, which is not a price of zero */
import { sid, FORMAT } from './engine.js';

const num = v => { const n = parseFloat(v); return n === n ? n : 0; };
const has = v => v !== null && v !== undefined && v !== '';

export function fromRecord(rec) {
  const r = rec || {};
  const side = (m, s) => (s === 'home' ? sid(m.home) : s === 'away' ? sid(m.away) : '');
  return {
    id: r.season || '', start: '',
    table: (r.table || []).map(t => ({ rank: +t.rank, id: sid(t.id), abbr: t.abbr, name: t.name, short: t.name, gp: (+t.w || 0) + (+t.d || 0) + (+t.l || 0), w: +t.w, d: +t.d, l: +t.l, gf: +t.gf, ga: +t.ga, gd: (+t.gf || 0) - (+t.ga || 0), pts: +t.pts, note: t.note || '' })),
    clubs: (r.clubs || []).map(c => ({ id: sid(c.id), abbr: c.abbr, short: c.short, name: c.name, color: c.color, alt: c.alt, rank: +c.rank, bye: !!c.bye })),
    matches: (r.matches || []).map(m => {
      const e = m.espn || {};
      return { id: sid(m.id), date: m.date, round: m.round, leg: m.leg || null, home: sid(m.home), away: sid(m.away), score: [+m.score[0], +m.score[1]], state: 'post', completed: true,
        status: String(e.status || '').replace(/^STATUS_/, ''), clock: '', shootout: e.shootout ? [+e.shootout[0], +e.shootout[1]] : null, adv: side(m, e.advance), win: side(m, e.winner), series: '' };
    }),
    goals: (r.goals || []).map(g => ({ match: sid(g.match), clock: g.clock || '', team: sid(g.team), player: has(g.player) ? sid(g.player) : null, kind: g.kind })),
    assists: (r.assists || []).map(a => ({ match: sid(a.match), team: sid(a.team), player: sid(a.player), n: +a.n || 0 })),
    players: Object.assign({}, r.players || {}),
    scorers: r.leaguePhaseScorers || {},
  };
}

export function fromStandings(json) {
  const child = ((json && json.children) || [])[0], entries = (child && child.standings && child.standings.entries) || (json && json.standings && json.standings.entries) || [];
  const rows = entries.map(e => {
    const t = (e && e.team) || {}, st = name => { const s = ((e && e.stats) || []).filter(x => x && x.name === name)[0]; return s ? num(s.value) : 0; };
    return { rank: st('rank'), id: sid(t.id), abbr: t.abbreviation || '', name: t.displayName || '', short: t.shortDisplayName || t.displayName || '', gp: st('gamesPlayed'), w: st('wins'), d: st('ties'), l: st('losses'),
      gf: st('pointsFor'), ga: st('pointsAgainst'), gd: st('pointDifferential'), pts: st('points'), note: (e && e.note && e.note.description) || '' };
  }).filter(r => r.id);
  rows.sort((x, y) => (x.rank || 999) - (y.rank || 999) || y.pts - x.pts || y.gd - x.gd || y.gf - x.gf);
  rows.forEach((r, i) => { if (!r.rank) r.rank = i + 1; });
  return rows;
}
export const MATCHDAYS = 8;
export const leagueDone = table => (table || []).length >= FORMAT.pool && table.every(r => r.gp >= MATCHDAYS);
export function poolOf(table, clubs) {
  const info = clubs || {};
  return (table || []).filter(r => r.rank >= 1 && r.rank <= FORMAT.pool).map(r => {
    const c = info[r.id] || {};
    return { id: r.id, abbr: c.abbr || r.abbr, short: c.short || r.short || r.name, name: c.name || r.name, color: c.color || '', alt: c.alt || '', rank: r.rank, bye: r.rank <= FORMAT.byes };
  });
}

export function fromSummary(json, match) {
  const assists = [], players = {};
  ((json && json.rosters) || []).forEach(side => {
    const team = sid(side && side.team && side.team.id);
    ((side && side.roster) || []).forEach(p => {
      const a = (p && p.athlete) || {}, id = sid(a.id), s = ((p && p.stats) || []).filter(x => x && x.name === 'goalAssists')[0], n = s ? Math.round(num(s.value)) : 0;
      if (!id || !team || !(n > 0)) return;
      assists.push({ match: sid(match), team, player: id, n });
      if (a.displayName) players[id] = a.displayName;
    });
  });
  return { assists, players };
}

/* ESPN lists a squad flat, or in groups by position each with its items: both are read */
export function fromRoster(json) {
  const out = [], seen = {};
  const add = a => {
    if (!a) return;
    const id = sid(a.id), name = a.displayName || a.fullName || a.name || '';
    if (!id || !name || seen[id]) return;
    seen[id] = 1;
    out.push({ id, name: String(name), pos: (a.position && (a.position.abbreviation || a.position.name)) || '', num: has(a.jersey) ? String(a.jersey) : '' });
  };
  ((json && json.athletes) || []).forEach(x => { if (x && Array.isArray(x.items)) x.items.forEach(add); else add(x); });
  return out;
}

/* the market lists outcomes that are no club ("Other", "Team H" to "Team L"), parked at 0.5 with no bid and an ask of 1 */
const PLACEHOLDER = /^(other|team [a-z])$/i;
export function fromMarket(json) {
  const markets = [];
  ((json && json.markets) || []).forEach(m => {
    const title = String((m && m.groupItemTitle) || '').trim();
    if (!title) return;
    let yes = NaN;
    try { const p = typeof m.outcomePrices === 'string' ? JSON.parse(m.outcomePrices) : m.outcomePrices; yes = parseFloat(p && p[0]); } catch (e) { yes = NaN; }
    const bid = has(m.bestBid) ? num(m.bestBid) : null, ask = has(m.bestAsk) ? num(m.bestAsk) : null;
    if (PLACEHOLDER.test(title) || (yes === 0.5 && !bid && ask === 1)) return;
    if (yes !== yes) return;   /* no price to read: left out, so the club shows as having none */
    markets.push({ title, price: yes, bid, ask });
  });
  return { title: (json && json.title) || '', slug: (json && json.slug) || '', markets };
}
/* a name as it is compared: no accents, no case, no punctuation */
export const fold = s => String(s === null || s === undefined ? '' : s).normalize('NFD').replace(/\p{M}/gu, '')
  .replace(/[øØ]/g, 'o').replace(/[æÆ]/g, 'ae').replace(/ß/g, 'ss').replace(/[łŁ]/g, 'l').replace(/[đĐ]/g, 'd').replace(/ı/g, 'i')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/* Polymarket's name to ESPN's, both folded (data/ucl/2026-27-snapshot.json's note lists them) */
export const ALIAS = { 'inter milan': 'internazionale', roma: 'as roma', porto: 'fc porto', lask: 'lask linz', viking: 'viking fk', sabah: 'sabah fk', feyenoord: 'feyenoord rotterdam' };
export function prices(market, clubs) {
  const at = {}, by = {}, unmatched = [];
  (clubs || []).forEach(c => { [c.name, c.short].forEach(n => { const k = fold(n); if (k && !at[k]) at[k] = sid(c.id); }); });
  ((market && market.markets) || []).forEach(m => {
    const k = fold(m.title), id = at[ALIAS[k] || k] || at[k];
    if (!id) { unmatched.push(m.title); return; }
    if (!(id in by)) by[id] = m.price;
  });
  return { by, unmatched };
}
