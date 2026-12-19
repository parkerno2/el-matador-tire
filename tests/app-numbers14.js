// Wave 14, numbers that read wrong (Parker's hands-on review, 8 Dec 2026, finding 6). Every figure is read back from the
// tabs, the engine or the two figures shown beside it.
//   P  the player sheet: "Per game" is his season's points over the games he played (it was over the finished
//      gameweeks: Saliba, 3 points in 1 appearance, read 0.2), on the More fold and in the ICT tab's In this league;
//      In this league gives a group under 50 places ("40th of 40", "=18th of 40" for a shared figure, 1st the best;
//      it read "Bottom 1%" for the last of 40) and a figure of zero no bar (a zero shared by 23 of 40 had a third of
//      one); a group of 50 or more keeps the share. The engine's leagueStats carries the places (pl), the same in
//      core.gen.js and src-prod/v10.js.
//   Y  My team > Your players and Squad health: the gap is taken from the two figures as shown ("8.7 lately, 3.9
//      usually" read +4.7; it is +4.8).
//   A  the stat sheet: a share's gaps are percentage points, said "points" ("34 points behind CJ", never "34%"), and
//      "1 point" alone.
// Plain Node: the engine (core.gen.js) and the real modules run in a vm on the demo's frozen tabs, as taken and in the
// states of tests/fixtures/matchday-states.js. No value of one day's snapshot is pinned.   node tests/app-numbers14.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + info : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg/tools/matchweek');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const S = require('./fixtures/matchday-states.js');
const L = require(path.join(MW, 'tools/league.js'));
const names = require(path.join(ROOT, 'fplgg/tools/demo/names.js')), build = require(path.join(ROOT, 'fplgg/tools/demo/build-demo.js'));
const CFG = L.load(), MAP = names.mapping(Object.keys(CFG.teams).map(t => ({ Team: t, Manager: CFG.teams[t].mgr })), build.leagueInitials(CFG), build.leagueShorts(CFG), CFG.aliases);
MAP.ban = names.banMap(CFG);
const ENGINE = L.header(names.anonymiseLeague(CFG, MAP, { clean: false })) + names.substituteCode(rd('core.gen.js'), MAP);
const DATA = path.join(ROOT, 'site/public/demo/data');
const TABS = S.read(DATA), TAKEN = new Date(JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8')).taken);
const fileOf = name => String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const DASH = /[\u2013\u2014]/;
const text = h => String(h).replace(/<svg[^]*?<\/svg>/g, ' ').replace(/ (aria-label|title|onerror)="[^"]*"/g, '').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const r1 = v => Math.round(v * 10) / 10;
/* a place read back from the group's figures: 1 plus those above him, how many share his figure, of the group */
const want = (v, a) => ({ at: 1 + a.filter(x => x > v).length, tie: a.filter(x => x === v).length, of: a.length });
const ORD = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
/* a top-level function by name, braces matched */
function lift(src, name) {
  const i = src.search(new RegExp('^function ' + name + '\\(', 'm')); if (i < 0) throw new Error('no ' + name);
  let depth = 0, j = src.indexOf('{', i);
  for (; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}') { depth--; if (!depth) break; } }
  return src.slice(i, j + 1) + '\n';
}

/* an ES module as a function body: imports become lookups by resolved path, exports a returned object */
function modFn(src) {
  const out = [];
  const s = src.replace(/^import \* as (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2");')
    .replace(/^import \{([^}]+)\} from '([^']+)';?/gm, (m, list, p) => 'const {' + list.replace(/(\w+) as (\w+)/g, '$1: $2') + '} = __req("' + p + '");')
    .replace(/^export (async function|function|const|let) ([\w$]+)/gm, (m, k, nm) => { out.push(nm); return k + ' ' + nm; })
    .replace(/^export default /gm, 'const __default = ');
  return '(function(__req){' + s + '\nreturn {' + out.map(nm => 'get ' + nm + '(){return ' + nm + '}').join(',') + (/const __default = /.test(s) ? (out.length ? ',' : '') + 'default: __default' : '') + '};})';
}
const STUB = {
  'feed/index.js': { jiveTodo: () => [], jiveCall: () => null, buildPosts: () => [], shows: () => [], showPending: () => null, mmss: () => '', warm: () => { } },
  'feed/render.js': { mediaHTML: () => '' }, 'feed/articles.js': { allArticles: () => [], isCommishTeam: () => false }, 'feed/voices.js': { pic: () => '', avatar: () => '', VOICES: {} },
  'feed/showsync.js': { showSlot: () => null, showNoteHTML: () => '' }, 'feed/gwarticles.js': { newest: () => null, newestPreview: () => null, linesHTML: () => '', gwArticles: () => '' },
  'data/tabs.js': { DEMO: false, PREVIEW: false, SEEN: {}, HOUSE: true }, 'usage.js': { usageHTML: () => '', usageWanted: () => false },
};
/* the app as one manager sees it: the engine loaded on the state's tabs at its clock, the modules on top */
async function boot(state, me) {
  const NOW = state.now.getTime();
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const store = { 'emt-myteam': me };
  const ctx = { console: { log() { }, warn() { }, error: console.error }, Date: FD, Math, JSON, Set, Map, Object, Array, String, Number, Boolean, parseFloat, parseInt, isNaN, isFinite, Promise, setTimeout, clearTimeout, Intl, RegExp, Error, Infinity, NaN, Symbol,
    window: {}, document: { createElement: () => ({ remove() { } }), head: { appendChild() { } }, body: { getAttribute: () => 'gw', dataset: {}, insertAdjacentHTML() { } }, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener() { } },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem(k, v) { store[k] = String(v); }, removeItem(k) { delete store[k]; } }, navigator: {}, location: { search: '', hash: '' } };
  vm.createContext(ctx);
  vm.runInContext(ENGINE, ctx, { filename: 'core.js' });
  ctx.__tabs = name => { const t = state.tabs[fileOf(name)]; return Promise.resolve(t ? JSON.parse(JSON.stringify(t.rows)) : []); };
  await vm.runInContext('readTab = __tabs; loadData(true)', ctx);
  const mods = {};
  const load = file => {
    if (STUB[file]) return STUB[file];
    if (mods[file]) return mods[file];
    const dir = path.posix.dirname(file);
    mods[file] = vm.runInContext(modFn(rd('src/' + file)), ctx, { filename: file })(p => load(path.posix.normalize(path.posix.join(dir, p))));
    return mods[file];
  };
  const M = {};
  ['ui.js', 'kit.js', 'sheets/kit.js', 'sheets/player.js', 'data/insights.js', 'pages/stats/board.js', 'pages/stats/views.js', 'pages/team.js', 'pages/team/squad.js', 'pages/team/overview.js'].forEach(f => { M[f.replace(/\.js$/, '')] = load(f); });
  return { M, ctx, D: vm.runInContext('D', ctx), g: x => vm.runInContext(x, ctx) };
}

