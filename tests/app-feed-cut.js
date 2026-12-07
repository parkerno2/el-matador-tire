// The Feed is cut (Parker, 5 Dec 2026: "cut the Feed entirely": the AI voice posts, the polls and reactions, the rumours,
// the press room; the Gameweek Show stays, and the recaps and previews stay, each on its gameweek). This suite holds:
//   R  no Feed route: no Feed page in the router, #/feed and its sub-addresses land on Home and an old article address
//      (#/feed/articles/<id>) on the article's own page (#/article/<recap|preview>/<id>), which lights Matchday;
//   M  no Feed row in the Menu, no post sheet, no unread dot or badge on the bottom bar;
//   H  Home under the matchups: the Gameweek Show's row and the newest recap or preview, one line each, two rows at most,
//      before the deadline and live; no voice post, no "Latest";
//   A  every article is reachable from its gameweek: each live one and each built-in page has a line on that week's
//      Gameweek screen; the commissioner's draft and failed ones show there for him alone;
//   G  nothing left behind: the Feed's modules and stylesheet are gone and nothing imports them; Jive's to-do on My team
//      stays (built from the data, not from a post) without the press room's line.
// Plain Node: the engine (core.gen.js) on the demo's frozen tabs in the states of tests/fixtures/matchday-states.js, and
// the real ui.js, kit.js, the Matchday pages and the article modules in a vm.   node tests/app-feed-cut.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (cond || info === undefined ? '' : '  ' + info)); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg/tools/matchweek');
const S = require('./fixtures/matchday-states.js');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const has = f => fs.existsSync(path.join(MW, f));
const L = require(path.join(MW, 'tools/league.js'));
const names = require(path.join(ROOT, 'fplgg/tools/demo/names.js')), build = require(path.join(ROOT, 'fplgg/tools/demo/build-demo.js'));
const CFG = L.load(), MAP = names.mapping(Object.keys(CFG.teams).map(t => ({ Team: t, Manager: CFG.teams[t].mgr })), build.leagueInitials(CFG), build.leagueShorts(CFG), CFG.aliases);
MAP.ban = names.banMap(CFG);
const ENGINE = L.header(names.anonymiseLeague(CFG, MAP)) + names.substituteCode(rd('core.gen.js'), MAP);
const TABS = S.read(path.join(ROOT, 'site/public/demo/data'));
const TEAM = TABS.managers.rows[0].Team;
const fileOf = n => String(n).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const MAIN = rd('src/main.js'), UIJS = rd('src/ui.js'), MENU = rd('src/sheets/menu.js'), SHEETS = rd('src/sheets/index.js'), HOME = rd('src/pages/matchday/home.js'), GW = rd('src/pages/matchday/gameweek.js');

/* an ES module as a function of its imports (the same transform as the Matchday suites) */
function modFn(src) {
  const out = [];
  const s = src.replace(/^import \* as (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2");')
    .replace(/^import \{([^}]+)\} from '([^']+)';?/gm, (m, list, p) => 'const {' + list.replace(/(\w+) as (\w+)/g, '$1: $2') + '} = __req("' + p + '");')
    .replace(/^export (async function|function|const|let) ([\w$]+)/gm, (m, k, n) => { out.push(n); return k + ' ' + n; })
    .replace(/^export \{([^}]+)\};?/gm, (m, list) => { list.split(',').map(x => x.trim()).filter(Boolean).forEach(n => out.push(n)); return ''; })
    .replace(/^export default /gm, 'const __default = ');
  return '(function(__req){' + s + '\nreturn {' + out.map(n => 'get ' + n + '(){return ' + n + '}').join(',') + (/const __default = /.test(s) ? (out.length ? ',' : '') + 'default: __default' : '') + '};})';
}

