/**
 * Crazy Eights for 2 to 4 players, one 52-card deck.
 *
 *  - Seven cards each for two players, five each for three or four. One card is turned up
 *    to start the pile (an eight goes back in the deck).
 *  - Play a card matching the top card's suit or rank. Eights go on anything, and whoever
 *    plays one names the suit to follow.
 *  - Instead of playing you may draw one card. If anything in your hand then fits you may
 *    play it or pass; if nothing fits the turn moves on by itself.
 *  - First to empty their hand wins, and scores the cards left in the others' hands:
 *    eights 50, face cards 10, aces 1, the rest their number.
 *  - Option "action cards" (on by default): a two makes the next player draw two and lose
 *    their turn, a queen skips them, an ace reverses direction (with two players it skips).
 *  - When the deck runs out the pile is reshuffled under its top card. If there is nothing
 *    left to draw and everyone passes in a row, the lowest hand wins.
 *
 * Cards are two characters, rank then suit: 'AS', '9H', 'TD'. Hands and the deck order
 * are hidden; a view holds the viewer's own hand and everyone's card counts.
 */
var GN = typeof GN !== 'undefined' ? GN : {};
GN.games = GN.games || {};

GN.eights = (function () {
  var RANKS = 'A23456789TJQK', SUITS = 'SHCD';

  function deck() {
    var d = [];
    SUITS.split('').forEach(function (s) { RANKS.split('').forEach(function (r) { d.push(r + s); }); });
    return d;
  }
  function points(card) { var r = card[0]; return r === '8' ? 50 : r === 'A' ? 1 : 'TJQK'.indexOf(r) >= 0 ? 10 : Number(r); }
  function total(hand) { return hand.reduce(function (a, c) { return a + points(c); }, 0); }
  function top(s) { return s.pile[s.pile.length - 1]; }
  function fits(s, card) { return card[0] === '8' || card[1] === s.suit || card[0] === top(s)[0]; }

  function setup(players, rng, first, actions) {
    var d = GN.util.shuffle(deck(), rng), n = players.length === 2 ? 7 : 5;
    var s = { players: players.slice(), hands: {}, stock: d, pile: [], suit: '', turn: first || 0, dir: 1, drew: false, idle: 0,
      actions: actions !== false, status: 'active', winners: [], blocked: false, last: null, plies: 0 };
    players.forEach(function (p) { s.hands[p] = d.splice(0, n); });
    var up = 0;
    while (d[up][0] === '8') up++;
    s.pile = d.splice(up, 1);
    s.suit = s.pile[0][1];
    return s;
  }

  function step(s, by) { var n = s.players.length; s.turn = (((s.turn + s.dir * by) % n) + n) % n; s.drew = false; }

  /** Take up to n cards from the deck, turning the pile over when it runs out. */
  function take(s, player, n, rng) {
    var got = [];
    for (var i = 0; i < n; i++) {
      if (!s.stock.length && s.pile.length > 1) s.stock = GN.util.shuffle(s.pile.splice(0, s.pile.length - 1), rng);
      if (!s.stock.length) break;
      got.push(s.stock.pop());
    }
    s.hands[player] = s.hands[player].concat(got);
    return got;
  }

  function finish(s, winners, blocked) { s.status = 'finished'; s.winners = winners; s.blocked = !!blocked; }

  function turnError(s, player) {
    if (s.status !== 'active') return { ok: false, error: 'This game is over.' };
    return s.players[s.turn] !== player ? { ok: false, error: "It's not your turn." } : null;
  }

  function play(s, player, card, suit, rng) {
    var bad = turnError(s, player);
    if (bad) return bad;
    var hand = s.hands[player], at = hand.indexOf(card);
    if (typeof card !== 'string' || at < 0) return { ok: false, error: 'Choose a card from your hand.' };
    if (!fits(s, card)) return { ok: false, error: 'That card matches neither the suit nor the rank.' };
    var wild = card[0] === '8';
    if (wild && (typeof suit !== 'string' || suit.length !== 1 || SUITS.indexOf(suit) < 0)) return { ok: false, error: 'Name a suit for the eight.' };
    hand.splice(at, 1);
    s.pile.push(card);
    s.suit = wild ? suit : card[1];
    s.idle = 0;
    s.plies++;
    var n = s.players.length, last = { type: 'play', player: player, card: card, suit: s.suit, effect: null, target: null, drawn: 0, left: hand.length };
    s.last = last;
    if (!hand.length) { finish(s, [player]); return { ok: true }; }
    var rank = s.actions ? card[0] : '';
    if (rank === 'A' && n > 2) { s.dir = -s.dir; last.effect = 'reverse'; step(s, 1); }
    else if (rank === '2' || rank === 'Q' || rank === 'A') {
      var next = s.players[(((s.turn + s.dir) % n) + n) % n];
      last.effect = rank === '2' ? 'draw2' : 'skip';
      last.target = next;
      if (rank === '2') last.drawn = take(s, next, 2, rng).length;
      step(s, 2);
    } else step(s, 1);
    return { ok: true };
  }

  function draw(s, player, rng) {
    var bad = turnError(s, player);
    if (bad) return bad;
    if (s.drew) return { ok: false, error: 'You have already drawn: play a card or pass.' };
    var got = take(s, player, 1, rng);
    s.plies++;
    s.last = { type: 'draw', player: player, drawn: got.length, passed: false, left: s.hands[player].length };
    if (got.length) s.idle = 0;
    s.drew = true;
    if (!s.hands[player].some(function (c) { return fits(s, c); })) { s.last.passed = true; pass(s, player, true); }
    return { ok: true, card: got[0] || null };
  }

  function pass(s, player, quiet) {
    var bad = turnError(s, player);
    if (bad) return bad;
    if (!s.drew) return { ok: false, error: 'Draw a card before passing.' };
    if (!quiet) { s.plies++; s.last = { type: 'pass', player: player, left: s.hands[player].length }; }
    if (!s.stock.length && s.pile.length < 2) s.idle++;
    if (s.idle >= s.players.length) {
      var low = Math.min.apply(null, s.players.map(function (p) { return total(s.hands[p]); }));
      finish(s, s.players.filter(function (p) { return total(s.hands[p]) === low; }), true);
    } else step(s, 1);
    return { ok: true };
  }

  return { deck: deck, points: points, total: total, top: top, fits: fits, setup: setup, play: play, draw: draw, pass: pass, SUITS: SUITS };
})();

