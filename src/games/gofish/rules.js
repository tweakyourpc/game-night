var GN = typeof GN !== 'undefined' ? GN : {};
GN.games = GN.games || {};

GN.games.gofish = (function () {
  function ofRank(hand, rank) { return hand.filter(function (c) { return c[0] === rank; }); }
  function collect(s, p) {
    var hand = s.hands[p], added = [];
    GN.cards.ranks.split('').forEach(function (r) {
      if (ofRank(hand, r).length !== 4) return;
      s.books[p].push(r);
      added.push(r);
      hand = hand.filter(function (c) { return c[0] !== r; });
    });
    if (!hand.length && s.stock.length) hand.push(s.stock.pop());
    s.hands[p] = hand;
    return added;
  }

  function setup(ctx) {
    var s = GN.cards.deal(ctx, ctx.players.length === 2 ? 7 : 5);
    s.books = {};
    s.players.forEach(function (p) { s.books[p] = []; collect(s, p); });
    return s;
  }
  function scores(s) {
    var out = {};
    s.players.forEach(function (p) { out[p] = s.books[p].length; });
    return out;
  }

  function apply(s, player, a) {
    if (s.status !== 'active' || GN.cards.actors(s)[0] !== player) return { ok: false, error: 'Wait for your turn.' };
    if (a.type !== 'ask' || s.players.indexOf(a.target) < 0 || player === a.target || !s.hands[a.target].length)
      return { ok: false, error: 'Choose another player who has cards.' };
    var hand = s.hands[player];
    if (!ofRank(hand, a.rank).length) return { ok: false, error: 'Ask for a rank you hold.' };
    var found = ofRank(s.hands[a.target], a.rank), drawn = null;
    if (found.length) {
      s.hands[a.target] = s.hands[a.target].filter(function (c) { return c[0] !== a.rank; });
      hand.push.apply(hand, found);
    } else if (s.stock.length) {
      drawn = s.stock.pop();
      hand.push(drawn);
    }
    var books = collect(s, player);
    collect(s, a.target);
    var last = { type: 'ask', player: player, target: a.target, rank: a.rank, received: found.length,
      fished: !!drawn, lucky: !!drawn && drawn[0] === a.rank, books: books };
    var done = s.players.every(function (p) { return !s.hands[p].length; });
    if (!done && (!s.hands[player].length || (!found.length && !last.lucky))) {
      do { s.turn = (s.turn + 1) % s.players.length; } while (!s.hands[s.players[s.turn]].length);
    }
    return GN.cards.commit(s, last, done ? scores(s) : null, 'most books of four');
  }

  return {
    id: 'gofish', name: 'Go Fish', version: '1.0.0', rulesVersion: 1, minutes: 15,
    description: 'Ask a player for a rank you hold. Collect all four suits to make a book and try to finish with the most books.',
    players: { min: 2, max: 4 }, options: [],
    setup: setup, actors: function (s) { return GN.cards.actors(s); }, apply: apply,
    view: function (s, viewer) {
      return Object.assign(GN.cards.view(s), { hand: s.hands[viewer] || null, books: s.books });
    },
    summary: function (s, players) { return GN.cards.summary(players, scores(s), 'books'); },
  };
})();
