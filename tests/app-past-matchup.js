// A finished matchup opens (wave 14, 8 Dec 2026; the hands-on review's finding 9: "On Gameweek 14 the four result cards
// are plain boxes; League results and My team Season do not open the match either"), and the pinned score bar never
// covers the Head to head / Pitch switch (finding 2). The rules this suite holds:
//   R  the address: #/matchday/matchup/<gw>/<i> is an earlier gameweek's past matchup page; <gw> this gameweek is the
//      Matchup page; a gameweek still to come, or none, is not a past one; a bad <i> falls back to yours (or the first)
//   P  every finished matchup of every logged gameweek, in the demo and in synthetic leagues (an even one, an odd one
//      with the average team): the header's final score is the H2H row's, you on the left; each XI is that week's GW
//      Log XI and its figures add up to the score; each bench is the log's BEN rows with what it scored, its head the
//      bench's points; the top scorer each side's best points (a tie: the higher BPS); no projection, no win chance,
//      no record or form of today's; no player twice; nothing reads NaN, undefined or null; no em or en dash
//   E  the event marks come from that week's GW Stats; an XI man without minutes wears DID NOT PLAY and the bench says
//      nobody could come on; an older gameweek than the log says so in words, the score still shown
//   L  every finished result links to it: the Gameweek screen's cards (rendered), League > Table's scores, My team >
//      Season's rows and the manager sheet's results rows (kit.js matchupHref, one home for the address)
//   B  Back goes back (an entry behind it), up to the gameweek only on a cold open; the arrows walk that week's matchups
//      without a new entry
//   N  the pinned bar's box ends where the header does and the bar is on only once it has stuck (the switch sticks at
//      the same moment, under it)
//   W  the contrast audit and the gallery walk a past matchup page
// Plain Node: the engine (core.gen.js) and the real ui.js, kit.js, data/form.js and pages/matchday/*.js in a vm, on the
// demo's frozen tabs and on fplgg/tools/demo/synth.js leagues; the CSS and the other pages read as text.
//   node tests/app-past-matchup.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (cond || info === undefined ? '' : '  ' + info)); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg/tools/matchweek'), DATA = path.join(ROOT, 'site/public/demo/data');
const S = require('./fixtures/matchday-states.js');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const strip = css => css.replace(/\/\*[\s\S]*?\*\//g, '');
const PAGE = rd('src/pages/matchday.js'), PAST = rd('src/pages/matchday/past.js'), KIT = rd('src/kit.js'), GWJS = rd('src/pages/matchday/gameweek.js');
const KCSS = strip(rd('src/css/15-kit.css')), MCSS = strip(rd('src/css/20-matchday.css'));
const RESULTS = rd('src/pages/league/results.js'), SEASON = rd('src/pages/team/season.js'), MANAGER = rd('src/sheets/manager.js');
const L = require(path.join(MW, 'tools/league.js'));
const names = require(path.join(ROOT, 'fplgg/tools/demo/names.js')), build = require(path.join(ROOT, 'fplgg/tools/demo/build-demo.js'));
const SY = require(path.join(ROOT, 'fplgg/tools/demo/synth.js'));
const CFG = L.load(), MAP = names.mapping(Object.keys(CFG.teams).map(t => ({ Team: t, Manager: CFG.teams[t].mgr })), build.leagueInitials(CFG), build.leagueShorts(CFG), CFG.aliases);
MAP.ban = names.banMap(CFG);
const DEMO_ENGINE = L.header(names.anonymiseLeague(CFG, MAP)) + names.substituteCode(rd('core.gen.js'), MAP);
const TABS = S.read(DATA), TAKEN = new Date(JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8')).taken);
const fileOf = n => String(n).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const clone = o => JSON.parse(JSON.stringify(o));
const num = v => +v || 0;
const text = h => h.replace(/<svg[^]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

/* an ES module as a function body (as in tests/app-matchday-pass2.js) */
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
  voices: { pic: () => '', avatar: () => '', VOICES: {} }, showsync: { showSlot: () => null, showNoteHTML: () => '' }, gwarticles: { newest: () => null, newestPreview: () => null, linesHTML: () => '', gwArticles: () => '' },
};
/* the app on one league: engine source, tabs by file name ({ cols, rows }), the clock, the team followed */
async function boot(engine, tabs, now, team) {
  const NOW = now.getTime();
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const store = { 'emt-myteam': team };
  const ctx = { console: { log() { }, warn() { }, error: console.error }, Date: FD, Math, JSON, Set, Map, Object, Array, String, Number, Boolean, parseFloat, parseInt, isNaN, isFinite, Promise, setTimeout, clearTimeout, Intl, RegExp, Error, Infinity, NaN, Symbol,
    window: {}, document: { createElement: () => ({ remove() { } }), head: { appendChild() { } }, body: { getAttribute: () => 'gw' }, querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem(k, v) { store[k] = String(v); } }, navigator: {}, location: { search: '', hash: '' } };
  vm.createContext(ctx);
  vm.runInContext(engine, ctx, { filename: 'core.js' });
  ctx.__tabs = nm => { const t = tabs[fileOf(nm)]; return Promise.resolve(t ? clone(t.rows) : []); };
  await vm.runInContext('readTab = __tabs; loadData(true)', ctx);
  const mods = {};
  const req = p => { const b = path.basename(p, '.js'); if (/feed\//.test(p)) return FEED[b]; if (!mods[b]) throw new Error('module not loaded: ' + p); return mods[b]; };
  const load = (key, file) => { mods[key] = vm.runInContext(modFn(rd('src/' + file)), ctx, { filename: file })(req); return mods[key]; };
  load('ui', 'ui.js'); load('form', 'data/form.js'); load('kit', 'kit.js'); load('model', 'pages/matchday/model.js');
  load('matchup', 'pages/matchday/matchup.js'); load('home', 'pages/matchday/home.js'); load('gameweek', 'pages/matchday/gameweek.js'); load('past', 'pages/matchday/past.js'); load('matchday', 'pages/matchday.js');
  return { mods, D: vm.runInContext('D', ctx), g: nm => vm.runInContext(nm, ctx) };
}

/* one side of a Head to head row as drawn (kit.js h2hSide): right or left, his code, his figure */
function sides(html) {
  return html.split('<div class="k-hh-s').slice(1).map(c => {
    const m = /^( r)?" data-open="player:(\d+)"/.exec(c); if (!m) return null;
    const f = /<b class="n k-hh-f bk">(-?\d+)<\/b>/.exec(c);
    return { r: !!m[1], code: m[2], fig: f ? +f[1] : null, chunk: c };
  }).filter(Boolean);
}
const block = (html, cls) => { const i = html.indexOf('<div class="' + cls + '">'); if (i < 0) return ''; const j = html.indexOf('</section>', i); return html.slice(i, j < 0 ? undefined : j); };
const headOf = html => (html.match(/<header class="k-mh[^]*?<\/header>/) || [''])[0];

/* every past matchup of a league, against the GW Log, GW Stats and H2H Fixtures it was built from */
function walk(A, label) {
  const { mods, D } = A, Past = mods.past, M = mods.model, UI = mods.ui, isAvg = A.g('isAvg');
  const errs = [], gl = D.gl || [], me = UI.you();
  let n = 0, logged = 0;
  for (let g = 1; g < D.gw; g++) {
    const fx = D.fx.filter(f => num(f.GW) === g);
    fx.forEach((f, i) => {
      n++;
      const h = Past.render(g, i), e = x => errs.push('GW' + g + ' #' + i + ' ' + f.Home + ' v ' + f.Away + ': ' + x);
      const L = me === f.Away || isAvg(f.Home) ? f.Away : f.Home, R = L === f.Home ? f.Away : f.Home;
      const sc = t => num(t === f.Home ? f['Home pts'] : f['Away pts']);
      const head = headOf(h), nums = [...head.matchAll(/<span(?: class="lost")?>(\d+)<\/span>/g)].map(m => +m[1]);
      if (nums[0] !== sc(L) || nums[1] !== sc(R)) e('header score ' + nums.join('-') + ' v ' + sc(L) + '-' + sc(R));
      if (/k-fs|k-wb|Projected|Win chance|%/.test(head) || /\d+-\d+-\d+/.test(text(head))) e('the header carries today\'s form, a record, a projection or a chance');
      if (/Win chance|Projected|proj|data-md-view/.test(h)) e('a projection, a win chance or the view switch on a past page');
      if (/NaN|undefined|null/.test(text(h))) e('NaN, undefined or null');
      if (/[–—]/.test(text(h))) e('an em or en dash');
      if (!/<b class="t-sec">|Gameweek /.test(head) || !text(head).includes('Gameweek ' + g)) e('the eyebrow does not name the gameweek');
      const rows = t => { const o = new Map(); gl.forEach(r => { if (num(r.GW) === g && r.Team === t && (r.Started === 'XI' || r.Started === 'BEN')) o.set(String(r.Code), r); }); return [...o.values()]; };
      const lr = rows(L), rr = rows(R);
      if (!lr.length && !rr.length) { if (!/No lineups for Gameweek/.test(h)) e('no log rows and no words for it'); return; }
      logged++;
      const xi = sides(block(h, 'md-hh')), bench = sides(block(h, 'md-bench'));
      const want = (list, k) => list.filter(r => r.Started === k).map(r => String(r.Code)).sort().join();
      const got = (list, right) => list.filter(s => s.r === right).map(s => s.code).sort().join();
      [[L, lr, false], [R, rr, true]].forEach(([t, list, right]) => {
        if (isAvg(t)) { if (got(xi, right) || got(bench, right)) e('the average team has players'); return; }
        if (got(xi, right) !== want(list, 'XI')) e(t + ' XI ' + got(xi, right) + ' v the log ' + want(list, 'XI'));
        if (got(bench, right) !== want(list, 'BEN')) e(t + ' bench v the log');
        const sum = xi.filter(s => s.r === right).reduce((a, s) => a + s.fig, 0);
        if (sum !== sc(t)) e(t + ' XI adds up to ' + sum + ', the score ' + sc(t));
        xi.concat(bench).filter(s => s.r === right).forEach(s => { const r = list.find(x => String(x.Code) === s.code); if (!r || num(r['GW pts']) !== s.fig) e(t + ' ' + s.code + ' figure ' + s.fig + ' v ' + (r && r['GW pts'])); });
        const bp = list.filter(r => r.Started === 'BEN').reduce((a, r) => a + num(r['GW pts']), 0);
        const bh = [...block(h, 'md-bench').slice(0, block(h, 'md-bench').indexOf('k-hh-v') + 400).matchAll(/<b class="t-sfig(?: lead)?">(-?\d+)<\/b>/g)].map(m => +m[1]);
        /* against League average (an odd league) the heads carry no figures: there is no column to set them against */
        if (isAvg(L) || isAvg(R) ? bh.length : bh[right ? 1 : 0] !== bp) e(t + ' bench head ' + bh.join(' v ') + ', its points ' + bp);
        /* the top scorer: the best points, a tie to the higher BPS (FPL's order for the bonus) */
        const bps = c => num(((D.gwsByGw || {})[g] || {})[c] && D.gwsByGw[g][c].BPS);
        const top = list.filter(r => r.Started === 'XI' && num(r['GW pts']) > 0).sort((a, b) => num(b['GW pts']) - num(a['GW pts']) || bps(String(b.Code)) - bps(String(a.Code)) || String(a.Player).localeCompare(String(b.Player)))[0];
        const ts = sides(block(h, 'md-tsc')).find(s => s.r === right);
        if ((top ? String(top.Code) : '') !== (ts ? ts.code : '')) e(t + ' top scorer ' + (ts && ts.code) + ' v ' + (top && top.Code));
      });
      const codes = xi.concat(bench).map(s => s.code);
      if (new Set(codes).size !== codes.length) e('a player twice');
    });
  }
  return { n, logged, errs };
}

(async () => {
  console.log('--- R the address');
  const A = await boot(DEMO_ENGINE, TABS, S.pre(TABS).now, TABS.managers.rows[0].Team);
  const { D } = A, Past = A.mods.past, K = A.mods.kit, Mday = A.mods.matchday.default, M = A.mods.model, G = D.gw - 1;
  const ord = M.pastOrder(G);
  check('R1 #/matchday/matchup/<gw>/<i> is a past matchup for every earlier gameweek; this gameweek\'s, a later one, none and a bare <i> are not', JSON.stringify(Past.wanted([String(G), '2'])) === JSON.stringify({ g: G, i: 2 }) && Past.wanted([String(D.gw), '1']) === null && Past.wanted([String(D.gw + 1), '1']) === null && Past.wanted(['0', '1']) === null && Past.wanted(['2']) === null && Past.wanted([]) === null);
  check('R2 a bad matchup number in a past gameweek falls back to yours (or the first)', Past.wanted([String(G), '99']).i === ord[0] && Past.wanted([String(G), 'x']).i === ord[0]);
  const pastPage = Mday.render('matchup', [String(G), '1']), livePage = Mday.render('matchup', [String(D.gw), '1']);
  check('R3 the page draws: an earlier gameweek\'s is the past page with its arrow up to that gameweek, this gameweek\'s the live Matchup page', /class="md-mu md-past/.test(pastPage) && new RegExp('<a class="k-back" href="#/matchday/gameweek/' + G + '"').test(pastPage) && !/md-past/.test(livePage) && /class="md-ctl"/.test(livePage) && /<a class="k-back" href="#\/matchday\/home"/.test(livePage));
  const f0 = D.fx.filter(f => num(f.GW) === D.gw)[1], fp = D.fx.filter(f => num(f.GW) === G)[2], fn = D.fx.find(f => num(f.GW) === D.gw + 1);
  check('R4 kit.js matchupHref, the one home of the address: this gameweek #/matchday/matchup/<i>, an earlier one #/matchday/matchup/<gw>/<i>, a later one none', K.matchupHref(f0) === '#/matchday/matchup/1' && K.matchupHref(fp) === '#/matchday/matchup/' + G + '/2' && (!fn || K.matchupHref(fn) === '') && K.matchupHref(null) === '');
  const nav = (pastPage.match(/data-k-nav="(prev|next)"/g) || []).length, hrefs = [...pastPage.matchAll(/href="(#\/matchday\/matchup\/[^"]+)" data-k-nav/g)].map(m => m[1]);
  check('R5 the arrows walk that gameweek\'s matchups (yours first, "1 of 4" on yours), each a past address', nav === 2 && hrefs.length === 2 && hrefs.every(x => new RegExp('^#/matchday/matchup/' + G + '/\\d+$').test(x)) && /<b>1 of \d+<\/b>/.test(Past.render(G, ord[0])));

  console.log('--- P every past matchup, against the data it is built from');
  const demo = walk(A, 'demo');
  check('P1 the demo: ' + demo.n + ' past matchups (' + demo.logged + ' logged): the final score, each XI the log\'s and adding up to it, each bench with its points, the top scorers, nothing of today\'s, no player twice', demo.n > 40 && demo.logged === demo.n && !demo.errs.length, demo.errs.slice(0, 6).join(' | '));
  const AF = await boot(DEMO_ENGINE, S.final(clone(TABS)).tabs, S.final(clone(TABS)).now, TABS.managers.rows[0].Team);
  const fin = walk(AF, 'final');
  check('P2 the demo at full time (this gameweek finished): the earlier ones unchanged', !fin.errs.length && fin.n === demo.n, fin.errs.slice(0, 6).join(' | '));
  for (const n of [6, 7]) {
    const Lg = SY.build(n, Object.assign({ data: DATA }, SY.VARIANTS[n] || { pot: 3, motm: true }));
    const tabs = {}; Object.keys(Lg.tabs).forEach(k => { tabs[fileOf(k)] = Lg.tabs[k]; });
    const B = await boot(L.header(Lg.cfg) + rd('core.gen.js'), tabs, TAKEN, Lg.tabs.Standings.rows[0].Team);
    const w = walk(B, 'synth' + n);
    const avgAt = n % 2 ? B.D.fx.filter(f => num(f.GW) === 1).findIndex(f => B.g('isAvg')(f.Home) || B.g('isAvg')(f.Away)) : -1;
    const avgPage = avgAt >= 0 ? B.mods.past.render(1, avgAt) : '';
    check('P3 a synthetic league of ' + n + (n % 2 ? ' (odd: the average team, one XI against League average)' : '') + ': ' + w.n + ' past matchups, the same rules', w.n > 0 && w.logged === w.n && !w.errs.length && (avgAt < 0 || (/md-avg/.test(avgPage) && /League average/.test(avgPage) && sides(block(avgPage, 'md-hh')).length === 11)), w.errs.slice(0, 6).join(' | '));
  }

  console.log('--- E the marks, no cover, an older gameweek');
  /* a scorer's goal mark and a clean sheet, from that week's GW Stats */
  let marked = 0, missing = [];
  for (let g = 1; g < D.gw; g++) D.fx.filter(f => num(f.GW) === g).forEach((f, i) => {
    const h = Past.render(g, i);
    sides(block(h, 'md-hh')).forEach(s => { const r = (D.gwsByGw[g] || {})[s.code]; if (!r || !(r.Mins > 0)) return;
      const want = [r.G > 0 && /aria-label="[^"]*goal/, r.A > 0 && /aria-label="[^"]*assist/, r.Bonus > 0 && new RegExp('>B' + r.Bonus + '<')].filter(Boolean);
      if (want.length) { marked++; if (!want.every(re => re.test(s.chunk))) missing.push('GW' + g + ' ' + s.code); } });
  });
  check('E1 every goal, assist and bonus in an XI wears its mark, from that gameweek\'s GW Stats (' + marked + ' players)', marked > 50 && !missing.length, missing.slice(0, 5).join(', '));
  /* an XI man with no minutes: FPL had nobody to bring on */
  let dnp = 0, dnpBad = [];
  for (let g = 1; g < D.gw; g++) D.fx.filter(f => num(f.GW) === g).forEach((f, i) => {
    const m = M.pastMx(g, i), h = Past.render(g, i);
    [m.tl, m.tr].forEach(T => T.noCover.forEach(x => { dnp++; const s = sides(block(h, 'md-hh')).find(y => y.code === x.code);
      if (!s || !/DID NOT PLAY/.test(s.chunk) || !h.includes('<b>' + A.mods.ui.esc(x.p.Player) + '</b> did not play (no cover on the bench)')) dnpBad.push('GW' + g + ' ' + x.p.Player); }));
  });
  check('E2 an XI man without minutes wears DID NOT PLAY and the bench says nobody could come on (' + dnp + ' in the demo)', dnp > 5 && !dnpBad.length, dnpBad.slice(0, 5).join(', '));
  const cut = clone(TABS); cut['gw-log'].rows = cut['gw-log'].rows.filter(r => num(r.GW) >= 5);
  const C = await boot(DEMO_ENGINE, cut, S.pre(TABS).now, TABS.managers.rows[0].Team);
  const old = C.mods.past.render(3, 0), f3 = C.D.fx.filter(f => num(f.GW) === 3)[0];
  check('E3 an older gameweek than the log says so plainly ("No lineups for Gameweek 3", "The league\'s log starts at Gameweek 5."), the score still shown', /No lineups for Gameweek 3/.test(old) && /The league’s log starts at Gameweek 5\./.test(old) && !/k-hh-s/.test(old) && headOf(old).includes('>' + num(f3['Home pts']) + '<') && headOf(old).includes('>' + num(f3['Away pts']) + '<'));
  const none = clone(TABS); none['gw-log'].rows = [];
  const Z = await boot(DEMO_ENGINE, none, S.pre(TABS).now, TABS.managers.rows[0].Team);
  check('E4 a league whose log has nothing yet (a product league that joined this week) says when it starts', /The league’s log starts with the next gameweek to finish\./.test(Z.mods.past.render(3, 0)));

  console.log('--- L every finished result links to it');
  const gwPage = A.mods.gameweek.render([String(G)]), cards = [...gwPage.matchAll(/<a class="k-mc-top(?: go)?" href="([^"]+)"/g)].map(m => m[1]);
  const fxG = D.fx.filter(f => num(f.GW) === G);
  check('L1 the Gameweek screen: each of gameweek ' + G + '\'s result cards opens its matchup (' + cards.length + ')', cards.length === fxG.length && fxG.every(f => cards.includes(K.matchupHref(f))));
  const nextPage = A.mods.gameweek.render([String(D.gw + 1)]);
  check('L2 next week\'s cards open nothing', !/<a class="k-mc-top"/.test(nextPage));
  check('L3 League > Table: every result\'s score opens its matchup (the address from kit.js matchupHref; this gameweek\'s as before)', /const go = K\.matchupHref\(f\);/.test(RESULTS) && /\(go \? ' data-go="' \+ go \+ '" role="button" tabindex="0" aria-label="Open the matchup"' : ''\)/.test(RESULTS) && !/curRows/.test(RESULTS));
  check('L4 My team > Season: every result row opens its matchup (tests/app-team8.js S1 checks each row\'s address)', /href = f \? K\.matchupHref\(f\) : ''/.test(SEASON) && /if \(href\) return \{ tag: 'a', attrs: 'href="' \+ esc\(href\) \+ '"' \};/.test(SEASON));
  check('L5 the manager sheet: every results row opens its matchup (the sheet closes, main.js data-go), with a label that says so; its pitch is not touched', /import \{[^}]*matchupHref[^}]*\} from '\.\.\/kit\.js';/.test(MANAGER) && /const go = matchupHref\(r\.f\)/.test(MANAGER) && /\(go \? ' data-go="' \+ esc\(go\) \+ '" role="button" tabindex="0" aria-label="' \+ esc\(lab\) \+ '"' : ''\)/.test(MANAGER) && /open the matchup/.test(MANAGER));
  check('L6 the past page is the live page\'s kit: the MatchupHeader (form left out), the pinned bar, Head to head rows, the Bench box', /K\.matchupHeader\(d, \{ id: 'md-mh', form: false,/.test(PAST) && /K\.pinBar\(d\)/.test(PAST) && /K\.h2hRow\(/.test(PAST) && /K\.box\(\{ cls: 'md-bx md-bn', label: 'Bench'/.test(PAST) && /\(opt\.form === false \? '' : formStrip\(s\.team, \{ side: r \? 'r' : '' \}\)\)/.test(KIT));

  console.log('--- B Back, N the pinned bar, W the walks');
  check('B1 each entry is marked with whether the app has an entry behind it (a tap pushed one: yes; a cold open: no; the arrows keep the one they replaced); Back on either Matchup page goes back when there is one, else up', /addEventListener\('hashchange', \(\) => noteEntry\(false\)\)/.test(PAGE) && /BEHIND = cold \? false : HOP !== null \? HOP : true;/.test(PAGE) && /function hop\(href\) \{ if \(href\) \{ HOP = BEHIND; location\.replace\(href\); \} \}/.test(PAGE) && /if \(!NOTED\) noteEntry\(true\);/.test(PAGE) && /if \(up\) up\.addEventListener\('click', e => \{ if \(BEHIND\) \{ e\.preventDefault\(\); history\.back\(\); \} \}\);/.test(PAGE));
  const pin = (KCSS.match(/\.k-pin\{[^}]*\}/) || [''])[0];
  check('N1 the pinned bar\'s box is the bar\'s height and ends where the header does (nothing under it moves), taps go through it; it is on once that box has stuck at the top, as the switch sticks at 56 px under it', /height:calc\(56px \+ var\(--safe-t\)\)/.test(pin) && /margin-top:calc\(-56px - var\(--safe-t\)\)/.test(pin) && /pointer-events:none/.test(pin) && /const on = pin\.getBoundingClientRect\(\)\.top <= 0\.5;/.test(PAGE) && /\.md-ctl\{position:sticky;top:calc\(56px \+ var\(--safe-t\)\)/.test(MCSS));
  const AUD = fs.readFileSync(path.join(ROOT, 'fplgg/tools/contrast/audit.js'), 'utf8'), GAL = fs.readFileSync(path.join(ROOT, 'fplgg/tools/gallery/gallery.js'), 'utf8');
  check('W1 the contrast audit and the gallery walk a past matchup page (the gameweek before this one; their later views carry its pinned bar)', [AUD, GAL].every(s => /go\('#\/matchday\/matchup\/' \+ \(g - 1\) \+ '\/0'\)/.test(s) && /scan\('matchup, a finished one of an earlier gameweek'\)/.test(s)));

  { /* Parker, 8 Dec 2026: a finished week's card says it opens, with a chevron at its right edge (room kept for it) */
    const KIT = fs.readFileSync(path.join(__dirname, '..', 'fplgg/tools/matchweek/src/kit.js'), 'utf8'), KCSS = fs.readFileSync(path.join(__dirname, '..', 'fplgg/tools/matchweek/src/css/15-kit.css'), 'utf8'), GWJ = fs.readFileSync(path.join(__dirname, '..', 'fplgg/tools/matchweek/src/pages/matchday/gameweek.js'), 'utf8');
    check('V1 a finished week\'s card carries a chevron (only a card that opens a past matchup: d.go), with room kept for it', /\(d\.href && d\.go \? '<i class="k-go" aria-hidden="true">' \+ CHEV_R \+ '<\/i>' : ''\)/.test(KIT) && /go: g < D\.gw, /.test(GWJ) && /\.k-mc\.cp \.k-mc-top\.go,\.k-mc\.hero \.k-mc-top\.go\{padding-right:30px\}/.test(KCSS) && /\.k-go\{position:absolute;right:9px;top:50%;/.test(KCSS)); }

  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); console.log('FAILED'); process.exit(1); });
