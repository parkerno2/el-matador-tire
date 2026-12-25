// Numbers below zero (Parker, 19 Dec 2026, GW16, with a defender and a keeper of his league sent off: "Somehow we don't
// have a proper system for negative points"). Three things were wrong, and this suite holds each fix:
//   N  one home for a written number (src/ui.js): a figure below zero carries the minus sign (U+2212), never the hyphen
//      (the score's separator and the blank), a figure that rounds to nothing is "0", a written figure says it is below
//      zero itself (.neg, the one red) and is read back with val(). Ten modules wrote numbers their own way before.
//   S  a matchup still open scores what the eleven have scored, below zero or not: the engine took the larger of the
//      Sheet's figure and its own live sum, and the Sheet holds a zero until FPL writes one, so a team on -2 read 0.
//   R  a player shown a red card is off the pitch: he read "on the pitch" (a green ring, the live minute, a clean sheet in
//      hand, counted in Playing now) with a second appearance point, a clean sheet and his usual returns still projected,
//      through the whole of half time when the card came in first-half stoppage time.
// Plain Node: the whole engine (core.gen.js) and the real ui.js, kit.js, data/form.js and pages/matchday/*.js run in a
// vm on the demo's frozen tabs, put into the live state by tests/fixtures/matchday-states.js; one defender is then sent
// off by hand (nothing else is invented), and for S the rest of his eleven is set to nought. A snapshot that cannot
// carry the case (no starting defender whose match is on in the fixture's live state) skips those checks and says so.
//   node tests/app-negative.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + info : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg/tools/matchweek');
const S = require('./fixtures/matchday-states.js'), NUM = require('./fixtures/num.js');
const GL = require(path.join(ROOT, 'fplgg/tools/gallery/lib.js')), CL = require(path.join(ROOT, 'fplgg/tools/contrast/lib.js'));
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const CORE = rd('core.gen.js'), BASE = rd('src-prod/base.js'), V12 = rd('src-prod/v12.js'), UIJS = rd('src/ui.js'), KIT = rd('src/kit.js');
const L = require(path.join(MW, 'tools/league.js'));
const names = require(path.join(ROOT, 'fplgg/tools/demo/names.js')), build = require(path.join(ROOT, 'fplgg/tools/demo/build-demo.js'));
const CFG = L.load(), MAP = names.mapping(Object.keys(CFG.teams).map(t => ({ Team: t, Manager: CFG.teams[t].mgr })), build.leagueInitials(CFG), build.leagueShorts(CFG), CFG.aliases);
MAP.ban = names.banMap(CFG);
const ENGINE = L.header(names.anonymiseLeague(CFG, MAP, { clean: false })) + names.substituteCode(CORE, MAP);
const TABS = S.read(path.join(ROOT, 'site/public/demo/data'));
const fileOf = name => String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const M2 = '\u2212';   /* the minus sign */

