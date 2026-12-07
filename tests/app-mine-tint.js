// Your matchup in its own tint, and the Gameweek Show out of its way (Parker, 5 Dec 2026, iPhone: "move Malcolm Tyre
// out of the way and make your matchup a slightly different tint"). Static checks on the CSS and the Home page source,
// plus the contrast of Matchnight's text tokens on the new surface.
const fs = require('fs'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { console.log((cond ? 'ok   ' : 'FAIL ') + label + (cond || info === undefined ? '' : '  ' + info)); if (!cond) fails++; };
const SRC = path.join(__dirname, '../fplgg/tools/matchweek/src');
const rd = p => fs.readFileSync(path.join(SRC, p), 'utf8');
const tok = rd('css/01-tokens.css'), pal = rd('css/03-palettes.css'), kit = rd('css/15-kit.css'), md = rd('css/20-matchday.css'), home = rd('pages/matchday/home.js');

check('T1 a default tint for every look: --mine-bg and --mine-line derive from --you and --card', /--mine-bg:color-mix\(in srgb,var\(--you\) 9%,var\(--card\)\)/.test(tok) && /--mine-line:color-mix\(in srgb,var\(--you\) 30%,var\(--card\)\)/.test(tok));
const mn = pal.slice(pal.indexOf('html[data-pal="matchnight"]{'), pal.indexOf('}', pal.indexOf('html[data-pal="matchnight"]{')));
const hex = k => (mn.match(new RegExp('--' + k + ':(#[0-9A-Fa-f]{6})')) || [])[1];
check('T2 Matchnight sets its own navy tint (its --you is white, so a mix would go grey)', /^#[0-9A-F]{6}$/i.test(hex('mine-bg') || '') && /^#[0-9A-F]{6}$/i.test(hex('mine-line') || ''), hex('mine-bg'));
/* design D (7 Dec 2026): your matchup is the hero, lifted (the elevation's E2 and the light on its face), not tinted or
   striped (Parker: no bands along a matchup card's sides) */
check('T3 the card on Home, the row on the Gameweek screen and the Matchup page header use it, lifted to E2; a press still shows', /\.k-mr\.mine,\.k-mh\.mine\{background:var\(--lit\),var\(--mine-bg\);box-shadow:var\(--e2\)\}/.test(kit) && /a\.k-mr\.mine:active,a\.k-mh\.mine:active\{background:var\(--top\)\}/.test(kit) && /\.k-mc\.hero\{[^}]*box-shadow:var\(--e2\)/.test(kit));
check('T4 no stripe along your matchup any more: no 3 px edge on the row, the header or the card', !/\.k-mr\.mine\{box-shadow:inset 3px/.test(kit) && !/\.k-mh\.mine\{box-shadow:inset 3px/.test(kit) && !/\.k-mc[^{]*\{[^}]*inset 3px 0 0/.test(kit));

/* contrast: WCAG relative luminance */
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const bg = hex('mine-bg');
check('T5 on the tint: figures (--tx, --num2) read 7:1, labels (--tx3) 7:1, the quiet hyphen (--tx4) 4.5:1', bg && cr(hex('tx'), bg) >= 7 && cr(hex('num2'), bg) >= 7 && cr(hex('tx3'), bg) >= 7 && cr(hex('tx4'), bg) >= 4.5, bg && ['tx', 'num2', 'tx3', 'tx4'].map(k => k + ' ' + cr(hex(k), bg).toFixed(2)).join(', '));
check('T6 the hero\'s surface, a step lighter than --card (higher is lighter on a dark page: the elevation\'s E2), the raised surface itself', bg && cr(bg, hex('card')) > 1.05 && cr(bg, hex('card')) < 1.35 && lum(bg) > lum(hex('card')) && bg.toUpperCase() === hex('raised').toUpperCase(), bg && cr(bg, hex('card')).toFixed(3));

const ren = home.slice(home.indexOf('export function render()'));
check('S1 Home starts with your matchup (or the pick prompt), not the show', /^\s*return \(featured \? '<button class="md-pick"/m.test(ren) && !/return showCard\(\)/.test(ren));
check('S2 the show is one row after the matchup rows and before the newest article (Latest went with the Feed), in its gutter', ren.indexOf("'<div class=\"md-rows\">'") < ren.lastIndexOf('+ showRow()') && ren.lastIndexOf('+ showRow()') < ren.lastIndexOf('+ articleRow()') && /const showRow = \(\) => \{ const h = showCard\(\); return h \? '<div class="md-shw">' \+ h \+ '<\/div>' : ''; \};/.test(home) && /\.md-shw\{padding:12px var\(--gutter\) 0\}/.test(md));
check('S3 one row before the deadline and after it: no big card on Home any more', !/md-showc/.test(home) && (home.match(/class="md-show[" ]/g) || []).length === 2);
check('S5 Malcolm is never twice in a row: Home has no voice post under the show any more (the Feed is cut), only the newest article', !/buildPosts|avatar\(/.test(home) && /function articleRow\(\)/.test(home));
check('S4 no dashes or emoji in the new text', !/[\u2013\u2014]/.test(home) && !/[\u{1F300}-\u{1FAFF}]/u.test(home));

console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exit(fails ? 1 : 0);
