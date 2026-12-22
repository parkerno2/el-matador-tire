// Stats, league-first (wave 8, 6 Dec 2026). Parker: "I would have to go through eight different pages to see who's
// earned the most points for goals and assists and cards ... people want to see how they stack up against others";
// "something you can click into and swipe out of, almost like a player [sheet]"; "People like the luck figure for sure
// ... It just needs to be defined a little bit more". Plain Node, no network: the engine (core.gen.js under the demo's
// LEAGUE header) and the real modules (ui, kit, context, data/insights, pages/stats/*, sheets/stat, sheets/manager,
// pages/league/overview) in a vm on the demo's frozen tabs, before the deadline and live (tests/fixtures/matchday-states.js).
//   W  the wiring: the four groups' addresses (#/stats/<group> since wave 15, tests/app-ideas15.js; every old view lands
//      on a group), no picker and nothing saved by the page, the sheet registered, the stylesheet tokens only, the walkers;
//   L  the landing: your line, four groups under underline tabs, a card per stat whose leader and "you" line equal the
//      numbers recomputed here from insights' own tables (not from leaders());
//   K  every stat sheet: its one line definition, your figure with your place and the gaps, all eight ranked with you
//      marked and the bars on one scale, the detail for everyone (the top scorer, the top contributor, the moves, the
//      results the bench cost);
//   G  the League tab agrees: Luck, the all-play share and your record are the League table's;
//   N  the arrows, the arrow keys and a sideways swipe move to the next stat of the group, in place;
//   M  the manager sheet's Stats row;
//   B  the open rows (wave 11b): every row opens in place to what his figure is made of, and the lines add up to it.
//   node tests/app-stats8.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const NUMF = require('./fixtures/num.js');   /* the app's own number helpers (ui.js, 19 Dec 2026): a figure below zero carries the minus sign */
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + info : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg/tools/matchweek');
const S = require('./fixtures/matchday-states.js');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const L = require(path.join(MW, 'tools/league.js'));
const names = require(path.join(ROOT, 'fplgg/tools/demo/names.js')), build = require(path.join(ROOT, 'fplgg/tools/demo/build-demo.js'));
const CFG = L.load(), MAP = names.mapping(Object.keys(CFG.teams).map(t => ({ Team: t, Manager: CFG.teams[t].mgr })), build.leagueInitials(CFG), build.leagueShorts(CFG), CFG.aliases);
MAP.ban = names.banMap(CFG);
const ENGINE = L.header(names.anonymiseLeague(CFG, MAP)) + names.substituteCode(rd('core.gen.js'), MAP);
const TABS = S.read(path.join(ROOT, 'site/public/demo/data'));
const fileOf = name => String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const text = h => String(h).replace(/<svg[^]*?<\/svg>/g, ' ').replace(/ (aria-label|title)="[^"]*"/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const un = s => String(s).replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const MINUS = '−';

const PAGE = rd('src/pages/stats.js'), VIEWS = rd('src/pages/stats/views.js'), BOARD = rd('src/pages/stats/board.js'), SHEET = rd('src/sheets/stat.js'), CSS = rd('src/css/23-stats.css');
const MAIN = rd('src/main.js'), MANAGER = rd('src/sheets/manager.js'), INS = rd('src/data/insights.js');
const GROUPS = [['results', 'Results', ['pf', 'ap', 'luck', 'close']], ['positions', 'Positions', ['GKP', 'DEF', 'MID', 'FWD']], ['scoring', 'Scoring', ['goals', 'assists', 'cs', 'bonus', 'defcon', 'cards']], ['decisions', 'Decisions', ['bench', 'noshow', 'moves']]];
const IDS = [].concat(...GROUPS.map(g => g[2]));

/* ---------- W the wiring ---------- */
console.log('--- W the wiring');
const bare = s => s.replace(/\/\*[\s\S]*?\*\//g, '');
check('W1 no manager picker and nothing saved: no emt-ix, no localStorage, no picked manager in the page, the views, the catalogue or the sheet', ![PAGE, VIEWS, BOARD, SHEET].some(s => /emt-ix|localStorage|data-ix-team|picked\(|export function pick\b/.test(bare(s))));
/* wave 15 (10 Dec 2026): the four groups have addresses of their own, #/stats/<group>; it was one address with no sub-pages (tests/app-ideas15.js runs the router) */
check('W2 Stats\' sub-pages are the catalogue\'s four groups, each at #/stats/<group>; every old view lands on a group through the alias; League > Stats moved there too', /const SUBS = GROUPS\.map\(g => \(\{ id: g\.id, label: g\.label \}\)\);/.test(PAGE) && /subs: SUBS,/.test(PAGE) && /alias: ALIAS,/.test(PAGE) && ['overview', 'home', 'luck', 'points', 'finishing', 'lineups', 'moves'].every(k => new RegExp('\\b' + k + ": '(results|scoring|decisions)'").test(PAGE)) && /'league\/stats': \['stats'\]/.test(MAIN) && /const canon = '#\/' \+ r\.page \+ \(r\.sub \? '\/' \+ r\.sub : ''\)/.test(MAIN));
check('W3 the stat sheet is registered like the others', /import stat from '\.\/stat\.js';/.test(rd('src/sheets/index.js')) && /export const SHEETS = \{[^}]*\bstat\b[^}]*\};/.test(rd('src/sheets/index.js')));
const cssBare = bare(CSS);
check('W4 23-stats.css is tokens only (no hex, no rgb), no purple token, nothing under 11 px, and sorts before 65-stats.css', !/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(cssBare) && !/--p[0-9]{3}\b|--acc\b/.test(cssBare) && !/font(?:-size)?:[^;}]*?\b(?:[0-9]|10)(?:\.\d+)?px/.test(cssBare) && (() => { const f = fs.readdirSync(path.join(MW, 'src/css')).filter(x => x.endsWith('.css')).sort(); return f.indexOf('23-stats.css') > -1 && f[f.length - 1] === '65-stats.css'; })());
/* design D (7 Dec 2026): a negative bar keeps the neutral (the side of the zero axis says it), every row wears its
   manager's colour as a 3 px tab, and your row is the raised surface (your tab is your crest's colour like anyone's) */
