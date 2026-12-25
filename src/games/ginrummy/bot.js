var GN = typeof GN !== 'undefined' ? GN : {};
GN.bots = GN.bots || {};
GN.bots.ginrummy = {
  choose: function (state, me, ctx) {
    var v = GN.games.ginrummy.view(state, me), level = GN.level(ctx.level);
    if (v.phase === 'between') return { type: 'deal' };
    var hand = v.hand, G = GN.gin;
    if (v.phase !== 'discard') {
      if (v.phase === 'stock') return { type: 'draw', from: 'stock' };
      var possible = G.choices(hand.cards.concat(v.top), v.top);
      var gain = hand.layout.deadwood - Math.min.apply(null, Object.values(possible));
      if (gain > 0 && (level !== 'easy' || ctx.rng() < 0.5)) return { type: 'draw', from: 'pile' };
      return v.phase === 'draw' ? { type: 'draw', from: 'stock' } : { type: 'pass' };
    }
    var d = hand.discards, cards = Object.keys(d);
    function potential(c) {
      return hand.cards.filter(function (x) {
        return x !== c && (x[0] === c[0] || (x[1] === c[1] && Math.abs(GN.cards.ranks.indexOf(c[0]) - GN.cards.ranks.indexOf(x[0])) <= 2));
      }).length;
    }
    cards.sort(function (a, b) { return d[a] - d[b] || (level === 'hard' ? potential(a) - potential(b) : 0); });
    var card = level === 'easy' && d[cards[0]] > 10 ? cards[Math.floor(ctx.rng() * 3)] : cards[0];
    return { type: 'discard', card: card, knock: d[card] <= 10 };
  },
};
