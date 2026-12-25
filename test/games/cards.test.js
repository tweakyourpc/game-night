'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { standardChecks } = require('../support/gamecheck.js');
const { random, duel } = require('../support/duel.js');

function setup(id, options = {}, players = ['a', 'b']) {
  const g = GN.games[id];
  const ctx = { players, options: GN.catalog.options(g, options), rng: random(39) };
  const s = g.setup(ctx);
  function act(action, who = g.actors(s)[0]) { return g.apply(s, who, action, ctx); }
  return { s, act, g, ctx };
}

for (const game of ['war', 'gofish', 'ginrummy']) {
  const secret = game === 'war' ? {} : {
    secretKey: 'hand', secret: v => v.hand?.cards || v.hand || null, secretOf: (s, id) => s.hands[id],
  };
  function move(w, id) {
    const m = w.deps.store.get('Matches', id);
    return GN.bots[game].choose(m.state, GN.games[game].actors(m.state)[0], { level: 'hard', rng: w.deps.rng });
  }
  standardChecks({
    game, ...secret, legal: move, names: game === 'gofish' ? ['Ann', 'Bob', 'Dee', 'Eve'] : ['Ann', 'Bob'],
    finish(w, id) {
      for (let i = 0; i < 500; i++) {
        const r = w.act(w.actor(id), id, move(w, id));
        assert.equal(r.ok, true, r.error);
        if (r.match.status === 'finished') return;
      }
      assert.fail('did not finish');
    },
  });
  test(game + ': standard pack and private information', () => {
    const { g, s } = setup(game);
    const all = Object.values(s.hands).flat().concat(s.stock, s.pile || []);
    assert.deepEqual(all.sort(), GN.cards.deck().sort());
    const changed = structuredClone(s);
    changed.hands.b.reverse();
    changed.stock.reverse();
    if (changed.stock.length) [changed.hands.b[0], changed.stock[0]] = [changed.stock[0], changed.hands.b[0]];
    if (game === 'war') changed.hands.a.reverse();
    assert.deepEqual(g.view(s, 'a'), g.view(changed, 'a'));
    assert.deepEqual(g.view(s, null), g.view(changed, null));
    const choose = state => GN.bots[game].choose(state, 'a', { level: 'hard', rng: random(5) });
    assert.deepEqual(choose(s), choose(changed));
  });
}

test('war: aces high, the first card waits for the other player, and score uses the battle limit', () => {
  const { s, act, g } = setup('war');
  s.hands = { a: ['AS', '3S'], b: ['KH', '8S'] };
  s.battles = 29;
  assert.equal(act({ type: 'flip' }).ok, true);
  assert.equal(g.view(s, null).up, 'AS');
  assert.equal(act({ type: 'flip' }, 'a').ok, false);
  const end = act({ type: 'flip' });
  assert.deepEqual(end.result.scores, { a: 3, b: 1 });
  assert.deepEqual(end.result.winners, ['a']);
});

test('war: repeated ties use short piles, keep face-down cards private, and conserve cards', () => {
  const { s, act, g } = setup('war');
  s.hands = { a: ['2H', 'AC', '5S', 'KH', '4C', '5D'], b: ['2S', '6D', '7D', 'KS', '4S', '8D'] };
  act({ type: 'flip' });
  const end = act({ type: 'flip' });
  assert.equal(s.last.reveals.length, 3);
  assert.deepEqual(end.result.scores, { a: 0, b: 12 });
  assert.ok(!JSON.stringify(g.view(s, null)).includes('AC'));
  assert.equal(new Set(s.hands.b).size, 12);
  for (const both of [true, false]) {
    const r = setup('war');
    r.s.hands = { a: ['AS'], b: both ? ['AH'] : ['AH', '4C'] };
    r.act({ type: 'flip' });
    assert.deepEqual(r.act({ type: 'flip' }).result.winners, both ? ['a', 'b'] : ['b']);
  }
});

test('go fish: a legal request takes all matches, books them, refills and earns another turn', () => {
  const { s, act } = setup('gofish');
  s.hands = { a: ['4S', '4C'], b: ['4H', '4D', '9C'] };
  s.stock = ['2C', '7H'];
  for (const [target, rank] of [['a', '4'], ['c', '4'], ['b', '2'], ['b', 4]]) {
    assert.equal(act({ type: 'ask', target, rank }).ok, false);
  }
  act({ type: 'ask', target: 'b', rank: '4' });
  assert.deepEqual([s.last.received, s.books.a, s.hands.a, s.hands.b, s.turn], [2, ['4'], ['7H'], ['9C'], 0]);
});

