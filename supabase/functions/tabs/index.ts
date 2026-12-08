// supabase/functions/tabs/index.ts: the public, read-only read endpoint.
//
//   GET /functions/v1/tabs/league/{fplDraftLeagueId}/tab/{Tab Name}   ->  { header: [...], rows: [[...]] }
//   GET /functions/v1/tabs/league/{fplDraftLeagueId}/config           ->  { ok: true, config } (league.json shape)
//   GET /functions/v1/tabs/health                                     ->  the ingest's last runs, per league freshness
//
// The routes are ../_shared/tabsapi.js (pure, tested by tests/supabase.js); this file gives them the database. The
// app (src/data/tabs.js, ?data=supabase and the Matchweek product build) appends '/league/' + id + '/tab/' + name
// itself, so the URL shape above is the contract. Since wave 13 (8 Dec 2026, the Matchweek beta) /config serves the
// league's config in the league.json shape the app reads (tools/league.js), made from the league's row and the slim
// copy of FPL's league details the ingest keeps (tab League), and matchweek.gg's Worker composes /l/<id>/ from it;
// a product league's own tabs (Players, GW Stats, Matchweeks) never come from the global copy.
//
// Two storage backends, picked by TABS_SOURCE (default 'snapshots'):
//   snapshots  tab_snapshots: per-league rows first; if the tab has none, the global copy (league_id null). Per-GW
//              blocks concatenate in numeric block order, which is exactly how the sheet laid GW Stats / Predictions out.
//   v2         db/schema-v2.sql `tab_rows(league uuid, tab text)` RPC: returns an array of {header: value} objects; we
//              rebuild header/rows from it so the wire shape is identical (never switched on).
// Deploy: from main by .github/workflows/supabase.yml (verify_jwt off: public read, gated by TAB_ALLOW).

import { createClient } from 'npm:@supabase/supabase-js@2';
import { route, CORS } from '../_shared/tabsapi.js';
import { LITE_TAB } from '../_shared/ingestplan.js';

const SEASON = Deno.env.get('FPL_SEASON') ?? '2026/27';
const SOURCE = (Deno.env.get('TABS_SOURCE') ?? 'snapshots').toLowerCase();
const CACHE_S = Number(Deno.env.get('TABS_CACHE_SECONDS') ?? '60');

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_ANON_KEY')!);

/* The tabs this public function serves (S1, 11 Oct 2026): exactly what the app reads from Supabase behind
 * ?data=supabase (src/data/tabs.js TABS less SHEET_ONLY and the EA tabs, plus Meta for the stale banner). Everything
 * else is refused with 403: Managers (logins, tokens), Social and Posts (the web app's own tabs, never on Supabase),
 * Specials (the web app's address; the app reads it from the Sheet), FC27 and EA Map (EA data), Ratings, Grades,
 * Draft Board, MOTM, and League (the ingest's slim copy of FPL's details, with the managers' full names). tests/supabase.js
 * holds this list against the app's. */
const TAB_ALLOW = new Set(['Rosters', 'Standings', 'H2H Fixtures', 'Matchweeks', 'Club Fixtures', 'Clubs', 'Transactions',
  'Predictions', 'GW Stats', 'Players', 'GW Log', 'Fixture BPS', 'Meta']);

const json = (code: number, body: unknown, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status: code, headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS, ...extra } });

type Row = unknown[];

/** the league's row for the current season (any status), or null */
async function league(fplId: number) {
  const { data, error } = await sb.from('leagues').select('id, name, config, status').eq('fpl_league_id', fplId).eq('season', SEASON).maybeSingle();
  if (error) throw error;
  return data ?? null;
}

