'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { standardChecks } = require('../support/gamecheck.js');
require('../support/world.js');
const R = GN.reversi;

test('reversi: Dark opens with four moves and a trapped disc turns over', () => {
  const s = R.setup(['a', 'b'], 0);
  assert.deepEqual(R.legal(s.board, 8, 0).map((m) => m.cell), [19, 26, 37, 44]);
  assert.equal(R.place(s, 'b', 19).ok, false);
  assert.match(R.place(s, 'a', 0).error, /trap/);
  assert.equal(R.place(s, 'a', 19).ok, true);
  assert.deepEqual([R.count(s.board, 0), R.count(s.board, 1)], [4, 1]);
  assert.deepEqual(s.last.flips, [27]);
  assert.equal(R.options(s.board, 8, 1), R.legal(s.board, 8, 1).length);
  assert.equal(s.turn, 1);
});

test('reversi: runs turn in every direction, and never wrap round an edge', () => {
  const b = '.'.repeat(64).split('');
  [[27, '1'], [26, '0'], [20, '1'], [13, '0'], [36, '1'], [44, '0']].forEach(([i, x]) => { b[i] = x; });
  assert.deepEqual(R.flips(b.join(''), 8, 0, 28).sort((x, y) => x - y), [27, 36]);
  const edge = '.'.repeat(64).split('');
  edge[7] = '1'; edge[8] = '0';
  assert.deepEqual(R.flips(edge.join(''), 8, 0, 6), []);
});

test('reversi: a player who cannot move is skipped; no moves at all ends it', () => {
  const t = R.setup(['a', 'b'], 0, 'small');
  t.board = '.10...' + '.'.repeat(30);
  assert.equal(R.place(t, 'a', 0).ok, true);
  assert.deepEqual([t.status, t.winner], ['finished', 'a']);
  const u = R.setup(['a', 'b'], 0, 'small');
  u.board = '.10...' + '.'.repeat(24) + '01....';
  assert.equal(R.place(u, 'a', 0).ok, true);
  assert.equal(u.last.skipped, 'b');
  assert.equal(u.turn, 0, 'Dark goes again');
});

standardChecks({
  game: 'reversi', options: { size: 'small' },
  legal: (w, id, token, view) => ({ type: 'place', cell: view.legal[0].cell }),
  finish: (w, id) => {
    for (;;) {
      const m = w.call('match', w.tokens.Ann, id).match;
      if (m.status !== 'active') return;
      const r = w.act(w.actor(id), id, { type: 'place', cell: m.view.legal[0].cell });
      if (!r.ok) throw Error(r.error);
    }
  },
});
