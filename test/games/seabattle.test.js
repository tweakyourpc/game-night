'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { standardChecks } = require('../support/gamecheck.js');
const { world } = require('../support/world.js');
const B = GN.seabattle;
const FLEET = [0, 1, 2, 3, 4].map((r) => ({ r, c: 0, v: false }));

test('sea battle: a fleet must fit, be complete and not overlap', () => {
  assert.ok(B.cleanFleet(FLEET));
  assert.equal(B.cleanFleet(FLEET.slice(1)), null);
  assert.equal(B.cleanFleet(FLEET.map((s, i) => (i ? s : { r: 0, c: 6, v: false }))), null, 'off the edge');
  assert.equal(B.cleanFleet(FLEET.map((s, i) => (i ? s : { r: 0, c: 0, v: true }))), null, 'overlap');
  assert.equal(B.cleanFleet([null, 1, 'x', {}, []]), null);
  for (let i = 0; i < 200; i++) assert.ok(B.cleanFleet(B.randomFleet(Math.random)));
});

test('sea battle: both players place at once, then take turns; a hit can earn another shot', () => {
  for (const streak of [false, true]) {
    const s = B.setup(['a', 'b'], 0, streak);
    assert.deepEqual(GN.games.seabattle.actors(s), ['a', 'b']);
    assert.equal(B.fire(s, 'a', 0).ok, false);
    B.place(s, 'b', FLEET);
    assert.equal(B.place(s, 'b', FLEET).ok, false);
    assert.deepEqual(GN.games.seabattle.actors(s), ['a']);
    B.place(s, 'a', FLEET);
    assert.equal(s.phase, 'fire');
    B.fire(s, 'a', 0);
    assert.equal(s.last.hit, true);
    assert.equal(s.turn, streak ? 0 : 1);
  }
});

test('sea battle: a ship is shown to the other player only once it sinks', () => {
  const s = B.setup(['a', 'b'], 0, true);
  B.place(s, 'a', FLEET); B.place(s, 'b', FLEET);
  B.fire(s, 'a', 40);
  let v = GN.games.seabattle.view(s, 'a');
  assert.deepEqual(v.waters.b.sunk, []);
  assert.equal(JSON.stringify(v.mine.ships), JSON.stringify(s.ships.a));
  assert.equal(v.fleets, null);
  B.fire(s, 'a', 41);
  v = GN.games.seabattle.view(s, 'a');
  assert.equal(v.waters.b.sunk[0].i, 4);
  assert.equal(s.last.sank, 4);
  assert.match(B.fire(s, 'a', 41).error, /already fired/);
});

test('sea battle: simultaneous placing through the platform, second player refreshes and retries', () => {
  const w = world(); w.join('Bob');
  const { match } = w.play('seabattle', ['Ann', 'Bob']);
  assert.equal(w.call('act', w.tokens.Bob, match.id, { type: 'place', ships: FLEET }, w.req(0)).ok, true);
  const late = w.call('act', w.tokens.Ann, match.id, { type: 'place', ships: FLEET }, w.req(0));
  assert.equal(late.code, 'STALE');
  assert.equal(w.call('act', w.tokens.Ann, match.id, { type: 'place', ships: FLEET }, w.req(late.match.rev)).match.view.phase, 'fire');
});

// the standard checks look at each player's own fleet, so both place first
const secret = (v) => v.mine && v.mine.ships;
standardChecks({
  game: 'seabattle', options: { first: 'seat' },
  legal: (w, id, token, view) => (view.phase === 'place' ? { type: 'place', ships: FLEET } : { type: 'fire', cell: view.waters[w.idOf('Bob')].shots.indexOf('.') }),
  finish: (w, id) => {
    w.act(w.tokens.Ann, id, { type: 'place', ships: FLEET });
    w.act(w.tokens.Bob, id, { type: 'place', ships: FLEET });
    const targets = FLEET.flatMap((s, i) => B.cells({ ...s, n: B.FLEET[i] }));
    targets.forEach((cell, i) => {
      w.act(w.tokens.Ann, id, { type: 'fire', cell });
      if (i < targets.length - 1) w.act(w.tokens.Bob, id, { type: 'fire', cell: 99 - i });
    });
  },
  secretKey: 'mine',
});

test('sea battle: no fleet leaks to an opponent, a spectator or a replay before the end', () => {
  const w = world(); w.join('Bob'); w.join('Cy');
  const { match } = w.play('seabattle', ['Ann', 'Bob']);
  w.act(w.tokens.Ann, match.id, { type: 'place', ships: FLEET });
  w.act(w.tokens.Bob, match.id, { type: 'place', ships: FLEET.map((s) => ({ r: s.r + 5, c: 5 - 0, v: false })) });
  const bob = w.call('match', w.tokens.Bob, match.id).match.view;
  assert.equal(secret(bob)[0].r, 5);
  assert.equal(JSON.stringify({ ...bob, mine: null }).includes('"n":'), false);
  assert.equal(secret(w.call('match', w.tokens.Cy, match.id).match.view), null);
  assert.equal(JSON.stringify(w.call('replay', w.tokens.Cy, match.id)).includes('"n":'), false);
});
