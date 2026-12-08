// tests/fixtures/anyleague-render.mjs — renders every page and sheet of the app on one league, in plain Node, for
// tests/app-anyleague.js (wave 12, ANY LEAGUE: "a stranger's league works"). One league a process: the engine is a
// classic script (its LEAGUE, HISTORY, TEAMS, D... are global lexical bindings the app's ES modules read, exactly as in
// the page), and the modules hold per-league constants and memos, so each league needs a fresh process.
//   node tests/fixtures/anyleague-render.mjs <league.json> <data dir> [team to follow, or AVG] [--at ISO] [--history FILE]
// (--history: the earlier seasons as a JSON list, the HISTORY header; none by default)
// prints one JSON object: { teams, gw, fixtures, pages: { '<page>/<sub>': html }, sheets: { '<kind>:<arg>': html },
// errors: [...] }. The pages' own render functions run (no mount, no DOM beyond a stub), on the tabs as the engine reads
// them: readTab is answered from <data dir>/<tab>.json ({ cols, rows }, the demo's files), every cell a string.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MW = path.join(HERE, '..', '..', 'fplgg', 'tools', 'matchweek');
const argv = process.argv.slice(2), opt = k => { const i = argv.indexOf(k); if (i < 0) return null; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const atArg = opt('--at'), histFile = opt('--history'), AT = atArg ? Date.parse(atArg) : null;
const [cfgFile, dataDir, follow] = argv;
const errors = [];
const store = {};

/* a clock the test can set: the snapshot's own time, so the week's state does not depend on the day the test runs */
if (AT) { const Real = Date, off = AT - Real.now(); globalThis.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + off); } static now() { return Real.now() + off; } }; }
/* the browser, as little of it as the render functions touch */
/* an element: the few fields read, any method a no-op (a Proxy, so a call nobody listed here does not throw) */
const el = () => new Proxy({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, getAttribute: () => null, hasAttribute: () => false, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }), closest: () => null, textContent: '', innerHTML: '', children: [], childNodes: [] },
  { get: (o, k) => (k in o ? o[k] : typeof k === 'symbol' ? undefined : () => undefined) });
const doc = Object.assign(el(), { documentElement: el(), body: el(), head: el(), createElement: el, createElementNS: el, getElementById: () => null, fonts: { ready: Promise.resolve() }, hidden: false, visibilityState: 'visible' });
Object.assign(globalThis, {
  window: globalThis, document: doc, self: globalThis,
  localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }, key: () => null, length: 0 },
  sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  location: { hash: '', search: '', pathname: '/demo/', href: 'http://localhost/demo/', origin: 'http://localhost' },
  history: { replaceState() {}, pushState() {}, state: null },
  addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
  requestAnimationFrame: f => setTimeout(f, 0), cancelAnimationFrame() {}, requestIdleCallback: f => setTimeout(f, 0),
  getComputedStyle: () => ({ getPropertyValue: () => '', paddingRight: '0' }), matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
  innerWidth: 390, innerHeight: 844, scrollY: 0, scrollTo() {},
  fetch: () => Promise.reject(new Error('no network in the test')),
  __MW_DEMO__: true,
});
try { globalThis.navigator = { userAgent: 'node', onLine: true, mediaSession: null }; } catch (e) { }
const consoleError = console.error;
console.error = (...a) => { errors.push(a.map(x => (x && x.stack) || String(x)).join(' ').slice(0, 400)); };
console.warn = () => {}; console.info = () => {}; console.log = () => {};

/* the engine as the builds load it: the LEAGUE header, the HISTORY header (none for another league), core.gen.js */
const L = (await import(pathToFileURL(path.join(MW, 'tools', 'league.js')).href)).default;
const H = (await import(pathToFileURL(path.join(MW, 'tools', 'history.js')).href)).default;
const cfg = L.load(path.resolve(cfgFile));
const hist = histFile ? JSON.parse(fs.readFileSync(histFile, 'utf8')) : [];
vm.runInThisContext(L.header(cfg) + H.header(hist) + fs.readFileSync(path.join(MW, 'core.gen.js'), 'utf8'), { filename: 'core.js' });
const slug = n => String(n).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.json';
globalThis.readTab = name => {
  const f = path.join(dataDir, slug(name));
  if (!fs.existsSync(f)) return Promise.resolve([]);
  const t = JSON.parse(fs.readFileSync(f, 'utf8'));
  return Promise.resolve((t.rows || []).map(r => { const o = {}; (t.cols || Object.keys(r)).forEach(c => { const v = r[c]; o[c] = v == null ? '' : (typeof v === 'string' ? canonTeam(v) : v); }); return o; }));
};
store['emt-intro'] = '1';
await loadData(true);
/* the team to follow: the one named, AVG for the manager who plays the league's average this gameweek (an odd league),
   else the leader */
