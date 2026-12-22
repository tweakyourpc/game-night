/** Checkers opponent: material, advancement and a guarded back row, a few moves deep. */
var GN = typeof GN !== 'undefined' ? GN : {};
GN.bots = GN.bots || {};

GN.bots.checkers = (function () {
  return {
    choose: function (state, me, ctx) {
      var K = GN.checkers, seat = state.players.indexOf(me);
      /** Rows are copied and pieces shared: a crowned piece is replaced, never changed. */
      var after = function (s, m) {
        var o = s.turn, rows = s.rows.map(function (row) { return row.slice(); }), p = rows[m.from[0]][m.from[1]];
        var crowned = !p.k && m.to[0] === (o ? 7 : 0);
        rows[m.from[0]][m.from[1]] = null;
        rows[m.to[0]][m.to[1]] = crowned ? { o: o, k: true } : p;
        if (m.capture) rows[m.capture[0]][m.capture[1]] = null;
        var more = m.capture && !crowned && K.jumpsFrom(rows, m.to[0], m.to[1]).length;
        return { rows: rows, turn: more ? o : 1 - o, continuing: more ? m.to : null, list: null };
      };
      var moves = function (s) { return s.list || (s.list = K.legal(s, s.turn)); };
      var spec = {
        state: { rows: state.rows, turn: state.turn, continuing: state.continuing, list: null },
        moves: moves,
        play: after,
        mine: function (s) { return s.turn === seat; },
        over: function (s) { return !moves(s).length; },            // no pieces or no move: that side has lost
        score: function (s) {
          if (!moves(s).length) return s.turn === seat ? -100000 : 100000;
          var v = 0;
          for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
            var p = s.rows[r][c];
            if (!p) continue;
            var up = p.o === 0 ? 7 - r : r;                       // rows advanced
            var worth = p.k ? 175 + (c > 0 && c < 7 && r > 0 && r < 7 ? 8 : 0) : 100 + up * 3 + (up === 0 ? 10 : 0) + (c > 1 && c < 6 ? 3 : 0);
            v += p.o === seat ? worth : -worth;
          }
          return v;
        },
      };
      var l = { easy: { depth: 1, slack: 25, blunder: 0.1 }, normal: { depth: 4, slack: 3, nodes: 12000 }, hard: { depth: 8, nodes: 25000 } }[GN.level(ctx.level)];
      l.rng = ctx.rng;
      var m = GN.search.best(spec, l);
      return { type: 'move', from: m.from, to: m.to };
    },
  };
})();
