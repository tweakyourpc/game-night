'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { standardChecks } = require('../support/gamecheck.js');
require('../support/world.js');
const M = GN.mancala;
const total = (p) => p.reduce((a, b) => a + b, 0);

test('mancala: sowing, and another turn for ending in your store', () => {
  const s = M.setup(['a', 'b'], 0, 4);
  assert.equal(M.play(s, 'b', 0).ok, false);
  assert.equal(M.play(s, 'a', 2).ok, true);
  assert.deepEqual(s.pits, [4, 4, 0, 5, 5, 5, 1, 4, 4, 4, 4, 4, 4, 0]);
  assert.equal(s.last.again, true);
  assert.equal(s.turn, 0);
  assert.match(M.play(s, 'a', 2).error, /empty/);
  M.play(s, 'a', 5);
  assert.equal(s.turn, 1);
  assert.equal(total(s.pits), 48);
});

test("mancala: a long sowing skips the other player's store", () => {
  const p = [0, 0, 0, 0, 0, 9, 0, 1, 1, 1, 1, 1, 1, 5];
  const r = M.sow(p, 0, 5);
  assert.equal(r.pits[13], 5, 'their store is untouched');
  assert.deepEqual(r.path, [6, 7, 8, 9, 10, 11, 12, 0, 1]);
});

test('mancala: ending in an empty pit of your own captures what is opposite', () => {
  const r = M.sow([1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 6, 0, 0], 0, 0);
  assert.deepEqual(r.capture, { from: 1, opposite: 11, stones: 7 });
  assert.equal(r.pits[6], 7);
  const none = M.sow([1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0], 0, 0);
  assert.equal(none.capture, null, 'nothing opposite, nothing taken');
  const theirs = M.sow([0, 0, 0, 0, 0, 2, 0, 0, 1, 0, 0, 0, 0, 0], 0, 5);
  assert.equal(theirs.capture, null, "only on the player's own side");
});

test('mancala: an empty side ends the game and the rest goes to its owner', () => {
  const s = M.setup(['a', 'b'], 0, 4);
  s.pits = [0, 0, 0, 0, 0, 1, 20, 2, 0, 3, 0, 0, 0, 22];
  M.play(s, 'a', 5);
  assert.deepEqual([s.status, s.winner, s.pits[6], s.pits[13]], ['finished', 'b', 21, 27]);
  assert.deepEqual(s.last.swept, [[7, 2], [9, 3]]);
});

const first = (view) => { for (let i = 0; i < 6; i++) if (view.pits[view.turn * 7 + i]) return { type: 'sow', pit: i }; };
standardChecks({
  game: 'mancala', options: { stones: 3 },
  legal: (w, id, token, view) => first(view),
  finish: (w, id) => {
    for (;;) {
      const m = w.call('match', w.tokens.Ann, id).match;
      if (m.status !== 'active') return;
      w.act(w.actor(id), id, first(m.view));
    }
  },
});

test('mancala: sole legal pit zero, deliberate search and random Easy choices explain their origin', () => {
  const s = M.setup(['a', 'b'], 0, 4);
  const choose = (level, roll) => GN.bots.mancala.choose(s, 'a', { level, rng: () => roll });
  assert.equal(choose('easy', 0.1).reason, 'random');
  assert.equal(choose('normal', 0.5).depth, 3);
  s.pits = [1, 0, 0, 0, 0, 0, 19, 4, 1, 2, 1, 0, 0, 20];
  const action = choose('hard', 0.5);
  assert.equal(action.pit, 0);
  assert.equal(GN.games.mancala.apply(s, 'a', action).ok, true);
  assert.equal(s.last.reason, 'only');
});
