// The consistency pass of 5 Dec 2026 (Parker chose it from the independent UI grade: "one form indicator", "one chip
// spec", "one matchup scoreboard" and the consistency items flagged with them). The rules:
//   F  one form indicator: the kit's FormStrip (solid circles, a white letter, no outlined latest) for every team's form,
//      at 15 px in the League table's rows; one result on its own is its circle (resultDot); no pastel squares or dots;
//   C  one chip: every status chip and tag is .chip (18 px, 11 px caps at 700, a 4 px radius) in three tones (neutral,
//      warn amber, bad red; IN and SUB ON green), the words the tone's colour on its own 14% tint; contrast 4.5:1 for the
//      words on every surface up to --top and 7:1 for a chance (a number) on a card;
//   S  one scoreboard: My team's Overview and the manager sheet draw the matchup as Home does (src/matchcard.js, the
//      MatchupHeader as a card), with no caption, "home" or table place under it;
//   P  one state pill: one builder (UI.statePill) for every top row, the state words alone (LIVE, never GW14 LIVE);
//   Y  the flags: your League row's stripe white, numerals for counts, the Squad's rating quieter than the points,
//      League > Players and Stats on the navy, an accepted move says nothing, Search once (the top row), the Stats chart
//      fitted to its lines with the live week drawn as unfinished.
// Plain Node: the engine (core.gen.js) and the real modules (ui, kit, data/form, the Matchday model, matchcard, My team,
// League, the sheets) run in a vm on the demo's frozen tabs, before the deadline and live (tests/fixtures/matchday-states.js).
//   node tests/app-consistency.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + info : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg/tools/matchweek');
const S = require('./fixtures/matchday-states.js');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const CSS = { comp: rd('src/css/02-components.css'), pal: rd('src/css/03-palettes.css'), kit: rd('src/css/15-kit.css'), team: rd('src/css/30-team.css'), lg: rd('src/css/40-league.css'), sheets: rd('src/css/60-sheets.css'), tok: rd('src/css/01-tokens.css') };
const L = require(path.join(MW, 'tools/league.js'));
const names = require(path.join(ROOT, 'fplgg/tools/demo/names.js')), build = require(path.join(ROOT, 'fplgg/tools/demo/build-demo.js'));
const CFG = L.load(), MAP = names.mapping(Object.keys(CFG.teams).map(t => ({ Team: t, Manager: CFG.teams[t].mgr })), build.leagueInitials(CFG), build.leagueShorts(CFG), CFG.aliases);
MAP.ban = names.banMap(CFG);
const ENGINE = L.header(names.anonymiseLeague(CFG, MAP)) + names.substituteCode(rd('core.gen.js'), MAP);
const TABS = S.read(path.join(ROOT, 'site/public/demo/data'));
const TEAM = TABS.managers.rows[0].Team;
const fileOf = name => String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const n = (h, re) => (h.match(re) || []).length;
/* two draws of one card differ only in the crest's gradient ids (UI.crest numbers them) */
const same = h => String(h).replace(/(id="|url\(#)([a-zA-Z]+)\d+/g, '$1$2');
const text = h => String(h).replace(/<svg[^]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

/* an ES module as a function body: imports become lookups by resolved path, exports a returned object */
function modFn(src) {
  const out = [];
  const s = src.replace(/^import \* as (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2");')
    .replace(/^import \{([^}]+)\} from '([^']+)';?/gm, (m, list, p) => 'const {' + list.replace(/(\w+) as (\w+)/g, '$1: $2') + '} = __req("' + p + '");')
    .replace(/^export (async function|function|const|let) ([\w$]+)/gm, (m, k, nm) => { out.push(nm); return k + ' ' + nm; })
    .replace(/^export default /gm, 'const __default = ');
  return '(function(__req){' + s + '\nreturn {' + out.map(nm => 'get ' + nm + '(){return ' + nm + '}').join(',') + (/const __default = /.test(s) ? (out.length ? ',' : '') + 'default: __default' : '') + '};})';
}
/* the modules nobody here draws: stubs */
const STUB = {
  'feed/index.js': { jiveTodo: () => [], buildPosts: () => [], shows: () => [], showPending: () => null, mmss: () => '', warm: () => { } },
  'feed/articles.js': { allArticles: () => [], isCommishTeam: () => false }, 'feed/voices.js': { pic: () => '', avatar: () => '', VOICES: {} },
  'feed/showsync.js': { showSlot: () => null, showNoteHTML: () => '' }, 'feed/gwarticles.js': { newest: () => null, newestPreview: () => null, linesHTML: () => '', gwArticles: () => '' },   /* the Feed cut, 5 Dec 2026: Home's article line, the Gameweek screen's */
  'data/tabs.js': { DEMO: false, PREVIEW: false }, 'usage.js': { usageHTML: () => '', usageWanted: () => false },
};
async function boot(state) {
  const NOW = state.now.getTime();
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const store = { 'emt-myteam': TEAM };
  const ctx = { console: { log() { }, warn() { }, error: console.error }, Date: FD, Math, JSON, Set, Map, Object, Array, String, Number, Boolean, parseFloat, parseInt, isNaN, isFinite, Promise, setTimeout, clearTimeout, Intl, RegExp, Error, Infinity, NaN, Symbol,
    window: {}, document: { createElement: () => ({ remove() { } }), head: { appendChild() { } }, body: { getAttribute: () => 'gw', dataset: {} }, querySelector: () => null, querySelectorAll: () => [], getElementById: () => ({}), addEventListener() { } },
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
    const req = p => load(path.posix.normalize(path.posix.join(dir, p)));
    mods[file] = vm.runInContext(modFn(rd('src/' + file)), ctx, { filename: file })(req);
    return mods[file];
  };
  const M = {};
  ['ui.js', 'data/form.js', 'kit.js', 'sheets/kit.js', 'pages/matchday/model.js', 'pages/matchday/home.js', 'matchcard.js', 'pages/team/head.js', 'pages/team/overview.js', 'pages/team/squad.js',
    'pages/league/overview.js', 'pages/league/moves.js', 'sheets/manager.js', 'sheets/menu.js', 'data/insights.js'].forEach(f => { M[f.replace(/\.js$/, '')] = load(f); });
  return { M, ctx, D: vm.runInContext('D', ctx), g: x => vm.runInContext(x, ctx) };
}

/* ---------- contrast from the tokens (WCAG) ---------- */
const hex = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const lum = rgb => 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const mix = (a, b, t) => a.map((v, i) => v * t + b[i] * (1 - t));
function tokens(block) { const o = {}; (block.match(/--[a-z0-9-]+:#[0-9A-Fa-f]{6}/g) || []).forEach(d => { const [k, v] = d.split(':'); o[k.slice(2)] = v; }); return o; }
const ROOTT = tokens((CSS.tok.match(/:root\{[^}]*\}/) || [''])[0]);
const NIGHT = Object.assign({}, ROOTT, tokens((CSS.pal.match(/html\[data-pal="matchnight"\]\{[^}]*\}/) || [''])[0]));

(async () => {
  console.log('--- C one chip (the CSS)');
  const chip = (CSS.comp.match(/\.chip\{[^}]*\}/) || [''])[0];
  check('C1 .chip is one size and shape: 18 px tall, 11 px caps at 700, a 4 px radius, 6 px each side (the trailing letter-spacing off the right)', /height:18px/.test(chip) && /border-radius:4px/.test(chip) && /font:700 11px\/1 var\(--f-ui\)/.test(chip) && /text-transform:uppercase/.test(chip) && /padding:\.5px calc\(6px - \.05em\) 0 6px/.test(chip) && /white-space:nowrap/.test(chip), chip);
  check('C2 three tones and the green of IN and SUB ON, each the colour on a 14% tint of itself; neutral is the default (FREE, BENCH, YOU, Provisional)',
    /\.chip\{--chip-bg:color-mix\(in srgb,var\(--tx\) 12%,transparent\);--chip-tx:var\(--tx2\)/.test(CSS.comp) && /\.chip\.doubt,\.chip\.warn\{--chip-bg:color-mix\(in srgb,var\(--doubt\) 14%,transparent\);--chip-tx:var\(--doubt\)\}/.test(CSS.comp)
    && /\.chip\.out,\.chip\.bad\{--chip-bg:color-mix\(in srgb,var\(--loss\) 14%,transparent\);--chip-tx:var\(--loss\)\}/.test(CSS.comp) && /\.chip\.on,\.chip\.good,\.chip\.live\{--chip-bg:color-mix\(in srgb,var\(--win\) 14%,transparent\);--chip-tx:var\(--win\)\}/.test(CSS.comp)
    && !/\.chip\.(free|mute|gold)\{/.test(CSS.comp));
  check('C3 no chip is a solid fill any more (the solid white FREE was the loudest thing on a search row)', !/\.chip[.\w]*\{[^}]*background:var\(--(b300|loss|doubt|win|live)\)/.test(CSS.comp) && !/\.k-rt\.(ro|fr|db|out)\{/.test(CSS.kit));
  check('C4 every chip points at .chip: no size or colour rules of their own for the IN and OUT tags, the TO DO count, the tags of League, the banner\'s chip or the RoleTag',
    !/\.lg-mv \.in > i|\.lg-mv \.out > i|\.tm-txio i\{|\.tm-txio \.(in|out) i|\.ms-mv i\{|\.ms-mv \.(in|out) i/.test(CSS.lg + CSS.team + CSS.sheets) && !/\.tm-count\{/.test(CSS.team) && /\.lg-tag\{margin-top:6px\}/.test(CSS.lg)
    && !/\.ps-ban \.chip\{[^}]*(font-size|padding)/.test(CSS.sheets) && /\.k-rt\.st\{[^}]*height:18px/.test(CSS.kit));
  const SURF = ['card', 'raised', 'top'];
  for (const [pn, T] of [['Matchnight', NIGHT], ['the default look', ROOTT]]) {
    const tone = (bgTok, a, txTok, s) => ratio(hex(T[txTok]), mix(hex(T[bgTok]), hex(T[s]), a));
    const worst = Math.min(...SURF.map(s => Math.min(tone('tx', .12, 'tx2', s), tone('doubt', .14, 'doubt', s), tone('loss', .14, 'loss', s), tone('win', .14, 'win', s))));
    check('C5 ' + pn + ': every tone\'s words read 4.5:1 on its tint over --card, --raised and --top (worst ' + worst.toFixed(2) + ')', worst >= 4.5);
    check('C6 ' + pn + ': a chance in the warn chip is a number and reads 7:1 on a card (' + tone('doubt', .14, 'doubt', 'card').toFixed(2) + ')', tone('doubt', .14, 'doubt', 'card') >= 7);
  }

  for (const st of ['pre', 'live']) {
    const state = S[st](TABS), A = await boot(state), { M, D } = A, K = M.kit, UI = M.ui, F = M['data/form'];
    const teams = Object.keys(A.g('TEAMS')), me = UI.you();
    console.log('--- ' + st + ': GW' + D.gw + ', you ' + me);

    /* ----- F ----- */
    if (st === 'live') {
      const fs1 = K.formStrip(me), sm = K.formStrip(me, { pos: false, sm: true }), res = F.teamForm(me, 5);
      check('F1 the FormStrip: a circle per result with its letter, the latest on the right and no outlined variant; sm is the table size', res.length === 5 && n(fs1, /<i class="[wld]">[WLD]<\/i>/g) === 5 && !/class="[wld] last"/.test(fs1) && /^<span class="k-fs sm"/.test(sm) && !/<b class="n">/.test(sm) && fs1.indexOf('<i class="' + res[4].res.toLowerCase() + '">' + res[4].res + '</i></span>') > 0);
      check('F2 one result alone is the same circle (resultDot): W, D, L, nothing for anything else', K.resultDot('W') === '<i class="k-rd w" role="img" aria-label="won">W</i>' && K.resultDot('l') === '<i class="k-rd l" role="img" aria-label="lost">L</i>' && K.resultDot('D') === '<i class="k-rd d" role="img" aria-label="drew">D</i>' && K.resultDot('') === '');
      const tb = M['pages/league/overview'].tableBlock(), rows = tb.split('<div class="lg-tr').slice(1);
      check('F3 the League table: every row\'s form is the FormStrip at the table size, the team\'s own last five', rows.length === teams.length && rows.every(r => { const t = (/data-open="manager:([^"]+)"/.exec(r) || [])[1]; return r.includes(K.formStrip(t.replace(/&amp;/g, '&'), { pos: false, sm: true })); }) && !/fdots/.test(tb));
      { const OV = M['pages/league/overview'], TBx = M['data/insights'].tables(), ap = OV.allPlayBlock(), ov = OV.overview(), rws = ap.match(/<div class="lg-apr[^]*?<\/div>/g) || [];
        const ok = rws.length === teams.length && rws.every((r, i) => { const t = (/data-open="manager:([^"]+)"/.exec(r) || [])[1], a = TBx.teams[t].ap, n = a.w + a.d + a.l;
          return t === TBx.order.ap[i] && r.includes('<span class="t-sfig rec">' + a.w + '-' + a.d + '-' + a.l + '</span>') && r.includes('<b class="t-fig pc">' + Math.round((a.w + a.d / 2) / n * 100) + '%</b>') && n === 7 * TBx.gws.length
            && r.includes('">' + (TBx.teams[t].luck.sched > 0 ? '+' : TBx.teams[t].luck.sched < 0 ? '\u2212' : '') + Math.abs(TBx.teams[t].luck.sched).toFixed(1) + '</span></div>'); });
        check('F3b League > Table (Parker, 6 Dec 2026): the table, the all-play and luck table second (each row\'s luck is Stats\' schedule luck), the results, then the prizes; Manager of the Month on its own tab with the scores grid; the all-play table has every manager in the Stats order with his W-D-L against all seven each week, the share won and his table place; the two explainer paragraphs cut (wave 11, the brief)', ok && ov.indexOf('lg-ap') > ov.indexOf('lg-tbl') && ov.indexOf('lg-ap') < ov.indexOf('lg-pool') && OV.overview('<i id="RES"></i>').indexOf('id="RES"') > OV.overview('<i id="RES"></i>').indexOf('lg-ap') && OV.overview('<i id="RES"></i>').indexOf('id="RES"') < OV.overview('<i id="RES"></i>').indexOf('lg-pool') && !/lg-motm/.test(ov) && /lg-motm[^]*id="GRID"/.test(OV.motmPage('<i id="GRID"></i>')) && !/against all seven other managers, not just the one you drew|Below zero, the fixtures owe you/.test(ap) && /class="lg-apr k-lane you"/.test(ap) && !/[–—]/.test(ap), rws.length + ' rows'); }
      const head = M['pages/team/head'].strip(me), sbx = M['sheets/manager'].seasonBox(me);
      /* wave 11b (Parker: keep the header "without repeating what the Season box says"): the header is your crest, your
         team and you; the form is the Season box's, the manager sheet's own box under it */
      check('F4 My team\'s Overview header: the strip\'s crest, name and you, no record line and no form (the Season box under it has them); the Season box\'s form is the FormStrip without the position, no pastel squares', !/k-fs|cx-r|class="fm /.test(head) && /<b class="t-lab cx-n">/.test(head) && sbx.includes(K.formStrip(me, { pos: false })) && same(M['pages/team/overview'].overviewPage(me)).includes(same(sbx)));
      const opp = (D.fx.find(f => +f.GW === D.gw && (f.Home === me || f.Away === me)) || {});
      const other = opp.Home === me ? opp.Away : opp.Home;
      const sheet = M['sheets/manager'].default.render(other);
      check('F5 the manager sheet\'s header: the same FormStrip, no pastel squares', sheet.includes(K.formStrip(other, { pos: false })) && !/class="fm /.test(sheet));
      const SK = M['sheets/kit'];
      /* wave 11: in a result the losing figure is regular weight (.lost), the winner's bold, a draw bold on both sides;
         a live score is not a result yet */
      check('F6 a result with its score (the manager\'s Results, a match log): the circle and the score, the losing figure regular; a match still on the green LIVE chip', SK.res('W', '41-37') === '<span class="sk-res"><i class="k-rd w" role="img" aria-label="won">W</i><b class="n">41<i>-</i><span class="lost">37</span></b></span>' && SK.res('L', '17-26').includes('<b class="n"><span class="lost">17</span><i>-</i>26</b>') && SK.res('D', '30-30').includes('<b class="n">30<i>-</i>30</b>') && /<span class="chip live">LIVE<\/span><b class="n">17<i>-<\/i>16<\/b>/.test(SK.res('L', '17-16', true)));
      /* 19 Dec 2026: the hyphen between the figures is a mark of its own, and a figure below zero carries the minus sign and the one red */
      check('F6b a result below zero: the minus sign and .neg on that figure, the hyphen between the two still its own mark', SK.res('L', '-2-15').includes('<b class="n"><span class="lost neg">\u22122</span><i>-</i>15</b>') && SK.res('W', '15--2').includes('<b class="n">15<i>-</i><span class="lost neg">\u22122</span></b>') && SK.res('L', '-2-15', true).includes('<span class="neg">\u22122</span><i>-</i>15'), SK.res('L', '-2-15'));
      check('F7 no form or result anywhere in the app is a pastel square or a dot: no fdots, no tm-fms, no "fm last"', !/fdots|tm-fms|' last'/.test(rd('src/pages/league/overview.js') + rd('src/pages/team/head.js') + rd('src/sheets/manager.js') + rd('src/pages/stats/views.js') + rd('src/sheets/kit.js')) && !/\.fdots|\.tm-fms|\.fm\.[wld]\.last/.test(Object.values(CSS).join('')));
    }

    /* ----- C (markup) ----- */
    if (st === 'live') {
      const role = (key, extra) => Object.assign({ key, label: key, why: '' }, extra || {});
      check('C7 the RoleTag is the chip: ROTATION and DOUBT warn, FRINGE neutral, OUT bad; STARTER the quiet word', K.roleTag(role('rotation')).startsWith('<span class="k-rt chip warn"') && K.roleTag(role('doubt', { chance: 75 })).startsWith('<span class="k-rt chip warn"') && /DOUBT 75%/.test(K.roleTag(role('doubt', { chance: 75 })))
        && K.roleTag(role('fringe')).startsWith('<span class="k-rt chip"') && K.roleTag(role('injured')).startsWith('<span class="k-rt chip bad"') && K.roleTag(role('suspended')).startsWith('<span class="k-rt chip bad"') && K.roleTag(role('starter')).startsWith('<span class="k-rt st"'));
      const MV = M['pages/league/moves'], t0 = { GW: String(D.gw), Team: me, In: 'Saka', Out: 'Rice', Type: 'Waiver', Result: 'Accepted', 'When (UTC)': '' };
      const ok = MV.moveRow(t0, me), no = MV.moveRow(Object.assign({}, t0, { Result: 'Denied (invalid)' }), me), pend = MV.moveRow(Object.assign({}, t0, { Result: 'Pending' }), me);
      check('C8 a move\'s IN and OUT are chips (green and red, the same size); an accepted move does not say Accepted, a refused one says why in red, a pending one in amber',
        /<i class="chip good">IN<\/i>/.test(ok) && /<i class="chip bad">OUT<\/i>/.test(ok) && !/Accepted/.test(ok) && /<span class="sub">Waiver<\/span>/.test(ok) && /<span class="loss-c">Denied<\/span> \(invalid\)/.test(no) && /<span class="doubt-c">Pending<\/span>/.test(pend));
      check('C9 My team\'s own moves are Season\'s Your transfers (wave 8: the Players tab and its list of your moves went; the manager sheet\'s Season tab, and its moves, went to Stats in wave 6): each move by name with its net from insights, no IN chip on the manager sheet', (() => { try { rd('src/pages/team/transfers.js'); return false; } catch (e) { return true; } })() && /I\.moves\(\)/.test(rd('src/pages/team/season.js')) && !/chip good">IN/.test(rd('src/sheets/manager.js')));
      /* wave 11: To do's count is the kit box's header count ("TO DO 3"), not a chip */
      check('C10 the other tags are the chip too: Provisional and Live in League, and statusChip\'s classes are the tones; To do counts in its box\'s header', /title: 'To do', count: n \|\| null/.test(rd('src/pages/team/overview.js')) && !/tm-count/.test(rd('src/pages/team/overview.js')) && /<span class="chip lg-tag prov">Provisional<\/span>/.test(rd('src/pages/league/overview.js')) && /'<span class="chip lg-tag '/.test(rd('src/pages/league/results.js'))
        && UI.statusChip({ Status: 'i' }) === '<span class="chip out">OUT</span>' && UI.statusChip({ Status: 'd', News: '75% chance of playing' }) === '<span class="chip doubt">75%</span>');
    }

    /* ----- S ----- */
    const home = M['pages/matchday/home'].render(), hero = (home.match(/<div class="k-mc hero[^]*?data-md-more[^]*?<\/button><\/div>/) || [''])[0].replace(/ id="md-hero"/, '');   /* design D (7 Dec 2026): Home's card is the kit's matchupCard */
    /* wave 6 (the second review's inventory): My team and the manager sheet draw the matchup as one 48 px row that opens the
       Matchup; the scoreboard is Home's alone */
    /* wave 11b: Overview's This gameweek is the manager sheet's own box (nextBox), drawn for you */
    const gw = M['sheets/manager'].nextBox(me), ovp = M['pages/team/overview'].overviewPage(me), mi = M['pages/matchday/model'].gwFx().findIndex(x => x.Home === me || x.Away === me);
    check(st + ' S1 My team\'s Overview draws your matchup as one row that opens its Matchup, from your side, and no second scoreboard: the manager sheet\'s This gameweek box (wave 11b)', !!hero && n(gw, /<a class="mrw" href="#\/matchday\/matchup\/\d+"/g) === 1 && gw.includes('href="#/matchday/matchup/' + mi + '"') && !/class="k-mh/.test(gw) && same(ovp).includes(same(gw)) && n(ovp, /<a class="mrw"/g) === 1, gw.slice(0, 200));
    check(st + ' S2 nothing under it: no caption, no win-chance line, no projected final, no "home"; the box is the row alone (wave 11b: the XI faces went, the Lineup is its tab)', !/win chance|proj final|Projected final|tm-wlc|tm-lab|>home</i.test(gw) && !/tm-xi/.test(ovp));
    const f = D.fx.find(x => +x.GW === D.gw && (x.Home === me || x.Away === me)), opp = f.Home === me ? f.Away : f.Home;
    const ms = M['sheets/manager'].default.render(opp), ov = ms.slice(ms.indexOf('data-panel="overview"'), ms.indexOf('class="card ms-pitch"'));
    check(st + ' S3 the manager sheet draws the same row from his side, and the Season box links to Stats (wave 8: league-first, no manager picked; wave 11: the link in the box\'s header); no scoreboard, no "home", no caption', n(ov, /<a class="mrw" href="#\/matchday\/matchup\/\d+"/g) === 1 && !/class="k-mh/.test(ov) && /<a class="k-box-a" href="#\/stats">Stats/.test(ov) && !/data-ix-pick/.test(ov) && !/ms-nxr|ms-tm|>home<|\d+ pts<\/span>|win chance ·|Projected final/.test(ov), ov.slice(0, 200));
    const third = teams.find(t => t !== me && t !== opp), tf = D.fx.find(x => +x.GW === D.gw && (x.Home === third || x.Away === third));
    const tcard = M.matchcard.matchCard(tf), ti = M['pages/matchday/model'].gwFx().indexOf(tf);
    check(st + ' S4 a matchup without you is the same component (the home side on the left), linked to its Matchup page', /^<div class="k-mc hero"/.test(tcard) && tcard.includes('<a class="k-mc-top" href="#/matchday/matchup/' + ti + '"'));
    const later = D.fx.find(x => +x.GW === D.gw + 1 && (x.Home === me || x.Away === me));
    if (later) { const lc = M.matchcard.matchCard(later); check(st + ' S5 a later gameweek\'s matchup: the same card, projected, linked to that gameweek on the Gameweek screen', /^<div class="k-mc hero mine"/.test(lc) && /<a class="k-mc-top" href="#\/matchday\/gameweek\/\d+"/.test(lc) && /GW\d+/.test(lc) && /class="n pj k-sc"/.test(lc)); }

    /* ----- P ----- */
    const pill = UI.statePill();
    check(st + ' P1 one state pill: the kit\'s is UI.statePill, every top row the same words', K.statePill() === pill && K.statePill({ gw: true }) === pill && UI.appbar({ title: 'League' }).includes(pill) && K.appBar({ title: 'Matchup', back: '#/' }).includes(pill));
    if (st === 'live') check('live P2 the state words alone: LIVE, never "GW' + D.gw + ' LIVE" on one page and "LIVE" on another', />LIVE<\/span>$/.test(pill) && !/GW\d/.test(text(pill)) && /aria-label="Gameweek \d+, live"/.test(pill));
    /* wave 11 (the audit's item 4): the compact pill on every page but Home, the lock for the word; Home's says DEADLINE;
       within 24 hours the time without the day */
    else check('pre P2 before the deadline: the time and the countdown on every page (the day too beyond 24 hours), the lock for the word; Home\'s full pill says DEADLINE', /class="k-lock"/.test(pill) && /<span class="k-pa">(?:[A-Z]{3} )?\d{1,2}(?::\d\d)?(?:AM|PM)?<\/span><u>·<\/u><span class="k-pl">\d+[DHM]/.test(pill) && /aria-label="Deadline /.test(pill) && !/ full"/.test(pill) && / full"/.test(UI.statePill({ full: true })) && /<em>DEADLINE<\/em>/.test(UI.statePill({ full: true })));

    /* ----- Y ----- */
    if (st === 'live') {
      const menu = M['sheets/menu'].default.render();
      check('Y1 Search once: the top row\'s button; the menu no longer repeats it', !/data-open="search"/.test(menu) && /data-open="menu:how"/.test(menu) && /data-open="search"/.test(UI.appbar({ title: 'League' })) && /data-open="search"/.test(K.appBar({ title: 'GW' + D.gw })));
      const sq = M['pages/team/squad'].squadPage(me);
      check('Y2 counts in numerals: the squad says "15 players", the Lineup strip says no word number', /<span class="k-box-s t-meta">\d+ players<\/span>/.test(sq) && !/\b(One|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|Eleven|Twelve|Thirteen|Fourteen|Fifteen) (players|to play)\b/.test(sq + M['pages/team/overview'].overviewPage(me)));
      check('Y3 League > Stats and its line chart went to the Stats tab (wave 6): its charts are the Stats views\' own (wave 8: each stat sheet\'s ranked bars)', !fs.existsSync(path.join(MW, 'src/pages/league/chart.js')) && /export function chart\(id(?:, open)?\)/.test(rd('src/pages/stats/views.js')));
    }
  }

  console.log('--- Y the CSS');
  check('Y5 your row in the League table takes the white stripe (--you), as your matchup and your moves do; never your team colour', /html\[data-pal\] \.lg-tr\.you::before\{width:3px;background:var\(--you\)\}/.test(CSS.pal) && !/\.lg-tr\.you::before\{[^}]*--tc/.test(CSS.pal + CSS.lg));
  /* wave 11: the stats scope itself is gone (65-stats.css), so there is nothing to hand back */
  check('Y6 Stats, the Why fold and the player sheet sit on the palette\'s navy: no stats scope to hand back (wave 11), no --st- token anywhere', !/--st-[a-z]/.test(CSS.pal + rd('src/css/65-stats.css')) && !/main\.lgx-stats,html\[data-pal\] main\.lgx-players/.test(CSS.pal));
  /* wave 11 (the audit: three-line rows, 63 pastel boxes): the five plain in the one grey, no box; the season the row's one
     white figure */
  check('Y7 the Squad\'s last five are plain figures in the one grey, no box and no colour; the season is the row\'s one white figure', /\.tm-l5 i\{[^}]*color:var\(--tx2\)\}/.test(CSS.team) && !/\.tm-l5 i\{[^}]*background/.test(CSS.team) && !/\.tm-pc\b|\.tm-ovr|\.tm-spt/.test(CSS.team) && /'<b class="t-fig tm-sp' \+ UI\.negCls\(figOf\(p, S\)\) \+ '">'/.test(rd('src/pages/team/squad.js')));
  check('Y8 the League table keeps its rows even at every width (wave 11: two fixed lines, the form at the end of line two under the figures, never under the name on a line of its own)', /\.lg-tr > \.l2\{grid-column:3 \/ -1;grid-row:2;display:flex/.test(CSS.lg) && /\.lg-tr\{grid-template-rows:auto auto;/.test(CSS.lg) && !/\.lg-tr \.l2 \.k-fs\{flex-basis:100%\}/.test(CSS.lg));
  check('Y9 My team has a Season tab again beside Fixtures (wave 8, Parker: your own results and season in My team, the league on Stats), and no alias sends #/team/season to Fixtures', /\{ id: 'season', label: 'Season' \}, \{ id: 'fixtures', label: 'Fixtures' \}/.test(rd('src/pages/team.js')) && !/season: 'fixtures'/.test(rd('src/pages/team.js')));

  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); console.log('FAILED'); process.exit(1); });
