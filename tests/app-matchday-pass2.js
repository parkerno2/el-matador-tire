// Matchday's second pass (Parker, 5 Dec 2026, after the independent review graded the app B-: he chose "Live matchup"
// and "Home and Gameweek"). The rules this suite holds:
//   P  a projection never looks like a score: banked and live figures white and bold, a projection smaller, lighter and
//      --tx3 (7:1 where it sits), its label kept; in Head to head the XI's rows carry no position chip (the line's head
//      says it, the bench keeps its sub order) and, once a line is under way, its head adds the projections still to
//      come ("13 +4.3") so the rows add up;
//   H  the Matchup header: the manager on one line with no "you", a team name two lines at most, the eyebrow the
//      all-time series (after the derby's name) and never the gameweek, the draw only at 10% or more; the pinned bar
//      solid and shown only once the header has gone under it, the Head to head / Pitch switch stuck under it (wave 14:
//      the bar's box ends where the header does, so it is on once it has stuck, when the switch sticks, never over it);
//   C  the chip under a pitch card on one line and one height: no FT, the green minute while he is on, "not on" while
//      his match is on without him; the event marks on a line of their own, in every card of a row once one has any;
//   E  the clean sheet and the bonus as text marks ("CS", "B2"), never a shield or a star;
//   O  Home: the other matchups as compact rows that keep each side's five results (no position, no projected final, no
//      players to play), a derby's name only on a derby row; your card without the series; "If it ended now" a link
//      in its foot, only when it is not where you are;
//   G  Gameweek: the league players under a fixture split by manager (yours left of a rule, your opponent's right of
//      it, each group led by its crest), whatever club they play for; the players switch shows its state; next week's
//      projections quiet; a finished week without today's form.
// Plain Node: the engine (core.gen.js) and the real ui.js, kit.js, data/form.js and pages/matchday/*.js in a vm on the
// demo's frozen tabs, in the states of tests/fixtures/matchday-states.js; the CSS read as text.
//   node tests/app-matchday-pass2.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (cond || info === undefined ? '' : '  ' + info)); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg/tools/matchweek');
const S = require('./fixtures/matchday-states.js');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const strip = css => css.replace(/\/\*[\s\S]*?\*\//g, '');
const KIT = rd('src/kit.js'), PAGE = rd('src/pages/matchday.js'), MU = rd('src/pages/matchday/matchup.js'), HOME = rd('src/pages/matchday/home.js'), GW = rd('src/pages/matchday/gameweek.js');
const KCSS = strip(rd('src/css/15-kit.css')), MCSS = strip(rd('src/css/20-matchday.css')), PAL = strip(rd('src/css/03-palettes.css')), TOK = strip(rd('src/css/01-tokens.css')); const CMP = strip(rd('src/css/02-components.css'));
const L = require(path.join(MW, 'tools/league.js'));
const names = require(path.join(ROOT, 'fplgg/tools/demo/names.js')), build = require(path.join(ROOT, 'fplgg/tools/demo/build-demo.js'));
const CFG = L.load(), MAP = names.mapping(Object.keys(CFG.teams).map(t => ({ Team: t, Manager: CFG.teams[t].mgr })), build.leagueInitials(CFG), build.leagueShorts(CFG), CFG.aliases);
MAP.ban = names.banMap(CFG);
const ENGINE = L.header(names.anonymiseLeague(CFG, MAP)) + names.substituteCode(rd('core.gen.js'), MAP);
const TABS = S.read(path.join(ROOT, 'site/public/demo/data'));
const TEAM = TABS.managers.rows[0].Team;
const fileOf = n => String(n).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const rule = (css, sel) => { const i = css.indexOf(sel + '{'); return i < 0 ? '' : css.slice(i + sel.length + 1, css.indexOf('}', i)); };
const n = (h, re) => (h.match(re) || []).length;
const text = h => h.replace(/<svg[^]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

/* an ES module as a function body (as in tests/app-matchday-dedupe.js) */
function modFn(src) {
  const out = [];
  const s = src.replace(/^import \* as (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2");')
    .replace(/^import \{([^}]+)\} from '([^']+)';?/gm, (m, list, p) => 'const {' + list.replace(/(\w+) as (\w+)/g, '$1: $2') + '} = __req("' + p + '");')
    .replace(/^export (async function|function|const|let) ([\w$]+)/gm, (m, k, nm) => { out.push(nm); return k + ' ' + nm; })
    .replace(/^export default /gm, 'const __default = ');
  return '(function(__req){' + s + '\nreturn {' + out.map(nm => 'get ' + nm + '(){return ' + nm + '}').join(',') + (/const __default = /.test(s) ? (out.length ? ',' : '') + 'default: __default' : '') + '};})';
}
const FEED = {
  articles: { allArticles: () => [], isCommishTeam: () => false }, index: { buildPosts: () => [], shows: () => [], showPending: () => null, mmss: () => '', warm: () => { } },
  voices: { pic: () => '', avatar: () => '', VOICES: {} }, showsync: { showSlot: () => null, showNoteHTML: () => '' }, gwarticles: { newest: () => null, newestPreview: () => null, linesHTML: () => '', gwArticles: () => '' },   /* the Feed cut, 5 Dec 2026 */
};
async function boot(state) {
  const NOW = state.now.getTime();
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const store = { 'emt-myteam': TEAM };
  const ctx = { console: { log() { }, warn() { }, error: console.error }, Date: FD, Math, JSON, Set, Map, Object, Array, String, Number, Boolean, parseFloat, parseInt, isNaN, isFinite, Promise, setTimeout, clearTimeout, Intl, RegExp, Error, Infinity, NaN, Symbol,
    window: {}, document: { createElement: () => ({ remove() { } }), head: { appendChild() { } }, body: { getAttribute: () => 'gw' }, querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem(k, v) { store[k] = String(v); } }, navigator: {}, location: { search: '', hash: '' } };
  vm.createContext(ctx);
  vm.runInContext(ENGINE, ctx, { filename: 'core.js' });
  ctx.__tabs = nm => { const t = state.tabs[fileOf(nm)]; return Promise.resolve(t ? JSON.parse(JSON.stringify(t.rows)) : []); };
  await vm.runInContext('readTab = __tabs; loadData(true)', ctx);
  const mods = {};
  const req = p => { const b = path.basename(p, '.js'); if (/feed\//.test(p)) return FEED[b]; if (!mods[b]) throw new Error('module not loaded: ' + p); return mods[b]; };
  const load = (key, file) => { mods[key] = vm.runInContext(modFn(rd('src/' + file)), ctx, { filename: file })(req); return mods[key]; };
  load('ui', 'ui.js'); load('form', 'data/form.js'); load('kit', 'kit.js'); load('model', 'pages/matchday/model.js');
  load('matchup', 'pages/matchday/matchup.js'); load('home', 'pages/matchday/home.js'); load('gameweek', 'pages/matchday/gameweek.js'); load('past', 'pages/matchday/past.js'); load('matchday', 'pages/matchday.js');   /* past.js: wave 14 */
  return { mods, store, D: vm.runInContext('D', ctx), g: nm => vm.runInContext(nm, ctx) };
}

/* WCAG contrast */
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const tokensOf = body => { const t = {}; (body || '').split(';').forEach(d => { const m = /^\s*--([a-z0-9-]+)\s*:\s*(#[0-9A-Fa-f]{6})\s*$/.exec(d); if (m) t[m[1]] = m[2]; }); return t; };
const PALS = { default: tokensOf(rule(TOK, ':root')) };
['matchnight', 'royal', 'graphite'].forEach(p => { PALS[p] = tokensOf(rule(PAL, 'html[data-pal="' + p + '"]')); });

(async () => {
  console.log('--- P a projection is not a score (the stylesheets)');
  const px = (css, sel, prop) => { const m = new RegExp(prop + ':(\\d+)px').exec(rule(css, sel)); return m ? +m[1] : null; };
  const quiet = (sel, base) => { const r = rule(KCSS, sel); return /color:var\(--tx3\)/.test(r) && (base === null || (px(KCSS, sel, 'font-size') || 99) < base) && /font-weight:[56]00/.test(r); };
  /* the second review (5 Dec 2026): a live or final score is a figure (Barlow 700: 28 px on a row and the pinned bar, 46 on
     the scoreboard), a projection smaller and in the one grey (a small figure on a row, 17/600; a grey figure in the header) */
  const font = (sel, re) => re.test(rule(KCSS, sel));
  check('P1 a projected score on a row (the compact card too), in the header and on the pinned bar: smaller than the live score, in the one grey (--tx2); the header\'s score 52 px since design D', font('.k-mr-s b', /font:700 28px\/1 var\(--f-num\)/) && font('.k-mr-s b.pj', /font-size:17px;font-weight:600;color:var\(--tx2\)/) && font('.k-mh-s b', /font:700 52px/) && font('.k-mh-s b.pj', /font-size:28px;[^}]*color:var\(--tx2\)/) && font('.k-pin-s', /font:700 28px/) && font('.k-pin-s.pj', /font-size:17px;font-weight:600;color:var\(--tx2\)/) && font('.k-mc.cp .k-sc.pj', /font-size:17px;font-weight:600;color:var\(--tx2\)/) && !/\.k-mr\.cp \.k-mr-s b/.test(KCSS));
  check('P2 a figure in Head to head on a 28 px strut (the two sides of a row on one baseline): live and banked points 28/700 white, a projection and the bench 17/600 grey', /\.k-hh-fl\{display:block;height:28px;font:700 28px\/28px var\(--f-num\)\}/.test(KCSS) && /\.k-hh-f\{line-height:1;color:var\(--tx\);font-size:28px;font-weight:700\}/.test(KCSS) && /\.k-hh\.bn \.k-hh-f,\.k-hh-f\.pj\{font-size:17px;font-weight:600;color:var\(--tx2\)\}/.test(KCSS) && /<span class="k-hh-fl"><b class="n k-hh-f /.test(KIT));
  check('P3 the live line is one meta line: the projected final and the players to play in its own font at 600 (no figure jumps off the baseline)', /class="k-lv t-meta' \+ \(k \? ' r' : ''\) \+ '">proj <b>' \+ esc\(d\.live\.proj\[k\]\) \+ '<\/b><u>·<\/u><b>' \+ esc\(d\.live\.toPlay\[k\]\) \+ '<\/b> to play/.test(KIT) && /\.t-meta \.n,\.t-meta b,\.t-meta strong\{font-family:var\(--f-ui\);font-size:13px;font-weight:600/.test(CMP));
  check('P4 a score is drawn quiet exactly when it is a projection (numCls), the labels kept: "Projected" in the header, "proj" on a row', /const numCls = n => 'n' \+ \(n\.kind === 'proj' \? ' pj' : ''\);/.test(KIT) && /<em class="t-sec">Projected<\/em>/.test(KIT) && n(KIT, /<em class="t-sec">proj<\/em>/g) === 2 && !/ dec'/.test(KIT));
  /* where a projection sits: the page (Head to head), a card (a row), your tint (your row, Home's card, the header), the pinned bar, a pressed row */
  const MN = PALS.matchnight;
  const surf = ['base', 'card', 'mine-bg', 'bar', 'raised'];
  check('P5 Matchnight (the app\'s palette): --tx3 reads 7:1 as a figure on every surface a projection sits on', surf.every(k => MN[k] && cr(MN.tx3, MN[k]) >= 7), surf.map(k => k + ' ' + (MN[k] ? cr(MN.tx3, MN[k]).toFixed(2) : '?')).join(', '));
  check('P6 every palette: --tx3 reads 7:1 on the page itself, where the Head to head figures sit', Object.keys(PALS).every(p => cr(PALS[p].tx3, PALS[p].base) >= 7), Object.keys(PALS).map(p => p + ' ' + cr(PALS[p].tx3, PALS[p].base).toFixed(2)).join(', '));
  check('P7 the XI\'s spine is narrow (14 px, the same-match link) and the bench\'s keeps room for its order chip', /--k-hh-sp:14px;display:grid;grid-template-columns:minmax\(0,1fr\) var\(--k-hh-sp\) minmax\(0,1fr\)/.test(KCSS) && /\.k-hh\.bn\{--k-hh-sp:34px\}/.test(KCSS) && /\.k-hh\.bn\{--k-hh-sp:32px\}/.test(KCSS));
  check('P8 a line\'s head on one baseline: the projected subtotal grey before kick-off, the points so far after it (the leader white), no "+3.6" remainder (it read as arithmetic, the second review)', /\.k-hh-hf b\.pj,\.k-hh-hf b\.pj\.lead\{color:var\(--tx2\)\}/.test(KCSS) && /\.k-hh-h\{[^}]*align-items:baseline\}/.test(KCSS) && !/<em class="n">\+/.test(KIT) && !/rem:/.test(MU));

  console.log('--- H the Matchup header, the pinned bar and the switch (the code and the stylesheets)');
  check('H1 no "you" beside the manager on the Matchup page: the tint and the stripe say it; the manager a meta line under the team name with the record ("Dec · 4-0-9")', !/' · you'/.test(KIT) && /<span class="k-nm k-mh-m"><span class="t-meta">' \+ esc\(s\.mgr\) \+ '<\/span>' \+ \(recFor\(s\) \? '<u>·<\/u><span class="t-sfig">'/.test(KIT));
  check('H2 a team name two lines at most: the page steps a longer one down a pixel at a time, never below 14 px, never cut', /function fitNames\(md\)/.test(PAGE) && /px > 13; px--/.test(PAGE) && /2 \* lh \+ 1/.test(PAGE) && /fitNames\(md\);/.test(PAGE) && /document\.fonts\.ready\.then/.test(PAGE) && !/\.k-mh-t > (b|\.k-mh-n)\{[^}]*(ellipsis|line-clamp|overflow:hidden)/.test(KCSS));
  check('H2b one line or two, the name box is two lines tall (18 px at 1.15) with a one-line name centred in it, so the manager line, the form and the projection sit level on both sides (Parker, 6 Dec 2026); fitNames measures the name itself, not the box', /header\.k-mh \.k-mh-nb\{display:flex;align-items:center;min-height:41\.4px;max-width:100%\}/.test(KCSS) && /header\.k-mh \.k-mh-t\.r \.k-mh-nb\{justify-content:flex-end\}/.test(KCSS) && /header\.k-mh \.k-mh-n\{font-size:18px;line-height:1\.15\}/.test(KCSS) && /md\.querySelectorAll\('\.k-mh-t \.k-mh-n'\)/.test(PAGE));
  check('H2c a team name of two words or more takes both lines, split where they come out most even (Parker, 6 Dec 2026: "Isak" and "Newton" on the first and second line); a one-word name one line', /export function twoLines\(name\)/.test(KIT) && /<b class="k-mh-n t-lab">' \+ twoLines\(s\.full \|\| s\.name\) \+ '<\/b>/.test(KIT) && /if \(w\.length < 2\) return esc/.test(KIT));
  check('H2d both scores white live and at full time, whoever leads (Parker, 6 Dec 2026: "keep both scores light"): no lo on a score in the header, rows, pin, the matchup card or Stats week rows; in a result the losing score is regular weight (.lost), the winner\'s bold (Parker\'s change 6, 7 Dec 2026)', !/n\.kind !== 'proj' && \+n\.l < \+n\.r/.test(KIT) && /return '<span' \+ halfCls\(n, lostL\(n\), l\) \+ '>' \+ esc\(l\) \+ '<\/span><i>-<\/i><span' \+ halfCls\(n, lostR\(n\), r\) \+ '>' \+ esc\(r\) \+ '<\/span>'; \};/.test(KIT) && /const halfCls = \(n, lost, txt\) => \{ const c = \(lost \? 'lost' : ''\) \+ \(n\.kind !== 'proj' \? negCls\(txt\) : ''\);/.test(KIT) && /const lostL = n => \(n\.kind === 'final' \|\| n\.kind === 'prov'\) && val\(n\.l\) < val\(n\.r\)/.test(KIT) && /\.k-mr-s b \.lost,\.k-mh-s b \.lost,\.k-pin-s \.lost\{font-weight:400\}/.test(KCSS) && /const lost = \(x, y\) => kind === 'final' && \+x < \+y \? ' lost' : '';/.test(rd('src/matchcard.js')) && !/x\.margin [<>] 0 \? ' q'/.test(rd('src/pages/stats/views.js')));
  check('H3 the eyebrow is a derby\'s name only, never the gameweek or the series (the second review: "Ravi leads 5-4" over "16-17" read as a second score); the series lives at the foot', /d\.kicker = m\.derby \|\| '';/.test(MU) && !/seriesLine/.test(MU) && !/'GW' \+ D\.gw \+ \(m\.derby/.test(MU) && /\.k-mh-kt \.k-nw\{white-space:nowrap\}/.test(KCSS));
  check('H4 the draw has its own line only at 10% or more', /opt\.draw === false \|\| !\(d\.win\.d >= 10\)/.test(KIT));
  const pinIn = rule(KCSS, '.k-pin-in');
  check('H5 the pinned bar is solid or absent: no opacity, no fade; display none until it is on, then it slides in (not when the page is drawn again while scrolled)', /display:none/.test(pinIn) && /background:var\(--bar\)/.test(pinIn) && !/opacity|transition/.test(pinIn) && /\.k-pin\.on \.k-pin-in\{display:grid;animation:k-pin-in \.16s ease-out\}/.test(KCSS) && /\.k-pin\.on\.now \.k-pin-in\{animation:none\}/.test(KCSS) && !/\.k-pin[^{]*\{[^}]*opacity/.test(KCSS));
  /* wave 14 (the hands-on review, finding 2: the bar was drawn over the switch while the header scrolled under it): on
     once the bar's own box has stuck at the top */
  check('H6 it is on once the header has gone under it (its box stuck at the top), read on every scroll before the frame is painted (no observer that lags a frame), on a resize and when the page is drawn', /const on = pin\.getBoundingClientRect\(\)\.top <= 0\.5;/.test(PAGE) && /document\.addEventListener\('scroll', f, \{ passive: true, capture: true \}\)/.test(PAGE) && /addEventListener\('resize', f, \{ passive: true \}\)/.test(PAGE) && !/IntersectionObserver/.test(PAGE) && /pinWatch\(head, pin, md\.querySelector\('\.md-ctl'\)\)/.test(PAGE) && /if \(!head\.isConnected\) \{ unpin\(\); return; \}/.test(PAGE));
  const ctl = rule(MCSS, '.md-ctl');
  check('H7 the Head to head / Pitch switch sticks right under the bar (56 px and the notch), solid, under the bar\'s layer, with a rule while stuck', /position:sticky;top:calc\(56px \+ var\(--safe-t\)\);z-index:17/.test(ctl) && /background:var\(--base\)/.test(ctl) && /\.k-pin\{position:sticky;top:0;z-index:18;height:calc\(56px \+ var\(--safe-t\)\);margin-top:calc\(-56px - var\(--safe-t\)\);pointer-events:none\}/.test(KCSS) && /\.md-ctl\.stuck\{box-shadow:0 1px 0 var\(--top\)\}/.test(MCSS) && /ctl\.classList\.toggle\('stuck', on\)/.test(PAGE) && /height:calc\(56px \+ var\(--safe-t\)\)/.test(pinIn));
  check('H8 switching the view (or the side) while scrolled starts the new view right under the stuck switch', n(PAGE, /window\.MW\.render\(\{ keepScroll: true \}\); toViewTop\(\);/g) === 2 && /if \(scrollY > y\) scrollTo\(0, y\);/.test(PAGE));

  console.log('--- C the chip under a pitch card, E the event marks');
  const sl = rule(MCSS, '.md-sl');
  check('C1 one line, one height: 20 px, no wrap, no column; five across a tighter pill', /height:20px/.test(sl) && /white-space:nowrap/.test(sl) && !/flex-wrap|flex-direction:column/.test(sl) && !/\.md-sl\{flex-direction:column\}/.test(MCSS) && /\.md-row\.n5 \.md-sl\{max-width:calc\(100% \+ 2px\);margin:2px -1px 0;padding:0 4px;gap:2px\}/.test(MCSS));
  check('C2 the quiet h or a, "not on" and "off" on the chip read 7:1 on its fill (Matchday\'s own token)', (() => { const q = (/--md-chip-q:(#[0-9A-F]{6})/i.exec(MCSS) || [])[1]; const fill = [7, 20, 12].map((v, i) => Math.round(v * .84 + [0x1A, 0x40, 0x29][i] * .16)); const hex = '#' + fill.map(v => v.toString(16).padStart(2, '0')).join(''); return q && cr(q, hex) >= 7 && /\.md-sl i\{font-style:normal;font-weight:500;color:var\(--md-chip-q\)\}/.test(MCSS); })());
  check('C3 the event marks sit on their own 16 px line under the chip, on the chip\'s own fill', /\.md-ev\{display:flex;align-items:center;justify-content:center;height:16px;margin-top:3px\}/.test(MCSS) && /\.md-ev \.k-ev\{[^}]*background:var\(--md-chip\)\}/.test(MCSS) && /ev = cs\.some\(c => c\.marks\)/.test(MU));
  const EVSRC = KIT.slice(KIT.indexOf('const EV = {'), KIT.indexOf('export const bubble'));
  check('E1 no shield and no star: the clean sheet is "CS" (filled once kept, outlined while it holds), the bonus "B" and its points', /cs: '<span class="k-e k-et cs">CS<\/span>'/.test(EVSRC) && /hold: '<span class="k-e k-et hold">CS<\/span>'/.test(EVSRC) && /'<span class="k-e k-et b">B' \+ esc\(ev\.b\) \+ '<\/span>'/.test(EVSRC) && !/M6 \.8 10\.6|M6 \.7 7\.6/.test(EVSRC));
  check('E2 the text marks are 12 px high like the ball, 11 px figures (the readability floor), dark on a fill', /\.k-et\{display:inline-flex;align-items:center;justify-content:center;height:12px;[^}]*font:700 11px\/1 var\(--f-num\)/.test(KCSS) && /\.k-et\.cs\{background:var\(--win\);color:var\(--base\)\}/.test(KCSS) && /\.k-et\.b\{background:var\(--tx2\);color:var\(--base\)\}/.test(KCSS) && /\.k-et\.hold\{box-shadow:inset 0 0 0 1px var\(--win\);color:var\(--win\)\}/.test(KCSS) && /<svg class="k-e g" width="12" height="12"/.test(EVSRC));
  check('E3 every palette: "CS" and "B2" read 7:1 on their fills, the holding "CS" 7:1 on the page', Object.keys(PALS).every(p => { const t = PALS[p]; return cr(t.base, t.win) >= 7 && cr(t.base, t.tx2) >= 7 && cr(t.win, t.base) >= 7; }), Object.keys(PALS).map(p => p + ' ' + cr(PALS[p].base, PALS[p].win).toFixed(1) + '/' + cr(PALS[p].base, PALS[p].tx2).toFixed(1)).join(', '));

  console.log('--- O Home and G Gameweek (the code and the stylesheets)');
  check('O1 your card\'s eyebrow is the derby\'s name alone (the series moved to the Matchup header)', /kicker: hm\.derby \|\| ''/.test(HOME) && !/seriesLine/.test(HOME));
  check('O2 the compact card (design D): no position and no record in its top (unless opt.rec, the Gameweek screen\'s, wave 11), the five results a side under the names; its foot the players to play, the derby, the win chance on a 4 px bar in the two colours; Home draws it with the card\'s open state', /formStrip\(d\.L\.team, \{ pos: false \}\)/.test(KIT) && /formStrip\(d\.R\.team, \{ side: 'r', pos: false \}\)/.test(KIT) && /winBar\(d\.win, \{ mine: d\.mine \}\)/.test(KIT) && !/thin: true/.test(KIT) && /\.k-wb\{[^}]*height:6px/.test(KCSS) && /\.k-ft-w \.k-wb\{height:4px/.test(KCSS) && /nameLine\(s\.name, opt\.rec \? recFor\(s\) : ''\)/.test(KIT) && /\.k-mc\.cp \.k-mc-top\{padding:12px 14px 0\}/.test(KCSS) && /K\.matchupCard\(M\.rowData\(m\), \{ open: OPEN\.has\(m\.i\) \}\)/.test(HOME));
  check('O3 "If it ended now" under your card (design D: the card\'s foot is its table and More), a tap target beyond its text', !/\.md-you\.ft \.k-mh\{padding-bottom:34px\}/.test(MCSS) && /\.md-ien\{position:relative;/.test(MCSS) && /\.md-ien::after\{content:'';position:absolute;inset:-12px -4px -10px\}/.test(MCSS) && /if \(!r \|\| r\.pos === r\.was\) return '';/.test(HOME));
  check('G1 the owners\' band: its own surface under the fixture, yours left and your opponent\'s right of a rule, each led by the manager\'s crest (16 px), not mirrored under the clubs', /\.md-plms\{display:grid;grid-template-columns:minmax\(0,1fr\) 1px minmax\(0,1fr\);[^}]*background:var\(--bar\)/.test(MCSS) && /\.md-pld\{background:var\(--top\)\}/.test(MCSS) && !/\.md-plm\.op\{[^}]*row-reverse/.test(MCSS) && /UI\.crest\(t, 16\)/.test(GW) && /names\(me, 'me'\) \+ '<i class="md-pld" aria-hidden="true"><\/i>' \+ names\(opp, 'op'\)/.test(GW));
  check('G2 the players switch is a segmented control that shows its state; the chosen half carries no action', /function plSeg\(\)/.test(GW) && /attr: 'md-plall'/.test(GW) && /\.replace\(\/ data-md-plall="\[a-z\]\+"\(\?= aria-selected="true"\)\/, ''\)/.test(GW) && /Gameweek\.PLS\.all = a\.getAttribute\('data-md-plall'\) === 'all';/.test(PAGE) && !/Show players|Hide players/.test(GW));

  /* ---------- the screens, drawn ---------- */
  for (const st of ['pre', 'live', 'final']) {
    const state = S[st](TABS), A = await boot(state), { mods, D } = A, M = mods.model, K = mods.kit, MUm = mods.matchup;
    const i = M.youIndex(), m = M.mx(i), others = M.gwFx().map((f, k) => k).filter(k => k !== i).map(M.mx);
    console.log('--- ' + st + ': GW' + D.gw + ', ' + m.L + ' v ' + m.R + ' (' + m.ph + ')');
    MUm.ST.view = 'h2h'; MUm.ST.at = i; MUm.ST.side = 'L'; MUm.ST.open.clear();
    const h = MUm.render([String(i)]), head = (h.match(/<header class="k-mh[^]*?<\/header>/) || [''])[0], pin = (h.match(/<div class="k-pin"[^]*?<\/div><\/div>/) || [''])[0];
    const proj = m.ph === 'pre' || m.ph === 'locked';
    check(st + ' P9 the header\'s and the pinned bar\'s score: quiet as a projection ' + (proj ? '(it is one), labelled Projected' : 'only; this one is ' + (m.final ? 'final' : 'live') + ', white'), proj ? /<b class="n pj">/.test(head) && /class="n pj k-pin-s"/.test(pin) && /<em class="t-sec">Projected<\/em>/.test(head) : !/<b class="n pj">\d+<i>/.test(head) && /<b class="n k-pin-s">/.test(pin));
    const hh = h.slice(h.indexOf('class="md-hh"'), h.indexOf('<div class="md-bench"')), bench = h.slice(h.indexOf('class="md-bench"'), h.indexOf('<div class="k-sec"', h.indexOf('class="md-bench"')));
    check(st + ' P10 no position chip in the XI\'s rows; the bench keeps GK, 1, 2, 3', !/<span class="k-hh-p"><b>/.test(hh) && /<span class="k-hh-p"><b>GK<\/b>/.test(bench) && /<span class="k-hh-p"><b>1<\/b>/.test(bench));
    const all = m.tl.players.concat(m.tr.players);
    check(st + ' P11 each player\'s figure: quiet (pj) exactly while his match is still to come', all.every(x => { const b = M.bubble(x); return (b.cls === 'pj') === (!x.started || x.blank); }) && n(hh, /class="n k-hh-f pj"/g) === all.filter(x => !x.started || x.blank).length);
    /* a line's head, read back: [points or projection, rest] a side; the rows of that line */
    const LINES = [['GKP', 'Goalkeeper'], ['DEF', 'Defence'], ['MID', 'Midfield'], ['FWD', 'Forwards']];
    const segs = hh.split('<div class="k-hh-h">').slice(1);
    const seg = name => segs.find(x => x.includes('<span class="k-hh-hn t-sec">' + name + '</span>')) || '';
    /* the second review: no remainder after the points so far ("12 v 5"); live, the head is the points scored, each row's projection still shows on the row */
    const headOf = name => { const hd = seg(name).slice(0, seg(name).indexOf('</div>')); return (hd.match(/<span class="k-hh-hf">[^]*?<\/span>/g) || []).map(x => ({ v: (/<b class="t-sfig[^"]*">([^<]*)<\/b>/.exec(x) || [])[1], rest: '', pj: /<b class="t-sfig pj/.test(x) })); };
    const rowsOf = (name, side) => seg(name).split('<div class="k-hh">').slice(1).map(r => { const cut = r.indexOf('<span class="k-hh-p">'); const part = side ? r.slice(cut) : r.slice(0, cut); return (/<b class="n k-hh-f (pj|lv|bk)">([^<]*)<\/b>/.exec(part) || []).slice(1); }).filter(x => x.length);
    const add = (name, k) => { const hd = headOf(name)[k], rows = rowsOf(name, k); if (!hd) return true; const sum = rows.reduce((s, [kind, v]) => s + (proj || kind !== 'pj' ? parseFloat(v) || 0 : 0), 0); return Math.abs((parseFloat(hd.v) || 0) - sum) < 0.05; };
    const multi = LINES.filter(([pos]) => Math.max(m.tl.players.filter(x => x.pos === pos).length, m.tr.players.filter(x => x.pos === pos).length) > 1);
    check(st + ' P12 each line\'s head adds up to its rows' + (proj ? ' (the projections, grey)' : ': the points so far (the projections of players still to come stay on their rows)'), multi.every(([, name]) => add(name, 0) && add(name, 1)) && multi.every(([, name]) => headOf(name).every(o => o.pj === proj)), multi.map(([, name]) => name + ' ' + headOf(name).map(o => o.v + (o.rest ? '+' + o.rest : '')).join(' v ')).join(', '));
    check(st + ' H9 the header: no "you", the eyebrow a derby\'s name only (no series, no gameweek); the series once, at the foot', !/ · you|>you</.test(head) && head.includes('<span class="k-mh-kt t-sec">') && !text(head).includes(M.seriesLine(m)) && !/GW\d+/.test(text((/<span class="k-mh-kt t-sec">[^]*?<\/span><span class="k-mh-nav">/.exec(head) || [''])[0])) && text((/<span class="k-mh-kt t-sec">([^]*?)<\/span><span class="k-mh-nav">/.exec(head) || ['', ''])[1]) === (m.derby || ''), text((/<span class="k-mh-kt t-sec">[^]*?<\/span><span class="k-mh-nav">/.exec(head) || [''])[0]));
    if (m.win) check(st + ' H10 the draw line follows the 10% rule (' + m.win.d + '%)', (m.win.d >= 10) === /class="k-mh-d t-meta">draw/.test(head));
    /* the pitch */
    MUm.ST.view = 'pitch';
    for (const side of ['L', 'R']) {
      MUm.ST.side = side;
      const p = MUm.render([String(i)]), T = side === 'L' ? m.tl : m.tr;
      const chips = T.players.map(x => ({ x, c: MUm.chip(x) }));
      const rowsHtml = p.slice(p.indexOf('class="md-half"'), p.indexOf('<div class="md-bench"')).split('<div class="md-row').slice(1);
      check(st + ' ' + side + ' C4 no chip says FT; a chip holds no event mark; a playing player\'s chip shows the minute, one not on yet "not on"', chips.every(o => !/>FT</.test(o.c.html) && !/class="k-e /.test(o.c.html)) && chips.filter(o => o.x.live && o.x.st === 'live' && o.x.mins > 0).every(o => /class="md-sl lv"/.test(o.c.html) && /<b class="n">\d+’<\/b>/.test(o.c.html)) && chips.filter(o => o.x.live && (o.x.st === 'bench' || (o.x.mins <= 0 && o.x.minute !== null))).every(o => /<i>not on<\/i>/.test(o.c.html)));
      check(st + ' ' + side + ' C5 a row with any mark gives every card the marks line; a row without none', rowsHtml.every(r => { const toks = n(r, /class="md-tk"/g), ev = n(r, /class="md-ev"/g), any = /class="k-ev"/.test(r); return any ? ev === toks : ev === 0; }) && (st !== 'pre' || !p.includes('class="md-ev"')), rowsHtml.map(r => n(r, /class="md-tk"/g) + '/' + n(r, /class="md-ev"/g)).join(' '));
    }
    MUm.ST.view = 'h2h';
    /* Home */
    const home = mods.home.render(), hero = (home.match(/<div class="k-mc hero[^]*?data-md-more[^]*?<\/button><\/div>/) || [''])[0];
    const rows = home.match(/<div class="k-mc cp[^]*?data-md-more[^]*?<\/button><\/div>/g) || [], top = r => (r.match(/<a class="k-mc-top"[^]*?<\/a>/) || [''])[0], foot = r => (r.match(/<span class="k-mc-ft">[^]*?<div class="k-xt/) || [''])[0];
    check(st + ' O4 the other matchups: compact cards, each with both sides\' five results and no position or record in its top; its foot says who is still to play while it is live; a derby name only on a derby card', rows.length === others.length && rows.every((r, k) => n(top(r), /class="k-fs( r)?" role="img"/g) === 2 && !/<b class="t-sfig">\d+(st|nd|rd|th)<\/b>/.test(top(r)) && !/\b\d+-\d+-\d+\b/.test(text(top(r))) && (others[k].ph === 'live' ? n(r, /class="k-ft-tp t-meta( r)?"><b>\d+<\/b> to play/g) === 2 : !/to play/.test(foot(r))) && (/class="k-ft-k">[^<]+</.test(r) === !!others[k].derby)), rows.length + ' rows');
    check(st + ' O5 a compact card\'s score: quiet and labelled Projected when it is a projection, white otherwise', rows.every((r, k) => (others[k].ph === 'pre' || others[k].ph === 'locked') ? /<b class="n pj k-sc">/.test(r) && /<em class="k-pjl t-sec">Projected<\/em>/.test(r) : !/<b class="n pj/.test(r)));
    /* the card itself, above its More rows: More's own Series row is there by design before the deadline and after full
       time (kit.js MORE_ORDER), and reads "Jonah leads 2-0" when you trail (the snapshot of 25 Dec 2026 was the first
       where the followed team trailed its series, which this check had read as a series line on the card) */
    const heroCard = hero.split('<div class="k-xt')[0], heroMore = hero.slice(heroCard.length);
    check(st + ' O6 your card carries no series line; the series is one of More\'s rows, off while the week is live', !/leads? \d+-\d+|Level \d+-\d+|First meeting/.test(text(heroCard)) && heroCard.length > 200 && (st === 'live' ? !/data-more="series"/.test(heroMore) : true));
    if (st === 'live') {
      /* every team followed in turn: the foot link exactly when the live table moves you */
      const res = Object.keys(A.g('TEAMS')).map(t => { A.store['emt-myteam'] = t; const yi = M.youIndex(), mm = M.mx(yi), r = M.liveTable().find(x => x.t === t), link = mods.home.ifEndedLink(mm); return { t, moved: r.pos !== r.was, link, ok: (r.pos !== r.was) === !!link && (!link || (link.includes('>' + A.g('ORD')(r.pos) + '</b>') && link.includes(r.was > r.pos ? ', up <b>' + (r.was - r.pos) + '</b>' : ', down <b>' + (r.pos - r.was) + '</b>'))) }; });
      A.store['emt-myteam'] = TEAM;
      check('live O7 "If it ended now" in your card\'s foot exactly when the live table moves you, with the place and the move (' + res.filter(o => o.moved).length + ' of ' + res.length + ' teams move)', res.every(o => o.ok) && res.some(o => o.moved) && res.some(o => !o.moved), res.filter(o => !o.ok).map(o => o.t).join(', '));
    }
    /* Gameweek */
    const gw = mods.gameweek.render([]);
    const bands = gw.match(/<div class="md-plms">[^]*?<\/span><\/div>/g) || [];
    const me = TEAM, f = M.gwFx()[i], opp = f.Home === me ? f.Away : f.Home;
    const crestOf = b => (b.match(/aria-label="([^"]+) crest"/g) || []).map(x => x.slice(12, -7));
    check(st + ' G3 every owners\' band: yours left of the rule, your opponent\'s right, each group led by its crest, whatever club the players are at', bands.length > 0 && bands.every(b => { const [l, r] = b.split('<i class="md-pld" aria-hidden="true"></i>'); return r !== undefined && crestOf(l).every(t => t === me) && crestOf(r).every(t => t === opp) && (crestOf(l).length + crestOf(r).length) >= 1 && (!crestOf(l).length || /<span class="md-plm t-meta me"><span class="cr/.test(l)) && (!crestOf(r).length || /<span class="md-plm t-meta op"><span class="cr/.test(r)); }), bands.length + ' bands');
    const seg2 = (gw.match(/<div class="k-seg md-pls"[^]*?<\/div>/) || [''])[0];
    mods.gameweek.PLS.all = true; const gwAll = mods.gameweek.render([]); mods.gameweek.PLS.all = false;
    const segAll = (gwAll.match(/<div class="k-seg md-pls"[^]*?<\/div>/) || [''])[0];
    check(st + ' G4 the switch shows its state: Matchup chosen by default, All once chosen; the one action is always the other half', /aria-selected="true" class="on">Matchup</.test(seg2) && n(seg2, /data-md-plall=/g) === 1 && /data-md-plall="all"/.test(seg2) && /aria-selected="true" class="on">All</.test(segAll) && n(segAll, /data-md-plall=/g) === 1 && /data-md-plall="mine"/.test(segAll) && !/class="md-plms"/.test(gwAll));
    const next = mods.gameweek.render([String(D.gw + 1)]), past = mods.gameweek.render([String(D.gw - 1)]);
    /* wave 11: the Gameweek screen is on the one matchup card (kit.js matchupCard, compact) */
    check(st + ' G5 next week: every score a quiet projection with its label; the week before: no form strips', n(next, /<div class="k-mc cp/g) > 0 && n(next, /<b class="n pj k-sc">/g) === n(next, /<div class="k-mc cp/g) && n(next, /<em class="k-pjl t-sec">Projected<\/em>/g) === n(next, /<div class="k-mc cp/g) && n(past, /class="k-fs( r)?" role="img"/g) === 0 && n(past, /<div class="k-mc cp/g) > 0);
  }

  /* crafted: the draw rule and the eyebrow's parts at the component */
  {
    const state = S.pre(TABS), A = await boot(state), K = A.mods.kit;
    const T = Object.keys(A.g('TEAMS')), side = t => ({ team: t, name: 'N', full: t, mgr: 'M', you: false });
    const d = w => ({ href: '#', mine: false, kicker: ['The Pier Derby', 'Sam leads 5-4'], L: side(T[0]), R: side(T[1]), num: { l: '40.1', r: '39.0', kind: 'proj' }, win: { l: 50, d: w, r: 50 - w }, live: null });
    const h9 = K.matchupHeader(d(9)), h10 = K.matchupHeader(d(10));
    check('X1 a 9% draw has no line of its own, a 10% one does', !/k-mh-d/.test(h9) && /<div class="k-mh-d t-meta">draw <b>10%<\/b><\/div>/.test(h10));
    check('X2 the eyebrow in parts (a card elsewhere may still pass two): the derby, then the second part kept on one line', h9.includes('<span class="k-mh-kt t-sec">The Pier Derby · <span class="k-nw">Sam leads 5-4</span></span>'));
    check('X3 a head on one baseline with no remainder ("Midfield 13 v 16", the leader white); a bench head with no figures', K.h2hHead('Midfield', '13', '16').includes('<span class="k-hh-hf"><b class="t-sfig">13</b></span>') && K.h2hHead('Midfield', '13', '16').includes('<span class="k-hh-hf"><b class="t-sfig lead">16</b></span>') && !/<em/.test(K.h2hHead('Midfield', '13', '16')) && !/<em|t-sfig/.test(K.h2hHead('Bench', null, null)));
    const ev = K.eventMarks({ g: 1, cs: true, b: 2 });
    check('X4 a goal, a clean sheet and two bonus points: the ball, "CS", "B2", said in words', /class="k-e g"/.test(ev) && ev.includes('<span class="k-e k-et cs">CS</span>') && ev.includes('<span class="k-e k-et b">B2</span>') && /aria-label="goal, clean sheet, 2 bonus"/.test(ev));
  }

  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); console.log('FAILED'); process.exit(1); });