/* an ES module as a function body: imports become lookups, exports a returned object (as tests/app-matchday-dedupe.js) */
function modFn(src) {
  const out = [];
  const s = src.replace(/^import \* as (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2");')
    .replace(/^import \{([^}]+)\} from '([^']+)';?/gm, (m, list, p) => 'const {' + list.replace(/(\w+) as (\w+)/g, '$1: $2') + '} = __req("' + p + '");')
    .replace(/^export (async function|function|const|let) ([\w$]+)/gm, (m, k, n) => { out.push(n); return k + ' ' + n; })
    .replace(/^export default /gm, 'const __default = ');
  return '(function(__req){' + s + '\nreturn {' + out.map(n => 'get ' + n + '(){return ' + n + '}').join(',') + (/const __default = /.test(s) ? (out.length ? ',' : '') + 'default: __default' : '') + '};})';
}
const FEED = {
  articles: { allArticles: () => [], isCommishTeam: () => false }, index: { buildPosts: () => [], shows: () => [], showPending: () => null, mmss: () => '', warm: () => { } },
  voices: { pic: () => '', avatar: () => '', VOICES: {} }, showsync: { showSlot: () => null, showNoteHTML: () => '' }, gwarticles: { newest: () => null, newestPreview: () => null, linesHTML: () => '', gwArticles: () => '' },
};
async function boot(state, team) {
  const NOW = state.now.getTime();
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const store = { 'emt-myteam': team };
  const ctx = { console: { log() { }, warn() { }, error: console.error }, Date: FD, Math, JSON, Set, Map, Object, Array, String, Number, Boolean, parseFloat, parseInt, isNaN, isFinite, Promise, setTimeout, clearTimeout, Intl, RegExp, Error, Infinity, NaN, Symbol,
    window: {}, document: { createElement: () => ({ remove() { } }), head: { appendChild() { } }, body: { getAttribute: () => 'gw' }, querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem(k, v) { store[k] = String(v); } }, navigator: {}, location: { search: '', hash: '' } };
  vm.createContext(ctx);
  vm.runInContext(ENGINE, ctx, { filename: 'core.js' });
  ctx.__tabs = name => { const t = state.tabs[fileOf(name)]; return Promise.resolve(t ? JSON.parse(JSON.stringify(t.rows)) : []); };
  await vm.runInContext('readTab = __tabs; loadData(true)', ctx);
  const mods = {};
  const req = p => { const b = path.basename(p, '.js'); if (/feed\//.test(p)) return FEED[b]; if (!mods[b]) throw new Error('module not loaded: ' + p); return mods[b]; };
  const load = (key, file) => { mods[key] = vm.runInContext(modFn(rd('src/' + file)), ctx, { filename: file })(req); return mods[key]; };
  load('ui', 'ui.js'); load('form', 'data/form.js'); load('kit', 'kit.js'); load('model', 'pages/matchday/model.js');
  load('matchup', 'pages/matchday/matchup.js'); load('home', 'pages/matchday/home.js'); load('gameweek', 'pages/matchday/gameweek.js'); load('past', 'pages/matchday/past.js'); load('matchday', 'pages/matchday.js');
  return { mods, ctx, D: vm.runInContext('D', ctx), g: n => vm.runInContext(n, ctx) };
}
/* every piece of text a page shows, tags and their attributes aside */
const texts = h => (String(h).replace(/<svg[^]*?<\/svg>/g, ' ').replace(/ (?:onerror|onload|style|aria-label|title|data-[a-z-]+)="[^"]*"/g, '').match(/>[^<>]+</g) || []).map(t => t.slice(1, -1).replace(/&nbsp;|&#160;/g, ' ').trim()).filter(Boolean);
const hyphened = h => texts(h).filter(t => GL.hyphenMinus(t));

(async () => {
  /* ---------- N: one home for a written number ---------- */
  console.log('--- N one home for a written number (src/ui.js)');
  check('N1 below zero: the minus sign, never the hyphen (int, f1, sgn, minus)', NUM.MINUS === M2 && NUM.int(-2) === M2 + '2' && NUM.f1(-2.46) === M2 + '2.5' && NUM.sgn(-1.14, 1) === M2 + '1.1' && NUM.sgn(-3, 0) === M2 + '3' && NUM.minus('-12') === M2 + '12' && NUM.minus(-4) === M2 + '4', [NUM.int(-2), NUM.f1(-2.46), NUM.sgn(-1.14, 1), NUM.minus('-12')].join(' '));
  check('N2 at and above zero nothing changes: "3", "4.1", "+1.2", and zero alone ("0", "0.0")', NUM.int(3) === '3' && NUM.int(0) === '0' && NUM.f1(4.06) === '4.1' && NUM.f1(0) === '0.0' && NUM.sgn(1.2, 1) === '+1.2' && NUM.sgn(0, 1) === '0.0' && NUM.sgn(0, 0) === '0' && NUM.minus('18') === '18');
  check('N3 a figure that rounds to nothing is never "-0": int(-0.4), f1(-0.04), sgn(-0.04), minus("-0.0")', NUM.int(-0.4) === '0' && NUM.f1(-0.04) === '0.0' && NUM.sgn(-0.04, 1) === '0.0' && NUM.minus('-0') === '0' && NUM.minus('-0.0') === '0.0', [NUM.int(-0.4), NUM.f1(-0.04), NUM.sgn(-0.04, 1), NUM.minus('-0.0')].join(' '));
  check('N4 the blank stays the blank, and a score or a record is nobody\'s minus', NUM.minus('-') === '-' && NUM.minus('18-0') === '18-0' && NUM.minus('4-0-11') === '4-0-11' && NUM.minus('') === '');
  check('N5 a written figure says it is below zero itself (isNeg, negCls) and is read back (val; parseFloat stops at the sign)', NUM.isNeg(NUM.int(-2)) && !NUM.isNeg('2') && !NUM.isNeg('-') && !NUM.isNeg(null) && NUM.negCls(NUM.f1(-0.5)) === ' neg' && NUM.negCls('4') === '' && NUM.negCls(NUM.f1(-0.04)) === '' && NUM.val(NUM.f1(-2.5)) === -2.5 && NUM.val('7') === 7 && isNaN(NUM.val('-')) && isNaN(parseFloat(NUM.int(-2))));
  check('N6 a value never computed still shows as itself (NaN is the gallery\'s to catch, not a quiet 0)', NUM.int(NaN) === 'NaN' && NUM.f1(NaN) === 'NaN');
  {
    /* the engine's own card writes its bubble through negTxt: the same rule, held to the app's */
    const src = (CORE.match(/^const NEGSIGN=.*$/m) || [''])[0] + '\n' + (CORE.match(/^function negTxt\(.*$/m) || [''])[0] + '\n' + (CORE.match(/^const negBub=.*$/m) || [''])[0];
    const ctx = { out: null }; vm.createContext(ctx); vm.runInContext(src + '\nout = { negTxt, negBub };', ctx);
    const samples = [-12, -4, -2, -1, -0.4, 0, 1, 2, 10, '-0.5', '-0.0', '-', '3.2', '-2.0'];
    const E = ctx.out, bad = samples.filter(v => E.negTxt(typeof v === 'number' ? Math.round(v) : v) !== NUM.minus(String(typeof v === 'number' ? Math.round(v) : v)));
    check('N7 the engine\'s card bubble (negTxt, negBub) writes a figure as the app does, in core.gen.js and src-prod/base.js alike', !!E && bad.length === 0 && E.negBub(E.negTxt(-2)) === ' neg' && E.negBub(E.negTxt(2)) === '' && ['const NEGSIGN=', 'function negTxt(', 'const negBub='].every(k => (CORE.match(new RegExp('^' + k.replace(/[()]/g, '\\$&') + '.*$', 'm')) || [''])[0] === (BASE.match(new RegExp('^' + k.replace(/[()]/g, '\\$&') + '.*$', 'm')) || ['x'])[0]) && /negTxt\(Math\.round\(num\(p\['GW pts'\]\)\)\)\+'<\/b><i>'/.test(CORE) && /negTxt\(Math\.round\(num\(p\['GW pts'\]\)\)\)\+'<\/b><i>'/.test(BASE), bad.join(','));
  }
  {
    /* nobody writes the sign for himself: the modules hand on UI's helpers under their old names */
    const files = ['kit.js', 'matchcard.js', 'sheets/kit.js', 'sheets/player.js', 'sheets/player-parity.js', 'pages/matchday/model.js', 'pages/matchday/matchup.js', 'pages/team/bits.js', 'pages/team/season.js', 'pages/team/worth.js', 'pages/league/data.js', 'pages/stats/board.js'];
    const own = files.filter(f => /\? '\+' : [a-z] < 0 \? '(?:\u2212|\\u2212)'|[a-z] < 0 \? (?:MINUS|'(?:\u2212|\\u2212)') \+ Math\.abs/.test(rd('src/' + f)));
    check('N8 one home: no module but ui.js builds a sign for itself (' + files.length + ' modules read UI.sgn, UI.f1, UI.int, UI.minus, UI.val)', own.length === 0 && /export const sgn = UI\.sgn;\nexport const f1 = UI\.f1;/.test(rd('src/sheets/kit.js')) && /export const f1 = UI\.f1;\nexport const int = UI\.int;/.test(rd('src/pages/matchday/model.js')) && /export const f1 = UI\.f1;\nexport const sgn = UI\.sgn;/.test(rd('src/pages/team/bits.js')) && /export const sgn = UI\.sgn;/.test(rd('src/pages/league/data.js')) && /export const f1 = UI\.f1;/.test(rd('src/pages/stats/board.js')) && /const sgnPts = v => UI\.sgn\(v, 0\);/.test(rd('src/sheets/player.js')), own.join(', '));
    check('N9 a written figure is read back with val(), never a unary plus or parseFloat: the loser of a result, the card\'s tone, the head of a line', /val\(n\.l\) < val\(n\.r\)/.test(KIT) && !/\+n\.l < \+n\.r/.test(KIT) && /const x = val\(a\), y = val\(b\);/.test(KIT) && /const pv = UI\.val\(b\.txt\)/.test(rd('src/pages/matchday/matchup.js')) && /const v = val\(n\.txt\);/.test(rd('src/pages/team/bits.js')));
    check('N10 no em or en dash in the new code, its styles or this test', ![UIJS.slice(UIJS.indexOf('how a number is written'), UIJS.indexOf('export const negCls') + 80), fs.readFileSync(__filename, 'utf8'), fs.readFileSync(path.join(__dirname, 'fixtures/num.js'), 'utf8')].some(s => /[\u2013\u2014]/.test(s)));
  }

  /* ---------- C: the one red ---------- */
  console.log('--- C the one red (02-components.css)');
  {
    const CSS = rd('src/css/02-components.css'), TOK = rd('src/css/01-tokens.css'), PAL = rd('src/css/03-palettes.css');
    const tok = (src, name) => (src.match(new RegExp(name + ':(#[0-9A-Fa-f]{6})')) || [])[1];
    const cr = (a, b) => CL.contrast(CL.parseColor(a), CL.parseColor(b));
    const fill = tok(CSS, '--neg-fill'), on = tok(CSS, '--neg-on');
    /* every palette block that names a loss red: the red against that block's own surfaces (a block without a surface of
       its own inherits Midnight's) */
    const blocks = (TOK + '\n' + PAL).split(/\n(?=[^\s{}/][^{}]*\{)/).map(b => ({ head: (b.match(/^[^{]*/) || [''])[0].trim().slice(0, 48), red: tok(b, '--loss'), s: ['--base', '--card', '--raised', '--mine-bg'].map(n => tok(b, n)).filter(Boolean) })).filter(b => b.red && b.s.length);
    const low = blocks.filter(b => b.s.some(s => cr(b.red, s) < 7)), light = blocks.filter(b => /^html\[data-pal\]\[data-theme="light"\]/.test(b.head));
    check('C1 text below zero wears .neg, the status red the app has for a loss (--loss, one of the type roles\' colours): 7:1 on the base, a card, a raised row and your matchup\'s tint in every palette (' + blocks.length + ' blocks)', /\.neg\{color:var\(--loss\)!important\}/.test(CSS) && blocks.length >= 4 && low.length === 0, low.map(b => b.head + ' ' + b.red + ' ' + b.s.map(s => s + ' ' + cr(b.red, s).toFixed(2)).join(' ')).join(' | '));
    check('C2 Daylight among them (its own red on its own white), and the gallery\'s roles take both reds as they are (no colour added for this)', light.length >= 1 && light.every(b => GL.ROLE_COLOURS_LIGHT.indexOf(b.red.toUpperCase()) > -1) && GL.ROLE_COLOURS.indexOf('#FF9C9B') > -1 && GL.ROLE_COLOURS.length === 6 && GL.ROLE_COLOURS_LIGHT.length === 6, JSON.stringify(light));
    check('C3 a filled chip and a Plate\'s bubble go red whole, the figure white at 7:1 (' + on + ' on ' + fill + '), live or banked, and the green LIVE ring gives way', !!fill && !!on && cr(on, fill) >= 7 && /\.pb\.neg\{background:var\(--neg-fill\)!important;color:var\(--neg-on\)!important/.test(CSS) && /\.fc \.pts\.neg\{background:var\(--neg-fill\)!important;border:1\.6px solid var\(--neg-ln\)!important/.test(CSS) && /\.fc \.pts\.neg b,\.fc \.pts\.neg i,\.fc\.mini \.pts\.neg b\{color:var\(--neg-on\)!important\}/.test(CSS), fill && on ? cr(on, fill).toFixed(2) : '');
  }

  /* ---------- the case: one defender sent off in the live state ---------- */
  const base = S.live(TABS), gw = base.gw;
  const cfLive = base.tabs['club-fixtures'].rows.filter(x => +x.GW === gw && String(x.Started) === 'TRUE' && String(x.Finished) !== 'TRUE');
  const clubs = new Set(); cfLive.forEach(x => { clubs.add(x.Home); clubs.add(x.Away); });
  const man = base.tabs.rosters.rows.find(r => r['GW XI'] === 'XI' && r.Pos === 'DEF' && clubs.has(r.Club));
  if (!man) {
    console.log('--- S, R skipped: this snapshot\'s live state has no starting defender whose match is on (nothing to send off)');
  } else {
    /* the day it happened: half time, the card shown in first-half stoppage time, so his minutes (48) are level with
       the match's (45) and the clock alone cannot tell he has gone */
    const fx = cfLive.find(x => x.Home === man.Club || x.Away === man.Club), minute = '48', clock = '45';
    /* the same state twice: with him on the pitch, and with him shown the red card */
    const withMan = (red, zeroRest) => {
      const st = { tabs: JSON.parse(JSON.stringify(base.tabs)), gw, now: base.now };
      const cols = st.tabs['gw-stats'].cols, rows = st.tabs['gw-stats'].rows;
      st.tabs['club-fixtures'].rows.forEach(x => { if (+x.GW === gw && x.Home === fx.Home && x.Away === fx.Away) x.Mins = clock; });
      let row = rows.find(r => +r.GW === gw && String(r.Code) === String(man.Code));
      if (!row) { row = {}; cols.forEach(c => { row[c] = '0'; }); rows.push(row); }
      Object.assign(row, { GW: String(gw), Code: String(man.Code), Player: man.Player, Pos: man.Pos, Club: man.Club, Owner: man.Team, Mins: minute, Starts: '1', Final: 'FALSE', G: '0', A: '0', CS: '0', GC: '0', OG: '0', YC: '0', Bonus: '0',
        RC: red ? '1' : '0', Pts: red ? '-2' : '1', Explain: 'minutes:' + minute + ':1' + (red ? ',red_cards:1:-3' : '') });
      st.tabs.rosters.rows.forEach(r => {
        if (String(r.Code) === String(man.Code)) { r['GW pts'] = red ? '-2' : '1'; r['GW mins'] = minute; }
        else if (zeroRest && r.Team === man.Team) { r['GW pts'] = '0'; }
      });
      /* nought means nought: no bonus points, and nothing for the engine's provisional bonus to hand out at full time
         either (it ranks a finished match's players by BPS; the snapshot of 25 Dec 2026 gave one of them two that way,
         which lifted the team back to nought and left the case with nothing to show) */
      if (zeroRest) rows.forEach(r => { if (+r.GW === gw && r.Owner === man.Team) { r.BPS = '-99'; if (String(r.Code) !== String(man.Code)) { r.Pts = '0'; r.Bonus = '0'; } } });
      return st;
    };
    console.log('--- R a red card (' + man.Player + ', ' + man.Club + ', sent off after ' + minute + ' minutes, the match at half time)');
    const A0 = await boot(withMan(false, false), man.Team), A1 = await boot(withMan(true, false), man.Team);
    const eng = A => A.g('D').ro.find(r => String(r.Code) === String(man.Code));
    const L0 = A0.g('hpLive')(eng(A0)), L1 = A1.g('hpLive')(eng(A1));
    check('R1 on the pitch he is live with points still to come; sent off he is off, flagged sent, with nothing more to earn (what is left is nought or a loss: goals his club concedes still count against him)', L0.state === 'live' && !L0.sent && L0.rem > 0 && L1.state === 'off' && L1.sent === true && L1.rem <= 0 && L1.rem > -1.5 && Math.abs(L1.pts - (-2 + L1.rem)) < 1e-9, JSON.stringify([L0, L1]));
    check('R2 the same branch in core.gen.js and src-prod/v12.js: the red card is read before the clock', (() => { const cut = s => { const i = s.indexOf('    if(num(row.RC)>0){'); return i < 0 ? '' : s.slice(i, s.indexOf('return;}', i) + 8); }; return !!cut(CORE) && cut(CORE) === cut(V12) && CORE.indexOf('    if(num(row.RC)>0){') < CORE.indexOf('    if(mins<=0){\n      if(m<3)') && /return \{pts:so\+rem,rem,state,sent\};/.test(CORE) && /return \{pts:so\+rem,rem,state,sent\};/.test(V12); })());
    {
      /* the kit writes whatever figure it is handed: a caller that passes a raw "-3" is drawn like every other */
      const K = A1.mods.kit, U = A1.mods.ui;
      const bub = K.bubble({ cls: 'bk', txt: '-4' }), pj = K.bubble({ cls: 'pj', txt: '-0.3' });
      const head = K.h2hHead('Defence', '-2', '6'), headPj = K.h2hHead('Defence', '-0.4', '6.1', { pj: true });
      const row = K.h2hRow({ pos: 'DEF', l: { code: '1', label: 'A Player, -1 points, BOU (H)', fig: { txt: '-1', kind: 'bk' }, card: '' }, r: null });
      const cmp = K.compareRow('Goals', -2, 3), pin = K.pinBar({ L: { team: man.Team, name: 'A' }, R: { team: man.Team, name: 'B' }, num: { l: '-3', r: '34', kind: 'final' }, mine: false });
      check('K1 the kit writes the figure it is handed (a raw "-4" from any page): the points chip red whole, a projection signed and never red, the line\'s head, the head to head figure and its spoken label, a comparison, the pinned score', /<span class="pb bk neg">\u22124<\/span>/.test(bub) && /<span class="pb pj">\u22120\.3<\/span>/.test(pj) && /<b class="t-sfig neg">\u22122<\/b>/.test(head) && /<b class="t-sfig pj">\u22120\.4<\/b>/.test(headPj)
        && /<b class="n k-hh-f bk neg">\u22121<\/b>/.test(row) && /aria-label="A Player, \u22121 points, BOU \(H\)"/.test(row) && />\u22122<\/b>/.test(cmp) && /<span class="lost neg">\u22123<\/span><i>-<\/i><span>34<\/span>/.test(pin)
        && ![bub, pj, head, headPj, row, cmp, pin].some(h => hyphened(h).length), [bub, pj, head, headPj, row.slice(0, 260), cmp.slice(0, 200), pin.slice(-260)].join('\n'));
      check('K2 a sentence with figures in it (spoken): "-2" takes the minus sign wherever it stands, a score, a record, a range and a date are left alone', U.spoken('Robinson, -2 points, LEE (A)') === 'Robinson, \u22122 points, LEE (A)' && U.spoken('-4 (-1.5), net +-3: -2') === '\u22124 (\u22121.5), net +\u22123: \u22122' && U.spoken('won 18-0, 4-0-11, GW1-15, 2026-12-19') === 'won 18-0, 4-0-11, GW1-15, 2026-12-19' && U.spoken(null) === '' && U.spoken('-') === '-' && !GL.hyphenMinus(U.spoken('Last 5: 1, 1, 7, -1, -1')));
    }
    const M0 = A0.mods.model, M1 = A1.mods.model, x0 = M0.pl(eng(A0)), x1 = M1.pl(eng(A1));
    const T0 = M0.team(man.Team), T1 = M1.team(man.Team);
    check('R3 the model: sent, off, not in Playing now (one fewer than with him on), and the team\'s projection no higher than before the card less his three points', x1.sent === true && x1.st === 'off' && !x0.sent && x0.st === 'live' && T1.playing.length === T0.playing.length - 1 && !T1.playing.some(p => p.code === x1.code) && T1.proj <= T0.proj - 3 + 1e-9, [T0.playing.length, T1.playing.length, T0.proj.toFixed(2), T1.proj.toFixed(2)].join(' '));
    const s1 = M1.statusLine(x1), e0 = M0.events(x0), e1 = M1.events(x1);
    check('R4 the line under him says so ("sent off" and his minutes, no live dot), and a clean sheet is "in hand" only for a man on the pitch (it stood beside the red card)', s1.t === 'sent off \u00b7 ' + x1.mins + '\u2019' && s1.live === false && s1.sent === true && e1.rc === 1 && e1.hold === false && e0.hold === true, JSON.stringify([s1, e0, e1]));
    const b1 = M1.bubble(x1), pn = A1.mods.ui.plateNum(eng(A1));
    check('R5 his figure: the minus sign on the card and beside it, and the bubble red whole (never the dim of a banked blank)', b1.txt === M2 + '2' && b1.cls === 'lv' && pn.txt === M2 + '2' && /<span class="pts live neg"><b>\u22122<\/b><i>LIVE<\/i><\/span>/.test(A1.mods.ui.plateBubble(pn)) && /<span class="pts neg"><b>\u22124<\/b><i>PTS<\/i><\/span>/.test(A1.mods.ui.plateBubble({ st: 'bk', txt: M2 + '4', cls: '' })) && /<span class="pts proj"><b>\u22120\.1<\/b>/.test(A1.mods.ui.plateBubble({ st: 'proj', txt: M2 + '0.1' })) && /<span class="pb bk neg">\u22124<\/span>/.test(A1.mods.kit.bubble({ cls: 'bk', txt: M2 + '4' })), JSON.stringify([b1, pn]));
    {
      const i = M1.mxOf ? M1.mxOf(man.Team) : M1.gwFx().findIndex(f => f.Home === man.Team || f.Away === man.Team), MU = A1.mods.matchup;
      const page = A1.mods.matchday.default, VIEW = MU.VIEW || {};
      const hh = (() => { try { if (MU.VIEW) MU.VIEW.view = 'h2h'; } catch (e) { } return page.render('matchup', [String(i)]); })();
      const home = page.render('home', []), week = page.render('gameweek', []);
      const row = (hh.match(new RegExp('<div class="k-hh-s[^"]*" data-open="player:' + man.Code + '"[^]*?</div>')) || [''])[0];
      check('R6 on the Matchup page his row reads the figure in the one red with the minus sign, "sent off", the red card, and no clean sheet mark', /<b class="n k-hh-f lv neg">\u22122<\/b>/.test(row) && /sent off/.test(row) && !/class="k-ld"/.test(row) && /aria-label="[^"]*red card/.test(row) && !/clean sheet/.test(row), row.replace(/<svg[^]*?<\/svg>/g, '').slice(0, 500));
      const hy = [['Home', home], ['Matchup', hh], ['Gameweek', week]].map(([n, h]) => [n, hyphened(h)]).filter(o => o[1].length);
      check('R7 no hyphen written as a minus sign anywhere on Home, the Matchup page or the Gameweek screen (the gallery\'s rule, fplgg/tools/gallery/lib.js hyphenMinus)', hy.length === 0, JSON.stringify(hy).slice(0, 300));
    }

    {
      const PS = rd('src/sheets/player.js'), SCSS = rd('src/css/60-sheets.css');
      check('R8 his sheet says "Sent off" in the status red where "On the pitch" stood: no live pulse and no live green strip (a man sent off is not live)', /\(L\.sent \? '<div class="ps-live sent"><span class="ps-sent">Sent off<\/span>' : '<div class="ps-live"><span class="live-dot"><i><\/i>'/.test(PS) && /\.ps-gw \.ps-live\.sent\{background:none\}/.test(SCSS) && /\.ps-live \.ps-sent\{font:600 13px\/1\.35 var\(--f-ui\);color:var\(--loss\)\}/.test(SCSS));
    }
    console.log('--- S a team below zero (' + man.Team + ': ' + man.Player + ' on -2, the rest of the eleven on nought, nothing from the Sheet yet)');
    const B = await boot(withMan(true, true), man.Team), MB = B.mods.model;
    const f = B.g('D').fx.find(r => +r.GW === gw && (r.Home === man.Team || r.Away === man.Team)), homeSide = f.Home === man.Team, other = homeSide ? f.Away : f.Home;
    const ms = B.g('mscore')(f), mine = homeSide ? ms.hs : ms.as2, live = B.g('liveScoreOf')(man.Team);
    check('S1 the engine: his team\'s live sum is -2, the Sheet says 0, and the open score is -2 on the scoreboard and for the analysis (it read 0)', live === -2 && +f[homeSide ? 'Home pts' : 'Away pts'] === 0 && mine === -2 && B.g('effPtsOf')(f, man.Team) === -2 && B.g('liveHas')(man.Team) === true, JSON.stringify([live, ms, f]));
    {
      const src = (CORE.match(/^function openPts\(.*$/m) || [''])[0], run = (raw, lv, has) => { const c = { liveScoreOf: () => lv, liveHas: () => has, out: null }; vm.createContext(c); vm.runInContext(src + '\nout = openPts(' + raw + ', "T");', c); return c.out; };
      check('S2 the rule (openPts, one line, the same in core.gen.js and src-prod/base.js): nothing from the Sheet and the eleven have played: the live sum, below zero or not; nobody has played: 0; once FPL has written a figure: the larger, as before', !!src && src === (BASE.match(/^function openPts\(.*$/m) || [''])[0] && run(0, -2, true) === -2 && run(0, 0, true) === 0 && run(0, 7, true) === 7 && run(0, 0, false) === 0 && run(41, 38, true) === 41 && run(41, 44, true) === 44 && run(30, 0, false) === 30, src);
      check('S3 every open score goes through it: the scoreboard (mscore), the analysis (effPtsOf), the form dots (formOf, data/form.js teamForm) and the provisional table; no Math.max beside liveScoreOf is left', ![CORE, BASE, V12, rd('src-prod/v10.js')].some(s => /Math\.max\([^)]*liveScoreOf/.test(s.replace(src, ''))) && /return openPts\(raw,team\);/.test(CORE) && /const hs=done\?hp:openPts\(hp,f\.Home\),as2=done\?ap:openPts\(ap,f\.Away\);/.test(CORE) && /hs=p\?openPts\(num\(f\['Home pts'\]\),f\.Home\)/.test(CORE) && /const hs=openPts\(num\(f\['Home pts'\]\),f\.Home\),as2=openPts\(num\(f\['Away pts'\]\),f\.Away\);/.test(CORE) && /typeof openPts === 'function' \? openPts\(raw, t\)/.test(rd('src/data/form.js')));
    }
    {
      const i = MB.gwFx().indexOf(MB.gwFx().find(r => r.Home === man.Team || r.Away === man.Team)), m = MB.mx(i), d = MB.rowData(m);
      const meL = m.L === man.Team, half = meL ? d.num.l : d.num.r, sc = meL ? m.sl : m.sr;
      const head = B.mods.kit.matchupHeader ? B.mods.kit.matchupHeader(d) : '', page = B.mods.matchday.default;
      const hh = page.render('matchup', [String(i)]), home = page.render('home', []), week = page.render('gameweek', []);
      check('S4 the Matchup page and Home show it: the score\'s half is "\u22122" in the one red, the hyphen between the halves its own mark', sc === -2 && half === M2 + '2' && /<span class="neg">\u22122<\/span>|<span class="lost neg">\u22122<\/span>/.test(hh) && /<i>-<\/i>/.test(hh) && new RegExp('>\u22122<').test(home), JSON.stringify([sc, d.num]));
      const hy = [['Home', home], ['Matchup', hh], ['Gameweek', week]].map(([n, h]) => [n, hyphened(h)]).filter(o => o[1].length);
      check('S5 and no hyphen written as a minus sign on any of the three', hy.length === 0, JSON.stringify(hy).slice(0, 300));
      const lineHead = (hh.match(/<div class="k-hh-h">[^]*?<\/div>/g) || []).find(h => /\u22122/.test(h)) || '';
      check('S6 his line\'s subtotal carries it too (the head of the line, in the one red)', /<b class="t-sfig[^"]* neg">\u22122<\/b>/.test(lineHead), lineHead.slice(0, 300));
    }
    {
      /* at full time, before FPL confirms: the table and the form count the result as scored */
      const st = withMan(true, true);
      st.tabs['club-fixtures'].rows.forEach(x => { if (+x.GW === gw) { x.Started = 'TRUE'; x.Finished = 'TRUE'; x.Mins = '90'; if (x['Home goals'] === '') { x['Home goals'] = '0'; x['Away goals'] = '0'; } } });
      st.tabs['gw-stats'].rows.forEach(r => { if (+r.GW === gw) r.Final = 'TRUE'; });
      const lastKo = st.tabs['club-fixtures'].rows.filter(x => +x.GW === gw).map(x => new Date(x['Kickoff (UTC)']).getTime()).sort((a, b) => b - a)[0];
      st.now = new Date(lastKo + 3 * 3600e3);
      const P = await boot(st, man.Team), D = P.g('D');
      const lv = P.g('liveScoreOf')(man.Team), lo = P.g('liveScoreOf')(other), form = P.g('formOf')(man.Team), tf = P.mods.form.teamForm(man.Team).slice(-1)[0];
      const want = lv > lo ? 'W' : lv < lo ? 'L' : 'D';
      check('S7 provisional full time: the form dot and teamForm score the week on the live sums (' + lv + ' v ' + lo + '), not on a 0 for the team below zero', !!D.provOver && lv < 0 && form.slice(-1) === want && !!tf && tf.prov === true && tf.me === lv && tf.op === lo && tf.res === want, JSON.stringify([D.provOver, lv, lo, form, tf]));
    }
  }

  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); console.log('FAILED'); process.exit(1); });