check('W5 the bars: you --bar-you, the rest --bar-them, a negative the same neutral; every row its manager\'s tab, yours the raised surface', /\.sx-b i\{[^}]*background:var\(--bar-them\)/.test(CSS) && /\.sx-b i\.me\{background:var\(--bar-you\)\}/.test(CSS) && !/\.sx-b i\.neg\{[^}]*background/.test(CSS) && /\.sx-r\{[^}]*box-shadow:inset 3px 0 0 var\(--mc\)\}/.test(CSS) && /\.sx-r\.you\{background:var\(--raised\)\}/.test(CSS));
check('W6 no em or en dash and no emoji in the page, the views, the catalogue, the sheet, the stylesheet or this test', ![PAGE, VIEWS, BOARD, SHEET, CSS, fs.readFileSync(__filename, 'utf8')].some(s => /[\u2013\u2014]|[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}]/u.test(s)));
check('W7 the screens read their numbers from insights only: no engine call beyond the names, ORD and mpxRecord', !/luckAgg|schedLuck|xiPtsMap|tsxCalc|D\.(gl|fx|tx|ro)\b/.test(VIEWS + BOARD + PAGE + SHEET));
const G = rd('../gallery/gallery.js'), AUD = rd('../contrast/audit.js');
check('W8 the gallery and the contrast audit walk the landing\'s four groups and every stat sheet by its next arrow', [G, AUD].every(s => /await go\('#\/stats'\); await scan\('stats results'\);/.test(s) && /for \(const g of \['positions', 'scoring', 'decisions'\]\)/.test(s) && /\[data-sx-go="next"\]/.test(s) && /openSheet\('stat', /.test(s) && s.includes("const STAT_GROUPS = " + JSON.stringify(GROUPS.map(g => [g[0], g[2]])).replace(/"/g, "'").replace(/,/g, ', ') + ';')));
check('W9 insights exports the leader board and the contributors, documented; the old names stay (results, tables, sources, positions, players, moves, lineups, profile)', /^export function leaders\(\)/m.test(INS) && /^export function contributors\(\)/m.test(INS) && /^export const BOARD = \[/m.test(INS) && /leaders\(\) -> \{ gws, stats: \{ id: S \} \}/.test(INS) && /contributors\(\) -> \{ gws, teams:/.test(INS) && ['results', 'tables', 'sources', 'positions', 'players', 'moves', 'lineups', 'profile'].every(n => new RegExp('^export function ' + n + '\\(', 'm').test(INS)));
check('W10 the catalogue: the four groups and their stats in order, each with a name and a one line definition', GROUPS.every(([id, lab, ids]) => BOARD.includes("{ id: '" + id + "', label: '" + lab + "', stats: [" + ids.map(x => "'" + x + "'").join(', ') + '] }')));

/* ---------- the harness: the real modules in a vm ---------- */
function modFn(src) {
  const out = [];
  const s = src.replace(/^import \* as (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2");')
    .replace(/^import \{([^}]+)\} from '([^']+)';?/gm, (m, list, p) => 'const {' + list.replace(/(\w+) as (\w+)/g, '$1: $2') + '} = __req("' + p + '");')
    .replace(/^import (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2").default;')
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
async function boot(state, me) {
  const NOW = state.now.getTime();
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const store = { 'emt-myteam': me };
  const doc = { createElement: () => { const o = { remove() { } }; Object.defineProperty(o, 'innerHTML', { set(v) { o._h = v; o.firstElementChild = { html: v, cls: [], classList: { add: c => o.firstElementChild.cls.push(c) }, querySelector: () => null }; }, get() { return o._h; } }); return o; },
    head: { appendChild() { } }, body: { getAttribute: () => 'gw', dataset: {} }, querySelector: () => null, querySelectorAll: () => [], getElementById: () => ({}), addEventListener() { }, activeElement: null };
  const ctx = { console: { log() { }, warn() { }, error: console.error }, Date: FD, Math, JSON, Set, Map, Object, Array, String, Number, Boolean, parseFloat, parseInt, isNaN, isFinite, Promise, setTimeout, clearTimeout, Intl, RegExp, Error, Infinity, NaN, Symbol,
    window: {}, document: doc, localStorage: { getItem: k => (k in store ? store[k] : null), setItem(k, v) { store[k] = String(v); }, removeItem(k) { delete store[k]; } }, navigator: {}, location: { search: '', hash: '' } };
  vm.createContext(ctx);
  vm.runInContext(ENGINE, ctx, { filename: 'core.js' });
  ctx.__tabs = name => { const t = state.tabs[fileOf(name)]; return Promise.resolve(t ? JSON.parse(JSON.stringify(t.rows)) : []); };
  await vm.runInContext('readTab = __tabs; loadData(true)', ctx);
  const mods = {};
  const load = file => {
    if (STUB[file]) return STUB[file];
    if (mods[file]) return mods[file];
    const dir = path.posix.dirname(file);
    const req = p => load(path.posix.normalize(path.posix.join(dir, p)));
    mods[file] = vm.runInContext(modFn(rd('src/' + file)), ctx, { filename: file })(req);
    return mods[file];
  };
  const M = {};
  ['ui.js', 'kit.js', 'context.js', 'data/insights.js', 'pages/stats/board.js', 'pages/stats/views.js', 'pages/stats.js', 'sheets/stat.js', 'sheets/manager.js', 'pages/league/overview.js', 'pages/league/moves.js', 'data/form.js'].forEach(f => { M[f.replace(/\.js$/, '')] = load(f); });
  return { M, ctx, store, g: x => vm.runInContext(x, ctx) };
}

(async () => {
  const ME = TABS.managers.rows[0].Team;
  const A = await boot(S.pre(TABS), ME), { M, g } = A, I = M['data/insights'], V = M['pages/stats/views'], B = M['pages/stats/board'], P = M['pages/stats'].default;
  const TEAMS = Object.keys(g('TEAMS')), first = t => g('FIRSTOF')(t), ORD = g('ORD');
  const gws = I.finishedGws();
  console.log('--- the demo: ' + TEAMS.length + ' teams, finished GW' + gws[0] + '-' + gws[gws.length - 1] + ', you are ' + first(ME));
  check('H0 the demo loads with finished gameweeks and you in the league', TEAMS.length === 8 && gws.length > 0 && TEAMS.includes(ME));

  /* the numbers, recomputed here from insights' own tables (not from leaders()) */
  const RS = I.results().teams, TB = I.tables(), PO = I.positions().teams, SO = I.sources().teams, LU = I.lineups().teams, NS = I.noShows().teams, MV = I.moves().teams;
  const VAL = {
    pf: t => RS[t].pf, ap: t => { const a = TB.teams[t].ap; return (a.w + a.d / 2) / (a.w + a.d + a.l); }, luck: t => TB.teams[t].luck.sched, close: t => RS[t].close.w * 3 + RS[t].close.d,
    GKP: t => PO[t].v.GKP, DEF: t => PO[t].v.DEF, MID: t => PO[t].v.MID, FWD: t => PO[t].v.FWD,
    goals: t => SO[t].v.goals, assists: t => SO[t].v.assists, cs: t => SO[t].v.cs, bonus: t => SO[t].v.bonus, defcon: t => SO[t].v.defcon, cards: t => SO[t].v.cards,
    bench: t => LU[t].left, noshow: t => NS[t].n, moves: t => MV[t].net,
  };
  const LOW = { bench: 1, noshow: 1 };
  const sgn = (v, d = 0) => { const r = Math.round(v * Math.pow(10, d)) / Math.pow(10, d); return r > 0 ? '+' + r.toFixed(d) : r < 0 ? MINUS + Math.abs(r).toFixed(d) : (0).toFixed(d); };
  const nm = v => (v < 0 ? MINUS + Math.abs(v) : String(v));
  /* the first-impression pass (7 Dec 2026): a points figure carries its unit, "137 pts" ("1 pt"); Luck stays league points */
  const pts = v => nm(v) + (Math.abs(v) === 1 ? ' pt' : ' pts'), spts = v => sgn(v) + (Math.abs(Math.round(v)) === 1 ? ' pt' : ' pts');
  const SHOW = { pf: t => pts(VAL.pf(t)), ap: t => Math.round(VAL.ap(t) * 100) + '%', luck: t => sgn(VAL.luck(t), 1), close: t => { const c = RS[t].close; return c.w + '-' + c.d + '-' + c.l; }, bench: t => pts(VAL.bench(t)), noshow: t => String(VAL.noshow(t)), moves: t => spts(VAL.moves(t)) };
  IDS.forEach(id => { if (!SHOW[id]) SHOW[id] = t => pts(VAL[id](t)); });
  const better = (id, a, b) => (LOW[id] ? a < b : a > b);
  const rankOf = (id, t) => 1 + TEAMS.filter(u => better(id, VAL[id](u), VAL[id](t))).length;
  const leadOf = id => (id === 'ap' ? TB.order.ap : TB.order.real).filter(t => rankOf(id, t) === 1);   /* a shared lead in the table's order */
  const fnames = list => { const f = list.map(first); return f.length < 2 ? f.join('') : f.slice(0, -1).join(', ') + ' and ' + f[f.length - 1]; };
  /* a card's line for you: your place and number; Luck in words beside the figure; a Decisions card the other end of the
     league first ("Most: Callum 97 pts · You 5th, 40 pts"), recomputed here (the first-impression pass, 7 Dec 2026) */
  const luckW = v => (Math.round(v * 10) / 10 > 0 ? 'lucky' : Math.round(v * 10) / 10 < 0 ? 'unlucky' : 'neither lucky nor unlucky');
  /* wave 11 (7 Dec 2026, the audit's item 10): a Decisions stat has two ends, each labelled on its card, and no leader;
     your line says where you sit from the good end ("You 5th fewest, 40 pts", "You have the most") */
  const END = { bench: ['Fewest', 'Most'], noshow: ['Fewest', 'Most'], moves: ['Highest', 'Lowest'] };
  const farOf = id => { const worst = Math.max(...TEAMS.map(u => rankOf(id, u))); return I.leaders().stats[id].order.filter(u => rankOf(id, u) === worst && rankOf(id, u) !== 1); };
  const youWant = (id, t) => {
    const r = rankOf(id, t), lead = leadOf(id);
    if (id === 'luck') return 'You ' + ORD(r) + ', ' + SHOW.luck(t) + ' , ' + luckW(VAL.luck(t));
    if (!END[id]) return r === 1 ? (lead.length > 1 ? 'You share the lead' : 'You lead') : 'You ' + ORD(r) + ', ' + SHOW[id](t);
    const w0 = END[id][0].toLowerCase(), w1 = END[id][1].toLowerCase(), far = farOf(id);
    if (r === 1) return lead.length > 1 ? 'You share the ' + w0 : 'You have the ' + w0;
    if (far.includes(t)) return far.length > 1 ? 'You share the ' + w1 : 'You have the ' + w1;
    return 'You ' + ORD(r) + (LOW[id] ? ' ' + w0 : '') + ', ' + SHOW[id](t);
  };

  /* wave 11b: each row is a list item holding the row's button (aria-expanded) and the lines it opens to */
  const rowsOf = h => [...h.matchAll(/<div class="sx-li(?: open)?" role="listitem"(?: style="--mc:[^"]*")?><button type="button" class="sx-r( you)?" data-sx-row="[^"]*" aria-expanded="(?:true|false)" aria-controls="[^"]*" aria-label="[^"]*"><span class="t-sfig sx-i">(\d+)<\/span>[\s\S]*?<b class="t-lab sx-n">([^<]*)<\/b><span class="sx-b" aria-hidden="true">([\s\S]*?)<\/span><b class="t-sfig sx-v">([^<]*)<\/b><span class="sx-x"/g)].map(m => ({ you: !!m[1], rank: +m[2], name: un(m[3]), bar: m[4], v: m[5] }));
  /* ---------- L the landing ---------- */
  console.log('--- L the landing');
  const page = P.render(), land = page;
  check('L1 the page: the title row, your line, the four group tabs (Results first and on), one panel each with the other three hidden; no picker, no context strip, no pill row', /<h1 class="pt-t">Stats<\/h1>/.test(page) && /<div class="sx-me">/.test(page) && (page.match(/data-sx-tab="/g) || []).length === 4 && /<button type="button" role="tab" id="sx-t-results" data-sx-tab="results" aria-controls="sx-g-results" aria-selected="true" class="on"><span>Results<\/span><\/button>/.test(page) && GROUPS.every(([id]) => page.includes('data-sx-grp="' + id + '"')) && (page.match(/role="tabpanel"[^>]* hidden>/g) || []).length === 3 && !/data-ix-team|class="cx |<nav class="pills"/.test(page));
  const rl = g('mpxRecord')(ME), line = (page.match(/<div class="sx-me">[\s\S]*?<\/div>/) || [''])[0];
  check('L2 your line: your crest, your team and "5th · 6-0-7" as the table has them', text(line) === un(ME) + ' ' + ORD(rl.pos) + ' · ' + rl.w + '-' + rl.d + '-' + rl.l, text(line));
  const panel = id => (page.match(new RegExp('<section class="sx-grp" id="sx-g-' + id + '"[\\s\\S]*?</section>')) || [''])[0];
  let cardBad = [], youBad = [];
  GROUPS.forEach(([gid, , ids]) => {
    const cards = [...panel(gid).matchAll(/<button type="button" class="sx-card(?: sx-ends)?" data-open="stat:(\w+)"[^>]*>([\s\S]*?)<\/button>/g)];
    if (cards.map(c => c[1]).join() !== ids.join()) cardBad.push(gid + ': ' + cards.map(c => c[1]).join());
    cards.forEach(([, id, inner]) => {
      const lead = leadOf(id), who = lead.length > 3 ? lead.length + ' tied' : fnames(lead);
      if (END[id]) {
        /* a Decisions card: the stat's own name, then each end on a line with its word: the good end, then the other */
        const ends = [...inner.matchAll(/<span class="sx-c2 sx-e">[\s\S]*?<\/b><\/span>/g)].map(m => text(m[0])), far = farOf(id);
        const want = [END[id][0] + ' ' + who + ' ' + SHOW[id](lead[0])].concat(far.length ? [END[id][1] + ' ' + (far.length > 3 ? far.length + ' tied' : fnames(far)) + ' ' + SHOW[id](far[0])] : []);
        if (ends.join(' | ') !== want.join(' | ') || !inner.includes('<span class="t-sec">' + B.STATS[id].name + '</span>')) cardBad.push(id + ': "' + ends.join(' | ') + '" v "' + want.join(' | ') + '"');
      } else {
        const head = text((inner.match(/<span class="sx-c2">[\s\S]*?<\/b><\/span>/) || [''])[0]);
        if (head !== who + ' ' + SHOW[id](lead[0])) cardBad.push(id + ': "' + head + '" v "' + who + ' ' + SHOW[id](lead[0]) + '"');
      }
      const want = youWant(id, ME);
      const got = text((inner.match(/<span class="t-meta sx-cy">[\s\S]*$/) || [''])[0]);
      if (got !== want) youBad.push(id + ': "' + got + '" v "' + want + '"');
    });
  });
  check('L3 each group\'s cards in order, each card\'s leader (crest, first name, the number) the best by insights\' own tables, recomputed here', cardBad.length === 0, cardBad.slice(0, 4).join(' | '));
  check('L4 each card\'s one line for you: your place and your number with its unit, or "You lead"; Luck says lucky or unlucky in words; a Decisions card says where you sit from its good end', youBad.length === 0, youBad.slice(0, 4).join(' | '));
  check('L5 a card is one tap target and says nothing else: the stat, the leader (a Decisions card: its two ends, each labelled), your line; no Decisions card is named for one end', (page.match(/class="sx-card[" ]/g) || []).length === IDS.length && (page.match(/class="sx-card sx-ends"/g) || []).length === 3
    && /<span class="t-sec">Points left on the bench<\/span>/.test(page) && /<span class="t-sec">No-shows<\/span>/.test(page) && !/Fewest left on the bench|Fewest no-shows/.test(page) && /<span class="t-meta sx-ew">Fewest<\/span>[\s\S]*?<span class="t-meta sx-ew">Most<\/span>/.test(panel('decisions')));
  {
    /* the first-impression pass (7 Dec 2026): "Goals 137" read as 137 goals; the matchup's Match stats count goals */
    const want = { GKP: 'Points from goalkeepers', DEF: 'Points from defenders', MID: 'Points from midfielders', FWD: 'Points from forwards', goals: 'Points from goals', assists: 'Points from assists', cs: 'Points from clean sheets', bonus: 'Bonus points', defcon: 'Points from defensive contributions', cards: 'Points lost to cards' };
    const labs = Object.keys(want).filter(id => !page.includes('<span class="t-sec">' + want[id] + '</span>') || B.STATS[id].name !== want[id]);
    const units = [...page.matchAll(/<b class="t-fig sx-cv">([^<]*)<\/b>/g)].map(m => m[1]).filter(v => !/^[+\u2212]?\d+ pts?$|^\d+%$|^[+\u2212]?\d+\.\d$|^\d+-\d+-\d+$|^\d+$/.test(v));
    check('L9 a stat says what it counts ("Points from goals", never "Goals") and every points figure on a card carries its unit ("137 pts")', !labs.length && !units.length && !/<span class="t-sec">(Goals|Assists|Clean sheets|Bonus|Cards|Goalkeepers)<\/span>/.test(page) && [...page.matchAll(/<b class="t-fig sx-cv">([^<]*)<\/b>/g)].filter(m => / pts?$/.test(m[1])).length === 13 + (farOf('bench').length ? 1 : 0) + (farOf('moves').length ? 1 : 0), labs.concat(units).join(' | '));
  }
  check('L6 the cut: no crest picker, Lineup %, xP luck, all-play table, bonus list, free agents, Running hot or per-manager hub', !/Lineup %|xP luck|Running hot|Due: free agents|Scored for|ix-pk|All-play and luck|Pick quality/.test(text(page)) && (text(page).match(/\bLuck\b/g) || []).length === 1);
  {
    /* wave 15: the address names the group (the router hands render() the sub-page); the page keeps none of its own, so
       the next draw without one is Results again. It was: a tap showed the group in place and module memory held it */
    const sc = P.render('scoring'), again = P.render();
    const on = h => (h.match(/data-sx-tab="(\w+)" aria-controls="sx-g-\w+" aria-selected="true" class="on"/g) || []).map(x => /data-sx-tab="(\w+)"/.exec(x)[1]).join();
    const open = h => GROUPS.map(([id]) => id).filter(id => !new RegExp('data-sx-grp="' + id + '" role="tabpanel" aria-labelledby="sx-t-' + id + '" hidden>').test(h)).join();
    A.ctx.location.hash = '#/stats/results';
    const went = M['pages/stats'].openGroup('scoring'), at = A.ctx.location.hash, none = M['pages/stats'].openGroup('nonsense');
    check('L7 a tab shows its group and hides the others: the group is the address\'s (render\'s sub-page), a tap sets the address, and the page keeps and stores nothing', on(sc) === 'scoring' && open(sc) === 'scoring' && on(again) === 'results' && open(again) === 'results' && went === true && at === '#/stats/scoring' && none === false && A.ctx.location.hash === '#/stats/scoring' && !Object.keys(A.store).some(k => /stat|ix|grp/i.test(k)), [on(sc), open(sc), on(again), at].join(' | '));
  }

  {
    /* every manager as you: the line on every card and the marked row on every sheet */
    const miss = [];
    TEAMS.forEach(t => {
      A.store['emt-myteam'] = t;
      IDS.forEach(id => {
        const want = youWant(id, t);
        if (text(V.youWords(id)) !== want) miss.push(first(t) + ' ' + id + ': ' + text(V.youWords(id)) + ' v ' + want);
        const rows = rowsOf(V.chart(id)).filter(x => x.you);
        if (rows.length !== 1 || rows[0].name !== first(t)) miss.push(first(t) + ' ' + id + ': marked ' + rows.map(x => x.name).join());
      });
    });
    A.store['emt-myteam'] = ME;
    check('L8 every manager as you: his line on every card ("You lead" where he leads) and his row alone marked on every sheet', miss.length === 0, miss.slice(0, 3).join(' | '));
  }

  /* ---------- K every stat sheet ---------- */
  console.log('--- K the stat sheets');
  const leftOf = s => { const m = /left:(?:calc\()?([\d.]+)%[^;]*;width:(?:calc\()?([\d.]+)%/.exec(s); return m ? [+m[1], +m[2]] : null; };   /* a signed chart's bars keep 2 px off the axis (design D) */
  let bad = { ranks: [], you: [], def: [], gaps: [], scale: [], nan: [], name: [] };
  const sheets = {};
  IDS.forEach(id => {
    const h = V.sheet(id); sheets[id] = h;
    const rows = rowsOf(h), want = TEAMS.slice().sort((a, b) => (LOW[id] ? VAL[id](a) - VAL[id](b) : VAL[id](b) - VAL[id](a)) || rankOf(id, a) - rankOf(id, b));
    if (rows.length !== 8 || rows.some((r, i) => r.rank !== rankOf(id, TEAMS.find(t => first(t) === r.name)) || r.v !== SHOW[id](TEAMS.find(t => first(t) === r.name))) || rows.some((r, i) => i && better(id, VAL[id](TEAMS.find(t => first(t) === r.name)), VAL[id](TEAMS.find(t => first(t) === rows[i - 1].name))))) bad.ranks.push(id + ': ' + rows.map(r => r.rank + ' ' + r.name + ' ' + r.v).join(', '));
    if (rows.filter(r => r.you).map(r => r.name).join() !== first(ME) || !rows.find(r => r.you).bar.includes('class="' + (VAL[id](ME) < 0 ? 'neg me' : 'me') + '"') && VAL[id](ME) !== 0) bad.you.push(id);
    const def = (h.match(/<p class="t-meta sx-def">([^<]*)<\/p>/) || [])[1] || '';
    if (!def || !/\.$/.test(def) || def.split('. ').length > 1 || def.length > 140) bad.def.push(id + ': ' + def);
    const yg = text((h.match(/<span class="t-meta sx-yg">[\s\S]*?<\/span><\/div>/) || [''])[0]);
    const lead = leadOf(id), r = rankOf(id, ME), shown = t => (id === 'ap' ? Math.round(VAL.ap(t) * 100) : VAL[id](t));
    /* a share's gap is in percentage points, said "points" (Parker's review, 8 Dec 2026: "34 points behind CJ", never "34%") */
    const UNIT = { ap: ' points', close: ' points', luck: '', noshow: '' }, unitOf = x => (id in UNIT ? (UNIT[id] === ' points' && x === '1' ? ' point' : UNIT[id]) : x === '1' ? ' pt' : ' pts');
    const gapW = d => { const x = id === 'luck' ? (Math.round(d * 10) / 10).toFixed(1) : String(Math.round(d)); return x + unitOf(x); };
    const others = TEAMS.filter(t => t !== ME).sort((a, b) => rankOf(id, a) - rankOf(id, b));
    const first2 = r === 1 ? (lead.length > 1 ? 'Level with ' + fnames(lead.filter(t => t !== ME)) : gapW(Math.abs(shown(ME) - shown(others[0]))) + (LOW[id] ? ' fewer than ' : ' ahead of ') + first(others[0]))
      : gapW(Math.abs(shown(lead[0]) - shown(ME))) + (LOW[id] ? ' more than ' : ' behind ') + fnames(lead);
    if (id === 'luck') {
      /* Luck in plain words: lucky or unlucky by so many league points, then the luckiest and the unluckiest (never a race) */
      const v = Math.round(VAL.luck(ME) * 10) / 10, ord = TEAMS.slice().sort((a, b) => VAL.luck(b) - VAL.luck(a) || rankOf('luck', a) - rankOf('luck', b));
      const hi = I.leaders().stats.luck.order[0], lo = I.leaders().stats.luck.order[7];
      const want = [v > 0 ? 'Lucky by ' + Math.abs(v).toFixed(1) + ' league point' + (Math.abs(v) === 1 ? '' : 's') : v < 0 ? 'Unlucky by ' + Math.abs(v).toFixed(1) + ' league point' + (Math.abs(v) === 1 ? '' : 's') : 'Neither lucky nor unlucky']
        .concat(hi !== ME ? ['luckiest ' + first(hi) + ' ' + sgn(VAL.luck(hi), 1)] : []).concat(lo !== ME && lo !== hi ? ['unluckiest ' + first(lo) + ' ' + sgn(VAL.luck(lo), 1)] : []).join(' · ');
      if (yg !== want || VAL.luck(hi) !== Math.max(...TEAMS.map(VAL.luck)) || VAL.luck(lo) !== Math.min(...TEAMS.map(VAL.luck)) || /behind/.test(yg)) bad.gaps.push('luck: "' + yg + '" v "' + want + '"');
    } else if (!yg.startsWith(first2 + ' · ') || !/(above|below|fewer than|more than) the average$|on the average$/.test(yg)) bad.gaps.push(id + ': "' + yg + '" v "' + first2 + '"');
    /* one scale: a longer bar is a bigger number away from zero */
    const L2 = rows.map(rw => ({ v: VAL[id](TEAMS.find(t => first(t) === rw.name)), b: leftOf(rw.bar) }));
    const zeroOK = L2.filter(x => x.v === 0).every(x => !x.b), mag = L2.filter(x => x.b).sort((a, b) => Math.abs(a.v) - Math.abs(b.v));
    if (!zeroOK || mag.some((x, i) => i && x.b[1] + 0.02 < mag[i - 1].b[1])) bad.scale.push(id);
    if (/\bNaN\b|\bundefined\b|\bnull\b|Infinity|\[object/.test(text(h)) || /[\u2013\u2014]/.test(h)) bad.nan.push(id);
    if (TEAMS.some(t => text(h).includes(un(t)))) bad.name.push(id);
  });
  check('K1 every stat sheet ranks all eight, best first (fewest first where the fewest is best), ties sharing a place, each number as the card shows it', bad.ranks.length === 0, bad.ranks.slice(0, 2).join(' | '));
  check('K2 you are marked: your row alone takes .you, your bar white on either side of zero (design D, 7 Dec 2026)', bad.you.length === 0, bad.you.join());
  check('K3 every stat has its one line definition (one sentence)', bad.def.length === 0, bad.def.join(' | '));
  check('K4 under your figure: the gap to the leader (or to the next one when you lead) and to the league\'s average, with the unit; Luck in words, lucky or unlucky by so many league points, with the luckiest and the unluckiest', bad.gaps.length === 0, bad.gaps.slice(0, 3).join(' | '));
  check('K5 the bars are on one scale: a longer bar is further from zero, no bar for a zero', bad.scale.length === 0, bad.scale.join());
  check('K6 no NaN, undefined, null or dash on any sheet; managers by first name, never a team name', !bad.nan.length && !bad.name.length, bad.nan.concat(bad.name).join());
  {
    const h = sheets.luck, def = (h.match(/<p class="t-meta sx-def">([^<]*)<\/p>/) || [])[1];
    /* design D (7 Dec 2026): the detail is a table, Table and All-play under their own heads (it was a sentence a row) */
    check('K7 Luck: League points above or below what your scores would have earned against all seven every gameweek; the detail is each manager\'s table points v all-play points in two columns under their heads, and the difference is the Luck shown', def === 'League points above or below what your scores would have earned against all seven managers every gameweek.' && /<div class="sx-dt sx-tbl" role="table"[^>]*><div class="sx-th t-th" role="row"><span><\/span><span role="columnheader">Manager<\/span><span role="columnheader">Table<\/span><span role="columnheader">All-play<\/span><\/div>/.test(h) && TEAMS.every(t => { const X = TB.teams[t]; return h.includes('<b class="t-lab sx-dn" role="cell">' + first(t) + '</b><b class="t-sfig sx-dc" role="cell">' + X.real.pts + '</b><b class="t-sfig sx-dc lo" role="cell">' + X.ap.pts.toFixed(1) + '</b>') && Math.abs(Math.round((X.real.pts - X.ap.pts) * 10) / 10 - X.luck.sched) < 1e-9; }));
  }
  {
    const PL = I.players().teams, okPos = ['GKP', 'DEF', 'MID', 'FWD'].every(k => TEAMS.every(t => { const top = PL[t].filter(p => p.pos === k && p.pts)[0], h = sheets[k];
      return top ? h.includes('data-open="player:' + top.code + '"') && new RegExp('<b class="t-lab sx-dn">' + first(t) + '</b><span class="sx-dl"><span class="sx-dli"><span class="t-meta">[^<]*</span><b class="t-sfig sx-df">' + pts(top.pts) + '</b>').test(h) && PL[t].filter(p => p.pos === k).every(p => p.pts <= top.pts) : h.includes(first(t) + '</b><span class="sx-dl"><span class="sx-dli"><span class="t-meta">None'); }));
    check('K8 Points by position: each manager\'s top scorer at that position for him, his points, the row opens him', okPos);
    const C = I.contributors().teams, okSrc = ['goals', 'assists', 'cs', 'bonus', 'defcon', 'cards'].every(k => TEAMS.every(t => { const list = C[t][k], top = list[0], h = sheets[k];
      const sum = list.reduce((s, p) => s + p.pts, 0);
      return sum === SO[t].v[k] && (top ? h.includes('data-open="player:' + top.code + '"') && list.every(p => Math.abs(p.pts) <= Math.abs(top.pts)) : true); }));
    check('K9 Where points came from: each manager\'s top contributor in the category, and the contributors add up to the category\'s points (cards: the biggest loss)', okSrc);
  }
  {
    const h = sheets.bench, def = (h.match(/<p class="t-meta sx-def">([^<]*)<\/p>/) || [])[1];
    const okCost = TEAMS.every(t => { const C = LU[t].cost, seg = h.slice(h.indexOf('<b class="t-lab sx-dn">' + first(t) + '</b>')).split('</div>')[0];
      return C.length ? C.every(w => seg.includes('GW' + w.gw + ' v ' + first(w.opp) + ': ' + { W: 'won', D: 'drew', L: 'lost' }[w.res] + ' <span class="n">' + w.act + '-' + w.op + '</span>, the best XI ' + { W: 'won', D: 'drew', L: 'lost' }[w.bestRes] + ' <span class="n">' + w.best + '-' + w.op + '</span>') && w.best > w.act) && (seg.match(/class="sx-dli"/g) || []).length === C.length : seg.includes('No result changed'); });
    check('K10 Points left on the bench: defined as the best legal XI\'s extra points after automatic subs (the XI that counted, so a sub who came on is not on the bench), fewest first; the detail is every result it cost', /best legal XI from your fifteen/.test(def) && /after automatic subs/.test(def) && /Fewest first · GW\d+/.test(h) && okCost);
    /* the bench figure counts the eleven whose points counted: GW Log's XI adds up to the H2H score in every finished week */
    const gl = g('D.gl'), fx = g('D.fx').filter(f => gws.includes(+f.GW)); let mism = 0;
    fx.forEach(f => [[f.Home, f['Home pts']], [f.Away, f['Away pts']]].forEach(([t, p]) => { const s = gl.filter(r => +r.GW === +f.GW && r.Team === t && r.Started === 'XI').reduce((a, r) => a + (+r['GW pts'] || 0), 0); if (s !== +p) mism++; }));
    check('K11 the XI behind the bench figure is the one that counted, auto-subs included: in every finished week it adds up to the H2H score (' + fx.length * 2 + ' team weeks)', mism === 0, mism + ' weeks differ');
  }
  {
    const h = sheets.moves, def = (h.match(/<p class="t-meta sx-def">([^<]*)<\/p>/) || [])[1];
    const words = m => m.ins.map(p => p.name).join(', ') + ' <span class="n">' + nm(m.inPts) + '</span> for ' + m.outs.map(p => p.name).join(', ') + ' <span class="n">' + nm(m.outPts) + '</span>';
    const tone = v => (v > 0 ? ' up' : v < 0 ? ' dn' : '');
    const bad2 = TEAMS.filter(t => { const T = MV[t], seg = un(h.slice(h.indexOf('<b class="t-lab sx-dn">' + first(t) + '</b>')).split('</div>')[0]);
      if (!T.done) return !/No (move finished yet|moves yet)/.test(seg);
      const one = x => '<b class="t-sfig sx-df' + tone(x.net) + '">' + spts(x.net) + '</b>';
      if (T.done === 1) return !seg.includes('Only move: ' + words(T.best) + '</span>' + one(T.best));
      return !(seg.includes('Best: ' + words(T.best) + '</span>' + one(T.best)) && seg.includes('Worst: ' + words(T.worst) + '</span>' + one(T.worst)) && T.best.net >= T.worst.net && T.best.net === Math.max(...I.moves().list.filter(m => m.team === t && !m.pending).map(m => m.net)));
    });
    check('K12 Transfers net: defined (in while in your squad, minus the outs over the same weeks); each manager\'s best and worst move with who came in, who went, their points and the net, a loss in red', /^What the players you brought in scored while in your squad, minus what the players you let go scored in those weeks\.$/.test(def) && bad2.length === 0, bad2.map(first).join());
    check('K13 a negative net shows which moves lost points: every move with a negative net is someone\'s worst, drawn red', TEAMS.every(t => { const T = MV[t]; return !T.worst || T.worst.net >= 0 || h.includes('<b class="t-sfig sx-df dn">' + spts(T.worst.net) + '</b>'); }));
  }
  {
    const h = sheets.close, RS2 = I.results();
    check('K14 Close games: your record in games decided by ' + RS2.close + ' or fewer, ranked by the league points they earned; the detail lists every close game', /decided by \d+ points or fewer, ranked by the league points they earned\./.test(h) && TEAMS.every(t => RS2.teams[t].weeks.filter(w => Math.abs(w.margin) <= RS2.close).every(w => h.includes('GW' + w.gw + ' ' + { W: 'won', D: 'drew', L: 'lost' }[w.res] + ' <span class="n">' + w.me + '-' + w.op + '</span>'))));
  }
  /* design D (7 Dec 2026): the average is a notch under its label above the chart, never a line through the bars, and a
   signed stat draws its zero axis on every row */
check('K15 the league\'s average: its label and notch above the bars, no line through them; a signed stat\'s axis at zero on every row', IDS.every(id => !/<u style="left:/.test(sheets[id]) && /<span class="t-meta sx-al[^"]*" style="left:[\d.]+%">Average /.test(sheets[id]) && (sheets[id].match(/<s class="sx-ax" style="left:/g) || []).length === (/class="sx-ch signed"/.test(sheets[id]) ? 8 : 0) && /class="sx-ch signed"/.test(sheets[id]) === TEAMS.some(t => VAL[id](t) < 0) && new RegExp('Average <span class="n">' + (id === 'ap' ? '\\d+%' : MINUS + '?\\d+\\.\\d') + '</span>').test(sheets[id])) && /class="sx-ch signed"/.test(sheets.luck));
  check('K16 an unknown stat is an empty state, not an error', /Stat not found/.test(V.sheet('nope')));

  /* ---------- G the League tab agrees ---------- */
  console.log('--- G the League tab agrees');
  const ap = M['pages/league/overview'].allPlayBlock();
  const lg = [...ap.matchAll(/<div class="lg-apr[^"]*"[^>]*>[\s\S]*?<b class="t-lab nm">([^<]*)<\/b>[\s\S]*?<b class="t-fig pc">(\d+)%<\/b>[\s\S]*?<span class="t-sfig lk[^"]*">([^<]*)<\/span><\/div>/g)].map(m => ({ name: un(m[1]), pc: m[2] + '%', luck: m[3] }));
  const chartV = id => { const o = {}; rowsOf(sheets[id]).forEach(r => { o[r.name] = r.v; }); return o; };
  const lk = chartV('luck'), apv = chartV('ap');
  check('G1 Luck on the stat sheet is the League table\'s Luck, manager by manager, the same number and the same name', lg.length === 8 && lg.every(r => lk[r.name] === r.luck) && /<span class="t-sec">Luck<\/span>/.test(land), lg.map(r => r.name + ' ' + r.luck + ' v ' + lk[r.name]).join(', '));
  check('G2 the all-play share is the League\'s, in the League\'s order', lg.every(r => apv[r.name] === r.pc) && rowsOf(sheets.ap).map(r => r.name).join() === lg.map(r => r.name).join(), lg.map(r => r.name + ' ' + r.pc + ' v ' + apv[r.name]).join(', '));
  const tb = M['pages/league/overview'].tableBlock(), myRow = (tb.split('<div class="lg-tr').find(x => x.includes('>' + un(ME).replace(/&/g, '&amp;') + '<') || x.includes('>' + ME + '<')) || '');
  check('G3 your record and place on Stats are the League table\'s', /<b class="pos t-sfig">(\d+)<\/b>/.test(myRow) && text(line).endsWith(ORD(+/<b class="pos t-sfig">(\d+)<\/b>/.exec(myRow)[1]) + ' · ' + (/<span class="rec t-sfig">([^<]+)<\/span>/.exec(myRow) || [])[1]));
  {
    /* League > Moves opens with the league's Transfers net as Stats has it, leader then you (the first-impression pass) */
    const nr = M['pages/league/moves'].netRow(), lead = leadOf('moves'), r = rankOf('moves', ME);
    const want = 'Transfers net ' + fnames(lead) + ' ' + SHOW.moves(lead[0]) + ' · ' + (r === 1 ? (lead.length > 1 ? 'You share the lead' : 'You lead') : 'You ' + ORD(r) + ', ' + SHOW.moves(ME));
    check('G5 League > Moves starts with one row of the league\'s Transfers net, the leader and you as the Stats card has them, opening its sheet', /^<a class="ms-stats lg-mvnet" href="#\/stats" data-open="stat:moves">/.test(nr) && text(nr) === want && M['pages/league/moves'].movesPage([]).indexOf(nr) === 0, text(nr) + ' v ' + want);
  }
  {
    const B2 = await boot(S.live(TABS), ME), L1 = I.leaders(), L2 = B2.M['data/insights'].leaders();
    check('G4 a live gameweek moves no season figure: the board is the same before the deadline and live', IDS.every(id => JSON.stringify(L1.stats[id].v) === JSON.stringify(L2.stats[id].v)) && L1.gws.join() === L2.gws.join());
  }

  /* ---------- N moving between the stats of a group ---------- */
  console.log('--- N the arrows and the swipe');
  {
    const ST = M['sheets/stat'], SH = ST.default;
    const on = {}, replaced = [], box = { replaceWith(f) { replaced.push(f); } };
    const el = { scrollTop: 120, __sx: false, addEventListener(t, f) { (on[t] = on[t] || []).push(f); }, querySelector: s => (s === '.sx-sheet' ? box : null), contains: () => false };
    const first0 = SH.render('pf'); SH.mount(el, 'pf');
    const tap = dir => on.click.forEach(f => f({ target: { closest: s => (s === '[data-sx-go]' ? { disabled: false, getAttribute: () => dir } : null) } }));
    const swipe = (dx, dy) => { on.touchstart.forEach(f => f({ touches: [{ clientX: 200, clientY: 300 }] })); on.touchend.forEach(f => f({ changedTouches: [{ clientX: 200 + dx, clientY: 300 + dy }] })); };
    const key = k => { let p = false; on.keydown.forEach(f => f({ key: k, target: {}, preventDefault() { p = true; } })); return p; };
    tap('next');
    const s1 = ST.showing(), r1 = replaced[replaced.length - 1];
    check('N1 the next arrow moves to the next stat of the group in place: All-play after Points scored, the body redrawn from the top, sliding in from the right', /data-stat="pf"/.test(first0) && s1 === 'ap' && /data-stat="ap"/.test(r1.html) && r1.cls.includes('sx-from-r') && el.scrollTop === 0);
    swipe(-80, 12); const s2 = ST.showing();
    swipe(14, 120); const s3 = ST.showing();
    swipe(90, 8); const s4 = ST.showing();
    check('N2 a swipe to the left moves on, one to the right moves back, a drag downwards does not move', s2 === 'luck' && s3 === 'luck' && s4 === 'ap', [s2, s3, s4].join());
    const k1 = key('ArrowRight'), k2 = key('ArrowRight'), k3 = key('ArrowRight');
    check('N3 the arrow keys walk the group and stop at its end (Close games is the last of Results)', k1 && k2 && !k3 && ST.showing() === 'close');
    check('N4 at the end the next arrow is off; a refresh redraws the stat on show, not the one it opened on', /<button type="button" class="sx-a" data-sx-go="next" disabled aria-label="No next stat">/.test(V.sheet('close')) && /data-stat="close"/.test(SH.render('pf')));
    SH.unmount(el);
    check('N5 closing forgets it: the next open starts on its own stat', ST.showing() === null && /data-stat="pf"/.test(SH.render('pf')));
    check('N6 every stat\'s arrows name their neighbours within its group, "2 of 6" in the head', GROUPS.every(([, lab, ids]) => ids.every((id, i) => { const h = sheets[id]; return h.includes('<span class="t-sec sx-k">' + lab + ' · ' + (i + 1) + ' of ' + ids.length + '</span>') && (i ? h.includes('aria-label="Previous: ' + un(B.label(ids[i - 1])) + '"') : /data-sx-go="prev" disabled/.test(h)) && (i < ids.length - 1 ? h.includes('aria-label="Next: ' + B.label(ids[i + 1]) + '"') : /data-sx-go="next" disabled/.test(h)); })));
    check('N7 the sheet slides up and a swipe down closes it as every sheet does; a drag that starts sideways is never a close', /swipeToClose\(sh\);/.test(MAIN) && /Math\.abs\(e\.touches\[0\]\.clientX - x0\) > Math\.max\(6, dy\)/.test(MAIN));
  }

  /* ---------- M the manager sheet's Overview (wave 11: the player sheet's shape) ---------- */
  console.log('--- M the manager sheet');
  {
    const MS = M['sheets/manager'], other = TEAMS.find(t => t !== ME), sb = MS.seasonBox(other), rec = g('mpxRecord')(other);
    const st = g('D.st').find(r => r.Team === other);
    check('M1 the Season box (the hero box): his place, W-D-L, points for and against as the table has them; his form; his Luck with lucky or unlucky in words and his all-play share as Stats shows them; a link to Stats',
      /^<section class="k-box hero"/.test(sb) && text(sb).includes(ORD(rec.pos) + ' Place ' + rec.w + '-' + rec.d + '-' + rec.l + ' W-D-L ' + (+st['Pts For']) + ' For ' + (+st['Pts Against']) + ' Against')
      && /<a class="k-box-a" href="#\/stats">Stats/.test(sb) && sb.includes('class="k-fs') && text(sb).includes('Luck ' + (luckW(VAL.luck(other)) === 'lucky' ? 'Lucky' : luckW(VAL.luck(other)) === 'unlucky' ? 'Unlucky' : 'Neither'))
      && sb.includes('<b class="t-sfig">' + SHOW.luck(other) + '</b>') && sb.includes('<b class="t-sfig">' + SHOW.ap(other) + '</b>'), text(sb));
    check('M2 the manager sheet no longer picks a Stats manager', !/data-ix-pick|pickStats/.test(MANAGER));
    /* you v him from your side: the two of you line by line, then the head to head (this season's record and points, all-time
       when earlier seasons add to it), the next meeting */
    const fx = g('D.fx'), bad3 = [];
    TEAMS.filter(t => t !== ME).forEach(t => {
      const met = fx.filter(f => g('fin')(f.Finished) && ((f.Home === ME && f.Away === t) || (f.Home === t && f.Away === ME)));
      let w = 0, d = 0, l = 0, pf = 0, pa = 0;
      met.forEach(f => { const my = +(f.Home === ME ? f['Home pts'] : f['Away pts']), his = +(f.Home === ME ? f['Away pts'] : f['Home pts']); pf += my; pa += his; if (my > his) w++; else if (my < his) l++; else d++; });
      const yb = MS.youBox(t), tx = text(yb), ra = g('mpxRecord')(ME), rb = g('mpxRecord')(t);
      if (!/^<section class="k-box ms-vs"/.test(yb) || !tx.startsWith('You v ' + first(t) + ' You ' + first(t) + ' ' + ORD(ra.pos) + ' Place ' + ORD(rb.pos) + ' ' + ra.w + '-' + ra.d + '-' + ra.l + ' W-D-L ' + rb.w + '-' + rb.d + '-' + rb.l)) bad3.push(first(t) + ': "' + tx.slice(0, 90) + '"');
      if (met.length && !tx.includes('Head to head ' + w + '-' + d + '-' + l + ' This season ' + pf + '-' + pa + ' Points')) bad3.push(first(t) + ': head to head "' + tx + '"');
      if (!met.length && /This season/.test(tx)) bad3.push(first(t) + ': a season record before a meeting');
      const ov = MS.default.render(t);
      if (!ov.includes(yb) || ov.indexOf('ms-vs') < ov.indexOf('<h2 class="t-sec">Season</h2>')) bad3.push(first(t) + ': not on the Overview under Season');
    });
    check('M3 the Overview\'s You v him: the two of you side by side (place, record, points, Luck, all-play), then the head to head from your side: this season\'s record and points, all-time when earlier seasons add to it', bad3.length === 0, bad3.slice(0, 3).join(' | '));
    const own = MS.default.render(ME);
    check('M4 your own sheet has no You v you', MS.youBox(ME) === '' && !/ms-vs/.test(own) && MS.h2hOf(ME) === null);
    /* the Squad tab (wave 11; Parker: "Sort by ICT index, highest form from 5 games average, minutes played last 5 games,
       season start % etc."): one row a rostered player, every figure recomputed here from the tabs */
    const PF = M['data/form'].playerForm;
    const sq = g('squadOf')(other), plr = g('D.plr'), gws = g('D.gwsByGw');
    const rowsOfSq = h => [...h.matchAll(/<div class="msq-r" role="row" data-open="player:(\d+)"[^>]*>[\s\S]*?<\/span>((?:<b class="t-cell[^"]*" role="cell">[^<]*<\/b>){5})/g)].map(m => ({ code: m[1], cells: [...m[2].matchAll(/<b class="t-cell( q)?( neg)?" role="cell">([^<]*)<\/b>/g)].map(c => ({ on: !c[1], neg: !!c[2], v: c[3] })) }));
    MS.SQ.key = 'ict'; MS.SQ.dir = -1;
    let tbl = MS.squadTable(other), rs = rowsOfSq(tbl);
    const want = code => {
      const P = plr.find(x => String(x.Code) === code), f5 = PF(code, 5), all = PF(code, 38);
      const ict = P && P.ICT !== '' && P.ICT != null ? (+P.ICT).toFixed(1) : null;
      const m = all.gws.reduce((t, x) => t + x.matches, 0), st = all.gws.reduce((t, x) => t + Math.min(x.starts, x.matches), 0);
      return [ict || '-', f5.gws.length ? NUMF.f1(f5.gws.reduce((t, x) => t + x.pts, 0) / f5.gws.length) : '-', f5.gws.length ? String(f5.gws.reduce((t, x) => t + x.mins, 0)) : '-', m ? Math.round(st / m * 100) + '%' : '-', NUMF.int(g('seasonTot')(sq.find(p => String(p.Code) === code)))];
    };
    const badSq = rs.filter(r => r.cells.map(c => c.v).join('|') !== want(r.code).join('|')).map(r => r.code + ': ' + r.cells.map(c => c.v).join('|') + ' v ' + want(r.code).join('|'));
    const ictV = rs.map(r => r.cells[0].v === '-' ? -1 : +r.cells[0].v);
    check('M5 the Squad table: every rostered player once, ICT index, form (points a gameweek over his last five), minutes over the last five, the share of his club\'s matches he started, season points, as the tabs have them; ICT most first by default, its column white and the rest grey',
      !!PF && rs.length === sq.length && new Set(rs.map(r => r.code)).size === sq.length && badSq.length === 0 && ictV.every((v, i) => !i || v <= ictV[i - 1]) && rs.every(r => r.cells[0].on && r.cells.slice(1).every(c => !c.on) && r.cells.every((c, k) => c.neg === ((k === 1 || k === 4) && NUMF.isNeg(c.v)))) && /aria-sort="descending"><button type="button" class="t-th msq-s on" data-ms-sort="ict"/.test(tbl), badSq.slice(0, 2).join(' | '));
    MS.SQ.key = 'form'; MS.SQ.dir = -1; tbl = MS.squadTable(other); rs = rowsOfSq(tbl);
    const fv = rs.map(r => r.cells[1].v === '-' ? -Infinity : NUMF.val(r.cells[1].v));
    MS.SQ.dir = 1; const up = rowsOfSq(MS.squadTable(other)), fu = up.map(r => r.cells[1].v).filter(v => v !== '-').map(NUMF.val);
    check('M6 a column\'s head sorts by it, most first, and again the other way; a player without the figure last either way; every head a button with what it sorts by',
      fv.every((v, i) => !i || v <= fv[i - 1]) && rs.every(r => r.cells[1].on && !r.cells[0].on) && fu.every((v, i) => !i || v >= fu[i - 1]) && (up.length && (up[up.length - 1].cells[1].v !== '-' || up.slice(-1).every(r => r.cells[1].v === '-')))
      && ['ict', 'form', 'min', 'start', 'pts'].every(k => tbl.includes('data-ms-sort="' + k + '" aria-label="Sort by ')), fv.join(','));
    MS.SQ.key = 'ict'; MS.SQ.dir = -1;
  }

  /* ---------- D the details that list each manager's top player: sorted, and named for what they are (wave 11) ---------- */
  {
    const bad = [];
    ['GKP', 'DEF', 'MID', 'FWD', 'goals', 'assists', 'cs', 'bonus', 'defcon', 'cards'].forEach(id => {
      const h = V.detail(id), figs = [...h.matchAll(/<b class="t-sfig sx-df">([^<]*)<\/b>/g)].map(m => Math.abs(+m[1].replace(/\u2212/, '-').replace(/ pts?$/, '')));
      if (figs.some((v, i) => i && v > figs[i - 1])) bad.push(id + ': ' + figs.join(','));
      if (!/^<div class="k-sec"><h2 class="t-sec">Each manager\u2019s /.test(h)) bad.push(id + ': ' + (h.match(/<h2 class="t-sec">([^<]*)/) || [])[1]);
      if ((h.match(/<div class="sx-d[ "]/g) || []).length !== 8) bad.push(id + ': not eight rows');
    });
    check('D1 each manager\'s top player, sorted by his figure (most first, points lost by size), under a title that says so ("Each manager\u2019s top scorer from goals"; it read "Most points from goals" in league order)', bad.length === 0, bad.slice(0, 3).join(' | '));
    const lk = V.chart('luck'), neg = [...lk.matchAll(/<i class="neg[^"]*" style="([^"]*)"/g)].map(m => m[1]);
    check('D2 a bar below zero is anchored at the axis, so its least length grows away from it; every bar at least 8 px (the +0.2 sliver)', neg.length > 0 && neg.every(x => /^right:calc\(/.test(x)) && /\.sx-b i\{min-width:8px\}/.test(rd('src/css/65-stats.css')));
  }

  /* ---------- B the open rows: what each manager's figure is made of (wave 11b, 8 Dec 2026) ----------
     Parker: "it would be interesting to be able to see a dropdown, like who has scored the most goals for CJ, the points
     breakdown ... for everything on the stats page." Every row of every stat sheet opens in place to its lines, and the
     lines add up to the row's figure, checked here for every stat and every manager against the numbers recomputed from
     the tabs and from insights' own tables (never one snapshot's values). */
  console.log('--- B the open rows');
  {
    const gl = g('D.gl'), fx = g('D.fx'), gwsBy = g('D.gwsByGw'), fset = new Set(gws), cm = I.closeMargin();
    const code = c => String(c == null ? '' : c).replace(/\.0$/, '');
    const fig = s => +String(s).replace(/\u2212/g, '-').replace(/ pts?$/, '').replace(/^\+/, '');
    const recOf = s => { const m = /^(\d+)-(\d+)-(\d+)$/.exec(String(s)); return m ? { w: +m[1], d: +m[2], l: +m[3] } : null; };
    /* a tray's lines: { lab, wide, meta (text), fig (text), lost, tone, open } */
    const tx = h => un(String(h).replace(/<[^>]+>/g, '')).replace(/&#160;/g, ' ').replace(/\s+/g, ' ').trim();
    const linesOf = h => [...h.matchAll(/<div class="sx-bi"([^>]*)>([\s\S]*?)<\/div>/g)].map(m => {
      const inner = m[2], f = /<b class="t-sfig sx-bf([^"]*)">([^<]*)<\/b>$/.exec(inner), body = f ? inner.slice(0, f.index) : inner;
      const wide = /^<span class="t-meta sx-bw">/.test(body), lab = (/^<b class="t-(?:lab sx-bn|sfig sx-bk)">([^<]*)<\/b>/.exec(body) || [])[1];
      return { lab: lab != null ? un(lab) : null, gw: /sx-bk/.test(body.slice(0, 40)), wide: wide ? tx(body) : null, meta: wide ? '' : tx(body.replace(/^<b[^>]*>[^<]*<\/b>/, '')), fig: f ? un(f[2]) : null, lost: !!f && / lost/.test(f[1]), tone: f ? (/ up/.test(f[1]) ? 'up' : / dn/.test(f[1]) ? 'dn' : '') : '', open: (/data-open="player:(\d+)"/.exec(m[1]) || [])[1] || null };
    });
    /* from the tabs: each finished week's scores, and his XI rows */
    const sc = {}; fx.filter(f => g('fin')(f.Finished) && fset.has(+f.GW)).forEach(f => { (sc[+f.GW] = sc[+f.GW] || {})[f.Home] = +f['Home pts']; sc[+f.GW][f.Away] = +f['Away pts']; });
    const oppOf = (t, gw) => { const f = fx.find(x => +x.GW === gw && (x.Home === t || x.Away === t)); return f ? (f.Home === t ? f.Away : f.Home) : null; };
    const week = (t, gw) => { const s = sc[gw], me = s[t], others = Object.keys(s).filter(u => u !== t); const w = others.filter(u => me > s[u]).length, d = others.filter(u => me === s[u]).length; const op = s[oppOf(t, gw)]; return { me, op, w, d, l: others.length - w - d, res: me > op ? 'W' : me < op ? 'L' : 'D', share: (w + d / 2) / others.length, luck: (me > op ? 3 : me === op ? 1 : 0) - 3 * (w + d / 2) / others.length }; };
    const xi = t => gl.filter(r => r.Team === t && r.Started === 'XI' && fset.has(+r.GW));
    const RESW = { W: 'won', D: 'drew', L: 'lost' };
    const bad = { sum: [], cap: [], rows: [], lines: [], counts: [] };
    IDS.forEach(id => {
      const h = V.chart(id);
      TEAMS.forEach((t, i) => {
        const L = linesOf(V.tray(id, t)), items = L.filter(x => x.wide == null && !/, not played yet$/.test(x.meta || '')), more = L.filter(x => x.wide != null && /^and \d+ (more|earlier)/.test(x.wide));
        const tag = id + ' ' + first(t);
        if (items.length > 9 || (more.length && items.length !== 8) || more.length > 1 || L.some(x => /\u2026|\.\.\./.test((x.wide || '') + x.meta))) bad.cap.push(tag + ': ' + items.length + ' lines, ' + more.length + ' more');
        const moreN = more.length ? +/^and (\d+)/.exec(more[0].wide)[1] : 0;
        /* the sum, in the row's own unit */
        if (id === 'ap') {
          const r = L.filter(x => x.fig).map(x => recOf(x.fig)), s = r.reduce((a, x) => ({ w: a.w + x.w, d: a.d + x.d, l: a.l + x.l }), { w: 0, d: 0, l: 0 }), A = TB.teams[t].ap;
          if (s.w !== A.w || s.d !== A.d || s.l !== A.l || Math.round((s.w + s.d / 2) / (s.w + s.d + s.l) * 100) + '%' !== SHOW.ap(t)) bad.sum.push(tag + ': ' + JSON.stringify(s) + ' v ' + SHOW.ap(t));
          items.forEach(x => { const W = week(t, +x.lab.slice(2)); if (x.fig !== W.w + '-' + W.d + '-' + W.l || x.meta !== W.me + (W.me === 1 ? ' pt' : ' pts')) bad.lines.push(tag + ' ' + x.lab + ': ' + x.meta + ' ' + x.fig); });
          if (items.map(x => +x.lab.slice(2)).join() !== gws.slice().reverse().slice(0, items.length).join()) bad.lines.push(tag + ': not newest first');
        } else if (id === 'luck') {
          const tenth = L.filter(x => x.fig).reduce((a, x) => a + Math.round(fig(x.fig) * 10), 0);
          if (tenth !== Math.round(VAL.luck(t) * 10)) bad.sum.push(tag + ': ' + tenth / 10 + ' v ' + SHOW.luck(t));
          const odd = gws.filter(gw => { const W = week(t, gw); return (W.res === 'W' && W.share < 0.5) || (W.res === 'L' && W.share > 0.5); });
          const shown = items.map(x => +x.lab.slice(2));
          if (shown.join() !== odd.slice().reverse().slice(0, shown.length).join() || (odd.length <= 9 && shown.length !== odd.length)) bad.lines.push(tag + ': weeks ' + shown.join() + ' v ' + odd.join());
          items.forEach(x => { const W = week(t, +x.lab.slice(2)); if (Math.abs(fig(x.fig) - W.luck) > 0.1 + 1e-9 || x.meta !== RESW[W.res] + ' ' + W.me + '-' + W.op + ', all-play ' + W.w + '-' + W.d + '-' + W.l || x.lost !== false) bad.lines.push(tag + ' ' + x.lab + ': ' + x.meta + ' ' + x.fig + ' v ' + W.luck.toFixed(2)); });
          const rest = gws.filter(gw => !shown.includes(gw)), tail = L[L.length - 1];
          if (rest.length && (!tail.wide || tail.wide !== (shown.length ? 'The other ' : 'All ') + rest.length + (rest.length === 1 ? ' week' : ' weeks') || Math.abs(fig(tail.fig) - rest.reduce((a, gw) => a + week(t, gw).luck, 0)) > 0.1 + 1e-9)) bad.lines.push(tag + ': the rest "' + tail.wide + ' ' + tail.fig + '"');
          if (!odd.length && !L.some(x => x.wide === 'No week stands out')) bad.lines.push(tag + ': no week stands out, unsaid');
        } else if (id === 'close') {
          const res = { W: 0, D: 0, L: 0 };
          items.forEach(x => { const r = /^(won|drew|lost) v /.exec(x.meta); if (r) res[{ won: 'W', drew: 'D', lost: 'L' }[r[1]]]++; const W = week(t, +x.lab.slice(2)); if (x.fig !== W.me + '-' + W.op || Math.abs(W.me - W.op) > cm || x.meta !== RESW[W.res] + ' v ' + first(oppOf(t, +x.lab.slice(2))) || x.lost !== (W.res === 'L')) bad.lines.push(tag + ' ' + x.lab + ': ' + x.meta + ' ' + x.fig); });
          more.forEach(x => { const r = recOf(x.fig); res.W += r.w; res.D += r.d; res.L += r.l; });
          if (res.W + '-' + res.D + '-' + res.L !== SHOW.close(t) || res.W * 3 + res.D !== VAL.close(t)) bad.sum.push(tag + ': ' + JSON.stringify(res) + ' v ' + SHOW.close(t));
          if (!items.length && !L.some(x => x.wide === 'No close games')) bad.lines.push(tag + ': none, unsaid');
        } else if (id === 'noshow') {
          if (items.length + moreN !== VAL.noshow(t) || (!VAL.noshow(t) && !L.some(x => x.wide === 'None'))) bad.sum.push(tag + ': ' + items.length + ' + ' + moreN + ' v ' + VAL.noshow(t));
          items.forEach(x => { const gw = +x.lab.slice(2), r = gl.find(r => r.Team === t && +r.GW === gw && r.Started === 'XI' && r.Player === x.meta); if (!r || +r['GW mins'] !== 0 || code(r.Code) !== x.open) bad.lines.push(tag + ' ' + x.lab + ' ' + x.meta); });
        } else {
          /* points, every other stat: the lines' figures add up to the row's points */
          const s = L.filter(x => x.fig != null).reduce((a, x) => a + fig(x.fig), 0);
          if (s !== VAL[id](t)) bad.sum.push(tag + ': ' + s + ' v ' + VAL[id](t));
        }
        /* the row opens to these lines: a button with aria-expanded, its lines hidden in the same list item */
        const li = (h.match(new RegExp('<div class="sx-li" role="listitem"[^>]*><button type="button" class="sx-r(?: you)?" data-sx-row="' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/&/g, '&amp;').replace(/'/g, '&#39;') + '" aria-expanded="false" aria-controls="(sx-o-' + id + '-\\d+)"[\\s\\S]*?<span class="sx-x" aria-hidden="true"><svg[\\s\\S]*?</svg></span></button><div class="sx-bd" id="([^"]+)" hidden>')) || []);
        if (!li[0] || li[1] !== li[2]) bad.rows.push(tag);
      });
    });
    /* the counts behind the points, recomputed from the tabs: GW Stats' own breakdown (Explain) of each XI row */
    const CK = { goals: 'goals_scored', assists: 'assists', cs: 'clean_sheets' }, PER = { bonus: 'bonus', defcon: 'defensive_contribution' };
    TEAMS.forEach(t => {
      const rows = xi(t);
      ['goals', 'assists', 'cs', 'bonus', 'defcon', 'cards'].forEach(id => {
        linesOf(V.tray(id, t)).filter(x => x.open).forEach(x => {
          let n = 0, y = 0, r = 0;
          rows.filter(rw => code(rw.Code) === x.open).forEach(rw => {
            const st = (gwsBy[+rw.GW] || {})[x.open]; if (!st || !st.Explain) return;
            const parts = String(st.Explain).split(',').map(p => p.trim().split(':')), sum = parts.reduce((a, p) => a + (+p[p.length - 1] || 0), 0);
            if (sum !== +rw['GW pts']) return;   /* a breakdown that does not add up: its points are "other" (insights' rule) */
            parts.forEach(p => { if (CK[id] === p[0]) n += +p[1]; if (PER[id] === p[0] && +p[2]) n++; if (p[0] === 'yellow_cards') y += +p[1]; if (p[0] === 'red_cards') r += +p[1]; });
          });
          const pl = (k, a, b) => k + ' ' + (k === 1 ? a : b);
          const want = { goals: pl(n, 'goal', 'goals'), assists: pl(n, 'assist', 'assists'), cs: pl(n, 'clean sheet', 'clean sheets'), bonus: 'in ' + pl(n, 'game', 'games'), defcon: 'in ' + pl(n, 'game', 'games'), cards: [y ? pl(y, 'yellow', 'yellows') : '', r ? pl(r, 'red', 'reds') : ''].filter(Boolean).join(', ') }[id];
          if (x.meta !== want) bad.counts.push(id + ' ' + first(t) + ' ' + x.lab + ': "' + x.meta + '" v "' + want + '"');
        });
        /* each player's points from the source are his, in his XI */
      });
      /* Points scored and the positions: each player's points in his XI and the weeks he was in it, from GW Log */
      ['pf', 'GKP', 'DEF', 'MID', 'FWD'].forEach(id => linesOf(V.tray(id, t)).filter(x => x.open).forEach(x => {
        const mine = rows.filter(rw => code(rw.Code) === x.open), p = mine.reduce((a, rw) => a + (+rw['GW pts'] || 0), 0);
        if (fig(x.fig) !== p || x.meta !== mine.length + (mine.length === 1 ? ' week' : ' weeks') || (id !== 'pf' && mine.some(rw => rw.Pos !== id))) bad.counts.push(id + ' ' + first(t) + ' ' + x.lab + ': ' + x.meta + ' ' + x.fig + ' v ' + mine.length + ' weeks ' + p);
      }));
      /* the positions list every player he fielded there; Points scored every one who scored */
      ['GKP', 'DEF', 'MID', 'FWD'].forEach(id => { const k = new Set(rows.filter(rw => rw.Pos === id).map(rw => code(rw.Code))).size, L = linesOf(V.tray(id, t)), sh = L.filter(x => x.open).length, mr = L.find(x => x.wide && /^and \d+ more/.test(x.wide)); if (sh + (mr ? +/\d+/.exec(mr.wide)[0] : 0) !== k) bad.counts.push(id + ' ' + first(t) + ': ' + sh + ' shown of ' + k); });
    });
    check('B1 every row of every stat sheet is a button with aria-expanded="false" that controls its lines, drawn hidden in the same list item, with a chevron', bad.rows.length === 0, bad.rows.slice(0, 4).join(' | '));
    check('B2 THE SUM: for every stat and every manager the open row\'s figures add up to the row\'s figure (points; the all-play records to the season\'s and its share; Luck\'s tenths to the tenth shown; close games\' results to the record; one line a no-show)', bad.sum.length === 0, bad.sum.slice(0, 4).join(' | '));
    check('B3 the first eight and "and N more" (or "earlier") with the rest summed, nine shown whole; never an ellipsis', bad.cap.length === 0, bad.cap.slice(0, 4).join(' | '));
    check('B4 the week lines are the tabs\' own: All-play his score and record each week, newest first; Luck the wins that would have lost most of the time and the losses that would have won most, each within a tenth, the rest summed; close games by ' + cm + ' or fewer with the result and the score (a loss regular); each no-show his XI row with no minute', bad.lines.length === 0, bad.lines.slice(0, 4).join(' | '));
    check('B5 a player\'s line: his points in your XI and the weeks he was in it (Points scored, positions, every player you fielded there), and the count behind a source\'s points from FPL\'s own breakdown (goals, assists, clean sheets, the games with bonus or DefCon, yellows and reds)', bad.counts.length === 0, bad.counts.slice(0, 4).join(' | '));
    /* the lines in words, on the shapes Parker gave ("Haaland 48 pts, 12 goals"; "GW14 6-0-1, 52 pts") */
    {
      const top = TEAMS.map(t => linesOf(V.tray('goals', t)).find(x => x.open)).filter(Boolean)[0], ap = linesOf(V.tray('ap', ME))[0];
      const bn = TEAMS.map(t => [t, linesOf(V.tray('bench', t)).find(x => x.lab)]).find(x => x[1]), mv = TEAMS.map(t => [t, linesOf(V.tray('moves', t)).find(x => x.lab && x.fig)]).find(x => x[1]);
      const bw = bn && LU[bn[0]].weeks.find(w => 'GW' + w.gw === bn[1].lab), mm = mv && I.moves().list.find(m => m.team === mv[0] && !m.pending && mv[1].meta === m.ins.map(p => p.name).join(', ') + ' ' + m.inPts + ' for ' + m.outs.map(p => p.name).join(', ') + ' ' + m.outPts);
      check('B6 the lines in words: a player, his count and his points ("12 goals 48 pts"), a week, his score and his record ("GW14 52 pts 6-0-1"), the bench\'s week with who was left out for whom and the points it cost, a move\'s in for out with both sides\' points and its net (a loss red)',
        !!top && /^\d+ goals?$/.test(top.meta) && / pts?$/.test(top.fig) && !!ap && /^GW\d+$/.test(ap.lab) && /^\d+ pts?$/.test(ap.meta) && /^\d+-\d+-\d+$/.test(ap.fig)
        && !!bw && bn[1].meta === bw.benched.map(p => p.name + ' ' + nm(p.pts)).join(', ') + ' for ' + bw.started.map(p => p.name + ' ' + nm(p.pts)).join(', ') && fig(bn[1].fig) === bw.left
        && !!mm && fig(mv[1].fig) === mm.net && mv[1].lab === (mm.window.length > 1 ? 'GW' + mm.window[0] + '-' + mm.window[mm.window.length - 1] : 'GW' + mm.window[0]) && mv[1].tone === (mm.net > 0 ? 'up' : mm.net < 0 ? 'dn' : ''), JSON.stringify([top, ap, bn && bn[1], mv && mv[1]]).slice(0, 300));
    }
    /* opening and closing in place: the sheet's own handler, nothing redrawn */
    {
      const ST = M['sheets/stat'], SH = ST.default, on = {}, el = { scrollTop: 0, __sx: false, addEventListener(t, f) { (on[t] = on[t] || []).push(f); }, querySelector: s => (s === '.sx-sheet' ? { replaceWith() { } } : null), contains: () => false };
      const row = t => { const box = { hidden: true }, cls = new Set(), at = { 'data-sx-row': t, 'aria-expanded': 'false' };
        const btn = { getAttribute: k => at[k], setAttribute: (k, v) => { at[k] = v; }, parentElement: { querySelector: s => (s === '.sx-bd' ? box : null), classList: { toggle: (c, v) => (v ? cls.add(c) : cls.delete(c)) } } };
        return { btn, box, cls, at }; };
      const tap = r => on.click.forEach(f => f({ target: { closest: s => (s === '[data-sx-row]' ? r.btn : null) } }));
      SH.render('goals'); SH.mount(el, 'goals');
      const a = row(TEAMS[0]), b = row(TEAMS[3]);
      tap(a); const one = a.at['aria-expanded'] === 'true' && a.box.hidden === false && a.cls.has('open');
      tap(b); const two = ST.opened().length === 2 && b.box.hidden === false && a.box.hidden === false;
      const redraw = SH.render('goals'), both = [TEAMS[0], TEAMS[3]].every(t => redraw.includes('data-sx-row="' + t.replace(/&/g, '&amp;').replace(/'/g, '&#39;') + '" aria-expanded="true"')) && (redraw.match(/aria-expanded="true"/g) || []).length === 2 && (redraw.match(/<div class="sx-bd" id="[^"]+">/g) || []).length === 2;
      tap(a); const shut = a.at['aria-expanded'] === 'false' && a.box.hidden === true && !a.cls.has('open') && ST.opened().join() === TEAMS[3];
      check('B7 a tap opens a row in place and a second tap closes it; more than one open at once; a refresh draws the open rows open again; the sheet is never redrawn by a tap', one && two && both && shut && el.scrollTop === 0, [one, two, both, shut].join());
      on.click.forEach(f => f({ target: { closest: s => (s === '[data-sx-go]' ? { disabled: false, getAttribute: () => 'next' } : null) } }));
      check('B8 moving to the next stat starts with every row closed, and closing the sheet forgets them', ST.showing() === 'assists' && ST.opened().length === 0 && !/aria-expanded="true"/.test(SH.render('goals')) && (SH.unmount(el), ST.opened().length === 0));
    }
    const CSS2 = bare(rd('src/css/23-stats.css'));
    check('B9 the lines sit under the row inside the same box, in his crest lane, their figures in the row\'s figure column; hidden takes no room; the row a button with a focus ring and the chevron turning when open',
      /\.sx-li\{grid-column:1 \/ -1;display:grid;[^}]*grid-template-columns:subgrid\}/.test(CSS2) && /\.sx-bd\{grid-column:1 \/ -1;[^}]*grid-template-columns:subgrid;[^}]*box-shadow:inset 3px 0 0 var\(--mc\)\}/.test(CSS2) && /\.sx-bd\[hidden\]\{display:none\}/.test(CSS2)
      && /\.sx-bs\{grid-column:3 \/ 6;/.test(CSS2) && /button\.sx-r:focus-visible\{outline:/.test(CSS2) && /\.sx-r\[aria-expanded="true"\] \.sx-x\{transform:rotate\(180deg\)\}/.test(CSS2) && /\.sx-ch\{display:grid;grid-template-columns:max-content 22px max-content minmax\(0,1fr\) max-content max-content;/.test(CSS2));
    {
      const T1 = B.tenths([0.15, 0.15, 0.15], 0.4), T2 = B.tenths([1 / 3, 1 / 3, 1 / 3], 1), T3 = B.tenths([2.14, -1.71, 0.21], 0.6);
      const ok = (T, parts, total) => Math.round(T.reduce((a, x) => a + x, 0) * 10) === Math.round(total * 10) && T.every((x, i) => Math.abs(x - parts[i]) <= 0.1 + 1e-9);
      check('B11 Luck\'s tenths add up to the tenth the row shows, each within a tenth of its own value (three equal parts of 0.4; thirds of 1)', ok(T1, [0.15, 0.15, 0.15], 0.4) && ok(T2, [1 / 3, 1 / 3, 1 / 3], 1) && ok(T3, [2.14, -1.71, 0.21], 0.6), [T1, T2, T3].join(' | '));
    }
    {
      /* a week whose GW Log XI does not add up to the score (none on the demo): taken 3 points off one XI row here */
      const orig = g('D.gl'), t = TEAMS[2], gw = gws[gws.length - 1], idx = orig.findIndex(r => r.Team === t && +r.GW === gw && r.Started === 'XI');
      A.ctx.__gl = orig.map((r, i) => (i === idx ? Object.assign({}, r, { 'GW pts': String(+r['GW pts'] - 3) }) : r)); g('D.gl = __gl');
      const L = linesOf(V.tray('pf', t)), s = L.filter(x => x.fig != null).reduce((a, x) => a + fig(x.fig), 0), gapL = L.find(x => x.lab === 'GW' + gw);
      A.ctx.__gl = orig; g('D.gl = __gl');
      check('B12 Points scored says exactly why when a week\'s GW Log XI falls short of the score ("GW' + gw + ' the score N, the GW Log XI N minus 3, +3 pts"), and the lines still add up', !!gapL && gapL.fig === '+3 pts' && /^the score \d+, the GW Log XI \d+$/.test(gapL.meta) && s === VAL.pf(t) && linesOf(V.tray('pf', t)).every(x => !/GW Log/.test(x.meta)), JSON.stringify(gapL) + ' ' + s + ' v ' + VAL.pf(t));
    }
    check('B10 the gallery and the contrast audit open a row on every stat sheet', [G, AUD].every(s => /\[data-sx-row\]/.test(s) && /a row open/.test(s)));
  }

  console.log(fails ? '\n' + fails + ' FAILED' : '\nALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
