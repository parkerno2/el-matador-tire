// supabase/functions/league-lookup/index.ts: a read of an FPL Draft league for a page (the FPL API sends no CORS headers,
// so a browser page cannot read a league itself).
//
//   GET /functions/v1/league-lookup?id={fplDraftLeagueId}
//   -> { ok: true, league: { id, name, draftStatus, scoring, size, transactionMode, average }, teams: [{ fplEntryId, name, manager, firstName }], warnings: [...] }
//   -> { ok: false, error }  (404 unknown id, 422 not usable yet, 502 FPL down)
//
// It proxies exactly one read-only endpoint (/api/league/{id}/details), trims it to what a page needs, and applies the
// same rules as register-league (../_shared/leaguecfg.js): the draft done, 2 to 16 teams, odd sizes too (wave 12 and
// 13: FPL Draft adds an average team that scores the league's gameweek average, so every manager has a match each
// gameweek; it is no team of the league). manager is the first name and the last initial (S1: no full names).
// Deploy: from main by .github/workflows/supabase.yml (verify_jwt off).

import { entriesOf, drafted, shortMgr, MIN_TEAMS, MAX_TEAMS } from '../_shared/leaguecfg.js';

const DRAFT = 'https://draft.premierleague.com/api/';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Allow-Headers': 'authorization, content-type' };
const json = (code: number, body: unknown) => new Response(JSON.stringify(body), { status: code, headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const id = Number(new URL(req.url).searchParams.get('id'));
  if (!Number.isInteger(id) || id <= 0) return json(400, { ok: false, error: 'id must be a whole number: the number in your league\'s Draft link.' });
  let r: Response;
  try { r = await fetch(`${DRAFT}league/${id}/details?_cb=${Date.now()}`, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) matchweek-lookup/0.2', 'Cache-Control': 'no-cache', 'Pragma': 'no-cache' } }); }
  catch { return json(502, { ok: false, error: 'FPL is not answering right now. Try again in a minute.' }); }
  if (r.status === 404) return json(404, { ok: false, error: `There is no FPL Draft league with the id ${id}.` });
  if (!r.ok) return json(502, { ok: false, error: `FPL answered ${r.status}. Try again in a minute.` });
  const body = await r.text();
  // deno-lint-ignore no-explicit-any
  let d: Record<string, any>;
  try { d = JSON.parse(body); } catch { return json(502, { ok: false, error: 'FPL answered something that is not a league (status ' + r.status + ').' }); }
  const entries = entriesOf(d) as Record<string, unknown>[];
  const warnings: string[] = [];
  // the draft done: FPL's draft_status regressed on 31 Aug 2026 (it reads 'pre' for drafted leagues), so also a closed
  // league or any match already started
  if (!drafted(d)) return json(422, { ok: false, error: 'This league has not drafted yet. Come back once the draft is done.' });
  if (entries.length < MIN_TEAMS || entries.length > MAX_TEAMS) return json(422, { ok: false, error: `Matchweek takes leagues of ${MIN_TEAMS} to ${MAX_TEAMS} teams, and this one has ${entries.length}.` });
  const average = entries.length % 2 === 1;
  if (average) warnings.push(`${entries.length} teams: FPL adds an average team that scores the league's gameweek average, so every manager has a match each gameweek, and Matchweek shows it as Average.`);
  if (d.league?.scoring !== 'h') warnings.push('This league is scored on points, not head-to-head, and Matchweek is built for head-to-head.');
  return json(200, {
    ok: true,
    league: { id: d.league.id, name: d.league.name, draftStatus: d.league.draft_status, scoring: d.league.scoring, size: entries.length, transactionMode: d.league.transaction_mode, average },
    teams: entries.map(e => ({ fplEntryId: e.entry_id, name: e.entry_name, manager: shortMgr(e.player_first_name, e.player_last_name), firstName: e.player_first_name ?? '' })),
    warnings,
  });
});
