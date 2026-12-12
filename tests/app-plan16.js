// Wave 16 (12 Dec 2026), the likely XI and your plan. Parker changed his lineup in FPL Draft and Matchweek still showed the
// old one: FPL keeps every lineup private until the deadline, so before it the engine shows the likely eleven. His choice:
// "Lineup and your matchup say Likely XI until the deadline. You can tap two players to swap them in Matchweek, and your
// projection and win chance follow. It's saved on your phone only and cleared when FPL's real lineup arrives, with a
// button to open FPL Draft."
//   E  the engine's hook (core.gen.js planOf, xiOf, benchOf, noPlan, planId; src-prod alike): xiOf and benchOf return the
//      plan for that team only, before the deadline only, for D.gw only, only while the squad holds every code and the
//      eleven is legal; the caches (the auto-subs memo, hpMemo, hpLnkMemo) recompute: the projection and hpWin change
//      with a plan and come back without it. On the demo's tabs before the deadline, both ways the engine guesses the
//      eleven (no lineup read: projectedXI; last week's lineup in the Rosters tab's GW XI column);
//   P  the swaps (src/data/plan.js, pure) on built lineups: every pair of a lineup checked against a second method, the
//      goalkeeper rule, the formation's minimums, the order a swap leaves;
//   T  the store (src/plan.js): one key a league (the product's namespaced), a missing, broken or unwritable store is no
//      plan, a stale plan (another gameweek, another team, a squad changed, the deadline passed) is cleared, a swap back
//      to the likely eleven clears it, nothing is ever sent (the facts the phone sends are the same with a plan);
//   L  the label in each state: before the deadline LIKELY XI on Lineup, the Matchup page's Head to head (both sides) and
//      Pitch and the manager sheet's Lineup, YOUR PLAN on your side while your plan is in force; locked, live,
//      provisional and final: none, and no Plan control;
//   G  the page in Plan mode: tap, tap, swapped (the store, the engine, the chip, the projection); the unavailable
//      players are exactly the ones the rules refuse; Reset; the FPL Draft link; a card outside Plan mode still opens
//      the player sheet; the wiring in My team's click handler and main.js;
//   B  the bench call (wave 15) respects the plan: a swap the plan already made is no longer suggested;
//   R  the product build (__MW_PRODUCT__): the namespaced key, the same page, the product's words.
// Engine cases are built on a team the snapshot supports; where none does, the case is skipped with its reason, never
// failed, and no value of one day's snapshot is pinned. Plain Node.   node tests/app-plan16.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0, skips = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + String(info).slice(0, 700) : '')); };
const skip = (label, why) => { skips++; console.log('SKIP ' + label + ': ' + why); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg/tools/matchweek');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const S = require('./fixtures/matchday-states.js');
const L = require(path.join(MW, 'tools/league.js'));
const names = require(path.join(ROOT, 'fplgg/tools/demo/names.js')), build = require(path.join(ROOT, 'fplgg/tools/demo/build-demo.js'));
const CFG = L.load(), MAP = names.mapping(Object.keys(CFG.teams).map(t => ({ Team: t, Manager: CFG.teams[t].mgr })), build.leagueInitials(CFG), build.leagueShorts(CFG), CFG.aliases);
MAP.ban = names.banMap(CFG);
const CORE_RAW = rd('core.gen.js');
const CORE = names.substituteCode(CORE_RAW, MAP);
const ENGINE = L.header(names.anonymiseLeague(CFG, MAP, { clean: false })) + CORE;   /* El Matador's words */
const ENGINE_CLEAN = L.header(names.anonymiseLeague(CFG, MAP)) + CORE;                /* the demo's and the product's */
const TABS = S.read(path.join(ROOT, 'site/public/demo/data'));
const fileOf = name => String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const DASH = /[\u2013\u2014]/, EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const f1 = v => (Math.round(v * 10) / 10).toFixed(1);
const DRAFT_TEAM = 'https://draft.premierleague.com/team/my';
const SRC = {
  plan: rd('src/plan.js'), dplan: rd('src/data/plan.js'), lineup: rd('src/pages/team/lineup.js'), team: rd('src/pages/team.js'), main: rd('src/main.js'),
  matchup: rd('src/pages/matchday/matchup.js'), manager: rd('src/sheets/manager.js'), kit: rd('src/kit.js'), ui: rd('src/ui.js'), facts: rd('src/feed/showfacts.js'),
  tcss: rd('src/css/30-team.css'), kcss: rd('src/css/15-kit.css'), mcss: rd('src/css/20-matchday.css'), scss: rd('src/css/60-sheets.css'),
  v10: rd('src-prod/v10.js'), v12: rd('src-prod/v12.js'),
};
const noComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* an ES module as a function body: imports become lookups by resolved path, exports a returned object */
function modFn(src) {
  const out = [];
  const s = src.replace(/^import \* as (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2");')
    .replace(/^import \{([^}]+)\} from '([^']+)';?/gm, (m, list, p) => 'const {' + list.replace(/(\w+) as (\w+)/g, '$1: $2') + '} = __req("' + p + '");')
    .replace(/^import (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2").default;')
    .replace(/^export (async function|function|const|let) ([\w$]+)/gm, (m, k, nm) => { out.push(nm); return k + ' ' + nm; })
    .replace(/^export default /gm, 'const __default = ')
    .replace(/^export \{([^}]*)\};?/gm, (m, list) => { list.split(',').map(x => x.trim()).filter(Boolean).forEach(nm => out.push(nm)); return ''; });
  return '(function(__req){' + s + '\nreturn {' + out.map(nm => 'get ' + nm + '(){return ' + nm + '}').join(',') + (/const __default = /.test(s) ? (out.length ? ',' : '') + 'default: __default' : '') + '};})';
}
/* the last definition of a function in a classic script (core.gen.js carries base.js's xiOf too; v10's wins) */
function lift(src, name) {
  const re = new RegExp('^function ' + name + '\\(', 'gm'); let i = -1, m;
  while ((m = re.exec(src))) i = m.index;
  if (i < 0) return null;
  let depth = 0, j = src.indexOf('{', i);
  for (; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}') { depth--; if (!depth) break; } }
  return src.slice(i, j + 1);
}
const line = (src, start) => { const i = src.indexOf(start); return i < 0 ? null : src.slice(i, src.indexOf('\n', i)); };

/* ---------- the harness: the engine and the real modules in a vm ---------- */
const STUB = {
  'feed/index.js': { jiveTodo: () => [], jiveCall: () => null, buildPosts: () => [], shows: () => [], showPending: () => null, mmss: () => '', warm: () => { } },
  'feed/render.js': { mediaHTML: () => '' }, 'feed/articles.js': { allArticles: () => [], isCommishTeam: () => false, artHref: () => '' }, 'feed/voices.js': { pic: () => '', avatar: () => '', VOICES: {} },
  'feed/showsync.js': { showSlot: () => null, showNoteHTML: () => '', showKeys: () => [], showVoiced: () => false }, 'feed/gwarticles.js': { newest: () => null, newestPreview: () => null, linesHTML: () => '', gwArticles: () => '' },
  'data/tabs.js': { DEMO: false, PREVIEW: false, SEEN: {} }, 'usage.js': { usageHTML: () => '', usageWanted: () => false },
};
const MODS = ['ui.js', 'kit.js', 'data/plan.js', 'plan.js', 'data/bench.js', 'pages/team/bits.js', 'pages/team/lineup.js', 'pages/team.js', 'pages/matchday/model.js', 'pages/matchday/matchup.js', 'sheets/manager.js', 'feed/showfacts.js'];
async function boot(state, me, opt = {}) {
  const NOW = state.now.getTime();
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const store = Object.assign({}, opt.store || {});
  const ls = opt.noStore ? { getItem() { throw new Error('no storage'); }, setItem() { throw new Error('no storage'); }, removeItem() { throw new Error('no storage'); } }
    : { getItem: k => (k in store ? store[k] : null), setItem(k, v) { store[k] = String(v); }, removeItem(k) { delete store[k]; } };
  const sent = [];
  const ctx = { console: { log() { }, warn() { }, error: opt.quiet ? () => { } : console.error }, Date: FD, Math, JSON, Set, Map, WeakMap, Object, Array, String, Number, Boolean, parseFloat, parseInt, isNaN, isFinite, Promise, setTimeout, clearTimeout, Intl, RegExp, Error, Infinity, NaN, Symbol,
    window: {}, document: { createElement: () => ({ remove() { } }), head: { appendChild() { } }, body: { getAttribute: () => 'gw', dataset: {}, insertAdjacentHTML() { } }, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener() { }, fonts: null },
    localStorage: ls, navigator: {}, location: { search: '', hash: '' },
    fetch: (...a) => { sent.push(a); return Promise.resolve({ ok: true, json: () => ({}) }); }, XMLHttpRequest: function () { sent.push('xhr'); } };
  if (opt.product) ctx.__MW_PRODUCT__ = true;
  vm.createContext(ctx);
  vm.runInContext(opt.engine || ENGINE, ctx, { filename: 'core.js' });
  if (opt.fpl) vm.runInContext('LEAGUE.fpl = ' + (+opt.fpl), ctx);
  ctx.__tabs = name => { const t = state.tabs[fileOf(name)]; return Promise.resolve(t ? JSON.parse(JSON.stringify(t.rows)) : []); };
  await vm.runInContext('readTab = __tabs; loadData(true)', ctx);
  vm.runInContext('authPost = (...a) => { __sent.push(a); return Promise.resolve({ ok: true }); }; sendBeacon = () => false;', Object.assign(ctx, { __sent: sent }));
  const mods = {};
  const load = file => {
    if (STUB[file]) return STUB[file];
    if (mods[file]) return mods[file];
    const dir = path.posix.dirname(file);
    mods[file] = vm.runInContext(modFn(rd('src/' + file)), ctx, { filename: file })(p => load(path.posix.normalize(path.posix.join(dir, p))));
    return mods[file];
  };
  const M = {};
  MODS.forEach(f => { M[f.replace(/\.js$/, '')] = load(f); });
  if (!opt.noStore) store[M.ui.lsKey('emt-myteam')] = me;
  if (opt.product) { ctx.__ui = M.ui; vm.runInContext('authRead = () => null; myTeam = () => { const t = __ui.keptTeam(); return t && TEAMS[t] ? t : null; };', ctx); }
  else if (opt.noStore) { ctx.__me = me; vm.runInContext('authRead = () => null; myTeam = () => __me;', ctx); }
  const g = x => vm.runInContext(x, ctx);
  return { M, ctx, store, sent, D: g('D'), g, Plan: M.plan, P: M['data/plan'], LU: M['pages/team/lineup'], TEAM: M['pages/team'], page: M['pages/team'].default, MU: M['pages/matchday/matchup'], MS: M['sheets/manager'].default };
}
const codes = rows => rows.map(p => String(p.Code));
const setPlan = (A, p) => { A.ctx.__p = p ? Object.assign({ id: 't|' + JSON.stringify([p.gw, p.team, p.xi, p.bench]) }, p) : null; A.g('XI_PLAN = __p'); };
/* a page's text and the chips on it */
const un = s => String(s).replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#160;/g, ' ');
const text = h => un(String(h).replace(/<svg[^]*?<\/svg>/g, ' ').replace(/ (aria-label|title|onerror)="[^"]*"/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const chipsOf = h => [...String(h).matchAll(/<span class="chip( acc)? k-xic" role="note" aria-label="([^"]+)">([^<]+)<\/span>/g)].map(m => ({ acc: !!m[1], label: m[2], word: m[3] }));
const words = h => chipsOf(h).map(c => c.word).join(',');
/* the lineup page in a view */
const lineup = (A, view = 'pitch') => { A.LU.VIEW.lineup = view; return A.page.render('lineup', []); };
/* this team's matchup page in a view, and its index */
const muIndex = (A, team) => (A.D.fx || []).filter(f => +f.GW === A.D.gw).findIndex(f => f.Home === team || f.Away === team);
const matchup = (A, i, view = 'h2h') => { A.MU.ST.view = view; A.MU.ST.side = 'L'; A.MU.ST.at = -1; return A.MU.render([String(i)]); };

/* a legal swap of a starter and a bench player in a lineup of rows, with the biggest gap of the engine's own figures */
function bestSwap(A, team) {
  const lu = A.g('noPlan')(() => ({ xi: A.g('xiOf')(team), bench: A.g('benchOf')(team) }));
  if (lu.xi.length !== 11 || !lu.bench.length) return null;
  const proj = p => A.g('projOf')(p), flagged = p => String(p.Status || 'a') !== 'a';
  /* both play this gameweek and neither is FPL-flagged, so no likely auto-sub undoes the swap and both figures count */
  const plays = p => (A.D.cf || []).some(x => +x.GW === A.D.gw && (x.Home === p.Club || x.Away === p.Club));
  const all = [];
  lu.xi.forEach(x => lu.bench.forEach(b => {
    if (flagged(x) || flagged(b) || !plays(x) || !plays(b) || !A.P.canSwap(lu, String(x.Code), String(b.Code))) return;
    all.push({ out: x, inn: b, d: Math.abs(proj(b) - proj(x)) });
  }));
  /* the first, biggest gap first, that moves the projection by exactly the two figures (no likely auto-sub undoes it:
     a flagged starter elsewhere in the eleven can bring the man going off straight back on) */
  const keep = A.g('XI_PLAN'), base = A.g('noPlan')(() => A.g('teamProj')(team));
  for (const o of all.sort((x, y) => y.d - x.d)) {
    if (o.d < 0.3) break;
    const nx = A.P.swap(lu, String(o.out.Code), String(o.inn.Code)), plan = { gw: A.D.gw, team, xi: codes(nx.xi), bench: codes(nx.bench) };
    setPlan(A, plan);
    const moved = A.g('teamProj')(team) - base, want = proj(o.inn) - proj(o.out);
    A.ctx.__p = keep; A.g('XI_PLAN = __p');
    if (Math.abs(moved - want) < 1e-6) return { lu, nx, out: o.out, inn: o.inn, d: o.d, plan };
  }
  return null;
}

(async () => {
  /* ---------- P: the swaps, on built lineups ---------- */
  console.log('--- P the swaps (src/data/plan.js)');
  const PL = vm.runInContext(modFn(SRC.dplan), vm.createContext({ Math, String, Set, Array, Object }))(() => ({}));
  let CODE = 100;
  const mk = (pos, n) => ({ Code: String(++CODE), Pos: pos, Player: pos + ' ' + n });
  const lineupOf = (f, bench) => { const [d, m, w] = f.split('-').map(Number); const xi = [mk('GKP', 1)]; for (let i = 0; i < d; i++) xi.push(mk('DEF', i)); for (let i = 0; i < m; i++) xi.push(mk('MID', i)); for (let i = 0; i < w; i++) xi.push(mk('FWD', i)); return { xi, bench: bench.map((p, i) => mk(p, 'b' + i)) }; };
  const by = (lu, pos, i = 0, side) => (side === 'bench' ? lu.bench : side === 'xi' ? lu.xi : lu.xi.concat(lu.bench)).filter(p => p.Pos === pos)[i];
  const c = p => String(p.Code);
  /* the second method: the swap made by hand and the eleven counted */
  const ref = (lu, a, b) => {
    if (a === b) return false;
    const all = lu.xi.concat(lu.bench), A = all.find(p => c(p) === a), B = all.find(p => c(p) === b); if (!A || !B) return false;
    const ia = lu.xi.includes(A), ib = lu.xi.includes(B);
    if (ia && ib) return false;
    if (!ia && !ib) return A.Pos !== 'GKP' && B.Pos !== 'GKP';
    if ((A.Pos === 'GKP') !== (B.Pos === 'GKP')) return false;
    const xi = lu.xi.map(p => (p === A ? B : p === B ? A : p)), n = pos => xi.filter(p => p.Pos === pos).length;
    return n('GKP') === 1 && n('DEF') >= 3 && n('MID') >= 2 && n('FWD') >= 1;
  };
  const FORMS = ['4-4-2', '3-5-2', '3-4-3', '4-5-1', '5-4-1', '5-3-2', '4-3-3', '5-2-3'];
  const BENCHES = { '4-4-2': ['GKP', 'DEF', 'MID', 'FWD'], '3-5-2': ['GKP', 'DEF', 'DEF', 'FWD'], '3-4-3': ['GKP', 'DEF', 'DEF', 'MID'], '4-5-1': ['GKP', 'DEF', 'FWD', 'FWD'], '5-4-1': ['GKP', 'MID', 'FWD', 'FWD'], '5-3-2': ['GKP', 'MID', 'MID', 'FWD'], '4-3-3': ['GKP', 'DEF', 'MID', 'MID'], '5-2-3': ['GKP', 'MID', 'MID', 'MID'] };
  let pairs = 0, wrong = [];
  FORMS.forEach(f => {
    const lu = lineupOf(f, BENCHES[f]), all = lu.xi.concat(lu.bench).map(c);
    all.forEach(a => all.concat(['999999']).forEach(b => { pairs++; const want = ref(lu, a, b), got = PL.canSwap(lu, a, b); if (want !== got) wrong.push(f + ' ' + a + '>' + b + ' ' + got + ' v ' + want); const sw = PL.swap(lu, a, b); if (!!sw !== want) wrong.push(f + ' swap ' + a + '>' + b); if (sw && !PL.legal(sw.xi)) wrong.push(f + ' an illegal eleven from ' + a + '>' + b); }));
    all.forEach(a => { const o = [...PL.options(lu, a)].sort().join(), w = all.filter(b => ref(lu, a, b)).sort().join(); if (o !== w) wrong.push(f + ' options of ' + a + ': ' + o + ' v ' + w); });
  });
  check('P1 every pair of players in eight formations (' + pairs + ' pairs): a swap is allowed exactly when a second method, the swap made by hand and the eleven counted, says so; options() lists exactly those; no allowed swap leaves an illegal eleven', wrong.length === 0, wrong.slice(0, 6).join(' | '));
  {
    const lu = lineupOf('4-4-2', ['GKP', 'DEF', 'MID', 'FWD']), gk = by(lu, 'GKP', 0, 'xi'), gk2 = by(lu, 'GKP', 0, 'bench');
    check('P2 the goalkeeper swaps only with the other goalkeeper: the keeper for his bench twin yes; the keeper for a bench outfielder, an outfielder for the bench keeper, the bench keeper within the bench, no', PL.canSwap(lu, c(gk), c(gk2)) && PL.canSwap(lu, c(gk2), c(gk)) && !lu.bench.filter(p => p.Pos !== 'GKP').some(p => PL.canSwap(lu, c(gk), c(p)) || PL.canSwap(lu, c(p), c(gk2))) && !lu.xi.filter(p => p.Pos !== 'GKP').some(p => PL.canSwap(lu, c(p), c(gk2))));
    check('P3 two starters never swap (nothing would change), nor a player with himself, nor one not in the lineup', !PL.canSwap(lu, c(lu.xi[1]), c(lu.xi[5])) && !PL.canSwap(lu, c(lu.xi[3]), c(lu.xi[3])) && !PL.canSwap(lu, c(lu.xi[3]), '424242') && PL.swap(lu, c(lu.xi[1]), c(lu.xi[5])) === null);
    const l352 = lineupOf('3-5-2', ['GKP', 'DEF', 'MID', 'FWD']), l451 = lineupOf('4-5-1', ['GKP', 'DEF', 'MID', 'FWD']), l343 = lineupOf('3-4-3', ['GKP', 'DEF', 'MID', 'MID']), l532 = lineupOf('5-3-2', ['GKP', 'DEF', 'MID', 'FWD']);
    check('P4 the minimums: in a 3-5-2 a defender goes off only for a defender; in a 4-5-1 the one forward only for a forward; a 5-3-2 can lose a defender to a midfielder (4-4-2) or a forward (4-3-3); a 3-4-3 a forward to a midfielder (3-5-2)',
      PL.canSwap(l352, c(by(l352, 'DEF', 0, 'xi')), c(by(l352, 'DEF', 0, 'bench'))) && !PL.canSwap(l352, c(by(l352, 'DEF', 0, 'xi')), c(by(l352, 'MID', 0, 'bench'))) && !PL.canSwap(l352, c(by(l352, 'DEF', 0, 'xi')), c(by(l352, 'FWD', 0, 'bench')))
      && PL.canSwap(l451, c(by(l451, 'FWD', 0, 'xi')), c(by(l451, 'FWD', 0, 'bench'))) && !PL.canSwap(l451, c(by(l451, 'FWD', 0, 'xi')), c(by(l451, 'MID', 0, 'bench'))) && !PL.canSwap(l451, c(by(l451, 'FWD', 0, 'xi')), c(by(l451, 'DEF', 0, 'bench')))
      && PL.canSwap(l532, c(by(l532, 'DEF', 0, 'xi')), c(by(l532, 'MID', 0, 'bench'))) && PL.canSwap(l532, c(by(l532, 'DEF', 0, 'xi')), c(by(l532, 'FWD', 0, 'bench')))
      && PL.canSwap(l343, c(by(l343, 'FWD', 0, 'xi')), c(by(l343, 'MID', 0, 'bench'))));
    const s = PL.swap(lu, c(by(lu, 'DEF', 1, 'xi')), c(by(lu, 'MID', 0, 'bench')));
    check('P5 a swap keeps the eleven in slot order (the keeper, then each line in its order, the man coming on at the end of his line) and the bench in its order (the man going off in the slot the other left)',
      !!s && s.xi.map(p => p.Pos).join() === 'GKP,DEF,DEF,DEF,MID,MID,MID,MID,MID,FWD,FWD' && c(s.xi[8]) === c(by(lu, 'MID', 0, 'bench')) && codes(s.xi.filter(p => p.Pos === 'DEF')).join() === [0, 2, 3].map(i => c(by(lu, 'DEF', i, 'xi'))).join()
      && codes(s.bench).join() === [lu.bench[0], lu.bench[1], by(lu, 'DEF', 1, 'xi'), lu.bench[3]].map(c).join() && codes(lu.bench).join() !== codes(s.bench).join());
    const same = PL.swap(lu, c(by(lu, 'MID', 2, 'xi')), c(by(lu, 'MID', 0, 'bench')));
    check('P6 a starter for a bench player at his own position takes his place in the line', !!same && c(same.xi[7]) === c(by(lu, 'MID', 0, 'bench')));
    const bb = PL.swap(lu, c(lu.bench[1]), c(lu.bench[3]));
    check('P7 two bench outfielders change the order FPL brings them on; the eleven is untouched', !!bb && codes(bb.bench).join() === [lu.bench[0], lu.bench[3], lu.bench[2], lu.bench[1]].map(c).join() && codes(bb.xi).join() === codes(lu.xi).join());
    check('P8 a swap and the same swap back are the lineup it started from (sameLineup: the same eleven, the same bench order); a bench reorder is not the same lineup', PL.sameLineup(PL.swap(s, c(by(lu, 'MID', 0, 'bench')), c(by(lu, 'DEF', 1, 'xi'))), lu) && !PL.sameLineup(s, lu) && !PL.sameLineup(bb, lu));
    check('P9 the module reads nothing but its arguments: no engine global, no page, no storage, no network', !/\b(D\.|XI_PLAN|xiOf|benchOf|document|localStorage|window|fetch)\b/.test(noComments(SRC.dplan)) && !/^import /m.test(SRC.dplan));
  }

  /* ---------- E: the engine's hook ---------- */
  const PRE = S.pre(TABS), LOCKED = S.locked(TABS);
  /* before the deadline with last week's lineup still in the Rosters tab (what Code.gs leaves there until FPL shows the new one) */
  const PRE_LAST = { tabs: LOCKED.tabs, gw: PRE.gw, now: PRE.now };
  const A0 = await boot(PRE, '');
  const teams = Object.keys(A0.g('TEAMS'));
  /* the team to build on: a likely eleven with a legal swap whose two figures differ, and a matchup this gameweek */
  let T = null;
  for (const t of teams) { if (muIndex(A0, t) < 0 || A0.g('isAvg')(t)) continue; const s = bestSwap(A0, t); if (s && (!T || s.d > T.s.d)) T = { team: t, s }; }
  console.log('--- E the engine\'s hook, on ' + (T ? T.team + ' (' + T.s.out.Player + ' off, ' + T.s.inn.Player + ' on)' : 'no team'));
  check('E0 core.gen.js and src-prod carry the same plan code: XI_PLAN, planOf, planId, noPlan, xiOf and benchOf (v10), hpMemo and hpLnkMemo\'s key (v12); the auto-subs memo keys on it',
    ['planOf', 'planId', 'noPlan', 'xiOf', 'benchOf', 'projectedXI'].every(n => lift(CORE_RAW, n) && lift(CORE_RAW, n) === lift(SRC.v10, n)) && line(CORE_RAW, 'let XI_PLAN=') === 'let XI_PLAN=null;' && line(SRC.v10, 'let XI_PLAN=') === 'let XI_PLAN=null;'
    && lift(CORE_RAW, 'hpMemo') === lift(SRC.v12, 'hpMemo') && /HPC\.__p!==XI_PLAN/.test(lift(CORE_RAW, 'hpMemo')) && line(CORE_RAW, '  const key=[D.ro,D.gwsByGw') === line(SRC.v12, '  const key=[D.ro,D.gwsByGw') && /,HPC,XI_PLAN\];$/.test(line(CORE_RAW, '  const key=[D.ro,D.gwsByGw'))
    && /autoSubs=function\(team,likely\)\{const k=\[[^\]]*,XI_PLAN\];/.test(CORE_RAW) && /const pl=planOf\(team\);if\(pl\)return pl\.xi;/.test(lift(CORE_RAW, 'xiOf')) && /const pl=planOf\(team\);if\(pl\)return pl\.bench;/.test(lift(CORE_RAW, 'benchOf')));
  if (!T) skip('E1 to E12', 'no manager in this snapshot has a legal swap between two fit players whose projections differ by 0.3 or more, before the deadline');
  else {
    for (const [nm, st] of [['no lineup read yet', PRE], ['last week\'s lineup in GW XI', PRE_LAST]]) {
      const A = await boot(st, T.team), g = A.g, team = T.team;
      const s = bestSwap(A, team);
      if (!s) { skip('E1 (' + nm + ')', 'the swap built on the first state does not hold here'); continue; }
      const others = teams.filter(t => t !== team), before = {};
      others.forEach(t => { before[t] = codes(g('xiOf')(t)).join() + '|' + codes(g('benchOf')(t)).join(); });
      const f = (A.D.fx || []).filter(x => +x.GW === A.D.gw)[muIndex(A, team)];
      const proj0 = g('teamProj')(team), win0 = g('hpWin')(f), as0 = codes(g('autoSubs')(team, true).xi).join(), id0 = g('planId')();
      setPlan(A, s.plan);
      const xi1 = codes(g('xiOf')(team)), bench1 = codes(g('benchOf')(team));
      check('E1 (' + nm + ') with a plan, xiOf and benchOf return it for that team, in its order; planId names it', xi1.join() === s.plan.xi.join() && bench1.join() === s.plan.bench.join() && id0 === '' && g('planId')() === A.g('XI_PLAN').id, xi1.join() + ' v ' + s.plan.xi.join());
      check('E2 (' + nm + ') every other manager\'s eleven and bench are what they were', others.every(t => codes(g('xiOf')(t)).join() + '|' + codes(g('benchOf')(t)).join() === before[t]));
      const subs = g('autoSubs')(team, true), proj1 = g('teamProj')(team), win1 = g('hpWin')(f);
      const plain = !subs.subs.length && !g('noPlan')(() => g('autoSubs')(team, true).subs.length);
      const want = proj0 + g('projOf')(s.inn) - g('projOf')(s.out);
      check('E3 (' + nm + ') the caches follow it: the auto-subs, the projection (by the two players\' own figures: ' + f1(proj0) + ' to ' + f1(proj1) + ') and the win chance change', codes(subs.xi).sort().join() !== as0.split(',').sort().join() && Math.abs(proj1 - proj0) > 0.25 && (!plain || Math.abs(proj1 - want) < 1e-6) && win1.h !== win0.h && Math.abs((A.D.fx.find(x => x === f).Home === team ? win1.muH : win1.muA) - proj1) < 1e-6, [proj0, proj1, want, win0.h, win1.h].join(' '));
      check('E4 (' + nm + ') noPlan runs without it (the likely eleven, the first projection and win chance) and puts it back', g('noPlan')(() => codes(g('xiOf')(team)).join() !== xi1.join() && Math.abs(g('teamProj')(team) - proj0) < 1e-9 && g('hpWin')(f).h === win0.h && g('planId')() === '') && codes(g('xiOf')(team)).join() === xi1.join());
      const keepDl = A.D.dlPassed; A.D.dlPassed = true;
      const afterDl = codes(g('xiOf')(team)).join() !== xi1.join(); A.D.dlPassed = keepDl;
      check('E5 (' + nm + ') ignored once the deadline has passed (FPL\'s lineup takes over)', afterDl);
      setPlan(A, Object.assign({}, s.plan, { gw: A.D.gw + 1 }));
      const otherGw = codes(g('xiOf')(team)).join() !== xi1.join();
      setPlan(A, Object.assign({}, s.plan, { team: others[0] }));
      const otherTeam = codes(g('xiOf')(team)).join() !== xi1.join() && codes(g('xiOf')(others[0])).join() + '|' + codes(g('benchOf')(others[0])).join() === before[others[0]];
      check('E6 (' + nm + ') ignored for another gameweek, and for another team (neither his eleven nor yours is the plan)', otherGw && otherTeam);
      /* a waiver since: one of the plan's players has left the squad */
      setPlan(A, s.plan);
      const ro0 = A.D.ro, gone = s.plan.bench[s.plan.bench.length - 1];
      A.D.ro = ro0.map(r => (String(r.Code) === gone && r.Team === team ? Object.assign({}, r, { Team: others[0] }) : r));
      const waiver = codes(g('xiOf')(team)).join() !== xi1.join() && !g('planOf')(team);
      A.D.ro = ro0;
      check('E7 (' + nm + ') ignored once the squad no longer holds every code in it (a waiver or a trade since)', waiver && codes(g('xiOf')(team)).join() === xi1.join());
      const gkOut = s.plan.xi.find(x => g('xiOf')(team).find(p => String(p.Code) === x).Pos === 'GKP'), outB = s.plan.bench.find(x => g('benchOf')(team).find(p => String(p.Code) === x).Pos !== 'GKP');
      setPlan(A, Object.assign({}, s.plan, { xi: s.plan.xi.map(x => (x === gkOut ? outB : x)), bench: s.plan.bench.map(x => (x === outB ? gkOut : x)) }));
      const noKeeper = !g('planOf')(team);
      setPlan(A, Object.assign({}, s.plan, { xi: s.plan.xi.slice(0, 10), bench: s.plan.bench.concat(s.plan.xi.slice(10)) }));
      const ten = !g('planOf')(team);
      setPlan(A, Object.assign({}, s.plan, { bench: s.plan.bench.slice(1) }));
      const short = !g('planOf')(team);
      check('E8 (' + nm + ') ignored when it is not a whole legal lineup of the squad: an eleven with no keeper, ten starters, a player missing', noKeeper && ten && short);
      setPlan(A, null);
      const proj2 = g('teamProj')(team), win2 = g('hpWin')(f);
      check('E9 (' + nm + ') without it every figure comes back: the eleven, the projection and the win chance', codes(g('xiOf')(team)).join() !== xi1.join() && Math.abs(proj2 - proj0) < 1e-9 && win2.h === win0.h && win2.a === win0.a && codes(g('autoSubs')(team, true).xi).join() === as0);
    }
  }

  /* ---------- T: the store ---------- */
  console.log('--- T the store (src/plan.js)');
  if (!T) skip('T1 to T9', 'no team to build a plan on (E)');
  else {
    const team = T.team, other = teams.find(t => t !== team);
    let A = await boot(PRE, team);
    const s = bestSwap(A, team), key = A.M.ui.lsKey('emt-plan');
    check('T1 the key: emt-plan in El Matador and the demo, emt-<id>-plan in the product (UI.lsKey: one plan a league), not shared like the theme', key === 'emt-plan' && A.M.ui.lsKey('emt-plan', true, 1234) === 'emt-1234-plan' && A.Plan.KEY === 'emt-plan' && !A.M.ui.LS_SHARED.includes('emt-plan'));
    check('T2 nothing kept is no plan: the engine has none, the page says LIKELY XI', A.Plan.sync() === null && A.g('XI_PLAN') === null && words(lineup(A)) === 'LIKELY XI');
    const good = JSON.stringify(s.plan);
    const bad = { '{not json': 'unreadable', '[]': 'a list', '{"gw":"x"}': 'no gameweek', [JSON.stringify(Object.assign({}, s.plan, { xi: s.plan.xi.slice(1) }))]: 'ten starters', [JSON.stringify(Object.assign({}, s.plan, { bench: [s.plan.xi[0]].concat(s.plan.bench.slice(1)) }))]: 'a starter on the bench too', [JSON.stringify(Object.assign({}, s.plan, { xi: s.plan.xi.map(Number) }))]: 'numbers for codes' };
    const badOut = [];
    for (const [raw, why] of Object.entries(bad)) { const B = await boot(PRE, team, { store: { 'emt-plan': raw } }); if (B.Plan.sync() !== null || B.g('XI_PLAN') !== null || 'emt-plan' in B.store) badOut.push(why); }
    check('T3 a store that is not a plan (unreadable, a list, no gameweek, ten starters, a starter on the bench too, numbers for codes) is no plan, and is cleared', badOut.length === 0, badOut.join(', '));
    const N = await boot(PRE, team, { noStore: true });
    const nh = lineup(N);
    check('T4 a phone without storage (every read and write throws) simply has no plan: nothing breaks, no Plan control, a swap changes nothing, LIKELY XI still says what the eleven is', N.M.ui.you() === team && N.Plan.storable() === false && N.Plan.editable(team) === false && N.Plan.sync() === null && N.Plan.swapPlayers(team, String(s.out.Code), String(s.inn.Code)) === false && !/data-plan-mode/.test(nh) && words(nh) === 'LIKELY XI' && N.g('XI_PLAN') === null);
    const P1 = await boot(PRE, team, { store: { 'emt-plan': good } });
    check('T5 a plan kept for this gameweek and your team is in force: the engine reads it', !!P1.Plan.sync() && codes(P1.g('xiOf')(team)).join() === s.plan.xi.join() && P1.Plan.active(team) && !P1.Plan.active(other));
    const stale = [];
    { const B = await boot(PRE, team, { store: { 'emt-plan': JSON.stringify(Object.assign({}, s.plan, { gw: s.plan.gw - 1 })) } }); if (B.Plan.sync() !== null || 'emt-plan' in B.store) stale.push('another gameweek'); }
    { const B = await boot(PRE, other, { store: { 'emt-plan': good } }); if (B.Plan.sync() !== null || 'emt-plan' in B.store || codes(B.g('xiOf')(team)).join() === s.plan.xi.join()) stale.push('another team followed'); }
    { const tabs = JSON.parse(JSON.stringify(PRE.tabs)), gone = s.plan.bench[s.plan.bench.length - 1]; tabs.rosters.rows.forEach(r => { if (String(r.Code) === gone && r.Team === team) r.Team = other; });
      const B = await boot({ tabs, now: PRE.now }, team, { store: { 'emt-plan': good } }); if (B.Plan.sync() !== null || 'emt-plan' in B.store) stale.push('a squad changed'); }
    for (const st of ['locked', 'live', 'prov', 'final']) { const B = await boot(S[st](TABS), team, { store: { 'emt-plan': good } }); if (B.Plan.sync() !== null || 'emt-plan' in B.store || B.g('XI_PLAN') !== null) stale.push(st); }
    check('T6 a stale plan is cleared: another gameweek, another team followed on this phone, a squad changed since, and once the deadline has passed (locked, live, provisional, final: FPL\'s real lineup takes over)', stale.length === 0, stale.join(', '));
    A = await boot(PRE, team);
    const ok = A.Plan.swapPlayers(team, String(s.out.Code), String(s.inn.Code)), kept = JSON.parse(A.store['emt-plan'] || 'null');
    check('T7 a swap keeps { gw, team, xi, bench } and nothing else: the codes in slot order and in the bench\'s order', ok && !!kept && Object.keys(kept).join() === 'gw,team,xi,bench' && kept.gw === A.D.gw && kept.team === team && kept.xi.join() === s.plan.xi.join() && kept.bench.join() === s.plan.bench.join() && A.g('planId')() !== '', JSON.stringify(kept));
    const back = A.Plan.swapPlayers(team, String(s.inn.Code), String(s.out.Code));
    check('T8 the same swap back is the likely eleven again: the plan is cleared, not kept as a copy of it', back && !('emt-plan' in A.store) && A.g('XI_PLAN') === null && A.Plan.sync() === null);
    /* the plan never leaves the phone: the facts the phone sends are the same with it; nothing it does calls out */
    const B = await boot(PRE, team, { store: { 'emt-plan': good } });
    B.Plan.sync();
    const withPlan = JSON.stringify(B.M['feed/showfacts'].computeFacts()), withPlanXi = codes(B.g('xiOf')(team)).join();
    setPlan(B, null);
    const without = JSON.stringify(B.M['feed/showfacts'].computeFacts());
    check('T9 the plan never leaves the phone: the preview facts the phone sends (the Show and the preview are written from them) are the same with it in force and without; the plan is still in force after; no call out', withPlan === without && withPlanXi === s.plan.xi.join() && B.sent.length === 0 && A.sent.length === 0
      && !/fetch\(|XMLHttpRequest|authPost|sendBeacon|authBuildReq/.test(noComments(SRC.plan) + noComments(SRC.dplan)) && /export function computeFacts\(\) \{ return noPlan\(previewFacts\); \}/.test(SRC.facts) && /export function computeRecapFacts\(g\) \{ return noPlan\(\(\) => recapFacts\(g\)\); \}/.test(SRC.facts)
      && /r = noPlan\(\(\) => withFastXi\(/.test(SRC.ui) && /const build = \(\) => noPlan\(\(\) => \(\{ mdl: hpSimModel\(\), seed: hpSeed\(\) \}\)\);/.test(SRC.ui), withPlan.length + ' ' + without.length);
  }

  /* ---------- L: the label in each state ---------- */
  console.log('--- L the label');
  if (!T) skip('L1 to L6', 'no team to build a plan on (E)');
  else {
    const team = T.team;
    const A = await boot(PRE, team), i = muIndex(A, team), j = (A.D.fx || []).filter(f => +f.GW === A.D.gw).findIndex((f, k) => k !== i && !A.g('isAvg')(f.Home) && !A.g('isAvg')(f.Away));
    const opp = (() => { const f = A.D.fx.filter(x => +x.GW === A.D.gw)[i]; return f.Home === team ? f.Away : f.Home; })();
    const lp = lineup(A), ll = lineup(A, 'list'), h2h = matchup(A, i), pit = matchup(A, i, 'pitch'), ms = A.MS.render(team);
    const allChips = [lp, ll, h2h, pit, ms].map(chipsOf).flat();
    check('L1 before the deadline, the likely eleven says so: LIKELY XI on Lineup (pitch and list, under the toolbar), on the Matchup page\'s Head to head over each side and on its Pitch beside the formation, and on the manager sheet\'s Lineup beside the formation',
      words(lp) === 'LIKELY XI' && words(ll) === 'LIKELY XI' && words(h2h) === 'LIKELY XI,LIKELY XI' && words(pit) === 'LIKELY XI' && words(ms) === 'LIKELY XI'
      && /<div class="tm-xis"><span class="chip k-xic"/.test(lp) && /<div class="md-xis"><span><span class="chip k-xic"[^]*?<\/span><\/span><span><\/span><span class="r"><span class="chip k-xic"/.test(h2h) && /<div class="md-pk"><span class="n">[^<]*<\/span><span class="chip k-xic"/.test(pit) && /<span class="k-box-s t-meta">\d-\d-\d<span class="chip k-xic"/.test(ms),
      [words(lp), words(ll), words(h2h), words(pit), words(ms)].join(' | '));
    check('L2 the chip is the app\'s neutral chip with an aria-label that says what it means; no line explains it (the old "Likely lineup until the deadline." is gone)', allChips.every(c => !c.acc && c.label === 'Likely eleven until the deadline') && ![lp, ll, h2h, pit, ms].some(h => /Likely lineup until the deadline|likely XI<|· likely XI/.test(h)) && !/tm-pnote/.test(SRC.lineup));
    A.Plan.swapPlayers(team, String(T.s.out.Code), String(T.s.inn.Code));
    const lp2 = lineup(A), h2h2 = matchup(A, i), pit2 = matchup(A, i, 'pitch'), ms2 = A.MS.render(team), msOpp = A.MS.render(opp);
    A.MU.ST.view = 'pitch'; A.MU.ST.side = 'R'; A.MU.ST.at = i; const pitR = A.MU.render([String(i)]);
    const other = j > -1 ? matchup(A, j) : null;
    check('L3 with your plan in force your side says YOUR PLAN, in the accent: Lineup, your side of Head to head (the left), your Pitch, your manager sheet; the other side and his sheet still LIKELY XI',
      words(lp2) === 'YOUR PLAN' && words(h2h2) === 'YOUR PLAN,LIKELY XI' && words(pit2) === 'YOUR PLAN' && words(pitR) === 'LIKELY XI' && words(ms2) === 'YOUR PLAN' && words(msOpp) === 'LIKELY XI'
      && chipsOf(lp2)[0].acc && chipsOf(lp2)[0].label === 'Your plan, kept on this phone only', [words(lp2), words(h2h2), words(pit2), words(pitR), words(ms2), words(msOpp)].join(' | '));
    if (other) check('L4 another matchup on the same phone is unaffected: LIKELY XI on both sides', words(other) === 'LIKELY XI,LIKELY XI', words(other));
    else skip('L4', 'this gameweek has no second matchup between two managers');
    const none = [];
    for (const st of ['locked', 'live', 'prov', 'final']) {
      const B = await boot(S[st](TABS), team, { store: { 'emt-plan': JSON.stringify(T.s.plan) } });
      B.Plan.sync();
      const pages = [lineup(B), lineup(B, 'list'), matchup(B, i), matchup(B, i, 'pitch'), B.MS.render(team)];
      if (pages.some(h => /k-xic|tm-xis|md-xis|LIKELY XI|YOUR PLAN|data-plan/.test(h))) none.push(st + ' (' + B.M.ui.weekState() + ')');
    }
    check('L5 after the deadline nothing changes from before this wave: locked, live, provisional and final draw no chip, no state row and no Plan control', none.length === 0, none.join(', '));
    check('L6 one chip, the kit\'s (xiChip), in the app\'s chip and the accent\'s own pair; tokens only', /export function xiChip\(plan\) \{/.test(SRC.kit) && /\.chip\.acc\{--chip-bg:var\(--acc\);--chip-tx:var\(--acc-tx\)\}/.test(SRC.kcss) && /K\.xiChip\(mine\)/.test(SRC.lineup) && /K\.xiChip\(UI\.planActive\(t\)\)/.test(SRC.matchup) && /xiChip\(UI\.planActive\(team\)\)/.test(SRC.manager) && !/plan\.js/.test(SRC.matchup + SRC.manager)
      && !/#[0-9a-f]{3,8}\b|rgb\(/i.test([SRC.tcss, SRC.mcss, SRC.scss].map(css => (css.match(/\.(tm-planb|tm-xis|tm-xia|tm-pbtn|tm-pout|tm-pp|md-xis)[^{]*\{[^}]*\}/g) || []).join('')).join('')));
  }

  /* ---------- G: the page in Plan mode ---------- */
  console.log('--- G the page in Plan mode');
  if (!T) skip('G1 to G9', 'no team to build a plan on (E)');
  else {
    const team = T.team, A = await boot(PRE, team), LU = A.LU;
    A.Plan.sync();
    const h0 = lineup(A), proj0 = A.g('teamProj')(team);
    check('G1 out of Plan mode: the Plan control beside Pitch and List (before the deadline, your team, a phone that can keep it), every card opens the player sheet as today', /<span class="seg" role="tablist" aria-label="View">[^]*?<\/span><button type="button" class="btn ghost tm-planb" data-plan-mode aria-pressed="false" aria-label="Plan your lineup">Plan<\/button><\/div>/.test(h0) && !/data-plan="/.test(h0) && (h0.match(/<span class="plate mini" style="width:\d+px" data-open="player:/g) || []).length >= 15);
    LU.EDIT.on = true; LU.EDIT.sel = null;
    const h1 = lineup(A), lu = A.Plan.current(team);
    const cards = [...h1.matchAll(/<span class="plate mini( tm-pp[^"]*)?" style="width:\d+px"( data-plan="(\w+)")?/g)];
    check('G2 in Plan mode: Done (pressed), each of the fifteen a tap target that picks him (data-plan, no player sheet), as you set them: the eleven and the bench in FPL\'s order', /<button type="button" class="btn ghost tm-planb on" data-plan-mode aria-pressed="true" aria-label="Done planning">Done<\/button>/.test(h1) && cards.length === lu.xi.length + lu.bench.length && cards.every(m => m[3]) && !/data-open="player:/.test(h1.slice(h1.indexOf('tm-pitch'), h1.indexOf('tm-bench') + 2000)) && new Set(cards.map(m => m[3])).size === cards.length);
    const a = String(T.s.out.Code), b = String(T.s.inn.Code);
    A.TEAM.planTap(a);
    const h2 = lineup(A), opts = A.P.options(lu, a);
    const st = [...h2.matchAll(/<span class="plate mini tm-pp( sel| no)?" style="width:\d+px" data-plan="(\w+)"><button type="button" aria-pressed="(true|false)"( aria-disabled="true")? class="fc mini/g)];
    const bad = st.filter(m => { const code = m[2], sel = code === a, no = !sel && !opts.has(code); return (m[1] || '') !== (sel ? ' sel' : no ? ' no' : '') || m[3] !== String(sel) || !!m[4] !== no; });
    check('G3 after the first tap he is lit (pressed) and the players a swap with him would make illegal are unavailable (aria-disabled), exactly the ones the rules refuse (' + opts.size + ' he may swap with)', st.length === cards.length && bad.length === 0 && opts.size > 0 && opts.has(b), bad.map(m => m[2]).join());
    const ll = lineup(A, 'list');
    check('G4 the list view in Plan mode: the same taps on its rows (a button each, pressed or unavailable as on the pitch)', (ll.match(/class="row tap tm-lr( off)? tm-pp( sel| no)?" data-plan="\w+" role="button" tabindex="0" aria-pressed="(true|false)"/g) || []).length === lu.xi.length + lu.bench.length && /tm-pp sel" data-plan="/.test(ll));
    A.LU.VIEW.lineup = 'pitch';
    A.TEAM.planTap(b);
    const h3 = lineup(A), kept = JSON.parse(A.store['emt-plan'] || 'null'), proj1 = A.g('teamProj')(team);
    check('G5 tap, tap: swapped. The plan is kept on this phone, the engine reads it, the chip says YOUR PLAN, and the toolbar\'s projection is the new one (' + f1(proj0) + ' to ' + f1(proj1) + ')', LU.EDIT.sel === null && !!kept && kept.xi.includes(b) && kept.bench.includes(a) && codes(A.g('xiOf')(team)).includes(b) && words(h3) === 'YOUR PLAN' && new RegExp('Projected <b class="n">' + f1(proj1).replace('.', '\\.') + '</b>').test(h3) && f1(proj1) !== f1(proj0), JSON.stringify(kept));
    const xiNow = codes(A.g('xiOf')(team)), s1 = xiNow.find(x => x !== b && lu.xi.some(p => String(p.Code) === x && p.Pos !== 'GKP')), s2 = xiNow.find(x => x !== s1 && x !== b && lu.xi.some(p => String(p.Code) === x && p.Pos !== 'GKP'));
    A.TEAM.planTap(s1); A.TEAM.planTap(s2);
    check('G6 a tap on a player he cannot swap with changes nothing and picks that player instead (two starters: no swap)', LU.EDIT.sel === s2 && JSON.stringify(JSON.parse(A.store['emt-plan'])) === JSON.stringify(kept));
    A.TEAM.planTap(s2);
    check('G7 a tap on the one picked lets him go', LU.EDIT.sel === null);
    LU.EDIT.on = false;
    const h4 = lineup(A);
    check('G8 your plan in force: YOUR PLAN, Reset, and a button to FPL Draft\'s own lineup page in a new tab (Matchweek writes nothing to FPL)', /<div class="tm-xis"><span class="chip acc k-xic"[^>]*>YOUR PLAN<\/span><span class="tm-xia"><button type="button" class="btn ghost tm-pbtn" data-plan-reset aria-label="Reset to the likely eleven">Reset<\/button><a class="btn ghost tm-pbtn tm-pout" href="https:\/\/draft\.premierleague\.com\/team\/my" target="_blank" rel="noopener" aria-label="Open FPL Draft to set this lineup">Open FPL Draft<svg/.test(h4) && LU.DRAFT_TEAM === DRAFT_TEAM && /data-open="player:/.test(h4) && !/data-plan="/.test(h4));
    A.Plan.clear();
    const h5 = lineup(A);
    check('G9 Reset: back to the likely eleven (the store empty, the engine without it, LIKELY XI, the first projection)', !('emt-plan' in A.store) && A.g('XI_PLAN') === null && words(h5) === 'LIKELY XI' && !/data-plan-reset/.test(h5) && Math.abs(A.g('teamProj')(team) - proj0) < 1e-9);
    check('G10 the wiring: My team\'s taps (Plan, Reset, a card in Plan mode, Enter or Space on a row) end at My team (the redraw moves a tapped, loaded photo into the new page, where main.js would read it as a tap on a player: Preview run #38), and main.js settles the plan before every draw',
      /if \(\(b = t\.closest\('\[data-plan-mode\]'\)\)\) \{ e\.stopPropagation\(\); EDIT\.on = !EDIT\.on; EDIT\.sel = null; rerender\(\); return; \}/.test(SRC.team) && /if \(\(b = t\.closest\('\[data-plan-reset\]'\)\)\) \{ e\.stopPropagation\(\); Plan\.clear\(\); EDIT\.sel = null; rerender\(\); return; \}/.test(SRC.team)
      && /if \(\(b = t\.closest\('\[data-plan\]'\)\)\) \{ e\.preventDefault\(\); e\.stopPropagation\(\); planTap\(b\.getAttribute\('data-plan'\)\); rerender\(\); return; \}/.test(SRC.team) && /closest\('\[data-open\]\[tabindex\],\[data-plan\]\[tabindex\]'\)/.test(SRC.team)
      && /  if \(!D \|\| !D\.ro \|\| !D\.ro\.length\) return;\n  try \{ Plan\.sync\(\); \} catch \(e\) \{ console\.error\(e\); \}/.test(SRC.main));
  }

  /* ---------- B: the bench call respects the plan ---------- */
  console.log('--- B the bench call');
  {
    let found = null;
    for (const t of teams) { const A = await boot(PRE, t); const sw = A.LU.swapList(t); if (sw.length) { found = { t, A, sw }; break; } }
    let how = 'the snapshot\'s own';
    if (!found && T) {
      /* none in this snapshot: hand the engine's reader two figures (the cards and the row both read it, as wave 15's test) */
      const A = await boot(PRE, T.team), t = T.team;
      A.ctx.__fix = {}; A.g('(() => { const ep0 = epOf; epOf = c => (String(c) in __fix ? __fix[String(c)] : ep0(c)); })()');
      const lu = A.Plan.likely(t), inn = lu.bench.find(p => p.Pos !== 'GKP' && String(p.Status || 'a') === 'a'), out = inn && lu.xi.find(p => p.Pos === inn.Pos);
      if (inn && out) { lu.xi.forEach(p => { A.ctx.__fix[String(p.Code)] = 5; }); lu.bench.forEach(p => { A.ctx.__fix[String(p.Code)] = 1; }); A.ctx.__fix[String(inn.Code)] = 4.1; A.ctx.__fix[String(out.Code)] = 3.2; }
      const sw = A.LU.swapList(t); if (sw.length) { found = { t, A, sw }; how = 'figures handed to the engine'; }
    }
    if (!found) skip('B1', 'no bench call in this snapshot, and none could be made');
    else {
      const { t, A, sw } = found, s0 = sw[0];
      A.Plan.swapPlayers(t, String(s0.out.Code), String(s0.inn.Code));
      const after = A.LU.swapList(t), h = lineup(A);
      check('B1 the bench call (' + how + ': ' + s0.inn.Player + ' on the bench for ' + s0.out.Player + ') is no longer suggested once your plan has made that swap; the page shows no row for it', !after.some(x => String(x.inn.Code) === String(s0.inn.Code) && String(x.out.Code) === String(s0.out.Code)) && !new RegExp('aria-label="' + s0.inn.Player.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' is on the bench').test(h) && codes(A.g('xiOf')(t)).includes(String(s0.inn.Code)));
      A.Plan.clear();
      check('B2 ... and Reset brings it back', A.LU.swapList(t).some(x => String(x.inn.Code) === String(s0.inn.Code)));
    }
  }

  /* ---------- R: the product ---------- */
  console.log('--- R the product build');
  if (!T) skip('R1', 'no team to build a plan on (E)');
  else {
    const A = await boot(PRE, T.team, { engine: ENGINE_CLEAN, product: true, fpl: 4242 });
    const key = A.M.ui.lsKey('emt-plan');
    A.Plan.swapPlayers(T.team, String(T.s.out.Code), String(T.s.inn.Code));
    const h = lineup(A);
    check('R1 the product keeps the plan under its own league\'s key, and draws the same page with its own words for the link out', A.M.ui.PRODUCT === true && key === 'emt-4242-plan' && key in A.store && !('emt-plan' in A.store) && words(h) === 'YOUR PLAN' && />Open the Draft game<svg/.test(h) && !/FPL/.test(text(h.slice(h.indexOf('tm-xis'), h.indexOf('tm-xis') + 900))));
  }
  check('R2 no em or en dash and no emoji in the new modules, the pages and styles this wave touched, or this test', ![SRC.plan, SRC.dplan, SRC.lineup, SRC.team, SRC.matchup, SRC.manager, SRC.kit, SRC.tcss, SRC.kcss, SRC.mcss, SRC.scss, fs.readFileSync(__filename, 'utf8')].some(s => DASH.test(s) || EMOJI.test(s)));

  console.log((skips ? '\n' + skips + ' skipped (see the reasons above)' : '') + (fails ? '\n' + fails + ' FAILED' : '\nALL PASS'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
