/* supabase/functions/_shared/ingestplan.js: what one league's ingest run writes, and how a cron call with many leagues
   splits into one call per league (wave 13, the Matchweek beta). Pure ESM, no I/O: ingest/index.ts does the writes and
   the calls, tests/supabase.js checks the lists.

   Two kinds of league (leaguecfg.js ingestOptions):
   - the Sheet's league (El Matador): exactly the blocks it wrote before wave 13, in the same order. Its per-league tabs
     in its own scope, and the global copies of Clubs, Club Fixtures, Matchweeks, Players, Predictions, GW Stats and
     Fixture BPS, which the parity report compares with its Sheet. Players and GW Stats carry its owners and Matchweeks
     its months and prizes, so only it may write those global copies.
   - a product league (no Sheet): the same per-league tabs, plus its own copies of the three tabs that carry a league's
     own facts (OWN_TABS: Players and GW Stats with its owners, Matchweeks with its months), which the tabs function
     serves it from its own scope only, never from the global copy. GW Stats keeps the rows the app reads (minutes
     played or an owner: src/data/tabs.js QUERIES, the same trim the app applies). The shared tabs with nothing of any
     league in them (Clubs, Club Fixtures, Predictions, Fixture BPS) are written to the global scope by every run.
   Every league also keeps LITE_TAB: the slim copy of FPL's league details (leaguecfg.js liteOf) the tabs function makes
   the league's config from (team names as FPL has them now). It is never served as a tab (not on TAB_ALLOW).

   The GW Log's Sub column (10 Dec 2026, Code.gs v3.40; the cells are transform.esm.js's): a gameweek's block is written
   once, with the column, and its meta says whether every lineup row has its Sub ({ subs: 'done' | 'open' }). A block
   stored before the column, or left open, is filled in place by a later run, one gameweek a run (the transform's
   subsNext picks it, fetchPlan asks for its lineups and says so, subsFill makes the block): the same rows with the Sub
   cell, still final, its meta { subs, tries }. A run's FPL requests stay 5 and one a team a league; a backfill run adds
   one a team for that one gameweek, never on a live call and never while a match is in its window (liveWindow). */

export const LEAGUE_TABS = ['Grades', 'Draft Board', 'Rosters', 'H2H Fixtures', 'Transactions', 'Standings', 'MOTM', 'Meta'];
export const OWN_TABS = ['Players', 'GW Stats', 'Matchweeks'];
export const LITE_TAB = 'League';

/* the GW Stats rows the app reads: a player who played, or one a team owns */
export function gwStatsKeep(header, rows) {
  const mi = (header || []).indexOf('Mins'), oi = (header || []).indexOf('Owner');
  if (mi < 0 || oi < 0) return rows;
  return (rows || []).filter(r => Number(r[mi]) > 0 || String(r[oi] == null ? '' : r[oi]) !== '');
}

/* every block the run writes, in order: { league: the league's uuid or null for global, tab, block, header, rows, extra }
   T: the transform's tabs; league: the league's uuid; opts: { own, lite } */
export function writesFor(T, league, opts) {
  const o = opts || {}, own = !!o.own, out = [];
  const put = (scope, tab, block, header, rows, extra) => out.push({ league: scope, tab, block, header, rows, extra: extra || {} });
  LEAGUE_TABS.forEach(tab => put(league, tab, 'all', T[tab].header, T[tab].rows));
  put(league, 'Ratings', 'all', T.Ratings.header, T.Ratings.rows, { meta: { version: T.Ratings.version } });
  if (T['GW Log'].rows) put(league, 'GW Log', String(T['GW Log'].gw), T['GW Log'].header, T['GW Log'].rows, { final: true, meta: { subs: T['GW Log'].subs || 'open' } });
  /* one stored gameweek with its Sub column filled (the block's other cells are the ones it had) */
  const fill = T['GW Log'].fill;
  if (fill) put(league, 'GW Log', String(fill.gw), fill.header, fill.rows, { final: true, meta: { subs: fill.state, tries: fill.tries } });
  const mine = own ? league : null;
  put(null, 'Clubs', 'all', T.Clubs.header, T.Clubs.rows);
  put(null, 'Club Fixtures', 'all', T['Club Fixtures'].header, T['Club Fixtures'].rows);
  put(mine, 'Matchweeks', 'all', T.Matchweeks.header, T.Matchweeks.rows);
  put(mine, 'Players', 'all', T.Players.header, T.Players.rows);
  if (T.Predictions.gw) put(null, 'Predictions', String(T.Predictions.gw), T.Predictions.header, T.Predictions.rows);
  (T['GW Stats'].blocks || []).forEach(b => put(mine, 'GW Stats', String(b.gw), T['GW Stats'].header, own ? gwStatsKeep(T['GW Stats'].header, b.rows) : b.rows, { final: b.final }));
  if (T['Fixture BPS'].rows) put(null, 'Fixture BPS', 'all', T['Fixture BPS'].header, T['Fixture BPS'].rows);
  if (o.lite) put(league, LITE_TAB, 'all', null, [], { meta: o.lite });
  return out;
}

/* the stored GW Log blocks as the transform's subsNext reads them: { gw: { sub: the header has Sub, subs: the meta's
   'done' or 'open' (null before the column), tries } } from rows of { block, header, meta } */
export function logBlocks(rows) {
  const out = {};
  (rows || []).forEach(b => { if (!b || !/^\d+$/.test(String(b.block))) return; const m = b.meta && typeof b.meta === 'object' ? b.meta : {};
    out[String(b.block)] = { sub: Array.isArray(b.header) && b.header.includes('Sub'), subs: m.subs === 'done' || m.subs === 'open' ? m.subs : null, tries: Number(m.tries) || 0 }; });
  return out;
}
/* a Premier League match is in its live window now (kick-off less 15 minutes to kick-off plus 2 h 45, not finished):
   the rule of the ingest's live gate, from the classic fixtures feed. The Sub backfill waits while one is. */
export function liveWindow(fixtures, now) {
  return (Array.isArray(fixtures) ? fixtures : []).some(f => f && f.kickoff_time && !f.finished && now >= Date.parse(f.kickoff_time) - 15 * 60e3 && now <= Date.parse(f.kickoff_time) + 165 * 60e3);
}

/* a cron call names no league: with more than one active league it fans out, one call per league to this function
   (?league=<id>), so each league runs with its own time and CPU budget and the cron's reply comes at once. The calls
   are spaced gapMs apart, so FPL never sees every league's requests at the same moment. One league (or a call that
   names one) runs inline, as before. */
export function fanout(leagues, only, base, gapMs) {
  const list = (leagues || []).map(l => l.fpl_league_id).filter(id => Number.isInteger(id) && id > 0);
  if (only || list.length <= 1) return null;
  return list.map((id, i) => ({ league: id, url: base + '?league=' + id, delayMs: i * (gapMs == null ? 1500 : gapMs) }));
}
