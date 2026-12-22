/**
 * Crazy Eights opponent. It reads its own hand and everyone's card counts, never another
 * hand or the deck.
 */
var GN = typeof GN !== 'undefined' ? GN : {};
GN.bots = GN.bots || {};

GN.bots.eights = {
  choose: function (state, me, ctx) {
    var E = GN.eights, v = GN.games.eights.view(state, me), level = GN.level(ctx.level), hand = v.hand.cards;
    var able = v.hand.playable;
    var held = function (suit, without) { return hand.filter(function (c) { return c[1] === suit && c[0] !== '8' && c !== without; }).length; };
    var suitFor = function (card) {
      return E.SUITS.split('').sort(function (a, b) { return held(b, card) - held(a, card); })[0];
    };
    var play = function (card) { return card[0] === '8' ? { type: 'play', card: card, suit: suitFor(card) } : { type: 'play', card: card }; };
    if (!able.length) return { type: v.drew ? 'pass' : 'draw' };
    if (level === 'easy') return play(able[Math.floor(ctx.rng() * able.length)]);
    var n = v.players.length, next = v.players[(((v.turn + v.dir) % n) + n) % n], danger = v.counts[next] <= 2;
    var worth = function (c) {
      if (c[0] === '8') return hand.length <= 2 ? 40 : -20;                         // keep wild cards for a tight spot
      var x = held(c[1], c) * 3;                                                      // stay in a suit we can follow
      if (level === 'hard') {
        x += E.points(c) * 0.4;                                                       // shed what would cost most
        if (v.actions && '2QA'.indexOf(c[0]) >= 0) x += danger ? 30 : -3;           // save trouble for whoever is about to win
      }
      return x;
    };
    return play(able.slice().sort(function (a, b) { return worth(b) - worth(a); })[0]);
  },
};
