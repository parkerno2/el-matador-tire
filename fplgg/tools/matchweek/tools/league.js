/* tools/league.js — the league's config (ROADMAP C1, 9 Oct 2026): reads and checks league.json and writes the LEAGUE
   header that ci-build.sh and the demo build put in front of core.gen.js. The engine (core.gen.js, from src-prod/base.js
   and v10.js) builds its TEAMS, TEAM_ALIAS, MATCH (derbies), SEED (seeded series), FIRST, SHORTOF and PERIODS tables
   from the LEAGUE global, and the UI reads the pot (src/pages/league/data.js) from it; nothing league-specific stays in
   the engine's code. Plain Node, no dependencies, so a test and a build can share it.

   league.json: { name, teams: { <team>: { mgr, first, ini, short, col, xi, lo, hi } }, aliases: { <old name>: <team> },
     derbies: { "<ini>|<ini>": name }, seeded: { "<ini>|<ini>": [w1, w2, d] } (the pair sorted, w1 for the first of the
     two), periods: [[name, fromGw, toGw]...] (Manager of the Month), pot: { buyin, first, second, third, half, motm },
     ratings: "ea" | "house" (ROADMAP C3: "house" rates every player from the FPL projection and reads no EA tab; "ea", the
     default when missing, keeps the FC27 overall where there is one) }
   Any league (wave 12, 8 Dec 2026: "a stranger's league works"): 2 to 16 teams, odd sizes too (FPL Draft adds an average
   team that scores the league's gameweek average, so nobody sits out), and everything but the name and the teams' mgr, first, ini, short and col is optional, each
   with its own behaviour when it is absent:
     teams[t].xi, lo, hi     the projection prior (old title odds; unused by today's model)
     teams[t].preset         the team's colour preset (src/ui.js PRESETS) until its manager picks one; else its col
     teams[t].shape          the crest's shape (shield by default); teams[t].crest { c1, c2, emblem }: its own crest
                             (the colours and an SVG emblem); with no emblem the crest wears the initials
     derbies, seeded         no names: Derbies lists the head-to-head series of every pair, unnamed
     periods                 none: no Manager of the Month (no race, no MOTM tab, no monthly prize)
     pot                     none: no prize lines and no money boxes. places: [amounts, 1st first] for any number of
                             prize places (first, second, third are the older spelling of three); half: the leader
                             after GW halfGw (19 by default); motm: each period's prize (needs periods)
     market                  a team: the market on that team finishing last (League > Table); none: no market
     rules                   the league's own rules in a sentence (Menu > How it works); none: FPL's format alone
     sheet, fpl              the league's Google Sheet id and FPL Draft league id (the data sources)
     recaps, previews        the league's hand-built article pages: [{ gw, href, title, sub }]
     classic                 the classic app's address (Menu), faceSwap { code: { src, until } } the gag faces
     brand                   { clean, images } (wave 12), both optional:
                             clean: true | false, the rights-clean mode, off when missing; on, the card rating is the
                             clean rating from FPL's public numbers (no EA tab read) and the words name nobody else's
                             product as ours; the demo turns it on (fplgg/tools/demo/names.js)
                             images: 'official' | 'own', 'official' when missing (and in the demo): FPL's photos, the
                             Premier League's badges and favicons, the flags with flagcdn.com behind them, our club
                             marks and initials only where one fails or is missing; 'own': no picture from another site,
                             our club marks and initials everywhere */
'use strict';
const fs = require('fs'), path = require('path');
const FILE = path.join(__dirname, '..', 'league.json');
const POT_KEYS = ['buyin', 'first', 'second', 'third', 'places', 'half', 'halfGw', 'motm'];
const PRESETS = ['steel', 'teal', 'olive', 'gold', 'orange', 'red', 'magenta', 'orchid', 'sky', 'lime', 'cream', 'rose', 'brown', 'mono'];
const SHAPES = ['shield', 'heater', 'roundel', 'pennant', 'hex'];
const MAX_TEAMS = 16;   /* FPL Draft's largest league */
const isHex = v => typeof v === 'string' && /^#[0-9A-Fa-f]{6}$/.test(v);
const isInt = v => Number.isInteger(v);
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);

