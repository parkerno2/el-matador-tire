/* join.js: Add your league (matchweek.gg/join/, wave 13, 8 Dec 2026). One form: the invite code and the league's link
   or id (league-id.js reads it), posted to the register-league function as { inviteCode, leagueId }. The answer is
   { ok: true, url, name, teams } or { ok: false, error }; the page says each refusal in its own words (classify), never
   the server's text, and marks the field it is about. On success: the league's link to share (copy, and the phone's
   share sheet where there is one) and Open your league. ?l=<id> (where the Worker sends a league that is not
   registered) fills the league and says it is not on Matchweek yet; ?code= fills the invite code. Nothing is stored:
   no cookie, no localStorage. Plain script: window.MWJoin in the page, module.exports in the tests
   (tests/site-join.js runs init() against a small fake document). */
(function (root) {
  'use strict';
  var REG_BASE = 'https://vcokquhzqpqvwrybndnr.supabase.co/functions/v1';
  var TIMEOUT = 30000;

  /* the refusals, in the page's words, and the field each one is about */
  var ERRORS = {
    nocode: { field: 'code', text: 'Enter your invite code.' },
    code: { field: 'code', text: 'That code did not open the door. Check it, or ask whoever sent it for a fresh one.' },
    drafted: { field: 'league', text: 'This league has not drafted yet. Come back once the picks are in.' },
    size: { field: 'league', text: 'Matchweek fits leagues of 2 to 16 teams, and this one is outside that.' },
    scoring: { field: 'league', text: 'Matchweek runs head-to-head leagues, and this one is scored on total points.' },
    notfound: { field: 'league', text: 'No Draft league has that id. Check the link and try again.' },
    exists: { field: 'league', text: 'This league is already on Matchweek.' },
    paused: { field: 'league', text: 'This league is on Matchweek but paused for now.' },
    fpl: { field: '', text: 'FPL Draft is not answering right now. Try again in a few minutes.' },
    rate: { field: '', text: 'Too many tries for now. Give it a minute.' },
    timeout: { field: '', text: 'That took too long. Try again in a minute.' },
    offline: { field: '', text: 'Could not reach Matchweek. Check your connection and try again.' },
    other: { field: '', text: 'Something went wrong on our side. Try again in a minute.' }
  };

  /* the kind of a refusal from the status and the server's error text (BACKEND's words may change; the kinds do not) */
  /* register-league's own code first (wave 13 BACKEND: invite, not-found, not-drafted, scoring, size, fpl, paused,
     bad-request, server), then the status and the words for anything older or unlabelled */
  var BY_CODE = { invite: 'code', 'not-found': 'notfound', 'not-drafted': 'drafted', scoring: 'scoring', size: 'size', fpl: 'fpl', paused: 'paused', 'bad-request': 'other', server: 'other' };
  function classify(status, body) {
    var e = String(body && body.error || '').toLowerCase();
    status = +status || 0;
    if (!status) return 'offline';
    if (status === 429) return 'rate';
    if (body && typeof body.code === 'string' && Object.prototype.hasOwnProperty.call(BY_CODE, body.code)) return BY_CODE[body.code];
    if (status === 429 || /too many (requests|tries|attempts)|rate.?limit/.test(e)) return 'rate';
    if (/invite/.test(e) || status === 401 || status === 403 || (/\bcode\b/.test(e) && !/status code/.test(e))) return 'code';
    if (/already/.test(e) || status === 409) return 'exists';
    if (/draft/.test(e) && /\b(not|yet|until|before|hasn.?t|unfinished|incomplete)\b/.test(e)) return 'drafted';
    if (/head.to.head|\bh2h\b|scor(ed|ing)/.test(e)) return 'scoring';
    if (/\b(teams?|entries|entry|managers?|players)\b/.test(e) && /\d|too (many|few)|at most|up to|between/.test(e)) return 'size';
    if (status === 404 || /\bno\b.*\bleague\b|not found|does ?n.?t exist|unknown league/.test(e)) return 'notfound';
    if (status >= 500 || /\bfpl\b|try again|unavailable|timed? ?out/.test(e)) return 'fpl';
    return 'other';
  }
  /* the words for a refusal; a size refusal names the league's count when the server gave one */
  function words(kind, body) {
    var x = ERRORS[kind] || ERRORS.other;
    if (kind === 'size') {
      var ns = (String(body && body.error || '').match(/\d+/g) || []).map(Number).filter(function (n) { return n !== 2 && n !== 4 && n !== 16; });
      var n = ns.length === 1 ? ns[0] : (body && +body.teams) || 0;
      if (n > 16) return 'This league has ' + n + ' teams. Matchweek fits up to 16.';
      if (n === 1) return 'This league has 1 team. Matchweek needs at least 2.';
    }
    return x.text;
  }

  /* the league's address: the server's when it is a Matchweek league address, else built from the id */
  function leagueUrl(u, id, origin) {
    var o = String(origin || 'https://matchweek.gg').replace(/\/$/, '');
    try {
      var x = new URL(String(u || ''), o + '/'), here = new URL(o + '/');
      var host = x.host === here.host || /(^|\.)matchweek\.gg$/.test(x.hostname);
      if ((x.protocol === 'https:' || x.protocol === 'http:') && host && /^\/l\/\d+\/$/.test(x.pathname) && u) return x.origin + x.pathname;
    } catch (e) { }
    return o + '/l/' + id + '/';
  }
  /* the success answer as the page shows it */
  function done(body, id, origin) {
    var t = body && body.teams, teams = Array.isArray(t) ? t.length : (typeof t === 'number' && t > 0 ? t : 0);
    var url = leagueUrl(body && body.url, id, origin);
    return { id: id, name: String(body && body.name || '').trim() || 'Your league', teams: teams, url: url, shown: url.replace(/^https?:\/\//, ''), existing: !!(body && (body.existing || body.already)) };
  }

  /* one call to register-league: { ok: true, data } or { ok: false, kind, status, body } */
  function register(fetchFn, base, code, id) {
    var ctl = null, timer = null;
    try { ctl = typeof AbortController !== 'undefined' ? new AbortController() : null; } catch (e) { ctl = null; }
    if (ctl) timer = setTimeout(function () { try { ctl.abort(); } catch (e) { } }, TIMEOUT);
    var stop = function () { if (timer) clearTimeout(timer); };
    var opt = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ inviteCode: code, leagueId: id }) };
    if (ctl) opt.signal = ctl.signal;
    var p;
    try { p = fetchFn(String(base || REG_BASE).replace(/\/$/, '') + '/register-league', opt); } catch (e) { stop(); return Promise.resolve({ ok: false, kind: 'offline', status: 0, body: {} }); }
    return Promise.resolve(p).then(function (res) {
      return Promise.resolve(res.text ? res.text() : '').then(function (txt) {
        var j = null; try { j = JSON.parse(txt); } catch (e) { j = null; }
        stop();
        if (res.ok && j && j.ok) return { ok: true, data: j };
        var b = j && typeof j === 'object' ? j : {};
        return { ok: false, kind: classify(res.status, b), status: res.status, body: b };
      });
    }, function (e) {
      stop();
      return { ok: false, kind: e && e.name === 'AbortError' ? 'timeout' : 'offline', status: 0, body: {} };
    });
  }

  /* ?l=<id> and ?code= */
  function query(search) {
    var out = { l: '', code: '' };
    String(search || '').replace(/^\?/, '').split('&').forEach(function (kv) {
      var i = kv.indexOf('='), k = i < 0 ? kv : kv.slice(0, i), v = i < 0 ? '' : kv.slice(i + 1);
      try { v = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { }
      if (k === 'l' && !out.l) out.l = v.slice(0, 300);
      if (k === 'code' && !out.code) out.code = v.slice(0, 64);
    });
    return out;
  }

  var IC = {
    alert: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M12 7.5v5.5M12 16.5v.01"/></svg>',
    check: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
  };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  /* the page: wires the form in the document of win (the browser's window, or the tests' fake one) */
  function init(win, opt) {
    opt = opt || {};
    var doc = win.document, $ = function (id) { return doc.getElementById(id); };
    var L = opt.league || win.MWLeague;
    var base = opt.base || win.MW_REG_BASE || REG_BASE;
    var origin = opt.origin || (win.location && win.location.origin && win.location.origin !== 'null' ? win.location.origin : 'https://matchweek.gg');
    var form = $('jn-form'), code = $('jn-code'), league = $('jn-league'), go = $('jn-go'), err = $('jn-err'), read = $('jn-read');
    var state = { busy: false, done: null };
    var GO = go.textContent;

    function mark(field) {
      [['code', code], ['league', league]].forEach(function (f) { if (f[0] === field) f[1].setAttribute('aria-invalid', 'true'); else f[1].removeAttribute('aria-invalid'); });
    }
    function showErr(kind, text, field) {
      err.innerHTML = IC.alert + '<span>' + text + '</span>';
      err.hidden = false; err.setAttribute('data-kind', kind);
      mark(field);
      state.kind = kind;
    }
    function clearErr() { err.hidden = true; err.innerHTML = ''; err.removeAttribute('data-kind'); mark(''); state.kind = ''; }
    function busy(on) {
      state.busy = on; go.disabled = on; go.textContent = on ? 'Adding your league' : GO;
      if (on) form.setAttribute('aria-busy', 'true'); else form.removeAttribute('aria-busy');
    }
    /* what the league field reads as, while typing: the id it found, or a link we refuse by name */
    function readBack() {
      var p = L.parse(league.value);
      if (p.ok) { read.className = 'jn-read t-meta ok'; read.innerHTML = IC.check + '<span>League <b>' + p.id + '</b></span>'; read.hidden = false; }
      else if (p.why === 'team' || p.why === 'classic') { read.className = 'jn-read t-meta warn'; read.innerHTML = '<span>' + esc(L.WORDS[p.why]) + '</span>'; read.hidden = false; }
      else { read.className = 'jn-read t-meta'; read.innerHTML = ''; read.hidden = true; }
      return p;
    }
    function showDone(d) {
      state.done = d;
      $('jn-title').textContent = d.existing ? 'Already on Matchweek' : 'League added';
      $('jn-ask').hidden = true; $('jn-note').hidden = true;
      $('jn-name').textContent = d.name;
      $('jn-teams').innerHTML = (d.teams ? '<b>' + d.teams + '</b> teams<span class="sep" aria-hidden="true">·</span>' : '') + 'League <b>' + d.id + '</b>';
      $('jn-url').value = d.shown;
      $('jn-open').setAttribute('href', d.url);
      var nav = win.navigator || {};
      $('jn-share').hidden = typeof nav.share !== 'function';
      $('jn-done').hidden = false;
      try { if (win.history && win.history.replaceState) win.history.replaceState(null, '', win.location.pathname); } catch (e) { }
      try { win.scrollTo(0, 0); } catch (e) { }
    }

    var q = query(win.location && win.location.search);
    if (q.code) code.value = q.code;
    if (q.l) {
      var pl = L.parse(q.l);
      if (pl.ok) { league.value = String(pl.id); $('jn-note-id').textContent = String(pl.id); $('jn-note').hidden = false; }
    }
    readBack();

    league.addEventListener('input', function () { readBack(); if (state.kind && ERRORS[state.kind] && ERRORS[state.kind].field === 'league' || state.kind === 'league') clearErr(); });
    code.addEventListener('input', function () { if (state.kind === 'code' || state.kind === 'nocode') clearErr(); });
    form.addEventListener('submit', function (e) {
      if (e && e.preventDefault) e.preventDefault();
      if (state.busy) return;
      var c = String(code.value || '').trim(), p = L.parse(league.value);
      if (!c) { showErr('nocode', ERRORS.nocode.text, 'code'); try { code.focus(); } catch (x) { } return; }
      if (!p.ok) { showErr('league', esc(L.WORDS[p.why] || L.WORDS.none), 'league'); try { league.focus(); } catch (x) { } return; }
      clearErr(); busy(true);
      return register(opt.fetch || win.fetch.bind(win), base, c, p.id).then(function (r) {
        busy(false);
        if (r.ok) { showDone(done(r.data, p.id, origin)); return; }
        var text = esc(words(r.kind, r.body));
        if (r.kind === 'exists') text += ' <a href="' + esc(leagueUrl('', p.id, origin)) + '">Open it</a>.';
        showErr(r.kind, text, (ERRORS[r.kind] || ERRORS.other).field);
      });
    });
    $('jn-copy').addEventListener('click', function () {
      var d = state.done; if (!d) return;
      var btn = $('jn-copy'), ok = function () { btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = 'Copy'; }, 1800); };
      var fallback = function () { var u = $('jn-url'); try { u.focus(); u.select(); u.setSelectionRange(0, 999); if (doc.execCommand && doc.execCommand('copy')) ok(); } catch (x) { } };
      try { if (win.navigator && win.navigator.clipboard && win.navigator.clipboard.writeText) { win.navigator.clipboard.writeText(d.url).then(ok, fallback); return; } } catch (x) { }
      fallback();
    });
    $('jn-share').addEventListener('click', function () {
      var d = state.done; if (!d || !win.navigator || typeof win.navigator.share !== 'function') return;
      try { Promise.resolve(win.navigator.share({ title: d.name + ' on Matchweek', text: d.name + ' on Matchweek', url: d.url })).catch(function () { }); } catch (x) { }
    });
    return state;
  }

  var api = { REG_BASE: REG_BASE, TIMEOUT: TIMEOUT, ERRORS: ERRORS, classify: classify, words: words, leagueUrl: leagueUrl, done: done, register: register, query: query, init: init };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.MWJoin = api;
    if (root.document && root.document.getElementById && root.document.getElementById('jn-form')) init(root);
  }
})(typeof window !== 'undefined' ? window : null);
