// Wave 14, the cleanup from the hands-on review of 8 Dec 2026 (the live app on Parker's league, at phone size):
//  M  Menu: "Open the classic app" is gone (classic.html showed other figures for the same matchup, from the first screen
//     a newcomer sees; the file stays in the repo for rollback); the viewport readout under Data ("Window 844 · visual
//     ...", wave 11) is the commissioner's alone in El Matador and never in the product or the demo, so it is off the
//     first-run screen too; Switch team's tiles are the team's name over the manager's first name (the second line was
//     one word of the team's: "Jacob / Jacob", "Nate / McGinn").
//  D  Derbies: a shared biggest win is one Biggest win row with both wins ("JOINT" over "BIGGEST WIN" read as two rows;
//     tests/app-derby-alltime.js P3 renders it).
//  G  MOTM race, Scores by gameweek: the grid opens with its first column clear of the Team column (the 14 px fade at
//     the names' edge lay over the first whole column, "GW11" cut): no fade while a whole column sits against the names.
//  T  League > Transfers: a player's name is a 44 px tap target (it was 41 by 14).
//  P  The newest preview and recap are fetched once the first page is drawn (an article took 2.3 to 2.9 s to open the
//     first time), El Matador's alone.
// Plain Node: the sources, and the modules run in a vm on stubs.   node tests/app-cleanup14.js
const fs = require('fs'), path = require('path'), vm = require('vm');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + info : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg/tools/matchweek/');
const rd = f => fs.readFileSync(MW + f, 'utf8');
const DASHES = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']');
const bare = s => s.replace(/\/\*[\s\S]*?\*\//g, '');
function modFn(src) {
  const out = [];
  const s = src.replace(/^import \* as (\w+) from '([^']+)';?.*$/gm, 'const $1 = __req("$2");')
    .replace(/^import \{([^}]+)\} from '([^']+)';?.*$/gm, (m, list, p) => 'const {' + list.replace(/(\w+) as (\w+)/g, '$1: $2') + '} = __req("' + p + '");')
    .replace(/^export (async function|function|const|let) ([\w$]+)/gm, (m, k, n) => { out.push(n); return k + ' ' + n; })
    .replace(/^export default /gm, 'const __default = ');
  return '(function(__req){' + s + '\nreturn {' + out.map(n => 'get ' + n + '(){return ' + n + '}').join(',') + (/const __default = /.test(s) ? (out.length ? ',' : '') + 'default: __default' : '') + '};})';
}
const MENU = rd('src/sheets/menu.js'), CSS = rd('src/css/40-league.css'), RES = rd('src/pages/league/results.js'), DER = rd('src/pages/league/derbies.js');
const ARTS = rd('src/feed/articles.js'), FIDX = rd('src/feed/index.js');

