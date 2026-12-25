/** Standard pack. Ranks and suits are the same two-character codes as Crazy Eights. */
var GN = typeof GN !== 'undefined' ? GN : {};
GN.cards = {
  ranks: 'A23456789TJQK',
  deck: function () {
    var cards = [];
    'SHCD'.split('').forEach(function (s) {
      GN.cards.ranks.split('').forEach(function (r) { cards.push(r + s); });
    });
    return cards;
  },
  deal: function (ctx, size) {
    var stock = GN.util.shuffle(GN.cards.deck(), ctx.rng), hands = {};
    ctx.players.forEach(function (p) { hands[p] = stock.splice(0, size); });
    return { players: ctx.players.slice(), hands: hands, stock: stock, turn: GN.util.firstSeat(ctx, 'alternate'),
      status: 'active', plies: 0, last: null, winners: [] };
  },
  actors: function (s) { return s.status === 'active' ? [s.players[s.turn]] : []; },
  view: function (s) {
    var counts = {};
    s.players.forEach(function (p) { counts[p] = s.hands[p].length; });
    return { players: s.players, counts: counts, stock: s.stock.length, current: GN.cards.actors(s)[0] || null,
      status: s.status, last: s.last, winners: s.winners, moveCount: s.plies };
  },
  commit: function (s, last, scores, reason) {
    s.plies++;
    s.last = last;
    var out = { ok: true, state: s, events: [{ type: last.type, public: last }] };
    if (scores) {
      var best = Math.max.apply(null, s.players.map(function (p) { return scores[p]; }));
      s.status = 'finished';
      s.winners = s.players.filter(function (p) { return scores[p] === best; });
      out.result = { status: 'finished', winners: s.winners, scores: scores, adjustments: [], reason: reason };
    }
    return out;
  },
  summary: function (players, scores, unit) {
    return players.map(function (p) { return p.name + ' ' + scores[p.id]; }).join(' · ') + ' ' + unit;
  },
};