(async () => {
  const PLAYER = rd('src/sheets/player.js'), SQ = rd('src/pages/team/squad.js'), BOARD = rd('src/pages/stats/board.js'), CORE = rd('core.gen.js'), V10 = rd('src-prod/v10.js');

  /* ---------- the code ---------- */
  console.log('--- C the code');
  check('C1 the engine\'s leagueStats is the same in core.gen.js and src-prod/v10.js, and carries his places (pl: at, tie, of) for points, Team of the Week and Impact beside the percentiles',
    lift(CORE, 'leagueStats') === lift(V10, 'leagueStats') && /const place=\(v,a\)=>\(\{at:1\+a\.filter\(x=>x>v\)\.length,tie:a\.filter\(x=>x===v\)\.length,of:a\.length\}\);/.test(CORE) && /pl:\{pts:place\(me\.pts,all\.map\(a=>a\.pts\)\),totw:place\(me\.totw,all\.map\(a=>a\.totw\)\),imp:place\(mi,ia\)\}/.test(CORE));
  check('C2 the player sheet divides by his games, never the finished gameweeks: no plrAvg left; the More fold\'s Per game is the Season card\'s points over its apps', !/plrAvg/.test(PLAYER) && /row\('Per game', S\.ap \? K\.f1\(seasonTot\(x\.p\) \/ S\.ap\) : null\)/.test(PLAYER) && /export const perGame = \(p, games\) => \{ const n = games\[String\(p\.Code\)\] \|\| 0; return n \? seasonTot\(p\) \/ n : null; \};/.test(PLAYER));
  check('C3 In this league: places under 50 ("=" for a shared figure, as the ICT tab\'s places), the share from 50, no bar for a figure of zero or less', /export const PLACE_UNDER = 50;/.test(PLAYER) && /export const placeW = pl => \(pl\.tie > 1 \? '=' : ''\) \+ K\.ord\(pl\.at\) \+ ' of ' \+ pl\.of;/.test(PLAYER) && /\(v !== null && v > 0 \? '<u style="width:' \+ Math\.max\(2, pc\) \+ '%"><\/u>' : ''\)/.test(PLAYER));
  check('C4 Squad health keeps the two figures as shown and the gap between them (one source for Your players too)', /const l3 = r1\(win\.reduce\(\(s, g\) => s \+ at\(g\), 0\) \/ win\.length\);/.test(SQ) && /return \{ p, l3, avg, d: r1\(l3 - avg\) \};/.test(SQ) && /f1\(r\.avg\) \+ '<\/span> usually'/.test(SQ) && !/r\.l3 - r\.d/.test(SQ));
  check('C5 All-play\'s gaps are in points (the unit after a gap), the average\'s gap too, "1 point" alone', /ap: \{ name: 'All-play', fmt: t => pct\(val\('ap'\)\(t\)\), scale: 100, unit: ' points',/.test(BOARD) && /const av = v => \(M\.scale \? whole\(v\) : /.test(BOARD) && /u === ' points' && txt === '1' \? ' point'/.test(BOARD));
  check('C6 no em or en dash in the changed modules or this test', ![PLAYER, SQ, BOARD, lift(CORE, 'leagueStats'), fs.readFileSync(__filename, 'utf8')].some(s => DASH.test(s)));

  /* ---------- P: the player sheet on the demo ---------- */
  console.log('--- P the player sheet');
  /* the gate runs the snapshot as taken (about a minute); NUMBERS14_FULL=1 adds live, a finished gameweek and before the
     deadline (about five and a half minutes: every team booted in every state) */
  const FULL = !!process.env.NUMBERS14_FULL;
  const STATES = [['as taken', { tabs: TABS, now: TAKEN }]].concat(FULL ? [['live', S.live(TABS)], ['a finished gameweek', S.final(TABS)]] : []);
  for (const [label, state] of STATES) {
    const A = await boot(state, '');
    const D = A.D, P = A.M['sheets/player'], ls = A.g('leagueStats'), seasonTot = A.g('seasonTot'), fxStarted = A.g('fxStarted');
    /* his games, from the GW Stats rows directly: a row with minutes, up to now, his club's match this gameweek begun */
    const games = {};
    Object.keys(D.gwsByGw || {}).forEach(g => { g = +g; if (g > D.gw) return; Object.values(D.gwsByGw[g] || {}).forEach(r => { if (+r.Mins > 0 && (g < D.gw || fxStarted(r.Club))) games[String(r.Code)] = (games[String(r.Code)] || 0) + 1; }); });
    const bad = { pg: [], place: [], bar: [], more: [], engine: [] };
    const byPos = {};
    D.ro.forEach(r => { (byPos[r.Pos] = byPos[r.Pos] || []).push(r); });
    const shown = { place: 0, joint: 0, zero: 0 };
    for (const ro of D.ro) {
      const code = String(ro.Code), pool = byPos[ro.Pos], s = ls(ro);
      /* the engine's places, against the group's figures read one by one (his own first: no other player of his position
         may beat a place that says 1st) */
      const pts = pool.map(r => +r['Season pts'] || 0), mePts = +ro['Season pts'] || 0;
      if (JSON.stringify(s.pl.pts) !== JSON.stringify(want(mePts, pts))) bad.engine.push(ro.Player + ' pts ' + JSON.stringify(s.pl.pts));
      const tw = pool.map(r => ls(r).totw);
      if (JSON.stringify(s.pl.totw) !== JSON.stringify(want(s.totw, tw))) bad.engine.push(ro.Player + ' totw');
      if (s.pl.imp.of !== pool.length || s.pl.imp.at < 1 || s.pl.imp.at > pool.length) bad.engine.push(ro.Player + ' imp');
    }
    /* the ICT tab's In this league: the module's own leagueRows with the engine's figures, as ictTab calls it */
    for (const ro of D.ro) {
      const code = String(ro.Code), pool = byPos[ro.Pos], s = ls(ro), n = games[code] || 0;
      const pg = n ? r1(seasonTot(ro) / n) : null, pgs = pool.filter(r => games[String(r.Code)]).map(r => r1(seasonTot(r) / games[String(r.Code)]));
      if ((P.perGame(ro, games) === null) !== !n || (n && Math.abs(P.perGame(ro, games) - seasonTot(ro) / n) > 1e-9)) bad.pg.push(ro.Player);
      const html = P.leagueRows(s, pg, pgs), lines = html.match(/<div class="ps-lp">[\s\S]*?<\/div>/g) || [];
      if (lines.length !== 4) { bad.place.push(ro.Player + ' ' + lines.length + ' lines'); continue; }
      const parts = lines.map(l => ({ lab: /<span>([^<]*)<\/span>/.exec(l)[1], fig: /<b class="n">([^<]*)<\/b>/.exec(l)[1], em: /<em>([^<]*)<\/em>/.exec(l)[1], bar: /<u style="width:([\d.]+)%"><\/u>/.exec(l) }));
      const figs = [s.pts, pg, s.totw, s.imp], lists = [() => pool.map(r => +r['Season pts'] || 0), () => pgs, () => pool.map(r => ls(r).totw), null];
      parts.forEach((x, i) => {
        const v = figs[i];
        /* the figure as shown, and the bar: none for zero or less (or no figure), else the percentile */
        if (x.fig !== (v === null ? '-' : i === 1 ? v.toFixed(1) : String(v))) bad.place.push(ro.Player + ' ' + x.lab + ' figure ' + x.fig);
        if ((v === null || v <= 0) !== !x.bar) bad.bar.push(ro.Player + ' ' + x.lab + ' ' + v + (x.bar ? ' has a bar' : ' has none'));
        if (v !== null && v <= 0) shown.zero++;
        if (v === null) { if (x.em !== '') bad.place.push(ro.Player + ' ' + x.lab + ' says ' + x.em); return; }
        if (pool.length >= 50) { if (!/^(Top|Bottom) \d+%$/.test(x.em)) bad.place.push(ro.Player + ' ' + x.lab + ' ' + x.em); return; }
        const m = /^(=?)(\d+)(st|nd|rd|th) of (\d+)$/.exec(x.em);
        if (!m || ORD(+m[2]) !== m[2] + m[3]) { bad.place.push(ro.Player + ' ' + x.lab + ' "' + x.em + '"'); return; }
        shown.place++; if (m[1]) shown.joint++;
        /* the place read back from the group's figures (Impact: the engine's own composite, so its place is checked to
           agree with the percentile's order instead) */
        if (i < 3) {
          const a = lists[i](), w = want(v, a);
          if (+m[2] !== w.at || +m[4] !== w.of || !!m[1] !== (w.tie > 1)) bad.place.push(ro.Player + ' ' + x.lab + ' "' + x.em + '" v ' + JSON.stringify(w));
        } else {
          const ab = pool.filter(r => ls(r).imp > s.imp).length;
          if (+m[2] !== 1 + ab || +m[4] !== pool.length) bad.place.push(ro.Player + ' Impact "' + x.em + '" v ' + (1 + ab));
        }
      });
    }
    check('P1 ' + label + ': the engine\'s places for every rostered player (' + D.ro.length + '), points and Team of the Week read back from the group, Impact within the group', !bad.engine.length, bad.engine.slice(0, 4).join(' | '));
    check('P2 ' + label + ': Per game is his season\'s points over the games he played (a GW Stats row with minutes), none before his first game', !bad.pg.length, bad.pg.slice(0, 4).join(', '));
    check('P3 ' + label + ': In this league\'s four lines: the figure as shown, a place for a group under 50 ("12th of 40", "=18th of 40" when it is shared) read back from the group\'s figures (' + shown.place + ' places, ' + shown.joint + ' shared)', !bad.place.length && shown.place > 0 && shown.joint > 0, bad.place.slice(0, 4).join(' | '));
    check('P4 ' + label + ': no bar for a figure of zero or less (' + shown.zero + ' of them), a bar for every other', !bad.bar.length && shown.zero > 0, bad.bar.slice(0, 4).join(' | '));
    /* the More fold: Per game against the Season card above it */
    const mb = [];
    D.ro.forEach(ro => {
      const code = String(ro.Code), h = P.default.render(code);
      const ap = /<b class="n">(\d+)<\/b><span>apps<\/span>/.exec(h), pt = /<b class="n">(-?\d+)<\/b><span>points<\/span>/.exec(h), pgm = /<span>Per game<\/span><b class="n">([\d.-]+)<\/b>/.exec(h);
      if (!ap || !pt) return mb.push(ro.Player + ': no Season card');
      if (+ap[1] === 0) { if (pgm) mb.push(ro.Player + ': a Per game with no apps'); return; }
      if (pgm && pgm[1] !== (Math.round(+pt[1] / +ap[1] * 10) / 10).toFixed(1)) mb.push(ro.Player + ': ' + pgm[1] + ' v ' + pt[1] + ' / ' + ap[1]);
    });
    check('P5 ' + label + ': the More fold\'s Per game is the Season card\'s points over its apps, for every rostered player', !mb.length, mb.slice(0, 4).join(' | '));
  }
  /* by hand: Saliba's case and the shapes of the words */
  {
    const A = await boot({ tabs: TABS, now: TAKEN }, ''), P = A.M['sheets/player'];
    const s = { n: 40, pts: 3, totw: 0, imp: 1, pc: { pts: 1, totw: 29, imp: 1 }, pl: { pts: { at: 40, tie: 1, of: 40 }, totw: { at: 18, tie: 23, of: 40 }, imp: { at: 40, tie: 1, of: 40 } } };
    const pgs = [3].concat(Array.from({ length: 39 }, (_, i) => 3.1 + i / 10).map(r1));
    const h = text(P.leagueRows(s, 3, pgs)), H = P.leagueRows(s, 3, pgs);
    check('P6 by hand, Saliba (3 points in 1 game, last of 40 defenders, Team of the Week 0 shared by 23): "Points 3 40th of 40 Per game 3.0 40th of 40 Team of the Week 0 =18th of 40 Impact 1 40th of 40", no bar on the zero', h === 'Points 3 40th of 40 Per game 3.0 40th of 40 Team of the Week 0 =18th of 40 Impact 1 40th of 40' && (H.match(/<u style/g) || []).length === 3 && /Team of the Week<\/span><b class="n">0<\/b><i><\/i>/.test(H), h);
    const big = Object.assign({}, s, { n: 60 });
    check('P7 a group of 50 or more keeps the share (BUGS #57): Bottom 1%, Top 10% at the 90th', /<em>Bottom 1%<\/em>/.test(P.leagueRows(big, 3, pgs)) && P.shareW(90) === 'Top 10%' && P.placeW({ at: 2, tie: 2, of: 16 }) === '=2nd of 16' && P.placeW({ at: 11, tie: 1, of: 40 }) === '11th of 40');
    check('P8 no games yet: Per game is "-" with no place and no bar', /<span>Per game<\/span><b class="n">-<\/b><i><\/i><em><\/em>/.test(P.leagueRows(s, null, pgs)));
  }

  /* ---------- Y: Your players ---------- */
  console.log('--- Y your players');
  for (const [label, state] of STATES.concat(FULL ? [['before the deadline', S.pre(TABS)]] : [])) {
    const A0 = await boot(state, ''), teams = Object.keys(A0.g('TEAMS')), bad = [];
    let n = 0;
    for (const t of teams) {
      const A = await boot(state, t), H = A.M['pages/team/squad'].health(t);
      if (!H) continue;
      const page = A.M['pages/team'].default.render('overview', []);
      const rows = page.match(/<div class="k-row k-lane tm-hr"[\s\S]*?<\/b><\/span><\/div>/g) || [];
      rows.forEach(r => {
        /* a figure below zero carries the minus sign (ui.js, 19 Dec 2026): read with the app's own val() */
        const m = /<span class="n">([-\u2212]?[\d.]+)<\/span> lately, <span class="n">([-\u2212]?[\d.]+)<\/span> usually[\s\S]*?<b class="t-sfig tm-hd [^"]*">([+\u2212])([\d.]+)<\/b>/.exec(r);
        if (!m) return bad.push(t + ': ' + text(r));
        n++;
        if (/^-/.test(m[1]) || /^-/.test(m[2])) return bad.push(t + ': a hyphen for a minus sign, ' + m[1] + ' lately, ' + m[2] + ' usually');
        const NUMV = require('./fixtures/num.js').val;
        const gap = r1(NUMV(m[1]) - NUMV(m[2])), shownGap = (m[3] === '+' ? 1 : -1) * +m[4];
        if (Math.abs(gap - shownGap) > 1e-9) bad.push(t + ': ' + m[1] + ' lately, ' + m[2] + ' usually, ' + m[3] + m[4]);
      });
      /* the rows behind them: the shown figures and the gap between them, largest first in each lane */
      const all = H.up.concat(H.dn);
      if (all.some(r => r.l3 !== r1(r.l3) || r.avg !== r1(r.avg) || r.d !== r1(r.l3 - r.avg)) || H.up.some((r, i) => i && r.d > H.up[i - 1].d) || H.dn.some((r, i) => i && r.d < H.dn[i - 1].d)) bad.push(t + ': health rows');
    }
    check('Y1 ' + label + ': every Your players row\'s gap is the two figures as shown, one less the other (' + n + ' rows, all eight teams)', !bad.length && n > 0, bad.slice(0, 4).join(' | '));
  }
  {
    /* by hand: 8.7 lately and 3.9 usually is +4.8 (it read +4.7: 8.667 less 3.929 is 4.74) */
    /* one player of the team with 9, 9 and 8 in his last three gameweeks (8.667) and 55 over the season so far (3.929
       a gameweek over 14), every other player of the squad on 0 every week, so he is the only row */
    const A = await boot({ tabs: TABS, now: TAKEN }, ''), D = A.D, t = Object.keys(A.g('TEAMS'))[0], fxStarted = A.g('fxStarted');
    const squad = A.g('squadOf')(t), p = squad[0], code = String(p.Code);
    const gws = Object.keys(D.gwsByGw).map(Number).filter(g => g < D.gw || (g === D.gw && D.dlPassed)).filter(g => g < D.gw || fxStarted(p.Club)).sort((a, b) => a - b);
    const pts = gws.map((g, i) => (i >= gws.length - 3 ? [9, 9, 8][i - (gws.length - 3)] : 0));
    pts[0] = Math.max(0, Math.round(3.929 * gws.length) - 26);
    Object.keys(D.gwsByGw).forEach(g => squad.forEach(q => { const r = D.gwsByGw[g][String(q.Code)]; if (r) r.Pts = 0; }));
    gws.forEach((g, i) => { const r = D.gwsByGw[g][code] || (D.gwsByGw[g][code] = { Code: code, GW: g, Club: p.Club, Mins: 90 }); r.Pts = pts[i]; });
    const H = A.M['pages/team/squad'].health(t), r = H.up.concat(H.dn).find(x => String(x.p.Code) === code);
    const l3 = 26 / 3, avg = pts.reduce((a, b) => a + b, 0) / gws.length;
    check('Y2 by hand: ' + r1(l3).toFixed(1) + ' lately and ' + r1(avg).toFixed(1) + ' usually is ' + (r1(r1(l3) - r1(avg)) > 0 ? '+' : '') + r1(r1(l3) - r1(avg)).toFixed(1) + ', the gap of the two as shown (unrounded ' + (l3 - avg).toFixed(2) + '), the only row', !!r && H.up.length + H.dn.length === 1 && r.l3 === r1(l3) && r.avg === r1(avg) && r.d === r1(r1(l3) - r1(avg)) && r1(l3 - avg) !== r.d, JSON.stringify(r && { l3: r.l3, avg: r.avg, d: r.d, n: gws.length }));
  }

  /* ---------- A: the stat sheet's All-play ---------- */
  console.log('--- A the stat sheet');
  {
    const A0 = await boot({ tabs: TABS, now: TAKEN }, ''), teams = Object.keys(A0.g('TEAMS')), bad = [];
    for (const t of teams) {
      const A = await boot({ tabs: TABS, now: TAKEN }, t), B = A.M['pages/stats/board'], L2 = A.M['data/insights'].leaders().stats.ap;
      const line = B.gaps('ap', t), pc = x => Math.round(L2.v[x] * 100), me = pc(t), avg = Math.round(L2.avg * 100);
      if (/%/.test(line) || !/ points? (behind|ahead of) | ?Level with /.test(line + ' ') && !/^Level with /.test(line)) bad.push(t + ': ' + line);
      const m = /^(\d+) points? (behind|ahead of) /.exec(line);
      if (m) {
        const other = m[2] === 'behind' ? L2.lead[0] : L2.order.find(x => x !== t);
        if (+m[1] !== Math.abs(pc(other) - me) || (m[1] === '1') !== / point (behind|ahead)/.test(line)) bad.push(t + ': ' + line + ' v ' + pc(other) + ' and ' + me);
      }
      const a = /(\d+) points? (above|below) the average$/.exec(line);
      if (me === avg ? !/on the average$/.test(line) : (!a || +a[1] !== Math.abs(me - avg) || (a[1] === '1') !== / point (above|below)/.test(line))) bad.push(t + ': ' + line + ' (average ' + avg + '%, you ' + me + '%)');
      /* the sheet itself carries the same line */
      const sheet = A.M['pages/stats/views'].sheet('ap');
      if (!text(sheet).includes(text(line))) bad.push(t + ': the sheet does not carry its line');
    }
    check('A1 All-play for every manager: the gaps are in points, the difference of the two percentages as shown ("22 points behind Owen · 1 point below the average"), never a "%"', !bad.length, bad.slice(0, 4).join(' | '));
  }

  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
