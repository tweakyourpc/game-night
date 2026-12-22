/**
 * Sea Battle for two players: hide a fleet, then find the other one.
 *
 *  - Both players place five ships (5, 4, 3, 3 and 2 squares) on their own 10 x 10
 *    waters at the same time. Ships lie across or down and may touch but not overlap.
 *  - Then players take turns calling a square. The answer is always a hit or a miss, and
 *    a ship whose every square is hit sinks and is shown. Sinking all five wins.
 *  - Option: a hit earns another shot.
 *
 * Hidden information: ship positions. A view holds the viewer's own ships only; ships
 * appear to everyone once sunk, and all of them when the game is over.
 *
 * ships[id] = [{r, c, n, v}] (v: runs down); shots[id] = 100 characters about shots fired
 * AT that player's waters: '.' untried, 'o' miss, 'x' hit.
 */
var GN = typeof GN !== 'undefined' ? GN : {};
GN.games = GN.games || {};

GN.seabattle = (function () {
  var N = 10, FLEET = [5, 4, 3, 3, 2];
  var NAMES = ['Galleon', 'Frigate', 'Brig', 'Cutter', 'Sloop'];

  function cells(ship) {
    var out = [];
    for (var i = 0; i < ship.n; i++) out.push(ship.v ? (ship.r + i) * N + ship.c : ship.r * N + ship.c + i);
    return out;
  }
  function fits(ship) {
    return ship.r >= 0 && ship.c >= 0 && (ship.v ? ship.r + ship.n <= N && ship.c < N : ship.c + ship.n <= N && ship.r < N);
  }

  /** The fleet in its fixed order with nothing overlapping, or null. */
  function cleanFleet(list) {
    if (!Array.isArray(list) || list.length !== FLEET.length) return null;
    var used = {}, out = [];
    for (var i = 0; i < FLEET.length; i++) {
      var x = list[i];
      if (!x || !Number.isInteger(x.r) || !Number.isInteger(x.c)) return null;
      var ship = { r: x.r, c: x.c, n: FLEET[i], v: x.v === true };
      if (!fits(ship)) return null;
      var own = cells(ship);
      for (var k = 0; k < own.length; k++) { if (used[own[k]]) return null; used[own[k]] = true; }
      out.push(ship);
    }
    return out;
  }

  function randomFleet(rng) {
    var used = {};
    return FLEET.map(function (n) {
      for (;;) {
        var v = rng() < 0.5, ship = { r: Math.floor(rng() * (v ? N - n + 1 : N)), c: Math.floor(rng() * (v ? N : N - n + 1)), n: n, v: v };
        var own = cells(ship);
        if (own.some(function (x) { return used[x]; })) continue;
        own.forEach(function (x) { used[x] = true; });
        return ship;
      }
    });
  }

  function sunk(ships, shots) {
    return (ships || []).map(function (s, i) { return { i: i, ship: s }; }).filter(function (x) {
      return cells(x.ship).every(function (k) { return shots[k] === 'x'; });
    });
  }

  function setup(players, first, streak) {
    var s = { players: players.slice(), phase: 'place', ships: {}, shots: {}, turn: first || 0, streak: !!streak,
      status: 'active', winner: null, last: null, fired: 0 };
    players.forEach(function (p) { s.ships[p] = null; s.shots[p] = Array(N * N + 1).join('.'); });
    return s;
  }

  function place(s, player, list) {
    if (s.phase !== 'place') return { ok: false, error: 'The battle has already started.' };
    if (s.ships[player]) return { ok: false, error: 'Your fleet is already at sea.' };
    var fleet = cleanFleet(list);
    if (!fleet) return { ok: false, error: 'Place all five ships on the board without overlapping.' };
    s.ships[player] = fleet;
    if (s.players.every(function (p) { return s.ships[p]; })) s.phase = 'fire';
    return { ok: true };
  }

  function fire(s, player, cell) {
    if (s.phase !== 'fire') return { ok: false, error: 'Wait until both fleets are placed.' };
    if (s.players[s.turn] !== player) return { ok: false, error: "It's not your turn." };
    if (!Number.isInteger(cell) || cell < 0 || cell >= N * N) return { ok: false, error: 'Choose a square to fire at.' };
    var foe = s.players[1 - s.turn], shots = s.shots[foe];
    if (shots[cell] !== '.') return { ok: false, error: 'You have already fired there.' };
    var target = s.ships[foe].filter(function (x) { return cells(x).indexOf(cell) >= 0; })[0];
    shots = shots.slice(0, cell) + (target ? 'x' : 'o') + shots.slice(cell + 1);
    s.shots[foe] = shots;
    s.fired++;
    var down = target && cells(target).every(function (k) { return shots[k] === 'x'; });
    s.last = { player: player, at: foe, cell: cell, hit: !!target, sank: down ? s.ships[foe].indexOf(target) : null };
    if (down && sunk(s.ships[foe], shots).length === FLEET.length) { s.status = 'finished'; s.winner = player; }
    else if (!(target && s.streak)) s.turn = 1 - s.turn;
    return { ok: true };
  }

  return { N: N, FLEET: FLEET, NAMES: NAMES, cells: cells, cleanFleet: cleanFleet, randomFleet: randomFleet, sunk: sunk,
    setup: setup, place: place, fire: fire };
})();

