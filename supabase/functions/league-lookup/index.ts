// supabase/functions/league-lookup/index.ts: a read of an FPL Draft league for a page (the FPL API sends no CORS headers,
// so a browser page cannot read a league itself).
//
//   GET /functions/v1/league-lookup?id={fplDraftLeagueId}
//   -> { ok: true, league: { id, name, draftStatus, scoring, size, transactionMode, average }, teams: [{ fplEntryId, name, manager, firstName }], warnings: [...] }
//   -> { ok: false, error, code }  (400 bad-request, 404 not-found, 422 not-drafted or size, 502 fpl)
//
//   GET /functions/v1/league-lookup?entry={fplDraftTeamId}      (wave 15: matchweek.gg takes a team's link)
//   -> the same answer for the league that team plays in, plus via: { entryId, team }
//   -> { ok: false, error, code }  (404 team-none, 422 team-many, 502 fpl, and the league's own refusals with via)
//
// The rules are ../_shared/lookup.js (pure, tested by tests/supabase.js): the same as register-league's
// (../_shared/leaguecfg.js: the draft done, 2 to 16 teams, odd sizes too, where FPL Draft adds an average team that
// scores the league's gameweek average and is no team of the league), manager as the first name and the last initial
// (S1: no full names), and a team's league named only when FPL's answer is exactly the shape expected. This file
// proxies two read-only endpoints and nothing else: /api/league/{id}/details and /api/entry/{id}/public.
// Deploy: from main by .github/workflows/supabase.yml (verify_jwt off).

import { lookup } from '../_shared/lookup.js';

const DRAFT = 'https://draft.premierleague.com/api/';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Allow-Headers': 'authorization, content-type' };
const json = (code: number, body: unknown) => new Response(JSON.stringify(body), { status: code, headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS } });
const HEADERS = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) matchweek-lookup/0.3', 'Cache-Control': 'no-cache', 'Pragma': 'no-cache' };

// one GET to FPL Draft: the status and the body as JSON (null when it is not JSON); throws when FPL cannot be reached
const read = async (path: string) => {
  const r = await fetch(`${DRAFT}${path}?_cb=${Date.now()}`, { headers: HEADERS });
  const text = await r.text();
  let j = null; try { j = JSON.parse(text); } catch { j = null; }
  return { status: r.status, json: j };
};
const deps = {
  fetchDetails: (id: number) => read(`league/${id}/details`),
  fetchEntry: (id: number) => read(`entry/${id}/public`),
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const q = new URL(req.url).searchParams;
  try {
    const r = await lookup({ id: q.get('id'), entry: q.get('entry') }, deps);
    return json(r.status, r.body);
  } catch (e) {
    console.warn('league-lookup', e);
    return json(500, { ok: false, error: 'Something went wrong on our side. Try again in a minute.', code: 'server' });
  }
});
