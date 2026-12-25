var GN = typeof GN !== 'undefined' ? GN : {};
GN.games = GN.games || {};

GN.games.war = (function () {
  var ranks = '23456789TJQKA';
  function setup(ctx) {
    var s = GN.cards.deal(ctx, 26);
    s.battles = 0;
    s.limit = ctx.options.limit || 30;
    s.first = s.turn;
    s.up = null;
    return s;
  }

  function apply(s, player, action, ctx) {
    if (GN.cards.actors(s)[0] !== player || s.status !== 'active') return { ok: false, error: 'Wait for your flip.' };
    if (action.type !== 'flip') return { ok: false, error: 'Flip your top card.' };
    var hands = s.players.map(function (p) { return s.hands[p]; });
    var card = hands[s.turn].shift();
    if (!s.up) {
      s.up = card;
      s.turn = 1 - s.turn;
      return GN.cards.commit(s, { type: 'flip', player: player, card: card });
    }
    var pair = s.first === 0 ? [s.up, card] : [card, s.up];
    var pot = pair.slice(), reveals = [pair], winner = null;
    s.up = null;
    while (pair[0][0] === pair[1][0]) {
      if (!hands[0].length || !hands[1].length) {
        if (hands[0].length || hands[1].length) winner = hands[0].length ? 0 : 1;
        break;
      }
      // A short pile saves its last card for the face-up comparison.
      pair = hands.map(function (h) {
        pot.push.apply(pot, h.splice(0, Math.min(3, h.length - 1)));
        return h.shift();
      });
      pot.push.apply(pot, pair);
      reveals.push(pair);
    }
    if (pair[0][0] !== pair[1][0]) winner = ranks.indexOf(pair[0][0]) > ranks.indexOf(pair[1][0]) ? 0 : 1;
    if (winner === null) s.tiedPot = pot;
    else hands[winner].push.apply(hands[winner], GN.util.shuffle(pot, ctx.rng));
    s.turn = s.first;
    s.battles++;
    var empty = !hands[0].length || !hands[1].length;
    var last = { type: 'battle', player: player, reveals: reveals, won: pot.length, winner: winner === null ? null : s.players[winner] };
    return GN.cards.commit(s, last, empty || s.battles >= s.limit ? GN.cards.view(s).counts : null,
      winner === null ? 'both piles ran out in a war' : empty ? 'won every card' : 'most cards after ' + s.limit + ' battles');
  }

  return {
    id: 'war', name: 'War', version: '1.0.0', rulesVersion: 1, minutes: 10,
    description: 'Flip a card each. High card takes the pile. A tie starts a war with more cards at stake.',
    players: { min: 2, max: 2 },
    options: [{ id: 'limit', label: 'Battle limit', type: 'choice', default: 30, choices: [
      { value: 30, label: '30 battles' }, { value: 100, label: '100 battles' }, { value: 500, label: 'Up to 500 battles' },
    ] }],
    setup: setup, actors: function (s) { return GN.cards.actors(s); }, apply: apply,
    view: function (s) { return Object.assign(GN.cards.view(s), { first: s.first, up: s.up, battles: s.battles, limit: s.limit }); },
    summary: function (s, players) { return GN.cards.summary(players, GN.cards.view(s).counts, 'cards'); },
  };
})();
