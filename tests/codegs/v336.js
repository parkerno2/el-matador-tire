// v3.36 tests: the Feed's writers are retired (Parker, 5 Dec 2026: "cut the Feed entirely"). aiTick no longer runs the
// AI writer (voice posts, the daily floor, quote reactions, rumour retellings: no per-post Claude call, no Posts row),
// the social action writes nothing (a reaction, a vote, a quote or a rumour from an old cached phone is answered
// 'closed'), and the show writer, the show, the articles and the self-update still run in every aiTick. A whole
// simulated day (tests/codegs/v336-day-harness.js) has every old generator due and proves it.
//   node tests/codegs/v336.js
const fs = require('fs');
const H = require('./harness.js');
const DAY = require('./v336-day-harness.js');
const T = H.make();
const { ctx, props, check, src } = T;

console.log('--- V the version');
check('V1 EMT_VERSION is v3.36 or later and the CHANGELOG has the entry', ctx.emtSelfVersion(src) === ctx.EMT_VERSION && ctx.emtSelfCmp(ctx.EMT_VERSION, 'v3.36') >= 0 && /\* v3\.36 · 5 Dec 2026\n \*   The Feed's writers retire with the Feed/.test(src));
check('V2 the header line names v3.36 before v3.35', /Google Sheet \+ Apps Script · (v3\.\d+ \([^)]*\) · )*v3\.36 \(the Feed's writers retired\) · v3\.35 \(the live refresh plans its day/.test(src));
check('V3 the self-update still accepts this file (marks, a version, it loads)', ctx.emtSelfSane(src) === '', ctx.emtSelfSane(src));

console.log('--- G what is gone and what stays');
const gone = ['aiWriterTick', 'aiFloorTick', 'aiFloorEvents', 'aiEvents', 'aiWrite', 'aiMemory', 'aiPostProblem', 'aiCountProblem', 'aiSeriesProblem', 'aiSeedNotes', 'emtSocial', 'emtSocialSheet', 'emtPostsSheet', 'aiState', 'emtChicago'];
const goneNow = gone.filter(n => typeof ctx[n] !== 'undefined');
check('G1 the AI writer, the daily floor, the post checks and the social writer are gone (' + gone.length + ' functions)', goneNow.length === 0, goneNow.join(', '));
check('G2 their prompt and caps are gone (EMT_AI_SYSTEM, EMT_AI_FLOOR_ASK, EMT_AI_PER_RUN, EMT_REACTIONS, EMT_RUMOURS_PER_DAY)', !/var EMT_AI_SYSTEM\b|var EMT_AI_FLOOR_ASK\b|var EMT_AI_PER_RUN\b|var EMT_REACTIONS\b|var EMT_RUMOURS_PER_DAY\b/.test(src));
const kept = ['aiTick', 'showWriterTick', 'showTick', 'articleTick', 'selfUpdateTick', 'installAiTrigger', 'emtAiOn', 'emtAiKey', 'emtRows', 'aiQuotes', 'emtModelParams', 'emtParamRefused', 'emtShowPrompt'];
const keptMissing = kept.filter(n => typeof ctx[n] !== 'function');
check('G3 the show writer, the show, the articles, the self-update and what they share stay (' + kept.length + ' functions)', keptMissing.length === 0 && typeof ctx.aiTs === 'function' && Array.isArray(ctx.EMT_TONE_LINES) && ctx.EMT_TONE_LINES.length > 10, keptMissing.join(', '));
check('G4 the tone block still reaches the show writer, the articles and both punch-ups', /\]\.concat\(EMT_TONE_LINES, \[/.test(src.slice(src.indexOf('var EMT_SHOW_SYSTEM'))) && (src.match(/concat\(EMT_TONE_LINES/g) || []).length >= 4);
check('G5 the show writer still reads the week\'s quotes and the notes in Posts', /var quotes = aiQuotes\(null, gw\)/.test(src) && /emtRows\('Posts'\)\.filter\(function \(r\) \{ return r\.Kind === 'note'; \}\)/.test(src));
const menu = (src.match(/addItem\('([^']+)', '([^']+)'\)/g) || []).map(m => m.match(/'([^']+)', '([^']+)'/).slice(1));
check('G6 the menu: no "Run the AI writer now"; "Install the writers (every 15 min)" installs aiTick; every item names a function that exists', !menu.some(m => /AI writer/.test(m[0])) && menu.some(m => m[0] === 'Install the writers (every 15 min)' && m[1] === 'installAiTrigger') && menu.every(m => typeof ctx[m[1]] === 'function'), JSON.stringify(menu));

console.log('--- S the social action, for a phone still on the old app');
props.EMT_SECRET = props.EMT_SECRET || 'x';
const claim = T.Hd({ action: 'claim', team: 'Cold Palmers', pin: '4321' });
const tok = claim.token;
const socialRows = () => T.sheets.Social.rows.length;
const n0 = socialRows();
const said = [
  T.Hd({ action: 'social', team: 'Cold Palmers', token: tok, kind: 'react', target: 'ft:5:a|b', value: 'fire' }),
  T.Hd({ action: 'social', team: 'Cold Palmers', token: tok, kind: 'vote', target: 'poll:6:Cold Palmers|Devils U21s', value: 'h' }),
  T.Hd({ action: 'social', team: 'Cold Palmers', token: tok, kind: 'quote', target: 'q:6', extra: JSON.stringify({ line: 'We win this one.' }) }),
  T.Hd({ action: 'social', team: 'Cold Palmers', token: tok, kind: 'rumour', target: 'r:abc999', extra: JSON.stringify({ text: 'Something is going on', anon: true }) }),
  T.Hd({ action: 'social', team: 'Cold Palmers', token: 'wrong', kind: 'react', target: 'x', value: 'fire' }),
];
check('S1 a reaction, a vote, a quote and a rumour (and one with a bad token) are each answered closed', !!tok && said.every(r => r && r.ok === false && r.error === 'closed'), JSON.stringify(said));
check('S2 and nothing is written to the Social tab', socialRows() === n0, socialRows() + ' rows, ' + n0 + ' before');
check('S3 the other actions answer as before: status, login (the claim above worked), and an unknown action is still refused', T.Hd({ action: 'status' }).ok === true && T.Hd({ action: 'login', team: 'Cold Palmers', pin: '4321' }).ok === true && T.Hd({ action: 'nosuch' }).error === 'unknown action');

console.log('--- HE ?health=1');
props.ANTHROPIC_API_KEY = 'test-key-not-real';
const ai = T.get({ health: '1' }).ai;
check('HE1 ai is the key and the pause (the articles and the show writer still use them) and feed false: no count, no last run, no floor', ai && ai.on === true && ai.feed === false && !('last' in ai) && !('floor' in ai) && !('count' in ai), JSON.stringify(ai));
props.EMT_AI_PAUSED = 'yes';
check('HE2 EMT_AI_PAUSED = yes still reads as off', T.get({ health: '1' }).ai.on === false);
delete props.EMT_AI_PAUSED; delete props.ANTHROPIC_API_KEY;

console.log('--- D a whole day of aiTick with every old generator due');
const r = DAY.run();
check('D1 96 aiTick runs, none of them throwing', r.runs === 96 && r.threw === 0, r.runs + ' runs, ' + r.threw + ' threw');
check('D2 no voice post: no Claude call with the Feed writer\'s prompt all day (a quote with a call, a rumour twist, the build-up and the floor were all due)', r.calls.feed === 0, JSON.stringify(r.calls));
check('D3 no row in Posts or Social, and the writer\'s old state (EMT_AI_STATE) untouched', r.rows.posts === 0 && r.rows.social === 0 && r.stateKept, JSON.stringify(r.rows) + ' state kept ' + r.stateKept);
check('D4 the show writer, the show, the articles and the self-update ran in every one of the 96 runs', ['showWriterTick', 'showTick', 'articleTick', 'selfUpdateTick'].every(n => r.parts[n] === 96) && !('aiWriterTick' in r.parts), JSON.stringify(r.parts));
check('D5 aiTick reads no tab of its own any more: every read of the day was the show writer\'s or the articles\'', Object.keys(r.reads.by).every(k => k === 'showWriterTick' || k === 'articleTick' || k === 'showTick' || k === 'selfUpdateTick') && !Object.values(r.reads.tabs).some(t => t.Social || t.Standings), JSON.stringify(r.reads.by));
const day = JSON.parse(r.T.props.EMT_RUN_DAY || '{}');
check('D6 the run ledger counts the 96 runs as aiTick (no waits: no match on the day)', day.c && day.c.aiTick === 96, JSON.stringify(day.c || day));

console.log('--- W the waits in play are as v3.35 made them');
check('W1 aiTick in play still runs only the self-update (counted as aiWait)', /if \(wait\) \{[\s\S]*?selfUpdateTick\(t0\)[\s\S]*?emtRunAdd\('aiWait'/.test(src.slice(src.indexOf('function aiTick()'))));

T.done();
