// matchweek.gg Worker tests (site/worker.mjs): the cron ticks start the right GitHub workflow with the token, do
// nothing without it, and requests go to the static assets. Plain Node.   node tests/worker.js
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (info ? '  ' + info : '')); };
(async () => {
  const W = await import('../site/worker.mjs');
  const calls = [], logs = [], origLog = console.log;
  const fetchFn = async (url, o) => { calls.push({ url, o }); return { status: 204 }; };
  let r = await W.dispatch({ GITHUB_TOKEN: 'ghp_test' }, 'monitor.yml', fetchFn);
  const c = calls[0];
  check('dispatch posts workflow_dispatch for the workflow on main with the token, the API version and a user agent', r.ok && r.status === 204 && c.url === 'https://api.github.com/repos/parkerno2/el-matador-tire/actions/workflows/monitor.yml/dispatches' && c.o.method === 'POST' &&
    c.o.headers.authorization === 'Bearer ghp_test' && c.o.headers.accept === 'application/vnd.github+json' && c.o.headers['x-github-api-version'] === '2022-11-28' && /matchweek/.test(c.o.headers['user-agent']) && c.o.body === '{"ref":"main"}', JSON.stringify(c));
  r = await W.dispatch({}, 'monitor.yml', fetchFn);
  check('no token: skipped, nothing called', r.ok === false && /no GITHUB_TOKEN/.test(r.skipped) && calls.length === 1);
  r = await W.dispatch({ GITHUB_TOKEN: 't' }, 'facts.yml', async () => ({ status: 401 }));
  check('a refused token: ok false with the status, nothing thrown', r.ok === false && r.status === 401 && r.workflow === 'facts.yml');
  r = await W.dispatch({ GITHUB_TOKEN: 't' }, 'facts.yml', async () => { throw new Error('network down'); });
  check('fetch throwing: caught', r.ok === false && /network down/.test(r.error));
  /* the scheduled handler picks the workflow by cron */
  console.log = m => logs.push(String(m));
  globalThis.fetch = fetchFn;
  await W.default.scheduled({ cron: '*/15 * * * *' }, { GITHUB_TOKEN: 't' }, {});
  await W.default.scheduled({ cron: '23 */3 * * *' }, { GITHUB_TOKEN: 't' }, {});
  await W.default.scheduled({ cron: '0 0 1 1 *' }, { GITHUB_TOKEN: 't' }, {});
  await W.default.scheduled({ cron: '*/15 * * * *' }, {}, {});
  console.log = origLog;
  check('every 15 minutes: the Monitor; minute 23 every 3 hours: the Facts bot; an unknown cron: nothing; no token: a logged no-op', calls.length === 3 && /monitor\.yml/.test(calls[1].url) && /facts\.yml/.test(calls[2].url) &&
    logs.length === 4 && /no workflow for this cron/.test(logs[2]) && /no GITHUB_TOKEN/.test(logs[3]) && !/ghp_|Bearer/.test(logs.join(' ')), logs.join(' | '));
  check('the crons in wrangler.jsonc are the ones the Worker knows', (() => { const j = require('fs').readFileSync(__dirname + '/../site/wrangler.jsonc', 'utf8'); return Object.keys(W.JOBS).every(cr => j.includes('"' + cr + '"')) && /"main": "worker\.mjs"/.test(j) && /"binding": "ASSETS"/.test(j); })());
  /* requests: straight to the assets */
  let served = null;
  const res = await W.default.fetch({ url: 'https://matchweek.gg/status' }, { ASSETS: { fetch: async req => { served = req; return { status: 200 }; } } });
  check('a request is served by the ASSETS binding untouched', res.status === 200 && served && served.url === 'https://matchweek.gg/status');
  const diag = await W.default.fetch({ url: 'https://matchweek.gg/__worker' }, { GITHUB_TOKEN: 'secret-value', ASSETS: { fetch: async () => ({ status: 404 }) } });
  const dj = JSON.parse(await diag.text());
  check('/__worker says the script is deployed, its crons, whether the token is set, and the binding names and kinds, never the token', diag.status === 200 && dj.worker === 'matchweek' && dj.crons.length === 2 && dj.token === true && !/secret-value/.test(JSON.stringify(dj)) && diag.headers.get('cache-control') === 'no-store' && dj.bindings.GITHUB_TOKEN === 'secret or text (12 chars)' && dj.bindings.ASSETS === 'object', JSON.stringify(dj));
  const diag2 = JSON.parse(await (await W.default.fetch({ url: 'https://matchweek.gg/__worker' }, { ASSETS: { fetch: async () => ({ status: 404 }) } })).text());
  check('/__worker without the secret: token false', diag2.token === false);

  /* ---------- wave 13: a league's app at /l/<id>/, composed from site/public/app/ and the league's config ---------- */
  const fs = require('fs'), vm = require('vm');
  const LJ = require('../fplgg/tools/matchweek/tools/league.js');
  const NAME = 'Sunday </script><b>"Best"</b> & \'co\' \u2028 League';
  const cfg = { name: NAME, fpl: 123, brand: { clean: true, images: 'official' }, teams: {
    'Harbour Lights': { mgr: 'Ada M.', first: 'Ada', ini: 'AM', short: 'Harbour', col: '#2274AF', preset: 'steel', entry: 5000 },
    'Copper </script> Kettle': { mgr: 'Basil O.', first: 'Basil', ini: 'BO', short: 'Kettle', col: '#D6001C', preset: 'red', entry: 5001 } } };
  check('the test league\'s config is sound by tools/league.js', LJ.problems(cfg).length === 0, LJ.problems(cfg).join('; '));
  const FILES = {
    '/app/': '<!doctype html><html><head><title>__MW_NAME__</title><meta name="apple-mobile-web-app-title" content="__MW_NAME__"><link rel="manifest" href="manifest.webmanifest"></head><body><script src="core.js"></script><script src="app.js"></script></body></html>',
    '/app/core.gen.js': '/* the engine */\nif(typeof LEAGUE==="undefined")throw new Error("no LEAGUE");\nvar ENGINE_TEAMS=Object.keys(LEAGUE.teams).length;\n',
    '/app/manifest.webmanifest': '{"name":"__MW_NAME__","short_name":"__MW_NAME__","start_url":"__MW_START__","scope":"__MW_START__","display":"standalone"}',
    '/app/app.js': 'console.log("app")', '/app/sw.js': 'self.addEventListener("fetch",()=>{})', '/app/app.css': 'body{}', '/index.html': 'landing',
  };
  const assetCalls = [];
  const ASSETS = { fetch: async req => { const p = new URL(req.url).pathname; assetCalls.push(p); return p in FILES ? new Response(FILES[p], { status: 200, headers: { 'content-type': /\.js$/.test(p) ? 'text/javascript' : 'text/plain' } }) : new Response('not found', { status: 404 }); } };
  const sbCalls = [];
  globalThis.fetch = async url => {
    sbCalls.push(String(url));
    const m = /\/tabs\/league\/(\d+)\/config$/.exec(String(url)), id = m && m[1];
    if (id === '123') return new Response(JSON.stringify({ ok: true, config: cfg }), { status: 200, headers: { 'content-type': 'application/json' } });
    if (id === '777') return new Response(JSON.stringify({ name: 'Old', fplLeagueId: 777, config: { teams: [{ name: 'A' }, { name: 'B' }] } }), { status: 200 });
    if (id === '500') throw new Error('network down');
    if (id === '501') return new Response(JSON.stringify({ ok: false, error: 'not sound' }), { status: 500 });
    return new Response(JSON.stringify({ ok: false, error: 'League ' + id + ' is not on Matchweek' }), { status: 404 });
  };
  const edge = new Map(); let puts = 0;
  globalThis.caches = { default: { match: async k => { const v = edge.get(String(k)); return v ? new Response(v.body, { headers: v.headers }) : undefined; }, put: async (k, res) => { puts++; edge.set(String(k), { body: await res.text(), headers: Object.fromEntries(res.headers) }); } } };
  const waits = [], ctx = { waitUntil: p => waits.push(p) };
  const get = async (p, init) => { const r = await W.default.fetch(new Request('https://matchweek.gg' + p, init), { ASSETS }, ctx); await Promise.all(waits); return r; };
  let rr = await get('/l/123');
  check('/l/<id> without the slash: a 301 to /l/<id>/, the query kept', rr.status === 301 && rr.headers.get('location') === 'https://matchweek.gg/l/123/' && (await get('/l/123?data=x')).headers.get('location') === 'https://matchweek.gg/l/123/?data=x');
  rr = await get('/l/123/');
  const html = await rr.text();
  check('/l/<id>/: app/index.html with __MW_NAME__ as the league\'s name, HTML-escaped (a </script>, quotes and an ampersand in the name break nothing)', rr.status === 200 && /text\/html/.test(rr.headers.get('content-type')) && html.includes('<title>Sunday &lt;/script&gt;&lt;b&gt;&quot;Best&quot;&lt;/b&gt; &amp; &#39;co&#39; \u2028 League</title>') && !html.includes('__MW_NAME__') && (html.match(/<\/script>/g) || []).length === 2 && html.includes('content="Sunday &lt;/script&gt;'), html.slice(0, 200));
  check('/l/<id>/index.html is the same page', (await (await get('/l/123/index.html')).text()) === html);
  rr = await get('/l/123/core.js');
  const core = await rr.text();
  check('/l/<id>/core.js: const LEAGUE=<config> escaped exactly as tools/league.js header() escapes it, const HISTORY=[], then app/core.gen.js', rr.status === 200 && /javascript/.test(rr.headers.get('content-type')) && core === LJ.header(cfg) + 'const HISTORY=[];\n' + FILES['/app/core.gen.js'] && W.coreJs(cfg, 'X') === LJ.header(cfg) + 'const HISTORY=[];\nX');
  check('core.js: no </script> and no raw line separator left in it, and it runs: LEAGUE is the config, HISTORY empty, the engine sees every team', !/<\/script/i.test(core) && !/[\u2028\u2029]/.test(core) && core.includes('\\u2028') && (() => { const c = vm.createContext({}); vm.runInContext(core + ';this.L=LEAGUE;this.H=HISTORY;this.N=ENGINE_TEAMS;', c); return JSON.stringify(c.L) === JSON.stringify(cfg) && Array.isArray(c.H) && c.H.length === 0 && c.N === 2; })());
  rr = await get('/l/123/manifest.webmanifest');
  const man = JSON.parse(await rr.text());
  check('/l/<id>/manifest.webmanifest: the name and the start address filled in, still JSON', rr.status === 200 && /manifest\+json/.test(rr.headers.get('content-type')) && man.name === NAME && man.short_name === NAME && man.start_url === '/l/123/' && man.scope === '/l/123/');
  assetCalls.length = 0;
  const appJs = await get('/l/123/app.js'), sw = await get('/l/123/sw.js'), miss = await get('/l/123/nothing.js');
  check('/l/<id>/<file>: any other file from app/ as the assets serve it (a missing one is their 404)', appJs.status === 200 && (await appJs.text()) === FILES['/app/app.js'] && sw.status === 200 && miss.status === 404 && assetCalls.join() === '/app/app.js,/app/sw.js,/app/nothing.js');
  check('the config is asked of the contract\'s address, and kept at the edge for 5 minutes: one Supabase call for every page above', sbCalls.filter(u => u === 'https://vcokquhzqpqvwrybndnr.supabase.co/functions/v1/tabs/league/123/config').length === 1 && sbCalls.length === 1 && puts === 1 && /max-age=300/.test(edge.get('https://matchweek.gg/__mw/config/123').headers['cache-control']));
  edge.clear(); await get('/l/123/core.js');
  check('an expired (empty) edge cache asks Supabase again', sbCalls.length === 2);
  rr = await get('/l/999/');
  const rr2 = await get('/l/999/core.js');
  check('a league Supabase does not know: a 302 to /join/?l=<id>, never cached (asked again each time)', rr.status === 302 && rr.headers.get('location') === 'https://matchweek.gg/join/?l=999' && rr.headers.get('cache-control') === 'no-store' && rr2.status === 302 && sbCalls.filter(u => /\/999\/config$/.test(u)).length === 2 && !edge.has('https://matchweek.gg/__mw/config/999'));
  const down = await get('/l/500/'), bad = await get('/l/501/'), old = await get('/l/777/');
  check('Supabase down, an unsound config or the old reply shape: a short 503 page that says so, never a broken app', [down, bad, old].every(x => x.status === 503 && x.headers.get('cache-control') === 'no-store') && /cannot reach/.test(await down.text()));
  assetCalls.length = 0;
  const trav = ['/l/123/..%2f..%2fworker.mjs', '/l/123/%2e%2e%2fwrangler.jsonc', '/l/123/a%5cb', '/l/123/.env', '/l/123/a//b', '/l/123/%00', '/l/123/app.js%2f..%2f..', '/l/123/sub/.hidden', '/l/123/caf%C3%A9.js'];
  const tr = []; for (const p of trav) tr.push((await get(p)).status);
  check('path traversal refused: an encoded slash, dot or backslash, a NUL, a dot file, an empty segment or any other character is a 400, and nothing is read', tr.every(x => x === 400) && assetCalls.length === 0, tr.join());
  check('leaguePath: only /l/<digits> is a league; a dot segment the URL parser already resolved never reaches it', W.leaguePath('/l/abc/') === null && W.leaguePath('/l/0/') === null && W.leaguePath('/lx/1/') === null && W.leaguePath('/l/12/') .file === 'index.html' && W.leaguePath('/l/12/icons/a-b_c.png').file === 'icons/a-b_c.png' && new URL('https://matchweek.gg/l/1/%2e%2e/%2e%2e/worker.mjs').pathname === '/worker.mjs');
  served = null;
  const plain = await W.default.fetch({ url: 'https://matchweek.gg/l/abc/' }, { ASSETS: { fetch: async req => { served = req; return { status: 404 }; } } });
  check('every other path is the static site, untouched (/l/abc/, /join/)', plain.status === 404 && served.url === 'https://matchweek.gg/l/abc/' && (await W.default.fetch({ url: 'https://matchweek.gg/join/' }, { ASSETS: { fetch: async req => ({ status: 200, url: req.url }) } })).url === 'https://matchweek.gg/join/');
  const post = await get('/l/123/', { method: 'POST', body: 'x' });
  check('a league page answers GET and HEAD only', post.status === 405 && (await get('/l/123/', { method: 'HEAD' })).status === 200);
  check('no site/public/l/ folder (it would shadow the Worker\'s league pages)', !fs.existsSync(__dirname + '/../site/public/l'));

  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error('FAILED', e); process.exit(1); });
