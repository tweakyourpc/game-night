# Changes

## Unreleased

## 0.2.0 — 2026-12-26

Fifteen games (up from five), computer opponents for every game except Fleetwood, four themes, spoken Mancala coaching, and a rebuilt lobby. No schema change from 0.1.0 (still schema version 1), so a 0.1.0 installation upgrades in place; Google deployment acceptance remains pending, so this is still a locally verified release candidate, not production-ready.

- Refresh the GitHub hero and README alt text for fifteen games, computer opponents and the current lobby; regenerate the hero from the current game previews.
- Add Gin Rummy, Go Fish and War with computer opponents, multiplayer tables, replays and printable rules.
- Add a per-player Mancala novice mode with numbered pits, recent move explanations and optional speech. Fix the computer’s move when only the first pit is playable.

- Add Fleetwood, a private-fleet ocean search game on the classic 10×10 grid with five ships.
- Allow admins to delete non-playing tables from the lobby while keeping completed match history.
- Add five games: Chess (full rules, promotion choice, threefold repetition and fifty-move draws), Reversi, Mancala, Sea Battle and Crazy Eights.
- Add Ultimate Tic-tac-toe as a table option.
- Add computer opponents at three levels for every game except Fleetwood, one to three of them where a game seats more than two, and a Hint button on your own turn. Computer tables may now change game and level.
- Show your own move at once and confirm it with the server; a refused move goes back where it was.
- Rebuild the lobby around choosing a game, fold table settings away during play, and end games with a result card and one-tap Play again.
- Redraw the boards: falling discs behind a real grid, drag and drop for Chess and Checkers, drawn X and O, lines in player colors, a Fivefold scorecard that fits one screen.
- Add the Card Room and Midnight Arcade themes. Add arrow-key movement on the square boards, and keep Tab inside open dialogs.
- Tables can take turns at who goes first; this is the new default for Four in a Row, Checkers and Tic-tac-toe.
- Added Tic-tac-toe, including server rules, SVG-friendly browser UI, help text, and tests.
- Add Play vs Computer for a private, dictionary-checked Wordwright match with a human first move.
- Add a bounded Wordwright computer search, server-authorized and idempotent bot turns, automatic turn requests after refresh, and computer names in tables, scores and replays.
- Keep computer seats separate from members and sessions.
- Fix Wordwright showing "The board changed, so your tiles went back to your rack" after your own successful play: the new board can arrive before the play's response.
- Add focused bot tests and a packaged browser check for desktop, phone and reconnect behavior. A cold turn benchmark on a real Apps Script test deployment remains a release gate.

## 0.1.0

Initial local installation kit: five games, shared themes, tables, replay/export, browser-only setup and optional development tools. Includes script-bound copy protection, stale-response guards, scoped upload cleanup and content-based release checks. Google deployment acceptance remains pending.
