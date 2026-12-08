/* supabase/functions/_shared/tabsapi.js: the public, read-only tabs function's routes (wave 13, the Matchweek beta).
   Pure ESM: tabs/index.ts gives it a store (the database reads) and the allowlist, tests/supabase.js gives it stubs.

     GET /league/{id}/config     { ok: true, config }: the league.json-shape config (leaguecfg.js toLeagueConfig from the
                                 league's row and the slim FPL details the ingest keeps, then publicConfig), sound by
                                 tools/league.js problems(); 404 { ok: false, error } for a league that is not
                                 registered (or not active). Cached 5 minutes.
     GET /league/{id}/tab/{name} { header, rows } as before: the tab off TAB_ALLOW is a 403 before anything is read; the
                                 league's own rows first, then the global copy, except OWN_TABS (Players, GW Stats,
                                 Matchweeks) for a product league, which come from its own scope only: the global
                                 copies carry the Sheet's league's owners and months. Cached 60 seconds.
   CORS: any origin may read (the data is public and no credential is sent), so matchweek.gg/l/<id>/ and El Matador's
   own page both can. */
import { toLeagueConfig, publicConfig, problems, hasSheet } from './leaguecfg.js';
import { OWN_TABS } from './ingestplan.js';

export const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Allow-Headers': 'authorization, content-type' };
export const CONFIG_CACHE_S = 300;
const reply = (status, body, headers) => ({ status, body, headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, CORS, headers || {}) });

/* store: { league(fplId) -> { id, name, config, status } | null, read(leagueUuid | null, tab) -> { header, rows } | null,
            lite(leagueUuid) -> the slim details | null }
   returns { status, body, headers }, or null for a path this module does not route (index.ts: /health) */
export async function route(method, path, store, opts) {
  const o = opts || {}, allow = o.allow || new Set(), season = o.season || '', cacheS = o.cacheS == null ? 60 : o.cacheS;
  if (method === 'OPTIONS') return { status: 204, body: null, headers: Object.assign({}, CORS) };
  if (method !== 'GET') return reply(405, { ok: false, error: 'GET only' });

  const mc = /\/league\/(\d{1,12})\/config\/?$/.exec(path);
  if (mc) {
    const id = Number(mc[1]);
    const row = await store.league(id);
    if (!row || row.status !== 'active') return reply(404, { ok: false, error: 'League ' + id + ' is not on Matchweek for ' + season + '.' });
    const lite = await store.lite(row.id);
    let config = publicConfig(toLeagueConfig(lite, row.config, { id }), id);
    if (lite && problems(config).length) config = publicConfig(toLeagueConfig(null, row.config, { id }), id);   /* the row alone, if the slim details do not make a sound config */
    const bad = problems(config);
    if (bad.length) return reply(500, { ok: false, error: 'The league settings are not sound yet: ' + bad.slice(0, 3).join('; ') });
    return reply(200, { ok: true, config }, { 'Cache-Control': 'public, max-age=' + CONFIG_CACHE_S });
  }

  const m = /\/league\/(\d{1,12})\/tab\/([^/]+)\/?$/.exec(path);
  if (!m) return null;
  let tab;
  try { tab = decodeURIComponent(m[2]); } catch (e) { return reply(400, { error: 'a tab name that cannot be read' }); }
  if (!allow.has(tab)) return reply(403, { error: 'the tab "' + tab + '" is not served' });
  const fplId = Number(m[1]);
  const row = await store.league(fplId);
  if (!row) return reply(404, { error: 'no league ' + fplId + ' for ' + season });
  const ownOnly = OWN_TABS.includes(tab) && !hasSheet(row.config);
  const t = (await store.read(row.id, tab)) || (ownOnly ? null : await store.read(null, tab));
  if (!t) return reply(404, { error: 'no such tab "' + tab + '"' });   // a real 404: gviz's "first sheet" trap (bug list #5) does not exist here
  return reply(200, t, { 'Cache-Control': 'public, max-age=' + cacheS });
}
