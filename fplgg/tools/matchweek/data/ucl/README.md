# Champions League club draft: the recorded data

Read in Parker's Chrome on 15 Dec 2026, because the cloud sandbox cannot reach ESPN or Polymarket. Nothing here was typed from memory.

| File | What it is |
|---|---|
| `raw/part1.txt` to `raw/part4.txt` | The blocks as they left the browser, one record a line, fields split by a bar, the last field a one-byte line check |
| `verify.js` | Checks every line and every block against the SHA-256 computed in the page before the text left it. `node verify.js` prints one line a block |
| `build.js` | Turns the verified blocks into the two JSON files below and checks the record against itself (goals equal scores, aggregates equal the legs). It writes nothing unless every block verifies |
| `2025-26.json` | Last season's knockouts, for the replay: the final league phase table (36 clubs), the 24 clubs that went through, all 45 matches with ESPN's own flags, every goal (168) and assist (111), the players named, and each club's three top scorers of the league phase |
| `2026-27-snapshot.json` | This season after Matchday 6, for tests and screenshots only: the table, the 36 clubs and Polymarket's title prices at 14:40 UTC on 15 Dec 2026. The live page fetches all of this itself |

## The blocks

| Block | Lines | Fields |
|---|---|---|
| T | 24 | club id, abbreviation, short name, name, colour, second colour |
| S | 36 | rank, club id, abbreviation, name, won, drawn, lost, goals for, goals against, points, ESPN's note |
| M | 45 | event id, kick-off (UTC), round, leg, home id, away id, home score, away score, ESPN winner flag home and away, ESPN advance flag home and away, aggregate home and away, series completed, status, shootout home and away, ESPN's note |
| G | 168 | event id, minute, club the goal counted for, player id, kind (g goal, p penalty, o own goal). No shootout kicks |
| X | 106 | event id, club id, player id, assists in that match |
| A | 140 | player id, name (everyone in G or X) |
| K | 72 | club id, place among the club's league phase scorers, player id, name, goals, assists, appearances |
| L, C, O27 | 36 each | this season's table, clubs and title prices |

## Sources

- ESPN's site API, league `uefa.champions`: `scoreboard?dates=2026` and `dates=2025` (a whole calendar year answers in one request; a date range is refused), `summary?event=<id>` (rosters with `totalGoals` and `goalAssists`), `standings?season=2025` and `standings`.
- Polymarket's gamma API, event 659671, "UEFA Champions League: 2027 Champion".

## Things to know

- On a second leg ESPN's `winner` flag marks the club that won the tie, not the leg (Leverkusen 0-0 Olympiacos carries it). A leg's result comes from its score.
- A score includes extra time and never the shootout. The final was 1-1, Paris Saint-Germain won 4-3 on penalties.
- The aggregate is not on a first leg's event. Work it out from the legs.
- Polymarket's price history endpoint is retired (HTTP 410), so there are no title prices for last season.
