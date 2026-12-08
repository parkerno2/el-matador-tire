// Daylight, the light theme (Parker, 7 Dec 2026: "a dark mode and a light mode option for people and pick like an off
// white and then like a deep blue almost black"; wave 12, 8 Dec 2026). Midnight is the dark theme and does not change.
// Checked here, in plain Node:
//   T the tokens: every colour a rule paints is a token (the Plate's generated art and the masks aside); Midnight's
//     block declares every token Daylight changes; the dark islands carry Midnight's block token for token
//   C Daylight's values: the audit's surfaces and navy, numbers 7:1 and text 4.5:1 on every surface up to --top and a
//     status number on its own chip, the hues under a white icon, the navy is you, no purple fill
//   L the managers' lanes in Daylight (src/palette.js, a slot's fifth colour): 3:1 on white, apart from each other
//   S the setting: palette.js's theme rules, the inline script before the first paint (run in a VM against the same
//     rules, with storage that throws), the browser's bar, Menu > Appearance, the app following the phone on Auto
//   G the checks run in both themes: --theme on the contrast audit and the gallery, the gallery's role colours
//     node tests/app-daylight.js
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (cond || info === undefined ? '' : '  ' + info)); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg/tools/matchweek');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const TK = require('./fixtures/tokens.js'), CL = require('../fplgg/tools/contrast/lib.js');
const CSSDIR = path.join(MW, 'src/css'), FILES = fs.readdirSync(CSSDIR).filter(f => /\.css$/.test(f)).sort();
const TOK = rd('src/css/01-tokens.css'), PAL = rd('src/css/03-palettes.css');
const rgb = h => CL.parseColor(h).slice(0, 3), cr = (a, b) => CL.contrast(rgb(a), rgb(b)), r2 = x => Math.round(x * 100) / 100;

console.log('--- T the tokens');
/* every declaration of every stylesheet that is not a custom property, with the colour literals it writes */
const LIT = /#[0-9A-Fa-f]{3,8}\b|rgba?\(\s*\d[^)]*\)|\b(?:white|black)\b/g;
function literals(file) {
  const s = TK.strip(fs.readFileSync(path.join(CSSDIR, file), 'utf8')), out = [], re = /([^{};]*)([{};])/g; let m, sel = '';
  while ((m = re.exec(s))) {
    if (m[2] === '{') { sel = m[1].trim(); continue; }
    const d = m[1].trim(), i = d.indexOf(':'); if (i < 0) continue;
    const prop = d.slice(0, i).trim(); if (prop.startsWith('--') || /mask-image$/.test(prop)) continue;   /* a token is where a colour lives; a mask is alpha only */
    (d.slice(i + 1).match(LIT) || []).forEach(l => out.push(file + ' ' + sel.slice(0, 40) + ' ' + prop + ' ' + l));
  }
  return out;
}
const ART = ['00-plate.gen.css'];   /* the Plate's generated art (plate.gen.css): the same in every theme, an island in Daylight */
const lits = [].concat(...FILES.filter(f => ART.indexOf(f) < 0).map(literals));
check('T1 every colour a rule paints is a token: no hex, rgb() or named colour outside a custom property in ' + (FILES.length - ART.length) + ' stylesheets', lits.length === 0, lits.slice(0, 5).join(' | '));
check('T1b the stylesheets are the ones this test reads (a new one is read too)', FILES.length >= 18 && FILES.indexOf('01-tokens.css') > -1);
/* the JS that wrote a colour of its own names a token now */
const MAIN = rd('src/main.js'), UIJ = rd('src/ui.js'), PLAYER = rd('src/sheets/player.js'), RENDER = rd('src/feed/render.js');
check('T2 the sheet\'s close, the nav\'s active icon, the goal ball and the chalk arrow read tokens',
  /UI\.icon\('close', 15, 'var\(--tx\)', 2\.6\)/.test(MAIN) && /k === active \? 'var\(--acc-tx\)' : 'var\(--tx3\)'/.test(UIJ)
  && /style="fill:var\(--ev-ball\)"/.test(PLAYER) && /style="fill:var\(--ev-patch\)"/.test(PLAYER) && /style="stroke:var\(--chalk-gold\)"/.test(RENDER)
  && !/fill="#fff"/.test(PLAYER) && !/stroke="#EAD27A"/.test(RENDER));
