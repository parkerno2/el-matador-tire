/* palette.js: the palettes (4 Dec 2026). Parker picked Matchnight with a white accent; it is the app's look unless
   ?pal=off (the old look) or another palette is chosen. The switch is the attribute html[data-pal="royal"|"graphite"|"matchnight"], set before first paint
   by the inline script in index.template.html (?pal=graphite sets and remembers it in localStorage emt-pal, ?pal= or
   ?pal=off clears it). The tokens of each palette live in src/css/03-palettes.css. This file is the only place in the
   JS that knows the palettes: it holds each palette's eight team colours (the mark for a dot, an edge or a crest rim,
   and the flat crest fill), keyed by the team's current colour, and remaps a team's colours when a palette is on.
   No imports and no DOM beyond the attribute, so tests/app-palettes.js runs it in plain Node. */
export const PALS = ['royal', 'graphite', 'matchnight'];
export const LS_KEY = 'emt-pal';
/* per palette: the current colour key -> [slot name, mark, crest fill] (the colour review's tables), and the neutral
   that stands in for a team's light step (a keyline, a soft label): never a team tint */
export const SLOTS = {
  royal: {
    light: '#CBC9E3',
    red: ['Scarlet', '#DA4E4E', '#621D1D'], orange: ['Orange', '#FF7B00', '#5B2700'], gold: ['Lime', '#BFFF82', '#254100'], teal: ['Teal', '#68BFAC', '#004238'],
    orchid: ['Sky', '#79D0FF', '#003D57'], steel: ['Royal', '#3F86FF', '#16366B'], magenta: ['Magenta', '#E22DA8', '#5A1E44'], brown: ['Chalk', '#F4F6FA', '#323843'],
  },
  graphite: {
    light: '#CDD1D7',
    red: ['Scarlet', '#E14645', '#621D1C'], orange: ['Tangerine', '#FE7C0C', '#5B2700'], gold: ['Lime', '#AEF767', '#244100'], teal: ['Aqua', '#27CEB9', '#00423A'],
    brown: ['Ice', '#BCE8FF', '#143D4F'], steel: ['Cobalt', '#4F76F2', '#21336B'], orchid: ['Lilac', '#C69DED', '#46275F'], magenta: ['Fuchsia', '#D6449B', '#5B1D41'],
  },
  /* matchnight's slots carry a fourth colour, the team's lane: its accent on the page (design D, 7 Dec 2026): a stat
     row's 3 px tab, the team's half of a win bar, the faint wash on a hero card (kit.js lane()). The crest keeps its
     mark; the lane is that mark one notch quieter for the navy (the volt, the red and the pink were too loud for a bar).
     White is you (kit.js gives your own side var(--you)), so no other team's lane is white: the White team's is its
     steel, and Violet's a cool silver-blue (Parker: "makes sense"), a different colour from that steel. A slot without
     a fourth colour uses its mark */
  matchnight: {
    light: '#C2C9D6',
    red: ['Red', '#F8033E', '#621C20', '#EE4B5F'], orange: ['Orange', '#FF903C', '#592900', '#F0904A'], gold: ['Volt', '#BDFD19', '#2C3F00', '#B3DD4F'], teal: ['Mint', '#6BCCB4', '#004336', '#5CC6AE'],
    brown: ['White', '#F2F5FA', '#323843', '#9AA6BC'], steel: ['Cornflower', '#6F85FF', '#28316B', '#7B8FF5'], orchid: ['Violet', '#E3ACF8', '#4C245A', '#B8C8F2'], magenta: ['Pink', '#F826AE', '#5B1D41', '#EE5FA0'],
  },
};
export const SLOT_KEYS = ['red', 'orange', 'gold', 'teal', 'orchid', 'steel', 'magenta', 'brown'];
/* ?pal= in a query string: a palette's name, '' to clear, or null when the query does not mention it */
export function fromQuery(search) {
  const m = /[?&]pal=([^&#]*)/.exec(String(search || '')); if (!m) return null;
  let v = ''; try { v = decodeURIComponent(m[1]).toLowerCase(); } catch (e) { }
  return PALS.indexOf(v) > -1 ? v : '';
}
/* the palette that is on ('' when none): the attribute the inline script set */
export function current() {
  if (typeof document === 'undefined' || !document.documentElement) return '';
  const v = document.documentElement.getAttribute('data-pal') || '';
  return PALS.indexOf(v) > -1 ? v : '';
}
export const on = () => !!current();
const rgb = h => { const v = parseInt(String(h).replace('#', ''), 16) || 0; return [v >> 16 & 255, v >> 8 & 255, v & 255]; };
const dist = (a, b) => { const p = rgb(a), q = rgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
/* eight teams onto eight slots. teams: [{ team, key, accent }] in a stable order (key: the team's current colour, a
   preset's name or 'custom'; accent: its hex). A team whose colour has a slot takes it; anyone left (a second team in
   the same colour, a preset the review did not map, a custom colour) takes the free slot nearest its own colour, so
   the eight stay eight different colours. Returns { team: { slot, key, accent, deep, light, lane } }. */
export function assign(pal, teams) {
  const T = SLOTS[pal], out = {}; if (!T) return out;
  const free = SLOT_KEYS.slice(), take = (t, k) => { free.splice(free.indexOf(k), 1); out[t.team] = { slot: T[k][0], from: k, accent: T[k][1], deep: T[k][2], light: T.light, lane: T[k][3] || T[k][1] }; };
  const later = [];
  teams.forEach(t => { if (free.indexOf(t.key) > -1) take(t, t.key); else later.push(t); });
  later.forEach(t => { if (!free.length) return; take(t, free.slice().sort((a, b) => dist(t.accent, T[a][1]) - dist(t.accent, T[b][1]))[0]); });
  return out;
}
let MEMO = { sig: '', map: {} };
/* a team's colours with a palette on: own(t) gives every team's current { key, accent }; null when no palette is on */
export function remap(team, names, own) {
  const pal = current(); if (!pal) return null;
  const list = names.map(t => { const c = own(t) || {}; return { team: t, key: c.key || '', accent: c.accent || '#808080' }; });
  const sig = pal + '|' + list.map(t => t.team + ':' + t.key + ':' + t.accent).join('|');
  if (MEMO.sig !== sig) MEMO = { sig, map: assign(pal, list) };
  return MEMO.map[team] || null;
}
/* once at boot: the engine's own team colours (TEAMS[t].col, CREST[ini].c1 and c2) follow the palette too */
export function applyEngine(teams, crest, names, own) {
  if (!on()) return false;
  names.forEach(t => { const s = remap(t, names, own), e = teams[t]; if (!s || !e) return; e.col = s.accent; const c = crest && crest[e.ini]; if (c) { c.c1 = s.accent; c.c2 = s.deep; } });
  return true;
}
/* the two sides of a win bar with a palette on (the tokens of 01-tokens.css): you against them, or a matchup without
   you, where wbar gives the favourite the bright one (the leader v the trailer: the second review, 5 Dec 2026) */
export const BAR = { you: 'var(--bar-you)', them: 'var(--bar-them)', hi: 'var(--bar-lead)', lo: 'var(--bar-trail)' };
export function bars(aIsYou, bIsYou) { return aIsYou ? [BAR.you, BAR.them] : bIsYou ? [BAR.them, BAR.you] : [BAR.hi, BAR.hi]; }
export function favour(a, b, ca, cb) { return ca === BAR.hi && cb === BAR.hi ? (a >= b ? [BAR.hi, BAR.lo] : [BAR.lo, BAR.hi]) : [ca, cb]; }
/* the crest with a palette on: one family at every size. One shape for all eight, a flat dark fill, a rim in the
   team's colour, the white emblem at one stroke weight, no gloss and no glow */
export const CREST_SHAPE = 'M50 4 L88 12 C90 46 84 78 50 104 C16 78 10 46 12 12 Z';
export function emblem(raw) {
  return String(raw || '').replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<circle\b[^>]*fill="none"[^>]*\/>/g, '')                       /* the ring around the bolt, the crosshair's circle */
    .replace(/<g\b[^>]*opacity="\.55"[^>]*>[\s\S]*?<\/g>/g, '')              /* the crosshair's ticks */
    .replace(/<path\b[^>]*opacity="\.55"[^>]*\/>/g, '')                      /* the second, fainter wave */
    .replace(/\sopacity="[^"]*"/g, '')
    .replace(/stroke-width="[^"]*"/g, 'stroke-width="4.5"')
    .replace(/#[0-9A-Fa-f]{3,6}\b/g, '#FFFFFF');
}
export function crestSVG(o) {
  /* o: { px, label, deep, accent, emblem (already through emblem()), fit: 'translate(..) scale(..)' or '' } */
  const h = Math.round(o.px * 1.08);
  return '<span class="cr"><svg width="' + o.px + '" height="' + h + '" viewBox="0 0 100 108" ' + o.label + '>'
    + '<path d="' + CREST_SHAPE + '" fill="' + o.deep + '"/>'
    + '<path d="' + CREST_SHAPE + '" fill="none" stroke="' + o.accent + '" stroke-width="6" stroke-linejoin="round" transform="translate(50 54) scale(.94) translate(-50 -54)"/>'
    + (o.emblem ? '<g transform="' + (o.fit || 'translate(0,6)') + '">' + o.emblem + '</g>' : '') + '</svg></span>';
}