/** snapshots backend: rows for one (league|global) scope, blocks concatenated in numeric order. */
async function snapshotTab(leagueId: string | null, tab: string): Promise<{ header: string[] | null; rows: Row[] } | null> {
  let q = sb.from('tab_snapshots').select('header, rows, block').eq('season', SEASON).eq('tab', tab);
  q = leagueId ? q.eq('league_id', leagueId) : q.is('league_id', null);
  const { data, error } = await q;
  if (error) throw error;
  if (!data || !data.length) return null;
  const num = (b: string) => (/^\d+$/.test(b) ? Number(b) : -1);          // 'all' sorts first, then GW blocks 1..38
  data.sort((a, b) => num(a.block as string) - num(b.block as string));
  const rows: Row[] = []; let header: string[] | null = null;
  for (const b of data) { header = header ?? (b.header as string[] | null); rows.push(...(b.rows as Row[])); }
  return { header, rows };
}

/** v2 backend: tab_rows() gives [{col: val}, ...]; rebuild header/rows in first-object key order. */
async function v2Tab(leagueId: string, tab: string): Promise<{ header: string[] | null; rows: Row[] } | null> {
  const { data, error } = await sb.rpc('tab_rows', { p_league: leagueId, p_tab: tab });
  if (error) { if (/unknown tab/.test(error.message)) return null; throw error; }
  const objs = (data ?? []) as Record<string, unknown>[];
  if (!objs.length) return { header: null, rows: [] };
  const header = Object.keys(objs[0]);
  return { header, rows: objs.map(o => header.map(h => o[h] ?? '')) };
}

/** the slim FPL details the ingest keeps for the league (ingestplan.js LITE_TAB), or null before its first run */
async function lite(leagueId: string) {
  const { data, error } = await sb.from('tab_snapshots').select('meta').eq('league_id', leagueId).eq('season', SEASON).eq('tab', LITE_TAB).eq('block', 'all').maybeSingle();
  if (error) throw error;
  return data?.meta ?? null;
}

const store = {
  league,
  lite,
  read: (leagueId: string | null, tab: string) => (SOURCE === 'v2' ? (leagueId ? v2Tab(leagueId, tab) : Promise.resolve(null)) : snapshotTab(leagueId, tab)),
};

Deno.serve(async (req) => {
  const path = new URL(req.url).pathname;

  // /health: ingest freshness for the status page (last runs + how many leagues are active). Wave 13: it no longer lists
  // every registered league's id and name (anyone could read the beta's league list from it); /health?league=<id> adds
  // that one league's Standings time, without its name (fplgg/tools/parity/parity.js asks for El Matador's this way)
  if (req.method === 'GET' && /\/health\/?$/.test(path)) {
    try {
      const { data: runs } = await sb.from('ingest_runs').select('started_at, finished_at, ok, error').order('id', { ascending: false }).limit(10);
      const { data: lgs } = await sb.from('leagues').select('id, fpl_league_id').eq('season', SEASON).eq('status', 'active');
      const one = Number(new URL(req.url).searchParams.get('league'));
      const leagues = [];
      for (const lg of (lgs ?? []).filter(l => Number.isInteger(one) && one > 0 && Number(l.fpl_league_id) === one)) {
        const { data: t } = await sb.from('tab_snapshots').select('updated_at').eq('league_id', lg.id).eq('tab', 'Standings').maybeSingle();
        leagues.push({ league: lg.fpl_league_id, standingsUpdated: t?.updated_at ?? null });
      }
      return json(200, { now: new Date().toISOString(), runs: runs ?? [], activeLeagues: (lgs ?? []).length, leagues }, { 'Cache-Control': 'no-store' });
    } catch (e) { return json(500, { error: String((e as Error).message ?? e) }); }
  }

  try {
    const r = await route(req.method, path, store, { allow: TAB_ALLOW, season: SEASON, cacheS: CACHE_S });
    if (!r) return json(404, { error: 'expected /league/{fplDraftLeagueId}/tab/{name}, /league/{id}/config, or /health' });
    return new Response(r.body === null ? null : JSON.stringify(r.body), { status: r.status, headers: r.headers });
  } catch (e) {
    return json(500, { ok: false, error: String((e as Error).message ?? e) });
  }
});
