/** Two-player gin. The server finds the lowest deadwood, including legal layoffs. */
var GN = typeof GN !== 'undefined' ? GN : {};
GN.games = GN.games || {};

GN.gin = (function () {
  function rank(c) { return GN.cards.ranks.indexOf(c[0]); }
  function value(c) { return Math.min(10, rank(c) + 1); }

  // Index every candidate by the cards it consumes. A run can be split to free a
  // card for a set. Each end of an exposed run can take a chain of layoffs.
  function solver(hand, exposed) {
    var groups = hand.map(function () { return []; });
    function add(cards, layoff) {
      var mask = 0;
      cards.forEach(function (c) { mask |= 1 << hand.indexOf(c); });
      cards.forEach(function (c) { groups[hand.indexOf(c)].push({ mask: mask, cards: cards, layoff: layoff }); });
    }
    GN.cards.ranks.split('').forEach(function (r) {
      var set = hand.filter(function (c) { return c[0] === r; });
      if (set.length >= 3) add(set);
      if (set.length === 4) set.forEach(function (omit) { add(set.filter(function (c) { return c !== omit; })); });
    });
    function extend(c, step, layoff) {
      var run = layoff ? [] : [c];
      for (var i = rank(c) + step; i >= 0 && i < 13; i += step) {
        var next = GN.cards.ranks[i] + c[1];
        if (hand.indexOf(next) < 0) break;
        run.push(next);
        if (layoff || run.length >= 3) add(run.slice(), layoff);
      }
    }
    hand.forEach(function (c) { extend(c, 1, false); });
    (exposed || []).forEach(function (meld) {
      if (rank(meld[0]) === rank(meld[1])) {
        hand.forEach(function (c) { if (rank(c) === rank(meld[0])) add([c], true); });
      } else {
        extend(meld[0], -1, true);
        extend(meld[meld.length - 1], 1, true);
      }
    });
    var memo = { 0: { deadwood: 0, loose: [], melds: [], layoffs: [] } };
    function solve(mask) {
      if (memo[mask]) return memo[mask];
      var i = 0;
      while (!(mask & (1 << i))) i++;
      var rest = solve(mask ^ (1 << i));
      var best = { deadwood: rest.deadwood + value(hand[i]), loose: [hand[i]].concat(rest.loose),
        melds: rest.melds, layoffs: rest.layoffs };
      groups[i].forEach(function (g) {
        if ((mask & g.mask) !== g.mask) return;
        var tail = solve(mask ^ g.mask);
        if (tail.deadwood >= best.deadwood) return;
        best = { deadwood: tail.deadwood, loose: tail.loose,
          melds: g.layoff ? tail.melds : [g.cards].concat(tail.melds),
          layoffs: g.layoff ? g.cards.concat(tail.layoffs) : tail.layoffs };
      });
      memo[mask] = best;
      return best;
    }
    var all = (1 << hand.length) - 1;
    return function (omit) { return solve(omit === undefined ? all : all ^ (1 << omit)); };
  }

  function choices(hand, blocked) {
    var solve = solver(hand), out = {};
    hand.forEach(function (c, i) { if (c !== blocked) out[c] = solve(i).deadwood; });
    return out;
  }
  return { solver: solver, choices: choices, value: value };
})();