console.log('--- M Menu');
const FIRST = { 'Palmer Violets': 'Ravi', 'Team Jacob': 'Jacob', 'In It to McGinn It': 'Nate' }, SHORT = { 'Palmer Violets': 'Violets', 'Team Jacob': 'Jacob', 'In It to McGinn It': 'McGinn' };
/* the menu as it draws, on a stub: o.product, o.demo, o.you (the team this phone follows), o.signed, o.commish */
function menu(o) {
  const UI = { PRODUCT: !!o.product, say: a => a, esc: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), you: () => o.you || '', signedIn: () => !!o.signed, leagueCrest: () => '<i class="lc"></i>',
    icon: n => '<svg data-i="' + n + '"></svg>', crest: t => '<i class="cr" data-t="' + t + '"></i>', first: t => FIRST[t] || t, short: t => SHORT[t] || t };
  const REQ = { '../ui.js': UI, './kit.js': { box: (t, b) => '<section class="k-box">' + (t ? '<h2>' + t + '</h2>' : '') + b + '</section>', standOf: () => ({ has: false }), nameOf: t => FIRST[t] || '', ord: n => n, rec: () => '' },
    '../data/tabs.js': { DEMO: !!o.demo, HOUSE: false }, '../pages/league/data.js': { PAY: { places: [] }, POT: 0, HAS_POT: false, HAS_MOTM: false, NTEAMS: 3, words: n => String(n), ord: n => n, money: n => '$' + n },
    '../usage.js': { usageHTML: () => '', usageWanted: () => { } }, './lock.js': { vpReadout: () => 'Window 844' }, '../kit.js': { tab: () => '' },
    '../palette.js': { themePick: () => 'dark', THEMES: ['auto', 'light', 'dark'], applyTheme() { } }, '../feed/articles.js': { isCommishTeam: () => !!o.commish } };
  const ctx = vm.createContext({ TEAMS: { 'Palmer Violets': {}, 'Team Jacob': {}, 'In It to McGinn It': {} }, LEAGUE: { name: 'Test league', classic: 'classic.html' }, LOADED_AT: 0, D: { ro: [] }, Date, Math, Object, String, JSON });
  return vm.runInContext(modFn(MENU), ctx)(p => { if (!REQ[p]) throw new Error('no stub for ' + p); return REQ[p]; }).default.render();
}
const cases = {
  commish: menu({ you: 'Palmer Violets', signed: true, commish: true }),
  manager: menu({ you: 'Team Jacob', signed: true, commish: false }),
  follower: menu({ you: 'Team Jacob', signed: false, commish: false }),
  firstRun: menu({ you: '', signed: false, commish: false }),
  product: menu({ product: true, you: 'Palmer Violets', commish: true }),
  productFirst: menu({ product: true, you: '' }),
  demo: menu({ demo: true, you: 'Palmer Violets', commish: true }),
};
const VP = '<p class="t-meta mn-vp" data-vp></p>';
check('M1 the viewport readout shows to the commissioner signed in on his phone in El Matador, under Data after Updated and Refresh now', cases.commish.includes(VP) && cases.commish.indexOf('Refresh now') < cases.commish.indexOf(VP) && cases.commish.indexOf(VP) < cases.commish.indexOf('data-usage'));
check('M2 nobody else sees it: another manager signed in, a follower, the first-run screen (Pick your team)', ['manager', 'follower', 'firstRun'].every(k => !/data-vp|mn-vp/.test(cases[k])) && /Pick your team/.test(cases.firstRun));
check('M3 never in the product or the demo, even where the commissioner check would say yes', ['product', 'productFirst', 'demo'].every(k => !/data-vp|mn-vp/.test(cases[k])));
check('M4 the readout is filled only where the line is drawn (the menu\'s mount finds it or does nothing)', /const vp = el\.querySelector\('\[data-vp\]'\); if \(vp\) try \{ vp\.textContent = vpReadout\(\); \} catch \(e\) \{ \}/.test(MENU) && /const vpShown = \(\) => !UI\.PRODUCT && !DEMO && isCommishTeam\(\);/.test(MENU));
check('M5 the Data box keeps Updated and Refresh now for everyone', Object.values(cases).every(h => /data-ago>Updated /.test(h) && /Refresh now/.test(h)));
check('M6 no Open the classic app in any Menu, even with the league\'s classic setting there', Object.values(cases).every(h => !/classic/i.test(h)) && !/CLASSIC|classic app|mn-classic|LEAGUE\.classic/.test(bare(MENU)));
/* every file the app is built from: no link to classic.html (it stays in the repo for rollback) */
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const appFiles = walk(MW + 'src').concat([MW + 'index.template.html', MW + 'sw.template.js', MW + 'manifest.template.webmanifest']);
const links = appFiles.filter(f => /classic\.html/.test(bare(fs.readFileSync(f, 'utf8'))));
check('M7 nothing in the app links to classic.html (src, the page, the service worker, the manifest); classic.html is still in the repo', links.length === 0 && fs.existsSync(path.join(ROOT, 'classic.html')), links.join());
const tiles = [...cases.follower.matchAll(/<button type="button" data-team="([^"]+)"[^>]*aria-label="([^"]+)"><i class="cr"[^>]*><\/i><b class="t-lab mn-tm">([^<]+)<\/b><span class="t-meta mn-tt">([^<]+)<\/span><\/button>/g)].map(m => m.slice(1));
check('M8 Switch team: each tile is the team\'s name over its manager\'s first name ("Team Jacob" over "Jacob", "In It to McGinn It" over "Nate"), named in that order', tiles.length === 3 && tiles.every(([t, al, nm, f]) => nm === t && f === FIRST[t] && al === t + ', ' + FIRST[t]) && !/>McGinn</.test(cases.follower), JSON.stringify(tiles));
check('M8b a team name on three lines makes its row taller, so the first names sit on the tiles\' foot, one line across the row', /\.mn-teams \.mn-tt,\.sr-teams \.sr-tt\{margin-top:auto\}/.test(rd('src/css/60-sheets.css')));
check('M9 the product keeps its own Switch team row (src/pick.js), no grid', !/mn-teams/.test(cases.product) && /data-pickteam/.test(cases.product));

