/**
 * Dots and Boxes opponent.
 *   easy    closes a box when it sees one, otherwise draws anywhere
 *   normal  also avoids drawing the third side of a box while it can
 *   hard    gives away the shortest chain when it must give one, and plays the last
 *           lines out exactly
 */
var GN = typeof GN !== 'undefined' ? GN : {};
GN.bots = GN.bots || {};

GN.bots.dots = (function () {
  /** The grid as numbers: edges 0..n-1 and, per box, its four edges. */
  function graph(s) {
    var R = s.rows, C = s.cols, edges = [], boxes = [], at = {}, drawn = [];
    for (var r = 0; r <= R; r++) for (var c = 0; c < C; c++) { at['h' + r + ',' + c] = edges.length; edges.push({ o: 'h', r: r, c: c }); drawn.push(!!s.h[r][c]); }
    for (r = 0; r < R; r++) for (c = 0; c <= C; c++) { at['v' + r + ',' + c] = edges.length; edges.push({ o: 'v', r: r, c: c }); drawn.push(!!s.v[r][c]); }
    var touching = edges.map(function () { return []; });
    for (r = 0; r < R; r++) for (c = 0; c < C; c++) {
      var b = [at['h' + r + ',' + c], at['h' + (r + 1) + ',' + c], at['v' + r + ',' + c], at['v' + r + ',' + (c + 1)]];
      b.forEach(function (e) { touching[e].push(boxes.length); });
      boxes.push(b);
    }
    return { edges: edges, boxes: boxes, touching: touching, drawn: drawn };
  }

  function choose(state, me, ctx) {
    var g = graph(state), level = GN.level(ctx.level), rng = ctx.rng;
    var sides = function (drawn, b) { return g.boxes[b].filter(function (e) { return drawn[e]; }).length; };
    var closes = function (drawn, e) { return g.touching[e].filter(function (b) { return sides(drawn, b) === 3; }).length; };
    var gives = function (drawn, e) { return g.touching[e].some(function (b) { return sides(drawn, b) === 2; }); };
    /** Boxes the other side could sweep up right after this line. */
    var handout = function (drawn, e) {
      var d = drawn.slice(), n = 0, again = true;
      d[e] = true;
      while (again) {
        again = false;
        for (var b = 0; b < g.boxes.length; b++) if (sides(d, b) === 3) {
          var gap = g.boxes[b].filter(function (x) { return !d[x]; })[0];
          n += closes(d, gap); d[gap] = true; again = true;
        }
      }
      return n;
    };
    var pick = function (list) { return list[Math.floor(rng() * list.length)]; };
    var open = [];
    g.drawn.forEach(function (x, i) { if (!x) open.push(i); });

    if (level === 'hard' && open.length <= 12) {
      var exact = GN.search.best({
        state: { d: g.drawn, mine: true, lead: 0, left: open.length },
        moves: function (s) {
          var out = [];
          s.d.forEach(function (x, i) { if (!x) out.push(i); });
          return out.sort(function (a, b) { return closes(s.d, b) - closes(s.d, a); });
        },
        play: function (s, e) {
          var got = closes(s.d, e), d = s.d.slice();
          d[e] = true;
          return { d: d, mine: got ? s.mine : !s.mine, lead: s.lead + (s.mine ? got : -got), left: s.left - 1 };
        },
        mine: function (s) { return s.mine; },
        over: function (s) { return !s.left; },
        score: function (s) { return s.lead * 100; },
      }, { depth: 12, nodes: 40000, rng: rng });
      return g.edges[exact];
    }
    var scoring = open.filter(function (e) { return closes(g.drawn, e); });
    if (scoring.length && !(level === 'easy' && rng() < 0.2)) return g.edges[pick(scoring)];
    if (level === 'easy') return g.edges[pick(open)];
    var safe = open.filter(function (e) { return !gives(g.drawn, e); });
    if (safe.length) return g.edges[pick(safe)];
    if (level === 'normal') return g.edges[pick(open)];
    var least = open.map(function (e) { return { e: e, n: handout(g.drawn, e) }; }).sort(function (a, b) { return a.n - b.n; });
    return g.edges[least[0].e];
  }

  return { choose: function (state, me, ctx) { return { type: 'line', edge: choose(state, me, ctx) }; } };
})();