GN.games.ginrummy = (function () {
  var G = GN.gin;
  function deal(ctx, number, scores) {
    var s = GN.cards.deal(ctx, 10);
    s.number = number;
    s.scores = scores;
    s.target = ctx.options.target || 0;
    s.phase = 'offer';
    s.pile = [s.stock.pop()];
    s.blocked = null;
    return s;
  }
  function setup(ctx) {
    var scores = {};
    ctx.players.forEach(function (p) { scores[p] = 0; });
    var s = deal(ctx, 1, scores);
    s.opener = s.turn;
    return s;
  }
  function showdown(s, player, layout, knocked) {
    var other = s.players[1 - s.turn], gin = knocked && layout.deadwood === 0;
    var reply = G.solver(s.hands[other], knocked && !gin ? layout.melds : [])();
    var layouts = {};
    layouts[player] = layout;
    layouts[other] = reply;
    var gap = reply.deadwood - layout.deadwood;
    var undercut = knocked && !gin && gap <= 0;
    var winner = !knocked ? null : undercut ? other : player;
    var points = knocked ? Math.abs(gap) + (gin || undercut ? 25 : 0) : 0;
    if (winner) s.scores[winner] += points;
    s.phase = 'between';
    s.showdown = { layouts: layouts, winner: winner, points: points,
      reason: !knocked ? 'two cards left in the stock' : gin ? 'gin' : undercut ? 'undercut' : 'knock' };
  }

  function apply(s, player, a, ctx) {
    if (s.status !== 'active' || GN.cards.actors(s)[0] !== player) return { ok: false, error: 'Wait for your turn.' };
    var hand = s.hands[player], last = { type: a.type, player: player };
    if (s.phase === 'between') {
      if (a.type !== 'deal') return { ok: false, error: 'Deal the next hand.' };
      var next = deal(ctx, s.number + 1, s.scores);
      next.turn = next.opener = 1 - s.opener;
      next.plies = s.plies;
      return GN.cards.commit(next, last);
    }
    if (a.type === 'pass' && (s.phase === 'offer' || s.phase === 'second')) {
      s.phase = s.phase === 'offer' ? 'second' : 'stock';
      s.turn = 1 - s.turn;
    } else if (a.type === 'draw' && s.phase !== 'discard') {
      if (a.from === 'pile' && s.phase !== 'stock') {
        last.card = s.blocked = s.pile.pop();
        hand.push(last.card);
      } else if (a.from === 'stock' && (s.phase === 'draw' || s.phase === 'stock')) {
        hand.push(s.stock.pop());
      } else return { ok: false, error: 'Choose an available pile.' };
      s.phase = 'discard';
    } else if (a.type === 'discard' && s.phase === 'discard') {
      var at = hand.indexOf(a.card);
      if (at < 0 || a.card === s.blocked) return { ok: false, error: 'Discard a different card from your hand.' };
      if (a.knock !== undefined && typeof a.knock !== 'boolean') return { ok: false, error: 'Invalid knock.' };
      var layout = G.solver(hand)(at);
      if (a.knock && layout.deadwood > 10) return { ok: false, error: 'You need 10 deadwood or less to knock.' };
      hand.splice(at, 1);
      s.pile.push(a.card);
      s.blocked = null;
      last.card = a.card;
      if (a.knock || !layout.deadwood || s.stock.length <= 2) {
        showdown(s, player, layout, a.knock || !layout.deadwood);
        last.reason = s.showdown.reason;
        var done = !s.target || s.players.some(function (p) { return s.scores[p] >= s.target; });
        return GN.cards.commit(s, last, done ? s.scores : null, s.target ? 'first to ' + s.target : last.reason);
      }
      s.phase = 'draw';
      s.turn = 1 - s.turn;
    } else return { ok: false, error: 'Choose a move for this stage of the turn.' };
    return GN.cards.commit(s, last);
  }

  function view(s, viewer) {
    var hand = s.hands[viewer], own = hand && !s.showdown ? {
      cards: hand, layout: G.solver(hand)(), discards: hand.length === 11 ? G.choices(hand, s.blocked) : {},
    } : null;
    return Object.assign(GN.cards.view(s), { hand: own, phase: s.phase, number: s.number, scores: s.scores, target: s.target,
      top: s.pile[s.pile.length - 1] || null, showdown: s.showdown || null });
  }
  return {
    id: 'ginrummy', name: 'Gin Rummy', version: '1.0.0', rulesVersion: 1, minutes: 15,
    description: 'Build runs and sets in a ten-card hand. Knock with ten points or less left over, or go for gin.',
    players: { min: 2, max: 2 },
    options: [{ id: 'target', label: 'Play to', type: 'choice', default: 0,
      choices: [{ value: 0, label: 'One hand' }, { value: 100, label: '100 points' }] }],
    setup: setup, actors: function (s) { return GN.cards.actors(s); }, apply: apply, view: view,
    summary: function (s, players) { return GN.cards.summary(players, s.scores, 'points'); },
  };
})();