console.log('--- R no Feed route');
check('R1 the router has no Feed page and imports none; the article page is one', /const PAGES = \{ [^}]*\barticle\b[^}]*\};/.test(MAIN) && !/const PAGES = \{[^}]*\bfeed\b/.test(MAIN) && !/pages\/feed\.js/.test(MAIN) && /import article from '\.\/pages\/article\.js';/.test(MAIN));
check('R2 the Feed page module is gone', !has('src/pages/feed.js'));
/* feedGone, run: the old addresses */
{
  const ctx = { decodeURIComponent, location: { hash: '' } };
  vm.createContext(ctx);
  const arts = vm.runInContext(modFn(rd('src/feed/articles.js')), Object.assign(ctx, { D: null, localStorage: { getItem: () => null, setItem() { } } }))(p => (/util\.js$/.test(p) ? { lsGet: (k, d) => d, lsSet() { }, bump() { } } : {}));
  const fg = MAIN.slice(MAIN.indexOf('export function feedGone('), MAIN.indexOf('\n}\n', MAIN.indexOf('export function feedGone(')) + 2).replace(/^export /, '');
  vm.runInContext('var artHref = __a;' + fg + ';this.__fg = feedGone;', Object.assign(ctx, { __a: arts.artHref }));
  const F = ctx.__fg;
  const cases = [['#/feed', '#/matchday/home'], ['#/feed/', '#/matchday/home'], ['#/feed/league', '#/matchday/home'], ['#/feed/league/clark', '#/matchday/home'], ['#/feed/foryou', '#/matchday/home'],
    ['#/feed/messages/archizio', '#/matchday/home'], ['#/feed/messages/rumours', '#/matchday/home'], ['#/feed/articles', '#/matchday/home'],
    ['#/feed/articles/recap-gw13-ab12cd', '#/article/recap/recap-gw13-ab12cd'], ['#/feed/articles/preview-gw14-ef34ab', '#/article/preview/preview-gw14-ef34ab'],
    ['#/matchday/home', null], ['#/feedback', null], ['#/stats/home', null], ['#/article/recap/recap-gw13-ab12cd', null]];
  const bad = cases.filter(([h, want]) => F(h) !== want).map(([h, want]) => h + ' -> ' + F(h) + ' (want ' + want + ')');
  check('R3 every old Feed address lands on Home, an old article address on its article, nothing else moves (' + cases.length + ' addresses)', bad.length === 0, bad.join('; '));
  check('R4 the redirect runs before the page is parsed and replaces the address (no extra history entry)', /\{ const moved = feedGone\(\); if \(moved\) history\.replaceState\(history\.state, '', moved\); \}\n  const r = parse\(\);/.test(MAIN));
  check('R5 an article\'s address names its kind: a recap and a preview, by id or by the kind given', arts.artHref('recap-gw5-aaaaaa') === '#/article/recap/recap-gw5-aaaaaa' && arts.artHref('x1', 'Preview') === '#/article/preview/x1' && arts.artHref('preview-gw6-b c') === '#/article/preview/preview-gw6-b%20c');
}
const ART = rd('src/pages/article.js');
check('R6 the article page lights Matchday on the bottom bar (tab), goes back to the article\'s gameweek, and the bar follows a page\'s tab', /tab: 'matchday'/.test(ART) && /back: gwHref\(g\)/.test(ART) && /UI\.navBar\(mod\.tab \|\| r\.page\)/.test(MAIN));

