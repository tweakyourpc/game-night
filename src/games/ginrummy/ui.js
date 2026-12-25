(function () {
  var C = GNC.cards, el = GNC.el;
  function describe(rp, event, who) {
    var p = event.public;
    if (event.type === 'pass') return who + ' passed on the first card.';
    if (event.type === 'draw') return who + (p.card ? ' took the ' + C.nameOf(p.card) : ' drew from the stock') + '.';
    if (event.type === 'discard') return who + ' discarded the ' + C.nameOf(p.card) +
      (p.reason === 'gin' ? ' and went gin.' : p.reason === 'knock' || p.reason === 'undercut' ? ' and knocked.' : '.');
    if (event.type === 'deal') return who + ' dealt the next hand.';
  }

  function groups(layout, makeCard) {
    function group(cards, meld) {
      return cards.length ? el('div', { class: 'ct-group' + (meld ? ' ct-meld' : ''), role: 'group',
        'aria-label': meld ? 'Meld' : 'Deadwood' }, cards.map(makeCard)) : null;
    }
    return el('div', { class: 'ct-row ct-hand' }, layout.melds.map(function (g) { return group(g, true); }), group(layout.loose.slice().sort(function (a, b) {
      return C.order.indexOf(a[1]) - C.order.indexOf(b[1]) || C.ranks.indexOf(a[0]) - C.ranks.indexOf(b[0]);
    }), false));
  }

  function draw(t) {
    var v = t.v, show = v.showdown, h = v.hand, chosen = t.local.chosen;
    t.scores(function (id) { return { score: v.scores[id], note: 'points' }; });
    var parts = [el('div', { class: 'ct-detail' }, 'Hand ' + v.number + (v.target ? ' · First to ' + v.target : ' · Single hand'))];
    if (show) {
      parts.push(el('strong', null, show.winner ? t.name(show.winner) + ' scored ' + show.points + ' for ' + show.reason + '.' :
        'Two cards left in the stock. Nobody scores.'));
      v.players.forEach(function (p) {
        var l = show.layouts[p];
        parts.push(el('div', null, t.name(p) + ' · ' + l.deadwood + ' deadwood' +
          (l.layoffs.length ? ' · Laid off ' + l.layoffs.map(C.nameOf).join(', ') : '')));
        parts.push(groups(l, function (c) { return C.card(c); }));
      });
      if (t.mine) parts.push(el('button', { class: 'gn-btn', 'data-choice': 'deal', onclick: function () { t.send({ type: 'deal' }); } }, 'Deal next hand'));
      return parts;
    }
    var offer = v.phase === 'offer' || v.phase === 'second', discard = v.phase === 'discard';
    function pile(from, c, label, available) {
      var active = t.mine && available;
      var node = C.card(c, (active ? 'Draw ' : '') + (c ? C.nameOf(c) : 'from stock'), active ? function () {
        t.send({ type: 'draw', from: from });
      } : null);
      node.dataset.choice = from;
      return el('div', { class: 'ce-spot' }, node, label);
    }
    var mat = el('div', { class: 'ct-mat' }, pile('stock', null, 'Stock · ' + v.stock, !offer && !discard),
      v.top && pile('pile', v.top, 'Discard', v.phase !== 'stock' && !discard));
    if (t.mine && offer) mat.appendChild(el('button', { class: 'gn-btn gn-quiet', 'data-choice': 'pass',
      onclick: function () { t.send({ type: 'pass' }); } }, 'Pass'));
    parts.push(mat);
    var prompt = !t.mine ? t.name(v.current) + (discard ? ' is discarding.' : ' is choosing a card.') :
      offer ? 'Take the face-up card or pass.' : discard ? 'Choose a card to discard.' :
      v.phase === 'stock' ? 'Both players passed. Draw from the stock.' : 'Draw from the stock or take the discard.';
    parts.push(el('strong', null, prompt));
    if (!h) return parts;
    var after = h.discards[chosen];
    var controls = el('div', { class: 'ct-row', 'aria-live': 'polite' },
      after === undefined ? 'Deadwood · ' + h.layout.deadwood : C.nameOf(chosen) + ' leaves ' + after + ' deadwood');
    if (after !== undefined) {
      function button(text, knock) {
        return el('button', { class: 'gn-btn' + (after <= 10 && !knock ? ' gn-quiet' : ''), onclick: function () {
          t.send({ type: 'discard', card: chosen, knock: knock });
        } }, text);
      }
      if (after) controls.appendChild(button('Discard', false));
      if (after <= 10) controls.appendChild(button(after ? 'Discard & knock' : 'Go gin', true));
    }
    parts.push(groups(h.layout, function (c) {
      var active = t.mine && h.discards[c] !== undefined;
      var label = C.nameOf(c) + (t.mine && discard && !active ? ', must keep' : '');
      var node = C.card(c, label, active ? function () { t.local.chosen = c; t.render(); } : null);
      if (active) node.setAttribute('aria-pressed', String(c === chosen));
      node.dataset.choice = c;
      return node;
    }), controls);
    if (h.layout.melds.length) parts.push(el('div', { class: 'ct-detail' }, 'Grouped cards form sets or runs. Loose cards count as deadwood.'));
    return parts;
  }
  GNC.games.ginrummy = { preview: C.preview(['9H', 'TH', 'JH'], -18), describe: describe,
    mount: function (host, api) { return C.table(host, api, draw, describe); } };
})();
