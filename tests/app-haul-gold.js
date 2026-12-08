// A haul's figure in the card bubble (gold) keeps 7:1 on the bubble and on the pitch that shows at the small card's
// bubble corner (the bubble sits out on the card's edge). The CI contrast audit on 5 Dec 2026, live with a 13-point
// haul on the pitch, read #FFDC6B at 6.6:1 against #40501B (bubble and pitch at the rounded edge).
const fs = require('fs'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (cond || info === undefined ? '' : '  ' + info)); };
/* the Plate's own colours are tokens on .fc (Daylight, 8 Dec 2026): the rules are read with them resolved */
const TK = require('./fixtures/tokens.js'), CSS0 = fs.readFileSync(path.join(__dirname, '../fplgg/tools/matchweek/src/css/02-components.css'), 'utf8'), CSS = TK.resolve(CSS0, TK.blocks(CSS0, '.fc'));
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const m = CSS.match(/\.fc \.pts\.haul b,\.fc\.mini \.pts\.haul b\{color:(#[0-9A-Fa-f]{6})\}/);
const g = m && m[1];
check('H1 the haul figure has one colour for the full and the small card, and it is the last word on it', !!g && !/\.pts\.haul b/.test(CSS.slice(CSS.indexOf(m[0]) + m[0].length)), g);
const BG = { 'gold bubble': '#4A3306', 'silver bubble': '#363C4A', 'bubble edge on the pitch (CI 5 Dec)': '#40501B', 'pitch': '#1A4029', 'pitch stripe': '#1D472D' };
Object.entries(BG).forEach(([k, b]) => check('H2 7:1 on the ' + k, g && cr(g, b) >= 7, g && cr(g, b).toFixed(2)));
const tg = (CSS.match(/\.fc\.totw\{--sub:#E9D98C;--bubn:(#[0-9A-Fa-f]{6})\}/) || [])[1];
check('H3 the Team of the Week figure keeps 7:1 on its bubble and where the bubble meets the gold card (#50431C, the audit of 5 Dec 2026)', !!tg && cr(tg, '#0C0C10') >= 7 && cr(tg, '#50431C') >= 7, tg && cr(tg, '#50431C').toFixed(2));
console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exit(fails ? 1 : 0);