console.log('--- M no Menu row, no post sheet, no unread dot');
check('M1 the Menu has no Feed row', !/#\/feed|'Feed'/.test(MENU));
check('M2 no post sheet', !/post-sheet|\bpost\b/.test(SHEETS) && !has('src/feed/post-sheet.js'));
check('M3 the bottom bar takes no unread count and draws no dot; main.js asks for none', /export function navBar\(active\) \{/.test(UIJS) && !/unread|<u><\/u>/.test(UIJS.slice(UIJS.indexOf('export function navBar('), UIJS.indexOf('\n}\n', UIJS.indexOf('export function navBar('))).replace(/\/\*[\s\S]*?\*\//g, '')) && !/unread/.test(MAIN));

/* ---------- the app on one state, with two sheet articles in this phone's cache and a voiced show ---------- */
async function boot(state, opt = {}) {
  const NOW = state.now.getTime();
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const store = { 'emt-myteam': TEAM, 'emt-articles': JSON.stringify(opt.list || null) };
  const ctx = { console: { log() { }, warn() { }, error: console.error }, Date: FD, Math, JSON, Set, Map, Object, Array, String, Number, Boolean, parseFloat, parseInt, isNaN, isFinite, Promise, setTimeout, clearTimeout, Intl, RegExp, Error, Infinity, NaN, Symbol, encodeURIComponent, decodeURIComponent,
    window: {}, document: { createElement: () => ({ remove() { } }), head: { appendChild() { } }, body: { getAttribute: () => 'gw', dataset: {} }, querySelector: () => null, querySelectorAll: () => [], activeElement: null },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem(k, v) { store[k] = String(v); } }, navigator: {}, location: { search: '', hash: '' } };
  vm.createContext(ctx);
  vm.runInContext(ENGINE, ctx, { filename: 'core.js' });
  ctx.__tabs = nm => { const t = state.tabs[fileOf(nm)]; return Promise.resolve(t ? JSON.parse(JSON.stringify(t.rows)) : []); };
  await vm.runInContext('readTab = __tabs; loadData(true)', ctx);
  if (opt.auth) vm.runInContext('authRead = () => (' + JSON.stringify(opt.auth) + ')', ctx);
  const D = vm.runInContext('D', ctx);
  const show = { gw: D.gw, j: { chapters: [1, 2, 3, 4].map(() => ({ beats: [] })) }, dur: 121 };
  const STUB = { index: { shows: () => [show], showPending: () => null, mmss: s => Math.floor(s / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0'), warm() { } } };
  const mods = {};
  const req = p => { const b = path.basename(p, '.js'); if (/feed\//.test(p) && STUB[b]) return STUB[b]; if (!mods[b]) throw new Error('module not loaded: ' + p); return mods[b]; };
  const load = (key, file) => { mods[key] = vm.runInContext(modFn(rd('src/' + file)), ctx, { filename: file })(req); return mods[key]; };
  load('ui', 'ui.js'); load('form', 'data/form.js'); load('kit', 'kit.js'); load('util', 'feed/util.js'); load('articles', 'feed/articles.js');
  load('gwarticles', 'feed/gwarticles.js'); load('showsync', 'feed/showsync.js'); load('voices', 'feed/voices.js');
  load('model', 'pages/matchday/model.js'); load('matchup', 'pages/matchday/matchup.js'); load('home', 'pages/matchday/home.js'); load('gameweek', 'pages/matchday/gameweek.js');
  return { mods, D, ctx };
}

(async () => {
  const PRE = S.pre(TABS), LIVE = S.live(TABS), gw = PRE.gw;
  const iso = ms => new Date(ms).toISOString();
  const LIST = { live: [
    { id: 'preview-gw' + gw + '-aaaaaa', gw, kind: 'preview', title: 'The preview of Gameweek ' + gw, sub: 'Four matchups', approved: iso(PRE.now.getTime() - 3 * 3600e3), written: '' },
    { id: 'recap-gw' + (gw - 1) + '-bbbbbb', gw: gw - 1, kind: 'recap', title: 'The recap of Gameweek ' + (gw - 1), sub: 'Four matches', approved: iso(PRE.now.getTime() - 40 * 3600e3), written: '' },
    { id: 'recap-gw' + (gw - 2) + '-cccccc', gw: gw - 2, kind: 'recap', title: 'The recap of Gameweek ' + (gw - 2), sub: '', approved: iso(PRE.now.getTime() - 9 * 864e5), written: '' },
  ], waiting: [], commish: null, review: false };

  for (const [st, STATE] of [['before the deadline', PRE], ['live', LIVE]]) {
    console.log('--- H Home, ' + st);
    const { mods, D } = await boot(STATE, { list: LIST });
    const html = mods.home.render(), under = html.slice(html.indexOf('<div class="md-rows">'));
    const rest = under.slice(under.indexOf('</div>', under.lastIndexOf('k-mr')) + 6);
    const lines = (rest.match(/class="ar-line(?: ar-line-\w+)?"/g) || []).length, shows = (rest.match(/class="md-shw"/g) || []).length;
    check('H1 ' + st + ': under the matchups, the Show\'s row and one article line, two rows in all', shows === 1 && lines === 1, shows + ' show rows, ' + lines + ' article lines');
    const newest = mods.articles.allArticles()[0];
    check('H2 ' + st + ': the line is the newest article (the GW' + newest.gw + ' ' + newest.kind.toLowerCase() + '), opening its page', newest.id === LIST.live[0].id && rest.includes('href="' + newest.href + '"') && /#\/article\/preview\//.test(newest.href) && rest.includes('GW' + gw + ' preview'));
    check('H3 ' + st + ': the Show comes first, then the article', rest.indexOf('md-shw') < rest.indexOf('ar-line'));
    check('H4 ' + st + ': no voice post, no "Latest", nothing that opens a post or the Feed', !/data-open="post:|Latest|#\/feed|class="md-hl/.test(html));
    check('H5 ' + st + ': one line means one line: the label and the title in one row, the title the secondary part', /<span class="ar-line-t"><b class="t-lab">GW\d+ (recap|preview)<\/b><span class="t-meta sub">/.test(rest));
    if (st === 'live') {
      const { mods: m2 } = await boot(STATE, { list: { live: [], waiting: [], commish: null, review: false } });
      const h2 = m2.home.render(), built = m2.articles.allArticles()[0];
      /* Parker's change 3 (7 Dec 2026): Home carries a preview of this gameweek (or a later one) and never a recap; an
         old built-in page stays on its gameweek. (Before: the newest built-in page took the line.) */
      check('H6 with no sheet article, no line on Home: the newest built-in page (the GW' + (built && built.gw) + ' ' + (built && built.kind.toLowerCase()) + ') stays on its gameweek', built && !h2.includes('href="' + built.href + '"') && !/class="ar-line/.test(h2) && m2.gwarticles.gwArticles(built.gw).includes('href="' + built.href + '"'));
      const recapFirst = { live: [{ id: 'recap-gw' + gw + '-dddddd', gw, kind: 'recap', title: 'The recap of Gameweek ' + gw, sub: '', approved: iso(STATE.now.getTime() - 3600e3), written: '' }].concat(LIST.live), waiting: [], commish: null, review: false };
      const { mods: m3 } = await boot(STATE, { list: recapFirst });
      const h3 = m3.home.render(), lines3 = h3.match(/<a class="ar-line[^"]*" href="[^"]*"/g) || [];
      check('H7 the week\'s recap out and newest: Home still carries the preview, one line, never the recap (Parker: "previews are more interesting than the recap")', m3.articles.allArticles()[0].kind === 'Recap' && lines3.length === 1 && /#\/article\/preview\//.test(lines3[0]) && !/#\/article\/recap\//.test(h3), lines3.join(' | '));
    }

    if (st === 'before the deadline') {
      console.log('--- A every article on its gameweek');
      const all = mods.articles.allArticles();
      const missing = all.filter(a => !mods.gwarticles.gwArticles(a.gw).includes('href="' + a.href + '"'));
      check('A1 every article (' + all.length + ': ' + all.map(a => 'GW' + a.gw + ' ' + a.kind.toLowerCase()).join(', ') + ') has its line in its gameweek\'s block', all.length >= 6 && missing.length === 0, missing.map(a => a.id || a.href).join(', '));
      const onScreen = all.filter(a => a.gw <= D.gw).filter(a => !mods.gameweek.render([String(a.gw)]).includes('href="' + a.href + '"'));
      check('A2 and on the Gameweek screen itself (#/matchday/gameweek/<gw>), the pager reaching every one of them', onScreen.length === 0, onScreen.map(a => a.id || a.href).join(', '));
      const two = mods.gwarticles.articlesFor(gw - 1).concat(mods.gwarticles.articlesFor(gw));
      check('A3 a week\'s preview comes before its recap; articlesFor(gw) lists only that week (for League > Results too)', mods.gwarticles.articlesFor(gw).every(a => a.gw === gw) && two.length >= 2 && ['Preview', 'Recap'].join() === mods.gwarticles.articlesFor(3).map(a => a.kind).join());
      check('A4 a week without articles draws nothing (no empty block)', mods.gwarticles.gwArticles(37) === '');
      check('A5 the Gameweek screen calls the block once, between its state line and the live table', (GW.match(/gwArticles\(g\)/g) || []).length === 1 && GW.indexOf("'<div class=\"md-gwl\">'") < GW.indexOf('gwArticles(g)') && GW.indexOf('gwArticles(g)') < GW.indexOf('ifEnded() :'));
    }
  }

  console.log('--- A the commissioner\'s queue on its gameweek');
  {
    const DR = [{ id: 'recap-gw' + gw + '-dddddd', gw, kind: 'recap', status: 'failed', redos: 1, error: 'the checks failed twice' },
      { id: 'recap-gw' + (gw - 3) + '-eeeeee', gw: gw - 3, kind: 'recap', status: 'draft', redos: 0, a: { title: 'A draft to read' } },
      { id: 'preview-gw' + (gw - 3) + '-ffffff', gw: gw - 3, kind: 'preview', status: 'writing', redos: 0 }];
    const queue = async auth => {
      const { mods, ctx, D } = await boot(PRE, { list: Object.assign({}, LIST, { commish: TEAM }), auth });
      ctx.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve(Object.assign({ ok: true }, LIST, { commish: TEAM })) });
      ctx.__ans = { ok: true, commish: true, drafts: DR, live: [] };
      vm.runInContext('authPost = r => Promise.resolve(__ans); authBuildReq = (a, b) => Object.assign({ action: a }, b);', ctx);
      D.api = 'https://example.invalid/exec';
      mods.articles.articlesWanted(true);
      await new Promise(r => setTimeout(r, 30));
      return mods;
    };
    const m = await queue({ team: TEAM, token: 't' });
    const cur = m.gwarticles.gwArticles(gw), old = m.gwarticles.gwArticles(gw - 3);
    check('A6 signed in as the commissioner: this week\'s failed recap has its line, with its state, after the live preview', /GW\d+ preview<\/b>[\s\S]*ar-line ar-line-failed[\s\S]*Couldn’t be written/.test(cur) && cur.includes('href="#/article/recap/recap-gw' + gw + '-dddddd"'), cur.replace(/<svg[\s\S]*?<\/svg>/g, ''));
    check('A7 and an older week\'s draft to read and its preview being written, each on that week', /ar-line-draft[\s\S]*Draft, only you can see it: A draft to read/.test(old) && /ar-line-writing[\s\S]*Being written/.test(old));
    const member = await queue({ team: TABS.managers.rows.map(r => r.Team).find(t => t !== TEAM), token: 't' });
    check('A8 anyone else sees none of them (only the live articles)', !/ar-line-(failed|draft|writing)/.test(member.gwarticles.gwArticles(gw) + member.gwarticles.gwArticles(gw - 3)));
    const art = rd('src/feed/article.js');
    check('A9 a failed one can be sent again from its page (Try again, a rewrite from the stored research), no computer needed', /data-am="again" data-id="' \+ esc\(id\) \+ '"/.test(art) && /if \(k === 'again'\) \{ again\(id\); return; \}/.test(art));
    check('A10 the reader\'s way back is the article\'s gameweek, never the Feed', !/#\/feed/.test(art.replace(/\/\*[\s\S]*?\*\//g, '')) && /gwHref\(g\)/.test(art));
  }

  console.log('--- G nothing left behind');
  const goneMods = ['src/pages/feed.js', 'src/feed/build.js', 'src/feed/claims.js', 'src/feed/curate.js', 'src/feed/social-posts.js', 'src/feed/ai-posts.js', 'src/feed/editorial.js', 'src/feed/post-sheet.js', 'src/feed/player.js', 'src/css/50-feed.css'];
  check('G1 the Feed\'s page, builders, polls, claims, voices\' posts, post sheet and stylesheet are gone (' + goneMods.length + ' files)', goneMods.every(f => !has(f)), goneMods.filter(has).join(', '));
  const all = []; (function walk(d) { fs.readdirSync(path.join(MW, d)).forEach(f => { const p = d + '/' + f; if (fs.statSync(path.join(MW, p)).isDirectory()) walk(p); else if (/\.js$/.test(f)) all.push(p); }); })('src');
  const dangling = all.filter(f => /from '[^']*(pages\/feed|feed\/(build|claims|curate|social-posts|ai-posts|editorial|post-sheet|player))\.js'/.test(rd(f)));
  check('G2 nothing imports them', dangling.length === 0, dangling.join(', '));
  const feedLinks = all.filter(f => /#\/feed/.test(rd(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')) && f !== 'src/main.js');
  check('G3 no link to a Feed address anywhere in the app (main.js only maps the old ones)', feedLinks.length === 0, feedLinks.join(', '));
  const IDX = rd('src/feed/index.js');
  check('G4 Jive\'s to-do stays, built from the data (flags, the selection call, the waivers, a free agent), never from a post; the press room\'s line is gone', /export function jiveTodo\(team\)/.test(IDX) && !/presser|Archizio wants a quote|kind: 'press'/.test(IDX) && /jiveTodo/.test(rd('src/pages/team/overview.js')));
  check('G5 the Lineup\'s selection call (a Feed post in the Feed\'s chalkboard style) stays for Parker to decide, without its link into the Feed\'s Messages', /jiveCall\(team\)/.test(rd('src/pages/team/lineup.js')) && !/feed\/messages/.test(rd('src/pages/team/lineup.js')) && /export function mediaHTML\(post, compact\)/.test(rd('src/feed/render.js')));
  check('G6 the press room only reads now: social.js writes nothing; the Show and the facts still read a week\'s quotes', !/authPost|write\(/.test(rd('src/feed/social.js')) && /export function quotes\(\)/.test(rd('src/feed/social.js')) && /import \{ quotes \} from '\.\/social\.js';/.test(rd('src/feed/showfacts.js')));
  check('G7 the Show keeps its player and loses "Go on the record"', has('src/feed/showplay.js') && !/Go on the record/.test(rd('src/feed/showplay.js')) && /GS\.open\(\+arg\)/.test(IDX));
  check('G8 no em or en dash in the new or changed modules', !['src/feed/gwarticles.js', 'src/pages/article.js', 'src/feed/index.js', 'src/feed/render.js', 'src/feed/social.js', 'src/feed/voices.js', 'src/css/57-articles.css', 'src/css/50-voices.css'].some(f => /[–—]/.test(rd(f))));

  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
