/**
 * Tic-tac-toe, in two sizes.
 *
 *  classic   One 3 x 3 board: three in a row wins.
 *  ultimate  Nine small boards arranged as one big one. The square you mark sends your
 *            opponent to the small board in the same position. Win a small board to claim
 *            that square of the big board; three claimed boards in a row win. Sent to a
 *            board that is already decided, a player may choose any undecided board.
 *            If nobody lines up three boards, whoever claimed more boards wins.
 *
 * Classic keeps its marks in board[cell]; ultimate in boards[small][cell], with big[small]
 * null | player id | 'draw' and next = the board that must be played (-1 = any).
 */
var GN = typeof GN !== 'undefined' ? GN : {};
GN.games = GN.games || {};

GN.tictactoe = (function () {
  var LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];

  function winner(board) {
    for (var i = 0; i < LINES.length; i++) {
      var line = LINES[i], who = board[line[0]];
      if (who && who !== 'draw' && who === board[line[1]] && who === board[line[2]]) return line;
    }
    return null;
  }
  function nine(make) { var a = []; for (var i = 0; i < 9; i++) a.push(make ? make() : null); return a; }
  function full(board) { return board.every(function (x) { return x; }); }

  function setup(players, first, variant) {
    var s = { players: players.slice(), variant: variant === 'ultimate' ? 'ultimate' : 'classic', board: nine(), turn: first || 0,
      status: 'active', winner: null, line: null, moves: [] };
    if (s.variant === 'ultimate') { s.boards = nine(nine); s.big = nine(); s.next = -1; }
    return s;
  }

  function markClassic(s, player, cell) {
    if (s.board[cell]) return { ok: false, error: 'That square is already occupied.' };
    s.board[cell] = player;
    s.moves.push({ player: player, cell: cell });
    s.line = winner(s.board);
    if (s.line) { s.status = 'finished'; s.winner = player; }
    else if (full(s.board)) s.status = 'finished';
    return { ok: true };
  }

  function markUltimate(s, player, cell, small) {
    if (!Number.isInteger(small) || small < 0 || small > 8) return { ok: false, error: 'Choose one of the nine small boards.' };
    if (s.big[small]) return { ok: false, error: 'That board is already decided.' };
    if (s.next >= 0 && s.next !== small) return { ok: false, error: 'Play in the highlighted board.' };
    if (s.boards[small][cell]) return { ok: false, error: 'That square is already occupied.' };
    s.boards[small][cell] = player;
    var claimed = null;
    if (winner(s.boards[small])) claimed = player; else if (full(s.boards[small])) claimed = 'draw';
    if (claimed) s.big[small] = claimed;
    s.moves.push({ player: player, cell: cell, board: small, claimed: claimed });
    s.line = winner(s.big);
    s.next = s.big[cell] ? -1 : cell;
    if (s.line) { s.status = 'finished'; s.winner = player; }
    else if (full(s.big)) {
      s.status = 'finished';
      var n = s.players.map(function (p) { return s.big.filter(function (x) { return x === p; }).length; });
      s.winner = n[0] === n[1] ? null : s.players[n[0] > n[1] ? 0 : 1];
    }
    return { ok: true };
  }

  function mark(s, player, cell, small) {
    if (s.status !== 'active') return { ok: false, error: 'This game is over.' };
    if (s.players[s.turn] !== player) return { ok: false, error: "It's not your turn." };
    if (!Number.isInteger(cell) || cell < 0 || cell > 8) return { ok: false, error: 'Choose one of the nine squares.' };
    var r = s.variant === 'ultimate' ? markUltimate(s, player, cell, small) : markClassic(s, player, cell);
    if (r.ok && s.status === 'active') s.turn = 1 - s.turn;
    return r;
  }

  return { LINES: LINES, winner: winner, setup: setup, mark: mark };
})();

GN.games.tictactoe = {
  id: 'tictactoe', name: 'Tic-tac-toe', version: '1.1.0', rulesVersion: 2, minutes: 5,
  description: 'Three in a row on one board, or play Ultimate: nine boards at once, where every move decides where your opponent plays next.',
  players: { min: 2, max: 2 },
  options: [
    { id: 'variant', label: 'Board', type: 'choice', default: 'classic',
      choices: [{ value: 'classic', label: 'Classic: one board' }, { value: 'ultimate', label: 'Ultimate: nine boards in one' }] },
    { id: 'first', label: 'Who goes first', type: 'choice', default: 'alternate',
      choices: [{ value: 'alternate', label: 'Take turns going first' }, { value: 'seat', label: 'The first seat (usually the host)' },
        { value: 'random', label: 'Decided at random' }] }],
  anytime: [],
  setup: function (ctx) { return GN.tictactoe.setup(ctx.players, GN.util.firstSeat(ctx, ctx.options.first), ctx.options.variant); },
  actors: function (s) { return s.status === 'active' ? [s.players[s.turn]] : []; },
  apply: function (s, player, action) {
    if (!action || action.type !== 'mark') return { ok: false, error: 'Choose a square.' };
    var r = GN.tictactoe.mark(s, player, action.cell, action.board);
    if (!r.ok) return r;
    var last = s.moves[s.moves.length - 1];
    var events = [{ type: 'mark', public: last }];
    var out = { ok: true, state: s, events: events, response: { cell: last.cell } };
    if (s.status === 'finished') {
      var what = s.variant === 'ultimate' ? (s.line ? 'three boards in a row' : s.winner ? 'more boards claimed' : 'boards claimed are level') :
        s.winner ? 'three in a row' : 'the board is full: a draw';
      out.result = { status: 'finished', winners: s.winner ? [s.winner] : [], scores: null, adjustments: [], reason: what, line: s.line };
      events.push({ type: 'end', public: { winners: out.result.winners, line: s.line, reason: what } });
    }
    return out;
  },
  view: function (s) {
    var v = { players: s.players, variant: s.variant || 'classic', board: s.board, turn: s.turn, current: s.status === 'active' ? s.players[s.turn] : null,
      status: s.status, winner: s.winner, line: s.line, last: s.moves[s.moves.length - 1] || null, moveCount: s.moves.length };
    if (s.variant === 'ultimate') { v.boards = s.boards; v.big = s.big; v.next = s.next; }
    return v;
  },
  summary: function (s, players) {
    var name = function (id) { return (players.filter(function (p) { return p.id === id; })[0] || {}).name || '?'; };
    if (s.status === 'finished') return s.winner ? name(s.winner) + ' won' : 'Draw';
    return s.moves.length + (s.moves.length === 1 ? ' move' : ' moves') + ' played · ' + name(s.players[s.turn]) + ' to move';
  },
};
