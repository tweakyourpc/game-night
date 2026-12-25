(function () {
  var C = GNC.cards, el = GNC.el;
  function plural(r) { return ({ A: 'aces', J: 'jacks', Q: 'queens', K: 'kings' }[r] || C.rank(r) + 's'); }
  function describe(rp, event, who, name) {
    if (event.type !== 'ask') return;
    var p = event.public;
    return who + ' asked ' + name(p.target) + ' for ' + plural(p.rank) + '. ' +
      (p.received ? who + ' got ' + p.received + '.' : p.lucky ? 'Go fish! ' + who + ' drew a match.' :
        p.fished ? 'Go fish! No match.' : 'No match. The pond is empty.') +
      (p.books.length ? ' ' + who + ' made a book of ' + plural(p.books[0]) + '.' : '');
  }
  function draw(t) {
    var v = t.v, targets = v.players.filter(function (p) { return p !== t.me && v.counts[p]; });
    t.scores(function (id) {
      return { score: v.books[id].length, note: v.counts[id] + ' in hand · books' };
    });
    var books = v.players.filter(function (p) { return v.books[p].length; }).map(function (p) {
      return el('span', null, t.name(p) + ' collected ' + v.books[p].map(plural).join(', '));
    });
    var parts = [
      el('div', { class: 'ct-mat' }, el('div', { class: 'ce-spot' }, v.stock ? C.card(null, 'Draw pile') : null, 'Pond · ' + v.stock),
        el('strong', null, (13 - v.players.reduce(function (n, p) { return n + v.books[p].length; }, 0)) + ' books left')),
      books.length && el('div', { class: 'ct-row ct-detail' }, books),
    ];
    if (!v.current) return parts;
    if (!t.mine) parts.push(el('strong', null, t.name(v.current) + ' is asking.'));
    else {
      if (targets.indexOf(t.local.target) < 0) t.local.target = targets[0];
      var chooser = targets.length < 2 ? t.name(targets[0]) : el('select', { 'aria-label': 'Ask which player', onchange: function () { t.local.target = this.value; } },
        targets.map(function (p) { return el('option', { value: p, selected: p === t.local.target }, t.name(p)); }));
      parts.push(el('div', { class: 'ct-row' }, el('label', { class: 'ct-row' }, 'Ask ', chooser), 'Choose a rank below.'));
    }
    if (v.hand) parts.push(el('div', { class: 'ct-row ct-hand', role: 'group', 'aria-label': 'Your ranks' },
      C.ranks.split('').map(function (r) {
        var group = v.hand.filter(function (c) { return c[0] === r; });
        if (!group.length) return null;
        var node = C.card(group[0], (t.mine ? 'Ask for ' : '') + plural(r) + ', holding ' + group.length, t.mine ? function () {
          t.send({ type: 'ask', rank: r, target: t.local.target });
        } : null);
        node.dataset.choice = r;
        node.appendChild(el('span', { class: 'ct-rank' }, '×' + group.length));
        return node;
      })));
    return parts;
  }
  GNC.games.gofish = { preview: C.preview(['7S', '7H', '7C', '7D'], -24), describe: describe,
    mount: function (host, api) { return C.table(host, api, draw, describe); } };
})();
