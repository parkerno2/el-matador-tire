// Bottom sheet tests (fplgg/tools/matchweek/src/sheets/lock.js, src/main.js, the sheet CSS): Parker, 10 Oct 2026, on his
// iPhone: "the Home Screen was up high and I clicked on a player and it half rendered". The page behind a sheet is locked
// in place and comes back at exactly the position it had (even when the browser moved it meanwhile, as iOS does), the
// sheet is opaque and stays on its own layer once open, nothing inside a sheet blurs its backdrop, and the open sequence
// lays the sheet out before it slides in. Plain Node: lock.js runs in a vm with a small fake browser; main.js and the CSS
// are read as source. The browser half (a real scrolled page, a real sheet, Chromium at iPhone size) is
// fplgg/tools/matchweek/tools/check-sheets.js, not in the gate.   node tests/app-sheets.js
const fs = require('fs'), vm = require('vm');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (info ? '  ' + info : '')); };
const APP = __dirname + '/../fplgg/tools/matchweek/';
const src = fs.readFileSync(APP + 'src/sheets/lock.js', 'utf8').replace(/^export (function|const|let)/gm, '$1');
/* a fake browser: a window that scrolls, a body and an html element with inline styles and a class list, an #app that
   records its display changes (the heal) */
function browser(y, o = {}) {
  const el = () => { const st = {}, cls = new Set(); const e = { style: st, attrs: {}, scrollTop: 0, cls,
    classList: { add: c => cls.add(c), remove: c => cls.delete(c), contains: c => cls.has(c) },
    getAttribute: k => (k === 'style' ? (Object.keys(st).length ? 'x' : null) : e.attrs[k] === undefined ? null : e.attrs[k]),
    setAttribute: (k, v) => { e.attrs[k] = v; }, removeAttribute: k => { delete e.attrs[k]; } }; return e; };
  const w = { scrollY: y, calls: [], innerWidth: o.w || 402, innerHeight: o.h || 874, screen: { height: 874 }, visualViewport: { height: o.h || 874, offsetTop: 0 },
    navigator: { standalone: !!o.standalone }, matchMedia: () => ({ matches: false }) };
  const app = { log: [], style: {}, get offsetHeight() { app.log.push('read'); return 1000; } };
  Object.defineProperty(app.style, 'display', { set(v) { app.log.push('display:' + v); }, get() { return ''; } });
  const nav = { getBoundingClientRect: () => ({ bottom: w.innerHeight }) };
  const ctx = { console, Math, Object, window: w, document: { body: el(), documentElement: el(), querySelector: q => (q === '.nav' ? nav : null) }, scrollTo: (x, yy) => { w.calls.push(yy); w.scrollY = yy; } };
  vm.createContext(ctx);
  vm.runInContext(src + '\n;this.__x = { locked, pageY, setPageY, lockPage, unlockPage, VP, vpNote, healViewport, vpReadout, standalone };', ctx);
  return Object.assign({ w, ctx, app, body: ctx.document.body, html: ctx.document.documentElement }, ctx.__x);
}

/* wave 11 (Parker: "when you click on a stat page and then back, the nav bar moves up"; the audit's item 1): the lock of
   10 Oct 2026 made the body a fixed box and scrolled the window back on the unlock, and an iPhone home-screen app kept
   the short viewport of that fixed body. The lock is a class on the root and nothing else */
console.log('--- the lock: a class, no body style, nothing scrolled');
let B = browser(412);
check('nothing is locked at first; pageY reads the window', !B.locked() && B.pageY() === 412);
check('lockPage returns the position it saved and reports locked', B.lockPage() === 412 && B.locked());
check('the root takes the class sheet-open (html.sheet-open{overflow:hidden}); the body gets no style at all', B.html.cls.has('sheet-open') && Object.keys(B.body.style).length === 0 && !B.body.getAttribute('style') && Object.keys(B.html.style).length === 0);
check('the lock scrolls nothing itself', B.w.calls.length === 0);
check('pageY reads the saved position while locked', B.pageY() === 412);
check('a second lockPage (a second sheet on the stack) is a no-op that returns the same position', B.lockPage() === 412 && B.html.cls.size === 1);
B.unlockPage();
check('unlock takes the class off and scrolls nothing (no scrollTo: the viewport is never resized or moved)', !B.locked() && !B.html.cls.has('sheet-open') && B.w.calls.length === 0 && Object.keys(B.body.style).length === 0);
check('a second unlock does nothing', (B.unlockPage(), B.w.calls.length === 0 && !B.locked()));
check('unlocked, pageY reads the window again', (B.w.scrollY = 5, B.pageY() === 5));

