/**
 * Chess opponent: piece values and good squares, a few moves deep, with captures always
 * followed to their end so it does not stop half-way through an exchange. The search
 * allows moves into check and treats taking a king as the refutation, which is much
 * cheaper than proving every move legal.
 */
var GN = typeof GN !== 'undefined' ? GN : {};
GN.bots = GN.bots || {};

GN.bots.chess = (function () {
  var VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
  var STOP = { stop: true };

  /** How good square i (from White's side) is for a piece, by simple geometry. */
  function placed(kind, r, c, ending) {
    var mid = 3.5 - Math.max(Math.abs(3.5 - r), Math.abs(3.5 - c));       // 0 at the rim, 3 in the centre
    switch (kind) {
      case 'p': return r === 6 ? (c === 3 || c === 4 ? -18 : 4) : (6 - r) * (ending ? 14 : 5) + (c === 3 || c === 4 ? 16 : c === 2 || c === 5 ? 6 : 0);
      case 'n': return mid * 14 - 22 - (r === 7 ? 8 : 0);
      case 'b': return mid * 7 - (r === 7 ? 12 : 0);
      case 'r': return (r === 1 ? 20 : 0) + (r === 7 && (c === 3 || c === 4) ? 8 : 0);
      case 'q': return mid * 2 - (r < 5 && !ending ? 6 : 0);
      default: return ending ? mid * 12 : (r === 7 ? (c === 6 || c === 2 ? 34 : c === 1 || c === 7 ? 22 : 0) : -30 * (7 - r));
    }
  }

  /** Material and placement, from the side to move. */
  function evaluate(p) {
    var v = 0, heavy = 0, i, x;
    for (i = 0; i < 64; i++) { x = p.b[i]; if (x !== '.' && 'qrnbQRNB'.indexOf(x) >= 0) heavy += VALUE[x.toLowerCase()]; }
    for (i = 0; i < 64; i++) {
      x = p.b[i];
      if (x === '.') continue;
      var k = x.toLowerCase(), white = x !== k, r = i >> 3;
      var worth = (k === 'k' ? 0 : VALUE[k]) + placed(k, white ? r : 7 - r, i & 7, heavy < 2700);
      v += white ? worth : -worth;
    }
    return p.t ? -v : v;
  }

  return {
    choose: function (state, me, ctx) {
      var C = GN.chess, rng = ctx.rng, p = C.posOf(state);
      var l = { easy: { depth: 1, slack: 70, blunder: 0.12, quiet: 1 }, normal: { depth: 2, slack: 14, quiet: 4 }, hard: { depth: 5, slack: 0, quiet: 6 } }[GN.level(ctx.level)];
      var nodes = 0, until = Date.now() + 1800, MAX = 60000;

      function gain(q, m) {
        var t = q.b[m[1]];
        return (t === '.' ? 0 : 10 * VALUE[t.toLowerCase()] - VALUE[q.b[m[0]].toLowerCase()] / 10) + (m[2] ? VALUE[m[2]] : 0);
      }
      function sorted(q, list) {
        return list.map(function (m) { return { m: m, g: gain(q, m) }; }).sort(function (a, b) { return b.g - a.g; }).map(function (x) { return x.m; });
      }
      function count() { if (++nodes > MAX || (nodes % 256 === 0 && Date.now() > until)) throw STOP; }

      function settle(q, a, b, left) {
        count();
        var still = evaluate(q);
        if (still >= b || !left) return still;
        if (still > a) a = still;
        var list = sorted(q, C.pseudo(q, true));
        for (var i = 0; i < list.length; i++) {
          if (q.b[list[i][1]].toLowerCase() === 'k') return VALUE.k;
          var v = -settle(C.make(q, list[i]), -b, -a, left - 1);
          if (v >= b) return v;
          if (v > a) a = v;
        }
        return a;
      }

      function value(q, depth, a, b, ply) {
        count();
        if (depth <= 0) return settle(q, a, b, l.quiet);
        var list = sorted(q, C.pseudo(q)), top = -Infinity;
        for (var i = 0; i < list.length; i++) {
          if (q.b[list[i][1]].toLowerCase() === 'k') return VALUE.k;
          var v = -value(C.make(q, list[i]), depth - 1, -b, -a, ply + 1);
          if (v > top) top = v;
          if (v > a) a = v;
          if (a >= b) break;
        }
        if (top <= -VALUE.k) return C.inCheck(q) ? -VALUE.k + 100 + ply : 0;       // mated, or stalemate
        return top;
      }

      var ranked = GN.util.shuffle(C.legal(p), rng).map(function (m) { return { m: m, v: 0 }; });
      var act = function (m) { return m[2] ? { type: 'move', from: m[0], to: m[1], promo: m[2] } : { type: 'move', from: m[0], to: m[1] }; };
      if (ranked.length === 1) return act(ranked[0].m);
      if (l.blunder && rng() < l.blunder) return act(ranked[0].m);
      for (var d = 0; d < l.depth; d++) {
        var pass = [], top = -Infinity;
        try {
          for (var i = 0; i < ranked.length; i++) {
            var next = C.make(p, ranked[i].m), v = -value(next, d, -Infinity, l.slack ? Infinity : -top, 1);
            if (state.seen[C.key(next)] >= 2) v = 0;                                  // this would complete a repetition
            pass.push({ m: ranked[i].m, v: v });
            if (v > top) top = v;
          }
        } catch (e) { if (e !== STOP) throw e; break; }
        ranked = pass.sort(function (x, y) { return y.v - x.v; });
        if (ranked[0].v > VALUE.k / 2) break;
      }
      var near = ranked.filter(function (x) { return x.v >= ranked[0].v - l.slack; });
      return act(near[l.slack ? Math.floor(rng() * near.length) : 0].m);
    },
  };
})();
