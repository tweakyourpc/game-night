(function () {
  var C = GNC.cards, el = GNC.el;
  function describe(rp, event, who, name) {
    var p = event.public;
    if (event.type === 'flip') return who + ' flipped the ' + C.nameOf(p.card) + '.';
    if (event.type !== 'battle') return;
    return (p.reveals.length > 1 || !p.winner ? 'War! ' : '') +
      (p.winner ? name(p.winner) + ' won ' + p.won + ' cards.' : 'Neither player has a card left to break the tie.');
  }
  function draw(t) {
    var v = t.v, battle = v.last && v.last.type === 'battle' ? v.last : null;
    var pairs = battle ? battle.reveals : [], pair = pairs[pairs.length - 1];
    t.scores(function (id) { return { score: v.counts[id], note: 'cards' }; });
    var mat = el('div', { class: 'ct-mat' }, v.players.map(function (id, i) {
      var c = pair ? pair[i] : i === v.first ? v.up : null;
      var card = C.card(c, c ? C.nameOf(c) : 'Face down');
      if (battle && battle.winner === id) card.classList.add('ct-won');
      return el('div', { class: 'ce-spot' }, card, t.name(id));
    }));
    return [
      el('strong', null, v.battles + ' of ' + v.limit + ' battles played'),
      pairs.length > 1 && el('div', { class: 'ct-detail' }, 'Tied on ' + pairs.slice(0, -1).map(function (p) { return C.rank(p[0]); }).join(', ') + ' · Last pair wins the pile'),
      mat,
      v.current && (t.mine ? el('button', { class: 'gn-btn', 'aria-label': 'Flip card', onclick: function () { t.send({ type: 'flip' }); } }, 'Flip card') :
        el('p', { class: 'gn-gamehelp' }, 'Waiting for ' + t.name(v.current) + ' to flip.')),
    ];
  }
  GNC.games.war = { preview: C.preview(['KS', 'KH'], 10), describe: describe,
    mount: function (host, api) { return C.table(host, api, draw, describe); } };
})();