console.log('--- D Derbies');
check('D1 a shared biggest win is labelled Biggest win, its wins a line each (no "Joint" label left in the page or its stylesheet notes)', /meta\.push\('<span class="m jt"><em>Biggest win<\/em>' \+ r\.big\.wins\.map\(w => '<span class="l">' \+ win\(w\) \+ '<\/span>'\)\.join\(''\) \+ '<\/span>'\)/.test(DER) && !/Joint biggest win/.test(bare(DER)) && !/"JOINT" sits/.test(CSS));

console.log('--- G the scores grid');
/* the flush measure from results.js, run on a grid of 41 px columns against a names column ending at x = 114 */
{
  const m = /let fr = 0;\n\s*const flush = \(\) => \{[\s\S]*?\n    \};/.exec(RES);
  check('G1 results.js measures whether the grid is flush with the names', !!m);
  if (m) {
    const G = { off: 0, cls: new Set() };
    const tds = Array.from({ length: 16 }, (_, i) => ({ getBoundingClientRect: () => ({ left: 114 + i * 41 - G.off, right: 114 + (i + 1) * 41 - G.off }) }));
    const tm = { getBoundingClientRect: () => ({ right: 114 }), parentNode: { querySelectorAll: () => tds } };
    const sc = { isConnected: true, querySelector: () => tm, classList: { toggle: (c, on) => { if (on) G.cls.add(c); else G.cls.delete(c); } } };
    const ctx = vm.createContext({ sc }); vm.runInContext(m[0] + '\nthis.flush = flush;', ctx);
    const at = off => { G.off = off; ctx.flush(); return G.cls.has('flush'); };
    check('G2 flush with a whole column against the names (the far end lined up, or the first gameweek at the start), not while a column straddles their edge', at(0) && at(41 * 10) && !at(20) && !at(41 * 10 + 1.5) && at(41 * 10 + 0.5) && !at(41 * 3 - 14));
  }
  check('G3 it is measured when the grid lands (the end of align) and as it scrolls, once a frame', /sc\.scrollLeft = keep == null \? sc\.scrollWidth : keep;\n\s*flush\(\);\n\s*\};/.test(RES) && /if \(!fr\) fr = requestAnimationFrame\(flush\);/.test(RES));
  check('G4 the fade at the names\' edge is gone while the grid is flush and comes back (softly) while a column passes under them', /\.lg-grid \.sc\.flush \.tm::after\{opacity:0\}/.test(CSS) && /\.lg-grid \.tm::after\{[^}]*left:100%;width:14px;[^}]*transition:opacity \.2s\}/.test(CSS));
}

