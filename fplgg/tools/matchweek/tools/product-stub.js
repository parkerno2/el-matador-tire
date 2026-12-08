/* tools/product-stub.js: a local stand-in for the two servers the product (wave 13) talks to, for the tests, the
   contrast audit and the gallery (--product), which reach neither from a sandbox or CI:
     - matchweek.gg's Worker for /l/<id>/...: the league's index.html, core.js and manifest composed from the product
       build (app/) and the league's config as the contract has it (tools/product.js composeIndex, composeCore,
       composeManifest), any other file from app/, /l/<id> sent on to /l/<id>/, an unknown league sent to /join/?l=<id>,
       and a path that leaves app/ refused;
     - Supabase's public tabs function (supabase/functions/tabs): GET .../tabs/league/<id>/tab/<name> as { header, rows }
       from the league's data folder ({ cols, rows } a tab, the demo's and synth.js's files), 403 for a tab it does not
       serve (TAB_ALLOW), 404 for a league it does not know or a tab it has no rows for; /league/<id>/config as
       { ok: true, config }. A league marked pending has not had its first ingest: its own tabs (Rosters, Standings,
       H2H Fixtures, Transactions, GW Log) are 404s, the season's shared ones are served.
   leagues: { <id>: { cfg (league.json shape), data (a folder of <tab slug>.json), pending } }. serve() answers both on one
   local port (the tabs under /functions/v1/tabs); route(page) points a Playwright page's requests for the Supabase host
   at the same answers, so the app's own address for Supabase is used unchanged. fromDir(dir) reads the layout the
   tools take with --product: DIR/app (product-build.sh's output), DIR/league.json and DIR/data (synth.js --out DIR);
   it adds the same league once more, pending, for the "Setting up" screen. Plain Node. */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const P = require('./product.js');

/* the tabs Supabase serves (supabase/functions/tabs TAB_ALLOW; src/data/tabs.js SERVED is the app's copy) */
const TAB_ALLOW = ['Rosters', 'Standings', 'H2H Fixtures', 'Matchweeks', 'Club Fixtures', 'Clubs', 'Transactions', 'Predictions', 'GW Stats', 'Players', 'GW Log', 'Fixture BPS', 'Meta'];
/* a league's own tabs (league_id set in tab_snapshots); the rest are the season's, shared by every league */
const PER_LEAGUE = ['Rosters', 'Standings', 'H2H Fixtures', 'Transactions', 'GW Log'];
/* the ids the tools give a synthetic league (never a real league's: the stub never asks FPL) */
const STUB_ID = 999001, STUB_PENDING_ID = 999002;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };
const slug = name => String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.json';
/* the key a product page keeps a value under for a league (src/ui.js lsKey; tests/app-product.js holds the two together) */
const lsKey = (k, id) => (String(k).indexOf('emt-') === 0 && !['emt-theme', 'emt-pal'].includes(k) ? 'emt-' + id + '-' + String(k).slice(4) : String(k));

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS', 'access-control-allow-headers': 'authorization, content-type' };
const json = (status, body, extra) => ({ status, headers: Object.assign({ 'content-type': 'application/json; charset=utf-8' }, CORS, extra || {}), body: JSON.stringify(body) });

