# Matchweek design rules (Parker, 10 Oct 2026)

The rules every screen follows, written down once so a session never has to guess. They bind every page, sheet,
card and Feed post, on the league app, the preview and the demo alike. The tokens are in
`fplgg/tools/matchweek/src/css/01-tokens.css`; the audit that enforces the contrast rules is
`fplgg/tools/contrast/audit.js` (its README says how to run it), and `tests/app-contrast.js` checks the tokens and the
stylesheets without a browser.

## 1. Contrast: stats and numbers are clear at a glance

Measured as WCAG contrast of the text colour against what is painted behind it, after compositing (opacity, a
gradient, a photo, a hairline, a scrim, a layer on top). Text over a photo or a gradient is measured against both the
darkest and the lightest part behind it, and the lower ratio counts.

| What | At least | Why |
|---|---|---|
| A number or a stat: the numeric font (class `n`) or numeric text (`4.4`, `66-40`, `12′`, `3rd`, `55%`) | 7:1 | Read at a glance, at any size |
| Every other piece of text | 4.5:1 | |
| Display type, 24 px and up, that is not a number | 3:1 | A headline, a page title |
| Outlined display type (a `-webkit-text-stroke` of 1 px or more in another colour, the Feed's tabloid cards) | the fill against its outline, by the rule above | The glyph sits on its own outline |

- Text on the Plate cards counts too, on every tier (gold, silver, blue, cyan Elite, Team of the Week, Player of the
  Month): the rating and position sit on a backing box, the projection bubble is solid, the arrows, the position and
  the initials take a colour per tier (`02-components.css`, the Plate's text block).
- A dimmed row dims its picture, never its words: the words take a quieter colour that still passes
  (`--tx3`, `--tx4`, `--num2`), because opacity on text fails every rule. The fallbacks count as words: the initials in
  a face circle (`.fc-i .ini`, shown whenever a photo fails to load; they scale with the circle) and the club's letters
  in a crest circle (`.sk-cb em`, dark on white) read 4.5:1 in a played or subbed-off row too (`--tx3` on the circle).
- The Plate's rating figure sits on a backing box that reaches the top of its glyph box (`.fc .rt`, 6% of the card
  above the line box): the numeric font's ascent runs past the line box, and on the dark tiers the art showed through
  there (4.3:1 for the cyan Elite figure).
- The quiet number is `--num2` (#C4BBD2): 7:1 on every surface up to `--top`. The quiet label is `--tx3` (#A398B2):
  4.5:1 on the same surfaces. A number set inside a quiet label (`.sub .n`, `.k .n`, the gameweek of a row, a record
  under a name) reads `--num2`.
- The status colours read 7:1 as a figure on every surface up to `--top` and take dark figures (`--base`) as a fill, so
  a coloured number and a chip pass alike: `--win` #40D085, `--doubt` #F5B942, `--loss` #FF9598, `--live` #19D27A.
  White on red reads 3.3:1, so nothing is white on `--loss`.
- `--you` and `--b300` are #9AB0FF: 7:1 on `--top` and on the highlighted "you" rows.
- The compact Matchweek wordmark line in the app bar reads `--tx2`, because the team-colour headers behind it vary.

## 2. Purple is the accent, not a surface for stats

- Purple (`--p900` to `--p100`) is for tabs, buttons and active states only: the active pill, the primary button, the
  active nav icon, a focus ring.
- Never the background behind a number, and never the colour of a number. Stats sit on the palette's dark cards
  (`--card`, `--raised`, `--top`; the charcoal stats scope of `65-stats.css` went in wave 11, section 7). The Feed's match bubbles, the article
  kicker, the Week grid's heat and the League hero use the dark tints or the brand blue (`--b700`, `--b500`) instead.
- A count on an active tab sits on a white badge with dark figures (`.pills .on .ct`).
- The Plate tiers' own art (gold, silver, blue, cyan, purple) is the look to keep; the audit measures the Plate's text
  for contrast and exempts the tier art from the purple rule.

## 3. Status colours are green, amber and red, and nothing else means status

- Green (`--win`, `--live`): on, confirmed, live, a good run. Amber (`--doubt`): likely, doubtful, a middling run.
  Red (`--loss`): out, off, injured, a poor run.
- The card tiers' colours (gold, silver, blue, cyan, purple) are never used for status, and the status colours are
  never used as tiers.
- One status badge per card, top left (`UI.plateStatus`, `statusBadge`): a dark glyph (`--base`) on the status colour,
  no tag, frame or swap icon. List views carry one text chip in the same three colours.
- One chip (the consistency pass, 5 Dec 2026): every status chip and tag is `.chip` (`02-components.css`), 18 px tall,
  11 px caps at 700, a 4 px radius, 6 px each side, in three tones: neutral (FREE, BENCH, FRINGE, TO DO, YOU,
  Provisional), warn (amber: a doubt's chance, ROTATION, RETURNING, LIKELY SUB) and bad (red: OUT, SUSPENDED, DID NOT PLAY,
  SUBBED OFF); IN and SUB ON keep the green tint at the same size. The words are the tone's colour on a 14% tint of it,
  so no chip is the loudest thing on its row. The RoleTag is the same chip (`class="k-rt chip warn"`).
- The chip under a Matchup card (the redesign of 4 Dec 2026): before his match the opponent and the kick-off
  ("HUL (H) Sat 3pm"), or the exception that matters more (OUT, DOUBT 75%, ROTATION, RETURNING, FRINGE, from `playerRole` in
  `src/data/form.js`; a starter shows no tag); while it is on the minute, after it FT, both with the event marks
  (goal, assist, clean sheet, bonus, yellow, red: small inline SVG, never emoji). A starter whose match finished
  without him and nobody came on says FT with the red "!" badge; the words ("Did not play") live in the card's
  aria-label, the List row's red chip and the bench's note (10 Oct 2026, Tzolis and Brobbey).

## 4. Copy

- No explanatory captions for obvious things (the copy pass of 10 Oct 2026): labels that name things, data states and
  empty states stay; the methodology lives in Menu, How it works.
- No emoji in the UI. No em or en dashes in generated text.
- A voice's name in a post header is never cut against the voice's chip: the chips wrap under the name when the row is
  tight (a viral post in a rail card).
- The polish pass of 11 Oct 2026 (P1, Parker's notes after the release-readiness review): no subtitle explains a row, a
  card or a control (the menu's rows carry their names alone; the team picker, the club identity sheet and the data card
  too). The one-time intro (`src/intro.js`) is the only place the app introduces itself: three screens, one line each,
  on the very first open of a device that has never used the app (no `emt-` key before the app's first write),
  skippable, never shown again (`emt-intro`), never for a device that already uses the app, never in a headless browser
  (`?intro=1` shows it on demand for a review); nothing is added anywhere else and How it works stays in the menu. The
  Feed's reaction buttons carry their word under the icon (no trash can: the thumb down is Bin it), and the line under a
  voice post is "Written by Claude for <voice>" alone.

## 5. Readability

- Content text is 11 px or larger: no `font-size` or `font` shorthand under 11 px in any stylesheet (`tests/app-polish.js`
  R1). The glyph markers that scale with their mark are not text: the Plate's status glyph (a clamp from 10 px), the
  12 px assist dot's letter, and the initials in a face circle (the photo's fallback, `.36em` of the circle).
- Pinch-to-zoom is on: the viewport has no `maximum-scale` or `user-scalable=no`, no gesture handler stops it, and
  `touch-action: manipulation` keeps only the double-tap zoom off.
- A surname is one word and is never broken across lines (`overflow-wrap: normal; word-break: keep-all`); a long one
  takes a smaller size where the column is tight (the Matchup list's `.lng`). A team name may take two lines and is
  never cut (Parker's rule for the League table). A secondary line (class `sub`) may give way.

## 6. The component kit (the redesign of 4 Dec 2026; Matchday first)

Parker, 4 Dec 2026: "be more drastic"; pages repeated one figure in several forms and gave the space to the wrong
things. Matchday is rebuilt on one kit, `src/kit.js` with `src/css/15-kit.css` (the inputs of every component are in
the module's header), and the other tabs follow.

- One home per figure. The projected score, the live score, the win chance, the draw chance and the players to play
  are in the MatchupHeader (the Matchup page, pinned as a 56 px bar on scroll; Home's own card) and in the compact
  MatchupRow elsewhere, and nowhere else on a page. The deadline and the week's state are the StatePill in the app
  bar, and nowhere else.
- Team form is everywhere a manager's team appears: the FormStrip (league position and five solid circles with a white
  letter, the latest on the right, from `teamForm`). It is the app's one form indicator (5 Dec 2026): the League
  table's rows draw it at 15 px, My team's and the manager sheet's headers at full size, and a single result (a results
  list, a match log) is its circle alone (`resultDot`). No pastel squares, no dots, no outlined latest.
- One scoreboard: My team's Overview and the manager sheet draw the matchup as Home does, the MatchupHeader as a card
  (`src/matchcard.js`), with no caption under it.
- Every player row carries the RoleTag (STARTER, ROTATION, RETURNING, FRINGE, DOUBT 75%, OUT, from `playerRole`) and the FormChips
  (his points in each of his last five gameweeks, from `playerForm(code, 5)`; five everywhere, `FORM_N`).
- The Plate cards do not change. What sits around them may.
- Colour inside the kit: team colours on crests only, never on a bar, a glow, a gradient or the pitch. A win bar is
  bar-you v bar-them when you are in the matchup, else bar-hi (the favourite) v bar-lo; results are win, loss and
  draw; interaction is acc with acc-tx. The kit's stylesheet has no hex colour; Matchday's has its two token blocks
  and nothing else (`tests/app-matchday-dedupe.js`, N5).
- Sections are a caps label with no container; a card is for a block that is one tap target (a matchup row).
- You are on the left whenever you are in the matchup; a compact component uses the short team name.

## 7. The system (wave 11, 7 Dec 2026)

Parker: "make each page feel like it pops and has depth, drop shadows, and clarity: when reviewing it you know exactly
which page you're on and what it's saying. Clear swim lanes for information, bounded boxes." The foundation every screen
builds on. A screen agent uses these pieces and adds no colour of its own: tokens only (light mode comes next).

- **Midnight** is the app's palette (`03-palettes.css`, the attribute keeps its old name `matchnight`): base #060912,
  card #10172A, raised #172036, top #202A44, line #2A3550; white text; one grey #B9C1D0 for every secondary text and
  quiet number (`--tx2`, `--tx3`, `--num2`); the separator #8C97B0 (`--tx4`, separators only); win #42DB80, loss
  #FF9C9B, doubt #FFC24D; the trailing bar #5D6D96 (`--bar-trail`, `--bar-them`). No purple fill anywhere.
- **The elevation scale** (`01-tokens.css`): page (`--base`, no shadow), card (`--card`, `--el-card`), raised
  (`--raised`, `--el-raised`), hero (`--raised` with `--lit`, `--el-hero`, the one hero a screen lifts most), sheet
  (`--bar`, `--el-sheet`), and the recessed well (`--well`, `--el-in`). Soft navy shadows and a faint lit top edge; a
  hairline (`--hairline`) splits the rows inside a box. `--e1`, `--e2` and `--e3` are the old names of card, hero, sheet.
- **Each tab's hue**, chrome only: Matchday azure `--hue-md`, My team blue-violet `--hue-tm`, League indigo `--hue-lg`,
  Stats cyan `--hue-sx`. The body's `data-page` sets `--hue`; it fills the active nav pill (the icon `--base`), washes
  the top of the page behind the title row (15% fading out by 150 px) and underlines the sub-tab you are on (the section
  switch is text tabs on one hairline). The hue never touches a number, a bar or a chip: green, amber and red stay
  status, a crest colour stays a manager, white stays you. A sheet is no tab: its underline is white.
- **The bounded box** (`kit.js box`, `15-kit.css .k-box`): a screen is a stack of boxes, each an E1 card with a header
  that says what it is (`.t-sec`), its rows split by hairlines, an optional foot. One per screen may be the hero (E2).
  ```js
  K.box({ title: 'Results', aside: '6-0-7', body: rows.map(r => K.boxRow({ team: r.opp, lead: UI.crest(r.opp, 24),
    name: FIRSTOF(r.opp), sub: 'GW' + r.gw, fig: r.score, ctx: K.resultDot(r.res), href: r.href })).join('') })
  ```
- **The row zones** (`kit.js boxRow`, `.k-row`): [lane tab][lead][identity][figure][context], the same zones in the same
  places on every screen. The identity is a label with an optional meta line; the figure is a `.t-fig` (or `.t-sfig`)
  on the name's baseline in a right-aligned column of its own; the lead and the context are centred (a crest, a face, a
  rank; form, a chip, a result). A losing score passes `lost` (regular weight).
- **The crest lane**: a 3 px tab in the manager's colour on every manager row app-wide (`kit.js tab(team)` with class
  `k-lane`; `boxRow` does it from `o.team`). You are white; another manager's colour is his crest's lane (`lane()`).
- **The one matchup card** (`kit.js matchupCard`): Home's hero (`hero`), Home's other matchups and the Gameweek screen's
  rows (compact; `rec` puts the record on the name line, `more: false` for a week with nothing to open). Barlow for every
  figure. Its More panel follows the week's state (`MORE_ORDER`): before the deadline In form, Biggest projection,
  Doubts, the series; live Playing now, Still to come, Top scorer so far, Bench points; after it Top scorer, Score v
  projection, Bench points, the series. Each row is two-sided, with no crest-lane bars down its sides; every player
  carries his club's badge beside his name, at the card's outer edge (8 Dec 2026, Parker: "probably their club");
  `d.more.rows` carries the content (`{ l, r }` figures, `{ l: [players], r: [players] }` with each player's `club`, or
  `{ text }`), and a row left out is not drawn. `src/matchcard.js` draws the same card on My team and the manager sheet.
- **The header**: the title never shrinks and is never covered. The state pill is compact on every page but Home (the
  lock for the word: "SAT 1:30PM · 5D"; within 24 hours "1:30PM · 19H"); Home's says DEADLINE. `UI.fitBar()` drops
  the word, then the countdown, when a row has no room (checked at 360, 390, 402 and 440). No shield before League.
- **The week's state**: `UI.weekState()` alone decides it (none, pre, locked, live, prov, final; every matchup marked
  finished is final even while FPL's gameweek is open). The pill, `UI.week()`, Matchday's `phase()` and League read it.
- **Sheets**: the page behind is locked by a class (`html.sheet-open{overflow:hidden}`, the scrim takes no gesture), no
  body style, nothing scrolled on close; `src/sheets/lock.js healViewport` heals a home-screen app whose viewport comes
  back short, and Menu > Data shows the viewport's figures in one line. The close sits in the sheet's head strip, which
  sticks to the top and turns solid once the sheet scrolls: always in reach, never over a figure.

## 8. Daylight, the light theme (wave 12, 8 Dec 2026)

Parker, 7 Dec 2026: "a dark mode and a light mode option for people and pick like an off white and then like a deep blue
almost black". Midnight (section 7) is the dark theme; Daylight is its light twin. One front end, two token sets.

- **A theme is tokens, never rules.** Every colour a rule paints is a token (`tests/app-daylight.js` T1: no hex, rgb() or
  named colour outside a custom property in any stylesheet but the Plate's generated art). The theme layer in
  `01-tokens.css`: `--ink` (r,g,b of the foreground at a low alpha: a hairline, a track, a tint), `--glint` (the light on
  a lifted edge, white in both), `--shade` (the shadow's navy), the words and marks on a status tint (`--win-on`, `--doubt-on`, `--loss-on`), a
  figure's status fill (`--win-fill`, `--doubt-fill`, `--loss-fill` under `--on-status`), `--lift` (a lifted surface: the
  raised step in the dark, white in the light), the badge disc, the goal ball, the pitch's stripes. A rule writes
  `rgba(var(--ink),.08)`, never `rgba(255,255,255,.08)`. A new colour is a token in both themes or it is not added.
- **The switch.** `html[data-theme="light"|"dark"]` beside the palette's attribute. Menu > The app > Appearance: Auto
  (follows the phone), Light, Dark; the pick kept per phone in `emt-theme` (inside try/catch; the app works without it).
  The inline script in `index.template.html` applies it before the first paint, with the browser's bar (`theme-color`)
  and the status bar's style; `src/palette.js` (`themePick`, `themeOf`, `applyTheme`, `watchTheme`) re-applies it on a
  change and, on Auto, when the phone's appearance changes while the app is open. Nothing kept is Dark (`THEME_DEFAULT`).
  `?theme=light` sets and keeps it for a review.
- **Daylight's values** (`03-palettes.css`, `html[data-pal][data-theme="light"]`): the page #F3F4F7, cards white, the well
  #EBEEF3, the strongest fill (`--top`) #E3E7EE; the navy #0A1022 for every primary text; one grey #3F4859 for every
  secondary text and quiet number (7.4:1 on `--top`); the separator #5F687C; win #054E28, loss #841612, doubt #5C3800,
  gold #5E4800 (7:1 as a figure on every surface and on their own chip over a card); the trailing bar #7F8AA2. A figure on
  a status fill (a fixture's difficulty, a points chip, a rating badge) sits on Midnight's bright fills in navy. Each
  tab's hue a deeper twin under a white icon (azure #1660C8, blue-violet #4F49D6, indigo #2F4FD0, cyan #0B7488), the wash
  behind the title row lighter. No purple fill.
- **Depth in the light**: soft cool shadows (a navy, never black) with a hairline ring where a shadow alone is too faint
  on white; a hero is white and lifts most (`--lift`, `--el-hero`); the well is recessed. The type roles do not change.
- **White is you in Midnight; the navy is you in Daylight**: `--you`, your bar, the leader's bar, your crest lane, the
  league crest's rim and the accent are the text's own navy. The managers' lanes have Daylight twins (`src/palette.js`, a
  slot's fifth colour: 3:1 on white, apart from each other, the trailing bar and the navy).
- **What keeps its character**: the Plates, the three pitches, the Gameweek Show's stage, the tactics board and the
  podium's gold steps are dark islands in Daylight: they take Midnight's tokens whole (the island block after
  Midnight's, held equal to it by the test). Chips keep their meaning: green, amber and red stay status.
- **Checks in both themes**: the contrast audit and the gallery take `--theme light|dark`; both run in both themes at 390
  and 360. The gallery's roles check reads each text in its own theme (its computed `color-scheme`).

## 9. A figure below zero (19 Dec 2026)

Parker, GW16, with a defender and a keeper of his league sent off: "Somehow we don't have a proper system for negative
points". A red card costs three points and a keeper sent off after four goals stood on minus four, so a player, a
bench and a team can all stand below zero.

- One home for a written number: `src/ui.js` (`int`, `f1`, `sgn`, `minus`, `spoken`, read back with `val`). No module
  builds a sign for itself; each hands on these under its own names. The engine's own card writes through `negTxt`
  (`core.gen.js` and `src-prod/base.js`), the same rule.
- Below zero is the minus sign (U+2212), never the hyphen: the hyphen is the mark between the two halves of a score
  ("18-0") and the blank ("-"). A figure that rounds to nothing is "0", never a signed zero. A label that is read aloud
  takes the same sign (`spoken`).
- One red, by the figure itself: a points figure below zero wears `.neg` (`02-components.css`), the status red the
  app already has (`--loss`, 7:1 on the base, a card, a raised row and your matchup's tint in every palette and in
  Daylight; one of the type roles' colours, so no new colour of text). A filled points chip and a Plate's bubble go red
  whole instead, the figure white, live or banked, and the green LIVE ring gives way to it. A signed difference (Luck,
  a transfer's net, a line of the points breakdown) carries its sign and no colour, and a projection is never red.
- The kit writes what it is handed (`kit.js`: a score's halves, the points chip, the head to head figure, a line's
  head, a comparison): a page that passes a raw figure with a hyphen is drawn like every other.
- A matchup still open scores what the eleven have scored, below zero or not (`openPts` in the engine): the Sheet
  holds a nought until FPL writes a total, and the larger of the two read a team on minus two as 0.
- A player shown a red card is off the pitch (`hpLive`: state `off`, `sent`): no live dot, no minute ticking, no clean
  sheet in hand, not counted in Playing now, nothing more to earn. What is left is the goals his club still concedes,
  which FPL keeps counting against a keeper or a defender. The line under him says "sent off" and his minutes.
- `tests/app-negative.js` holds all of it; the gallery fails a screen that writes a hyphen as a minus sign
  (`hyphenMinus` in `fplgg/tools/gallery/lib.js`).

## 10. The night skin: European Nights (wave 17, 15 Dec 2026)

The club draft's page is always night, in Midnight and in Daylight, and is the one page with a skin of its own
(`63-ucl.css`; the owner's words: "European nights, deep navy and silver, a star field").

- **Scoped tokens, no new rule of colour.** Every token the two themes set is set again under `body[data-page="ucl"]`,
  the attribute the router writes for the page on show: Midnight's block whole, then the night's own values over it. So
  the page, its tabs, the bottom bar, the browser's bar and a sheet opened over it wear the night while the page is
  open, and the theme again on the next page. No rule names a theme or a palette and nothing outside the scope changes
  (`tests/app-ucl.js`, section K).
- **The values**: the ground a near black navy #050A1C, with a floodlight falling from the top of the head (royal blue,
  gone within 240 px); cards solid navy a step above it (#0C1431, then #131D45 and #1B2759), with a thin cool hairline
  and a silver edge on top where Midnight lifts a card on a shadow; royal blue #2146C8 for the active state (white on
  it reads 7.5:1, so a season's label may sit on it); the text Midnight's own white and its one grey; the status
  colours unchanged. Five tokens of its own: `--ucl-royal`, `--ucl-royal-hi` (a lit control, never under text),
  `--ucl-flood`, `--ucl-silver` (a hairline highlight, the wheel's rim) and `--ucl-edge`.
- **The star field**: sparse points of light in three sizes, drawn as inline SVG by a seeded generator, so it is the
  same on every draw and nothing twinkles. It sits only where no word stands (the band behind the head's rail of
  lights, the stage round the wheel, the strip at the page's foot) and forms no ball, ring or mark.
- **One thing moves**: the wheel, on a transition of about four seconds (the result at once under reduced motion). The
  stylesheet has no animation.
- **A manager's colour means ownership and nothing else**: the lane of his row, his dot on the bracket's map, his
  places on the order strip and a 3 px bar on his chip, which is otherwise the kit's quiet chip. On the wheel his
  colour is set into the night: the segment is his colour mixed toward the ground (six parts in ten, less for a colour
  too light for it), so his name reads 4.5:1 in white on any league's colours, and the full colour is a thin band at
  the rim.
- **Type and checks**: the kit's five roles and the app's fonts, the section labels in the caps role with wider
  tracking. The page's screens are in the gallery's and the contrast audit's walks
  (`fplgg/tools/matchweek/tools/ucl-walk.js`) and in the type checks' scope, and the audit reads its text against the
  night in both themes.

## Checking a change

- `node tests/app-contrast.js`: the tokens' pairs, the stats scope, the Plate's text block, the Gameweek Show's
  stylesheet colours, this file's token names. In the CI gate.
- `node fplgg/tools/gallery/gallery.js` (Parker's Q4, 10 Oct 2026; `fplgg/tools/gallery/README.md`): every page, sub-tab and
  sheet of the built demo photographed at 390 px in headless Chromium and WebKit, before kick-off and at the snapshot's
  own time, and on every screen the review invariants checked by a machine: no player twice in one team view (the
  Matchup pitch, list and bench, the Lineup pitch, bench and list, the manager sheet's pitch and bench), no NaN,
  undefined or null shown, no horizontal overflow of the page or a sheet, no clipped text on a primary line (a name, a
  team, a figure; a secondary line may give way), no word broken across lines (a surname on two lines, the Q4 review of
  11 Oct 2026), zero console errors, no EA asset requested, no hyphen written as a minus sign (section 9), no em dash and no en dash
  in prose (an en dash inside a figure is BUGS.md #43, noted until Parker decides). Both workflows run it at 390 px and
  again at 360 px (the preview's `shots/360/`, linked from the shots page), with the followed team written before the
  page's first script runs, so Chromium and WebKit photograph the same state. Runs in CI on the preview build and
  the league build, after the contrast audit, and fails the run with a readable list on any finding. The preview's
  screens are committed beside it as `preview/shots/` (https://parkerno2.github.io/el-matador-tire/preview/shots/, every
  screen in order, the browsers side by side, the findings on top), so a change is reviewed by scrolling one page; the
  league build keeps its gallery as the run's artifact. `tests/app-gallery.js` checks the rules and the wiring.
- `node fplgg/tools/contrast/audit.js`: every page, sub-tab and sheet of the built demo in headless Chromium at 390 px,
  every visible text box read against the pixels behind it (see `fplgg/tools/contrast/README.md`); a sheet is read on
  its own layer once it has slid in, and one that reads no text fails the run. Runs in CI on the preview build and the
  league build, and fails the run on any offender. The flag no-photos reads the fallbacks a phone shows when the photos and
  crests fail to load (by hand, after a change to them).
