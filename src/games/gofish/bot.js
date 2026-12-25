var GN = typeof GN !== 'undefined' ? GN : {};
GN.bots = GN.bots || {};
GN.bots.gofish = {
  choose: function (state, me, ctx) {
    var v = GN.games.gofish.view(state, me), level = GN.level(ctx.level);
    var targets = v.players.filter(function (p) { return p !== me && v.counts[p]; });
    var ranks = v.hand.map(function (c) { return c[0]; });
    var pick = function (list) { return list[Math.floor(ctx.rng() * list.length)]; };
    var last = v.last;
    if (level === 'hard' && last && targets.indexOf(last.player) >= 0 && ranks.indexOf(last.rank) >= 0)
      return { type: 'ask', target: last.player, rank: last.rank };
    var target = pick(targets), rank = pick(ranks);
    if (level !== 'easy' && ctx.rng() < 0.7) {
      var count = function (r) { return ranks.filter(function (n) { return n === r; }).length; };
      rank = ranks.slice().sort(function (a, b) { return count(b) - count(a); })[0];
      if (level === 'hard') target = targets.sort(function (a, b) { return v.counts[b] - v.counts[a]; })[0];
    }
    return { type: 'ask', target: target, rank: rank };
  },
};
