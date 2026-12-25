/**
 * Mancala (the Kalah game) for two players. Each player owns the six pits on their side
 * and the store to their right.
 *
 *  - On your turn pick up every stone from one of your pits and sow them one at a time
 *    anticlockwise: into your pits, your store, then the other side's pits. The other
 *    player's store is skipped.
 *  - Last stone in your own store: take another turn.
 *  - Last stone in an empty pit on your side, with stones opposite: that stone and all
 *    the opposite ones go to your store.
 *  - When one side has no stones left the game ends; the other side's stones go to their
 *    owner's store. Most stones wins.
 *
 * pits holds 14 counts: 0-5 seat 0's pits, 6 its store, 7-12 seat 1's pits, 13 its store.
 */
var GN = typeof GN !== 'undefined' ? GN : {};
GN.games = GN.games || {};

GN.mancala = (function () {
  function side(seat) { return seat * 7; }
  function store(seat) { return seat * 7 + 6; }
  function sum(p, seat) { var t = 0; for (var i = 0; i < 6; i++) t += p[side(seat) + i]; return t; }

  /** Sow one pit (0-5) on a copy. Returns {pits, path, capture, again, swept, over}. */
  function sow(pits, seat, pit) {
    var p = pits.slice(), at = side(seat) + pit, hand = p[at], path = [], capture = null, swept = [];
    p[at] = 0;
    while (hand > 0) {
      at = (at + 1) % 14;
      if (at === store(1 - seat)) continue;
      p[at]++; hand--; path.push(at);
    }
    var again = at === store(seat);
    if (!again && at >= side(seat) && at < side(seat) + 6 && p[at] === 1 && p[12 - at] > 0) {
      capture = { from: at, opposite: 12 - at, stones: p[12 - at] + 1 };
      p[store(seat)] += capture.stones;
      p[at] = 0; p[12 - at] = 0;
    }
    var over = !sum(p, 0) || !sum(p, 1);
    if (over) [0, 1].forEach(function (o) {
      for (var i = side(o); i < side(o) + 6; i++) if (p[i]) { swept.push([i, p[i]]); p[store(o)] += p[i]; p[i] = 0; }
    });
    return { pits: p, path: path, capture: capture, again: again && !over, swept: swept, over: over };
  }

  function setup(players, first, stones) {
    var p = [];
    for (var i = 0; i < 14; i++) p.push(i === 6 || i === 13 ? 0 : stones);
    return { players: players.slice(), pits: p, turn: first || 0, status: 'active', winner: null, last: null, plies: 0 };
  }

  function play(s, player, pit) {
    if (s.status !== 'active') return { ok: false, error: 'This game is over.' };
    if (s.players[s.turn] !== player) return { ok: false, error: "It's not your turn." };
    if (!Number.isInteger(pit) || pit < 0 || pit > 5) return { ok: false, error: 'Choose one of your six pits.' };
    if (!s.pits[side(s.turn) + pit]) return { ok: false, error: 'That pit is empty.' };
    var r = sow(s.pits, s.turn, pit);
    s.last = { player: player, seat: s.turn, pit: pit, stones: s.pits[side(s.turn) + pit], path: r.path, capture: r.capture, again: r.again, swept: r.swept };
    s.pits = r.pits;
    s.plies++;
    if (r.over) {
      s.status = 'finished';
      s.winner = r.pits[6] === r.pits[13] ? null : s.players[r.pits[6] > r.pits[13] ? 0 : 1];
    } else if (!r.again) s.turn = 1 - s.turn;
    return { ok: true };
  }

  return { side: side, store: store, sum: sum, sow: sow, setup: setup, play: play };
})();

GN.games.mancala = (function () {
  var M = GN.mancala;
  return {
    id: 'mancala', name: 'Mancala', version: '1.0.0', rulesVersion: 1, minutes: 10,
    description: 'Scoop up a pit of stones and sow them around the board. Finish in your store to go again, or in an empty pit to capture.',
    players: { min: 2, max: 2 },
    options: [
      { id: 'stones', label: 'Stones in each pit', type: 'choice', default: 4,
        choices: [{ value: 3, label: '3: a quicker game' }, { value: 4, label: '4: the usual game' }, { value: 5, label: '5: longer, bigger sweeps' }] },
      { id: 'first', label: 'Who goes first', type: 'choice', default: 'alternate',
        choices: [{ value: 'alternate', label: 'Take turns going first' }, { value: 'seat', label: 'The first seat (usually the host)' },
          { value: 'random', label: 'Decided at random' }] },
    ],
    anytime: [],

    setup: function (ctx) { return M.setup(ctx.players, GN.util.firstSeat(ctx, ctx.options.first), ctx.options.stones || 4); },
    actors: function (s) { return s.status === 'active' ? [s.players[s.turn]] : []; },

    apply: function (s, player, action) {
      if (action.type !== 'sow') return { ok: false, error: 'Unknown move.' };
      var r = M.play(s, player, action.pit);
      if (!r.ok) return r;
      if (['only', 'random', 'best', 'close'].indexOf(action.reason) >= 0 && Number.isInteger(action.depth) && action.depth >= 0 && action.depth <= 10) {
        s.last.reason = action.reason;
        s.last.depth = action.depth;
      }
      var events = [{ type: 'sow', public: s.last }];
      var out = { ok: true, state: s, events: events, response: { again: s.last.again } };
      if (s.status === 'finished') {
        var scores = {};
        s.players.forEach(function (p, i) { scores[p] = s.pits[M.store(i)]; });
        out.result = { status: 'finished', winners: s.winner ? [s.winner] : [], scores: scores, adjustments: [],
          reason: s.winner ? 'most stones' : 'equal stones' };
        events.push({ type: 'end', public: { winners: out.result.winners, scores: scores, reason: out.result.reason } });
      }
      return out;
    },

    view: function (s) {
      return { players: s.players, pits: s.pits, turn: s.turn, current: s.status === 'active' ? s.players[s.turn] : null,
        last: s.last, status: s.status, winner: s.winner, moveCount: s.plies };
    },

    summary: function (s, players) {
      var name = function (id) { return (players.filter(function (p) { return p.id === id; })[0] || {}).name || '?'; };
      return name(s.players[0]) + ' ' + s.pits[6] + ' · ' + name(s.players[1]) + ' ' + s.pits[13] +
        (s.status === 'active' ? ' · ' + name(s.players[s.turn]) + ' to sow' : '');
    },
  };
})();
