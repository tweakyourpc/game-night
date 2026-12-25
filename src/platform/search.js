/**
 * Look-ahead for computer opponents: minimax with alpha-beta pruning and iterative
 * deepening, capped by positions and by time so a turn always fits inside an Apps
 * Script request. Works for games where a player may move twice running (multi-jumps,
 * extra turns), because each position says whose move it is.
 *
 * spec = {
 *   state,                 a light position made by the game's bot.js
 *   moves(s) -> [move],    legal moves, best guesses first
 *   play(s, move) -> s2,   a NEW position
 *   mine(s) -> bool,       is it the computer's move in s?
 *   over(s) -> bool,
 *   score(s) -> number     from the computer's point of view; a win is about +/-100000
 * }
 * limits = { depth, nodes, ms, slack, blunder, rng }
 *   slack: any move within this many points of the best may be chosen (gentler play)
 *   blunder: chance of picking any legal move at all
 */
var GN = typeof GN !== 'undefined' ? GN : {};
GN.bots = GN.bots || {};

GN.search = (function () {
  var STOP = { stop: true };

  function best(spec, limits) {
    var rng = limits.rng || Math.random;
    var root = spec.moves(spec.state);
    function choice(move, reason, depth) {
      if (limits.report) limits.report(reason, depth);
      return move;
    }
    if (root.length < 2) return choice(root.length ? root[0] : null, 'only', 0);
    if (limits.blunder && rng() < limits.blunder) return choice(root[Math.floor(rng() * root.length)], 'random', 0);
    root = GN.util.shuffle(root.slice(), rng);             // equal moves are not always the same move
    var maxNodes = limits.nodes || 20000, until = Date.now() + (limits.ms || 1500), nodes = 0;

    function value(s, depth, a, b) {
      nodes++;
      if (nodes > maxNodes || (nodes % 128 === 0 && Date.now() > until)) throw STOP;
      if (spec.over(s)) { var end = spec.score(s); return end > 0 ? end + depth : end < 0 ? end - depth : 0; }
      if (depth <= 0) return spec.score(s);
      var list = spec.moves(s), max = spec.mine(s), out = max ? -Infinity : Infinity;
      if (!list.length) return spec.score(s);
      for (var i = 0; i < list.length; i++) {
        var v = value(spec.play(s, list[i]), depth - 1, a, b);
        if (max) { if (v > out) out = v; if (v > a) a = v; } else { if (v < out) out = v; if (v < b) b = v; }
        if (a >= b) break;
      }
      return out;
    }

    var depth = 0, ranked = root.map(function (m) { return { move: m, v: 0 }; });
    for (var d = 0; d < (limits.depth || 1); d++) {
      var pass = [], top = -Infinity;
      try {
        for (var i = 0; i < ranked.length; i++) {
          // with slack every move needs its true value; without it only the best does
          var v = value(spec.play(spec.state, ranked[i].move), d, limits.slack ? -Infinity : top, Infinity);
          pass.push({ move: ranked[i].move, v: v });
          if (v > top) top = v;
        }
      } catch (e) {
        if (e !== STOP) throw e;
        break;                                             // keep the last finished depth
      }
      depth = d + 1;
      ranked = pass.sort(function (x, y) { return y.v - x.v; });
      if (ranked[0].v > 90000) break;                      // a forced win needs no deeper look
    }
    if (limits.slack) {
      var near = ranked.filter(function (r) { return r.v >= ranked[0].v - limits.slack; });
      var selected = near[Math.floor(rng() * near.length)];
      return choice(selected.move, selected.v === ranked[0].v ? 'best' : 'close', depth);
    }
    return choice(ranked[0].move, 'best', depth);
  }

  return { best: best };
})();

/** The levels a person can choose. A bot reads ctx.level; anything unknown is 'normal'. */
GN.LEVELS = [{ id: 'easy', name: 'Easy' }, { id: 'normal', name: 'Medium' }, { id: 'hard', name: 'Hard' }];
GN.level = function (v) { return GN.LEVELS.some(function (l) { return l.id === v; }) ? v : 'normal'; };
