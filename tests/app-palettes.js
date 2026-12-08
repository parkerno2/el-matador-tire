// The trial palettes (Parker, 4 Dec 2026: "three palette options to choose from"): html[data-pal="royal"|"graphite"|
// "matchnight"] redefines the tokens (fplgg/tools/matchweek/src/css/03-palettes.css), src/palette.js holds each
// palette's eight team colours and the one crest family, and the inline script in index.template.html is the switch
// (?pal=<name> sets and remembers it, ?pal= or ?pal=off clears it). With no attribute the app is exactly as it was.
// Checked here: the default's tokens are today's, value for value; each palette defines every colour token; every text
// token meets its contrast rule on every surface in each palette (DESIGN.md: a number 7:1, text 4.5:1); the eight team
// colours of each palette stay apart for normal and colour-deficient vision (the colour review's check: Machado 2009
// matrices, then CIEDE2000) and clear of gold and the status colours; the crest family; the switch sets and clears.
// Plain Node.   node tests/app-palettes.js
const fs = require('fs'), vm = require('vm');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (info ? '  ' + info : '')); };
const MW = __dirname + '/../fplgg/tools/matchweek/';
const rd = f => fs.readFileSync(MW + f, 'utf8');
const strip = css => css.replace(/\/\*[\s\S]*?\*\//g, '');
const TOK = strip(rd('src/css/01-tokens.css')), PAL = strip(rd('src/css/03-palettes.css'));
const decls = body => { const t = {}; body.split(';').forEach(d => { const m = /^\s*(--[a-z0-9-]+)\s*:\s*([\s\S]+?)\s*$/.exec(d); if (m) t[m[1]] = m[2]; }); return t; };
const block = (css, sel) => { const i = css.indexOf(sel + '{'); if (i < 0) return null; return decls(css.slice(i + sel.length + 1, css.indexOf('}', i))); };
const r1 = x => Math.round(x * 10) / 10;

console.log('--- D the default is today');
/* the tokens as they were on 4 Dec 2026, before the palettes: a change to any of them is a change to production */
const TODAY = { '--base': '#0E0A13', '--card': '#17121D', '--raised': '#221A2C', '--top': '#2D2339', '--line': '#3A2F47', '--hair': '#221A2C', '--bar': '#120D18',
  '--tx': '#FFFFFF', '--tx2': '#D3CADF', '--tx3': '#A398B2', '--tx4': '#8C809C', '--num2': '#C4BBD2',
  '--p900': '#37003C', '--p700': '#5B2D8E', '--p500': '#7B52D3', '--p300': '#A88BEB', '--p100': '#CDBDF0',
  '--b700': '#1E3DD6', '--b500': '#2E5BFF', '--b300': '#9AB0FF', '--cyan': '#04F5FF', '--logo': 'linear-gradient(90deg,#04F5FF,#2E5BFF 50%,#8E44AD)',
  '--live': '#19D27A', '--win': '#40D085', '--loss': '#FF9598', '--doubt': '#F5B942', '--gold': '#FFD23F',
  '--live-bg': '#10301F', '--win-bg': '#14382A', '--loss-bg': '#3A1A1F', '--doubt-bg': '#2E2410', '--gold-bg': '#2A2310',
  '--you': '#9AB0FF', '--opp': '#D3CADF' };
/* the contract tokens, mapped to today's look: the accent is today's purple, a win bar today's blue and greys */
const CONTRACT = { '--acc': '#7B52D3', '--acc-tx': '#FFFFFF', '--draw': '#A398B2', '--bar-you': '#9AB0FF', '--bar-them': '#D3CADF' };
/* the second review (5 Dec 2026): one bar pair, leader v trailer, the same two colours as you v them; --bar-hi and
   --bar-lo are retired to aliases of the quiet side for the stylesheets that still read them */
const ALIAS = { '--bar-lead': 'var(--bar-you)', '--bar-trail': 'var(--bar-them)', '--ch-sub': 'var(--bar-lead)', '--ch-rest': 'var(--bar-trail)', '--bar-hi': 'var(--bar-trail)', '--bar-lo': 'var(--bar-trail)' };
const ROOT = block(TOK, ':root');
check('D1 01-tokens.css has one :root block', !!ROOT && TOK.split(':root{').length === 2);
Object.keys(TODAY).forEach(k => check('D2 ' + k + ' is today\'s value', ROOT[k] === TODAY[k], ROOT[k]));
Object.keys(CONTRACT).forEach(k => check('D3 the contract token ' + k + ' is in :root, mapped to today\'s look', ROOT[k] === CONTRACT[k], ROOT[k]));
Object.keys(ALIAS).forEach(k => check('D3b ' + k + ' is ' + ALIAS[k] + ' in :root', ROOT[k] === ALIAS[k], ROOT[k]));
check('D4 01-tokens.css knows no palette (the palettes are one file, so the default\'s own checks read the default)', !/data-pal/.test(TOK));
/* nothing in the palette file applies without the attribute: every rule's every selector starts at html[data-pal */
/* a selector list split at its own commas, not at those inside :where() (Daylight's dark islands, 8 Dec 2026, are one :where list) */
const topSplit = s => { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && !d) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
const sels = []; PAL.replace(/([^{}]+)\{[^{}]*\}/g, (m, s) => { topSplit(s).forEach(x => sels.push(x.trim())); });
const loose = sels.filter(s => !/^html\[data-pal(="[a-z]+")?\]/.test(s) && !/^:where\(html\[data-pal\]\)/.test(s));
check('D5 every rule of 03-palettes.css sits under html[data-pal] (' + sels.length + ' selectors)', sels.length > 100 && loose.length === 0, loose.slice(0, 3).join(' | '));
check('D6 no palette rule touches the Plate\'s tiers (the cards do not change)', !sels.some(s => /\.fc\.(gold|silver|spec|elite|totw|potm|blue)/.test(s)));
const OTHER = fs.readdirSync(MW + 'src/css').filter(f => /\.css$/.test(f) && f !== '03-palettes.css' && f !== '20-matchday.css');
check('D7 no other stylesheet outside Matchday knows the palettes', OTHER.every(f => !/data-pal/.test(rd('src/css/' + f))));

console.log('--- T each palette defines every token');
const P = vm.createContext({ Object, Array, Math, String, parseInt, RegExp });
vm.runInContext(rd('src/palette.js').replace(/^export (function|const|let)/gm, '$1') + '\n;this.X = { PALS, LS_KEY, SLOTS, SLOT_KEYS, fromQuery, current, on, assign, remap, applyEngine, bars, favour, BAR, emblem, crestSVG, CREST_SHAPE };', P);
const X = P.X, PALS = Array.from(X.PALS);
check('T1 three palettes: royal, graphite, matchnight', PALS.join() === 'royal,graphite,matchnight');
const BLK = {}; PALS.forEach(p => { BLK[p] = block(PAL, 'html[data-pal="' + p + '"]'); });
const NEED = Object.keys(TODAY).concat(Object.keys(CONTRACT));
const hexOk = v => /^#[0-9A-F]{6}$/.test(v || '');
PALS.forEach(p => {
  check('T2 ' + p + ' has its token block', !!BLK[p]); if (!BLK[p]) return;
  const miss = NEED.filter(k => !(k in BLK[p]));
  check('T3 ' + p + ' defines every colour token of :root and every contract token (' + NEED.length + ')', miss.length === 0, miss.join(' '));
  const bad = NEED.filter(k => k !== '--logo' && !hexOk(BLK[p][k]));
  check('T4 ' + p + ': every one is a six-digit hex in capitals', bad.length === 0, bad.join(' '));
  check('T5 ' + p + ': --logo is a gradient (it is used as a background image)', /^linear-gradient\(/.test(BLK[p]['--logo'] || ''));
  check('T6 ' + p + ': the cards\' own colours are untouched (--gold, --cyan)', BLK[p]['--gold'] === TODAY['--gold'] && BLK[p]['--cyan'] === TODAY['--cyan']);
});
/* the colour review's token tables */
const REVIEW = {
  royal: { '--base': '#0C091A', '--card': '#151327', '--raised': '#1E1B33', '--top': '#282540', '--line': '#363355', '--tx': '#FFFFFF', '--tx3': '#A7A4C6', '--num2': '#CBC9E3', '--win': '#3FDC8C', '--loss': '#FF9E9C', '--draw': '#B5B3CF', '--doubt': '#FFC24A', '--acc': '#6E56F0', '--acc-tx': '#FFFFFF' },
  graphite: { '--base': '#0B0C0E', '--card': '#151619', '--raised': '#1E2024', '--top': '#282B30', '--line': '#2E3137', '--tx': '#F5F6F7', '--tx3': '#A3A8B0', '--num2': '#CDD1D7', '--win': '#3DDB86', '--loss': '#FF9D97', '--draw': '#B3B8C0', '--doubt': '#FFC04D', '--acc': '#F2F3F5', '--acc-tx': '#0B0C0E' },
  /* Midnight (wave 11, 7 Dec 2026; the independent audit's values, Parker's pick): the near-black navy, the one grey
     #B9C1D0, the separator #8C97B0 (the audit's #7E89A3 lightened to 4.5:1 on --top), the trailing bar #5D6D96, win a step greener than the audit's #3FD98A (#42DB80: the
     Mint team sat 12.8 from it, ΔE00) */
  matchnight: { '--base': '#060912', '--card': '#10172A', '--raised': '#172036', '--top': '#202A44', '--line': '#2A3550', '--tx': '#FFFFFF', '--tx2': '#B9C1D0', '--tx3': '#B9C1D0', '--num2': '#B9C1D0', '--tx4': '#8C97B0', '--opp': '#B9C1D0', '--p100': '#B9C1D0', '--mine-bg': '#172036', '--bar-you': '#FFFFFF', '--bar-them': '#5D6D96', '--bar-lead': '#FFFFFF', '--bar-trail': '#5D6D96', '--win': '#42DB80', '--loss': '#FF9C9B', '--draw': '#B9C1D0', '--doubt': '#FFC24D', '--acc': '#F2F5FA', '--acc-tx': '#060912' } };   /* the accent: white, Parker's pick (4 Dec 2026) over the review's cyan */
PALS.forEach(p => { const bad = Object.keys(REVIEW[p]).filter(k => (BLK[p] || {})[k] !== REVIEW[p][k]); check('T7 ' + p + ' carries the colour review\'s values', bad.length === 0, bad.join(' ')); });
check('T8 matchnight: the retired text greys and bar pair are gone from its tokens (#C9D4F0, #A9B7DD, #E1E7F7 as text; --bar-hi, --bar-lo)', !['--tx', '--tx2', '--tx3', '--num2', '--opp', '--p100', '--p700', '--you'].some(k => /^#(C9D4F0|A9B7DD|E1E7F7)$/i.test(BLK.matchnight[k] || '')) && !('--bar-hi' in BLK.matchnight) && !('--bar-lo' in BLK.matchnight));

console.log('--- C contrast in every palette');
const lin = c => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const lum = h => { const c = rgb(h).map(lin); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const SURF = ['--base', '--card', '--raised', '--top'];
const sets = { default: Object.assign({}, ROOT) }; PALS.forEach(p => { sets[p] = BLK[p] || {}; });
Object.keys(sets).forEach(p => {
  const t = sets[p], on = (fg, bg) => cr(t[fg], t[bg]);
  const worst = (fgs, bgs, min) => { const out = []; fgs.forEach(f => bgs.forEach(b => { const r = on(f, b); if (!(r >= min)) out.push(f + ' on ' + b + ' ' + r1(r)); })); return out; };
  /* a number or a figure: white, the quiet number, the light text, your figure, a link, the status colours, a draw */
  let w = worst(['--tx', '--tx2', '--num2', '--you', '--opp', '--b300', '--win', '--live', '--loss', '--doubt', '--draw'].filter(k => p !== 'default' || k !== '--draw'), SURF, 7);
  check('C1 ' + p + ': every figure colour reads 7:1 on every surface', w.length === 0, w.join('; '));
  w = worst(['--tx3'], SURF, 4.5).concat(worst(['--tx4'], ['--base', '--card', '--raised'], 4.5));
  check('C2 ' + p + ': the quiet labels read 4.5:1 (--tx3 on every surface, --tx4 up to --raised)', w.length === 0, w.join('; '));
  w = ['--win', '--live', '--loss', '--doubt', '--gold'].concat(p === 'default' ? [] : ['--draw']).filter(k => !(cr(t['--base'], t[k]) >= 7)).map(k => k + ' ' + r1(cr(t['--base'], t[k])));
  check('C3 ' + p + ': dark figures (--base) on a status fill read 7:1', w.length === 0, w.join('; '));
  w = [['--win', '--win-bg'], ['--live', '--live-bg'], ['--loss', '--loss-bg'], ['--doubt', '--doubt-bg'], ['--gold', '--gold-bg'], ['--tx', '--win-bg'], ['--tx', '--loss-bg'], ['--tx', '--doubt-bg'], ['--tx', '--gold-bg'], ['--tx', '--live-bg']].filter(x => !(on(x[0], x[1]) >= 7)).map(x => x.join(' on ') + ' ' + r1(on(x[0], x[1])));
  if (p !== 'default') check('C4 ' + p + ': a status colour and white read 7:1 on the status tints', w.length === 0, w.join('; '));
  check('C5 ' + p + ': the text on the accent reads 4.5:1', on('--acc-tx', '--acc') >= 4.5, r1(on('--acc-tx', '--acc')) + ':1');
  if (p === 'default') return;
  check('C6 ' + p + ': the accent stands 3:1 off the page, the card and the raised surface (a control)', ['--base', '--card', '--raised'].every(b => on('--acc', b) >= 3), ['--base', '--card', '--raised'].map(b => r1(on('--acc', b))).join(' '));
  /* the leader and trailer pair: the palette's own, else the you v them pair it aliases */
  const lead = /^#/.test(t['--bar-lead'] || '') ? '--bar-lead' : '--bar-you', trail = /^#/.test(t['--bar-trail'] || '') ? '--bar-trail' : '--bar-them';
  w = worst(['--bar-you', '--bar-them', lead, trail], ['--card'], 3);
  check('C7 ' + p + ': every side of a win bar stands 3:1 off the card', w.length === 0, w.join('; '));
  check('C8 ' + p + ': the two sides of a bar differ (you v them, leader v trailer) by 1.5:1 or more', cr(t['--bar-you'], t['--bar-them']) >= 1.5 && cr(t[lead], t[trail]) >= 1.5, r1(cr(t['--bar-you'], t['--bar-them'])) + ' ' + r1(cr(t[lead], t[trail])));
  check('C9 ' + p + ': the count on the active pill reads 7:1 on its badge', cr(t['--acc-ct'], t['--acc-ct-tx']) >= 7 && cr(t['--acc-ct'], t['--acc']) >= 3, r1(cr(t['--acc-ct'], t['--acc-ct-tx'])) + ' ' + r1(cr(t['--acc-ct'], t['--acc'])));
  check('C10 ' + p + ': no "you" colour: your figure is the primary text, the links too', t['--you'] === t['--tx'] && t['--b300'] === t['--tx']);
});

console.log('--- S the eight team colours of each palette');
/* the colour review's distance check (rv-pack/colour-check/cl.py): Machado 2009 full-severity matrices in linear
   sRGB, then CIEDE2000 between the simulated colours, the minimum over all 28 pairs */
const M = { deut: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
  prot: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  trit: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]] };
const unlin = c => { c = Math.max(0, Math.min(1, c)); return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; };
const hexOf = c => '#' + c.map(x => Math.max(0, Math.min(255, Math.round(x * 255))).toString(16).padStart(2, '0')).join('').toUpperCase();
const sim = (h, k) => { if (k === 'norm') return h; const v = rgb(h).map(lin), m = M[k]; return hexOf(m.map(r => unlin(r[0] * v[0] + r[1] * v[1] + r[2] * v[2]))); };
const lab = h => { const [r, g, b] = rgb(h).map(lin); const X = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047, Y = 0.2126729 * r + 0.7151522 * g + 0.0721750 * b, Z = (0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883; const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))]; };
const deg = x => x * 180 / Math.PI, rad = x => x * Math.PI / 180;
function de00(h1, h2) {
  const [L1, a1, b1] = lab(h1), [L2, a2, b2] = lab(h2);
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cb = (C1 + C2) / 2, G = 0.5 * (1 - Math.sqrt(Math.pow(Cb, 7) / (Math.pow(Cb, 7) + Math.pow(25, 7))));
  const a1p = (1 + G) * a1, a2p = (1 + G) * a2, C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
  const h1p = (deg(Math.atan2(b1, a1p)) + 360) % 360, h2p = (deg(Math.atan2(b2, a2p)) + 360) % 360;
  const dLp = L2 - L1, dCp = C2p - C1p; let dhp = 0;
  if (C1p * C2p !== 0) { dhp = h2p - h1p; if (dhp > 180) dhp -= 360; else if (dhp < -180) dhp += 360; }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(rad(dhp / 2)), Lbp = (L1 + L2) / 2, Cbp = (C1p + C2p) / 2;
  const hbp = C1p * C2p === 0 ? h1p + h2p : Math.abs(h1p - h2p) <= 180 ? (h1p + h2p) / 2 : h1p + h2p < 360 ? (h1p + h2p + 360) / 2 : (h1p + h2p - 360) / 2;
  const T = 1 - 0.17 * Math.cos(rad(hbp - 30)) + 0.24 * Math.cos(rad(2 * hbp)) + 0.32 * Math.cos(rad(3 * hbp + 6)) - 0.20 * Math.cos(rad(4 * hbp - 63));
  const dth = 30 * Math.exp(-Math.pow((hbp - 275) / 25, 2)), Rc = 2 * Math.sqrt(Math.pow(Cbp, 7) / (Math.pow(Cbp, 7) + Math.pow(25, 7)));
  const Sl = 1 + 0.015 * Math.pow(Lbp - 50, 2) / Math.sqrt(20 + Math.pow(Lbp - 50, 2)), Sc = 1 + 0.045 * Cbp, Sh = 1 + 0.015 * Cbp * T, Rt = -Math.sin(rad(2 * dth)) * Rc;
  return Math.sqrt(Math.pow(dLp / Sl, 2) + Math.pow(dCp / Sc, 2) + Math.pow(dHp / Sh, 2) + Rt * (dCp / Sc) * (dHp / Sh));
}
check('S0 the distance check reproduces the review\'s figures (red team v loss 6.8 in today\'s set)', Math.abs(de00('#FF7E77', '#FF9598') - 6.8) < 0.15, r1(de00('#FF7E77', '#FF9598')));
const minPair = (cols, k) => { let best = [1e9]; cols.forEach((a, i) => cols.forEach((b, j) => { if (j > i) { const d = de00(sim(a[1], k), sim(b[1], k)); if (d < best[0]) best = [d, a[0], b[0]]; } })); return best; };
const KEYS = Array.from(X.SLOT_KEYS), GOLD_CARD = '#E3BC55';
check('S1 eight current colours have a slot: red, orange, gold, teal, orchid, steel, magenta, brown', KEYS.slice().sort().join() === 'brown,gold,magenta,orange,orchid,red,steel,teal');
/* the review's measured minimums, a little under each: normal 21.9 / 23.3 / 23.2, deuteranopia 15.2 / 13.8 / 12.6, protanopia 16.8 / 13.9 / 14.0 */
const FLOOR = { norm: 21, deut: 12, prot: 13.5 };
PALS.forEach(p => {
  const S = X.SLOTS[p], t = sets[p], cols = KEYS.map(k => [S[k][0], S[k][1], S[k][2]]);
  check('S2 ' + p + ': eight slots, each a name, a mark and a crest fill', cols.length === 8 && cols.every(c => c[0] && hexOk(c[1]) && hexOk(c[2])) && new Set(cols.map(c => c[1])).size === 8 && new Set(cols.map(c => c[0])).size === 8);
  ['norm', 'deut', 'prot'].forEach(k => { const m = minPair(cols, k); check('S3 ' + p + ': the eight stay apart, ' + k + ' (min ΔE00 ' + FLOOR[k] + ' or more)', m[0] >= FLOOR[k], r1(m[0]) + ' ' + m[1] + '/' + m[2]); });
  const near = (hex) => cols.map(c => [de00(c[1], hex), c[0]]).sort((a, b) => a[0] - b[0])[0];
  let n = near(GOLD_CARD); check('S4 ' + p + ': no team colour sits near the gold card (ΔE00 20 or more)', n[0] >= 20, n[1] + ' ' + r1(n[0]));
  const st = ['--win', '--loss', '--doubt'].map(k => near(t[k]).concat(k)).sort((a, b) => a[0] - b[0])[0];
  check('S5 ' + p + ': no team colour sits near a status colour (ΔE00 13 or more)', st[0] >= 13, st[1] + ' v ' + st[2] + ' ' + r1(st[0]));
  /* matchnight's accent is white since Parker's pick, and its eighth team is White too: a team colour lives on a crest
     rim and a 3 px edge, never on a control, so the two never meet as the same thing; that one pair is the exception */
  n = cols.filter(c => !(p === 'matchnight' && c[0] === 'White')).map(c => [de00(c[1], t['--acc']), c[0]]).sort((a, b) => a[0] - b[0])[0];
  check('S6 ' + p + ': no team colour sits near the accent (ΔE00 14 or more' + (p === 'matchnight' ? '; the White team aside' : '') + ')', n[0] >= 14, n[1] + ' ' + r1(n[0]));
  const weak = cols.filter(c => !['--card', '--raised', '--top'].every(b => cr(c[1], t[b]) >= 3)).map(c => c[0]);
  check('S7 ' + p + ': every mark stands 3:1 off the card, the raised and the top surface', weak.length === 0, weak.join(' '));
  const fill = cols.filter(c => !(cr('#FFFFFF', c[2]) >= 7 && cr(c[1], c[2]) >= 2.9)).map(c => c[0]);
  check('S8 ' + p + ': on every crest fill the white emblem reads 7:1 and the rim stands 2.9:1 or more off it (the review\'s 3:1; Cobalt and Red measure 2.97)', fill.length === 0, fill.join(' '));
  check('S9 ' + p + ': the stand-in for a team\'s light step is the palette\'s neutral, never a tint', S.light === t['--tx2']);
});

console.log('--- R the remap');
const fakeDoc = v => ({ documentElement: { getAttribute: () => v } });
const TEAMS8 = [['A', 'steel', '#2274af'], ['B', 'red', '#ff7e77'], ['C', 'teal', '#31c3b5'], ['D', 'gold', '#cb9317'], ['E', 'orange', '#c4530d'], ['F', 'orchid', '#d179ca'], ['G', 'brown', '#b07c58'], ['H', 'magenta', '#af3b85']];
const own = list => t => { const r = list.find(x => x[0] === t); return { key: r[1], accent: r[2] }; };
P.document = undefined;
check('R1 with no document, or no attribute, no palette is on and nothing is remapped', X.current() === '' && X.remap('A', TEAMS8.map(t => t[0]), own(TEAMS8)) === null);
P.document = fakeDoc(null);
check('R2 the attribute decides: none, an unknown name, a palette', X.current() === '' && (P.document = fakeDoc('sepia'), X.current() === '') && (P.document = fakeDoc('graphite'), X.current() === 'graphite' && X.on()));
PALS.forEach(p => {
  P.document = fakeDoc(p);
  const names = TEAMS8.map(t => t[0]), got = names.map(t => X.remap(t, names, own(TEAMS8)));
  check('R3 ' + p + ': each of the eight current colours takes the review\'s slot', got.every((g, i) => g && g.accent === X.SLOTS[p][TEAMS8[i][1]][1] && g.deep === X.SLOTS[p][TEAMS8[i][1]][2] && g.light === X.SLOTS[p].light) && new Set(got.map(g => g.accent)).size === 8);
  /* a custom colour, a preset the review did not map and two teams in one colour: still eight different slots */
  const odd = TEAMS8.map(t => t.slice()); odd[0] = ['A', 'custom', '#22aa55']; odd[3] = ['D', 'sky', '#4ac9ec']; odd[4] = ['E', 'red', '#ff7e77'];
  const g2 = names.map(t => X.remap(t, names, own(odd)));
  check('R4 ' + p + ': a custom colour, an unmapped preset and a shared colour still give eight different slots', g2.every(Boolean) && new Set(g2.map(g => g.accent)).size === 8 && g2[1].accent === X.SLOTS[p].red[1]);
});
P.document = fakeDoc('royal');
const eT = { A: { ini: 'AA', col: '#111111' }, B: { ini: 'BB', col: '#222222' } }, eC = { AA: { c1: '#1', c2: '#2' }, BB: { c1: '#3', c2: '#4' } };
check('R5 applyEngine moves the engine\'s TEAMS[t].col and CREST c1, c2 onto the palette', X.applyEngine(eT, eC, ['A', 'B'], own(TEAMS8)) === true && eT.A.col === X.SLOTS.royal.steel[1] && eC.AA.c1 === X.SLOTS.royal.steel[1] && eC.AA.c2 === X.SLOTS.royal.steel[2] && eT.B.col === X.SLOTS.royal.red[1]);
P.document = fakeDoc(null);
const eT2 = { A: { ini: 'AA', col: '#111111' } };
check('R6 with no palette applyEngine changes nothing', X.applyEngine(eT2, {}, ['A'], own(TEAMS8)) === false && eT2.A.col === '#111111');
check('R7 a win bar: you against them, or bright against dim for the favourite', Array.from(X.bars(true, false)).join() === 'var(--bar-you),var(--bar-them)' && Array.from(X.bars(false, true)).join() === 'var(--bar-them),var(--bar-you)' && Array.from(X.favour(.3, .6, ...X.bars(false, false))).join() === 'var(--bar-trail),var(--bar-lead)' && Array.from(X.favour(.6, .3, ...X.bars(false, false))).join() === 'var(--bar-lead),var(--bar-trail)' && Array.from(X.favour(.3, .6, ...X.bars(true, false))).join() === 'var(--bar-you),var(--bar-them)');
const UIJS = rd('src/ui.js'), MAIN = rd('src/main.js');
check('R8 ui.js asks palette.js: teamColors remaps, a glow is nothing, a win bar takes the bar tokens, the crest is the one family', /export function teamColors\(team\) \{\s*const c = ownColors\(team\), s = Pal\.remap\(/.test(UIJS) && /export const glow = [^\n]*\n\s*if \(Pal\.on\(\)\) return '';/.test(UIJS) && /if \(Pal\.on\(\)\) \{ const me = you\(\); return Pal\.bars\(/.test(UIJS) && /if \(Pal\.on\(\)\) return Pal\.crestSVG\(/.test(UIJS));
check('R9 main.js hands palette.js to ui.js and remaps the engine\'s colours once, before the first render', /UI\.setPalette\(Pal\);/.test(MAIN) && MAIN.indexOf('UI.setPalette(Pal)') < MAIN.indexOf('\nboot();') && !/^import /m.test(UIJS) && /Pal\.applyEngine\(TEAMS, CREST, Object\.keys\(TEAMS\), UI\.ownColors\)/.test(MAIN) && MAIN.indexOf('Pal.applyEngine') < MAIN.indexOf('\nboot();'));
const SRC = []; (function walk(d) { fs.readdirSync(MW + d).forEach(f => { const p = d + '/' + f; if (fs.statSync(MW + p).isDirectory()) walk(p); else if (/\.js$/.test(f)) SRC.push(p); }); })('src');
const knows = SRC.filter(f => f !== 'src/palette.js' && /royal"|'royal'|graphite|matchnight/i.test(rd(f).replace(/\/\*[\s\S]*?\*\//g, '')));
check('R10 palette.js is the only script that names a palette', knows.length === 0, knows.join(' '));

console.log('--- K the crest family');
const RAW = '<!-- c --><circle cx="50" cy="47" r="26" fill="none" stroke="#fff" stroke-width="3" opacity=".55"/><g stroke="#fff" stroke-width="3" opacity=".55"><path d="M50 15 v9"/></g><g stroke="#BFE0FF" stroke-width="3"><path d="M1 1"/></g><path d="M2 2" fill="#3B2A05" opacity=".95"/>';
const E = X.emblem(RAW);
check('K1 the emblem: white only, one stroke weight (4.5), no ring, no crosshair, no opacity', !/circle|opacity|<!--/.test(E) && (E.match(/stroke-width="4\.5"/g) || []).length === 1 && !/stroke-width="3"/.test(E) && (E.match(/#[0-9A-Fa-f]{3,6}/g) || []).every(c => c === '#FFFFFF') && /M2 2/.test(E) && /M1 1/.test(E));
const big = X.crestSVG({ px: 64, label: 'aria-label="x"', deep: '#621D1D', accent: '#DA4E4E', emblem: E, fit: '' }), small = X.crestSVG({ px: 16, label: '', deep: '#621D1D', accent: '#DA4E4E', emblem: '', fit: '' });
const shapeOf = s => (s.match(/ d="([^"]+)"/g) || []).slice(0, 2).join();
check('K2 one design at every size: the same shape, the flat fill and the rim in the team\'s colour at 16 px and at 64 px', shapeOf(big) === shapeOf(small) && [big, small].every(s => s.includes('fill="#621D1D"') && s.includes('stroke="#DA4E4E" stroke-width="6"')));
check('K3 no gloss, no gradient, no shadow in a palette crest', [big, small].every(s => !/gradient|filter|drop-shadow|opacity/.test(s)));
check('K4 one shape for all eight (the shield; no pennant)', X.CREST_SHAPE === 'M50 4 L88 12 C90 46 84 78 50 104 C16 78 10 46 12 12 Z' && !/teamShape/.test((UIJS.match(/if \(Pal\.on\(\)\) return Pal\.crestSVG\([^\n]*/) || [''])[0]));
check('K5 no drop shadow under a crest and no glow in a palette', /html\[data-pal\] \.abar \.pt \.cr,[^{]*\{filter:none\}/.test(PAL) && /html\[data-pal\] \.glow\{display:none!important\}/.test(PAL.replace(/html\[data-pal\] [^{,]*,(?=html\[data-pal\] \.glow)/g, '')));
/* the pitch's stripes are tokens (--pitch-a, --pitch-b, 01-tokens.css; Daylight, 8 Dec 2026): read resolved */
const PALR = require('./fixtures/tokens.js').resolve(PAL, require('./fixtures/tokens.js').blocks(rd('src/css/01-tokens.css'), ':root'));
check('K6 one green pitch: My team and the manager sheet take the Matchup green', /html\[data-pal\] \.tm-pitch\{--s1:#1A4029!important;--s2:#1D472D!important/.test(PALR) && /html\[data-pal\] \.ms-pitch\{background:repeating-linear-gradient\(180deg,#1A4029 0 44px,#1D472D 44px 88px\)/.test(PALR) && /--md-pitch-a:var\(--pitch-a\); --md-pitch-b:var\(--pitch-b\)/.test(rd('src/css/20-matchday.css')));

console.log('--- W the switch');
const TPL = rd('index.template.html');
const scr = /<script>\/\* the trial palettes[\s\S]*?\*\/\s*([\s\S]*?)<\/script>/.exec(TPL);
check('W1 the switch is an inline script in the head, before the stylesheet (no flash)', !!scr && TPL.indexOf(scr[0]) < TPL.indexOf('<link rel="stylesheet" href="app.css') && TPL.indexOf(scr[0]) < TPL.indexOf('</head>'));
function run(search, store, opt = {}) {
  const attrs = {}, ls = Object.assign({}, store);
  const localStorage = opt.broken ? { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } }
    : { getItem: k => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); }, removeItem: k => { delete ls[k]; } };
  const ctx = vm.createContext({ location: { search }, localStorage, document: { documentElement: { setAttribute: (k, v) => { attrs[k] = v; } } }, decodeURIComponent, RegExp });
  let threw = false; try { vm.runInContext(scr[1], ctx); } catch (e) { threw = true; }
  return { pal: attrs['data-pal'] || '', ls, threw };
}
if (scr) {
  let r = run('', {});
  check('W2 no ?pal and nothing remembered: Matchnight, the app\'s palette, and nothing written', r.pal === 'matchnight' && !('emt-pal' in r.ls) && !r.threw);
  PALS.forEach(p => { r = run('?pal=' + p, {}); check('W3 ?pal=' + p + ' sets the attribute and remembers it in emt-pal', r.pal === p && r.ls['emt-pal'] === p); });
  r = run('', { 'emt-pal': 'graphite' }); check('W4 a remembered palette applies without the query', r.pal === 'graphite');
  r = run('?x=1&pal=Matchnight', {}); check('W5 the name is read from anywhere in the query, in any case', r.pal === 'matchnight' && r.ls['emt-pal'] === 'matchnight');
  r = run('?pal=', { 'emt-pal': 'royal' }); check('W6 ?pal= forgets the choice: back to Matchnight', r.pal === 'matchnight' && !('emt-pal' in r.ls));
  r = run('?pal=off', { 'emt-pal': 'royal' }); check('W7 ?pal=off is the old look, and remembered', r.pal === '' && r.ls['emt-pal'] === 'off');
  r = run('', { 'emt-pal': 'off' }); check('W7b a remembered off stays the old look', r.pal === '');
  r = run('?pal=sepia', { 'emt-pal': 'royal' }); check('W8 an unknown name forgets the choice too', r.pal === 'matchnight' && !('emt-pal' in r.ls));
  r = run('', { 'emt-pal': 'sepia' }); check('W9 a remembered value that is not a palette is ignored', r.pal === 'matchnight');
  r = run('?pal=royal', {}, { broken: true }); check('W10 storage that throws: the query still sets the palette and nothing throws', r.pal === 'royal' && !r.threw);
  r = run('', {}, { broken: true }); check('W11 storage that throws and no query: the default, Matchnight, nothing throws', r.pal === 'matchnight' && !r.threw);
  check('W12 the script and palette.js agree on the key and the names', X.LS_KEY === 'emt-pal' && /k='emt-pal'/.test(scr[1]) && /\^\(royal\|graphite\|matchnight\)\$/.test(scr[1]));
}
check('W13 fromQuery: a name, a clear, or no mention', X.fromQuery('?pal=graphite') === 'graphite' && X.fromQuery('?pal=') === '' && X.fromQuery('?pal=off') === '' && X.fromQuery('?a=1') === null);
const AUD = fs.readFileSync(__dirname + '/../fplgg/tools/contrast/audit.js', 'utf8'), GAL = fs.readFileSync(__dirname + '/../fplgg/tools/gallery/gallery.js', 'utf8');
check('W14 the contrast audit and the gallery take --pal <name> and set it before the page loads', [AUD, GAL].every(s => /arg\('--pal', ''\)/.test(s) && /addInitScript\(p => \{ try \{ localStorage\.setItem\('emt-pal', p\); \} catch \(e\) \{ \} \}, pal\)/.test(s)));

console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exit(fails ? 1 : 0);
