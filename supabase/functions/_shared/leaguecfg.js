/* supabase/functions/_shared/leaguecfg.js: a league's config for Matchweek (wave 13, the beta, 8 Dec 2026). Pure ESM, no
   I/O, so the Deno functions (register-league, tabs, ingest) and the Node tests (tests/supabase.js) share one copy. The
   folder starts with an underscore, so the Supabase CLI bundles it into the functions that import it and never deploys
   it as a function of its own.

   toLeagueConfig(details, stored, opts) turns FPL Draft's league/{id}/details (or the slim copy the ingest keeps, liteOf)
   plus the league's stored row (leagues.config: the August shape El Matador's row has, or the league.json shape the
   beta's rows have) into the league.json shape the app reads (fplgg/tools/matchweek/tools/league.js), sound by its
   problems():
     - the teams named as FPL names them, in FPL's league entry order; an entry with no FPL entry (an odd league's
       average team) is no team;
     - mgr is the first name and the last initial ("Tobias F."), never a full name (S1); first, ini (2 or 3 capitals,
       unique) and short (one word, unique) kept from the stored row where it has them, else made from the names;
     - the colours: a team with a stored colour keeps it and gets the nearest preset nobody has; the rest take the
       presets in a stable order (PRESET_ORDER), and a 15th and 16th team a colour of their own (there are 14 presets);
     - a team renamed on FPL since the row was stored keeps its settings (matched by entry id, else name, else
       manager) and its old name becomes an alias, so earlier rows still find it;
     - brand { clean: true, images: 'official' } and fpl, always; never a sheet; derbies, seeded series, periods, a
       pot, a market and rules only where the stored row sets them, and each dropped if it is not sound.
   ingestOptions(stored) is what the ingest's transform needs from the same row: the prizes and the Manager of the Month
   periods where the row sets them (none: neutral), and whether the league is the Sheet's (El Matador: full names, the
   shared global tabs) or a product league (short names, every league-specific tab in its own scope, no EA figure).
   problems() and placesOf() are tools/league.js's, rule for rule: the functions cannot load that CommonJS file, and
   tests/supabase.js holds the two copies to the same answers. */

export const PRESETS = ['steel', 'teal', 'olive', 'gold', 'orange', 'red', 'magenta', 'orchid', 'sky', 'lime', 'cream', 'rose', 'brown', 'mono'];
export const SHAPES = ['shield', 'heater', 'roundel', 'pennant', 'hex'];
export const POT_KEYS = ['buyin', 'first', 'second', 'third', 'places', 'half', 'halfGw', 'motm'];
export const MAX_TEAMS = 16;
export const MIN_TEAMS = 2;
/* the presets in the order a new league's teams take them: far-apart hues first, so a league of four reads as four */
export const PRESET_ORDER = ['steel', 'red', 'gold', 'teal', 'orchid', 'orange', 'sky', 'olive', 'magenta', 'lime', 'rose', 'brown', 'cream', 'mono'];
/* a mid tone per preset (src/ui.js PRESETS' hues), the team's col: what a stored colour is matched against */
export const PRESET_COL = { steel: '#2274AF', teal: '#1F9E92', olive: '#67880F', gold: '#CB9317', orange: '#C4530D', red: '#D6001C', magenta: '#AF3B85', orchid: '#A04B9A', sky: '#1AA7E8', lime: '#A9AB2A', cream: '#B89B5E', rose: '#CE597A', brown: '#8B5E3C', mono: '#5A5F70' };
/* the 15th and 16th team's colours (custom: the app derives its shades) */
export const EXTRA_COL = ['#4A5BD4', '#5E7387'];
export const BRAND = { clean: true, images: 'official' };
/* the keys a served config may carry (league.json's, less the El Matador build's own: sheet, recaps, previews, classic,
   faceSwap, ratings) and a team's */
const TOP_KEYS = ['name', 'fpl', 'brand', 'teams', 'aliases', 'derbies', 'seeded', 'periods', 'pot', 'market', 'rules'];
const TEAM_KEYS = ['mgr', 'first', 'ini', 'short', 'col', 'preset', 'shape', 'crest', 'xi', 'lo', 'hi', 'entry'];

const isHex = v => typeof v === 'string' && /^#[0-9A-Fa-f]{6}$/.test(v);
const isInt = v => Number.isInteger(v);
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const str = v => (v == null ? '' : String(v)).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
const posInt = v => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : 0; };

