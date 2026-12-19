/* ucl/marks.js: the club draft's pictures and its ownership colours (wave 17, 15 Dec 2026).

   A club's crest follows league.json's brand.images, the way the app treats a Premier League badge (kit.js clubBadge):
     official   ESPN's club badge in the app's light circle (class sk-cb), and our own club mark in its place when the
                badge fails to load (the page and each sheet listen for the failure: failed(), below; a badge that failed
                once is drawn as the mark at once for the rest of the session)
     own, or the rights-clean mode   our own mark alone, and no picture asked of any other site
   Our own mark is the app's club mark drawing (core's clubMark: the code in the figure font on the club's fill, a ring
   round it; 16-marks.css) with the club's two colours as ESPN gives them: the fill its first colour, the ring its
   second, the letters the second where it reads 4.5:1 on the fill and white or black where it does not.

   A manager's colour means ownership and nothing else: his lane of the palette on the night ground (the dark theme's,
   whatever the phone's theme, because this page is always night), you white as everywhere in the app. It is the lane
   of his row, his dot on the bracket's map, his places on the order strip, and a 3 px bar on his chip; the chip itself
   is the kit's quiet one. On the wheel his colour is set into the night (wheelColours): the segment is his colour
   mixed toward the night's ground, as much of it as lets his name read in white, and the full colour is a thin band
   at the rim. */
import * as UI from '../ui.js';
import * as Pal from '../palette.js';
import { mulberry32 } from './engine.js';