/* Supabase's tabs function: the reply for a path under /functions/v1/tabs */
function tabsReply(leagues, pathname) {
  const mc = /\/league\/(\d+)\/config\/?$/.exec(pathname);
  if (mc) { const lg = leagues[mc[1]]; return lg ? json(200, { ok: true, config: lg.cfg }) : json(404, { ok: false, error: 'no league ' + mc[1] }); }
  const m = /\/league\/(\d+)\/tab\/([^/]+)\/?$/.exec(pathname);
  if (!m) return json(404, { error: 'expected /league/{id}/tab/{name} or /league/{id}/config' });
  const name = decodeURIComponent(m[2]), lg = leagues[m[1]];
  if (!TAB_ALLOW.includes(name)) return json(403, { error: 'the tab "' + name + '" is not served' });
  if (!lg) return json(404, { error: 'no league ' + m[1] });
  if (lg.pending && PER_LEAGUE.includes(name)) return json(404, { error: 'no such tab "' + name + '"' });
  const f = lg.data ? path.join(lg.data, slug(name)) : '';
  /* Meta: the ingest's last run, written on every run; a folder without one gets the snapshot's own time */
  if (name === 'Meta' && (!f || !fs.existsSync(f)) && lg.updated) return json(200, { header: ['Key', 'Value'], rows: [['Updated', lg.updated]] });
  if (!f || !fs.existsSync(f)) return json(404, { error: 'no such tab "' + name + '"' });
  const t = JSON.parse(fs.readFileSync(f, 'utf8')), cols = t.cols || [];
  /* the wire shape: the header, then each row as an array in the header's order (tab_snapshots' rows) */
  return json(200, { header: cols, rows: (t.rows || []).map(r => (Array.isArray(r) ? r : cols.map(c => (r[c] == null ? '' : r[c])))) });
}
/* the Worker's /l/<id>/...: the reply for a path, or null for a path that is not a league's */
function leagueReply(app, leagues, pathname) {
  const m = /^\/l\/(\d+)(\/.*)?$/.exec(pathname);
  if (!m) return null;
  const id = m[1], rest = m[2];
  if (!leagues[id]) return { status: 302, headers: { location: '/join/?l=' + id }, body: '' };
  if (!rest) return { status: 301, headers: { location: '/l/' + id + '/' }, body: '' };
  const lg = leagues[id], name = lg.cfg.name;
  let rel; try { rel = decodeURIComponent(rest.slice(1)); } catch (e) { return { status: 400, headers: {}, body: 'bad path' }; }
  if (rel === '' || rel === 'index.html') return { status: 200, headers: { 'content-type': MIME['.html'], 'cache-control': 'no-cache' }, body: P.composeIndex(fs.readFileSync(path.join(app, 'index.html'), 'utf8'), name) };
  if (rel === 'core.js') return { status: 200, headers: { 'content-type': MIME['.js'] }, body: P.composeCore(lg.cfg, fs.readFileSync(path.join(app, 'core.gen.js'), 'utf8')) };
  if (rel === 'manifest.webmanifest') return { status: 200, headers: { 'content-type': MIME['.webmanifest'] }, body: P.composeManifest(fs.readFileSync(path.join(app, 'manifest.webmanifest'), 'utf8'), name, '/l/' + id + '/') };
  const f = path.resolve(app, rel);
  if (!f.startsWith(path.resolve(app) + path.sep) || /(^|[\\/])\.\.([\\/]|$)/.test(rel)) return { status: 400, headers: {}, body: 'refused' };
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return { status: 404, headers: {}, body: 'not found' };
  return { status: 200, headers: { 'content-type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' }, body: fs.readFileSync(f) };
}
/* both servers on one local port: { srv, port, origin, base(id), close() } */
function serve(opt) {
  const app = path.resolve(opt.app), leagues = opt.leagues || {};
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      const u = new URL(req.url, 'http://x'), send = r => { res.writeHead(r.status, r.headers); res.end(r.body); };
      if (req.method === 'OPTIONS') return send({ status: 204, headers: CORS, body: '' });
      if (u.pathname.startsWith('/functions/v1/tabs')) return send(tabsReply(leagues, u.pathname.slice('/functions/v1/tabs'.length)));
      const r = leagueReply(app, leagues, u.pathname);
      if (r) return send(r);
      send({ status: 404, headers: {}, body: 'not found' });
    });
    srv.listen(0, '127.0.0.1', () => {
      const port = srv.address().port, origin = 'http://127.0.0.1:' + port;
      resolve({ srv, port, origin, base: id => origin + '/l/' + id + '/', close: () => new Promise(r => srv.close(r)) });
    });
  });
}
/* a Playwright page (or context): its requests for Supabase's host answered from the same leagues, CORS and all */
async function route(pageOrContext, leagues) {
  await pageOrContext.route(P.SUPABASE_ORIGIN + '/**', r => {
    const u = new URL(r.request().url());
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS, body: '' });
    const x = u.pathname.startsWith('/functions/v1/tabs') ? tabsReply(leagues, u.pathname.slice('/functions/v1/tabs'.length)) : json(404, { error: 'not stubbed' });
    return r.fulfill({ status: x.status, headers: x.headers, body: x.body });
  });
}
/* the --product layout: DIR/app, DIR/league.json, DIR/data. The league at STUB_ID, and the same league pending at
   STUB_PENDING_ID (its first ingest not finished: the "Setting up" screen) */
function fromDir(dir) {
  dir = path.resolve(dir);
  const app = path.join(dir, 'app'), data = path.join(dir, 'data');
  if (!fs.existsSync(path.join(app, 'core.gen.js'))) throw new Error('no product build at ' + app + ' (bash fplgg/tools/matchweek/product-build.sh ' + app + ')');
  const raw = JSON.parse(fs.readFileSync(path.join(dir, 'league.json'), 'utf8'));
  const id = Number.isInteger(raw.fpl) && raw.fpl > 0 ? raw.fpl : STUB_ID, pid = id === STUB_PENDING_ID ? STUB_ID : STUB_PENDING_ID;
  let index = {}; try { index = JSON.parse(fs.readFileSync(path.join(data, 'index.json'), 'utf8')); } catch (e) { }
  const updated = index.taken || '';
  const leagues = { [id]: { cfg: P.productConfig(raw, id), data, updated }, [pid]: { cfg: P.productConfig(raw, pid), data, updated, pending: true } };
  return { dir, app, data, id, pendingId: pid, leagues, index };
}
module.exports = { TAB_ALLOW, PER_LEAGUE, STUB_ID, STUB_PENDING_ID, slug, lsKey, tabsReply, leagueReply, serve, route, fromDir };
