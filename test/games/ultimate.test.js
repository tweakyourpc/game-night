// Ultimate Tic-tac-toe, and both sizes through the platform.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { standardChecks } = require('../support/gamecheck.js');
require('../support/world.js');
const T = GN.tictactoe;

test('ultimate: a mark sends the other player to that board', () => {
  const s = T.setup(['a', 'b'], 0, 'ultimate');
  assert.equal(T.mark(s, 'a', 4, 0).ok, true);
  assert.equal(s.next, 4);
  assert.match(T.mark(s, 'b', 0, 0).error, /highlighted/);
  assert.equal(T.mark(s, 'b', 0, 4).ok, true);
  assert.equal(T.mark(s, 'a', 4).ok, false, 'a small board is required');
  assert.equal(T.mark(s, 'a', 4, 0).ok, false, 'occupied');
});

test('ultimate: a decided board frees the next move, and three boards win', () => {
  const s = T.setup(['a', 'b'], 0, 'ultimate');
  s.boards[2] = ['a', 'a', null, 'b', 'b', null, null, null, null];
  T.mark(s, 'a', 2, 2);
  assert.equal(s.big[2], 'a');
  assert.equal(s.next, -1);
  s.big = ['a', 'a', null, 'b', 'draw', null, null, null, null];
  s.boards[2] = ['a', 'a', null, 'b', 'b', null, null, null, null];
  s.turn = 0;
  T.mark(s, 'a', 2, 2);
  assert.deepEqual([s.status, s.winner, s.line], ['finished', 'a', [0, 1, 2]]);
});

test('ultimate: with no line, more boards wins; drawn boards never make a line', () => {
  const s = T.setup(['a', 'b'], 0, 'ultimate');
  s.big = ['draw', 'draw', 'draw', 'a', 'b', 'a', 'a', 'a', null];
  assert.equal(T.winner(s.big), null);
  s.boards[8] = ['a', 'b', 'a', 'a', 'b', 'b', 'b', 'a', null];
  T.mark(s, 'a', 8, 8);
  assert.deepEqual([s.status, s.winner, s.line], ['finished', 'a', null]);
});

for (const variant of ['classic', 'ultimate']) {
  const move = (v) => {
    if (variant === 'classic') return { type: 'mark', cell: v.board.indexOf(null) };
    const k = v.next >= 0 ? v.next : v.big.indexOf(null);
    return { type: 'mark', board: k, cell: v.boards[k].indexOf(null) };
  };
  standardChecks({
    game: 'tictactoe', options: { variant },
    legal: (w, id, token, view) => move(view),
    finish: (w, id) => {
      for (;;) {
        const m = w.call('match', w.tokens.Ann, id).match;
        if (m.status !== 'active') return;
        w.act(w.actor(id), id, move(m.view));
      }
    },
  });
}
