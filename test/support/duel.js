// Computer opponents playing each other on the rules alone, for tests/games/bots*.test.js.
// Games whose Hard level thinks longest have files of their own so they run in parallel.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { world } = require('./world.js');

const WORDS = new Set(['AT', 'TA', 'CAT', 'EAT', 'TEA', 'ATE', 'TIE', 'TOE', 'TON', 'NOT', 'ONE', 'IN', 'IT', 'IS', 'ON', 'NO', 'RAT', 'TAR', 'ART', 'EAR', 'ERA', 'SEA', 'SET', 'TEN', 'NET', 'RAIN', 'NOTE', 'TONE', 'STONE']);
const LEVELS = ['easy', 'normal', 'hard'];
function random(seed) { let n = seed; return () => { n = (n * 16807) % 2147483647; return n / 2147483647; }; }

/** Play bots against each other on the rules alone. levels[i] plays seat i; 'random' plays anything legal. */
function duel(id, levels, seed, options, plies = 2000) {
  const g = GN.games[id], rng = random(seed);
  const players = levels.map((x, i) => 'p' + i);
  const ctx = { players, rng, round: 0, options: Object.assign(GN.catalog.options(g, {}), options), services: { dict: () => WORDS }, now: 0 };
  let s = g.setup(ctx), slowest = 0;
  for (let i = 0; i < plies; i++) {
    const who = g.actors(s)[0];
    if (!who) return { state: s, players, slowest };
    const level = levels[players.indexOf(who)];
    const t0 = performance.now();
    const before = JSON.stringify(s);
    const action = level === 'random' ? anything(id, s, who, rng) : GN.bots[id].choose(s, who, Object.assign({}, ctx, { level }));
    slowest = Math.max(slowest, performance.now() - t0);
    assert.equal(JSON.stringify(s), before, id + ' bot changed the position it was thinking about');
    const r = g.apply(JSON.parse(before), who, JSON.parse(JSON.stringify(action)), ctx);
    assert.equal(r.ok, true, id + ' ' + level + ': ' + r.error + ' ' + JSON.stringify(action));
    s = r.state;
    if (r.result) return { state: s, players, result: r.result, slowest };
  }
  if (plies < 2000) return { state: s, players, slowest, stopped: true };
  throw Error(id + ' never ended');
}

function anything(id, s, who, rng) {
  const pick = (l) => l[Math.floor(rng() * l.length)], v = GN.games[id].view(s, who);
  switch (id) {
    case 'chess': { const m = pick(v.legal); return { type: 'move', from: m[0], to: m[1], promo: m[2] ? 'q' : undefined }; }
    case 'checkers': { const m = pick(v.legal); return { type: 'move', from: m.from, to: m.to }; }
    case 'reversi': return { type: 'place', cell: pick(v.legal).cell };
    case 'fourinarow': return { type: 'drop', col: pick([0, 1, 2, 3, 4, 5, 6].filter((c) => !v.rows[0][c])) };
    case 'mancala': return { type: 'sow', pit: pick([0, 1, 2, 3, 4, 5].filter((i) => v.pits[v.turn * 7 + i])) };
    default: return GN.bots[id].choose(s, who, { players: s.players, rng, options: {}, level: 'easy', services: { dict: () => WORDS } });
  }
}


/** Every level plays itself. Hard may stop at `hardPlies`; beats() plays Hard to the end. */
function playsLegally(id, hardPlies) {
  for (const [i, level] of LEVELS.entries()) {
    test('bot ' + id + ' ' + level + ': legal moves throughout', () => {
      const n = GN.games[id].players.max > 2 && id !== 'wordwright' ? 3 : 2;
      const r = duel(id, Array(n).fill(level), 11 + i, {}, level === 'hard' ? hardPlies : undefined);
      if (!r.stopped) assert.equal(r.state.status, 'finished');
      assert.ok(r.slowest < 4000, id + ' ' + level + ' took ' + Math.round(r.slowest) + ' ms');
    });
  }
}

/** Hard against weaker play, from both seats, always to the end. */
function beats(id, weak, games, need) {
  test('bot ' + id + ': Hard beats ' + weak + ' play', () => {
    let won = 0;
    for (let i = 0; i < games; i++) {
      const seats = i % 2 ? [weak, 'hard'] : ['hard', weak];
      const r = duel(id, seats, 100 + i * 31);
      if (r.result.winners.length === 1 && r.result.winners[0] === 'p' + seats.indexOf('hard')) won++;
    }
    assert.ok(won >= need, won + ' of ' + games);
  });
}

module.exports = { LEVELS, random, duel, playsLegally, beats, world };
