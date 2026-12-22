/**
 * Chess for two players, with the full rules of movement: castling, en passant,
 * promotion to any piece, check, checkmate and stalemate.
 *
 *  - Drawn by stalemate, agreement, or when neither side has enough left to mate.
 *  - PLATFORM RULE: threefold repetition and fifty moves without a capture or pawn move
 *    end the game as a draw at once, without anybody claiming it.
 *  - Either player may resign or offer a draw at any time. An offer lapses when the
 *    opponent moves instead of answering.
 *
 * board is 64 characters, a8 first and h1 last (row 0 is rank 8): '.', 'PNBRQK' for White
 * and 'pnbrqk' for Black. players[0] is White. castle lists the castling still allowed
 * ('KQkq'); ep is the square a pawn has just passed over, or -1.
 */
var GN = typeof GN !== 'undefined' ? GN : {};
GN.games = GN.games || {};

GN.chess = (function () {
  var START = 'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR';
  var KNIGHT = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  var STRAIGHT = [[-1, 0], [1, 0], [0, -1], [0, 1]], SLANT = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  var ALL = STRAIGHT.concat(SLANT);
  var CORNERS = { 0: 'q', 7: 'k', 56: 'Q', 63: 'K' };

  function seatOfPiece(x) { return x === '.' ? -1 : x < 'a' ? 0 : 1; }
  function kingAt(b, seat) { return b.indexOf(seat ? 'k' : 'K'); }

  /** Is square sq attacked by `by`'s pieces? b is an array of 64 characters. */
  function attacked(b, sq, by) {
    var r = sq >> 3, c = sq & 7, i, rr, cc, x;
    var P = by ? 'p' : 'P', N = by ? 'n' : 'N', B = by ? 'b' : 'B', R = by ? 'r' : 'R', Q = by ? 'q' : 'Q', K = by ? 'k' : 'K';
    rr = r + (by ? -1 : 1);                                     // where a pawn that attacks sq would stand
    if (rr >= 0 && rr < 8 && ((c > 0 && b[rr * 8 + c - 1] === P) || (c < 7 && b[rr * 8 + c + 1] === P))) return true;
    for (i = 0; i < 8; i++) {
      rr = r + KNIGHT[i][0]; cc = c + KNIGHT[i][1];
      if (rr >= 0 && cc >= 0 && rr < 8 && cc < 8 && b[rr * 8 + cc] === N) return true;
    }
    for (i = 0; i < 8; i++) {
      var d = ALL[i], reach = 1;
      rr = r + d[0]; cc = c + d[1];
      while (rr >= 0 && cc >= 0 && rr < 8 && cc < 8) {
        x = b[rr * 8 + cc];
        if (x !== '.') {
          if (x === Q || x === (i < 4 ? R : B) || (reach === 1 && x === K)) return true;
          break;
        }
        rr += d[0]; cc += d[1]; reach++;
      }
    }
    return false;
  }

  /** Moves [from, to, promotion or ''] that obey movement but may leave the king attacked. */
  function pseudo(p, capturesOnly) {
    var b = p.b, t = p.t, out = [];
    function add(from, to) { out.push([from, to, '']); }
    function pawn(from, to) {
      if (to < 8 || to > 55) { for (var i = 0; i < 4; i++) out.push([from, to, 'qrbn'[i]]); } else add(from, to);
    }
    for (var sq = 0; sq < 64; sq++) {
      var x = b[sq];
      if (x === '.' || seatOfPiece(x) !== t) continue;
      var r = sq >> 3, c = sq & 7, kind = x.toLowerCase(), i, rr, cc, y;
      if (kind === 'p') {
        var dir = t ? 1 : -1, one = sq + 8 * dir;
        if (b[one] === '.' && (!capturesOnly || one < 8 || one > 55)) {
          pawn(sq, one);
          if (!capturesOnly && r === (t ? 1 : 6) && b[one + 8 * dir] === '.') add(sq, one + 8 * dir);
        }
        for (i = -1; i < 2; i += 2) {
          if (c + i < 0 || c + i > 7) continue;
          y = b[one + i];
          if ((y !== '.' && seatOfPiece(y) !== t) || (one + i === p.ep && y === '.')) pawn(sq, one + i);
        }
        continue;
      }
      var dirs = kind === 'n' ? KNIGHT : kind === 'b' ? SLANT : kind === 'r' ? STRAIGHT : ALL;
      var far = kind === 'b' || kind === 'r' || kind === 'q';
      for (i = 0; i < dirs.length; i++) {
        rr = r + dirs[i][0]; cc = c + dirs[i][1];
        while (rr >= 0 && cc >= 0 && rr < 8 && cc < 8) {
          y = b[rr * 8 + cc];
          if (y === '.') { if (!capturesOnly) add(sq, rr * 8 + cc); } else { if (seatOfPiece(y) !== t) add(sq, rr * 8 + cc); break; }
          if (!far) break;
          rr += dirs[i][0]; cc += dirs[i][1];
        }
      }
      if (kind === 'k' && !capturesOnly && sq === (t ? 4 : 60) && p.castle) {
        var foe = 1 - t;
        if (p.castle.indexOf(t ? 'k' : 'K') >= 0 && b[sq + 1] === '.' && b[sq + 2] === '.' &&
          !attacked(b, sq, foe) && !attacked(b, sq + 1, foe)) add(sq, sq + 2);
        if (p.castle.indexOf(t ? 'q' : 'Q') >= 0 && b[sq - 1] === '.' && b[sq - 2] === '.' && b[sq - 3] === '.' &&
          !attacked(b, sq, foe) && !attacked(b, sq - 1, foe)) add(sq, sq - 2);
      }
    }
    return out;
  }

  /** The position after a move: {b, t, castle, ep, taken, takenAt}. The given one is untouched. */
  function make(p, m) {
    var b = p.b.slice(), from = m[0], to = m[1], x = b[from], kind = x.toLowerCase(), taken = b[to], takenAt = to, castle = p.castle, ep = -1;
    b[from] = '.';
    b[to] = m[2] ? (p.t ? m[2] : m[2].toUpperCase()) : x;
    if (kind === 'p') {
      if (to === p.ep && taken === '.' && (from & 7) !== (to & 7)) { takenAt = to + (p.t ? -8 : 8); taken = b[takenAt]; b[takenAt] = '.'; }
      if (Math.abs(to - from) === 16) ep = (from + to) / 2;
    }
    if (kind === 'k') {
      if (Math.abs(to - from) === 2) {
        var rookFrom = to > from ? from + 3 : from - 4, rookTo = (from + to) / 2;
        b[rookTo] = b[rookFrom]; b[rookFrom] = '.';
      }
      if (castle) castle = castle.replace(p.t ? /[kq]/g : /[KQ]/g, '');
    }
    if (castle) { if (CORNERS[from]) castle = castle.replace(CORNERS[from], ''); if (CORNERS[to]) castle = castle.replace(CORNERS[to], ''); }
    return { b: b, t: 1 - p.t, castle: castle, ep: ep, taken: taken === '.' ? null : taken, takenAt: takenAt };
  }

  function legal(p) {
    return pseudo(p).filter(function (m) { var n = make(p, m); return !attacked(n.b, kingAt(n.b, p.t), 1 - p.t); });
  }
  function inCheck(p) { return attacked(p.b, kingAt(p.b, p.t), 1 - p.t); }

  function square(i) { return 'abcdefgh'[i & 7] + (8 - (i >> 3)); }

  /** Standard notation for a legal move, for example Nbd7, exd6, O-O or e8=Q+. */
  function san(p, m, all) {
    var x = p.b[m[0]], kind = x.toUpperCase(), next = make(p, m), s;
    if (kind === 'K' && Math.abs(m[1] - m[0]) === 2) s = m[1] > m[0] ? 'O-O' : 'O-O-O';
    else {
      var twins = all.filter(function (o) { return o[1] === m[1] && o[0] !== m[0] && p.b[o[0]] === x; }), who = '';
      if (kind === 'P') who = next.taken ? 'abcdefgh'[m[0] & 7] : '';
      else {
        who = kind;
        if (twins.length) {
          var file = twins.some(function (o) { return (o[0] & 7) === (m[0] & 7); }), rank = twins.some(function (o) { return o[0] >> 3 === m[0] >> 3; });
          who += !file ? square(m[0])[0] : !rank ? square(m[0])[1] : square(m[0]);
        }
      }
      s = who + (next.taken ? 'x' : '') + square(m[1]) + (m[2] ? '=' + m[2].toUpperCase() : '');
    }
    if (inCheck(next)) s += legal(next).length ? '+' : '#';
    return s;
  }

  /** Neither side can force mate: bare kings, one minor piece, or bishops all on one colour. */
  function tooFew(b) {
    var minors = [];
    for (var i = 0; i < 64; i++) {
      var k = b[i].toLowerCase();
      if (k === 'p' || k === 'r' || k === 'q') return false;
      if (k === 'n' || k === 'b') minors.push({ k: k, shade: ((i >> 3) + (i & 7)) % 2 });
    }
    return minors.length < 2 || minors.every(function (m) { return m.k === 'b' && m.shade === minors[0].shade; });
  }

  function posOf(s) { return { b: s.board.split(''), t: s.turn, castle: s.castle, ep: s.ep }; }

  /** Same position for the repetition rule: placement, mover, castling and a real en passant. */
  function key(p) {
    var ep = p.ep >= 0 && legal(p).some(function (m) { return m[1] === p.ep && p.b[m[0]].toLowerCase() === 'p' && (m[0] & 7) !== (m[1] & 7); });
    return p.b.join('').replace(/\.+/g, function (d) { return d.length; }) + p.t + p.castle + (ep ? p.ep : '');
  }

  function setup(players, white) {
    var s = { players: white === 1 ? [players[1], players[0]] : players.slice(), board: START, turn: 0, castle: 'KQkq', ep: -1, quiet: 0,
      status: 'active', winner: null, reason: null, drawOffer: null, seen: {}, san: [], last: null };
    s.seen[key(posOf(s))] = 1;
    return s;
  }

  function end(s, winnerSeat, reason) { s.status = 'finished'; s.winner = winnerSeat === null ? null : s.players[winnerSeat]; s.reason = reason; s.drawOffer = null; }

  function move(s, player, from, to, promo) {
    if (s.status !== 'active') return { ok: false, error: 'This game is over.' };
    if (s.players[s.turn] !== player) return { ok: false, error: "It's not your turn." };
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from > 63 || to > 63) return { ok: false, error: 'Choose a piece and a square on the board.' };
    var p = posOf(s), all = legal(p);
    if (seatOfPiece(p.b[from]) !== s.turn) return { ok: false, error: 'Choose one of your own pieces.' };
    var fit = all.filter(function (m) { return m[0] === from && m[1] === to; });
    if (!fit.length) {
      var would = pseudo(p).some(function (m) { return m[0] === from && m[1] === to; });
      return { ok: false, error: would ? (inCheck(p) ? 'You are in check: that move does not get you out of it.' : 'That would leave your king in check.') : 'That piece cannot move there.' };
    }
    var m = fit[0];
    if (m[2]) {
      m = fit.filter(function (x) { return x[2] === promo; })[0];
      if (!m) return { ok: false, error: 'Choose what the pawn becomes.' };
    }
    var text = san(p, m, all), n = make(p, m), seat = s.turn, pawn = p.b[from].toLowerCase() === 'p';
    s.board = n.b.join('');
    s.turn = n.t; s.castle = n.castle; s.ep = n.ep;
    s.san.push(text);
    s.last = { player: player, from: from, to: to, piece: p.b[from], promo: m[2] || null, captured: n.taken, capturedAt: n.taken ? n.takenAt : null, san: text,
      check: text.slice(-1) === '+' || text.slice(-1) === '#' };
    if (s.drawOffer && s.drawOffer !== player) s.drawOffer = null;
    var irreversible = pawn || n.taken || n.castle !== p.castle;
    s.quiet = pawn || n.taken ? 0 : s.quiet + 1;
    if (irreversible) s.seen = {};
    if (!legal(n).length) { if (inCheck(n)) end(s, seat, 'checkmate'); else end(s, null, 'stalemate'); return { ok: true }; }
    if (tooFew(n.b)) { end(s, null, 'not enough pieces left to mate'); return { ok: true }; }
    var k = key(n);
    s.seen[k] = (s.seen[k] || 0) + 1;
    if (s.seen[k] >= 3) end(s, null, 'the same position three times');
    else if (s.quiet >= 100) end(s, null, 'fifty moves without a capture or pawn move');
    return { ok: true };
  }

  return { START: START, seatOfPiece: seatOfPiece, attacked: attacked, pseudo: pseudo, make: make, legal: legal, inCheck: inCheck, square: square, san: san,
    tooFew: tooFew, posOf: posOf, key: key, setup: setup, move: move, end: end };
})();