/* every problem with a config, [] when it is sound */
function problems(cfg) {
  const out = [];
  if (!isObj(cfg)) return ['the config is not an object'];
  if (typeof cfg.name !== 'string' || !cfg.name.trim()) out.push('name: a non-empty string');
  const teams = isObj(cfg.teams) ? cfg.teams : {};
  const names = Object.keys(teams);
  if (names.length < 2) out.push('teams: at least two');
  if (names.length > MAX_TEAMS) out.push('teams: at most ' + MAX_TEAMS + ' (FPL Draft\'s largest league), not ' + names.length);
  const inis = new Set(), shorts = new Set();
  names.forEach(t => {
    const x = teams[t] || {};
    if (!t.trim()) out.push('teams: an empty team name');
    ['mgr', 'first', 'ini', 'short'].forEach(k => { if (typeof x[k] !== 'string' || !x[k].trim()) out.push(t + ': ' + k + ' is not a non-empty string'); });
    if (typeof x.ini === 'string') { if (!/^[A-Z0-9]{2,3}$/.test(x.ini)) out.push(t + ': ini must be 2 or 3 capitals or digits'); if (inis.has(x.ini)) out.push(t + ': ini ' + x.ini + ' is used twice'); inis.add(x.ini); }
    if (typeof x.short === 'string') { if (/\s/.test(x.short)) out.push(t + ': short must be one word'); if (shorts.has(x.short)) out.push(t + ': short ' + x.short + ' is used twice'); shorts.add(x.short); }
    if (!isHex(x.col)) out.push(t + ': col must be #rrggbb');
    ['xi', 'lo', 'hi'].forEach(k => { if (x[k] != null && (!isInt(x[k]) || x[k] <= 0)) out.push(t + ': ' + k + ' must be a positive whole number'); });
    if (isInt(x.lo) && isInt(x.hi) && isInt(x.xi) && !(x.lo < x.xi && x.xi < x.hi)) out.push(t + ': lo < xi < hi');
    if (['xi', 'lo', 'hi'].some(k => x[k] != null) && !['xi', 'lo', 'hi'].every(k => x[k] != null)) out.push(t + ': xi, lo and hi go together');
    if (x.preset != null && !PRESETS.includes(x.preset)) out.push(t + ': preset must be one of ' + PRESETS.join(', '));
    if (x.shape != null && !SHAPES.includes(x.shape)) out.push(t + ': shape must be one of ' + SHAPES.join(', '));
    if (x.crest != null) {
      if (!isObj(x.crest)) out.push(t + ': crest must be { c1, c2, emblem }');
      else {
        ['c1', 'c2'].forEach(k => { if (x.crest[k] != null && !isHex(x.crest[k])) out.push(t + ': crest.' + k + ' must be #rrggbb'); });
        if (x.crest.emblem != null && (typeof x.crest.emblem !== 'string' || /<script|\bon\w+\s*=|javascript:/i.test(x.crest.emblem))) out.push(t + ': crest.emblem must be SVG markup with no script');
      }
    }
  });
  const pairOk = k => { const p = k.split('|'); return p.length === 2 && p[0] !== p[1] && inis.has(p[0]) && inis.has(p[1]); };
  if (cfg.aliases != null && !isObj(cfg.aliases)) out.push('aliases: an object of old name to current name');
  Object.keys(isObj(cfg.aliases) ? cfg.aliases : {}).forEach(k => { if (!(cfg.aliases[k] in teams)) out.push('aliases: ' + k + ' points to an unknown team'); if (k in teams) out.push('aliases: ' + k + ' is a current team name'); });
  if (cfg.derbies != null && !isObj(cfg.derbies)) out.push('derbies: an object');
  Object.keys(isObj(cfg.derbies) ? cfg.derbies : {}).forEach(k => {
    if (!pairOk(k)) out.push('derbies: ' + k + ' is not a pair of two known initials');
    if (typeof cfg.derbies[k] !== 'string' || !cfg.derbies[k].trim()) out.push('derbies: ' + k + ' has no name');
  });
  const seenPair = new Set();
  Object.keys(isObj(cfg.derbies) ? cfg.derbies : {}).forEach(k => { const s = k.split('|').sort().join('|'); if (seenPair.has(s)) out.push('derbies: ' + k + ' names the same pair twice'); seenPair.add(s); });
  if (cfg.seeded != null && !isObj(cfg.seeded)) out.push('seeded: an object');
  Object.keys(isObj(cfg.seeded) ? cfg.seeded : {}).forEach(k => {
    if (!pairOk(k)) out.push('seeded: ' + k + ' is not a pair of two known initials');
    else if (k.split('|').sort().join('|') !== k) out.push('seeded: ' + k + ' must be sorted (' + k.split('|').sort().join('|') + ')');
    const v = cfg.seeded[k];
    if (!Array.isArray(v) || v.length !== 3 || !v.every(n => isInt(n) && n >= 0)) out.push('seeded: ' + k + ' must be [wins, wins, draws]');
  });
  const per = Array.isArray(cfg.periods) && cfg.periods.length ? cfg.periods : null;   /* none: no Manager of the Month */
  if (cfg.periods != null && !Array.isArray(cfg.periods)) out.push('periods: a list of [name, from, to]');
  if (per) {
    let next = 1;
    per.forEach((p, i) => {
      if (!Array.isArray(p) || p.length !== 3 || typeof p[0] !== 'string' || !p[0].trim() || !isInt(p[1]) || !isInt(p[2])) { out.push('periods[' + i + ']: [name, from, to]'); return; }
      if (p[1] !== next) out.push('periods[' + i + '] (' + p[0] + '): starts at GW' + p[1] + ', expected GW' + next);
      if (p[2] < p[1]) out.push('periods[' + i + '] (' + p[0] + '): ends before it starts');
      next = p[2] + 1;
    });
    if (per.every(p => Array.isArray(p) && isInt(p[2])) && next - 1 !== 38) out.push('periods: must end at GW38, not GW' + (next - 1));
  }
  if (cfg.brand != null && !isObj(cfg.brand)) out.push('brand: an object, { clean: true | false, images: "official" | "own" }');
  Object.keys(isObj(cfg.brand) ? cfg.brand : {}).forEach(k => { if (k !== 'clean' && k !== 'images') out.push('brand.' + k + ': unknown (clean, images)'); });
  if (isObj(cfg.brand) && cfg.brand.clean != null && typeof cfg.brand.clean !== 'boolean') out.push('brand.clean: true or false');
  if (isObj(cfg.brand) && cfg.brand.images != null && !['official', 'own'].includes(cfg.brand.images)) out.push('brand.images: "official" (FPL\'s photos and the Premier League\'s badges) or "own" (our club marks and initials, nothing from another site)');
  if (cfg.ratings != null && !['ea', 'house'].includes(cfg.ratings)) out.push('ratings: "ea" (the FC27 overall where there is one) or "house" (Matchweek\'s own, from the FPL projection)');
  const pot = isObj(cfg.pot) ? cfg.pot : null;   /* none: no prize lines and no money boxes */
  if (cfg.pot != null && !pot) out.push('pot: an object');
  if (pot) {
    const money = k => { if (pot[k] != null && (!isInt(pot[k]) || pot[k] < 0)) out.push('pot.' + k + ': a whole number of dollars'); };
    ['buyin', 'first', 'second', 'third', 'half', 'motm'].forEach(money);
    if (!isInt(pot.buyin) || pot.buyin <= 0) out.push('pot.buyin: a whole number of dollars');
    Object.keys(pot).forEach(k => { if (!POT_KEYS.includes(k)) out.push('pot.' + k + ': unknown (' + POT_KEYS.join(', ') + ')'); });
    if (pot.places != null && ['first', 'second', 'third'].some(k => pot[k] != null)) out.push('pot: places or first, second and third, not both');
    if (pot.places != null && (!Array.isArray(pot.places) || !pot.places.length || pot.places.length > names.length || !pot.places.every(v => isInt(v) && v > 0))) out.push('pot.places: one whole number of dollars a prize place, 1st first, at most one a team');
    if (pot.halfGw != null && (!isInt(pot.halfGw) || pot.halfGw < 1 || pot.halfGw > 37)) out.push('pot.halfGw: the gameweek after which the halfway leader is paid, 1 to 37');
    if ((pot.motm || 0) > 0 && !per) out.push('pot.motm: a monthly prize needs periods');
    const places = placesOf(pot), ok = places.every(isInt) && isInt(pot.buyin) && ['half', 'motm'].every(k => pot[k] == null || isInt(pot[k]));
    if (ok && names.length >= 2) {
      const paid = places.reduce((a, b) => a + b, 0) + (pot.half || 0) + (pot.motm || 0) * (per ? per.length : 0), total = pot.buyin * names.length;
      if (paid !== total) out.push('pot: the prizes add up to ' + paid + ' and the buy-ins to ' + total);
    }
  }
  if (cfg.market != null && !(typeof cfg.market === 'string' && cfg.market in teams)) out.push('market: a current team name (the market on it finishing last)');
  ['rules', 'sheet', 'classic'].forEach(k => { if (cfg[k] != null && (typeof cfg[k] !== 'string' || !cfg[k].trim())) out.push(k + ': a non-empty string'); });
  if (cfg.fpl != null && (!isInt(cfg.fpl) || cfg.fpl <= 0)) out.push('fpl: the FPL Draft league id, a whole number');
  ['recaps', 'previews'].forEach(k => {
    if (cfg[k] == null) return;
    if (!Array.isArray(cfg[k])) { out.push(k + ': a list of { gw, href, title, sub }'); return; }
    cfg[k].forEach((a, i) => { if (!isObj(a) || !isInt(a.gw) || a.gw < 1 || a.gw > 38 || typeof a.href !== 'string' || !/^[\w./-]+\.html$/.test(a.href) || typeof a.title !== 'string' || !a.title.trim() || (a.sub != null && typeof a.sub !== 'string')) out.push(k + '[' + i + ']: { gw, href (a page beside the app), title, sub }'); });
  });
  if (cfg.faceSwap != null && (!isObj(cfg.faceSwap) || Object.keys(cfg.faceSwap).some(c => !/^\d+$/.test(c) || !isObj(cfg.faceSwap[c]) || !/^[\w.-]+\.png$/.test(cfg.faceSwap[c].src || '') || isNaN(Date.parse(cfg.faceSwap[c].until))))) out.push('faceSwap: { <player code>: { src: a png in faces/, until: an ISO time } }');
  return out;
}
/* the prize places' amounts, 1st first: pot.places, or the older first, second, third (a zero place is no place) */
function placesOf(pot) {
  if (!isObj(pot)) return [];
  if (Array.isArray(pot.places)) return pot.places.slice();
  const p = [pot.first, pot.second, pot.third].map(v => (v == null ? 0 : v));
  while (p.length && !p[p.length - 1]) p.pop();
  return p;
}
/* the config from a file (league.json by default), checked; throws with every problem listed */
function load(file) {
  const f = file || FILE;
  let cfg;
  try { cfg = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new Error(f + ': ' + (e && e.message)); }
  const bad = problems(cfg);
  if (bad.length) throw new Error(path.basename(f) + ': ' + bad.join('; '));
  return cfg;
}
/* the line that goes in front of core.gen.js: the config as one JSON literal on a const the engine reads */
function header(cfg) {
  const bad = problems(cfg);
  if (bad.length) throw new Error('league config: ' + bad.join('; '));
  return 'const LEAGUE=' + JSON.stringify(cfg).replace(/<\/script/gi, '<\\/script').replace(/[\u2028\u2029]/g, c => '\\u' + c.charCodeAt(0).toString(16)) + ';\n';
}
module.exports = { FILE, POT_KEYS, PRESETS, SHAPES, MAX_TEAMS, placesOf, problems, load, header };
if (require.main === module) { const cfg = load(process.argv[2]); console.log(cfg.name + ': ' + Object.keys(cfg.teams).length + ' teams, ' + Object.keys(cfg.derbies || {}).length + ' derbies, ' + Object.keys(cfg.seeded || {}).length + ' seeded series, ' + (cfg.periods || []).length + ' periods, ' + (cfg.pot ? 'pot ' + cfg.pot.buyin * Object.keys(cfg.teams).length + ', ' + placesOf(cfg.pot).length + ' prize places' : 'no pot') + (cfg.brand && cfg.brand.clean ? ', clean' : '') + (cfg.brand && cfg.brand.images === 'own' ? ', own images' : '')); }