/* ---------- tools/league.js, rule for rule ---------- */
export function problems(cfg) {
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
  const per = Array.isArray(cfg.periods) && cfg.periods.length ? cfg.periods : null;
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
  const pot = isObj(cfg.pot) ? cfg.pot : null;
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
export function placesOf(pot) {
  if (!isObj(pot)) return [];
  if (Array.isArray(pot.places)) return pot.places.slice();
  const p = [pot.first, pot.second, pot.third].map(v => (v == null ? 0 : v));
  while (p.length && !p[p.length - 1]) p.pop();
  return p;
}

/* ---------- FPL's league details ---------- */
/* an odd league's average team (FPL Draft's help: "an average team is added so every manager has a fixture"): an entry
   with no FPL entry id, or one named Average with no manager. It is no team of the league. */
export function isAverageEntry(le) {
  if (!le || !posInt(le.entry_id)) return true;
  return /^average$/i.test(str(le.entry_name)) && !str(le.player_first_name) && !str(le.player_last_name);
}
/* the league's real entries, in FPL's league entry order (its id: the order the managers joined) */
export function entriesOf(details) {
  const list = (details && Array.isArray(details.league_entries) ? details.league_entries : []).filter(le => !isAverageEntry(le));
  return list.slice().sort((a, b) => (posInt(a.id) || 1e12) - (posInt(b.id) || 1e12) || posInt(a.entry_id) - posInt(b.entry_id));
}
/* the slice of league/{id}/details the config needs, kept by the ingest every run (tab_snapshots, tab League, meta):
   the league's id, name and scoring, and each entry's ids, team name and manager's names */
export function liteOf(details) {
  const L = (details && details.league) || {};
  return {
    league: { id: posInt(L.id) || null, name: str(L.name), scoring: L.scoring == null ? null : String(L.scoring), draft_status: L.draft_status == null ? null : String(L.draft_status) },
    league_entries: (details && Array.isArray(details.league_entries) ? details.league_entries : []).map(le => ({ id: posInt(le.id) || null, entry_id: posInt(le.entry_id) || null, entry_name: str(le.entry_name), player_first_name: str(le.player_first_name), player_last_name: str(le.player_last_name) })),
  };
}
/* has the league drafted? FPL's draft_status regressed on 31 Aug 2026 (it reads 'pre' for drafted leagues), so also a
   closed league or any match already started */
export function drafted(details) {
  const L = (details && details.league) || {};
  return L.draft_status === 'post' || L.closed === true || ((details && details.matches) || []).some(m => m && m.started);
}

/* ---------- names ---------- */
const ascii = s => str(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const initialOf = s => { const w = str(s); const ch = w ? Array.from(w)[0] : ''; return ch ? ch.toUpperCase() : ''; };
/* "Tobias F.": the first name and the last name's initial; a full name stored ("Tobias Fenn") is cut the same way */
export function shortMgr(first, last) {
  const f = str(first), l = str(last);
  if (!l) { const w = f.split(' '); return w.length > 1 ? w.slice(0, -1).join(' ') + ' ' + initialOf(w[w.length - 1]) + '.' : f; }
  return (f ? f + ' ' : '') + initialOf(l) + '.';
}
const STOP = new Set(['the', 'a', 'an', 'of', 'to', 'in', 'it', 'i', 'am', 'is', 'my', 'me', 'we', 'our', 'fc', 'afc', 'cf', 'sc', 'team', 'club', 'and', 'on', 'at', 'by', 'for', 'de', 'la', 'el', 'le', 'los', 'las', 'les', 'da', 'di', 'do', 'du', 'van', 'von']);
/* one word for a team: its longest word that is not a filler word (the later one on a tie), at most 12 characters */
export function shortOf(team, first) {
  const words = str(team).split(' ').map(w => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')).filter(Boolean);
  const pool = words.filter(w => !STOP.has(w.toLowerCase()));
  let best = '';
  (pool.length ? pool : words).forEach(w => { if (Array.from(w).length >= Array.from(best).length) best = w; });
  if (Array.from(best).length > 12) { const f = str(first).split(' ')[0]; best = f && Array.from(f).length <= 12 ? f : Array.from(best).slice(0, 12).join(''); }
  return best || str(first).split(' ')[0] || 'Team';
}
/* 2 or 3 capitals: the initials, then more letters of the names, then the team's initials, then a number */
function iniCandidates(first, last, team, i) {
  const F = ascii(first), L = ascii(last), T = str(team).split(' ').map(ascii).filter(Boolean).map(w => w[0]).join('');
  const c = [];
  if (F && L) c.push(F[0] + L[0], F[0] + L.slice(0, 2), F.slice(0, 2) + L[0]);
  if (F && !L) c.push(F.slice(0, 2), F.slice(0, 3));
  if (T.length >= 2) c.push(T.slice(0, 2), T.slice(0, 3));
  const base = (F[0] || T[0] || 'T') + (L[0] || '');
  for (let n = 2; n <= 99; n++) c.push((base + n).slice(0, 3));
  c.push('T' + (i + 1));
  return c.filter(x => /^[A-Z0-9]{2,3}$/.test(x));
}

/* ---------- colours ---------- */
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
/* OKLab, so "nearest" is what an eye calls near: a royal blue is Steel, not Sky */
function oklab(h) {
  const [r, g, b] = rgb(h).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}
/* the hue and chroma count twice the lightness */
const dist = (a, b) => { const x = oklab(a), y = oklab(b); return Math.hypot(x[0] - y[0], 2 * (x[1] - y[1]), 2 * (x[2] - y[2])); };
function nearestPreset(col, used) {
  let best = null, d = Infinity;
  PRESET_ORDER.forEach(p => { if (used.has(p)) return; const e = dist(col, PRESET_COL[p]); if (e < d) { d = e; best = p; } });
  return best;
}

/* ---------- the stored row, either shape, as one list ---------- */
const isAug = s => isObj(s) && (Array.isArray(s.teams) || isObj(s.league) || s.configVersion != null);
/* [{ name, entry, ini, first, full, mgr, short, col, preset, shape, crest, xi, lo, hi }] from the stored row */
function storedTeams(s) {
  if (!isObj(s)) return [];
  if (Array.isArray(s.teams)) return s.teams.filter(isObj).map(t => ({
    name: str(t.name), entry: posInt(t.fplEntryId), ini: str(t.monogram), first: str(t.firstName), full: str(t.manager), col: isHex(t.color) ? t.color.toUpperCase() : '',
    xi: isObj(t.projection) ? t.projection.xi : undefined, lo: isObj(t.projection) ? t.projection.lo : undefined, hi: isObj(t.projection) ? t.projection.hi : undefined,
  }));
  if (isObj(s.teams)) return Object.keys(s.teams).map(k => { const t = isObj(s.teams[k]) ? s.teams[k] : {}; return {
    name: str(k), entry: posInt(t.entry), ini: str(t.ini), first: str(t.first), full: '', mgr: str(t.mgr), short: str(t.short), col: isHex(t.col) ? t.col.toUpperCase() : '',
    preset: PRESETS.includes(t.preset) ? t.preset : '', shape: SHAPES.includes(t.shape) ? t.shape : '', crest: isObj(t.crest) ? t.crest : null, xi: t.xi, lo: t.lo, hi: t.hi,
  }; });
  return [];
}
/* the August shape's pot ({ total, payouts: [{ label, amount }], motm: { amountPerPeriod } }) in league.json's shape */
function augPot(p, n) {
  if (!isObj(p) || !n) return null;
  const total = Number(p.total), pot = {};
  if (!isInt(total) || total <= 0 || total % n) return null;
  pot.buyin = total / n;
  const places = [];
  let half = null, halfGw = null;
  (Array.isArray(p.payouts) ? p.payouts : []).forEach(x => {
    if (!isObj(x) || !isInt(x.amount)) return;
    const lab = str(x.label), m = /^(\d+)(st|nd|rd|th)$/i.exec(lab), h = /leader after gw\s*(\d+)/i.exec(lab);
    if (m) places[Number(m[1]) - 1] = x.amount;
    else if (h) { half = x.amount; halfGw = Number(h[1]); }
  });
  if (places.length && places.every(isInt)) {
    if (places.length <= 3) { pot.first = places[0]; if (places[1] != null) pot.second = places[1]; if (places[2] != null) pot.third = places[2]; }
    else pot.places = places;
  }
  if (half != null) { pot.half = half; pot.halfGw = halfGw; }
  if (isObj(p.motm) && isInt(p.motm.amountPerPeriod) && p.motm.amountPerPeriod > 0) pot.motm = p.motm.amountPerPeriod;
  return pot;
}
const augPeriods = a => (Array.isArray(a) ? a.filter(isObj).map(x => [str(x.label || x.name), Number(x.fromGw != null ? x.fromGw : x.from), Number(x.toGw != null ? x.toGw : x.to)]) : null);

/* a stored team's last name (or its initial): the last word of its full name or of its short mgr ("Tobias F.") */
const lastOf = t => { if (!t) return ''; const parts = str(t.full || t.mgr).split(' ').filter(Boolean); return parts.length > 1 ? parts[parts.length - 1].replace(/\.$/, '') : ''; };

/* ---------- the config ---------- */
/* details: FPL's league details (or liteOf's copy), null for the stored row alone; stored: leagues.config, null for a
   new league; opts.id: the FPL Draft league id when neither says it. Returns the config (check it with problems()). */
export function toLeagueConfig(details, stored, opts) {
  const o = opts || {}, s = isObj(stored) ? stored : {}, aug = isAug(s);
  const st = storedTeams(s);
  const L = (details && details.league) || {};
  const fpl = posInt(o.id) || posInt(L.id) || posInt(s.fpl) || posInt(s.league && s.league.fplDraftLeagueId) || null;
  const name = str(L.name) || str(s.name) || str(s.league && s.league.name) || ('League ' + (fpl || ''));
  /* the league's teams: FPL's entries matched to the stored teams, or the stored teams alone */
  let rows;
  if (details) {
    const left = st.slice(), take = pred => { const i = left.findIndex(pred); return i < 0 ? null : left.splice(i, 1)[0]; };
    const ents = entriesOf(details);
    const firsts = {}; ents.forEach(le => { const f = str(le.player_first_name).toLowerCase(); firsts[f] = (firsts[f] || 0) + 1; });
    const sFirsts = {}; st.forEach(t => { const f = t.first.toLowerCase(); if (f) sFirsts[f] = (sFirsts[f] || 0) + 1; });
    const alias = isObj(s.aliases) ? s.aliases : {};
    /* pass 1 by entry id, pass 2 by name (or an alias of it), pass 3 by the manager's full name, pass 4 by a first name
       both sides have once; a stored entry id FPL does not list (an id from somewhere else) does not hold a team back */
    const fplIds = new Set(ents.map(le => posInt(le.entry_id)));
    const free = t => !t.entry || !fplIds.has(t.entry);
    const match = ents.map(le => take(t => t.entry && t.entry === posInt(le.entry_id)));
    ents.forEach((le, i) => { if (!match[i]) match[i] = take(t => free(t) && t.name && (t.name.toLowerCase() === str(le.entry_name).toLowerCase() || str(alias[str(le.entry_name)]).toLowerCase() === t.name.toLowerCase())); });
    ents.forEach((le, i) => { const full = (str(le.player_first_name) + ' ' + str(le.player_last_name)).trim().toLowerCase(); if (!match[i] && full) match[i] = take(t => free(t) && t.full && t.full.toLowerCase() === full); });
    ents.forEach((le, i) => { const f = str(le.player_first_name).toLowerCase(); if (!match[i] && f && firsts[f] === 1 && sFirsts[f] === 1) match[i] = take(t => free(t) && t.first.toLowerCase() === f); });
    rows = ents.map((le, i) => ({ fplName: str(le.entry_name), entry: posInt(le.entry_id), first: str(le.player_first_name), last: str(le.player_last_name) || lastOf(match[i]), s: match[i] }));
  } else {
    rows = st.map(t => ({ fplName: t.name, entry: t.entry, first: t.first || (t.full || t.mgr).split(' ')[0] || '', last: lastOf(t), s: t }));
  }
  /* team names: unique, never empty */
  const keys = [], used = new Set();
  rows.forEach((r, i) => {
    let k = r.fplName || ('Team ' + (r.first || (i + 1)));
    if (used.has(k)) k = k + ' (' + (r.first || (i + 1)) + ')';
    for (let n = 2; used.has(k); n++) k = (r.fplName || 'Team') + ' ' + n;
    used.add(k); keys.push(k);
  });
  const teams = {}, inis = new Set(), shorts = new Set(), presets = new Set();
  /* stored settings first, so a later team never takes a monogram, a short name or a preset a stored one keeps */
  rows.forEach(r => { const t = r.s; if (!t) return;
    if (/^[A-Z0-9]{2,3}$/.test(t.ini) && !inis.has(t.ini)) { r.ini = t.ini; inis.add(t.ini); }
    if (t.short && !/\s/.test(t.short) && !shorts.has(t.short)) { r.short = t.short; shorts.add(t.short); }
    if (t.preset && !presets.has(t.preset)) { r.preset = t.preset; presets.add(t.preset); }
  });
  rows.forEach(r => { const t = r.s; if (!t || r.preset || !t.col) return; const p = nearestPreset(t.col, presets); if (p) { r.preset = p; presets.add(p); } });
  let extra = 0;
  rows.forEach((r, i) => {
    const t = r.s || {}, key = keys[i];
    const first = t.first || r.first || key.split(' ')[0];
    if (!r.ini) { r.ini = iniCandidates(first, r.last, key, i).find(c => !inis.has(c)); inis.add(r.ini); }
    if (!r.short) {
      let sh = shortOf(key, first);
      if (shorts.has(sh)) sh = first.split(' ')[0];
      if (!sh || /\s/.test(sh) || shorts.has(sh)) sh = shortOf(key, first) + r.ini;
      r.short = sh; shorts.add(sh);
    }
    if (!r.preset && !t.col) { const p = PRESET_ORDER.find(x => !presets.has(x)); if (p) { r.preset = p; presets.add(p); } }
    const x = { mgr: shortMgr(first, r.last) || first, first, ini: r.ini, short: r.short };
    x.col = t.col || (r.preset ? PRESET_COL[r.preset] : EXTRA_COL[extra++ % EXTRA_COL.length]);
    if (r.preset) x.preset = r.preset;
    if (t.shape) x.shape = t.shape;
    if (t.crest && (t.crest.c1 == null || isHex(t.crest.c1)) && (t.crest.c2 == null || isHex(t.crest.c2)) && (t.crest.emblem == null || (typeof t.crest.emblem === 'string' && !/<script|\bon\w+\s*=|javascript:/i.test(t.crest.emblem)))) x.crest = t.crest;
    if ([t.xi, t.lo, t.hi].every(v => isInt(v) && v > 0) && t.lo < t.xi && t.xi < t.hi) { x.xi = t.xi; x.lo = t.lo; x.hi = t.hi; }
    if (r.entry) x.entry = r.entry;
    teams[key] = x;
  });
  const cfg = { name, fpl: fpl || undefined, brand: Object.assign({}, BRAND), teams };
  if (!cfg.fpl) delete cfg.fpl;
  /* a renamed team's old name is an alias; the stored aliases follow their team */
  const renamed = {};
  rows.forEach((r, i) => { if (r.s && r.s.name && r.s.name !== keys[i]) renamed[r.s.name] = keys[i]; });
  const aliases = {};
  Object.keys(isObj(s.aliases) ? s.aliases : {}).forEach(k => { const to = str(s.aliases[k]), now = renamed[to] || to; if (now in teams && !(k in teams)) aliases[k] = now; });
  Object.keys(renamed).forEach(k => { if (!(k in teams)) aliases[k] = renamed[k]; });
  if (Object.keys(aliases).length) cfg.aliases = aliases;
  /* the league's own settings, only where its row sets them */
  const iniSet = new Set(Object.values(teams).map(t => t.ini));
  const pairOk = k => { const p = String(k).split('|'); return p.length === 2 && p[0] !== p[1] && iniSet.has(p[0]) && iniSet.has(p[1]); };
  const der = isObj(s.derbies) ? s.derbies : null;
  if (der) { const d = {}, seen = new Set(); Object.keys(der).forEach(k => { const nm = str(der[k]), key = k.split('|').sort().join('|'); if (pairOk(k) && nm && !seen.has(key)) { d[k] = nm; seen.add(key); } }); if (Object.keys(d).length) cfg.derbies = d; }
  const sd = isObj(aug ? s.seededSeries : s.seeded) ? (aug ? s.seededSeries : s.seeded) : null;
  if (sd) { const d = {}; Object.keys(sd).forEach(k => { const v = sd[k], p = String(k).split('|'); if (!pairOk(k) || !Array.isArray(v) || v.length !== 3 || !v.every(n => isInt(n) && n >= 0)) return; const sorted = p.slice().sort(); d[sorted.join('|')] = sorted[0] === p[0] ? v.slice() : [v[1], v[0], v[2]]; }); if (Object.keys(d).length) cfg.seeded = d; }
  const per = aug ? augPeriods(s.motmPeriods) : (Array.isArray(s.periods) ? s.periods.map(p => (Array.isArray(p) ? [str(p[0]), p[1], p[2]] : p)) : null);
  if (per && per.length) cfg.periods = per;
  const pot = aug ? augPot(s.pot, Object.keys(teams).length) : (isObj(s.pot) ? Object.assign({}, s.pot) : null);
  if (pot) cfg.pot = pot;
  if (!aug && typeof s.market === 'string') { const m = renamed[s.market] || s.market; if (m in teams) cfg.market = m; }
  if (!aug && typeof s.rules === 'string' && str(s.rules)) cfg.rules = str(s.rules).slice(0, 400);
  /* anything unsound in the league's own settings is dropped, never served */
  for (let pass = 0; pass < 4; pass++) {
    const bad = problems(cfg);
    const drop = ['periods', 'pot', 'derbies', 'seeded', 'aliases', 'market', 'rules'].filter(k => cfg[k] != null && bad.some(b => b.startsWith(k + ':') || b.startsWith(k + '.') || b.startsWith(k + '[')));
    if (drop.includes('periods') && cfg.pot && cfg.pot.motm) drop.push('pot');
    if (!drop.length) break;
    drop.forEach(k => { delete cfg[k]; });
  }
  return cfg;
}

/* the config the tabs function serves: league.json's keys only (no sheet, no article pages, no full name, no picture),
   brand and fpl as the product has them */
export function publicConfig(cfg, id) {
  const c = isObj(cfg) ? cfg : {}, out = {};
  TOP_KEYS.forEach(k => { if (c[k] != null) out[k] = c[k]; });
  out.brand = Object.assign({}, BRAND);
  if (posInt(id)) out.fpl = posInt(id);
  const teams = {};
  Object.keys(isObj(c.teams) ? c.teams : {}).forEach(t => { const x = c.teams[t], y = {}; TEAM_KEYS.forEach(k => { if (isObj(x) && x[k] != null) y[k] = x[k]; }); teams[t] = y; });
  out.teams = teams;
  return out;
}

/* is this the league whose Google Sheet the ingest mirrors (El Matador: league.json's sheet, or the August row's
   legacyDatasource)? Its ingest keeps writing the shared global tabs as before and its names stay as FPL gives them. */
export function hasSheet(stored) {
  if (!isObj(stored)) return false;
  return !!(str(stored.sheet) || (isObj(stored.legacyDatasource) && str(stored.legacyDatasource.sheetId)));
}

/* what the ingest's transform takes from the league's row: { own, ea, config } where config overrides the transform's
   neutral DEFAULTS (prizes, motmPeriods, midseasonGw, managerName, ratings) and own says every league-specific tab
   (Players, GW Stats, Matchweeks: owners and months) goes in the league's own scope. A row's explicit `ingest` block
   (the older override) still wins. */
export function ingestOptions(stored) {
  const s = isObj(stored) ? stored : {}, sheet = hasSheet(s), aug = isAug(s), c = {};
  const n = aug ? (Array.isArray(s.teams) ? s.teams.length : 0) : Object.keys(isObj(s.teams) ? s.teams : {}).length;
  const per = aug ? augPeriods(s.motmPeriods) : (Array.isArray(s.periods) ? s.periods : null);
  const goodPer = Array.isArray(per) && per.length && per.every(p => Array.isArray(p) && str(p[0]) && isInt(p[1]) && isInt(p[2])) ? per : null;
  if (goodPer) c.motmPeriods = goodPer.map(p => ({ name: str(p[0]), from: p[1], to: p[2] }));
  const pot = aug ? augPot(s.pot, n) : (isObj(s.pot) ? s.pot : null);
  if (pot && isInt(pot.buyin) && pot.buyin > 0 && n) {
    const pr = { pot: pot.buyin * n, buyIn: pot.buyin };
    if (Array.isArray(pot.places)) pr.places = pot.places.slice();
    else ['first', 'second', 'third'].forEach(k => { if (pot[k] != null) pr[k] = pot[k]; });
    pr.mid = pot.half || 0; pr.motm = goodPer ? (pot.motm || 0) : 0;
    c.prizes = pr;
    if (pot.half) c.midseasonGw = isInt(pot.halfGw) ? pot.halfGw : 19;
  }
  if (!sheet) { c.managerName = 'short'; c.ratings = { overrides: {} }; }
  if (isObj(s.ingest)) Object.assign(c, s.ingest);
  return { own: !sheet, ea: sheet, config: c };
}
