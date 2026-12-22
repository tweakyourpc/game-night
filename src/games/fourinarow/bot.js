/** Four in a Row opponent: looks ahead, counting the open lines of four on the grid. */
var GN = typeof GN !== 'undefined' ? GN : {};
GN.bots = GN.bots || {};

GN.bots.fourinarow = (function () {
  var ROWS = 6, COLS = 7, ORDER = [3, 2, 4, 1, 5, 0, 6], WINDOWS = [];
  for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) {
    [[0, 1], [1, 0], [1, 1], [1, -1]].forEach(function (d) {
      var er = r + 3 * d[0], ec = c + 3 * d[1];
      if (er >= ROWS || ec >= COLS || ec < 0) return;
      WINDOWS.push([0, 1, 2, 3].map(function (k) { return (r + k * d[0]) * COLS + c + k * d[1]; }));
    });
  }
  var WEIGHT = [0, 1, 6, 30, 100000];

  function score(s) {
    var v = 0;
    for (var i = 0; i < WINDOWS.length; i++) {
      var w = WINDOWS[i], a = 0, b = 0;
      for (var k = 0; k < 4; k++) { var x = s.g[w[k]]; if (x === 1) a++; else if (x === 2) b++; }
      if (a && !b) { if (a === 4) return 100000; v += WEIGHT[a]; } else if (b && !a) { if (b === 4) return -100000; v -= WEIGHT[b]; }
    }
    for (var row = 0; row < ROWS; row++) { var m = s.g[row * COLS + 3]; if (m) v += m === 1 ? 3 : -3; }
    return v;
  }

  return {
    choose: function (state, me, ctx) {
      var g = [];
      state.rows.forEach(function (row) { row.forEach(function (x) { g.push(!x ? 0 : x === me ? 1 : 2); }); });
      var land = function (s, col) { for (var r = ROWS - 1; r >= 0; r--) if (!s.g[r * COLS + col]) return r * COLS + col; return -1; };
      var spec = {
        state: { g: g, t: 1, left: g.filter(function (x) { return !x; }).length, won: false },
        moves: function (s) { return ORDER.filter(function (col) { return !s.g[col]; }); },
        play: function (s, col) {
          var n = { g: s.g.slice(), t: 3 - s.t, left: s.left - 1, won: false }, at = land(s, col);
          n.g[at] = s.t;
          n.won = WINDOWS.some(function (w) { return w.indexOf(at) >= 0 && w.every(function (i) { return n.g[i] === s.t; }); });
          return n;
        },
        mine: function (s) { return s.t === 1; },
        over: function (s) { return s.won || !s.left; },
        score: function (s) { return s.won ? (s.t === 1 ? -100000 : 100000) : s.left ? score(s) : 0; },
      };
      var l = { easy: { depth: 1, slack: 12, blunder: 0.12 }, normal: { depth: 3, slack: 2 }, hard: { depth: 9, nodes: 40000 } }[GN.level(ctx.level)];
      l.rng = ctx.rng;
      return { type: 'drop', col: GN.search.best(spec, l) };
    },
  };
})();
