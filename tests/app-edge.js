// The Home Screen app's top edge (8 Dec 2026, Parker on his iPhone: "everything at the top of the screen, when you
// scroll down, gets a little foggy ... move the entire app down a little bit"). iOS 26 and later blur the top of a Home
// Screen app, under the status bar and some 40 points below it, and nothing in the page turns that off. In that mode only
// (iOS, display-mode standalone) the reserved top (--safe-t) grows by --ios-edge, so the solid strip under the status bar
// covers the blurred band and everything pinned or titled starts below it. Plain Node, source checks.
//   node tests/app-edge.js
const fs = require('fs'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + info : '')); };
const CSS = f => fs.readFileSync(path.join(__dirname, '..', 'fplgg/tools/matchweek/src/css', f), 'utf8');
const TOK = CSS('01-tokens.css'), COMP = CSS('02-components.css'), KIT = CSS('15-kit.css'), MD = CSS('20-matchday.css'), ST = CSS('23-stats.css'), PAL = CSS('03-palettes.css');
check('E1 everywhere else the reserved top is the status bar\'s own inset (--ios-top is set nowhere but the Home Screen rule)', /--safe-t:calc\(env\(safe-area-inset-top,0px\) \+ var\(--ios-top,0px\)\);/.test(TOK) && (TOK.replace(/\/\*[\s\S]*?\*\//g, '').match(/--ios-top:/g) || []).length === 1);
check('E2 on an iPhone\'s Home Screen app only (iOS, display-mode standalone) it grows by --ios-edge (40 px)', /--ios-edge:40px;/.test(TOK) && /@supports \(-webkit-touch-callout: none\) \{\s*@media \(display-mode: standalone\) \{\s*html\{--ios-top:var\(--ios-edge\)\}/.test(TOK));
check('E3 the strip under the status bar is as tall as the reserved top and solid in both themes (no glass), so the blur has only the base under it', /body::before\{content:"";position:fixed;top:0;left:0;right:0;height:var\(--safe-t\);/.test(COMP) && /--glass-strip:1; --glass-tabs:1; --glass-nav:1; --glass-blur:none;/.test(TOK) && /html\[data-pal\] body::before\{background:color-mix\(in srgb,var\(--hue\) var\(--wash-s\),rgba\(var\(--pal-scrim\),var\(--glass-strip\)\)\)\}/.test(PAL));
check('E4 everything that starts at the top or sticks there starts below it: the title row, the section tabs, the Stats tabs, the Matchup\'s switch and pinned bar, the sheets', /\.abar\{[^}]*padding:calc\(16px \+ var\(--safe-t\)\)/.test(COMP) && /\.pills\{position:sticky;top:var\(--safe-t\)/.test(COMP) && /\.sx-tabs\{position:sticky;top:var\(--safe-t\)/.test(ST) && /\.md-ctl\{position:sticky;top:calc\(56px \+ var\(--safe-t\)\)/.test(MD) && /\.k-pin\{[^}]*height:calc\(56px \+ var\(--safe-t\)\)/.test(KIT) && /\.sheet\{[^}]*max-height:calc\(100dvh - 28px - var\(--safe-t\)\)/.test(COMP));
console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exit(fails ? 1 : 0);
