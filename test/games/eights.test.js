'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { standardChecks } = require('../support/gamecheck.js');
require('../support/world.js');
const E = GN.eights;

/** A game with chosen hands. The deck's next card is the last of `stock`. */
function deal(hands, top, stock = [], actions = true) {
  const ids = Object.keys(hands);
  const s = E.setup(ids, Math.random, 0, actions);
  Object.assign(s, { hands: GN.util.clone(hands), pile: [top], suit: top[1], stock });
  return s;
}

test('eights: the deal is a full deck and never starts on an eight', () => {
  for (let i = 0; i < 100; i++) {
    for (const ids of [['a', 'b'], ['a', 'b', 'c', 'd']]) {
      const s = E.setup(ids, Math.random, 0, true);
      const all = s.stock.concat(s.pile, ...ids.map((p) => s.hands[p]));
      assert.equal(new Set(all).size, 52);
      assert.notEqual(s.pile[0][0], '8');
      assert.equal(s.hands.a.length, ids.length === 2 ? 7 : 5);
    }
  }
});

test('eights: match the suit or the rank; an eight goes on anything and names a suit', () => {
  const s = deal({ a: ['5H', '9S', '3D', '8C', 'KD'], b: ['4H', '6H'] }, '9D', ['2C', '3C']);
  assert.match(E.play(s, 'a', '5H').error, /neither/);
  assert.match(E.play(s, 'a', 'AS').error, /from your hand/);
  assert.match(E.play(s, 'a', '8C').error, /Name a suit/);
  assert.equal(E.play(s, 'a', '8C', 'H').ok, true);
  assert.equal(s.suit, 'H');
  assert.equal(s.turn, 1);
});

test('eights: draw once, then play, pass, or be passed automatically', () => {
  let s = deal({ a: ['5H'], b: ['4H'] }, '9D', ['2C', 'KD']);
  assert.match(E.pass(s, 'a').error, /Draw/);
  assert.equal(E.draw(s, 'a', Math.random).card, 'KD');
  assert.equal(s.turn, 0, 'the king fits, so the turn stays');
  assert.equal(E.draw(s, 'a', Math.random).ok, false);
  assert.equal(E.pass(s, 'a').ok, true);
  assert.equal(s.turn, 1);
  E.draw(s, 'b', Math.random);
  assert.equal(s.last.passed, true);
  assert.equal(s.turn, 0);
});

test('eights: action cards', () => {
  let s = deal({ a: ['2D', '4C'], b: ['4H'], c: ['5H'] }, '9D', ['6C', '7C', 'KC']);
  E.play(s, 'a', '2D');
  assert.deepEqual([s.hands.b.length, s.turn, s.last.target, s.last.drawn], [3, 2, 'b', 2]);
  s = deal({ a: ['QD', '4C'], b: ['4H'], c: ['5H'] }, '9D');
  E.play(s, 'a', 'QD');
  assert.equal(s.turn, 2);
  s = deal({ a: ['AD', '4C'], b: ['4H'], c: ['5H'] }, '9D');
  E.play(s, 'a', 'AD');
  assert.deepEqual([s.turn, s.dir], [2, -1]);
  s = deal({ a: ['AD', '4C'], b: ['4H'] }, '9D');
  E.play(s, 'a', 'AD');
  assert.equal(s.turn, 0, 'with two players an ace skips');
  s = deal({ a: ['2D', '4C'], b: ['4H'] }, '9D', ['6C', '7C'], false);
  E.play(s, 'a', '2D');
  assert.deepEqual([s.hands.b.length, s.turn], [1, 1], 'the option turns them off');
});

test('eights: the pile is reshuffled when the deck runs out, and a dead end goes to the lowest hand', () => {
  let s = deal({ a: ['5H'], b: ['4H'] }, '9D');
  s.pile = ['KC', 'QC', '9D'];
  E.draw(s, 'a', Math.random);
  assert.deepEqual([s.hands.a.length, s.pile, s.stock.length], [2, ['9D'], 1]);
  s = deal({ a: ['5H'], b: ['KH'] }, '9D');
  E.draw(s, 'a', Math.random); E.draw(s, 'b', Math.random);
  assert.deepEqual([s.status, s.winners, s.blocked], ['finished', ['a'], true]);
});

test("eights: the drawn card is told only to whoever drew it", () => {
  const s = deal({ a: ['5H'], b: ['4H'] }, '9D', ['2C', 'KD']);
  const r = GN.games.eights.apply(s, 'a', { type: 'draw' }, { rng: Math.random });
  assert.equal(r.response.card, 'KD');
  assert.equal(JSON.stringify(r.events).includes('KD'), false);
  assert.equal(JSON.stringify(GN.games.eights.view(s, 'b')).includes('KD'), false);
});

const step = (v) => (v.hand.playable.length ? { type: 'play', card: v.hand.playable[0], suit: 'H' } : { type: v.drew ? 'pass' : 'draw' });
standardChecks({
  game: 'eights', names: ['Ann', 'Bob', 'Dee'],
  legal: (w, id, token, view) => step(view),
  finish: (w, id) => {
    for (let i = 0; i < 3000; i++) {
      const token = w.actor(id), m = w.call('match', token, id).match;
      const r = w.act(token, id, step(m.view));
      if (!r.ok) throw Error(r.error);
      if (r.match.status !== 'active') return;
    }
    throw Error('never ended');
  },
  secretKey: 'hand',
  secret: (v) => (v.hand ? v.hand.cards : null),
  secretOf: (state, id) => state.hands[id],
});