const ROOTT = TK.blocks(TOK, ':root'), MID = TK.blocks(PAL, 'html[data-pal="matchnight"]'), DAY = TK.blocks(PAL, 'html[data-pal][data-theme="light"]');
const ISL = ['.fc', '.md-pitch', '.tm-pitch', '.ms-pitch', '.gs', '.fjb', '.lg-step .blk'];
const ISEL = ':where(html[data-pal]) :where(' + ISL.map(x => '[data-theme="light"] ' + x).join(',') + ')';
const island = (() => { const s = TK.strip(PAL), i = s.indexOf(ISEL + '{'); if (i < 0) return null; const body = s.slice(i + ISEL.length + 1, s.indexOf('}', i)), o = {}; body.split(';').forEach(d => { const k = d.indexOf(':'); if (k > 0 && d.slice(0, k).trim().startsWith('--')) o[d.slice(0, k).trim()] = d.slice(k + 1).trim(); }); return o; })();
check('T3 Daylight has its block, Midnight its own', Object.keys(DAY).length > 80 && Object.keys(MID).length > 80, Object.keys(DAY).length + ' / ' + Object.keys(MID).length);
const notMid = Object.keys(DAY).filter(k => !(k in MID));
check('T4 every token Daylight changes is declared by Midnight (so a dark island can take Midnight back whole)', notMid.length === 0, notMid.join(' '));
const derived = Object.keys(ROOTT).filter(k => /var\(--/.test(ROOTT[k]) && /^--(ch-|e[0-9]|e-in|lift|el-|win-fill|doubt-fill|loss-fill|on-status|disc-tx)/.test(k));
check('T5 the tokens 01-tokens.css derives from others (the chart pair, the old elevation names, the lifted surface) are declared by Midnight too, so an island recomputes them', derived.every(k => k in MID), derived.filter(k => !(k in MID)).join(' '));
check('T6 the dark islands: the Plates, the three pitches, the Show, the tactics board and the podium\'s gold steps, at no specificity', !!island && PAL.indexOf(ISEL + '{') > PAL.indexOf('html[data-pal="matchnight"]{'));
const diff = island ? Object.keys(MID).filter(k => island[k] !== MID[k]).concat(Object.keys(island).filter(k => !(k in MID))) : ['no island'];
check('T7 each island carries Midnight\'s block token for token', diff.length === 0, diff.slice(0, 6).join(' '));
const midAgrees = Object.keys(MID).filter(k => k in ROOTT && /^--(el-|well|lit|hairline|hue-|ink|glint|shade|win-on|doubt-on|loss-on|win-mk|loss-mk|disc$|knob|ev-|wash|mc-wash|tx-wash|e[0-9]|e-in|ch-|sh-)/.test(k) && MID[k] !== ROOTT[k]);
check('T8 Midnight\'s new declarations are 01-tokens.css\'s values: nothing in the dark theme moved', midAgrees.length === 0, midAgrees.join(' '));
check('T9 Midnight keeps its values (wave 11): base #060912, card #10172A, raised #172036, top #202A44, white text, the one grey #B9C1D0, the hues', MID['--base'] === '#060912' && MID['--card'] === '#10172A' && MID['--raised'] === '#172036' && MID['--top'] === '#202A44' && MID['--tx'] === '#FFFFFF' && MID['--tx2'] === '#B9C1D0' && MID['--hue-md'] === '#55A6FF' && MID['--hue-sx'] === '#35D0EA');
check('T10 the theme is the attribute alone: Daylight\'s block sits under html[data-pal][data-theme="light"] and says color-scheme:light, Midnight\'s dark', /html\[data-pal\]\[data-theme="light"\]\{[^}]*color-scheme:light;/.test(TK.strip(PAL)) && /html\[data-pal="matchnight"\]\{[^}]*color-scheme:dark;/.test(TK.strip(PAL)));
/* no rule outside the token blocks knows the theme: a theme is tokens, not rules */
const themeRules = (TK.strip(PAL).match(/[^{}]*data-theme[^{}]*\{/g) || []).map(s => s.trim());
check('T11 nothing but the two blocks (Daylight, its islands) names the theme', themeRules.length === 2 && FILES.filter(f => f !== '03-palettes.css').every(f => !/data-theme/.test(fs.readFileSync(path.join(CSSDIR, f), 'utf8'))), themeRules.join(' | '));

console.log('--- C Daylight\'s values');
const D = k => { let v = DAY[k] != null ? DAY[k] : MID[k]; for (let i = 0; i < 4 && /^var\(/.test(v || ''); i++) v = DAY[v.slice(4, -1)] || MID[v.slice(4, -1)]; return v; };
check('C1 the audit\'s surfaces: base #F3F4F7, card #FFFFFF, well #EBEEF3, top #E3E7EE; the navy #0A1022; the trailing bar #7F8AA2', D('--base') === '#F3F4F7' && D('--card') === '#FFFFFF' && D('--well') === '#EBEEF3' && D('--top') === '#E3E7EE' && D('--tx') === '#0A1022' && D('--bar-trail') === '#7F8AA2' && D('--bar-them') === '#7F8AA2');
const SURF = ['--base', '--card', '--raised', '--well', '--top', '--bar', '--lift', '--mine-bg'];
const worst = (fg, list) => Math.min(...list.map(s => cr(D(fg), D(s))));
['--tx', '--tx2', '--tx3', '--num2', '--win', '--loss', '--doubt', '--gold', '--live', '--you'].forEach(k => check('C2 ' + k + ' ' + D(k) + ' reads 7:1 on every surface (base, card, raised, well, top, the sheet, a hero)', worst(k, SURF) >= 7, r2(worst(k, SURF)) + ':1'));
check('C3 the separator --tx4 ' + D('--tx4') + ' reads 4.5:1 on every surface', worst('--tx4', SURF) >= 4.5, r2(worst('--tx4', SURF)) + ':1');
/* a status chip: its colour on a 14% tint of itself over a card (a chance in a chip is a number) */
const tint = (c, under, a) => rgb(c).map((v, i) => v * a + rgb(under)[i] * (1 - a));
['--win', '--loss', '--doubt'].forEach(k => { const r = CL.contrast(rgb(D(k)), tint(D(k), D('--card'), .14)); check('C4 ' + k + ' reads 7:1 on its own chip over a card', r >= 7, r2(r) + ':1'); });
['--win', '--loss', '--doubt', '--res-w', '--res-l', '--res-d'].forEach(k => { const on = /res-/.test(k) ? D('--res-tx') : D('--base'); const r = cr(on, D(k)); check('C5 ' + k + ' as a fill takes its figures (' + on + ') at ' + (/res-/.test(k) ? '4.5' : '7') + ':1', r >= (/res-/.test(k) ? 4.5 : 7), r2(r) + ':1'); });
/* a figure on a status fill (a fixture's difficulty, a points chip, a rating badge): Daylight's bright fills under navy */
['--win-fill', '--doubt-fill', '--loss-fill'].forEach(k => { const r = cr(D('--on-status'), D(k)); check('C5b ' + k + ' ' + D(k) + ' takes navy figures at 7:1, keeps its hue (green, amber, red) and is no purple', r >= 7 && !CL.isPurple(rgb(D(k))) && /^#/.test(D(k)), r2(r) + ':1'); });
check('C5c the fifth difficulty (the deeper red, white figures) stays darker than the fourth\'s fill in Daylight, as FPL tells them apart', CL.luminance(rgb(ROOTT['--fdr5'] || '#A3263F')) < CL.luminance(rgb(D('--loss-fill'))) && /:root\{--fdr5:#A3263F;--fdr5-tx:#FFFFFF\}/.test(rd('src/css/02-components.css')));
['--hue-md', '--hue-tm', '--hue-lg', '--hue-sx'].forEach(k => check('C6 ' + k + ' ' + D(k) + ': the white icon reads 4.5:1 on it, it reads 3:1 as the underline on the page and a card, and it is no purple', cr(D('--acc-tx'), D(k)) >= 4.5 && cr(D(k), D('--base')) >= 3 && cr(D(k), D('--card')) >= 3 && !CL.isPurple(rgb(D(k))), r2(cr(D('--acc-tx'), D(k))) + ':1'));
check('C7 white is you in Midnight; in Daylight you are the navy, the text\'s own colour: --you, the bar for you and the leader, the league crest\'s rim, the accent', ['--you', '--bar-you', '--bar-lead', '--lc-rim', '--acc', '--p500', '--b300'].every(k => D(k) === D('--tx')) && MID['--you'] === MID['--tx']);
check('C8 the accent takes white figures 7:1 (the primary button, the active segment, a count)', cr(D('--acc-tx'), D('--acc')) >= 7 && cr(D('--acc-ct-tx'), D('--acc-ct')) >= 7);
const fills = ['--acc', '--p500', '--p700', '--p900', '--bar-you', '--bar-them', '--bar-lead', '--bar-trail', '--base', '--card', '--raised', '--top', '--well', '--line', '--hue-md', '--hue-tm', '--hue-lg', '--hue-sx'];
check('C9 no purple fill anywhere in Daylight', fills.every(k => !CL.isPurple(rgb(D(k)))), fills.filter(k => CL.isPurple(rgb(D(k)))).join(' '));
check('C10 the elevation: soft cool shadows (a navy, never black) with a hairline ring on card, raised and hero; a well recessed; the hero lifted white', /^0 0 0 1px rgba\(16,24,48,/.test(D('--el-card')) && /^0 0 0 1px rgba\(16,24,48,/.test(D('--el-raised')) && /^0 0 0 1px rgba\(16,24,48,/.test(D('--el-hero')) && !/rgba\(0,0,0/.test(DAY['--el-card'] + DAY['--el-hero'] + DAY['--el-sheet']) && /^inset/.test(D('--el-in')) && /^inset/.test(D('--el-well')) && D('--lift') === '#FFFFFF');
check('C11 the theme layer flips its ink to the navy and keeps the light white; the shadows cool navy', DAY['--ink'] === '10,16,34' && DAY['--glint'] === '255,255,255' && DAY['--shade'] === '16,24,48' && DAY['--shade-k'] === '16,24,48');
check('C12 the type roles do not change with the theme (no font, size or weight in a theme block)', !/--f-|font/.test(TK.strip(PAL).slice(TK.strip(PAL).indexOf('html[data-pal][data-theme="light"]{'), TK.strip(PAL).indexOf('}', TK.strip(PAL).indexOf('html[data-pal][data-theme="light"]{')))));
check('C13 the pitch keeps its stripes in every theme (no theme sets them)', !('--pitch-a' in DAY) && ROOTT['--pitch-a'] === '#1A4029');

console.log('--- L the lanes');
const P = vm.createContext({ Object, Array, Math, String, parseInt, RegExp });
vm.runInContext(rd('src/palette.js').replace(/^export (function|const|let)/gm, '$1') + '\n;this.X = { SLOTS, SLOT_KEYS, assign, remap, THEMES, THEME_KEY, THEME_DEFAULT, THEME_BAR, themePick, themeOf, theme, applyTheme, watchTheme };', P);
const X = P.X, N = X.SLOTS.matchnight, KEYS = Array.from(X.SLOT_KEYS);
const day = k => N[k][4];
check('L1 every Matchnight slot carries a Daylight lane, eight different colours', KEYS.every(k => /^#[0-9A-F]{6}$/.test(day(k) || '')) && new Set(KEYS.map(day)).size === 8, KEYS.map(k => N[k][0] + ' ' + day(k)).join(', '));
KEYS.forEach(k => check('L2 ' + N[k][0] + '\'s lane ' + day(k) + ' reads 3:1 on the card and the page, and is no purple', cr(day(k), D('--card')) >= 3 && cr(day(k), D('--base')) >= 3 && !CL.isPurple(rgb(day(k))), r2(cr(day(k), D('--base'))) + ':1'));
const lab = h => { const f = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; const [r, g, b] = rgb(h).map(f); let x = (r * .4124 + g * .3576 + b * .1805) / .95047, y = r * .2126 + g * .7152 + b * .0722, z = (r * .0193 + g * .1192 + b * .9505) / 1.08883; const F = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; x = F(x); y = F(y); z = F(z); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
const de = (a, b) => { const A = lab(a), B = lab(b); return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]); };
let near = [1e9]; KEYS.forEach((a, i) => KEYS.forEach((b, j) => { if (j > i && de(day(a), day(b)) < near[0]) near = [de(day(a), day(b)), a, b]; }));
check('L3 the eight lanes stay apart (the nearest pair 20 or more, ΔE76)', near[0] >= 20, r2(near[0]) + ' ' + near[1] + ' v ' + near[2]);
const vsBars = Math.min(...KEYS.map(k => Math.min(de(day(k), D('--bar-trail')), de(day(k), D('--you')))));
check('L4 no lane is the trailing bar\'s grey or your navy (20 or more from each)', vsBars >= 20, r2(vsBars));
const a = X.assign('matchnight', [{ team: 'A', key: 'red', accent: '#F8033E' }, { team: 'B', key: 'brown', accent: '#F2F5FA' }], 'light'), b = X.assign('matchnight', [{ team: 'A', key: 'red', accent: '#F8033E' }], 'dark');
check('L5 assign() hands the Daylight lane in the light theme and the Midnight lane otherwise', a.A.lane === day('red') && a.B.lane === day('brown') && b.A.lane === N.red[3] && X.assign('matchnight', [{ team: 'A', key: 'red', accent: '#F8033E' }]).A.lane === N.red[3]);
check('L6 the remap reads the theme on screen and keys its memo by it (a change of theme redraws the lanes)', /const th = theme\(\), sig = pal \+ '\|' \+ th \+/.test(rd('src/palette.js')) && /assign\(pal, list, th\)/.test(rd('src/palette.js')));

console.log('--- S the setting');
check('S1 Auto, Light and Dark, kept in emt-theme; nothing kept is dark; the bar takes each theme\'s page colour', Array.from(X.THEMES).join() === 'auto,light,dark' && X.THEME_KEY === 'emt-theme' && X.THEME_DEFAULT === 'dark' && X.THEME_BAR.dark === MID['--base'] && X.THEME_BAR.light === D('--base'));
check('S2 themeOf: Light is light, Dark is dark, Auto follows the phone, anything else the default',
  X.themeOf('light', false) === 'light' && X.themeOf('dark', true) === 'dark' && X.themeOf('auto', true) === 'light' && X.themeOf('auto', false) === 'dark' && X.themeOf('sepia', true) === 'dark' && X.themeOf(undefined, true) === 'dark');
const store = o => ({ getItem: k => (k in o ? o[k] : null), setItem: (k, v) => { o[k] = String(v); }, removeItem: k => { delete o[k]; } });
const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } };
check('S3 themePick: the kept pick, the default for nothing, for a stranger value and for storage that throws', X.themePick(store({ 'emt-theme': 'light' })) === 'light' && X.themePick(store({ 'emt-theme': 'auto' })) === 'auto' && X.themePick(store({})) === 'dark' && X.themePick(store({ 'emt-theme': 'blue' })) === 'dark' && X.themePick(broken) === 'dark');
/* applyTheme against a fake page: the attribute, the pick, the bar and the status bar; kept only when asked; storage that throws changes nothing else */
function page(prefersLight, ls) {
  const attrs = {}, metas = { 'theme-color': { content: '#060912' }, 'apple-mobile-web-app-status-bar-style': { content: 'black-translucent' } };
  const set = n => ({ setAttribute: (k, v) => { metas[n][k] = v; } });
  return { attrs, metas, document: { documentElement: { setAttribute: (k, v) => { attrs[k] = v; }, getAttribute: k => attrs[k] || null }, querySelector: s => { const m = /name="([^"]+)"/.exec(s); return m && metas[m[1]] ? set(m[1]) : null; } }, matchMedia: q => ({ matches: /light/.test(q) ? prefersLight : !prefersLight, addEventListener() { } }), localStorage: ls };
}
{
  const kept = {}, pg = page(false, store(kept)); Object.assign(P, { document: pg.document, matchMedia: pg.matchMedia, localStorage: pg.localStorage });
  const t = X.applyTheme('light', true);
  check('S4 applyTheme(light, keep): html[data-theme=light], the pick, the bar #F3F4F7, dark status text, and the pick kept', t === 'light' && pg.attrs['data-theme'] === 'light' && pg.attrs['data-theme-pick'] === 'light' && pg.metas['theme-color'].content === '#F3F4F7' && pg.metas['apple-mobile-web-app-status-bar-style'].content === 'default' && kept['emt-theme'] === 'light' && X.theme() === 'light');
  X.applyTheme('auto', true);
  check('S5 Auto on a phone in dark: dark, the bar #060912, the status bar black-translucent, auto kept', pg.attrs['data-theme'] === 'dark' && pg.attrs['data-theme-pick'] === 'auto' && pg.metas['theme-color'].content === '#060912' && pg.metas['apple-mobile-web-app-status-bar-style'].content === 'black-translucent' && kept['emt-theme'] === 'auto');
  const pg2 = page(true, broken); Object.assign(P, { document: pg2.document, matchMedia: pg2.matchMedia, localStorage: pg2.localStorage });
  let threw = false; try { X.applyTheme('auto', true); } catch (e) { threw = true; }
  check('S6 storage that throws: the pick still shows (Auto on a light phone is light) and nothing throws', !threw && pg2.attrs['data-theme'] === 'light');
  const pg3 = page(false, store({})); Object.assign(P, { document: pg3.document, matchMedia: pg3.matchMedia, localStorage: pg3.localStorage });
  X.applyTheme('dark');
  check('S7 without keep nothing is written', Object.keys(pg3.localStorage).length >= 0 && pg3.localStorage.getItem('emt-theme') === null);
}
/* the inline script in index.template.html: before the stylesheet, after the metas it edits; the same rules as themeOf */
const TPL = rd('index.template.html');
const scr = /<script>\/\* the theme \(Daylight[\s\S]*?\*\/\s*([\s\S]*?)<\/script>/.exec(TPL);
check('S8 the theme is an inline script in the head, before the stylesheet and after the theme-color and status bar metas (applied before the first paint: no flash)', !!scr && TPL.indexOf(scr[0]) < TPL.indexOf('<link rel="stylesheet" href="app.css') && TPL.indexOf(scr[0]) > TPL.indexOf('name="theme-color"') && TPL.indexOf(scr[0]) > TPL.indexOf('apple-mobile-web-app-status-bar-style') && TPL.indexOf(scr[0]) < TPL.indexOf('</head>'));
function run(search, kept, opt = {}) {
  const attrs = {}, ls = Object.assign({}, kept), metas = { 'theme-color': { content: '#060912' }, 'apple-mobile-web-app-status-bar-style': { content: 'black-translucent' } };
  const ctx = vm.createContext({ location: { search }, localStorage: opt.broken ? broken : store(ls), decodeURIComponent, RegExp,
    window: { matchMedia: opt.noMedia ? undefined : 1 }, matchMedia: opt.noMedia ? undefined : q => ({ matches: /light/.test(q) ? !!opt.light : !opt.light }),
    document: { documentElement: { setAttribute: (k, v) => { attrs[k] = v; } }, querySelector: s => { const m = /name="([^"]+)"/.exec(s); return m && metas[m[1]] ? { setAttribute: (k, v) => { metas[m[1]][k] = v; } } : null; } } });
  let threw = false; try { vm.runInContext(scr[1], ctx); } catch (e) { threw = true; }
  return { theme: attrs['data-theme'], pick: attrs['data-theme-pick'], bar: metas['theme-color'].content, sb: metas['apple-mobile-web-app-status-bar-style'].content, ls, threw };
}
if (scr) {
  let r = run('', {});
  check('S9 nothing kept: dark (Midnight), the bar #060912, nothing written', r.theme === 'dark' && r.pick === 'dark' && r.bar === '#060912' && r.sb === 'black-translucent' && !('emt-theme' in r.ls) && !r.threw);
  r = run('', { 'emt-theme': 'light' }); check('S10 Light kept: light before the first paint, the bar #F3F4F7, dark status text', r.theme === 'light' && r.bar === '#F3F4F7' && r.sb === 'default');
  r = run('', { 'emt-theme': 'auto' }, { light: true }); check('S11 Auto on a phone in light: light', r.theme === 'light' && r.pick === 'auto');
  r = run('', { 'emt-theme': 'auto' }, { light: false }); check('S12 Auto on a phone in dark: dark', r.theme === 'dark' && r.pick === 'auto');
  r = run('', { 'emt-theme': 'auto' }, { noMedia: true }); check('S13 Auto where the browser cannot say: dark, and nothing throws', r.theme === 'dark' && !r.threw);
  r = run('', {}, { broken: true, light: true }); check('S14 storage that throws: the default, dark, and nothing throws (the app works without it)', r.theme === 'dark' && !r.threw);
  r = run('?theme=light', {}, { broken: true }); check('S15 ?theme=light with storage that throws: still light', r.theme === 'light' && !r.threw);
  r = run('?x=1&theme=Light', {}); check('S16 ?theme= sets the pick in any case and keeps it (a review link)', r.theme === 'light' && r.ls['emt-theme'] === 'light');
  r = run('?theme=sepia', { 'emt-theme': 'light' }); check('S17 ?theme= with anything else forgets the pick: dark', r.theme === 'dark' && !('emt-theme' in r.ls));
  r = run('', { 'emt-theme': 'sepia' }); check('S18 a kept value that is no theme is ignored', r.theme === 'dark');
  const agree = ['auto', 'light', 'dark', 'x'].every(p => [true, false].every(l => run('', { 'emt-theme': p }, { light: l }).theme === X.themeOf(p, l)));
  check('S19 the inline script and palette.js agree on every pick and phone (the key, the names, the default)', agree && /k='emt-theme'/.test(scr[1]) && /\^\(auto\|light\|dark\)\$/.test(scr[1]) && /v='dark'/.test(scr[1]));
} else check('S9 the inline theme script was found', false);
const MAINS = rd('src/main.js');
check('S20 on Auto the app follows the phone while open: main.js watches once at boot and redraws the page and an open sheet', /Pal\.watchTheme\(\(\) => \{ try \{ render\(\{ keepScroll: true \}\); if \(STACK\.length\) refreshSheet\(\); \} catch \(e\) \{ \} \}\);/.test(MAINS) && /matchMedia\('\(prefers-color-scheme: light\)'\)/.test(rd('src/palette.js')) && /if \(themePick\(\) === 'auto'\)/.test(rd('src/palette.js')));
/* Menu > Appearance, rendered from menu.js with its imports stubbed */
{
  const MENU = rd('src/sheets/menu.js');
  const src = MENU.replace(/^import \* as (\w+) from '([^']+)';.*$/gm, 'const $1 = __req("$2");')
    .replace(/^import \{([^}]+)\} from '([^']+)';.*$/gm, (m, list, p) => 'const {' + list.replace(/(\w+) as (\w+)/g, '$1: $2') + '} = __req("' + p + '");')
    .replace(/^export default /m, 'return ');
  const kept = { 'emt-theme': 'light' };
  const ctx = vm.createContext({ TEAMS: {}, LOADED_AT: 0, D: { ro: [] }, Date, Math, Object, String, JSON, localStorage: store(kept), document: { documentElement: { getAttribute: () => null } } });
  const box = (t, b) => '<section>' + (t ? '<h2>' + t + '</h2>' : '') + b + '</section>';
  const REQ = { '../ui.js': { say: (today, clean) => today, esc: s => String(s), you: () => '', signedIn: () => false, leagueCrest: () => '<i></i>', icon: n => '<svg data-i="' + n + '"></svg>', crest: () => '', first: s => s, short: s => s },
    './kit.js': { box, standOf: () => ({}), nameOf: s => s, ord: n => n, rec: () => '' }, '../data/tabs.js': { DEMO: true, HOUSE: true }, '../pages/league/data.js': { PAY: {}, POT: 0, money: n => '$' + n },
    '../usage.js': { usageHTML: () => '', usageWanted: () => { } }, './lock.js': { vpReadout: () => '' }, '../kit.js': { tab: () => '' }, '../palette.js': X, '../feed/articles.js': { isCommishTeam: () => false } };
  P.localStorage = store(kept);
  let html = '', err = '';
  try { const mod = vm.runInContext('(function(__req){' + src + '})', ctx)(p => REQ[p]); html = mod.render(); } catch (e) { err = String(e.message || e); }
  const row = (/<div class="mn-row mn-ap">[\s\S]*?<\/div><\/div>/.exec(html) || [''])[0];
  check('S21 Menu > The app carries the Appearance row after How it works: its label and three choices, Auto, Light, Dark', !!row && html.indexOf('How it works') < html.indexOf('Appearance') && (row.match(/data-mn-theme="(auto|light|dark)"/g) || []).length === 3 && />Auto</.test(row) && />Light</.test(row) && />Dark</.test(row) && /<b class="t-lab" id="mn-ap-l">Appearance<\/b>/.test(row), err || row.slice(0, 160));
  check('S22 the kept pick is the one on (a radio group, named by its label; Auto says it follows the phone)', /role="radiogroup" aria-labelledby="mn-ap-l"/.test(row) && /data-mn-theme="light" aria-checked="true" class="on"/.test(row) && /data-mn-theme="dark" aria-checked="false"/.test(row) && /aria-label="Auto, follows the phone"/.test(row));
  check('S23 a choice is shown at once, kept on this phone, and the page and the menu redrawn (the lanes are per theme)', /Pal\.applyTheme\(th\.dataset\.mnTheme, true\); window\.MW\.render\(\{ keepScroll: true \}\);\s*root\.outerHTML = mainView\(\); this\.mount\(el, arg\); return;/.test(MENU));
  check('S24 no explanatory subtitle on the row (DESIGN.md 4)', !/mn-ap[\s\S]{0,400}t-meta/.test(row));
}

console.log('--- G the checks in both themes');
const AUD = fs.readFileSync(path.join(ROOT, 'fplgg/tools/contrast/audit.js'), 'utf8'), GAL = fs.readFileSync(path.join(ROOT, 'fplgg/tools/gallery/gallery.js'), 'utf8'), GL = require('../fplgg/tools/gallery/lib.js');
check('G1 the contrast audit and the gallery take --theme and write the pick before the page\'s first script', [AUD, GAL].every(s => /arg\('--theme', ''\)/.test(s) && /localStorage\.setItem\('emt-theme', t\)/.test(s)));
check('G2 each fails a walk that is not in the theme it was asked for', /check\('the walk is in the ' \+ theme \+ ' theme/.test(AUD) && /'the page is not in the ' \+ theme \+ ' theme/.test(GAL));
check('G3 the gallery\'s --no-photos refuses third-party images (two runs of one build photograph the same pixels)', /noPhotos = process\.argv\.includes\('--no-photos'\)/.test(GAL) && /if \(noPhotos\) await page\.route/.test(GAL));
check('G4 the gallery\'s role colours in Daylight are Daylight\'s tokens: the navy, the one grey, win, loss, doubt, gold; the separator --tx4', Array.from(GL.ROLE_COLOURS_LIGHT).join() === [D('--tx'), D('--tx2'), D('--win'), D('--loss'), D('--doubt'), D('--gold')].join() && GL.SEP_COLOUR_LIGHT === D('--tx4'));
check('G5 and in Midnight Midnight\'s', Array.from(GL.ROLE_COLOURS).join() === [MID['--tx'], MID['--tx2'], MID['--win'], MID['--loss'], MID['--doubt'], MID['--gold']].join() && GL.SEP_COLOUR === MID['--tx4']);
check('G6 a text takes the role colours of its own theme (its computed color-scheme: an island is dark)', GL.roleOf({ fam: 'Archivo', size: 15, weight: 600, color: '#0A1022', light: true }) === 'label' && GL.roleOf({ fam: 'Archivo', size: 15, weight: 600, color: '#0A1022' }) === '' && GL.roleOf({ fam: 'Archivo', size: 15, weight: 600, color: '#FFFFFF' }) === 'label' && /light: cs\.colorScheme === 'light'/.test(fs.readFileSync(path.join(ROOT, 'fplgg/tools/gallery/lib.js'), 'utf8')));

console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exit(fails ? 1 : 0);
