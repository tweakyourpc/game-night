/** Shared faces and controls for card tables. */
GNC.cards = (function () {
  var SUITS = { S: 'Spades', H: 'Hearts', C: 'Clubs', D: 'Diamonds' }, ORDER = 'SHCD', RANKS = 'A23456789TJQK';
  var WORDS = { A: 'Ace', T: 'Ten', J: 'Jack', Q: 'Queen', K: 'King' };
  var PATHS = {
    S: 'M50 6C38 26 10 40 10 62c0 13 10 21 21 21 7 0 12-3 15-8-1 9-4 15-10 19h28c-6-4-9-10-10-19 3 5 8 8 15 8 11 0 21-8 21-21C90 40 62 26 50 6z',
    H: 'M50 92C30 74 8 58 8 35 8 20 19 11 30 11c9 0 16 5 20 13 4-8 11-13 20-13 11 0 22 9 22 24 0 23-22 39-42 57z',
    C: 'M50 6c-12 0-21 9-21 20 0 6 2 11 6 15-3-1-5-2-8-2C15 39 6 48 6 60s9 20 21 20c8 0 15-4 19-10-1 11-4 19-10 24h28c-6-5-9-13-10-24 4 6 11 10 19 10 12 0 21-8 21-20s-9-21-21-21c-3 0-5 1-8 2 4-4 6-9 6-15C71 15 62 6 50 6z',
    D: 'M50 5C60 25 72 38 88 50 72 62 60 75 50 95 40 75 28 62 12 50 28 38 40 25 50 5z',
  };
  function pip(s) { return '<svg class="ce-s ce-' + s + '" viewBox="0 0 100 100" aria-hidden="true"><path d="' + PATHS[s] + '"/></svg>'; }
  function rank(c) { return c[0] === 'T' ? '10' : c[0]; }
  function nameOf(c) { return (WORDS[c[0]] || c[0]) + ' of ' + SUITS[c[1]]; }
  function face(c, actions, eights) {
    var tag = actions ? { 2: '+2', Q: 'Skip', A: 'Turn' }[c[0]] : null, wild = eights && c[0] === '8';
    return '<span class="ce-corner ce-' + c[1] + '">' + rank(c) + pip(c[1]) + '</span>' +
      (wild ? '<span class="ce-wild">' + pip('S') + pip('H') + pip('D') + pip('C') + '</span>' : 'JQK'.indexOf(c[0]) >= 0 ? '<span class="ce-court ce-' + c[1] + '"><b>' + c[0] + '</b>' + pip(c[1]) + '</span>' : '<span class="ce-mid">' + pip(c[1]) + '</span>') +
      (tag ? '<span class="ce-tag">' + tag + '</span>' : '');
  }
  var el = GNC.el;
  function card(c, label, click) {
    var node = el(click ? 'button' : 'span', { type: click ? 'button' : null, role: click ? null : 'img',
      class: 'ce-card' + (c ? '' : ' ce-back'), 'aria-label': label || nameOf(c), onclick: click });
    if (c) node.innerHTML = face(c);
    return node;
  }
  function preview(cards, gap) {
    return function (host) {
      var row = el('div', { class: 'ct-preview', 'aria-hidden': 'true' });
      cards.forEach(function (c, i) {
        var node = card(c, 'Card'), d = i - (cards.length - 1) / 2;
        node.style.marginLeft = (i ? gap : 0) + 'px';
        node.style.transform = 'translateY(' + Math.abs(d) * 6 + 'px) rotate(' + d * 10 + 'deg)';
        row.appendChild(node);
      });
      host.appendChild(row);
    };
  }

  function table(host, api, draw, describe) {
    var m, pending = false, until = 0, local = {};
    var root = el('div', { class: 'ct-table' });
    var bar = el('div', { class: 'gn-scorebar', role: 'list', 'aria-label': 'Players' });
    var body = el('div', { class: 'ct-body' });
    var history = el('p', { class: 'gn-gamehelp', 'aria-live': api.me ? 'polite' : null });
    root.append(bar, history, body);
    host.appendChild(root);

    function name(id) { return (api.player(id) || {}).name || 'Player'; }
    function send(action) {
      if (pending || m.actors.indexOf(api.me) < 0) return;
      pending = true;
      root.setAttribute('aria-busy', 'true');
      api.act(action).then(function () {
        pending = false;
        root.removeAttribute('aria-busy');
      });
    }
    function render() {
      var v = m.view, mine = m.actors.indexOf(api.me) >= 0;
      var focus = body.contains(document.activeElement) && document.activeElement.getAttribute('aria-label');
      var last = v.last && describe(null, { type: v.last.type, public: v.last }, name(v.last.player), name);
      history.textContent = last || '';
      history.hidden = !last;
      var content = draw({ v: v, mine: mine, me: api.me, name: name, scores: function (details) {
        GNC.plates(bar, api, v.players.map(function (id) {
          return Object.assign({ id: id, turn: v.current === id }, details(id));
        }));
      }, send: send, local: local, render: render });
      body.replaceChildren.apply(body, content.filter(Boolean));
      if (focus) {
        var next = Array.from(body.querySelectorAll('button,select')).find(function (b) { return b.getAttribute('aria-label') === focus; });
        if (next) next.focus({ preventScroll: true });
      }
    }
    return {
      update: function (match, info) {
        var changed = GNC.arriving(m, match, info);
        m = match;
        if (changed) {
          local = {};
          until = Date.now() + (m.view.showdown || m.view.last?.reveals?.length > 1 ? 3000 : 1100);
          api.sound('card');
        }
        render();
      },
      busy: function () { return until - Date.now(); },
      hint: function (action) {
        if (action.target) { local.target = action.target; render(); }
        var key = action.card || action.rank || action.from || action.type;
        var node = body.querySelector('[data-choice="' + key + '"]');
        if (node) GNC.point(node);
        if (action.knock) api.toast('Discard the ' + nameOf(action.card) + ' and knock.', 'info');
      },
      destroy: function () {},
    };
  }
  return { suits: SUITS, order: ORDER, ranks: RANKS, words: WORDS, nameOf: nameOf, pip: pip,
    rank: rank, face: face, card: card, preview: preview, table: table };
})();
