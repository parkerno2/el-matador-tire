// Wave 11b (8 Dec 2026), My team's Overview and the one fixture difficulty scheme.
//   O  Overview is your own manager sheet (Parker: "Overview, I don't feel like that's giving me a ton to work with";
//      he chose "Your own manager sheet"): To do first, before the deadline only; the manager sheet's own Season, This
//      gameweek and Top scorer boxes (exported from src/sheets/manager.js, not copied); your in-form and fading players
//      from Squad health's source; the header without the Season box's figures; no You v him box. Every number on it is
//      the one on the manager sheet a league-mate opens for you: each of the eight managers' Overview is drawn in a vm
//      where he is the viewer, his sheet in another where the next manager is, and the boxes must match to the
//      character, in four states of the week (as taken, before the deadline, live, a finished gameweek). The figures
//      are also checked against the tabs (the Standings tab's for and against, insights' Luck and all-play).
//   D  Fixture difficulty, one scheme (Parker: "Solid chips everywhere", the player sheet's look): one set of tokens
//      (02-components.css) that the player sheet's chip, My team > Fixtures, the manager sheet's grid and the Transfer
//      scout read; a grid cell keeps the club code and H or A on the solid fill; the key matches; the text reads 4.5:1
//      or better on each fill, in every palette.
// Plain Node: the engine (core.gen.js) and the real modules run in a vm on the demo's frozen tabs. No value of one
// day's snapshot is pinned: every figure is read from the tabs or the engine.   node tests/app-myteam11b.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + info : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg/tools/matchweek');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const strip = css => css.replace(/\/\*[\s\S]*?\*\//g, '');
const S = require('./fixtures/matchday-states.js');
const L = require(path.join(MW, 'tools/league.js'));
const names = require(path.join(ROOT, 'fplgg/tools/demo/names.js')), build = require(path.join(ROOT, 'fplgg/tools/demo/build-demo.js'));
const CFG = L.load(), MAP = names.mapping(Object.keys(CFG.teams).map(t => ({ Team: t, Manager: CFG.teams[t].mgr })), build.leagueInitials(CFG), build.leagueShorts(CFG), CFG.aliases);
MAP.ban = names.banMap(CFG);
const ENGINE = L.header(names.anonymiseLeague(CFG, MAP, { clean: false })) + names.substituteCode(rd('core.gen.js'), MAP);   /* today's look (the rights-clean switch off); the clean mode is tests/app-clean.js (wave 12) */
const DATA = path.join(ROOT, 'site/public/demo/data');
const TABS = S.read(DATA), TAKEN = new Date(JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8')).taken);
const fileOf = name => String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const DASH = /[\u2013\u2014]/;
/* two draws of one box differ only in the crests' gradient ids (UI.crest numbers them) */
const same = h => String(h).replace(/(id="|url\(#)([a-zA-Z]+)\d+/g, '$1$2').replace(/ data-i="\d+"/g, '');   /* data-i: the Plate's place in the render's own registry */
const text = h => String(h).replace(/<svg[^]*?<\/svg>/g, ' ').replace(/ (aria-label|title|onerror)="[^"]*"/g, '').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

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
  'data/tabs.js': { DEMO: false, PREVIEW: false, SEEN: {} }, 'usage.js': { usageHTML: () => '', usageWanted: () => false },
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
  ['ui.js', 'kit.js', 'sheets/kit.js', 'data/insights.js', 'pages/stats/board.js', 'pages/team.js', 'pages/team/overview.js', 'pages/team/squad.js', 'pages/team/bits.js', 'sheets/manager.js'].forEach(f => { M[f.replace(/\.js$/, '')] = load(f); });
  return { M, ctx, D: vm.runInContext('D', ctx), g: x => vm.runInContext(x, ctx) };
}
/* the bounded boxes of a page, by their header's title ('' for a box without one) */
function boxes(h) {
  const out = {};
  (h.match(/<section class="k-box[^"]*"[^>]*>[\s\S]*?<\/section>/g) || []).forEach(b => { const t = (/<h2 class="t-sec">([^<]*)/.exec(b) || [, ''])[1].trim(); out[t] = b; });
  return out;
}
const order = h => (h.match(/<section class="k-box[^"]*"[^>]*>(?:<header class="k-box-h"><h2 class="t-sec">([^<]*))?/g) || []).map(b => (/<h2 class="t-sec">([^<]*)/.exec(b) || [, ''])[1].trim());
const rows = b => (String(b).match(/<div class="k-row k-lane tm-hr"[\s\S]*?<\/span><\/div>/g) || []).map(same);

(async () => {
  /* ---------- O: the code ---------- */
  console.log('--- O the code');
  const OV = rd('src/pages/team/overview.js'), MG = rd('src/sheets/manager.js'), HEAD = rd('src/pages/team/head.js'), TEAMJS = rd('src/pages/team.js'), SQ = rd('src/pages/team/squad.js');
  check('O1 Overview imports the manager sheet\'s own Season, This gameweek and Top scorer boxes (exported, not copied) and draws them in that order after To do; no You v him box', /import \{ seasonBox, nextBox, topScorer \} from '\.\.\/\.\.\/sheets\/manager\.js';/.test(OV) && /export function seasonBox\(team\)/.test(MG) && /export function nextBox\(team\)/.test(MG) && /export function topScorer\(team\)/.test(MG)
    && /return todoBlock\(team\) \+ seasonBox\(team\) \+ nextBox\(team\) \+ playersBlock\(team\) \+ topScorer\(team\) \+ switchLine\(team\);/.test(OV) && !/youBox|K\.cells|ms-top|'Top scorer'|'Season'/.test(OV) && /overview: t => strip\(t\) \+ overviewPage\(t\),/.test(TEAMJS));
  check('O2 your players are Squad health\'s: the same health() rows in the same trend lanes, in Parker\'s words (In form, Fading)', /import \{ health, trendLane, NO_TREND \} from '\.\/squad\.js';/.test(OV) && /trendLane\(H\.up, 1, 'In form'\) \+ trendLane\(H\.dn, 0, 'Fading'\)/.test(OV) && /body: avail \+ \(H \? trendLane\(H\.up, 1\) \+ trendLane\(H\.dn, 0\)/.test(SQ));
  check('O3 To do before the deadline only (the week\'s one state function, as Lineup\'s), one box with the window, one top target and the link out labelled "Opens FPL Draft"', /if \(UI\.weekState\(\) !== 'pre'\) return '';/.test(OV) && /title: 'To do', count: n \|\| null, cls: 'tm-todo'/.test(OV) && /Opens FPL Draft/.test(OV) && /const C = team \? safe\(\(\) => claims\(team\), null\) : null;/.test(OV));
  check('O4 the header keeps the crest (the way to your club) and your name, without the record line or the form the Season box shows', /data-open="identity"/.test(HEAD) && !/formStrip|recordLine|contextStrip\(/.test(HEAD) && /cx-n/.test(HEAD));
  const TCSS = strip(rd('src/css/30-team.css'));
  check('O11 the sheet\'s boxes read on your Overview as on the sheet: what 22-insights.css gives them under .sheet.sk-manager (the Season rows\' white figures, the top scorer\'s 28 px figure and its grey words) the Overview gives them under .tm-overview, and nothing else', /\.tm-overview \.k-box\.hero \.k-row-f \.t-sfig\{color:var\(--tx\)\}/.test(TCSS) && /\.tm-overview \.ms-tn b\{font-family:var\(--f-num\);font-size:28px;font-weight:700;line-height:1\}/.test(TCSS) && /\.sheet\.sk-manager \.k-row-f \.t-sfig\{color:var\(--tx\)\}/.test(rd('src/css/60-sheets.css')) && !/\.tm-overview \.ms-nx \.mrw-f/.test(TCSS));
  check('O5 no em or en dash in the changed modules or this test', ![OV, MG, HEAD, TEAMJS, SQ, rd('src/pages/team/fixtures.js'), rd('src/pages/team/bits.js'), rd('src/pages/team/worth.js'), fs.readFileSync(__filename, 'utf8')].some(s => DASH.test(s)));

  /* ---------- O: every manager, four states ---------- */
  const STATES = [['as taken', { tabs: TABS, now: TAKEN }], ['before the deadline', S.pre(TABS)], ['live', S.live(TABS)], ['a finished gameweek', S.final(TABS)]];
  const teams = Object.keys((await boot({ tabs: TABS, now: TAKEN }, '')).g('TEAMS'));
  for (const [label, state] of STATES) {
    const A = {};
    for (const t of teams) A[t] = await boot(state, t);
    const anyA = A[teams[0]], D = anyA.D, wk = anyA.M.ui.weekState();
    const T = anyA.g('TEAMS'), real = teams.filter(t => T[t]);
    console.log('--- O ' + label + ': GW' + D.gw + ', the week ' + wk + ', ' + real.length + ' managers');
    const bad = { same: [], cells: [], players: [], todo: [], head: [], holes: [], you: [] };
    real.forEach((t, i) => {
      const mate = real[(i + 1) % real.length], me = A[t], them = A[mate];
      const page = me.M['pages/team'].default.render('overview', []), sheet = them.M['sheets/manager'].default.render(t);
      const P = boxes(page), Sx = boxes(sheet.slice(sheet.indexOf('data-panel="overview"'), sheet.indexOf('data-panel="squad"')));
      /* the three boxes the sheet lends, to the character */
      const nx = P['This gameweek'] ? 'This gameweek' : 'Next match';
      const at = (a, b) => { let j = 0; while (j < a.length && a[j] === b[j]) j++; return ' at "' + a.slice(Math.max(0, j - 60), j + 60) + '" v "' + b.slice(Math.max(0, j - 60), j + 60) + '"'; };
      if (!P.Season || !P[nx] || !Sx.Season || !Sx[nx]) bad.same.push(t + ': no Season or matchup box');
      ['Season', nx, 'Top scorer'].forEach(k => { if (!!P[k] !== !!Sx[k] || (P[k] && same(P[k]) !== same(Sx[k]))) bad.same.push(t + ' ' + k + (P[k] && Sx[k] ? at(same(P[k]), same(Sx[k])) : ' missing')); });
      /* the Season box's figures from the tabs: the place and W-D-L the engine's record (mpxRecord), for and against the
         Standings tab's row; Luck and all-play insights' */
      const rec = me.g('mpxRecord')(t), st = D.st.find(s => s.Team === t) || {}, LD = me.M['data/insights'].leaders();
      if (rec && rec.played) {
        const cells = [...(P.Season || '').matchAll(/<b class="t-fig( lo)?">([^<]+)<\/b><span class="t-sec">([^<]+)<\/span>/g)].map(m => m[3] + '=' + m[2]).join(',');
        const want = 'Place=' + me.g('ORD')(rec.pos) + ',W-D-L=' + rec.w + '-' + rec.d + '-' + rec.l + ',For=' + (+st['Pts For'] || 0) + ',Against=' + (+st['Pts Against'] || 0);
        const lk = LD.stats.luck && t in LD.stats.luck.v ? me.M['pages/stats/board'].STATS.luck.fmt(t) : null;
        if (cells !== want || (lk !== null && !(P.Season || '').includes('>' + lk + '</b>'))) bad.cells.push(t + ': ' + cells + ' v ' + want);
      }
      /* your players: Squad health's rows, the same order and figures, each opening his sheet */
      const sqp = boxes(me.M['pages/team'].default.render('squad', []))['Squad health'] || '', yp = P['Your players'] || '';
      const H = me.M['pages/team/squad'].health(t), ry = rows(yp);
      const lanesOk = H ? />In form<\/span>/.test(yp) && />Fading<\/span>/.test(yp) && yp.indexOf('>In form<') < yp.indexOf('>Fading<') : /once two gameweeks are played/.test(yp);
      if (!yp || !lanesOk || ry.join('|') !== rows(sqp).join('|') || ry.length !== (H ? H.up.length + H.dn.length : 0)
        || (H && H.up.concat(H.dn).some((r, j) => !ry[j].includes('data-open="player:' + r.p.Code + '"')))) bad.players.push(t + ': ' + ry.length + ' v ' + rows(sqp).length);
      /* the order: To do first before the deadline, then Season, the matchup, your players, the top scorer; no You v */
      const o = order(page), td = o.indexOf('To do');
      const wantO = ['Season', nx, 'Your players'].concat(P['Top scorer'] ? ['Top scorer'] : []);
      if (o.filter(x => x !== 'To do').join() !== wantO.join() || (td > 0) || (wk !== 'pre' && td >= 0)) bad.todo.push(t + ': ' + o.join());
      if (wk === 'pre' && td === 0 && !/<footer class="k-box-f t-meta"><a class="tm-ext t-lab" href="https:\/\/draft\.premierleague\.com\/"[^>]*>Opens FPL Draft/.test(P['To do'])) bad.todo.push(t + ': the link out');
      if (/You v |class="mvs"/.test(page)) bad.you.push(t);
      /* the header: crest, team and you; nothing the Season box says */
      const a = page.indexOf('<div class="cx tm-me">'), hd = a < 0 ? '' : page.slice(a, page.indexOf('</div>', a) + 6);
      if (!/<div class="cx tm-me">/.test(page) || /k-fs|cx-r|\d+-\d+-\d+/.test(hd) || !/ · you<\/span>/.test(hd)) bad.head.push(t);
      if (/\bNaN\b|\bundefined\b|\bnull\b/.test(text(page)) || DASH.test(text(page))) bad.holes.push(t);
    });
    check('O6 ' + label + ': every manager\'s Overview draws the Season, This gameweek and Top scorer boxes exactly as the manager sheet a league-mate opens for him', bad.same.length === 0, bad.same.join(' | '));
    check('O7 ' + label + ': the Season box\'s figures are the tabs\': place and W-D-L the engine\'s record, for and against the Standings tab\'s, Luck insights\'', bad.cells.length === 0, bad.cells.slice(0, 3).join(' | '));
    check('O8 ' + label + ': Your players is Squad health\'s two lanes (In form, Fading), the same rows and figures, each name his sheet', bad.players.length === 0, bad.players.slice(0, 3).join(' | '));
    check('O9 ' + label + ': the order is To do (before the deadline only, with its link out), Season, the matchup, Your players, Top scorer; no You v him box', bad.todo.length === 0 && bad.you.length === 0, bad.todo.concat(bad.you).slice(0, 3).join(' | '));
    check('O10 ' + label + ': the header names you and your team and repeats no figure of the Season box; nothing reads NaN, undefined or null, no em or en dash', bad.head.length === 0 && bad.holes.length === 0, bad.head.concat(bad.holes).join());
  }

  /* ---------- D: one difficulty scheme ---------- */
  console.log('--- D one difficulty scheme');
  const COMP = strip(rd('src/css/02-components.css')), SH = strip(rd('src/css/60-sheets.css')), TM = strip(rd('src/css/30-team.css')), PAL = strip(rd('src/css/03-palettes.css')), TOK = strip(rd('src/css/01-tokens.css'));
  const ALLCSS = fs.readdirSync(path.join(MW, 'src/css')).filter(f => f.endsWith('.css')).map(f => strip(rd('src/css/' + f))).join('\n');
  /* the status fills are tokens since Daylight (8 Dec 2026): the status colour and --base in the dark (01-tokens.css) */
  const SET = '.fd-e,.ps-fdr.f1,.ps-fdr.f2{--fdb:var(--win-fill);--fdt:var(--on-status)}\n.fd-n,.ps-fdr.f3{--fdb:var(--doubt-fill);--fdt:var(--on-status)}\n.fd-h,.ps-fdr.f4{--fdb:var(--loss-fill);--fdt:var(--on-status)}\n.fd-x,.ps-fdr.f5{--fdb:var(--fdr5);--fdt:var(--fdr5-tx)}';
  check('D1 one set of tokens: --fdb and --fdt are set in 02-components.css alone, the numbered chip and the grid\'s step by the same rule (1 and 2 green, 3 amber, 4 red, 5 the deeper red)', COMP.includes(SET) && /--win-fill:var\(--win\); --doubt-fill:var\(--doubt\); --loss-fill:var\(--loss\); --on-status:var\(--base\);/.test(TOK) && (ALLCSS.match(/--fdb:/g) || []).length === 4 && (ALLCSS.match(/--fdt:/g) || []).length === 4 && /:root\{--fdr5:#A3263F;--fdr5-tx:#FFFFFF\}/.test(COMP) && !/--sk-fdr5/.test(ALLCSS));
  check('D2 every surface paints from them: the player sheet\'s chip, a grid cell (My team and the manager sheet), the key; no other fill for a difficulty and no faded text on one', /\.ps-fdr\{[^}]*background:var\(--fdb\);color:var\(--fdt\)\}/.test(SH) && /\.tm-fd\[class\*=fd-\]\{background:var\(--fdb\);color:var\(--fdt\)\}/.test(TM) && !/\.ps-fdr\.f\d\{background/.test(ALLCSS) && !/\.ms-fd\b/.test(ALLCSS) && !/\.tm-fd[^{]*\{[^}]*opacity/.test(TM) && !/\.tm-leg i\[class/.test(TM) && !/color-mix\([^)]*--win[^)]*\)[^;]*;--fdt|--fdb:color-mix/.test(ALLCSS));
  /* the four places Parker named, in the code */
  const PP = rd('src/sheets/player-parity.js'), FX = rd('src/pages/team/fixtures.js'), WO = rd('src/pages/team/worth.js'), BI = rd('src/pages/team/bits.js');
  check('D3 the four places draw it: the player sheet\'s Upcoming (fdrChip), My team > Fixtures and the manager sheet\'s "Their clubs, next five" (one grid, bits.js fdGrid, with its key), the Transfer scout\'s Next 3 (the player sheet\'s fdrChip itself)', /fdrChip\(z\.n\)/.test(PP) && /return fdGrid\(gws, clubs\.map/.test(FX) && /\+ fdLegend\('Grey names are on your bench'\)/.test(FX) && /K\.box\('Their clubs, next five', fdGrid\(gws, clubs\.map\(c => \(\{ c, head: '<span class="cl">' \+ K\.cb\(c, 22\) \+ '<\/span>' \}\)\)\) \+ fdLegend\(\),/.test(MG)
    && /import \{ fdrChip \} from '\.\.\/\.\.\/sheets\/player-parity\.js';/.test(WO) && /c\.next\.map\(x => '<span class="tm-cxx">' \+ fdrChip\(x\.fdr\)/.test(WO) && !/ps-fdr f' \+ x\.fdr|FDRW\b/.test(WO) && /fs\.map\(f => oppChip\(c, f\)\)/.test(BI));

  /* contrast: each text on its fill in every palette (the tokens' own values; --fdr5 is the same in all) */
  const hex = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
  const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const lum = rgb => 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
  const ratio = (a, b) => { const x = lum(hex(a)), y = lum(hex(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const toks = block => { const o = {}; (block.match(/--[a-z0-9-]+:#[0-9A-Fa-f]{6}\b/g) || []).forEach(d => { const [k, v] = d.split(':'); o[k.slice(2)] = v; }); return o; };
  const root = toks((TOK.match(/:root\{[^}]*\}/) || [''])[0]), F5 = toks((COMP.match(/:root\{--fdr5[^}]*\}/) || [''])[0]);
  const pals = [['the default', root]].concat([...PAL.matchAll(/html\[data-pal="([a-z]+)"\]\{([^}]*)\}/g)].map(m => [m[1], Object.assign({}, root, toks(m[2]))]));
  const worst = pals.map(([n, T]) => [n, Math.min(ratio(T.base, T.win), ratio(T.base, T.doubt), ratio(T.base, T.loss), ratio(F5['fdr5-tx'], F5.fdr5))]);
  check('D4 the text reads 4.5:1 or better on every fill in every palette (dark on green, amber and red; white on the deeper red): ' + worst.map(([n, w]) => n + ' ' + w.toFixed(1)).join(', '), worst.length >= 2 && worst.every(([, w]) => w >= 4.5) && pals.some(([n]) => n === 'matchnight'));

  /* the cells and the key, drawn by the engine on the demo */
  {
    const A = await boot({ tabs: TABS, now: TAKEN }, teams[0]), B = A.M['pages/team/bits'], D = A.D, fdrOf = A.g('fdrOf'), FDRLAB = A.g('FDRLAB');
    const f = D.cf.find(x => +x.GW > D.gw), c = f.Home, n = fdrOf(c, f);
    const cell = B.fdCell(c, [f]), key = B.fdLegend();
    const step = { 1: 'e', 2: 'e', 3: 'n', 4: 'h', 5: 'x' };
    check('D5 a grid cell keeps the club code and H or A on its solid step (1 and 2 .fd-e, 3 .fd-n, 4 .fd-h, 5 .fd-x), titled with the club and the word', cell === '<span class="tm-gc"><span class="tm-fd fd-' + step[n] + '" title="' + A.g('clubName')(f.Away) + ' (H), ' + FDRLAB[n].toLowerCase() + '"><b>' + f.Away + '</b><i>H</i></span></span>' && [1, 2, 3, 4, 5].every(k => B.fdK(k) === step[k]), cell);
    check('D6 the key is the player sheet\'s numbered chips on the same fills, each step with the engine\'s word: 1 2 Easy, 3 Medium, 4 Hard, 5 Very hard', key === '<div class="tm-leg">' + [[1, 2], [3], [4], [5]].map(ns => '<span class="tm-legk">' + ns.map(k => '<i class="ps-fdr f' + k + '"><b class="n">' + k + '</b></i>').join('') + FDRLAB[ns[0]] + '</span>').join('') + '</div>' && text(key) === '1 2 Easy 3 Medium 4 Hard 5 Very hard', text(key));
    check('D7 My team > Fixtures draws the grid and its key: every cell a solid step or a blank, each a club code over H or A', (() => {
      const fxp = A.M['pages/team'].default.render('fixtures', []);
      return /<div class="tm-gbody" style="--cols:\d">/.test(fxp) && /<div class="tm-leg">[\s\S]*<span class="tm-legn">Grey names are on your bench<\/span><\/div>/.test(fxp) && (fxp.match(/<span class="tm-fd fd-[enhx]" title="[^"]+"><b>[A-Z]{3}<\/b><i>[HA]<\/i><\/span>/g) || []).length >= 5 && !/<span class="tm-fd(?! fd-[enhx]| blank)/.test(fxp);
    })());
    /* the manager sheet's grid for another manager: the same cells, cell by cell, as bits.js draws them, and the key */
    const other = teams.find(t => t !== teams[0] && A.g('squadOf')(t).length), g0 = D.dlPassed ? D.gw + 1 : D.gw;
    const cg = A.M['sheets/manager'].clubGrid(other), clubs = [...new Set(A.g('squadOf')(other).map(p => p.Club))];
    const want = clubs.every(c => [0, 1, 2, 3, 4].map(k => g0 + k).filter(g => g <= 38).every(g => same(cg).includes(same(B.fdCell(c, B.clubFx(c, g))))));
    check('D8 the manager sheet\'s "Their clubs, next five" is the same grid: each club\'s badge, then every cell as My team draws it, and the same key; no cell of its own kind', /^<section class="k-box ms-cg">/.test(cg) && want && cg.includes(B.fdLegend()) && !/ms-fd|fd-[enhx]">[A-Z]{3}<em>/.test(cg) && (cg.match(/<span class="cl">/g) || []).length === clubs.length, cg.slice(0, 300));
  }

  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); console.log('FAILED'); process.exit(1); });
