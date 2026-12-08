/* worker.mjs: matchweek.gg's Worker. Every path but /l/ and /__worker is served from site/public exactly as before (the
   ASSETS binding; a path that matches a file never reaches this script at all).

   A league's app (wave 13, the Matchweek beta, 8 Dec 2026): https://matchweek.gg/l/<FPL Draft league id>/ is the app for
   that league, composed here from the product build in site/public/app/ (written by fplgg/tools/matchweek's product
   build) and the league's config from Supabase (tabs/league/<id>/config, league.json's shape):
     /l/<id>               a 301 to /l/<id>/
     /l/<id>/              app/index.html with __MW_NAME__ (the <title>) as the league's name, HTML-escaped
     /l/<id>/core.js       const LEAGUE=<config>; const HISTORY=[]; then app/core.gen.js (the engine with neither in
                           front), the config escaped exactly as tools/league.js header() escapes it
     /l/<id>/manifest.webmanifest   app/manifest.webmanifest with __MW_NAME__ and __MW_START__ (/l/<id>/) filled in
     /l/<id>/<file>        app/<file> (app.js, app.css, sw.js and the rest); a path with a dot segment, a backslash,
                           an encoded slash or any other character is refused (400)
   The config is kept at the edge for 5 minutes (the Cache API, keyed per league). A league Supabase does not know
   answers a 302 to /join/?l=<id>, never cached, so a league added a moment ago opens at once. Supabase down: a short
   page that says so (503), never a broken app. No site/public/l/ folder may exist: it would shadow this.

   The cron triggers (wrangler.jsonc) exist because GitHub runs this repo's scheduled workflows hours late (observed 5
   to 9 hours on the daily faces workflow, and no 15-minute Monitor run in 90 minutes), while Cloudflare's cron fires
   on time. Each tick starts the matching GitHub workflow through the workflow_dispatch API: the Monitor every 15
   minutes and the Facts bot every 3 hours. That call needs a GitHub token with Actions: write on the repo, stored as
   the Worker secret GITHUB_TOKEN (Cloudflare dashboard, Workers & Pages, matchweek, Settings, Variables and Secrets).
   Without the secret every tick is a no-op, so the site is never affected by this file. Nothing here is logged beyond
   one line a tick; the token never leaves the request header. */
export const REPO = 'parkerno2/el-matador-tire';
export const JOBS = { '*/15 * * * *': 'monitor.yml', '23 */3 * * *': 'facts.yml' };
export const SUPABASE = 'https://vcokquhzqpqvwrybndnr.supabase.co/functions/v1';
export const CONFIG_TTL_S = 300;

/* starts one workflow on main; { ok, status, workflow } or { ok: false, skipped } */
export async function dispatch(env, workflow, fetchFn) {
  const token = env && env.GITHUB_TOKEN;
  if (!token) return { ok: false, skipped: 'no GITHUB_TOKEN secret on the Worker', workflow };
  const f = fetchFn || fetch;
  try {
    const r = await f('https://api.github.com/repos/' + REPO + '/actions/workflows/' + workflow + '/dispatches', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + token, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'content-type': 'application/json', 'user-agent': 'matchweek-worker' },
      body: JSON.stringify({ ref: 'main' }),
    });
    return { ok: r.status === 204, status: r.status, workflow };
  } catch (e) { return { ok: false, status: 0, workflow, error: String(e && e.message || e).slice(0, 120) }; }
}

/* ---------- a league's app: /l/<id>/ ---------- */
/* the league's id and the file asked for, or { redirect } (no slash after the id), or { bad } (a path refused), or null
   (not a league path) */
