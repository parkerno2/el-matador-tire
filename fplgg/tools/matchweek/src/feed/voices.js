/* feed/voices.js: Malcolm Tyre's picture for the Gameweek Show's row. The other three voices went with the Feed (Parker,
   5 Dec 2026); their pictures stay in voices/ beside his. */
const MIC = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>';
const svg = (inner, px, stroke, sw = 2) => '<svg width="' + px + '" height="' + px + '" viewBox="0 0 24 24" fill="none" stroke="' + stroke + '" stroke-width="' + sw + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>';

export const VOICES = {
  malcolm: {
    id: 'malcolm', name: 'Malcolm Tyre', first: 'Malcolm',
    glyph: px => svg(MIC, Math.round(px * .5), '#FFFFFF'),
  },
};

/* the voice's profile picture (voices/<id>.jpg at the repo root, 256 px, AI-generated original faces; Parker, 8 Oct 2026)
   over its glyph: if the picture fails to load it removes itself and the glyph shows */
export const pic = (v, px) => '<img class="fav-pic" src="voices/' + v + '.jpg" alt="" decoding="async" onerror="this.remove()">' + VOICES[v].glyph(px);
