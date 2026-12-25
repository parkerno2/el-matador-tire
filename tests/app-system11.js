// Wave 11, phase 1: the system every screen builds on (7 Dec 2026; the brief and the independent audit of the same day).
//   W  one function decides the week's state (UI.weekState): the pill, UI.week(), Matchday's phase() read it; every
//      matchup marked finished is FINAL even while FPL's gameweek is still open (D.provOver), never PROVISIONAL beside it
//   P  the header: the compact pill on every page but Home (the lock for the word; within 24 hours the time alone),
//      Home's full pill with the word, UI.fitBar after every draw, no shield before League, the title never shrinks
//   K  the kit: the bounded box and its zones (box, boxRow), the crest lane (tab), the one matchup card with its More
//      panel by the week's state (MORE_ORDER), Barlow for the compact card's win chance, opt.rec and opt.more
//   C  Midnight, the elevation scale and the tab hues: the tokens, the chrome they colour, no purple, no charcoal scope,
//      the theme colour and the manifest
// Plain Node: the engine (core.gen.js) and the real modules run in a vm on the demo's frozen tabs in the five states of
// tests/fixtures/matchday-states.js, with the Midnight palette on.   node tests/app-system11.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + info : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg/tools/matchweek');
const S = require('./fixtures/matchday-states.js');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '');
const L = require(path.join(MW, 'tools/league.js'));
const names = require(path.join(ROOT, 'fplgg/tools/demo/names.js')), build = require(path.join(ROOT, 'fplgg/tools/demo/build-demo.js'));
const CFG = L.load(), MAP = names.mapping(Object.keys(CFG.teams).map(t => ({ Team: t, Manager: CFG.teams[t].mgr })), build.leagueInitials(CFG), build.leagueShorts(CFG), CFG.aliases);
MAP.ban = names.banMap(CFG);
const ENGINE = L.header(names.anonymiseLeague(CFG, MAP, { clean: false })) + names.substituteCode(rd('core.gen.js'), MAP);   /* today's look (the rights-clean switch off); the clean mode is tests/app-clean.js (wave 12) */
const TABS = S.read(path.join(ROOT, 'site/public/demo/data'));
const TEAM = TABS.managers.rows[0].Team;
const fileOf = name => String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const text = h => String(h).replace(/<svg[^]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

function modFn(src) {
  const out = [];
  const s = src.replace(/^import \* as (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2");')
    .replace(/^import \{([^}]+)\} from '([^']+)';?/gm, (m, list, p) => 'const {' + list.replace(/(\w+) as (\w+)/g, '$1: $2') + '} = __req("' + p + '");')
    .replace(/^export (async function|function|const|let) ([\w$]+)/gm, (m, k, nm) => { out.push(nm); return k + ' ' + nm; })
    .replace(/^export default /gm, 'const __default = ');
  return '(function(__req){' + s + '\nreturn {' + out.map(nm => 'get ' + nm + '(){return ' + nm + '}').join(',') + (/const __default = /.test(s) ? (out.length ? ',' : '') + 'default: __default' : '') + '};})';
}
const STUB = {
  'feed/index.js': { jiveTodo: () => [], buildPosts: () => [], shows: () => [], showPending: () => null, mmss: () => '', warm: () => { } },
  'feed/articles.js': { allArticles: () => [], isCommishTeam: () => false }, 'feed/voices.js': { pic: () => '', avatar: () => '', VOICES: {} },
  'feed/showsync.js': { showSlot: () => null, showNoteHTML: () => '' }, 'feed/gwarticles.js': { newest: () => null, newestPreview: () => null, linesHTML: () => '', gwArticles: () => '' },
  'data/tabs.js': { DEMO: false, PREVIEW: false }, 'usage.js': { usageHTML: () => '', usageWanted: () => false },
};
async function boot(state) {
  const NOW = state.now.getTime();
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const store = { 'emt-myteam': TEAM };
  const ctx = { console: { log() { }, warn() { }, error: console.error }, Date: FD, Math, JSON, Set, Map, Object, Array, String, Number, Boolean, parseFloat, parseInt, isNaN, isFinite, Promise, setTimeout, clearTimeout, Intl, RegExp, Error, Infinity,
    window: {}, document: { documentElement: { getAttribute: k => (k === 'data-pal' ? 'matchnight' : null) }, createElement: () => ({ remove() { } }), head: { appendChild() { } }, body: { getAttribute: () => 'gw', dataset: {} }, querySelector: () => null, querySelectorAll: () => [], getElementById: () => ({}), addEventListener() { } },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem(k, v) { store[k] = String(v); }, removeItem(k) { delete store[k]; } }, navigator: {}, location: { search: '', hash: '' } };
  vm.createContext(ctx);
  vm.runInContext(ENGINE, ctx, { filename: 'core.js' });
  ctx.__tabs = name => { const t = state.tabs[fileOf(name)]; return Promise.resolve(t ? JSON.parse(JSON.stringify(t.rows)) : []); };
  await vm.runInContext('readTab = __tabs; loadData(true)', ctx);
  const mods = {};
  const load = file => {
    if (STUB[file]) return STUB[file];
    if (mods[file]) return mods[file];
    const dir = path.posix.dirname(file), req = p => load(path.posix.normalize(path.posix.join(dir, p)));
    mods[file] = vm.runInContext(modFn(rd('src/' + file)), ctx, { filename: file })(req);
    return mods[file];
  };
  const M = {};
  ['palette.js', 'ui.js', 'data/form.js', 'kit.js', 'pages/matchday/model.js'].forEach(f => { M[f.replace(/\.js$/, '').replace(/^.*\//, '')] = load(f); });
  M.ui.setPalette(M.palette);
  return { M, D: vm.runInContext('D', ctx), g: x => vm.runInContext(x, ctx) };
}

(async () => {
  /* ---------- W one function decides the week's state ---------- */
  console.log('--- W the week\'s state');
  const WANT = { pre: 'pre', locked: 'locked', live: 'live', prov: 'prov', final: 'final' };
  const PILL = { pre: /DEADLINE|k-pa/, locked: />LOCKED</, live: />LIVE</, prov: />PROVISIONAL</, final: />FINAL</ };
  const B = {};
  for (const st of Object.keys(WANT)) {
    /* final settles the week at the scores the provisional state showed (the engine's mscore: the H2H points or the live
       score after FPL's automatic subs, whichever is higher), as FPL does when nothing changes after full time */
    const provScores = p => { const out = {}; p.D.fx.filter(f => +f.GW === p.D.gw).forEach(f => { const m = p.g('mscore')(f); out[f.Home] = m.hs; out[f.Away] = m.as2; }); return out; };
    const b = B[st] = await boot(st === 'final' ? S.final(TABS, provScores(B.prov)) : S[st](TABS)), { ui: UI, model: Md } = b.M;
    const ws = UI.weekState(), ph = Md.phase(), pill = UI.statePill();
    check(st + ' W1 UI.weekState() says ' + WANT[st] + '; UI.week().mode and Matchday\'s phase() read it (final is Matchday\'s ft)', ws === WANT[st] && UI.week().mode === WANT[st] && ph === (ws === 'final' ? 'ft' : ws), ws + ' / ' + UI.week().mode + ' / ' + ph);
    check(st + ' W2 the pill says the same state', PILL[st].test(pill), text(pill));
  }
  check('final W3 the tie: FPL has marked every matchup finished while its gameweek is still open (D.provOver true): the state is final, the pill FINAL, never PROVISIONAL beside it', B.final.D.provOver === true && B.final.M.ui.weekState() === 'final' && !/PROVISIONAL/.test(B.final.M.ui.statePill()));
  check('prov W4 every Premier League match over, the matchups open: provisional', B.prov.D.provOver === true && B.prov.M.ui.weekState() === 'prov');
  check('W5 the Gameweek screen\'s footnote reads the same phase (Provisional only while the phase is prov)', /const ph = g < D\.gw \? 'ft' : M\.phase\(\);/.test(rd('src/pages/matchday/gameweek.js')) && /ph === 'prov' \? UI\.say\('Provisional until FPL confirms', 'Provisional until confirmed'\)/.test(rd('src/pages/matchday/gameweek.js')));
  check('W6 phase() and week() hold no rule of their own: both are UI.weekState()', /return memo\('phase', \(\) => \{ const s = UI\.weekState\(\); return s === 'final' \? 'ft' : s; \}\);/.test(rd('src/pages/matchday/model.js')) && /export function week\(\) \{\n  const st = weekState\(\);/.test(rd('src/ui.js')) && !/D\.provOver/.test(rd('src/ui.js').slice(rd('src/ui.js').indexOf('export function statePill'), rd('src/ui.js').indexOf('export function fitBar'))));
  /* the final fixture: FPL's matches and standings arrive together, so the record counts the week as the provisional one did */
  { const rec = b => { const r = b.M.ui.you && b.D.st.find(s => s.Team === TEAM); return r ? [r.W, r.D, r.L].join('-') : ''; };
    check('W7 the record at final equals the record at provisional (the audit\'s 7-0-8 v 7-0-7: the fixture now updates the Standings with the matchups)', rec(B.final) === rec(B.prov) && rec(B.prov) !== '', rec(B.prov) + ' v ' + rec(B.final)); }

  /* ---------- P the header ---------- */
  console.log('--- P the header');
  { const UI = B.pre.M.ui, K = B.pre.M.kit, c = UI.statePill(), f = UI.statePill({ full: true });
    check('P1 the compact pill (every page but Home): the lock for the word, the time and the countdown; no DEADLINE shown, no full class', /class="k-lock"/.test(c) && /<span class="k-pa">[^<]+<\/span><u>·<\/u><span class="k-pl">[^<]+<\/span>/.test(c) && !/ full"/.test(c) && /data-k-pill="1"/.test(c), c);
    check('P2 Home\'s full pill carries the word and says so (data-k-pill="full"), so a timer redraws it as it was', / full"/.test(f) && /<em>DEADLINE<\/em>/.test(f) && /data-k-pill="full"/.test(f));
    check('P3 within 24 hours of the deadline the time alone, no day ("1:30PM · 19H")', /<span class="k-pa">\d{1,2}(?::\d\d)?(?:AM|PM)<\/span>/.test(c) || /<span class="k-pa">\d{1,2}:\d\d<\/span>/.test(c), text(c));
    check('P4 the kit\'s appBar passes its pill option through; Home asks for the full pill', /statePill\(opt\.pill\)/.test(rd('src/kit.js')) && /K\.appBar\(\{ title: 'GW' \+ D\.gw, pill: \{ full: true \} \}\)/.test(rd('src/pages/matchday.js')) && K.appBar({ title: 'GW', pill: { full: true } }).includes(' full"') && !K.appBar({ title: 'Matchup', back: '#/' }).includes(' full"')); }
  { const far = S.pre(TABS); far.now = new Date(S.current(far.tabs).dl.getTime() - 4 * 864e5 - 3600e3); const b = await boot(far), c = b.M.ui.statePill();
    check('P5 beyond 24 hours the day leads the time ("SAT 1:30PM · 4D")', /<span class="k-pa">[A-Z]{3} \d/.test(c) && /<span class="k-pl">4D<\/span>/.test(c), text(c)); }
  { const UI = rd('src/ui.js'), MAIN = rd('src/main.js'), C2 = strip(rd('src/css/02-components.css')), CK = strip(rd('src/css/15-kit.css'));
    check('P6 UI.fitBar: when the pill has no room beside the title (or the next button) the full pill drops its word (cp), then the countdown goes (s1)', /export function fitBar\(root\)/.test(UI) && /if \(p\.classList\.contains\('full'\) && tight\(\)\) p\.classList\.add\('cp'\);\n    if \(tight\(\)\) p\.classList\.add\('s1'\);/.test(UI));
    check('P7 fitBar runs after every draw, on a resize, once the fonts are in, and in both pill timers', /UI\.fitBar\(app\);   \/\* the top row/.test(MAIN) && /addEventListener\('resize', \(\) => \{ vpNote\(\); UI\.fitBar\(app\); UI\.fitMore\(app\); \}\)/.test(MAIN) && /document\.fonts\.ready\.then\(\(\) => UI\.fitBar\(app\)\)/.test(MAIN) && /UI\.fitBar\(app\); \}/.test(MAIN) && /UI\.fitBar\(\);/.test(rd('src/pages/matchday.js')));
    check('P8 the title never shrinks (flex:none); the pill\'s slot shrinks and ends at the right', /\.abar \.pt\{[^}]*flex:none\}/.test(C2) && /\.abar \.sp\{margin-left:auto;display:flex;justify-content:flex-end;min-width:0;flex:0 1 auto\}/.test(C2) && /\.k-sp\{margin-left:auto;display:flex;justify-content:flex-end;min-width:0;flex:0 1 auto\}/.test(CK));
    check('P9 the CSS: the word only on the full pill, the lock otherwise; cp and s1 hide the word and the countdown', /\.k-pill em\{display:none;/.test(CK) && /\.k-pill\.dl\.full em\{display:inline\}/.test(CK) && /\.k-pill\.dl\.full\.cp em\{display:none\}/.test(CK) && /\.k-pill\.s1 u,\.k-pill\.s1 \.k-pl\{display:none\}/.test(CK));
    check('P10 no shield before League\'s title (it pushed the title under the pill)', !/leagueCrest/.test(rd('src/pages/league.js'))); }

  /* ---------- K the kit ---------- */
  console.log('--- K the kit');
  { const b = B.live, K = b.M.kit, UI = b.M.ui, Md = b.M.model;
    const bx = K.box({ title: 'Results', aside: '6-0-7', body: '<i>x</i>', foot: 'note', id: 'r' });
    check('K1 box: a section with its header (a section label, the aside on the right), its body and its foot', /^<section class="k-box" id="r"><header class="k-box-h"><h2 class="t-sec">Results<\/h2><span class="k-box-s t-meta">6-0-7<\/span><\/header><div class="k-box-b"><i>x<\/i><\/div><footer class="k-box-f t-meta">note<\/footer><\/section>$/.test(bx), bx);
    check('K2 box: the hero is the screen\'s E2; a link sits on the header\'s right; no title, no header', /^<section class="k-box hero"/.test(K.box({ hero: true, title: 'A' })) && /<a class="k-box-a" href="#\/x">All/.test(K.box({ title: 'A', link: { label: 'All', href: '#/x' } })) && !/k-box-h/.test(K.box({ body: 'b', label: 'B' })) && /aria-label="B"/.test(K.box({ body: 'b', label: 'B' })));
    const other = Object.keys(b.D.st.reduce((o, s) => (o[s.Team] = 1, o), {})).find(t => t !== TEAM);
    const row = K.boxRow({ team: other, lead: '<i class="L"></i>', name: 'Dec', sub: 'GW14', fig: '42', ctx: '<i class="C"></i>', href: '#/m' });
    check('K3 boxRow: the zones in order (lead, identity with its meta line, the figure as a .t-fig, the context), the crest lane from the team, a link', /^<a class="k-row k-lane" style="--mc:#[0-9A-F]{6};" href="#\/m"><span class="k-row-l"><i class="L"><\/i><\/span><span class="k-row-i"><b class="t-lab">Dec<\/b><span class="t-meta">GW14<\/span><\/span><span class="k-row-f"><b class="t-fig">42<\/b><\/span><span class="k-row-c"><i class="C"><\/i><\/span><\/a>$/.test(row), row);
    check('K4 boxRow: you wear the white lane and the you class; a small or losing figure; a sheet opener; a column width', /class="k-row k-lane you" style="--mc:var\(--you\);"/.test(K.boxRow({ team: TEAM, you: true, name: 'Me' })) && /<b class="t-sfig lost">3<\/b>/.test(K.boxRow({ name: 'a', fig: 3, small: true, lost: true })) && /data-open="manager:X" role="button" tabindex="0"/.test(K.boxRow({ name: 'a', open: 'manager:X' })) && /--k-fw:56px;/.test(K.boxRow({ name: 'a', figW: 56 })));
    check('K5 tab(team): the crest lane for any row with class k-lane; you white; nothing for an unknown team', /^ style="--mc:#[0-9A-F]{6}"$/.test(K.tab(other)) && K.tab(TEAM) === ' style="--mc:var(--you)"' && K.tab('Nobody') === '');
    /* the More panel by state */
    check('K6 MORE_ORDER: before the deadline In form, Biggest projection, Doubts, the series; live Playing now, Still to come, Top scorer, Bench points; after it Top scorer, Score v projection, Bench points, the series', JSON.stringify(K.MORE_ORDER) === JSON.stringify({ pre: ['inform', 'proj', 'doubts', 'series'], live: ['playing', 'toCome', 'top', 'bench'], final: ['top', 'vsProj', 'bench', 'series'] }));
    const d = Md.rowData(Md.mx(0));
    const full = { rows: { top: { l: [{ name: 'Saka', fig: 9, code: '1', club: 'ARS' }], r: [{ name: 'Palmer', fig: 7 }] }, bench: { l: '4', r: '1' }, playing: { l: '2', r: '3' }, toCome: { l: '5', r: '6' }, series: { text: 'You lead 5-4' }, inform: { l: [], r: [] } } };
    const live = K.matchupCard(Object.assign({}, d, { more: full }), { open: true });
    const ids = [...live.matchAll(/data-more="(\w+)"/g)].map(x => x[1]);
    check('K7 live: More draws the rows the state names, in its order, and nothing else (the series and In form wait)', ids.join() === 'playing,toCome,top,bench', ids.join());
    check('K8 a players row: one line a side, his club\'s badge (8 Dec 2026) and the name held together, then its figure, mirrored on the right, the code opening the player sheet; a player with no club and no code has no badge; Top scorer so far while it is live', /<span class="k-xr ln pl" data-more="top"><span class="k-xs"><span class="k-xp" data-open="player:1" role="button" tabindex="0"><span class="k-xpn"><span class="sk-cb[^"]*" style="width:18px;height:18px;[^"]*" title="[^"]*"><em>ARS<\/em>(?:<img [^>]*>)?<\/span><b class="t-lab">Saka<\/b><\/span><b class="t-sfig">9<\/b><\/span><\/span><em>Top scorer so far<\/em><span class="k-xs r"><span class="k-xp"><b class="t-sfig">7<\/b><span class="k-xpn"><b class="t-lab">Palmer<\/b><\/span><\/span><\/span><\/span>/.test(live), live.slice(live.indexOf('data-more="top"') - 40, live.indexOf('data-more="top"') + 500));
    const fin = K.matchupCard(Object.assign({}, d, { ph: 'prov', num: { l: '40', r: '30', kind: 'prov' }, live: null, win: null, frozen: { l: '35.5', r: '33.0' }, more: full }), { open: true });
    const fids = [...fin.matchAll(/data-more="(\w+)"/g)].map(x => x[1]);
    check('K9 after the week: Top scorer, Bench points, the series (Score v projection from the card itself only when More carries none)', fids.join() === 'top,bench,series' && /<span class="k-xr ln one" data-more="series"><em>Series<\/em><b class="t-meta">You lead 5-4<\/b><\/span>/.test(fin), fids.join());
    const own = K.moreOf(Object.assign({}, d, { ph: 'prov', num: { l: '40', r: '30', kind: 'prov' }, live: null, frozen: { l: '35.5', r: '33.0' }, xt: { bench: [4, 1], series: 'Level 2-2' } }));
    check('K10 moreOf: what the card can say from its own data: Score v projection (+4.5, −3.0), Bench points, the series', JSON.stringify(own) === JSON.stringify({ rows: { series: { text: 'Level 2-2' }, bench: { l: '4', r: '1', pts: true }, vsProj: { l: '+4.5', r: '−3.0' } } }), JSON.stringify(own));
    /* 8 Dec 2026 (Parker: "instead of having it be the white and orange bars for each ... probably their club"): every More
       row is a More line (k-xr ln) with no crest-lane tab down either side; the players carry their club's badge */
    check('K11 every More row is a More line (k-xr ln) with no crest-lane bars down its sides (no ::before or ::after tab, no --mcL or --mcR in the well)', [...live.matchAll(/<span class="k-xr([^"]*)" data-more/g)].every(x => / ln\b/.test(x[1])) && !/\.k-xr[^{,]*::(before|after)/.test(rd('src/css/15-kit.css')) && !/\.k-x[rspn][^{}]*\{[^}]*--mc[LR]/.test(rd('src/css/15-kit.css')) && /\.k-xt\{display:block;padding:10px 16px 0;/.test(rd('src/css/15-kit.css')));
    const byCode = K.matchupCard(Object.assign({}, d, { more: { rows: { top: { l: [{ name: 'X', fig: 1, code: String(b.D.plr[0].Code) }], r: [] } } } }), { open: true });
    check('K11b a player handed over without his club wears his own club\'s badge all the same (read from his row by his code)', new RegExp('<span class="k-xpn"><span class="sk-cb[^"]*"[^>]*><em>' + b.D.plr[0].Club + '</em>').test(byCode), (byCode.match(/data-more="top">[^]*?<\/em>/) || [''])[0].slice(0, 300));
    const cp = K.matchupCard(d, {});
    check('K12 the compact card\'s win chance is Barlow (a .t-sfig), as the hero\'s, never Archivo 13/600', !d.win || (/<span class="k-ft-w"[^>]*><b class="t-sfig( lo)?">\d+%<\/b>/.test(cp) && !/\.k-ft-w b\{font:600 13px/.test(rd('src/css/15-kit.css'))));
    const rc = K.matchupCard(d, { rec: true, more: false });
    check('K13 opt.rec puts the record on each name line (the Gameweek screen); opt.more false leaves out the table and More', /<span class="k-nm"><b class="t-lab">[^<]+<\/b><span class="t-sfig">\d+-\d+-\d+<\/span><\/span>/.test(rc) && !/k-mc-tg|k-xt/.test(rc) && / nm"/.test(rc));
    check('K14 a card with no address draws its top as a span (a past week on the Gameweek screen)', /<span class="k-mc-top" aria-label="[^"]*">/.test(K.matchupCard(Object.assign({}, d, { href: '' }), { more: false })));
    check('K15 the series line rides on the model\'s xt (seriesLine), so More can say it without model work', /series: seriesLine\(m\) \|\| null/.test(rd('src/pages/matchday/model.js')));
  }

  /* ---------- C Midnight, the elevation scale, the tab hues ---------- */
  console.log('--- C the palette and the chrome');
  { const TOK = strip(rd('src/css/01-tokens.css')), PAL = strip(rd('src/css/03-palettes.css')), C2 = strip(rd('src/css/02-components.css'));
    const blk = (/html\[data-pal="matchnight"\]\{([^}]*)\}/.exec(PAL) || [])[1] || '', tok = k => ((new RegExp('--' + k + ':(#[0-9A-F]{6})')).exec(blk) || [])[1];
    check('C1 Midnight\'s surfaces and text: base #060912, card #10172A, raised #172036, top #202A44, line #2A3550, the one grey #B9C1D0', tok('base') === '#060912' && tok('card') === '#10172A' && tok('raised') === '#172036' && tok('top') === '#202A44' && tok('line') === '#2A3550' && tok('tx2') === '#B9C1D0' && tok('num2') === '#B9C1D0');
    check('C2 the elevation scale: page, card, raised, hero, sheet and the well, the old names kept as aliases', ['el-page', 'el-card', 'el-raised', 'el-hero', 'el-sheet', 'el-in'].every(k => new RegExp('--' + k + ':').test(TOK)) && /--e1:var\(--el-card\); --e2:var\(--el-hero\); --e3:var\(--el-sheet\);/.test(TOK));
    const hues = { md: '#55A6FF', tm: '#948CFF', lg: '#7292FF', sx: '#35D0EA' };
    const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
    const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    const hue = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0; const x = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (x * 60 + 360) % 360; };
    check('C3 the four tab hues, each reading 6.8:1 or better on the page (and --base on it, the nav icon)', Object.entries(hues).every(([k, v]) => new RegExp('--hue-' + k + ':' + v).test(TOK) && cr(v, tok('base')) >= 6.8), Object.entries(hues).map(([k, v]) => k + ' ' + cr(v, '#060912').toFixed(2)).join(', '));
    check('C4 My team\'s hue is a blue-violet, never purple (hue under 250 degrees; purple from 260)', hue(hues.tm) < 250, hue(hues.tm).toFixed(1));
    check('C5 the page sets the hue (body data-page), a sheet is no tab (white)', /body\[data-page="matchday"\],body\[data-page="article"\]\{--hue:var\(--hue-md\)\}/.test(C2) && /body\[data-page="team"\]\{--hue:var\(--hue-tm\)\}/.test(C2) && /body\[data-page="league"\]\{--hue:var\(--hue-lg\)\}/.test(C2) && /body\[data-page="stats"\]\{--hue:var\(--hue-sx\)\}/.test(C2) && /body \.sheet\{--hue:var\(--tx\)\}/.test(C2));
    check('C6 the hue\'s chrome: the active nav pill, the sub-tab underline (and Stats\' groups), the wash at the top of the page; chrome only', /html\[data-pal\] \.nav \.on em\{background:var\(--hue\);/.test(PAL) && /html\[data-pal\] \.pills \.on::before\{[^}]*background:var\(--hue\)/.test(PAL) && /html\[data-pal\] \.sx-tabs \.on span::after\{background:var\(--hue\)\}/.test(PAL) && /html\[data-pal\] #app\{background:linear-gradient\(180deg,color-mix\(in srgb,var\(--hue\) var\(--ios-wash,var\(--wash\)\),var\(--base\)\)/.test(PAL) && /html\[data-pal="matchnight"\]\{[^}]*--wash:15%;/.test(PAL));   /* the wash's strength a token since Daylight (8 Dec 2026): 15% in Midnight; on an iPhone's Home Screen app the status strip carries it (--ios-wash, tests/app-edge.js) */
    const kitCss = strip(rd('src/css/15-kit.css')) + strip(rd('src/css/20-matchday.css')) + strip(rd('src/css/23-stats.css')) + strip(rd('src/css/30-team.css')) + strip(rd('src/css/40-league.css')) + strip(rd('src/css/60-sheets.css'));
    check('C7 the hue touches no number, bar or chip: --hue is read by no stylesheet but the chrome\'s two', !/--hue\b/.test(kitCss));
    check('C8 no charcoal: no --st- token anywhere in the stylesheets', !fs.readdirSync(path.join(MW, 'src/css')).some(f => /--st-[a-z]/.test(strip(rd('src/css/' + f)))));
    check('C9 no purple fill: Midnight\'s purple tokens are its greys and white', ['p900', 'p700', 'p500', 'p300', 'p100'].every(k => !/^#(37003C|5B2D8E|7B52D3|A88BEB|CDBDF0)$/.test(tok(k) || '')));
    const TPL = rd('index.template.html'), MAN = JSON.parse(rd('manifest.template.webmanifest'));
    check('C10 the browser\'s bar and the installed app take Midnight\'s page colour; the description no longer mentions the feed', /<meta name="theme-color" content="#060912">/.test(TPL) && MAN.theme_color === '#060912' && MAN.background_color === '#060912' && !/feed/i.test(MAN.description) && !/the feed/.test(TPL));
    const G = require(path.join(ROOT, 'fplgg/tools/gallery/lib.js'));
    check('C11 the gallery\'s roles take Midnight\'s colours: white, the one grey and the status colours; the separator is --tx4', JSON.stringify(G.ROLE_COLOURS) === JSON.stringify(['#FFFFFF', tok('tx2'), tok('win'), tok('loss'), tok('doubt'), '#FFD23F']) && G.SEP_COLOUR === tok('tx4'));
    check('C12 DESIGN.md documents the system: Midnight, the elevation scale, the tab hues, the box and its zones, the crest lane, the card\'s More, the header, the week\'s state, the sheets', (s => /## 7\. The system \(wave 11/.test(s) && /K\.box\(/.test(s) && /boxRow/.test(s) && /MORE_ORDER/.test(s) && /UI\.weekState\(\)/.test(s) && /healViewport/.test(s) && /fitBar/.test(s))(rd('docs/DESIGN.md')));
  }

  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