GN.games.eights = (function () {
  var E = GN.eights;
  return {
    id: 'eights', name: 'Crazy Eights', version: '1.0.0', rulesVersion: 1, minutes: 10,
    description: 'Match the suit or the rank and be first to empty your hand. Eights are wild; twos, queens and aces cause trouble.',
    players: { min: 2, max: 4 },
    options: [
      { id: 'actions', label: 'Action cards', type: 'boolean', default: true, help: 'Two: draw two and miss a turn. Queen: skip. Ace: reverse.' },
      { id: 'first', label: 'Who goes first', type: 'choice', default: 'alternate',
        choices: [{ value: 'alternate', label: 'Take turns going first' }, { value: 'random', label: 'Decided at random' }] },
    ],
    anytime: [],

    setup: function (ctx) { return E.setup(ctx.players, ctx.rng, GN.util.firstSeat(ctx, ctx.options.first), ctx.options.actions); },
    actors: function (s) { return s.status === 'active' ? [s.players[s.turn]] : []; },

    apply: function (s, player, action, ctx) {
      var r;
      if (action.type === 'play') r = E.play(s, player, action.card, action.suit, ctx.rng);
      else if (action.type === 'draw') r = E.draw(s, player, ctx.rng);
      else if (action.type === 'pass') r = E.pass(s, player);
      else return { ok: false, error: 'Unknown move.' };
      if (!r.ok) return r;
      var events = [{ type: action.type, public: s.last }];
      var out = { ok: true, state: s, events: events, response: { card: r.card || null, passed: !!s.last.passed } };   // the card goes to its owner only
      if (s.status === 'finished') {
        var scores = {}, all = s.players.reduce(function (a, p) { return a + E.total(s.hands[p]); }, 0);
        s.players.forEach(function (p) { scores[p] = s.winners.indexOf(p) >= 0 ? all - s.winners.length * E.total(s.hands[p]) : 0; });
        out.result = { status: 'finished', winners: s.winners.slice(), scores: scores, adjustments: [],
          reason: s.blocked ? 'nobody could play; lowest hand' : 'first to empty their hand' };
        events.push({ type: 'end', public: { winners: out.result.winners, scores: scores, reason: out.result.reason } });
      }
      return out;
    },

    view: function (s, viewer) {
      var counts = {}, own = viewer && s.hands[viewer];
      s.players.forEach(function (p) { counts[p] = s.hands[p].length; });
      return { players: s.players, counts: counts, top: E.top(s), under: s.pile.slice(-4, -1), suit: s.suit, stock: s.stock.length, pile: s.pile.length,
        turn: s.turn, dir: s.dir, drew: s.drew, actions: s.actions, current: s.status === 'active' ? s.players[s.turn] : null,
        hand: own ? { cards: own, playable: s.status === 'active' && s.players[s.turn] === viewer ? own.filter(function (c) { return E.fits(s, c); }) : [] } : null,
        hands: s.status === 'finished' ? s.hands : null, last: s.last, status: s.status, winners: s.winners, moveCount: s.plies };
    },

    summary: function (s, players) {
      return players.map(function (p) { return p.name + ' ' + s.hands[p.id].length; }).join(' · ') + (s.status === 'active' ? ' cards' : ' cards left');
    },
  };
})();
