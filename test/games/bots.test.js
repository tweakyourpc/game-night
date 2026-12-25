// Every computer opponent: legal moves to the end of a game at every level, sensible
// strength, no use of hidden information, and tables with several computers.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { LEVELS, random, duel, playsLegally, beats, world } = require('../support/duel.js');

test('every game but Fleetwood has a computer opponent, described in the catalogue', () => {
  const w = world();
  const catalog = w.call('lobby', w.tokens.Ann).lobby.catalog.filter((g) => GN.NAMES.games[g.id]);
  assert.equal(catalog.length, 15);
  assert.deepEqual(catalog.map((g) => g.id), Object.keys(GN.NAMES.games), 'shelf order');
  catalog.forEach((g) => {
    if (g.id === 'fleetwood') assert.ok(!g.computer, 'Fleetwood is for two people');
    else assert.equal(g.computer.max, g.players.max - 1, g.id);
  });
});

// chess, checkers and reversi: see their own bots.*.test.js files
['dots', 'eights', 'ginrummy', 'gofish', 'war', 'fivefold', 'fourinarow', 'mancala', 'seabattle', 'tictactoe', 'wordwright'].forEach((id) => playsLegally(id));

test('bot tictactoe: ultimate is played legally too, and Hard never loses the classic game', () => {
  LEVELS.forEach((l) => assert.equal(duel('tictactoe', [l, l], 5, { variant: 'ultimate' }).state.status, 'finished'));
  for (let i = 1; i < 25; i++) {
    const seats = i % 2 ? ['hard', 'easy'] : ['easy', 'hard'];
    assert.notEqual(duel('tictactoe', seats, i * 977).state.winner, 'p' + seats.indexOf('easy'));
  }
});

// strength: Hard should clearly win, whichever seat it has
beats('fourinarow', 'random', 10, 10);
beats('mancala', 'random', 10, 9);
beats('dots', 'easy', 8, 7);
beats('seabattle', 'easy', 12, 9);

