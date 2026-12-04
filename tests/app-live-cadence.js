// The app's live re-read (Code.gs v3.34: the live cells are refreshed every minute while a match is in play): the
// Sheet is re-read every minute while a match is on (was 90 seconds) and every 5 minutes otherwise, checked every
// 10 seconds; every gviz request carries a new reqId (tqx's own request id), so no cache keyed by the address can hand
// back an earlier answer. Plain Node: main.js's cadence and tabs.js's read run in a vm.
//   node tests/app-live-cadence.js
const fs = require('fs'), vm = require('vm');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (info ? '  ' + info : '')); };
const MW = __dirname + '/../fplgg/tools/matchweek/';
const MAIN = fs.readFileSync(MW + 'src/main.js', 'utf8'), TABS = fs.readFileSync(MW + 'src/data/tabs.js', 'utf8').replace(/^export (function|const|let)/gm, '$1');

console.log('--- C the re-read cadence (src/main.js)');
const fn = /function cadence\(\) \{[^\n]*\}/.exec(MAIN);
const cadence = D => vm.runInNewContext('(' + fn[0] + ')()', { D });
check('C1 a match on: every minute', !!fn && cadence({ liveNow: true }) === 60e3);
check('C2 no match on, or no data yet: every 5 minutes', cadence({ liveNow: false }) === 300e3 && cadence(null) === 300e3);
check('C3 checked every 10 seconds while the page is visible, so a read is at most 10 seconds late', /setInterval\(\(\) => \{ if \(document\.visibilityState === 'visible' && Date\.now\(\) - \(LOADED_AT \|\| 0\) > cadence\(\)\) reload\(true\); \}, 10e3\);/.test(MAIN));
check('C4 a reload while one is running is still refused (BUSY), so a slow read never stacks up', /export function reload\(quiet\) \{\n  if \(BUSY\) return Promise\.resolve\(true\);/.test(MAIN));

console.log('--- R the gviz request id (src/data/tabs.js)');
const scripts = [];
const ctx = { console: { warn: () => {}, log: () => {} }, JSON, String, Date, Math, Number, Object, Array, Set, Error, RegExp, isNaN, encodeURIComponent, SHEET: 'SHEET_ID',
  canonTeam: v => v, window: {}, setTimeout: () => 1, clearTimeout: () => {},
  document: { createElement: () => { const s = { remove() { } }; scripts.push(s); return s; }, head: { appendChild: () => {} } } };
ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(TABS + '\n;this.__x = { readRaw, reqId };', ctx);
const ids = Array.from({ length: 50 }, () => ctx.__x.reqId());
check('R1 a new reqId on every read: whole numbers under 2^31, none repeated', new Set(ids).size === 50 && ids.every(n => Number.isInteger(n) && n >= 0 && n < 2 ** 31), ids.slice(0, 3).join(', '));
ctx.__x.readRaw('Rosters'); ctx.__x.readRaw('Rosters');
const q = s => decodeURIComponent(s.src).replace(/^.*tqx=/, '').replace(/&.*$/, '');
check('R2 the reqId goes first in tqx (reqId:N;out:json;responseHandler:...), and two reads of one tab differ', /^reqId:\d+;out:json;responseHandler:__mwgv\d+$/.test(q(scripts[0])) && scripts[0].src !== scripts[1].src, q(scripts[0]));
check('R3 a page load starts its callback names again (N from 0), so the reqId is what keeps two page loads\' addresses apart', /^let N = 0;$/m.test(TABS));

console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exit(fails ? 1 : 0);
