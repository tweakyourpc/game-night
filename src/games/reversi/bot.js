/** Reversi opponent: corners and choice of moves first, discs only at the end. */
var GN = typeof GN !== 'undefined' ? GN : {};
GN.bots = GN.bots || {};

GN.bots.reversi = {
  choose: function (state, me, ctx) {
    var R = GN.reversi, n = state.size, seat = state.players.indexOf(me), last = n - 1;
    /** Corners are safe for good; the squares beside an empty corner hand it over. */
    var worth = function (board, i) {
      var r = Math.floor(i / n), c = i % n;
      var er = Math.min(r, last - r), ec = Math.min(c, last - c);
      if (!er && !ec) return 120;
      if (er <= 1 && ec <= 1) return board[(r < n / 2 ? 0 : last) * n + (c < n / 2 ? 0 : last)] === '.' ? (er && ec ? -45 : -20) : 5;
      return !er || !ec ? 9 : 0;
    };
    var spec = {
      state: { b: state.board, t: seat, done: false },
      moves: function (s) {
        return R.legal(s.b, n, s.t).sort(function (x, y) { return worth(s.b, y.cell) - worth(s.b, x.cell); });
      },
      play: function (s, m) {
        var b = R.put(s.b, s.t, m.cell, m.flips), o = 1 - s.t;
        if (R.options(b, n, o, 1)) return { b: b, t: o, done: false };
        return R.options(b, n, s.t, 1) ? { b: b, t: s.t, done: false } : { b: b, t: o, done: true };
      },
      mine: function (s) { return s.t === seat; },
      over: function (s) { return s.done; },
      score: function (s) {
        var lead = R.count(s.b, seat) - R.count(s.b, 1 - seat);
        if (s.done) return lead > 0 ? 100000 + lead : lead < 0 ? -100000 + lead : 0;
        var v = 0, empty = 0;
        for (var i = 0; i < s.b.length; i++) {
          if (s.b[i] === '.') empty++;
          else v += (s.b[i] === String(seat) ? 1 : -1) * worth(s.b, i);
        }
        v += 6 * (R.options(s.b, n, seat) - R.options(s.b, n, 1 - seat));
        return v + (empty < 12 ? lead * 3 : -lead);
      },
    };
    var l = { easy: { depth: 1, slack: 60, blunder: 0.15 }, normal: { depth: 2, slack: 6 }, hard: { depth: 6, nodes: 9000 } }[GN.level(ctx.level)];
    l.rng = ctx.rng;
    return { type: 'place', cell: GN.search.best(spec, l).cell };
  },
};