GN.games.chess = (function () {
  var C = GN.chess;

  function drawAction(s, player, type) {
    if (s.status !== 'active') return { ok: false, error: 'This game is over.' };
    var seat = s.players.indexOf(player);
    if (seat < 0) return { ok: false, error: 'You are not playing in this game.' };
    var theirs = s.drawOffer && s.drawOffer !== player;
    if (type === 'resign') { C.end(s, 1 - seat, 'resignation'); return { ok: true }; }
    if (type === 'offer-draw') {
      if (s.drawOffer) return { ok: false, error: theirs ? 'Your opponent has offered a draw: accept or decline it.' : 'You have already offered a draw.' };
      s.drawOffer = player;
      return { ok: true };
    }
    if (type === 'withdraw-draw') {
      if (s.drawOffer !== player) return { ok: false, error: 'You have no draw offer to withdraw.' };
      s.drawOffer = null;
      return { ok: true };
    }
    if (!theirs) return { ok: false, error: 'There is no draw offer to answer.' };
    if (type === 'accept-draw') C.end(s, null, 'draw agreed'); else s.drawOffer = null;
    return { ok: true };
  }

  return {
    id: 'chess', name: 'Chess', version: '1.0.0', rulesVersion: 1, minutes: 45,
    description: 'The full game, with castling, en passant and promotion. Legal moves light up as you pick up a piece.',
    players: { min: 2, max: 2 },
    options: [
      { id: 'white', label: 'Who plays White (moves first)', type: 'choice', default: 'alternate',
        choices: [{ value: 'alternate', label: 'Take turns playing White' }, { value: 'seat', label: 'The first seat (usually the host)' },
          { value: 'random', label: 'Decided at random' }] },
    ],
    anytime: ['resign', 'offer-draw', 'accept-draw', 'decline-draw', 'withdraw-draw'],

    setup: function (ctx) { return C.setup(ctx.players, GN.util.firstSeat(ctx, ctx.options.white)); },
    actors: function (s) { return s.status === 'active' ? [s.players[s.turn]] : []; },

    apply: function (s, player, action) {
      var r, events;
      if (action.type === 'move') {
        r = C.move(s, player, action.from, action.to, action.promo);
        if (!r.ok) return r;
        events = [{ type: 'move', public: s.last }];
      } else if (this.anytime.indexOf(action.type) >= 0) {
        r = drawAction(s, player, action.type);
        if (!r.ok) return r;
        events = [{ type: action.type, public: { player: player } }];
      } else return { ok: false, error: 'Unknown move.' };
      var out = { ok: true, state: s, events: events, response: {} };
      if (s.status === 'finished') {
        out.result = { status: 'finished', winners: s.winner ? [s.winner] : [], scores: null, adjustments: [], reason: s.reason };
        events.push({ type: 'end', public: { winners: out.result.winners, reason: s.reason } });
      }
      return out;
    },

    view: function (s) {
      var p = C.posOf(s), moves = [], seen = {};
      if (s.status === 'active') C.legal(p).forEach(function (m) {
        var k = m[0] * 64 + m[1];
        if (!seen[k]) { seen[k] = true; moves.push(m[2] ? [m[0], m[1], 1] : [m[0], m[1]]); }      // third item: a promotion
      });
      return { players: s.players, board: s.board, turn: s.turn, current: s.status === 'active' ? s.players[s.turn] : null, legal: moves, ep: s.ep,
        check: C.inCheck(p), last: s.last, san: s.san, drawOffer: s.drawOffer, status: s.status, winner: s.winner, reason: s.reason };
    },

    summary: function (s, players) {
      var name = function (id) { return (players.filter(function (p) { return p.id === id; })[0] || {}).name || '?'; };
      if (s.status === 'finished') return s.winner ? name(s.winner) + ' won (' + s.reason + ')' : 'Draw (' + s.reason + ')';
      return 'Move ' + (Math.floor(s.san.length / 2) + 1) + ' · ' + name(s.players[s.turn]) + ' to move' + (C.inCheck(C.posOf(s)) ? ', in check' : '');
    },
  };
})();