export function leaguePath(pathname) {
  const m = /^\/l\/(\d{1,12})(\/.*)?$/.exec(pathname);
  if (!m) return null;
  const id = Number(m[1]);
  if (!(id > 0)) return null;
  if (m[2] == null) return { id, redirect: true };
  const rest = m[2].slice(1);
  if (rest === '' || rest === 'index.html') return { id, file: 'index.html' };
  /* refused: an encoded slash, backslash or NUL, a dot segment, an empty segment, anything but letters, digits, dot,
     dash and underscore, or a segment that starts with a dot */
  if (/%2f|%5c|%00|%2e/i.test(rest)) return { id, bad: true };
  let dec; try { dec = decodeURIComponent(rest); } catch (e) { return { id, bad: true }; }
  if (!/^[A-Za-z0-9_-][A-Za-z0-9._-]*(\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$/.test(dec) || dec.split('/').some(s => s === '.' || s === '..')) return { id, bad: true };
  return { id, file: dec };
}
export const escHtml = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* the LEAGUE line, exactly as fplgg/tools/matchweek/tools/league.js header() writes it */
export const leagueLine = cfg => 'const LEAGUE=' + JSON.stringify(cfg).replace(/<\/script/gi, '<\\/script').replace(/[\u2028\u2029]/g, c => '\\u' + c.charCodeAt(0).toString(16)) + ';\n';
export const coreJs = (cfg, gen) => leagueLine(cfg) + 'const HISTORY=[];\n' + gen;
/* the manifest's placeholders sit inside JSON strings: the name is filled in JSON-escaped */
export const fillManifest = (text, name, start) => text.split('__MW_NAME__').join(JSON.stringify(String(name)).slice(1, -1).replace(/</g, '\\u003c')).split('__MW_START__').join(start);
export const fillIndex = (text, name) => text.split('__MW_NAME__').join(escHtml(name));
const okConfig = c => !!c && typeof c === 'object' && typeof c.name === 'string' && !!c.name.trim() && c.teams && typeof c.teams === 'object' && !Array.isArray(c.teams) && Object.keys(c.teams).length >= 2;

/* the league's config: { config } , { missing } (not on Matchweek) or { down } (Supabase did not answer) */
export async function leagueConfig(id, origin, env, ctx, fetchFn) {
  const cache = typeof caches !== 'undefined' && caches && caches.default ? caches.default : null;
  const key = origin + '/__mw/config/' + id;
  if (cache) { try { const hit = await cache.match(key); if (hit) { const j = await hit.json(); if (okConfig(j)) return { config: j, cached: true }; } } catch (e) { /* a cache miss */ } }
  const base = (env && env.SUPABASE_FUNCTIONS) || SUPABASE;
  let r;
  try { r = await (fetchFn || fetch)(base + '/tabs/league/' + id + '/config', { headers: { accept: 'application/json', 'user-agent': 'matchweek-worker' } }); }
  catch (e) { return { down: true }; }
  if (r.status === 404) return { missing: true };
  if (r.status !== 200) return { down: true };
  let j; try { j = await r.json(); } catch (e) { return { down: true }; }
  const config = j && j.config;
  if (!(j && j.ok !== false) || !okConfig(config)) return { down: true };
  if (cache) {
    const put = cache.put(key, new Response(JSON.stringify(config), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=' + CONFIG_TTL_S } })).catch(() => {});
    if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(put); else await put;
  }
  return { config };
}

const page = (status, title, text) => new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + escHtml(title) + '</title><style>:root{color-scheme:dark light}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b1020;color:#eef1f8;font:16px/1.5 system-ui,sans-serif;padding:16px}@media (prefers-color-scheme:light){body{background:#f3f4f7;color:#0a1022}}p{max-width:30em;text-align:center}</style></head><body><p>' + escHtml(text) + '</p></body></html>', { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });

/* one file of the product build, from the static assets (app/ is served with the default html_handling, so its index
   is asked for as app/, and a redirect the assets answer is followed once) */
async function asset(env, origin, path) {
  let r = await env.ASSETS.fetch(new Request(origin + path));
  if (r.status >= 300 && r.status < 400 && r.headers.get('location')) r = await env.ASSETS.fetch(new Request(new URL(r.headers.get('location'), origin + path).toString()));
  return r;
}

export async function serveLeague(request, env, ctx, lp, fetchFn) {
  const url = new URL(request.url), origin = url.origin, method = request.method || 'GET';
  if (method !== 'GET' && method !== 'HEAD') return new Response('GET only', { status: 405, headers: { allow: 'GET, HEAD' } });
  if (lp.redirect) return new Response(null, { status: 301, headers: { location: origin + '/l/' + lp.id + '/' + url.search } });
  if (lp.bad) return new Response('Bad path', { status: 400, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  const composed = lp.file === 'index.html' || lp.file === 'core.js' || lp.file === 'manifest.webmanifest';
  if (!composed) return asset(env, origin, '/app/' + lp.file);
  const lc = await leagueConfig(lp.id, origin, env, ctx, fetchFn);
  if (lc.missing) return new Response(null, { status: 302, headers: { location: origin + '/join/?l=' + lp.id, 'cache-control': 'no-store' } });
  if (lc.down) return page(503, 'Matchweek', 'Matchweek cannot reach this league\'s data right now. Try again in a minute.');
  const cfg = lc.config, start = '/l/' + lp.id + '/';
  const src = await asset(env, origin, lp.file === 'index.html' ? '/app/' : lp.file === 'core.js' ? '/app/core.gen.js' : '/app/manifest.webmanifest');
  if (src.status !== 200) return page(503, 'Matchweek', 'Matchweek is being updated. Try again in a minute.');
  const text = await src.text();
  if (lp.file === 'index.html') return new Response(fillIndex(text, cfg.name), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' } });
  if (lp.file === 'core.js') return new Response(coreJs(cfg, text), { headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'public, max-age=' + CONFIG_TTL_S } });
  return new Response(fillManifest(text, cfg.name, start), { headers: { 'content-type': 'application/manifest+json; charset=utf-8', 'cache-control': 'public, max-age=' + CONFIG_TTL_S } });
}

export default {
  async scheduled(event, env, ctx) {
    const workflow = JOBS[event && event.cron];
    if (!workflow) { console.log(JSON.stringify({ cron: event && event.cron, skipped: 'no workflow for this cron' })); return; }
    const r = await dispatch(env, workflow);
    console.log(JSON.stringify(Object.assign({ cron: event.cron }, r)));
  },
  async fetch(request, env, ctx) {
    const pathname = new URL(request.url).pathname;
    /* /__worker: is this script deployed, with which crons, and is the token set (yes or no, never the value) */
    if (pathname === '/__worker') {
      /* bindings: the names and kinds the script sees (a secret is a string), never a value */
      const bindings = {}; try { Object.keys(env || {}).sort().forEach(k => { const v = env[k]; bindings[k] = typeof v === 'string' ? 'secret or text (' + v.length + ' chars)' : typeof v; }); } catch (e) { bindings.error = String(e && e.message || e).slice(0, 80); }
      return new Response(JSON.stringify({ worker: 'matchweek', crons: Object.keys(JOBS), token: !!(env && env.GITHUB_TOKEN), bindings, time: new Date().toISOString() }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    }
    const lp = leaguePath(pathname);
    if (lp) return serveLeague(request, env, ctx, lp);
    return env.ASSETS.fetch(request);
  },
};
