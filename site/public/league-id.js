/* league-id.js: the one reader of a league's id on matchweek.gg (wave 13, 8 Dec 2026). The landing page's "Open your
   league" and Add your league (join/) both take whatever a commissioner pastes: the bare number, a link to the league
   on FPL Draft (draft.premierleague.com/league/<id>, the API's /api/league/<id>/details), a Matchweek link
   (/l/<id>/, /join/?l=<id>) or any text that holds the one number. A team's link (/entry/<id>/) holds the team's
   number, never the league's, so it is refused by name rather than read as a league; so is a link to the classic game
   (fantasy.premierleague.com), whose league ids are another numbering, where a match would add somebody else's
   Draft league. Two or more numbers with no league marker are a guess we do not make. Plain script: window.MWLeague in
   the page, module.exports in the tests (tests/site-join.js). */
(function (root) {
  'use strict';
  var MAX = 99999999;   /* eight digits: FPL Draft's league ids are six today; a longer number is not a league */
  var MARKERS = [
    /(?:^|[^a-z])leagues?\/(\d{1,12})(?!\d)/i,                                   /* draft.premierleague.com/league/123, /api/league/123/details */
    /(?:^|[\/.])l\/(\d{1,12})(?!\d)/i,                                             /* matchweek.gg/l/123/ */
    /[?&#](?:l|league|league_?id|leagueid)=(\d{1,12})(?!\d)/i,                     /* /join/?l=123, ?league=123, ?league_id=123 */
    /\bleague(?:\s*id)?\s*(?:no\.?|number)?\s*[:#=]?\s*(\d{1,12})(?!\d)/i          /* "League ID: 123", "league 123" */
  ];
  function num(d) {
    var n = parseInt(d, 10);
    return n >= 1 && n <= MAX ? { ok: true, id: n } : { ok: false, why: 'range' };
  }
  /* parse(text) -> { ok: true, id } or { ok: false, why } with why one of empty, classic, team, unclear, none, range */
  function parse(input) {
    var s = String(input == null ? '' : input).trim();
    if (!s) return { ok: false, why: 'empty' };
    var bare = /^#?\s*(\d{1,3}(?:,\d{3})+|\d{1,12})$/.exec(s);
    if (bare) return num(bare[1].replace(/,/g, ''));
    if (/(?:^|[^a-z0-9-])fantasy\.premierleague\.com/i.test(s)) return { ok: false, why: 'classic' };
    for (var i = 0; i < MARKERS.length; i++) { var m = MARKERS[i].exec(s); if (m) return num(m[1]); }
    if (/(?:^|[^a-z])entry\/\d/i.test(s) || /[?&]entry(?:_?id)?=\d/i.test(s)) return { ok: false, why: 'team' };
    var all = s.match(/\d+/g) || [];
    if (all.length === 1) return num(all[0]);
    return { ok: false, why: all.length ? 'unclear' : 'none' };
  }
  /* the page's words for each refusal */
  var WORDS = {
    empty: 'Paste the league\'s link or type its id.',
    classic: 'That link is from the classic game. Matchweek runs Draft leagues: paste the link from FPL Draft.',
    team: 'That is a team\'s link. Paste the league\'s link or its id.',
    unclear: 'That has more than one number in it. Type just the league\'s id.',
    none: 'No league id in that. Paste the league\'s link or type its id.',
    range: 'That number cannot be a league id.'
  };
  /* the league's address on Matchweek, from where the page is served */
  function leagueHref(id) { return '/l/' + id + '/'; }
  var api = { parse: parse, WORDS: WORDS, leagueHref: leagueHref, MAX: MAX };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.MWLeague = api;
})(typeof window !== 'undefined' ? window : null);
