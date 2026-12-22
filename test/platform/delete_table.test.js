// Admins may clear away tables nobody is playing at.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { world } = require('../support/world.js');

test('only an admin can delete a table, and never one with a game in progress', () => {
  const w = world();
  w.join('Bob');
  const open = w.call('createTable', w.tokens.Ann, { gameId: 'race' }, w.aid()).table.id;
  assert.equal(w.call('adminDeleteTable', w.tokens.Bob, open).ok, false);
  assert.equal(w.call('adminDeleteTable', w.tokens.Ann, open).ok, true);
  assert.equal(w.call('adminDeleteTable', w.tokens.Ann, open).code, 'NOT_FOUND');
  const playing = w.call('createTable', w.tokens.Ann, { gameId: 'reversi', computer: true, level: 'easy' }, w.aid()).table;
  assert.equal(w.call('adminDeleteTable', w.tokens.Ann, playing.id).code, 'PLAYING');
});