test('bots take a win and stop one', () => {
  const four = GN.fourinarow.setup(['a', 'b'], 0);
  [[5, 0], [5, 1], [5, 2]].forEach(([r, c]) => { four.rows[r][c] = 'a'; });
  const ctx = { rng: random(3), level: 'normal' };
  assert.equal(GN.bots.fourinarow.choose(four, 'a', ctx).col, 3);
  four.turn = 1;
  assert.equal(GN.bots.fourinarow.choose(four, 'b', ctx).col, 3);
  const c = GN.chess.setup(['a', 'b'], 0);
  c.board = '6k1/5ppp/8/8/8/8/8/R3K3'.replace(/\//g, '').replace(/\d/g, (d) => '.'.repeat(d));
  c.castle = '';
  for (const level of ['normal', 'hard']) assert.deepEqual(GN.bots.chess.choose(c, 'a', { rng: random(9), level }), { type: 'move', from: 56, to: 0 }, level + ' finds mate in one');
});

test('hidden information: changing what a bot may not see never changes its move', () => {
  const g = GN.games.eights, players = ['me', 'you', 'they'];
  for (let i = 1; i < 40; i++) {
    const s = GN.eights.setup(players, random(i * 71), 0, true);
    const swapped = JSON.parse(JSON.stringify(s));
    const pool = GN.util.shuffle(swapped.hands.you.concat(swapped.hands.they, swapped.stock), random(i + 1));
    swapped.hands.you = pool.splice(0, 5); swapped.hands.they = pool.splice(0, 5); swapped.stock = pool;
    for (const level of LEVELS) {
      assert.deepEqual(GN.bots.eights.choose(s, 'me', { rng: random(5), level }), GN.bots.eights.choose(swapped, 'me', { rng: random(5), level }));
    }
  }
  assert.ok(g);
  const B = GN.seabattle;
  for (let i = 1; i < 20; i++) {
    const a = B.setup(['me', 'you'], 0, false), b = B.setup(['me', 'you'], 0, false), mine = B.randomFleet(random(i));
    a.ships = { me: mine, you: [{ r: 0, c: 0, n: 5, v: false }, { r: 1, c: 0, n: 4, v: false }, { r: 2, c: 0, n: 3, v: false }, { r: 3, c: 0, n: 3, v: false }, { r: 4, c: 0, n: 2, v: false }] };
    b.ships = { me: mine, you: a.ships.you.map((x) => ({ ...x, r: x.r + 5, c: 5 })) };
    a.phase = b.phase = 'fire';
    a.shots.you = b.shots.you = '.'.repeat(44) + 'o' + '.'.repeat(55);
    for (const level of LEVELS) assert.deepEqual(GN.bots.seabattle.choose(a, 'me', { rng: random(5), level }), GN.bots.seabattle.choose(b, 'me', { rng: random(5), level }));
  }
});

test('a table can seat several computers, which play in turn through the platform', () => {
  const w = world();
  const made = w.call('createTable', w.tokens.Ann, { gameId: 'eights', computer: true, computers: 3, level: 'hard' }, w.aid());
  assert.equal(made.ok, true, made.error);
  assert.deepEqual(made.table.seats.map((s) => s.name), ['Ann', 'Computer', 'Computer 2', 'Computer 3']);
  const id = made.table.current_match_id;
  assert.ok(made.table.options.level === 'hard');
  const seen = new Set();
  for (let i = 0; i < 400; i++) {
    const m = w.call('match', w.tokens.Ann, id).match;
    if (m.status !== 'active') break;
    if (m.actors[0] === w.idOf('Ann')) {
      const h = w.call('hint', w.tokens.Ann, id);
      assert.equal(h.ok, true, h.error);
      assert.equal(w.call('act', w.tokens.Ann, id, h.action, w.req(m.rev)).ok, true);
    } else {
      seen.add(m.actors[0]);
      const r = w.call('botTurn', w.tokens.Ann, id, m.rev);
      assert.equal(r.ok, true, r.error);
      const again = w.call('botTurn', w.tokens.Ann, id, m.rev);
      assert.equal(again.duplicate, true);
      assert.equal(again.match.rev, m.rev + 1);
    }
  }
  assert.equal(w.call('match', w.tokens.Ann, id).match.status, 'finished');
  assert.equal(seen.size, 3);
  // the next game: fewer computers, and a game that only seats two trims the table
  let t = w.call('table', w.tokens.Ann, made.table.id).table;
  t = w.call('configure', w.tokens.Ann, t.id, w.req(t.rev), { computers: 2, level: 'easy' }).table;
  assert.deepEqual([t.seats.length, t.options.level], [3, 'easy']);
  t = w.call('configure', w.tokens.Ann, t.id, w.req(t.rev), { gameId: 'chess' }).table;
  assert.deepEqual([t.seats.length, t.options.level], [2, 'easy']);
});

test('the computer places its fleet while the player is still placing theirs', () => {
  const w = world();
  const id = w.call('createTable', w.tokens.Ann, { gameId: 'seabattle', computer: true }, w.aid()).table.current_match_id;
  const r = w.call('botTurn', w.tokens.Ann, id, 0);
  assert.equal(r.ok, true, r.error);
  assert.deepEqual(r.match.actors, [w.idOf('Ann')]);
  assert.equal(w.call('botTurn', w.tokens.Ann, id, 1).code, 'NOT_YOUR_TURN');
});

test('hints are only for games against the computer, on your own turn', () => {
  const w = world(); w.join('Bob');
  const { match } = w.play('chess', ['Ann', 'Bob']);
  assert.equal(w.call('hint', w.tokens.Ann, match.id).ok, false);
  const id = w.call('createTable', w.tokens.Ann, { gameId: 'chess', computer: true }, w.aid()).table.current_match_id;
  assert.equal(w.call('hint', w.tokens.Bob, id).code, 'FORBIDDEN');
  const h = w.call('hint', w.tokens.Ann, id);
  assert.equal(h.ok, true);
  assert.equal(w.call('match', w.tokens.Ann, id).match.rev, 0, 'a hint changes nothing');
  assert.equal(w.call('act', w.tokens.Ann, id, h.action, w.req(0)).ok, true);
  assert.equal(w.call('hint', w.tokens.Ann, id).code, 'NOT_YOUR_TURN');
});