GN.games.seabattle = (function () {
  var B = GN.seabattle;
  return {
    id: 'seabattle', name: 'Sea Battle', version: '1.0.0', rulesVersion: 1, minutes: 15,
    description: 'Hide five ships in your waters, then call shots to find the other fleet before yours is on the sea bed.',
    players: { min: 2, max: 2 },
    options: [
      { id: 'streak', label: 'A hit earns another shot', type: 'boolean', default: false, help: 'Faster and swingier. Off is the traditional game.' },
      { id: 'first', label: 'Who fires first', type: 'choice', default: 'alternate',
        choices: [{ value: 'alternate', label: 'Take turns firing first' }, { value: 'seat', label: 'The first seat (usually the host)' },
          { value: 'random', label: 'Decided at random' }] },
    ],
    anytime: [],

    setup: function (ctx) { return B.setup(ctx.players, GN.util.firstSeat(ctx, ctx.options.first), ctx.options.streak); },

    /** Placing is simultaneous: everyone without a fleet may act. */
    actors: function (s) {
      if (s.status !== 'active') return [];
      return s.phase === 'place' ? s.players.filter(function (p) { return !s.ships[p]; }) : [s.players[s.turn]];
    },

    apply: function (s, player, action) {
      if (action.type === 'place') {
        var p = B.place(s, player, action.ships);
        if (!p.ok) return p;
        return { ok: true, state: s, events: [{ type: 'ready', public: { player: player } }], response: { phase: s.phase } };
      }
      if (action.type !== 'fire') return { ok: false, error: 'Unknown move.' };
      var r = B.fire(s, player, action.cell);
      if (!r.ok) return r;
      var events = [{ type: 'fire', public: s.last }];
      var out = { ok: true, state: s, events: events, response: { hit: s.last.hit, sank: s.last.sank } };
      if (s.status === 'finished') {
        out.result = { status: 'finished', winners: [s.winner], scores: null, adjustments: [], reason: 'the whole fleet sunk' };
        events.push({ type: 'end', public: { winners: [s.winner], reason: out.result.reason } });
      }
      return out;
    },

    view: function (s, viewer) {
      var waters = {}, placed = {};
      s.players.forEach(function (p) {
        placed[p] = !!s.ships[p];
        waters[p] = { shots: s.shots[p], sunk: B.sunk(s.ships[p], s.shots[p]) };
      });
      return { players: s.players, phase: s.phase, placed: placed, waters: waters, turn: s.turn, streak: s.streak,
        current: s.status === 'active' && s.phase === 'fire' ? s.players[s.turn] : null,
        mine: viewer && s.ships.hasOwnProperty(viewer) ? { ships: s.ships[viewer] } : null,
        fleets: s.status === 'finished' ? s.ships : null,
        last: s.last, status: s.status, winner: s.winner, fired: s.fired };
    },

    summary: function (s, players) {
      var name = function (id) { return (players.filter(function (p) { return p.id === id; })[0] || {}).name || '?'; };
      if (s.status === 'finished') return name(s.winner) + ' won in ' + s.fired + ' shots';
      if (s.phase === 'place') return 'Placing ships';
      return s.players.map(function (p) { return name(p) + ' ' + (B.FLEET.length - B.sunk(s.ships[p], s.shots[p]).length) + ' afloat'; }).join(' · ');
    },
  };
})();
