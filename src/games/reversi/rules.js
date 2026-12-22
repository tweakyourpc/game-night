/**
 * Reversi for two players. Discs are dark on one side and light on the other.
 *
 *  - Dark moves first. A disc must trap at least one straight run of opposing discs
 *    (across, down or diagonally) between itself and another disc of yours; every
 *    trapped run turns over.
 *  - A player with no such move is skipped automatically. When neither can move the game
 *    ends and the most discs wins; equal counts draw.
 *
 * board is a string of size x size characters: '.', '0' (dark) or '1' (light).
 * players[0] is Dark.
 */
var GN = typeof GN !== 'undefined' ? GN : {};
GN.games = GN.games || {};

GN.reversi = (function () {
  var DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

  function start(n) {
    var a = [], h = n / 2;
    for (var i = 0; i < n * n; i++) a.push('.');
    a[(h - 1) * n + h - 1] = a[h * n + h] = '1';
    a[(h - 1) * n + h] = a[h * n + h - 1] = '0';
    return a.join('');
  }

  /** The cells that turn over if `seat` plays `cell`; [] means it is not a legal move. */
  function flips(board, n, seat, cell) {
    if (board[cell] !== '.') return [];
    var me = String(seat), them = String(1 - seat), r = Math.floor(cell / n), c = cell % n, out = [];
    for (var d = 0; d < 8; d++) {
      var run = [], rr = r + DIRS[d][0], cc = c + DIRS[d][1];
      while (rr >= 0 && cc >= 0 && rr < n && cc < n && board[rr * n + cc] === them) {
        run.push(rr * n + cc); rr += DIRS[d][0]; cc += DIRS[d][1];
      }
      if (run.length && rr >= 0 && cc >= 0 && rr < n && cc < n && board[rr * n + cc] === me) out = out.concat(run);
    }
    return out;
  }

  function legal(board, n, seat) {
    var out = [];
    for (var i = 0; i < n * n; i++) {
      var f = flips(board, n, seat, i);
      if (f.length) out.push({ cell: i, flips: f });
    }
    return out;
  }

  /** How many legal moves `seat` has (stop: 1 only answers "any?"). Builds no lists. */
  function options(board, n, seat, stop) {
    var me = seat ? '1' : '0', them = seat ? '0' : '1', found = 0;
    for (var i = 0; i < n * n; i++) {
      if (board[i] !== '.') continue;
      var r = (i / n) | 0, c = i % n;
      for (var d = 0; d < 8; d++) {
        var dr = DIRS[d][0], dc = DIRS[d][1], rr = r + dr, cc = c + dc, run = 0;
        while (rr >= 0 && cc >= 0 && rr < n && cc < n && board[rr * n + cc] === them) { run++; rr += dr; cc += dc; }
        if (run && rr >= 0 && cc >= 0 && rr < n && cc < n && board[rr * n + cc] === me) { found++; break; }
      }
      if (stop && found) return found;
    }
    return found;
  }

  function put(board, seat, cell, turned) {
    var a = board.split('');
    a[cell] = String(seat);
    turned.forEach(function (i) { a[i] = String(seat); });
    return a.join('');
  }

  function count(board, seat) { return board.split(String(seat)).length - 1; }

  function setup(players, dark, size) {
    var n = size === 'small' ? 6 : 8;
    return { players: dark === 1 ? [players[1], players[0]] : players.slice(), size: n, board: start(n), turn: 0,
      status: 'active', winner: null, last: null, plies: 0 };
  }

  function place(s, player, cell) {
    if (s.status !== 'active') return { ok: false, error: 'This game is over.' };
    if (s.players[s.turn] !== player) return { ok: false, error: "It's not your turn." };
    if (!Number.isInteger(cell) || cell < 0 || cell >= s.size * s.size) return { ok: false, error: 'Choose a square on the board.' };
    if (s.board[cell] !== '.') return { ok: false, error: 'There is already a disc there.' };
    var f = flips(s.board, s.size, s.turn, cell);
    if (!f.length) return { ok: false, error: 'A move must trap at least one of the other discs.' };
    s.board = put(s.board, s.turn, cell, f);
    s.plies++;
    s.last = { player: player, cell: cell, flips: f, skipped: null };
    var other = 1 - s.turn;
    if (legal(s.board, s.size, other).length) s.turn = other;
    else if (legal(s.board, s.size, s.turn).length) s.last.skipped = s.players[other];
    else {
      s.status = 'finished';
      var a = count(s.board, 0), b = count(s.board, 1);
      s.winner = a === b ? null : s.players[a > b ? 0 : 1];
    }
    return { ok: true };
  }

  return { start: start, flips: flips, legal: legal, options: options, put: put, count: count, setup: setup, place: place };
})();

GN.games.reversi = (function () {
  var R = GN.reversi;
  return {
    id: 'reversi', name: 'Reversi', version: '1.0.0', rulesVersion: 1, minutes: 20,
    description: 'Trap a line of discs between two of yours and they all turn to your side. The lead can change hands on the very last move.',
    players: { min: 2, max: 2 },
    options: [
      { id: 'size', label: 'Board', type: 'choice', default: 'full',
        choices: [{ value: 'full', label: 'Full: 8 × 8' }, { value: 'small', label: 'Quick: 6 × 6' }] },
      { id: 'dark', label: 'Who plays Dark (moves first)', type: 'choice', default: 'alternate',
        choices: [{ value: 'alternate', label: 'Take turns playing Dark' }, { value: 'seat', label: 'The first seat (usually the host)' },
          { value: 'random', label: 'Decided at random' }] },
    ],
    anytime: [],

    setup: function (ctx) { return R.setup(ctx.players, GN.util.firstSeat(ctx, ctx.options.dark), ctx.options.size); },
    actors: function (s) { return s.status === 'active' ? [s.players[s.turn]] : []; },

    apply: function (s, player, action) {
      if (action.type !== 'place') return { ok: false, error: 'Unknown move.' };
      var r = R.place(s, player, action.cell);
      if (!r.ok) return r;
      var events = [{ type: 'place', public: s.last }];
      var out = { ok: true, state: s, events: events, response: { flips: s.last.flips.length } };
      if (s.status === 'finished') {
        var scores = {};
        s.players.forEach(function (p, i) { scores[p] = R.count(s.board, i); });
        out.result = { status: 'finished', winners: s.winner ? [s.winner] : [], scores: scores, adjustments: [],
          reason: s.winner ? 'most discs' : 'equal discs' };
        events.push({ type: 'end', public: { winners: out.result.winners, scores: scores, reason: out.result.reason } });
      }
      return out;
    },

    view: function (s) {
      return { players: s.players, size: s.size, board: s.board, turn: s.turn, current: s.status === 'active' ? s.players[s.turn] : null,
        legal: s.status === 'active' ? R.legal(s.board, s.size, s.turn) : [], counts: [R.count(s.board, 0), R.count(s.board, 1)],
        last: s.last, status: s.status, winner: s.winner, moveCount: s.plies };
    },

    summary: function (s, players) {
      var name = function (id) { return (players.filter(function (p) { return p.id === id; })[0] || {}).name || '?'; };
      return name(s.players[0]) + ' ' + R.count(s.board, 0) + ' · ' + name(s.players[1]) + ' ' + R.count(s.board, 1) +
        (s.status === 'active' ? ' · ' + name(s.players[s.turn]) + ' to move' : '');
    },
  };
})();