console.log('--- setPageY, what render() uses instead of scrollTo');
B = browser(0);
B.setPageY(300);
check('unlocked: setPageY scrolls the window', B.w.calls.join() === '300' && B.w.scrollY === 300);
B.lockPage();
B.setPageY(250);
check('locked: setPageY places the page behind the sheet (a script may scroll an overflow-hidden root) and what pageY reads', B.pageY() === 250 && B.w.scrollY === 250 && B.w.calls.join() === '300,250');
B.unlockPage();
check('the unlock leaves the page where it is', B.w.scrollY === 250 && B.w.calls.length === 2);
B.setPageY(-20); check('a negative or missing position reads as 0', B.w.scrollY === 0 && (B.setPageY(undefined), B.w.scrollY === 0));

console.log('--- the viewport heal (src/sheets/lock.js, called by main.js)');
B = browser(300, { standalone: true, h: 874 });
B.vpNote();
check('vpNote keeps the tallest innerHeight seen at this width', B.VP.max === 874 && B.VP.w === 402);
B.w.innerHeight = 817;   /* what Parker's phone read after a stat sheet: 57 pt short */
check('a home-screen app 57 px short after a sheet: #app taken out of the layout, read, put back, the page left at its position', B.healViewport(B.app, 'sheet') === true && B.app.log.join() === 'display:none,read,display:' && B.VP.heals === 1 && B.VP.max === 874);
B.app.log.length = 0; B.w.innerHeight = 871;
check('4 px or less is not short: nothing is done', B.healViewport(B.app, 'sheet') === false && B.app.log.length === 0);
B.w.innerHeight = 800; B.lockPage();
check('never while a sheet is open', B.healViewport(B.app, 'sheet') === false && B.app.log.length === 0);
B.unlockPage();
B.w.innerWidth = 874; B.w.innerHeight = 402; B.vpNote();
check('a new width (a rotation) starts a new tallest', B.VP.w === 874 && B.VP.max === 402);
const T2 = browser(0, { standalone: false, h: 874 }); T2.vpNote(); T2.w.innerHeight = 800;
check('a browser tab is not healed (Safari\'s toolbar changes the height there); opt.any heals it anyway', T2.healViewport(T2.app, 'x') === false && T2.app.log.length === 0 && T2.healViewport(T2.app, 'x', { any: true }) === true);
const rd0 = browser(0, { h: 874 }).vpReadout();
check('the readout for Menu > Data: the window, the visual viewport and its offset, the screen, where the bar ends, the tallest and the heals', /^Window 874 · visual 874 at 0 · screen 874 · bar ends 874 · tallest 874 · heals 0$/.test(rd0), rd0);

