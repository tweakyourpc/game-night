const test = require('node:test');
const assert = require('node:assert/strict');
const { loadServer } = require('../support/load');
const GN = loadServer();
const G = GN.games.fleetwood;
function fresh() { return G.setup({ players: ['a', 'b'] }); }
function placeFleet(s, p, row) {
  const ships = [5, 4, 3, 3, 2].map((length, offset) => ({
    type: 'ship', cells: Array.from({ length }, (_, c) => ({ r: row + offset, c })),
  }));
  let result;
  for (const ship of ships) result = G.apply(s, p, ship);
  return result;
}

test('Fleetwood validates placement and keeps each fleet private', () => {
  const s = fresh();
  assert.equal(G.apply(s, 'a', { type: 'ship', cells: [{r:0,c:0},{r:1,c:1}] }).ok, false);
  assert.equal(placeFleet(s, 'a', 0).ok, true);
  assert.equal(G.view(s, 'b').ownFleet.flat().filter(Boolean).length, 0);
  assert.equal(G.view(s, null).ownFleet, null);
  assert.equal(G.view(s, null).outgoing, null);
  assert.equal(G.view(s, 'a').ownFleet.flat().filter(Boolean).length, 17);
  assert.equal(placeFleet(s, 'b', 5).ok, true);
  assert.equal(s.phase, 'battle');
});

test('Fleetwood alternates shots, rejects repeats, and wins when all ship squares are hit', () => {
  const s = fresh(); placeFleet(s, 'a', 0); placeFleet(s, 'b', 5);
  assert.equal(G.apply(s, 'a', { type: 'fire', r: 5, c: 0 }).response.hit, true);
  assert.equal(G.apply(s, 'b', { type: 'fire', r: 0, c: 0 }).ok, true);
  assert.equal(G.apply(s, 'a', { type: 'fire', r: 5, c: 0 }).ok, false);
  let opponentShot = 0;
  for (const [r, length] of [[5, 5], [6, 4], [7, 3], [8, 3], [9, 2]]) {
    for (let c = r === 5 ? 1 : 0; c < length; c++) {
      G.apply(s, 'a', { type: 'fire', r, c });
      if (s.status === 'active') { assert.equal(G.apply(s, 'b', { type: 'fire', r: 9 - Math.floor(opponentShot / 10), c: opponentShot % 10 }).ok, true); opponentShot++; }
    }
  }
  assert.equal(s.status, 'finished');
  assert.equal(s.winner, 'a');
});
