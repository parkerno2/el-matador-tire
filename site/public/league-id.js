/* league-id.js: the one reader of a league's id on matchweek.gg (wave 13, 8 Dec 2026; a team's link since wave 15,
   10 Dec 2026). The landing page's "Open your league" and Add your league (join/) both take whatever a manager pastes:
   the bare number, a link to the league on FPL Draft (draft.premierleague.com/league/<id>, the API's
   /api/league/<id>/details), a Matchweek link (/l/<id>/, /join/?l=<id>) or any text that holds the one number.

   A team's link (draft.premierleague.com/entry/<id>/...) holds the team's number, never the league's. parse() still
   refuses it as a league, and hands back the team's number with the refusal; resolve() asks Supabase's league-lookup
   which league that team plays in (FPL Draft's public team endpoint, read on the server: FPL sends no CORS headers)
   and answers the league. A link to the classic game (fantasy.premierleague.com) is refused by name: its league and
   team ids are another numbering, where a match would add somebody else's Draft league. Two or more numbers with no
   league marker are a guess we do not make.

     parse(text)          -> { ok: true, id }
                          -> { ok: false, why }                 why: empty, classic, unclear, none, range
                          -> { ok: false, why: 'team', entry }  entry: the team's number, or null when it cannot be one
     resolve(text, opt)   -> a Promise, never rejected, of
                             { ok: true, id, via: 'league' }              a league link or id: no network call
                             { ok: true, id, name, team, via: 'team' }    a team's link: its league's id and name and
                                                                          the team's name ('' where FPL gave none)
                             { ok: false, why }                           why: parse's own, or team-none (the team is in
                                                                          no league we can name, or no such team), fpl
                                                                          (the team could not be read from FPL Draft),
                                                                          offline, timeout
       opt.base     the functions base (default: Supabase's, or window.MW_REG_BASE)
       opt.fetch    the fetch to call (default: the window's)
       opt.lookup   (entry) -> { ok: true, id, name, team } or { ok: false, why }, or a Promise of one, in place of the
                    call to league-lookup (tests)
       opt.timeout  milliseconds (default 15000)
     WORDS[why]           the page's words for every refusal, and for a team's link while it is still only typed

   Plain script: window.MWLeague in the page, module.exports in the tests (tests/site-join.js). */