console.log('--- main.js: the sheets use the lock');
const main = fs.readFileSync(APP + 'src/main.js', 'utf8');
check('main.js imports the lock and the heal', /import \{[^}]*lockPage[^}]*unlockPage[^}]*pageY[^}]*setPageY[^}]*locked[^}]*vpNote[^}]*healViewport[^}]*\} from '\.\/sheets\/lock\.js'/.test(main));
check('nothing in main.js touches documentElement.style.overflow any more (the lock owns it)', !/documentElement\.style\.overflow/.test(main));
const open = main.slice(main.indexOf('export function openSheet'), main.indexOf('function dropTop'));
const at = s => open.indexOf(s);
check('openSheet: the sheet is appended, the history entry pushed while the page still reads its true position, then the lock', at('document.body.append(scrim, sh)') > -1 && at('history.pushState') > at('document.body.append(scrim, sh)') && at('lockPage()') > at('history.pushState'));
check('openSheet: the sheet is laid out (getBoundingClientRect) after the lock and before the frame that slides it in', at('sh.getBoundingClientRect()') > at('lockPage()') && at("requestAnimationFrame(() => { scrim.classList.add('in'); sh.classList.add('in'); })") > at('sh.getBoundingClientRect()'));
const drop = main.slice(main.indexOf('function dropTop'), main.indexOf('export function closeSheet'));
check('dropTop unlocks the page only when the last sheet closes', /if \(!STACK\.length\) \{ unlockPage\(\);/.test(drop) && !/unlockPage/.test(drop.replace(/if \(!STACK\.length\) \{ unlockPage\(\);/, '')));
check('dropTop heals the viewport once the last sheet has slid out (wave 11)', /if \(!STACK\.length\) \{ unlockPage\(\); app\.inert = false; setTimeout\(\(\) => healViewport\(app, 'sheet'\), 260\); \}/.test(drop));
check('the heal runs on pageshow and when the app comes back to the front; every resize notes the tallest height', /addEventListener\('pageshow', \(\) => healViewport\(app, 'pageshow'\)\)/.test(main) && /visibilityState === 'visible'\) setTimeout\(\(\) => healViewport\(app, 'visible'\)/.test(main) && /addEventListener\('resize', \(\) => \{ vpNote\(\);/.test(main));
check('Menu > Data carries the readout line (data-vp), filled by vpReadout when the menu opens', /import \{ vpReadout \} from '\.\/lock\.js'/.test(fs.readFileSync(APP + 'src/sheets/menu.js', 'utf8')) && /<p class="t-meta mn-vp" data-vp><\/p>/.test(fs.readFileSync(APP + 'src/sheets/menu.js', 'utf8')) && /vp\.textContent = vpReadout\(\)/.test(fs.readFileSync(APP + 'src/sheets/menu.js', 'utf8')));
check('the sheet head: the grab bar and the close in one strip; a scroll listener marks the sheet scrolled (.sc), which turns the strip solid', /const CHROME = \(\) => '<div class="sheet-hd"><div class="grab"><i><\/i><\/div><button class="sheet-x" data-close aria-label="Close">'/.test(main) && /sh\.classList\.toggle\('sc', on\)/.test(main));
const render = main.slice(main.indexOf('export function render'), main.indexOf('/* ---------- sheets'));
check('render reads the page position through pageY and writes it through setPageY, never scrollY or scrollTo', /same \? pageY\(\) : 0/.test(render) && /setPageY\(SCROLLS\[location\.hash\]\)/.test(render) && !/scrollTo\(/.test(render) && !/[^.]scrollY/.test(render.replace(/pageY/g, '')));
check('the scroll listener records a position only while the page is not locked', /ST = setTimeout\(\(\) => \{ if \(!locked\(\)\) SCROLLS\[location\.hash\] = scrollY; \}, 120\)/.test(main));

console.log('--- the CSS: an opaque sheet on its own layer, no blur inside it');
const comp = fs.readFileSync(APP + 'src/css/02-components.css', 'utf8'), sheets = fs.readFileSync(APP + 'src/css/60-sheets.css', 'utf8'), tokens = fs.readFileSync(APP + 'src/css/01-tokens.css', 'utf8');
const sheetRule = (comp.match(/\n\.sheet\{[^]*?\}\n/) || [''])[0];
check('the sheet rule exists and its background is the base token', /background:var\(--base\)/.test(sheetRule), sheetRule.slice(0, 120));
const base = (tokens.match(/--base:\s*(#[0-9A-Fa-f]{6})\b/) || [])[1];
check('the base token is an opaque six-digit colour', !!base, base);
check('the sheet starts off screen and ends on its own layer: a 3D transform in both states, never transform:none', /transform:translate3d\(0,100%,0\)/.test(sheetRule) && /\.sheet\.in\{transform:translate3d\(0,0,0\)\}/.test(comp) && !/\.sheet\.in\{transform:none\}/.test(comp));
check('the sheet keeps its layer (will-change) and scrolls itself with momentum, containing its overscroll', /will-change:transform/.test(sheetRule) && /overflow-y:auto/.test(sheetRule) && /overscroll-behavior:contain/.test(sheetRule) && /-webkit-overflow-scrolling:touch/.test(sheetRule));
check('the sheet height uses dvh with a vh fallback (the iPhone toolbar)', /max-height:calc\(100vh - 28px - var\(--safe-t\)\);max-height:calc\(100dvh - 28px - var\(--safe-t\)\)/.test(sheetRule));
check('the search sheet min-height has the same dvh line', /\.sheet\.sk-search\{min-height:calc\(100vh[^}]*;min-height:calc\(100dvh/.test(sheets));
/* every rule scoped to a sheet (02-components .sheet rules, all of 60-sheets.css) is free of backdrop-filter */
const sheetRules = comp.slice(comp.indexOf('/* sheets (bottom sheet overlays) */'), comp.indexOf('/* toast */'));
check('no backdrop-filter in the sheet rules of 02-components.css (the close button is a plain translucent circle)', !/backdrop-filter/.test(sheetRules.replace(/\/\*[^]*?\*\//g, '')) && /\.sheet \.sheet-x\{[^}]*background:rgba\((?:14,10,19|var\(--pal-scrim\)),\.72\)/.test(sheetRules));
check('no backdrop-filter anywhere in 60-sheets.css (the owner pill and the search bar are plain)', !/backdrop-filter/.test(sheets.replace(/\/\*[^]*?\*\//g, '')) && /\.sr-bar\{[^}]*background:var\(--base\)\}/.test(sheets) && /\.ps-own\{[^}]*background:rgba\((?:14,10,19|var\(--pal-scrim\)),\.68\)/.test(sheets));
/* 8 Dec 2026 (Parker on his iPhone: "a little bit of fog"): the fixed bars outside the sheets are solid now, in both
   themes; their backdrop-filter reads the glass tokens, which are none, and their opacity tokens are 1 */
{ const tok = fs.readFileSync(require('path').join(__dirname, '..', 'fplgg/tools/matchweek/src/css/01-tokens.css'), 'utf8');
  check('the fixed bars outside the sheets are solid (the section tabs, the nav, the status strip: no blur, opacity 1)', (comp.match(/backdrop-filter:var\(--glass-blur(-tabs|-nav)?\)/g) || []).length >= 3 && !/backdrop-filter:blur/.test(comp.replace(/\/\*[^]*?\*\//g, '')) && /--glass-strip:1; --glass-tabs:1; --glass-nav:1; --glass-blur:none; --glass-blur-tabs:none; --glass-blur-nav:none;/.test(tok)); }
check('the lock is a class: html.sheet-open{overflow:hidden}; the scrim takes no gesture (touch-action none)', /html\.sheet-open\{overflow:hidden\}/.test(comp) && /\.scrim\{touch-action:none\}/.test(comp));
check('the sheet head sticks to the sheet\'s top, 44 px, taking 17 px of the flow, and turns solid once scrolled', /\.sheet-hd\{position:sticky;top:0;z-index:25;height:44px;margin-bottom:-27px;/.test(comp) && /\.sheet\.sc \.sheet-hd\{background:inherit;/.test(comp));
check('the scrim is fixed, full screen, under the sheet', /\.scrim\{position:fixed;inset:0;z-index:60/.test(comp) && /\.sheet\{position:fixed;left:0;right:0;bottom:0;z-index:61/.test(comp));

console.log('--- the browser check is there and documented');
const chk = APP + 'tools/check-sheets.js';
check('fplgg/tools/matchweek/tools/check-sheets.js exists and prints ALL PASS on a clean run', fs.existsSync(chk) && /ALL PASS/.test(fs.readFileSync(chk, 'utf8')));
check('it checks the position before and after, the lock, the sheet covering its box, and the close by Back', (s => /before the sheet/.test(s) && /locked while the sheet is open/.test(s) && /covers its whole box/.test(s) && /closed with Back/.test(s))(fs.readFileSync(chk, 'utf8')));
check('CLAUDE.md names tests/app-sheets.js', /tests\/app-sheets\.js/.test(fs.readFileSync(__dirname + '/../CLAUDE.md', 'utf8')));

console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exit(fails ? 1 : 0);