test('go fish: fishing a match keeps the turn, a miss is private and passes', () => {
  const { s, act, g } = setup('gofish');
  s.hands = { a: ['4S'], b: ['5D'] };
  s.stock = ['AC', '4C'];
  const ask = { type: 'ask', rank: '4', target: 'b' };
  act(ask);
  assert.ok(s.last.lucky);
  assert.equal(s.turn, 0);
  const miss = act(ask);
  assert.equal(s.turn, 1);
  assert.ok(!JSON.stringify([g.view(s, 'b'), miss.events]).includes('AC'));
  assert.deepEqual(s.hands.a, ['4S', '4C', 'AC']);
});

test('go fish: skip empty hands when the pond dries up, finish with every rank booked', () => {
  for (let count = 2; count <= 4; count++) {
    for (let i = 1; i <= 24; i++) {
      const { state } = duel('gofish', Array(count).fill('hard'), i);
      assert.equal(Object.values(state.books).flat().sort().join(''), GN.cards.ranks.split('').sort().join(''));
    }
  }
});

test('gin: overlapping melds, low aces, face values and chained layoffs', () => {
  const best = GN.gin.solver(['3S', '4S', '5S', '6S', '6H', '6D', '6C', '7C', '8C', 'AC'])();
  assert.equal(best.deadwood, 1);
  assert.equal(best.melds.length, 3);
  assert.equal(GN.gin.solver(['QH', 'KH', 'AH'])().deadwood, 21);
  const l = GN.gin.solver(['2S', '3S', '7S', '8S', '9C', 'QD'], [['4S', '5S', '6S'], ['9D', '9H', '9S']])();
  assert.equal(l.deadwood, 10);
  assert.equal(l.layoffs.length, 5);
});

test('gin: opening passes force a stock draw, draw is private, no double draw or illegal knock', () => {
  const { s, act, g } = setup('ginrummy');
  assert.equal(act({ type: 'draw', from: 'stock' }).ok, false);
  act({ type: 'pass' });
  act({ type: 'pass' });
  assert.equal(act({ type: 'draw', from: 'pile' }).ok, false);
  const secret = s.stock.at(-1);
  const draw = act({ type: 'draw', from: 'stock' });
  assert.equal(s.hands.a.length, 11);
  assert.ok(!JSON.stringify([g.view(s, 'b'), draw.events]).includes(secret));
  assert.equal(act({ type: 'draw', from: 'stock' }).ok, false);
  assert.equal(act({ type: 'discard', card: secret, knock: true }).ok, false);
  assert.equal(act({ type: 'discard', card: secret }).ok, true);
  assert.equal(act({ type: 'draw', from: 'pile' }).ok, true);
  assert.equal(act({ type: 'discard', card: secret }).ok, false);
});

test('gin: knock, undercut after a layoff, gin without layoffs, stock exhaustion', () => {
  function end(loose, opposing, knock = true) {
    const { s, act } = setup('ginrummy');
    s.phase = 'discard';
    s.stock = ['4D', '5D'];
    s.hands.a = ['2S', '3S', '4S', '7H', '7C', '7D', '9H', 'TH', 'JH', loose, 'KD'];
    s.hands.b = ['5S', '6S', 'AD', 'AC', 'AS', '8D', '8C', '8H', '8S', opposing];
    return act({ type: 'discard', card: 'KD', knock }).result;
  }
  assert.deepEqual(end('2D', 'QC').scores, { a: 8, b: 0 });
  assert.deepEqual(end('2D', '2C').scores, { a: 0, b: 25 });
  assert.deepEqual(end('QH', 'QC').scores, { a: 46, b: 0 });
  assert.deepEqual(end('2D', 'QC', false).scores, { a: 0, b: 0 });
});

test('gin: a race to 100 plays multiple hands and ends at the target', () => {
  const { result, state } = duel('ginrummy', ['hard', 'normal'], 71, { target: 100 });
  assert.ok(state.number > 1);
  assert.ok(result.scores[result.winners[0]] >= 100);
});
