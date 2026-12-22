/** Tic-tac-toe opponent: perfect on the classic board at Hard, a look-ahead on Ultimate. */
var GN = typeof GN !== 'undefined' ? GN : {};
GN.bots = GN.bots || {};

GN.bots.tictactoe = (function () {
  var WORTH = [3, 2, 3, 2, 4, 2, 3, 2, 3];          // corners and centre make more lines

  function lines(board, me, unit) {
    var total = 0;
    GN.tictactoe.LINES.forEach(function (l) {
      var mine = 0, theirs = 0;
      l.forEach(function (i) { if (board[i] === me) mine++; else if (board[i]) theirs++; });
      if (mine && !theirs) total += unit * (mine === 2 ? 5 : 1);
      if (theirs && !mine) total -= unit * (theirs === 2 ? 5 : 1);
    });
    return total;
  }

  /** A copy of only what the search changes (the move list would grow without use). */
  function light(s) {
    return { players: s.players, variant: s.variant, board: s.board && s.board.slice(), turn: s.turn, status: s.status, winner: s.winner, line: s.line, moves: [],
      boards: s.boards && s.boards.map(function (b) { return b.slice(); }), big: s.big && s.big.slice(), next: s.next };
  }

  return {
    choose: function (state, me, ctx) {
      var ultimate = state.variant === 'ultimate';
      var spec = {
        state: light(state),
        moves: function (s) {
          var out = [];
          if (!ultimate) { s.board.forEach(function (x, i) { if (!x) out.push([i]); }); }
          else s.boards.forEach(function (b, k) {
            if (s.big[k] || (s.next >= 0 && s.next !== k)) return;
            b.forEach(function (x, i) { if (!x) out.push([i, k]); });
          });
          return out.sort(function (a, b) { return WORTH[b[0]] - WORTH[a[0]]; });
        },
        play: function (s, m) { var n = light(s); GN.tictactoe.mark(n, n.players[n.turn], m[0], m[1]); return n; },
        mine: function (s) { return s.players[s.turn] === me; },
        over: function (s) { return s.status !== 'active'; },
        score: function (s) {
          if (s.status !== 'active') return s.winner === me ? 100000 : s.winner ? -100000 : 0;
          if (!ultimate) return lines(s.board, me, 1);
          var v = lines(s.big, me, 60);
          s.big.forEach(function (o, k) {
            if (o) v += o === me ? 40 * WORTH[k] : o === 'draw' ? 0 : -40 * WORTH[k];
            else v += lines(s.boards[k], me, 2);
          });
          if (s.next < 0) v += (s.players[s.turn] === me ? 1 : -1) * 15;
          return v;
        },
      };
      var limits = ultimate ? { easy: { depth: 1, slack: 30 }, normal: { depth: 3 }, hard: { depth: 7, nodes: 30000 } }
        : { easy: { depth: 1, blunder: 0.35 }, normal: { depth: 2, blunder: 0.12 }, hard: { depth: 9 } };
      var l = limits[GN.level(ctx.level)];
      l.rng = ctx.rng;
      var m = GN.search.best(spec, l);
      return ultimate ? { type: 'mark', cell: m[0], board: m[1] } : { type: 'mark', cell: m[0] };
    },
  };
})();
