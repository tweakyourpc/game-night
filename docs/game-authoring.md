# Game modules

Use an existing `src/games/<id>` module as the contract. There are fifteen games. The `reversi` module is the shortest complete example with a computer opponent.

`rules.js` registers `GN.games[id]` with `id`, `name`, `version`, `rulesVersion`, `players: {min,max}`, declarative `options`, `setup(ctx)`, `actors(state)`, `apply(state, playerId, action, ctx)`, `view(state, viewerId)` and `summary(state, players)`. Optional `query`, `assets`, and `anytime` are used by the current modules. `ctx` supplies player IDs, validated options, RNG and dictionary services. Return `{ok:false,error}` or `{ok:true,state,events,response?,result?}`; a result finishes the match. Result uses `winners`, optional `scores`, `adjustments` and `reason`. Rules must validate every move server-side and never call Google services directly.

`view(state, null)` is a public spectator snapshot written into replay events; never expose hidden hands, bags or future randomness. `actors` may retain the current player for extra turns, or list multiple players. Do not assume every game has scores.

`ui.js` registers `GNC.games[id]`. The actual browser contract is `mount(host, api)` returning `{update(match, context), destroy()}`; optional `preview(element)` draws the catalogue picture. The API provides `act`, `query`, `players`, `me`, `theme`, sound and accessible announcements. `update` receives the full public match including `view`, with reason initial/poll/mine/stale/replay; preserve unfinished input where compatible. The generic replay player mounts this same UI using spectator snapshots. It does not call the planned but unimplemented `replay.draw` interface.

Add `howto.html`, use configured public names in `src/config/names.js`, and declare supported options. The assembler includes modules automatically. Cover illegal/legal moves, hidden views, stale and duplicate actions, convergence, reconnect, end results and replay snapshots. Run `npm test`, build, then check the packaged browser at desktop and phone widths in both themes.

## Computer opponents

An optional `src/games/<id>/bot.js` registers `GN.bots[id] = { choose(state, player, ctx) }`, which returns an action the rules would accept from that player. `ctx.level` is `easy`, `normal` or `hard`. The platform then offers the game against the computer, seats up to `players.max - 1` of them and answers hint requests with the `hard` level. Set `hints: false` to leave hints out, and `force: {option: value}` to fix a table option for computer games.

Use only what the player could know: a bot receives the full state, so games with hidden cards or ships must look at the player's own view. `GN.search.best` (`src/platform/search.js`) is a time-limited alpha-beta search for two-player games. Apps Script is slower than a development machine, so always give it a node or time limit. Server files load in any order: look up `GN.<game>` inside functions, never while loading.

## Boards that answer at once

`api.act(action, {draft, hold})` shows `draft`, the view the move leads to, straight away (`update` reason `draft`), and the server's answer replaces it after at least `hold` milliseconds. A refused move returns the board to its last true position. Leave `draft` out when the result is hidden or random, as with dice and shots. Use `GNC.arriving(shown, match, info)` to decide whether to animate `view.last`.

A mounted game may also provide `hint(action)` to point at a suggested move, and `busy()` returning how many milliseconds its animation still needs, so that the computer's reply waits for it. A module may provide `describe(replay, event, who, nameOf)` to put its own events into words. `GNC.grid`, `GNC.plates`, `GNC.point` and `GNC.css` in `src/client/core.js` cover square boards, player plates, highlights and styles.
