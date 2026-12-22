/**
 * Fivefold opponent. For every way of holding the dice it works out the average worth
 * of the best box after one more roll, against what that box usually earns.
 */
var GN = typeof GN !== 'undefined' ? GN : {};
GN.bots = GN.bots || {};

GN.bots.fivefold = (function () {
  // roughly what a box earns in a well-played game: the price of using it up now
  var USUAL = { ones: 2.1, twos: 5.3, threes: 8.6, fours: 12.2, fives: 15.7, sixes: 19.2, threeKind: 21.7, fourKind: 13.1,
    fullHouse: 22.6, smallStraight: 29.5, largeStraight: 32.7, fiveKind: 16.9, chance: 22 };
  var ROLLS = [];

  /** Every distinct result of rolling n dice, with how often it comes up. */
  function results(n) {
    if (ROLLS[n]) return ROLLS[n];
    var out = [];
    (function build(face, left, dice, ways) {
      if (face === 7) { if (!left) out.push({ dice: dice, p: ways / Math.pow(6, n) }); return; }
      for (var k = 0, w = ways; k <= left; k++) {
        build(face + 1, left - k, dice.concat(Array(k).fill(face)), w);
        w = w * (left - k) / (k + 1);
      }
    })(1, n, [], 1);
    return (ROLLS[n] = out);
  }

  /** The best open box for these dice, and how much better than usual it is. */
  function bestBox(card, dice, plain) {
    var F = GN.fivefold, top = null;
    F.CATEGORIES.forEach(function (c) {
      if (card[c] !== null) return;
      var pts = F.score(c, dice), i = F.UPPER.indexOf(c), v = pts - (plain ? 0 : USUAL[c]);
      if (!plain && i >= 0) v += (pts - 3 * (i + 1)) * 0.45;       // on or off the pace for the upper bonus
      if (!top || v > top.v) top = { cat: c, v: v, pts: pts };
    });
    return top;
  }

  return {
    choose: function (state, me, ctx) {
      var level = GN.level(ctx.level), card = state.cards[me], dice = state.dice, plain = level === 'easy';
      if (!dice) return { type: 'roll' };
      var now = bestBox(card, dice, plain), take = { type: 'score', category: now.cat, zero: now.pts === 0 };
      if (!state.rollsLeft) return take;
      var best = { v: now.v, hold: null };
      if (plain) {
        // easy: keep the commonest face and throw the rest, unless the dice already pay well
        if (now.pts >= 25) return take;
        var n = {}, face = dice[0];
        dice.forEach(function (d) { n[d] = (n[d] || 0) + 1; if (n[d] >= n[face]) face = d; });
        var hold = dice.map(function (d) { return d === face; });
        return hold.every(Boolean) ? take : { type: 'roll', hold: hold };
      }
      var seen = {};
      for (var mask = 0; mask < 31; mask++) {
        var kept = dice.filter(function (d, i) { return mask & (1 << i); }), key = kept.slice().sort().join('');
        if (seen[key]) continue;
        seen[key] = true;
        var avg = results(5 - kept.length).reduce(function (sum, r) { return sum + r.p * bestBox(card, kept.concat(r.dice)).v; }, 0);
        if (state.rollsLeft === 2 && level === 'hard') avg += 0.6 * (5 - kept.length);       // a second roll still to come
        if (avg > best.v) best = { v: avg, hold: dice.map(function (d, i) { return !!(mask & (1 << i)); }) };
      }
      return best.hold ? { type: 'roll', hold: best.hold } : take;
    },
  };
})();
