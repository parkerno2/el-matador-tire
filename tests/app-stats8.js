// Stats, league-first (wave 8, 6 Dec 2026). Parker: "I would have to go through eight different pages to see who's
// earned the most points for goals and assists and cards ... people want to see how they stack up against others";
// "something you can click into and swipe out of, almost like a player [sheet]"; "People like the luck figure for sure
// ... It just needs to be defined a little bit more". Plain Node, no network: the engine (core.gen.js under the demo's
// LEAGUE header) and the real modules (ui, kit, context, data/insights, pages/stats/*, sheets/stat, sheets/manager,
// pages/league/overview) in a vm on the demo's frozen tabs, before the deadline and live (tests/fixtures/matchday-states.js).
//   W  the wiring: one address (#/stats; every old view lands there), no picker and nothing saved, the sheet registered,
//      the stylesheet tokens only, the walkers;
//   L  the landing: your line, four groups under underline tabs, a card per stat whose leader and "you" line equal the
//      numbers recomputed here from insights' own tables (not from leaders());
//   K  every stat sheet: its one line definition, your figure with your place and the gaps, all eight ranked with you
//      marked and the bars on one scale, the detail for everyone (the top scorer, the top contributor, the moves, the
//      results the bench cost);
//   G  the League tab agrees: Luck, the all-play share and your record are the League table's;
//   N  the arrows, the arrow keys and a sideways swipe move to the next stat of the group, in place;
//   M  the manager sheet's Stats row.
//   node tests/app-stats8.js
const fs = require('fs'), vm = require('vm'), path = require('path');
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
check('W2 Stats is one address: no sub-pages, so #/stats/results and every old view land on #/stats; League > Stats moved there too', /subs: \[\],/.test(PAGE) && /if \(!subs\.length\) return \{ page, sub: '', args: \[\], moved: !!to \};/.test(MAIN) && /'league\/stats': \['stats'\]/.test(MAIN) && /const canon = '#\/' \+ r\.page \+ \(r\.sub \? '\/' \+ r\.sub : ''\)/.test(MAIN));
check('W3 the stat sheet is registered like the others', /import stat from '\.\/stat\.js';/.test(rd('src/sheets/index.js')) && /export const SHEETS = \{[^}]*\bstat\b[^}]*\};/.test(rd('src/sheets/index.js')));
const cssBare = bare(CSS);
check('W4 23-stats.css is tokens only (no hex, no rgb), no purple token, nothing under 11 px, and sorts before 65-stats.css', !/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(cssBare) && !/--p[0-9]{3}\b|--acc\b/.test(cssBare) && !/font(?:-size)?:[^;}]*?\b(?:[0-9]|10)(?:\.\d+)?px/.test(cssBare) && (() => { const f = fs.readdirSync(path.join(MW, 'src/css')).filter(x => x.endsWith('.css')).sort(); return f.indexOf('23-stats.css') > -1 && f[f.length - 1] === '65-stats.css'; })());
check('W5 the bars: you --bar-you, the rest --bar-them, a negative --loss; your rows the raised surface and the white edge', /\.sx-b i\{[^}]*background:var\(--bar-them\)/.test(CSS) && /\.sx-b i\.me\{background:var\(--bar-you\)\}/.test(CSS) && /\.sx-b i\.neg\{background:var\(--loss\)\}/.test(CSS) && /\.sx-r\.you\{background:var\(--raised\);box-shadow:inset 3px 0 0 var\(--you\)\}/.test(CSS));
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
  'feed/showsync.js': { showSlot: () => null, showNoteHTML: () => '' }, 'feed/gwarticles.js': { newest: () => null, linesHTML: () => '', gwArticles: () => '' },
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
  ['ui.js', 'kit.js', 'context.js', 'data/insights.js', 'pages/stats/board.js', 'pages/stats/views.js', 'pages/stats.js', 'sheets/stat.js', 'sheets/manager.js', 'pages/league/overview.js'].forEach(f => { M[f.replace(/\.js$/, '')] = load(f); });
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
  const SHOW = { pf: t => String(VAL.pf(t)), ap: t => Math.round(VAL.ap(t) * 100) + '%', luck: t => sgn(VAL.luck(t), 1), close: t => { const c = RS[t].close; return c.w + '-' + c.d + '-' + c.l; }, bench: t => String(VAL.bench(t)), noshow: t => String(VAL.noshow(t)), moves: t => sgn(VAL.moves(t)) };
  IDS.forEach(id => { if (!SHOW[id]) SHOW[id] = t => nm(VAL[id](t)); });
  const better = (id, a, b) => (LOW[id] ? a < b : a > b);
  const rankOf = (id, t) => 1 + TEAMS.filter(u => better(id, VAL[id](u), VAL[id](t))).length;
  const leadOf = id => (id === 'ap' ? TB.order.ap : TB.order.real).filter(t => rankOf(id, t) === 1);   /* a shared lead in the table's order */
  const fnames = list => { const f = list.map(first); return f.length < 2 ? f.join('') : f.slice(0, -1).join(', ') + ' and ' + f[f.length - 1]; };

  const rowsOf = h => [...h.matchAll(/<div class="sx-r( you)?" role="listitem" aria-label="[^"]*"><span class="t-sfig sx-i">(\d+)<\/span>[\s\S]*?<b class="t-lab sx-n">([^<]*)<\/b><span class="sx-b" aria-hidden="true">([\s\S]*?)<\/span><b class="t-sfig sx-v">([^<]*)<\/b><\/div>/g)].map(m => ({ you: !!m[1], rank: +m[2], name: un(m[3]), bar: m[4], v: m[5] }));
  /* ---------- L the landing ---------- */
  console.log('--- L the landing');
  const page = P.render(), land = page;
  check('L1 the page: the title row, your line, the four group tabs (Results first and on), one panel each with the other three hidden; no picker, no context strip, no pill row', /<h1 class="pt-t">Stats<\/h1>/.test(page) && /<div class="sx-me">/.test(page) && (page.match(/data-sx-tab="/g) || []).length === 4 && /<button type="button" role="tab" id="sx-t-results" data-sx-tab="results" aria-controls="sx-g-results" aria-selected="true" class="on"><span>Results<\/span><\/button>/.test(page) && GROUPS.every(([id]) => page.includes('data-sx-grp="' + id + '"')) && (page.match(/role="tabpanel"[^>]* hidden>/g) || []).length === 3 && !/data-ix-team|class="cx |<nav class="pills"/.test(page));
  const rl = g('mpxRecord')(ME), line = (page.match(/<div class="sx-me">[\s\S]*?<\/div>/) || [''])[0];
  check('L2 your line: your crest, your team and "5th · 6-0-7" as the table has them', text(line) === un(ME) + ' ' + ORD(rl.pos) + ' · ' + rl.w + '-' + rl.d + '-' + rl.l, text(line));
  const panel = id => (page.match(new RegExp('<section class="sx-grp" id="sx-g-' + id + '"[\\s\\S]*?</section>')) || [''])[0];
  let cardBad = [], youBad = [];
  GROUPS.forEach(([gid, , ids]) => {
    const cards = [...panel(gid).matchAll(/<button type="button" class="sx-card" data-open="stat:(\w+)"[^>]*>([\s\S]*?)<\/button>/g)];
    if (cards.map(c => c[1]).join() !== ids.join()) cardBad.push(gid + ': ' + cards.map(c => c[1]).join());
    cards.forEach(([, id, inner]) => {
      const lead = leadOf(id), who = lead.length > 3 ? lead.length + ' tied' : fnames(lead);
      const head = text((inner.match(/<span class="sx-c2">[\s\S]*?<\/b><\/span>/) || [''])[0]);
      if (head !== who + ' ' + SHOW[id](lead[0])) cardBad.push(id + ': "' + head + '" v "' + who + ' ' + SHOW[id](lead[0]) + '"');
      const r = rankOf(id, ME), want = r === 1 ? (lead.length > 1 ? 'You share the lead' : 'You lead') : 'You ' + ORD(r) + ', ' + SHOW[id](ME);
      const got = text((inner.match(/<span class="t-meta sx-cy">[\s\S]*?<\/span><\/span>|<span class="t-meta sx-cy">[^<]*<\/span>/) || [''])[0]);
      if (got !== want) youBad.push(id + ': "' + got + '" v "' + want + '"');
    });
  });
  check('L3 each group\'s cards in order, each card\'s leader (crest, first name, the number) the best by insights\' own tables, recomputed here', cardBad.length === 0, cardBad.slice(0, 4).join(' | '));
  check('L4 each card\'s one line for you: your place and your number, or "You lead"', youBad.length === 0, youBad.slice(0, 4).join(' | '));
  check('L5 a card is one tap target and says nothing else: the stat, the leader, your line; a stat where the fewest is best says so', (page.match(/class="sx-card"/g) || []).length === IDS.length && /<span class="t-sec">Fewest left on the bench<\/span>/.test(page) && /<span class="t-sec">Fewest no-shows<\/span>/.test(page));
  check('L6 the cut: no crest picker, Lineup %, xP luck, all-play table, bonus list, free agents, Running hot or per-manager hub', !/Lineup %|xP luck|Running hot|Due: free agents|Scored for|ix-pk|All-play and luck|Pick quality/.test(text(page)) && (text(page).match(/\bLuck\b/g) || []).length === 1);
  {
    const root = { q: [], querySelectorAll(sel) { return sel === '[data-sx-tab]' ? GROUPS.map(([id]) => ({ id, cls: new Set(), attrs: {}, getAttribute: () => id, classList: { toggle(c, on) { this.o = on; } }, setAttribute(k, v) { this.attrs[k] = v; } })) : GROUPS.map(([id]) => ({ id, hidden: false, getAttribute: () => id })); } };
    const tabs = root.querySelectorAll('[data-sx-tab]'), panels = root.querySelectorAll('[data-sx-grp]');
    root.querySelectorAll = sel => (sel === '[data-sx-tab]' ? tabs : panels);
    M['pages/stats'].show(root, 'scoring');
    const again = P.render();
    check('L7 a tab shows its group and hides the others; the group is held for a redraw and never stored', panels.filter(p => !p.hidden).map(p => p.id).join() === 'scoring' && tabs.find(t => t.id === 'scoring').attrs['aria-selected'] === 'true' && M['pages/stats'].group() === 'scoring' && /data-sx-tab="scoring" aria-controls="sx-g-scoring" aria-selected="true" class="on"/.test(again) && !Object.keys(A.store).some(k => /stat|ix|grp/i.test(k)));
    M['pages/stats'].show(root, 'results');
  }

  {
    /* every manager as you: the line on every card and the marked row on every sheet */
    const miss = [];
    TEAMS.forEach(t => {
      A.store['emt-myteam'] = t;
      IDS.forEach(id => {
        const r = rankOf(id, t), lead = leadOf(id), want = r === 1 ? (lead.length > 1 ? 'You share the lead' : 'You lead') : 'You ' + ORD(r) + ', ' + SHOW[id](t);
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
  const leftOf = s => { const m = /left:([\d.]+)%;width:([\d.]+)%/.exec(s); return m ? [+m[1], +m[2]] : null; };
  let bad = { ranks: [], you: [], def: [], gaps: [], scale: [], nan: [], name: [] };
  const sheets = {};
  IDS.forEach(id => {
    const h = V.sheet(id); sheets[id] = h;
    const rows = rowsOf(h), want = TEAMS.slice().sort((a, b) => (LOW[id] ? VAL[id](a) - VAL[id](b) : VAL[id](b) - VAL[id](a)) || rankOf(id, a) - rankOf(id, b));
    if (rows.length !== 8 || rows.some((r, i) => r.rank !== rankOf(id, TEAMS.find(t => first(t) === r.name)) || r.v !== SHOW[id](TEAMS.find(t => first(t) === r.name))) || rows.some((r, i) => i && better(id, VAL[id](TEAMS.find(t => first(t) === r.name)), VAL[id](TEAMS.find(t => first(t) === rows[i - 1].name))))) bad.ranks.push(id + ': ' + rows.map(r => r.rank + ' ' + r.name + ' ' + r.v).join(', '));
    if (rows.filter(r => r.you).map(r => r.name).join() !== first(ME) || !rows.find(r => r.you).bar.includes('class="' + (VAL[id](ME) < 0 ? 'neg' : 'me') + '"') && VAL[id](ME) !== 0) bad.you.push(id);
    const def = (h.match(/<p class="t-meta sx-def">([^<]*)<\/p>/) || [])[1] || '';
    if (!def || !/\.$/.test(def) || def.split('. ').length > 1 || def.length > 140) bad.def.push(id + ': ' + def);
    const yg = text((h.match(/<span class="t-meta sx-yg">[\s\S]*?<\/span><\/div>/) || [''])[0]);
    const lead = leadOf(id), r = rankOf(id, ME), shown = t => (id === 'ap' ? Math.round(VAL.ap(t) * 100) : VAL[id](t));
    const gapW = d => (id === 'luck' ? (Math.round(d * 10) / 10).toFixed(1) : String(Math.round(d))) + (id === 'ap' ? '%' : id === 'close' ? ' points' : '');
    const others = TEAMS.filter(t => t !== ME).sort((a, b) => rankOf(id, a) - rankOf(id, b));
    const first2 = r === 1 ? (lead.length > 1 ? 'Level with ' + fnames(lead.filter(t => t !== ME)) : gapW(Math.abs(shown(ME) - shown(others[0]))) + (LOW[id] ? ' fewer than ' : ' ahead of ') + first(others[0]))
      : gapW(Math.abs(shown(lead[0]) - shown(ME))) + (LOW[id] ? ' more than ' : ' behind ') + fnames(lead);
    if (!yg.startsWith(first2 + ' · ') || !/(above|below|fewer than|more than) the average$|on the average$/.test(yg)) bad.gaps.push(id + ': "' + yg + '" v "' + first2 + '"');
    /* one scale: a longer bar is a bigger number away from zero */
    const L2 = rows.map(rw => ({ v: VAL[id](TEAMS.find(t => first(t) === rw.name)), b: leftOf(rw.bar) }));
    const zeroOK = L2.filter(x => x.v === 0).every(x => !x.b), mag = L2.filter(x => x.b).sort((a, b) => Math.abs(a.v) - Math.abs(b.v));
    if (!zeroOK || mag.some((x, i) => i && x.b[1] + 0.02 < mag[i - 1].b[1])) bad.scale.push(id);
    if (/\bNaN\b|\bundefined\b|\bnull\b|Infinity|\[object/.test(text(h)) || /[\u2013\u2014]/.test(h)) bad.nan.push(id);
    if (TEAMS.some(t => text(h).includes(un(t)))) bad.name.push(id);
  });
  check('K1 every stat sheet ranks all eight, best first (fewest first where the fewest is best), ties sharing a place, each number as the card shows it', bad.ranks.length === 0, bad.ranks.slice(0, 2).join(' | '));
  check('K2 you are marked: your row alone takes .you, your bar white (red when negative)', bad.you.length === 0, bad.you.join());
  check('K3 every stat has its one line definition (one sentence)', bad.def.length === 0, bad.def.join(' | '));
  check('K4 under your figure: the gap to the leader (or to the next one when you lead) and to the league\'s average', bad.gaps.length === 0, bad.gaps.slice(0, 3).join(' | '));
  check('K5 the bars are on one scale: a longer bar is further from zero, no bar for a zero', bad.scale.length === 0, bad.scale.join());
  check('K6 no NaN, undefined, null or dash on any sheet; managers by first name, never a team name', !bad.nan.length && !bad.name.length, bad.nan.concat(bad.name).join());
  {
    const h = sheets.luck, def = (h.match(/<p class="t-meta sx-def">([^<]*)<\/p>/) || [])[1];
    check('K7 Luck: League points above or below what your scores would have earned against all seven every gameweek; the detail is each manager\'s table points v all-play points, and the difference is the Luck shown', def === 'League points above or below what your scores would have earned against all seven managers every gameweek.' && TEAMS.every(t => { const X = TB.teams[t]; return h.includes('<b class="t-lab sx-dn">' + first(t) + '</b><span class="sx-dl"><span class="sx-dli"><span class="t-meta"><span class="n">' + X.real.pts + '</span> in the table v <span class="n">' + X.ap.pts.toFixed(1) + '</span> all-play</span></span></span>') && Math.abs(Math.round((X.real.pts - X.ap.pts) * 10) / 10 - X.luck.sched) < 1e-9; }));
  }
  {
    const PL = I.players().teams, okPos = ['GKP', 'DEF', 'MID', 'FWD'].every(k => TEAMS.every(t => { const top = PL[t].filter(p => p.pos === k && p.pts)[0], h = sheets[k];
      return top ? h.includes('data-open="player:' + top.code + '"') && new RegExp('<b class="t-lab sx-dn">' + first(t) + '</b><span class="sx-dl"><span class="sx-dli"><span class="t-meta">[^<]*</span><b class="t-sfig sx-df">' + nm(top.pts) + '</b>').test(h) && PL[t].filter(p => p.pos === k).every(p => p.pts <= top.pts) : h.includes(first(t) + '</b><span class="sx-dl"><span class="sx-dli"><span class="t-meta">None'); }));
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
      const one = x => '<b class="t-sfig sx-df' + tone(x.net) + '">' + sgn(x.net) + '</b>';
      if (T.done === 1) return !seg.includes('Only move: ' + words(T.best) + '</span>' + one(T.best));
      return !(seg.includes('Best: ' + words(T.best) + '</span>' + one(T.best)) && seg.includes('Worst: ' + words(T.worst) + '</span>' + one(T.worst)) && T.best.net >= T.worst.net && T.best.net === Math.max(...I.moves().list.filter(m => m.team === t && !m.pending).map(m => m.net)));
    });
    check('K12 Transfers net: defined (in while in your squad, minus the outs over the same weeks); each manager\'s best and worst move with who came in, who went, their points and the net, a loss in red', /^What the players you brought in scored while in your squad, minus what the players you let go scored in those weeks\.$/.test(def) && bad2.length === 0, bad2.map(first).join());
    check('K13 a negative net shows which moves lost points: every move with a negative net is someone\'s worst, drawn red', TEAMS.every(t => { const T = MV[t]; return !T.worst || T.worst.net >= 0 || h.includes('<b class="t-sfig sx-df dn">' + sgn(T.worst.net) + '</b>'); }));
  }
  {
    const h = sheets.close, RS2 = I.results();
    check('K14 Close games: your record in games decided by ' + RS2.close + ' or fewer, ranked by the league points they earned; the detail lists every close game', /decided by \d+ points or fewer, ranked by the league points they earned\./.test(h) && TEAMS.every(t => RS2.teams[t].weeks.filter(w => Math.abs(w.margin) <= RS2.close).every(w => h.includes('GW' + w.gw + ' ' + { W: 'won', D: 'drew', L: 'lost' }[w.res] + ' <span class="n">' + w.me + '-' + w.op + '</span>'))));
  }
  check('K15 an average line through every bar and its label above them', IDS.every(id => (sheets[id].match(/<u style="left:/g) || []).length === 8 && new RegExp('Average <span class="n">' + (id === 'ap' ? '\\d+%' : MINUS + '?\\d+\\.\\d') + '</span>').test(sheets[id])));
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
  check('G3 your record and place on Stats are the League table\'s', /<b class="t-sfig">(\d+)<\/b>/.test(myRow) && text(line).endsWith(ORD(+/<b class="t-sfig">(\d+)<\/b>/.exec(myRow)[1]) + ' · ' + (/<span class="rec t-sfig">([^<]+)<\/span>/.exec(myRow) || [])[1]));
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

  /* ---------- M the manager sheet's Stats row ---------- */
  console.log('--- M the manager sheet');
  {
    const other = TEAMS.find(t => t !== ME), row = M['sheets/manager'].statsRow(other);
    check('M1 the manager sheet\'s Stats row opens #/stats with his Luck and all-play share as Stats and League show them; no manager is picked', row === '<a class="ms-stats" href="#/stats"><b class="t-lab">Stats</b><span class="t-meta">Luck <span class="n">' + SHOW.luck(other) + '</span> · all-play <span class="n">' + SHOW.ap(other) + '</span></span>' + M.ui.icon('chev', 14, 'currentColor', 2.2) + '</a>', row);
    check('M2 the manager sheet no longer picks a Stats manager', !/data-ix-pick|pickStats/.test(MANAGER));
  }

  console.log(fails ? '\n' + fails + ' FAILED' : '\nALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
