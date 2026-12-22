/**
 * Sea Battle opponent. It aims from what a player could see: its own shots and the ships
 * already sunk. It never reads the hidden fleet.
 */
var GN = typeof GN !== 'undefined' ? GN : {};
GN.bots = GN.bots || {};

GN.bots.seabattle = {
  choose: function (state, me, ctx) {
    var B = GN.seabattle, N = B.N, rng = ctx.rng, level = GN.level(ctx.level);
    if (state.phase === 'place') return { type: 'place', ships: B.randomFleet(rng) };
    var foe = state.players.filter(function (p) { return p !== me; })[0];
    var seen = GN.games.seabattle.view(state, me).waters[foe];        // the public picture, nothing more
    var shots = seen.shots, gone = {}, left = B.FLEET.slice();
    seen.sunk.forEach(function (x) { left[x.i] = 0; B.cells(x.ship).forEach(function (k) { gone[k] = true; }); });
    left = left.filter(Boolean);
    var open = [], live = [];
    for (var i = 0; i < N * N; i++) { if (shots[i] === '.') open.push(i); else if (shots[i] === 'x' && !gone[i]) live.push(i); }
    var pick = function (list) { return { type: 'fire', cell: list[Math.floor(rng() * list.length)] }; };
    var beside = open.filter(function (k) {
      return live.some(function (h) { return (Math.abs(h - k) === N) || (Math.abs(h - k) === 1 && Math.floor(h / N) === Math.floor(k / N)); });
    });
    if (level === 'easy') return pick(beside.length && rng() < 0.75 ? beside : open);
    if (level === 'normal' && !live.length) return pick(open.filter(function (k) { return (Math.floor(k / N) + k) % 2 === 0; }).concat(open.length < 20 ? open : []));

    // how many ways the remaining ships could lie across each open square
    var heat = {};
    left.forEach(function (n) {
      for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) [false, true].forEach(function (v) {
        if (v ? r + n > N : c + n > N) return;
        var own = B.cells({ r: r, c: c, n: n, v: v }), hits = 0;
        if (own.some(function (k) { return shots[k] === 'o' || gone[k]; })) return;
        own.forEach(function (k) { if (shots[k] === 'x') hits++; });
        if (live.length && !hits) return;
        own.forEach(function (k) { if (shots[k] === '.') heat[k] = (heat[k] || 0) + Math.pow(12, hits); });
      });
    });
    var top = Math.max.apply(null, open.map(function (k) { return heat[k] || 0; }));
    return pick(open.filter(function (k) { return (heat[k] || 0) === top; }));
  },
};