console.log('--- T Transfers');
check('T1 a player\'s name in a transfer opens his sheet from a 44 px target, at least the name\'s own width, centred on it, the line unmoved', /\.lg-mv \.pn\[data-open\]\{position:relative;cursor:pointer\}/.test(CSS) && /\.lg-mv \.pn\[data-open\]::after\{content:'';position:absolute;left:50%;top:50%;width:max\(100%,44px\);height:44px;transform:translate\(-50%,-50%\)\}/.test(CSS));
check('T2 only a name that opens something gets one (a name the app cannot place stays plain text)', /return '<span class="pn"' \+ \(c \? ' data-open="player:' \+ esc\(c\) \+ '"' : ''\) \+ '>'/.test(rd('src/pages/league/moves.js')));

console.log('--- P the prefetch');
/* articles.js in a vm: the list on this phone, a fetch that answers by id, timers run by hand */
function arts(o) {
  const store = Object.assign({}, o.ls || {}), calls = [], timers = [], renders = [];
  let bumps = 0;
  const ctx = vm.createContext({
    D: { api: o.api === undefined ? 'https://example.invalid/exec' : o.api }, JSON, Object, String, Date, Math, Set, Promise, encodeURIComponent,
    setTimeout: (f, ms) => { timers.push({ f, ms }); return timers.length; }, clearTimeout() { },
    fetch: u => { calls.push(u); const id = decodeURIComponent((/article=([^&]+)/.exec(u) || [])[1] || ''); const r = o.answer ? o.answer(id) : { ok: true, id, gw: 15, kind: 'Preview', approved: '2026-12-08', written: 'w', a: { title: id } }; return r ? Promise.resolve({ ok: true, json: () => Promise.resolve(r) }) : Promise.reject(new Error('net')); },
    document: { body: { dataset: { page: o.page || 'matchday' } }, activeElement: null }, window: { MW: { render: x => renders.push(x) } },
  });
  const util = { lsGet: (k, d) => (k in store ? JSON.parse(store[k]) : d), lsSet: (k, v) => { store[k] = JSON.stringify(v); }, bump: () => { bumps++; } };
  const A = vm.runInContext(modFn(ARTS), ctx)(p => { if (/util\.js$/.test(p)) return util; throw new Error('no stub for ' + p); });
  const run = async () => { while (timers.length) { const t = timers.shift(); t.f(); } for (let i = 0; i < 6; i++) await Promise.resolve(); await new Promise(r => setImmediate(r)); };
  return { A, calls, timers, renders, store, run, ctx, bumps: () => bumps };
}
const LIST = { live: [
  { id: 'recap-gw13-a', gw: 13, kind: 'Recap', approved: '2026-11-25' }, { id: 'preview-gw14-b', gw: 14, kind: 'Preview', approved: '2026-11-27' },
  { id: 'recap-gw14-c', gw: 14, kind: 'Recap', approved: '2026-12-02' }, { id: 'preview-gw15-d', gw: 15, kind: 'Preview', approved: '2026-12-05' },
], waiting: [], commish: 'Palmer Violets', review: false };
(async () => {
  let X = arts({ ls: { 'emt-articles': JSON.stringify(LIST) } });
  check('P1 the newest preview and the newest recap in the list on hand, nothing older', JSON.stringify(X.A.newestIds()) === JSON.stringify(['preview-gw15-d', 'recap-gw14-c']), JSON.stringify(X.A.newestIds()));
  check('P2 the fetch waits until the page is drawn and its reads are in (a timer, PREFETCH_MS 2 s), and is scheduled once', X.A.prefetchNewest() === true && X.calls.length === 0 && X.timers.length === 1 && X.timers[0].ms === X.A.PREFETCH_MS && X.A.PREFETCH_MS === 2000 && X.A.prefetchNewest() === false && X.timers.length === 1);
  await X.run();
  check('P3 then it asks the web app for those two articles, nothing else', X.calls.length === 2 && /article=preview-gw15-d$/.test(X.calls[0]) && /article=recap-gw14-c$/.test(X.calls[1]), X.calls.join());
  const b = X.A.body('preview-gw15-d');
  check('P4 a tap then finds the article on this phone, with no wait and no new request; kept for the next app open too', b.ok && b.a && b.a.title === 'preview-gw15-d' && X.calls.length === 2 && /preview-gw15-d/.test(X.store['emt-artbodies'] || ''));
  check('P5 a prefetch on Matchday redraws nothing (the article lines read the list)', X.renders.length === 0 && X.bumps() >= 2);
  check('P6 once per article per app open: nothing left to fetch, nothing scheduled', X.A.prefetchNewest() === false && X.timers.length === 0);
  X = arts({ api: '', ls: { 'emt-articles': JSON.stringify(LIST) } });
  check('P7 no web app (the demo, the product): nothing scheduled, nothing asked', X.A.prefetchNewest() === false && X.timers.length === 0 && X.calls.length === 0);
  const kept = { 'preview-gw15-d': { id: 'preview-gw15-d', gw: 15, kind: 'Preview', approved: '2026-12-05', written: 'w', a: { title: 'kept' } } };
  X = arts({ ls: { 'emt-articles': JSON.stringify(LIST), 'emt-artbodies': JSON.stringify(kept) } });
  X.A.prefetchNewest(); await X.run();
  check('P8 an article already on this phone is not fetched again (only the recap is asked for)', X.calls.length === 1 && /article=recap-gw14-c$/.test(X.calls[0]), X.calls.join());
  X = arts({ ls: { 'emt-articles': JSON.stringify(LIST) }, answer: () => null });
  X.A.prefetchNewest(); await X.run();
  const after = X.A.body('preview-gw15-d');
  check('P9 a prefetch that fails marks nothing: the tap fetches it as before (loading, a new request), never "not found"', X.calls.length === 3 && after.loading === true && !after.missing && X.renders.length === 0, JSON.stringify(after) + ' ' + X.calls.length);
  X = arts({ ls: { 'emt-articles': JSON.stringify(LIST) }, page: 'article' });
  X.A.prefetchNewest(); await X.run();
  check('P10 an article page open meanwhile is redrawn when its article lands', X.renders.length >= 1 && X.renders.every(r => r && r.keepScroll));
  check('P11 the list landing prefetches a newer preview or recap than the one this phone kept', /if \(JSON\.stringify\(n\) !== JSON\.stringify\(S\.list\) \|\| gone\.length\) \{ S\.list = n; lsSet\(LKEY, n\); changed\(\); \}\n\s*prefetchNewest\(\);/.test(ARTS));
  check('P12 warm (Matchday\'s mount, after the page is drawn) starts it in El Matador alone: never the demo, the preview or the product', /export function warm\(\) \{ try \{ simWanted\(\); showsWanted\(\); if \(!DEMO && !PREVIEW && !PRODUCT\) prefetchNewest\(\); \} catch \(e\) \{ \} \}/.test(FIDX) && /import \{ prefetchNewest \} from '\.\/articles\.js';/.test(FIDX) && /import \{ DEMO, PREVIEW, PRODUCT \} from '\.\.\/data\/tabs\.js';/.test(FIDX) && /try \{ warmFeed\(\); \} catch \(e\) \{ \}/.test(rd('src/pages/matchday.js')));

  console.log('--- R the rules');
  const mine = [MENU, CSS, RES, DER, ARTS, FIDX, fs.readFileSync(__filename, 'utf8')];
  check('R1 no em or en dash and no emoji in what this wave wrote', !mine.some(s => DASHES.test(s) || /[\u{1F300}-\u{1FAFF}]/u.test(s)));

  console.log(fails ? '\n' + fails + ' FAILED' : '\nALL PASS');
  process.exit(fails ? 1 : 0);
})();
