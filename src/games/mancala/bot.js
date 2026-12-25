/** Mancala opponent: looks ahead on the store lead, following extra turns through. */
var GN = typeof GN !== 'undefined' ? GN : {};
GN.bots = GN.bots || {};

GN.bots.mancala = {
  choose: function (state, me, ctx) {
    var M = GN.mancala, seat = state.players.indexOf(me);
    var spec = {
      state: { p: state.pits, t: seat, over: false },
      moves: function (s) {
        var out = [];
        for (var i = 5; i >= 0; i--) if (s.p[M.side(s.t) + i]) out.push(i);
        return out.sort(function (a, b) { return (s.p[M.side(s.t) + b] === 6 - b) - (s.p[M.side(s.t) + a] === 6 - a); });
      },
      play: function (s, pit) { var r = M.sow(s.p, s.t, pit); return { p: r.pits, t: r.again ? s.t : 1 - s.t, over: r.over }; },
      mine: function (s) { return s.t === seat; },
      over: function (s) { return s.over; },
      score: function (s) {
        var lead = s.p[M.store(seat)] - s.p[M.store(1 - seat)];
        if (s.over) return lead ? (lead > 0 ? 100000 : -100000) + lead : 0;
        return lead * 10 + (M.sum(s.p, seat) - M.sum(s.p, 1 - seat));
      },
    };
    var l = { easy: { depth: 1, slack: 15, blunder: 0.2 }, normal: { depth: 3, slack: 2 }, hard: { depth: 10, nodes: 40000 } }[GN.level(ctx.level)];
    l.rng = ctx.rng;
    var action = { type: 'sow' };
    l.report = function (reason, depth) { action.reason = reason; action.depth = depth; };
    action.pit = GN.search.best(spec, l);
    return action;
  },
};