(function (root) {
  'use strict';
  var MAX = 99999999;   /* eight digits: FPL Draft's league ids are six today; a longer number is not a league or a team */
  var BASE = 'https://vcokquhzqpqvwrybndnr.supabase.co/functions/v1';
  var TIMEOUT = 15000;
  var MARKERS = [
    /(?:^|[^a-z])leagues?\/(\d{1,12})(?!\d)/i,                                   /* draft.premierleague.com/league/123, /api/league/123/details */
    /(?:^|[\/.])l\/(\d{1,12})(?!\d)/i,                                             /* matchweek.gg/l/123/ */
    /[?&#](?:l|league|league_?id|leagueid)=(\d{1,12})(?!\d)/i,                     /* /join/?l=123, ?league=123, ?league_id=123 */
    /\bleague(?:\s*id)?\s*(?:no\.?|number)?\s*[:#=]?\s*(\d{1,12})(?!\d)/i          /* "League ID: 123", "league 123" */
  ];
  var TEAM = [
    /(?:^|[^a-z])entry\/(\d+)/i,                                                   /* draft.premierleague.com/entry/123/event/14, /api/entry/123/public */
    /[?&]entry(?:_?id)?=(\d+)/i                                                    /* ?entry=123, ?entry_id=123 */
  ];
  function inRange(n) { return typeof n === 'number' && n % 1 === 0 && n >= 1 && n <= MAX; }
  function num(d) {
    var n = parseInt(d, 10);
    return inRange(n) ? { ok: true, id: n } : { ok: false, why: 'range' };
  }
  function parse(input) {
    var s = String(input == null ? '' : input).trim();
    if (!s) return { ok: false, why: 'empty' };
    var bare = /^#?\s*(\d{1,3}(?:,\d{3})+|\d{1,12})$/.exec(s);
    if (bare) return num(bare[1].replace(/,/g, ''));
    if (/(?:^|[^a-z0-9-])fantasy\.premierleague\.com/i.test(s)) return { ok: false, why: 'classic' };
    for (var i = 0; i < MARKERS.length; i++) { var m = MARKERS[i].exec(s); if (m) return num(m[1]); }
    for (var j = 0; j < TEAM.length; j++) {
      var t = TEAM[j].exec(s);
      if (t) { var e = t[1].length <= 12 ? parseInt(t[1], 10) : NaN; return { ok: false, why: 'team', entry: inRange(e) ? e : null }; }
    }
    var all = s.match(/\d+/g) || [];
    if (all.length === 1) return num(all[0]);
    return { ok: false, why: all.length ? 'unclear' : 'none' };
  }
  /* the page's words for each refusal. team is no refusal any more where resolve() is used: it is what the field reads
     as while a team's link is typed. fpl is worded to be true whether FPL is down or answered something unexpected. */
  var WORDS = {
    empty: 'Paste your league\'s link or your team\'s, or type the league\'s id.',
    classic: 'That link is from the classic game. Matchweek runs Draft leagues: paste the link from FPL Draft.',
    team: 'A team\'s link. Matchweek will find its league.',
    unclear: 'That has more than one number in it. Type just the league\'s id.',
    none: 'No league or team in that. Paste your league\'s link or your team\'s, or type the league\'s id.',
    range: 'That number cannot be a league id.',
    'team-none': 'Matchweek could not find that team\'s league. Paste the league\'s link or type its id.',
    fpl: 'Matchweek could not read that team from FPL Draft just now. Try again in a minute, or type the league\'s id.',
    offline: 'Could not reach Matchweek. Check your connection and try again.',
    timeout: 'That took too long. Try again in a minute.'
  };
  var LOOKUP_WHY = { 'team-none': 1, fpl: 1, offline: 1, timeout: 1 };
  function text(v) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 120) : ''; }

  /* league-lookup's answer to ?entry=<id>, in resolve's terms. A league is read only from an answer that says it was
     found through this team (via), so nothing but the function's own entry path is ever taken as a league. The league
     may still be one Matchweek cannot take (not drafted, too big): its id is the answer all the same, and the step
     after (register-league, or the league's own address) says what is wrong with it. */
  function fromLookup(status, body, entry) {
    var b = body && typeof body === 'object' ? body : {};
    var lg = b.league && typeof b.league === 'object' ? b.league : null, via = b.via && typeof b.via === 'object' ? b.via : null;
    if (lg && via && inRange(lg.id) && (via.entryId == null || via.entryId === entry)) return { ok: true, id: lg.id, name: text(lg.name), team: text(via.team) };
    if (b.code === 'team-none' || b.code === 'team-many') return { ok: false, why: 'team-none' };
    return { ok: false, why: +status ? 'fpl' : 'offline' };
  }
  /* one GET <base>/league-lookup?entry=<id>: { ok: true, id, name, team } or { ok: false, why } */
  function lookupTeam(entry, opt) {
    opt = opt || {};
    var f = typeof opt.fetch === 'function' ? opt.fetch : (root && typeof root.fetch === 'function' ? root.fetch.bind(root) : null);   /* the window's only: outside a page (the tests) nothing is ever fetched unasked */
    if (!f) return Promise.resolve({ ok: false, why: 'offline' });
    var base = String(opt.base || (root && root.MW_REG_BASE) || BASE).replace(/\/$/, '');
    var ms = opt.timeout > 0 ? +opt.timeout : TIMEOUT;
    return new Promise(function (done) {
      var over = false, timer = null, ctl = null;
      var end = function (v) { if (over) return; over = true; if (timer != null) clearTimeout(timer); done(v); };
      try { ctl = typeof AbortController !== 'undefined' ? new AbortController() : null; } catch (e) { ctl = null; }
      if (typeof setTimeout === 'function') timer = setTimeout(function () { end({ ok: false, why: 'timeout' }); try { if (ctl) ctl.abort(); } catch (e) { } }, ms);
      var p;
      try { p = f(base + '/league-lookup?entry=' + entry, ctl ? { signal: ctl.signal } : {}); } catch (e) { end({ ok: false, why: 'offline' }); return; }
      Promise.resolve(p).then(function (res) {
        return Promise.resolve(res && typeof res.text === 'function' ? res.text() : '').then(function (txt) {
          var j = null; try { j = JSON.parse(txt); } catch (e) { j = null; }
          end(fromLookup(res && res.status, j, entry));
        });
      }).then(null, function (e) { end({ ok: false, why: e && e.name === 'AbortError' ? 'timeout' : 'offline' }); });
    });
  }
  function resolve(input, opt) {
    opt = opt || {};
    var p = parse(input);
    if (p.ok) return Promise.resolve({ ok: true, id: p.id, via: 'league' });
    if (p.why !== 'team') return Promise.resolve({ ok: false, why: p.why });
    if (!p.entry) return Promise.resolve({ ok: false, why: 'team-none' });
    var got;
    try { got = typeof opt.lookup === 'function' ? opt.lookup(p.entry) : lookupTeam(p.entry, opt); } catch (e) { return Promise.resolve({ ok: false, why: 'fpl' }); }
    return Promise.resolve(got).then(function (r) {
      if (r && r.ok === true && inRange(r.id)) return { ok: true, id: r.id, name: text(r.name), team: text(r.team), via: 'team' };
      if (r && r.ok === false && LOOKUP_WHY[r.why] === 1) return { ok: false, why: r.why };
      return { ok: false, why: 'fpl' };
    }, function (e) { return { ok: false, why: e && e.name === 'AbortError' ? 'timeout' : 'offline' }; });
  }
  /* the league's address on Matchweek, from where the page is served */
  function leagueHref(id) { return '/l/' + id + '/'; }
  var api = { parse: parse, resolve: resolve, lookupTeam: lookupTeam, fromLookup: fromLookup, WORDS: WORDS, leagueHref: leagueHref, MAX: MAX, BASE: BASE, TIMEOUT: TIMEOUT };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.MWLeague = api;
})(typeof window !== 'undefined' ? window : null);