const avgFx = (D.fx || []).find(f => +f.GW === D.gw && (isAvg(f.Home) || isAvg(f.Away)));
const avgTeam = avgFx ? (isAvg(avgFx.Home) ? avgFx.Away : avgFx.Home) : null;
const team = follow === 'AVG' ? avgTeam : follow || (JSON.parse(fs.readFileSync(path.join(dataDir, 'standings.json'), 'utf8')).rows[0] || {}).Team;
if (team) store['emt-myteam'] = team;

const imp = p => import(pathToFileURL(path.join(MW, 'src', p)).href);
const UI = await imp('ui.js'), Pal = await imp('palette.js');
UI.setPalette(Pal);
const PAGES = { matchday: (await imp('pages/matchday.js')).default, team: (await imp('pages/team.js')).default, league: (await imp('pages/league.js')).default, stats: (await imp('pages/stats.js')).default };
const { SHEETS } = await imp('sheets/index.js');
window.MW = { render() {}, refreshSheet() {}, openSheet() {}, closeSheet() {}, reload: () => Promise.resolve(true), UI };
/* the title odds run in slices after first paint in the page; here, once, before the pages that show them */
try { UI.titleOdds(); } catch (e) { errors.push('titleOdds: ' + e.message); }

const out = { teams: Object.keys(TEAMS), gw: D.gw, avgTeam, AVG, fixtures: (D.fx || []).filter(f => +f.GW === D.gw).map(f => [f.Home, f.Away]), you: UI.you(), pages: {}, sheets: {}, errors };
const page = (p, sub, args) => { const k = p + (sub ? '/' + sub : '') + (args && args.length ? '/' + args.join('/') : ''); try { out.pages[k] = PAGES[p].render(sub, args || []); } catch (e) { out.pages[k] = ''; errors.push(k + ': ' + (e.stack || e.message).slice(0, 400)); } };
page('matchday', 'home'); page('matchday', 'gameweek');
out.fixtures.forEach((f, i) => page('matchday', 'matchup', [String(i)]));
if (D.gw > 1) page('matchday', 'gameweek', [String(D.gw - 1)]);
['overview', 'lineup', 'squad', 'season', 'fixtures'].forEach(s => page('team', s));
PAGES.league.subs.forEach(s => page('league', s.id));
page('league', 'transfers', ['draft']);
page('stats', '');
const sheet = (kind, arg) => { const k = kind + ':' + arg; try { out.sheets[k] = SHEETS[kind].render(arg); } catch (e) { out.sheets[k] = ''; errors.push('sheet ' + k + ': ' + (e.stack || e.message).slice(0, 400)); } };
Object.keys(TEAMS).forEach(t => sheet('manager', t));
const owned = (D.ro || []).find(p => p.Team === team) || (D.ro || [])[0];
if (owned) sheet('player', String(owned.Code));
['pf', 'ap', 'luck', 'close', 'bench', 'moves'].forEach(id => sheet('stat', id));
sheet('menu', ''); sheet('menu', 'how');
/* the facts the articles and the show are written from (the Facts bot computes them headless): the preview and the recap */
const SF = await imp('feed/showfacts.js');
try { out.facts = { preview: SF.computeFacts(), recap: D.gw > 1 ? SF.computeRecapFacts(D.gw - 1) : null }; } catch (e) { errors.push('facts: ' + (e.stack || e.message).slice(0, 400)); }
console.error = consoleError;
process.stdout.write(JSON.stringify(out), () => process.exit(0));   /* exit once the pipe has it all */
