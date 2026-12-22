// Chess: move generation (perft), special moves, endings and platform integration.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { standardChecks } = require('../support/gamecheck.js');
const { world } = require('../support/world.js');
const C = GN.chess;
const G = GN.games.chess;

const at = (name) => (8 - Number(name[1])) * 8 + 'abcdefgh'.indexOf(name[0]);
/** A match state from a FEN string. 'w' plays White, 'b' plays Black. */
function fen(text) {
  const [board, turn, castle, ep] = text.split(' ');
  const s = C.setup(['w', 'b'], 0);
  s.board = board.replace(/\//g, '').replace(/\d/g, (d) => '.'.repeat(Number(d)));
  s.turn = turn === 'w' ? 0 : 1;
  s.castle = castle === '-' ? '' : castle;
  s.ep = !ep || ep === '-' ? -1 : at(ep);
  s.seen = { [C.key(C.posOf(s))]: 1 };
  return s;
}
const go = (s, who, from, to, promo) => C.move(s, who, at(from), at(to), promo);
const ok = (r) => assert.equal(r.ok, true, r.error);
const perft = (p, d) => { const l = C.legal(p); return d === 1 ? l.length : l.reduce((n, m) => n + perft(C.make(p, m), d - 1), 0); };

test('move generation matches the published counts', () => {
  const known = [
    ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -', [20, 400, 8902]],
    ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -', [48, 2039]],      // castling, pins, en passant
    ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -', [14, 191, 2812]],                              // en passant that uncovers a check
    ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -', [6, 264, 9467]],       // promotions
    ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ -', [44, 1486]],
  ];
  for (const [f, counts] of known) counts.forEach((n, i) => assert.equal(perft(C.posOf(fen(f)), i + 1), n, f + ' depth ' + (i + 1)));
});

test('castling moves both pieces and is lost for good once the king moves', () => {
  let s = fen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq -');
  ok(go(s, 'w', 'e1', 'g1'));
  assert.equal(s.board.slice(56), 'R....RK.');
  assert.equal(s.san[0], 'O-O');
  assert.equal(s.castle, 'kq');
  ok(go(s, 'b', 'e8', 'c8'));
  assert.equal(s.board.slice(0, 8), '..kr...r');
  s = fen('4k3/8/8/8/8/5r2/8/4K2R w K -');
  assert.equal(go(s, 'w', 'e1', 'g1').ok, false, 'not through an attacked square');
});

test('en passant is offered for one move only', () => {
  const s = fen('4k3/3p4/8/4P3/8/8/8/4K3 b - -');
  ok(go(s, 'b', 'd7', 'd5'));
  const other = GN.util.clone(s);
  ok(go(s, 'w', 'e5', 'd6'));
  assert.equal(s.san[1], 'exd6');
  assert.equal(s.last.capturedAt, at('d5'));
  assert.equal(s.board.indexOf('p'), -1);
  ok(go(other, 'w', 'e1', 'e2')); ok(go(other, 'b', 'e8', 'e7'));
  assert.equal(go(other, 'w', 'e5', 'd6').ok, false);
});

test('promotion needs a choice and may be any piece', () => {
  const s = fen('8/P6k/8/8/8/8/8/K7 w - -');
  assert.match(go(s, 'w', 'a7', 'a8').error, /becomes/);
  assert.equal(go(s, 'w', 'a7', 'a8', 'k').ok, false);
  ok(go(s, 'w', 'a7', 'a8', 'r'));
  assert.equal(s.board[0], 'R');
  assert.equal(s.san[0], 'a8=R');
});

test('check must be answered, and mate, stalemate and bare kings end the game', () => {
  let s = C.setup(['w', 'b'], 0);
  ok(go(s, 'w', 'f2', 'f3')); ok(go(s, 'b', 'e7', 'e5')); ok(go(s, 'w', 'g2', 'g4')); ok(go(s, 'b', 'd8', 'h4'));
  assert.deepEqual([s.status, s.winner, s.reason, s.san[3]], ['finished', 'b', 'checkmate', 'Qh4#']);
  s = fen('4r1k1/8/8/8/8/8/3P4/4K3 w - -');
  assert.match(go(s, 'w', 'd2', 'd3').error, /in check/);
  s = fen('7k/8/5K2/6Q1/8/8/8/8 w - -');
  ok(go(s, 'w', 'g5', 'g6'));
  assert.deepEqual([s.status, s.winner, s.reason], ['finished', null, 'stalemate']);
  s = fen('4k3/8/8/8/8/8/3p4/4K3 w - -');
  ok(go(s, 'w', 'e1', 'd2'));
  assert.match(s.reason, /not enough/);
});

test('the same position three times is a draw', () => {
  const s = C.setup(['w', 'b'], 0);
  for (let i = 0; i < 2; i++) { ok(go(s, 'w', 'g1', 'f3')); ok(go(s, 'b', 'g8', 'f6')); ok(go(s, 'w', 'f3', 'g1')); ok(go(s, 'b', 'f6', 'g8')); }
  assert.equal(s.status, 'finished');
  assert.match(s.reason, /three times/);
});

test('notation tells twin pieces apart', () => {
  const s = fen('4k3/8/8/8/8/8/4K3/R6R w - -');
  ok(go(s, 'w', 'a1', 'd1'));
  assert.equal(s.san[0], 'Rad1');
});

test('draw offers and resignation work out of turn', () => {
  const w = world(); w.join('Bob');
  const { match } = w.play('chess', ['Ann', 'Bob'], { white: 'seat' });
  assert.equal(w.act(w.tokens.Bob, match.id, { type: 'offer-draw' }).ok, true);
  assert.equal(w.act(w.tokens.Bob, match.id, { type: 'accept-draw' }).ok, false, 'not your own offer');
  const r = w.act(w.tokens.Ann, match.id, { type: 'move', from: at('e2'), to: at('e4') });
  assert.equal(r.match.view.drawOffer, null, 'moving declines');
  const end = w.act(w.tokens.Ann, match.id, { type: 'resign' });
  assert.deepEqual(end.match.result.winners, [w.idOf('Bob')]);
});

test('White passes to the other player in a rematch', () => {
  const w = world(); w.join('Bob');
  const { table, match } = w.play('chess', ['Ann', 'Bob']);
  assert.equal(match.view.players[0], w.idOf('Ann'));
  w.act(w.tokens.Ann, match.id, { type: 'resign' });
  let t = w.call('table', w.tokens.Ann, table.id).table;
  for (const n of ['Ann', 'Bob']) t = w.call('ready', w.tokens[n], t.id, w.req(t.rev), true).table;
  t = w.call('start', w.tokens.Ann, t.id, w.req(t.rev)).table;
  assert.equal(w.call('match', w.tokens.Ann, t.current_match_id).match.view.players[0], w.idOf('Bob'));
});

test('a long game fits in a spreadsheet cell', () => {
  const s = C.setup(['member-one', 'member-two'], 0);
  let seed = 7;
  const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  while (s.status === 'active' && s.san.length < 500) {
    const l = C.legal(C.posOf(s)), m = l[Math.floor(rng() * l.length)];
    ok(C.move(s, s.players[s.turn], m[0], m[1], m[2]));
  }
  assert.ok(JSON.stringify(s).length < 25000);
  assert.ok(JSON.stringify(G.view(s, null)).length < 12000);
});

standardChecks({
  game: 'chess',
  legal: (w, id, token, view) => { const m = view.legal[0]; return { type: 'move', from: m[0], to: m[1], promo: m[2] ? 'q' : undefined }; },
  finish: (w, id) => {
    for (const [from, to] of [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']]) w.act(w.actor(id), id, { type: 'move', from: at(from), to: at(to) });
  },
});