const BADGE = 'https://a.espncdn.com/i/teamlogos/soccer/500/';
const esc = s => UI.esc(s);
const hex = c => { const h = String(c === null || c === undefined ? '' : c).replace(/^#/, ''); return /^[0-9a-f]{6}$/i.test(h) ? '#' + h.toUpperCase() : ''; };
function lum(h) {
  const v = parseInt(h.slice(1), 16), f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(v >> 16 & 255) + 0.7152 * f(v >> 8 & 255) + 0.0722 * f(v & 255);
}
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/* { fill, letters, ring } for a club's mark, or null when ESPN gave it no colour (it wears the neutral mark) */
export function markColours(club) {
  let fill = hex(club && club.color); if (!fill) return null;
  if (fill === '#FFFFFF') fill = '#F2F2F2';   /* a white club keeps an edge on a light circle, as the app's own white marks do */
  const alt = hex(club.alt) || '#FFFFFF';
  const letters = contrast(alt, fill) >= 4.5 ? alt : contrast('#FFFFFF', fill) >= contrast('#000000', fill) ? '#FFFFFF' : '#000000';
  return { fill, letters, ring: contrast(alt, fill) >= 1.5 ? alt : letters };
}
/* our own mark, px wide (0: it fills its box). opt.label: its accessible name (a club's name beside it makes it decoration) */
export function clubMark(club, px, opt) {
  const o = opt || {}, c = club || {}, m = markColours(c), code = String(c.abbr || '').trim().toUpperCase().slice(0, 4);
  const say = o.label ? ' role="img" aria-label="' + esc(o.label) + '"' : ' aria-hidden="true"';
  return '<svg class="crest cm' + (m ? '' : ' cm-x') + (code.length > 3 ? ' cm4' : '') + '" viewBox="0 0 40 40"' + (px ? ' width="' + px + '" height="' + px + '"' : '') + say + '>'
    + '<circle class="cm-f" cx="20" cy="20" r="19.25"' + (m ? ' fill="' + m.fill + '"' : '') + '/>'
    + '<circle class="cm-r" cx="20" cy="20" r="16.2" fill="none" stroke-width="1.4"' + (m ? ' stroke="' + m.ring + '"' : '') + '/>'
    + '<text class="cm-t" x="20" y="' + (code.length > 3 ? '24.2' : '24.7') + '" text-anchor="middle"' + (m ? ' fill="' + m.letters + '"' : '') + (code.length > 2 ? ' textLength="' + (code.length > 3 ? 26 : 24) + '" lengthAdjust="spacingAndGlyphs"' : '') + '>' + esc(code) + '</text></svg>';
}
/* no picture from another site: brand.images 'own', and the rights-clean mode (the demo) */
export const ownMarks = () => UI.ownImages() || UI.clean();
const BAD = {};   /* a plain object: nothing runs when the module loads, so a build that never draws the page drops it whole */
export const badgeSrc = club => BADGE + encodeURIComponent(String(club.id)) + '.png';
/* a club's crest, px wide: the official badge with our mark behind it, or our mark alone */
export function crest(club, px, opt) {
  const o = opt || {}, c = club || {};
  if (!c.id) return '';
  const say = o.label ? ' role="img" aria-label="' + esc(o.label) + '"' : ' aria-hidden="true"';
  const src = badgeSrc(c);
  if (ownMarks() || BAD[src]) return '<span class="ucl-cm' + (o.cls ? ' ' + o.cls : '') + '" style="width:' + px + 'px;height:' + px + 'px"' + say + '>' + clubMark(c, 0) + '</span>';
  return '<span class="sk-cb im ucl-cb' + (o.cls ? ' ' + o.cls : '') + '" style="width:' + px + 'px;height:' + px + 'px" data-ucl-crest="' + esc(c.id) + '"' + say + '><img decoding="async" style="height:' + Math.round(px * .72) + 'px" src="' + esc(src) + '" alt=""></span>';
}
/* a badge that failed to load: our mark in its circle, and from then on at once. ev: an error event caught on the way
   down (errors do not bubble); clubs: { id: club } */
export function failed(ev, clubs) {
  const img = ev && ev.target; if (!img || img.tagName !== 'IMG') return false;
  const box = img.parentNode; if (!box || !box.getAttribute || !box.hasAttribute('data-ucl-crest')) return false;
  const c = (clubs || {})[box.getAttribute('data-ucl-crest')];
  BAD[img.getAttribute('src')] = true;
  box.classList.remove('sk-cb', 'im', 'ucl-cb'); box.classList.add('ucl-cm');
  box.innerHTML = c ? clubMark(c, 0) : '';
  return true;
}

/* ---------- ownership ---------- */
let LANES = { sig: '', map: null };
function lanes() {
  const pal = Pal.current(); if (!pal || typeof TEAMS === 'undefined') return null;
  const list = Object.keys(TEAMS).map(t => { const c = UI.ownColors(t) || {}; return { team: t, key: c.key || '', accent: c.accent || '#808080' }; });
  const sig = pal + '|' + list.map(t => t.team + ':' + t.key + ':' + t.accent).join('|');
  if (LANES.sig !== sig) LANES = { sig, map: Pal.assign(pal, list, 'dark') };
  return LANES.map;
}
/* a manager's colour on the night ground: you white, anyone else his lane; '' for nobody */
export function ownerColour(team) {
  if (!team || typeof TEAMS === 'undefined' || !TEAMS[team]) return '';
  if (team === UI.you()) return 'var(--you)';
  const m = lanes();
  if (m && m[team] && m[team].lane) return m[team].lane;
  try { return UI.teamColors(team).accent || ''; } catch (e) { return ''; }
}
/* ---------- the wheel's colours ----------
   A segment filled with a manager's full colour read as a party game on the navy and silver. So the colour is set into
   the night: mixed toward the night's ground, WHEEL_SHARE of it where his name then reads 4.5:1 in white, and less of
   it, step by step, for a colour too light for that (white, a lime, a pale blue), whatever the league's colours are.
   The full colour stays as the band at the segment's rim. NIGHT_GROUND, NIGHT_TEXT and NIGHT_YOU are the page's own
   --base, --tx and --you (63-ucl.css; tests/app-ucl.js holds the two together). */
export const NIGHT_GROUND = '#050A1C';
export const NIGHT_TEXT = '#FFFFFF';
export const NIGHT_YOU = '#FFFFFF';
export const WHEEL_SHARE = 0.6;
/* share of colour a, the rest b, channel by channel */
export function mix(a, b, share) {
  const x = parseInt(hex(a).slice(1), 16), y = parseInt(hex(b).slice(1), 16), p = Math.max(0, Math.min(1, share));
  const ch = sh => { const v = Math.round((x >> sh & 255) * p + (y >> sh & 255) * (1 - p)); return (v < 16 ? '0' : '') + v.toString(16); };
  return ('#' + ch(16) + ch(8) + ch(0)).toUpperCase();
}
/* { band: the colour itself, fill: it set into the night, share: how much of it the fill holds } for any colour; a
   value that is no colour is the app's one grey */
export function wheelColours(colour) {
  const band = hex(colour) || '#B9C1D0';
  let share = WHEEL_SHARE, fill = mix(band, NIGHT_GROUND, share);
  while (share > 0 && contrast(NIGHT_TEXT, fill) < 4.5) { share = Math.max(0, Math.round((share - 0.02) * 100) / 100); fill = mix(band, NIGHT_GROUND, share); }
  return { band, fill, share };
}
/* a manager's colour as a value (the wheel works its mix out of it): you the night's own white */
export function ownerHex(team) { const c = ownerColour(team); return c === 'var(--you)' ? NIGHT_YOU : hex(c); }
/* the crest lane of a manager row (class k-lane), in the night's colours */
export function lane(team) { const c = ownerColour(team); return c ? ' style="--mc:' + c + '"' : ''; }
/* the owner's chip: the kit's quiet chip with his first name, his colour a 3 px bar at its left edge and nothing more
   (a chip filled with a manager's colour read as a status: a red one as an alert, a green one as good news) */
export function ownerChip(team) {
  if (!team) return '';
  const c = ownerColour(team);
  return '<span class="chip ucl-own"' + (c ? ' style="--mc:' + c + '"' : '') + '>' + esc(UI.first(team)) + '</span>';
}
/* the champion's mark: the cup the app draws for a title (League > All-time), in the same gold */
export const champ = () => '<i class="ucl-champ" role="img" aria-label="Champions">' + UI.icon('league', 12, 'currentColor', 2.2) + '</i>';

/* ---------- the night sky ----------
   Points of light on a jittered grid, the same every draw (a seeded generator: nothing twinkles). About six cells in
   ten hold one, in three sizes; one in nine is a brighter star with a faint halo. Still sparse, and no figure and no
   label ever stands over them: the sky is the band over the rail of lights in the head, the strip at the page's foot
   and the stage round the wheel, and none of them holds a word. */
const SKIES = {};
export function sky(name, w, h, cols, rows, seed) {
  if (SKIES[name]) return SKIES[name];
  const next = mulberry32(seed), r = () => next() / 4294967296;
  let dots = '';
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const keep = r() < 0.6, x = ((i + 0.1 + r() * 0.8) * w / cols).toFixed(1), y = ((j + 0.1 + r() * 0.8) * h / rows).toFixed(1), size = r(), a = 0.26 + r() * 0.38, bright = r() < 0.11;
    if (!keep) continue;
    if (bright) dots += '<circle cx="' + x + '" cy="' + y + '" r="3.2" opacity=".09"/><circle cx="' + x + '" cy="' + y + '" r="1.25" opacity=".95"/>';
    else dots += '<circle cx="' + x + '" cy="' + y + '" r="' + (size < 0.58 ? '.5' : size < 0.9 ? '.8' : '1.1') + '" opacity="' + (size < 0.58 ? a : a + 0.14).toFixed(2) + '"/>';
  }
  return (SKIES[name] = '<svg class="ucl-stars" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">' + dots + '</svg>');
}
