/** Fleetwood: a two player hidden fleet guessing game on a 10 by 10 ocean. */
var GN = typeof GN !== 'undefined' ? GN : {};
GN.games = GN.games || {};

GN.fleetwood = (function () {
  var SIZE = 10, FLEET = [5, 4, 3, 3, 2];
  function blank() { return Array.from({ length: SIZE }, function () { return Array(SIZE).fill(null); }); }
  function setup(players) {
    return { players: players.slice(), phase: 'place', turn: 0, fleets: [blank(), blank()], shots: [blank(), blank()],
      placed: [[], []], ready: [false, false], status: 'active', winner: null, moves: [] };
  }
  function cleanShip(ship) {
    if (!ship || !Array.isArray(ship.cells) || !FLEET.includes(ship.cells.length)) return null;
    var cells = ship.cells;
    if (!cells.every(function (p) { return p && Number.isInteger(p.r) && Number.isInteger(p.c) && p.r >= 0 && p.r < SIZE && p.c >= 0 && p.c < SIZE; })) return null;
    var sameRow = cells.every(function (p) { return p.r === cells[0].r; });
    var sameCol = cells.every(function (p) { return p.c === cells[0].c; });
    if (!sameRow && !sameCol) return null;
    var vals = cells.map(function (p) { return sameRow ? p.c : p.r; }).sort(function (a,b) { return a-b; });
    if (vals.some(function (v, i) { return i && v !== vals[i-1] + 1; })) return null;
    return cells.map(function (p) { return { r: p.r, c: p.c }; });
  }
  function apply(s, player, action) {
    if (s.status !== 'active') return { ok: false, error: 'This game is over.' };
    var pi = s.players.indexOf(player);
    if (pi < 0) return { ok: false, error: 'You are not seated at this table.' };
    if (!action || typeof action !== 'object') return { ok: false, error: 'Choose a move.' };
    if (s.phase === 'place') {
      if (s.ready[pi]) return { ok: false, error: 'Your fleet is already placed.' };
      if (action.type === 'ship') {
        var ship = cleanShip(action);
        if (!ship || ship.length !== FLEET[s.placed[pi].length]) return { ok: false, error: 'Place ships of length 5, 4, 3, 3 and 2 in straight lines.' };
        var board = s.fleets[pi];
        if (ship.some(function (p) { return board[p.r][p.c]; })) return { ok: false, error: 'Ships cannot overlap.' };
        ship.forEach(function (p) { board[p.r][p.c] = ship.length; });
        s.placed[pi].push(ship);
        if (s.placed[pi].length === FLEET.length) s.ready[pi] = true;
        if (s.ready[0] && s.ready[1]) { s.phase = 'battle'; s.turn = 0; }
        s.moves.push({ type: 'ship', player: player, count: s.placed[pi].length });
        return { ok: true, state: s, events: [{ type: 'fleet-ready', public: { player: player, ready: s.ready[pi] } }], response: { ready: s.ready[pi] } };
      }
      if (action.type === 'ready' && s.placed[pi].length === FLEET.length) {
        s.ready[pi] = true;
        if (s.ready[0] && s.ready[1]) { s.phase = 'battle'; s.turn = 0; }
        return { ok: true, state: s, events: [{ type: 'fleet-ready', public: { player: player, ready: true } }] };
      }
      return { ok: false, error: 'Place your fleet before battle begins.' };
    }
    if (player !== s.players[s.turn]) return { ok: false, error: "It's not your turn." };
    if (action.type !== 'fire' || !Number.isInteger(action.r) || !Number.isInteger(action.c) || action.r < 0 || action.r >= SIZE || action.c < 0 || action.c >= SIZE)
      return { ok: false, error: 'Choose a square on the ocean.' };
    var target = 1 - s.turn;
    var ownShot = s.shots[s.turn];
    if (ownShot[action.r][action.c]) return { ok: false, error: 'You already fired at that square.' };
    var hit = s.fleets[1 - s.turn][action.r][action.c] !== null;
    ownShot[action.r][action.c] = hit ? 'hit' : 'miss';
    s.moves.push({ type: 'fire', player: player, r: action.r, c: action.c, hit: hit });
    var remaining = s.fleets[target].flat().filter(Boolean).length - s.shots[s.turn].flat().filter(function (x) { return x === 'hit'; }).length;
    if (remaining === 0) { s.status = 'finished'; s.winner = player; }
    else s.turn = 1 - s.turn;
    var events = [{ type: hit ? 'hit' : 'miss', public: { player: player, r: action.r, c: action.c } }];
    var out = { ok: true, state: s, events: events, response: { hit: hit } };
    if (s.status === 'finished') { out.result = { status: 'finished', winners: [player], scores: null, adjustments: [], reason: 'the opposing fleet was sunk' }; events.push({ type: 'end', public: { winners: [player], reason: out.result.reason } }); }
    return out;
  }
  function view(s, viewer) {
    var pi = s.players.indexOf(viewer);
    return { players: s.players, phase: s.phase, turn: s.turn, current: s.status === 'active' && s.phase === 'battle' ? s.players[s.turn] : null,
      status: s.status, winner: s.winner, ready: s.ready, ownFleet: pi >= 0 ? s.fleets[pi] : null,
      incoming: pi >= 0 ? s.shots[1-pi] : null, outgoing: pi >= 0 ? s.shots[pi] : null,
      ownPlaced: pi >= 0 ? s.placed[pi].length : 0, last: s.moves.filter(function (m) { return m.type === 'fire'; }).slice(-1)[0] || null,
      moveCount: s.moves.filter(function (m) { return m.type === 'fire'; }).length };
  }
  return { SIZE: SIZE, FLEET: FLEET, setup: setup, apply: apply, view: view };
})();

GN.games.fleetwood = {
  id: 'fleetwood', name: 'Fleetwood', version: '1.0.0', rulesVersion: 2, minutes: 30,
  description: 'Hide your five-ship fleet on a 10 by 10 ocean, then take turns searching for and sinking the opposing fleet.',
  players: { min: 2, max: 2 }, options: [], anytime: [],
  setup: function (ctx) { return GN.fleetwood.setup(ctx.players); },
  actors: function (s) { return s.status !== 'active' ? [] : (s.phase === 'place' ? s.players.filter(function (p, i) { return !s.ready[i]; }) : [s.players[s.turn]]); },
  apply: GN.fleetwood.apply,
  view: function (s, viewer) { return GN.fleetwood.view(s, viewer); },
  summary: function (s, players) { return s.status === 'finished' ? (players.filter(function (p) { return p.id === s.winner; })[0] || {}).name + ' sunk the fleet' : s.phase === 'place' ? 'Place ships · ' + s.ready.filter(Boolean).length + ' of 2 fleets ready' : s.moves.filter(function (m) { return m.type === 'fire'; }).length + ' shots fired'; },
};
