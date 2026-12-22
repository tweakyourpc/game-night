/*
 * Crazy Eights in the browser. Your hand is at the bottom, sorted by suit; cards that can
 * be played stand up. Tap one to play it, or the stock to draw. Card faces are this
 * project's own drawings (text and SVG paths).
 */
(function () {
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
  function face(c, actions) {
    var tag = actions ? { 2: '+2', Q: 'Skip', A: 'Turn' }[c[0]] : null, wild = c[0] === '8';
    return '<span class="ce-corner ce-' + c[1] + '">' + rank(c) + pip(c[1]) + '</span>' +
      (wild ? '<span class="ce-wild">' + pip('S') + pip('H') + pip('D') + pip('C') + '</span>' : 'JQK'.indexOf(c[0]) >= 0 ? '<span class="ce-court ce-' + c[1] + '"><b>' + c[0] + '</b>' + pip(c[1]) + '</span>' : '<span class="ce-mid">' + pip(c[1]) + '</span>') +
      (tag ? '<span class="ce-tag">' + tag + '</span>' : '');
  }
  var CSS = [
    '.ce { --cw: clamp(62px, 17vw, 92px); display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; justify-items: center; }',
    '.ce-foes { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; }',
    '.ce-foe { display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 6px; max-width: 100%; } .ce-foe > span { max-width: 100%; }',
    '.ce-fan { display: flex; height: 34px; } .ce-fan i { width: 24px; height: 34px; margin-left: -15px; border-radius: 4px; } .ce-fan i:first-child { margin-left: 0; }',
    '.ce-back, .ce-card.ce-back { background: repeating-linear-gradient(45deg, rgba(255,255,255,.24) 0 2px, transparent 2px 7px), repeating-linear-gradient(-45deg, rgba(255,255,255,.24) 0 2px, transparent 2px 7px), var(--gn-accent); border: 3px solid #fffdf7; box-shadow: 0 1px 3px rgba(0,0,0,.5); box-sizing: border-box; }',
    '.ce-fan .ce-back { border-width: 2px; }',
    '.ce-mat { display: flex; align-items: center; justify-content: center; gap: clamp(14px, 5vw, 40px); padding: 16px 20px; width: min(100%, 620px); box-sizing: border-box; border-radius: var(--gn-radius); background: rgba(0,0,0,.2); }',
    '.ce-card { position: relative; display: block; width: var(--cw); height: calc(var(--cw) * 1.42); border-radius: calc(var(--cw) * .09); border: 0; padding: 0; background: linear-gradient(170deg, #fffefa, #f1ece0); color: #1c1a18; box-shadow: 0 0 0 1px rgba(0,0,0,.28), 0 3px 6px rgba(0,0,0,.4); font-family: var(--gn-font-ui); flex: none; }',
    '.ce-s { fill: #1f2326; display: block; } .ce-s.ce-H, .ce-s.ce-D { fill: #c5202b; } .ce-H, .ce-D { color: #c5202b; } .ce-S, .ce-C { color: #1f2326; }',
    '.ce-corner { position: absolute; left: 6%; top: 4%; display: grid; justify-items: center; font-weight: 700; font-size: calc(var(--cw) * .27); line-height: 1; } .ce-corner .ce-s { width: calc(var(--cw) * .2); }',
    '.ce-mid { position: absolute; left: 32%; right: 12%; top: 36%; } .ce-mid .ce-s { width: 100%; }',
    '.ce-court { position: absolute; left: 34%; right: 9%; top: 24%; bottom: 13%; border: 2px solid currentColor; border-radius: 6px; display: grid; place-items: center; align-content: center; background: repeating-linear-gradient(135deg, rgba(214,168,60,.4) 0 3px, transparent 3px 8px); } .ce-court b { font: 700 calc(var(--cw) * .36)/1 var(--gn-font-display); } .ce-court .ce-s { width: 48%; }',
    '.ce-wild { position: absolute; left: 32%; right: 9%; top: 34%; display: grid; grid-template-columns: 1fr 1fr; gap: 6%; }',
    '.ce-tag { position: absolute; right: 5%; top: 4%; font-size: calc(var(--cw) * .14); font-weight: 700; padding: 2px 5px; border-radius: 99px; background: #1f2326; color: #fff; }',
    '.ce-spot { display: grid; justify-items: center; gap: 6px; font: 600 .85rem/1.2 var(--gn-font-ui); text-align: center; }',
    '.ce-stock { cursor: default; border: 5px solid #fffdf7; } .ce-stock.ce-can { cursor: pointer; box-shadow: 0 0 0 4px var(--gn-highlight), 0 4px 8px rgba(0,0,0,.5); }',
    '.ce-stock.ce-wait { animation: ce-wait .4s ease-in-out infinite alternate; } @keyframes ce-wait { to { transform: translateY(6px) rotate(2deg); } }',
    '.ce-pile { position: relative; width: var(--cw); height: calc(var(--cw) * 1.42); } .ce-pile .ce-card { position: absolute; inset: 0; }',
    '.ce-fly { animation: ce-fly .38s cubic-bezier(.25,.8,.35,1) both; z-index: 5; } @keyframes ce-fly { from { transform: translate(var(--dx, 0), var(--dy, -160px)) rotate(-14deg) scale(.7); } }',
    '.ce-suit { display: flex; align-items: center; gap: 6px; padding: 3px 10px 3px 6px; border-radius: 99px; background: #fffdf7; color: #1f2326; } .ce-suit .ce-s { width: 20px; } .ce-suit.ce-called { box-shadow: 0 0 0 3px var(--gn-highlight); }',
    '.ce-hand { width: 100%; max-width: 900px; min-height: calc(var(--cw) * 1.5); }',
    '.ce-row { display: flex; justify-content: center; padding: 20px 4px 0; } .ce-row + .ce-row { padding-top: 26px; }',
    '.ce-slot { flex: 0 1 calc(var(--cw) + 8px); min-width: 0; } .ce-slot:last-child { flex-shrink: 0; flex-basis: var(--cw); }',
    '.ce-slot .ce-card { cursor: pointer; transition: transform .15s; } .ce-slot .ce-ok { transform: translateY(-14px); box-shadow: 0 0 0 3px var(--gn-highlight), 0 6px 10px rgba(0,0,0,.45); }',
    '.ce-slot .ce-ok:hover { transform: translateY(-24px); } .ce-slot .ce-off { filter: brightness(.82); }',
    '.ce-card:focus-visible { outline: 4px solid var(--gn-focus); outline-offset: 2px; z-index: 6; }',
    '.ce-new { animation: ce-new .45s ease-out both; } @keyframes ce-new { from { transform: translateY(-150px) rotate(8deg); opacity: 0; } }',
    '.ce-no { animation: ce-no .3s; } @keyframes ce-no { 25% { transform: translateX(-6px); } 75% { transform: translateX(6px); } }',
    '.ce-pick { position: fixed; inset: 0; z-index: 40; display: grid; place-items: center; background: rgba(0,0,0,.45); } .ce-pick > div { background: var(--gn-surface); color: var(--gn-surface-text); border-radius: var(--gn-radius); padding: 16px; text-align: center; font-family: var(--gn-font-ui); box-shadow: 0 8px 30px rgba(0,0,0,.5); }',
    '.ce-pick button { width: 68px; height: 68px; margin: 6px; padding: 13px; border-radius: 10px; border: 2px solid var(--gn-line); background: #fffdf7; cursor: pointer; } .ce-pick button:hover, .ce-pick button:focus-visible { border-color: var(--gn-accent); outline: 3px solid var(--gn-focus); }',
  ].join('\n');

  function preview(el) {
    GNC.css('ce-css', CSS);
    el.innerHTML = '<div style="--cw:66px;display:flex;justify-content:center;align-items:center;height:100%">' + ['QH', '2S', '8D', 'KC'].map(function (c, i) {
      return '<span class="ce-card" style="margin-left:' + (i ? -22 : 0) + 'px;transform:rotate(' + (i * 9 - 13) + 'deg) translateY(' + Math.abs(i - 1.5) * 5 + 'px)">' + face(c, true) + '</span>';
    }).join('') + '</div>';
  }

  function mount(host, api) {
    GNC.css('ce-css', CSS);
    var el = api.el, m = null, v = null, sending = false, drawing = false, origin = null, held = null, until = 0;
    var foes = el('div', { class: 'ce-foes', role: 'list', 'aria-label': 'Players' }), help = el('p', { class: 'gn-gamehelp', 'aria-live': 'polite' });
    var stock = el('button', { class: 'ce-card ce-back ce-stock', type: 'button', onclick: draw }), stockNote = el('span'), pile = el('div', { class: 'ce-pile', role: 'img' }), suit = el('span', { class: 'ce-suit' });
    var hand = el('div', { class: 'ce-hand', role: 'group', 'aria-label': 'Your hand' }), pass = el('button', { class: 'gn-btn gn-quiet', type: 'button', onclick: function () { send({ type: 'pass' }); } }, 'Pass');
    host.appendChild(el('div', { class: 'ce' }, foes, el('div', { class: 'ce-mat' }, el('div', { class: 'ce-spot' }, stock, stockNote), el('div', { class: 'ce-spot' }, pile, suit)), help, pass, hand));

    function mine() { return m && m.status === 'active' && m.actors.indexOf(api.me) >= 0 && !sending; }
    function who(id) { return api.player(id) || { name: '?' }; }
    function send(action, opts) { sending = true; render(); return api.act(action, opts).then(function (r) { sending = false; drawing = false; render(); return r; }); }

    function draw() {
      if (!mine() || v.drew) return;
      drawing = true;
      api.sound('card');
      send({ type: 'draw' });
    }
    function play(c, node) {
      if (!mine()) return;
      if (v.hand.playable.indexOf(c) < 0) {
        node.classList.remove('ce-no'); void node.offsetWidth; node.classList.add('ce-no');
        help.textContent = 'You need a ' + SUITS[v.suit].toLowerCase().replace(/s$/, '') + (v.top[0] === '8' ? '' : ', ' + (v.top[0] === 'A' ? 'an ' : 'a ') + (WORDS[v.top[0]] || v.top[0]).toLowerCase()) + ' or an eight.';
        return;
      }
      origin = node.getBoundingClientRect();
      if (c[0] !== '8') return put(c, c[1]);
      var close = function () { box.remove(); };
      var box = el('div', { class: 'ce-pick', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Choose a suit' }, el('div', null, el('strong', null, 'Which suit next?'), el('div', null, ORDER.split('').map(function (s) {
        var b = el('button', { type: 'button', 'aria-label': SUITS[s], onclick: function () { close(); put(c, s); } });
        b.innerHTML = pip(s);
        return b;
      }))));
      box.addEventListener('click', function (e) { if (e.target === box) close(); });
      box.addEventListener('keydown', function (e) { if (e.key === 'Escape') { close(); node.focus(); } else GNC.trap(box, e); });
      host.appendChild(box);
      box.querySelector('button').focus();
    }
    function put(c, s) {
      var left = v.hand.cards.filter(function (x) { return x !== c; }), counts = Object.assign({}, v.counts);
      counts[api.me] = left.length;
      send({ type: 'play', card: c, suit: c[0] === '8' ? s : undefined }, { hold: 400, draft: Object.assign({}, v, { counts: counts, top: c, under: v.under.concat(v.top).slice(-3), suit: s, pile: v.pile + 1,
        current: null, hand: { cards: left, playable: [] }, last: { type: 'play', player: api.me, card: c, suit: s, effect: null, target: null, drawn: 0, left: left.length } }) });
    }

    function sorted(cards) { return cards.slice().sort(function (a, b) { return ORDER.indexOf(a[1]) - ORDER.indexOf(b[1]) || RANKS.indexOf(a[0]) - RANKS.indexOf(b[0]); }); }

    function lastText() {
      var l = v.last;
      if (!l) return '';
      var me = l.player === api.me, n = me ? 'You' : who(l.player).name, target = l.target && (l.target === api.me ? 'you' : who(l.target).name);
      if (l.type === 'draw') return n + ' drew a card' + (l.passed ? ' and could not play.' : '.');
      if (l.type === 'pass') return n + ' passed.';
      return n + ' played the ' + nameOf(l.card) + (l.card[0] === '8' ? ' and called ' + SUITS[l.suit].toLowerCase() : '') + (l.effect === 'draw2' ? ': ' + target + ' drew ' + l.drawn + ' and missed a turn' : l.effect === 'skip' ? ': ' + target + ' missed a turn' : l.effect === 'reverse' ? ': play turns round' : '') + '.';
    }

    function render(arriving) {
      var last = v.last, plates = {};
      var after = v.players.indexOf(api.me), order = v.players.slice(after + 1).concat(v.players.slice(0, after + 1));      // you last, others in playing order
      GNC.clear(foes);
      order.forEach(function (id) {
        var n = v.counts[id], one = el('span'), box = el('div', { class: 'ce-foe', role: 'listitem' }, one);
        GNC.plates(one, api, [{ id: id, turn: m.status === 'active' && v.current === id, score: n, note: n === 1 ? 'last card!' : 'cards' }]);
        one.firstChild.removeAttribute('role');
        if (id !== api.me) {
          var show = v.hands ? sorted(v.hands[id]) : null, fan = el('div', { class: 'ce-fan', 'aria-hidden': 'true' });
          if (show) { fan.style.cssText = '--cw:34px;height:50px'; fan.innerHTML = show.map(function (c, i) { return '<span class="ce-card" style="margin-left:' + (i ? -12 : 0) + 'px">' + face(c) + '</span>'; }).join(''); }
          else for (var k = 0; k < Math.min(n, 14); k++) fan.appendChild(el('i', { class: 'ce-back' }));
          box.appendChild(fan);
        }
        plates[id] = box;
        foes.appendChild(box);
      });
      if (v.players.length > 2 && m.status === 'active') foes.setAttribute('aria-label', 'Players, in order of play' + (v.dir < 0 ? ', reversed' : ''));

      var can = mine() && !v.drew;
      stock.className = 'ce-card ce-back ce-stock' + (can && !v.hand.playable.length ? ' ce-can' : '') + (drawing ? ' ce-wait' : '');
      stock.setAttribute('aria-label', 'Draw a card. ' + v.stock + ' left');
      stock.setAttribute('aria-disabled', can ? 'false' : 'true');
      stockNote.textContent = can ? 'Tap to draw' : v.stock + ' left';

      pile.innerHTML = v.under.map(function (c, i) { return '<span class="ce-card" style="transform:rotate(' + ((c.charCodeAt(0) * 7 + i * 5) % 17 - 8) + 'deg)">' + face(c, v.actions) + '</span>'; }).join('') + '<span class="ce-card">' + face(v.top, v.actions) + '</span>';
      pile.setAttribute('aria-label', 'Top card: ' + nameOf(v.top));
      suit.innerHTML = pip(v.suit);
      suit.appendChild(document.createTextNode(SUITS[v.suit]));
      suit.classList.toggle('ce-called', v.top[0] === '8');
      if (arriving && last.type === 'play') {
        var from = last.player === api.me ? origin : plates[last.player] && plates[last.player].getBoundingClientRect(), to = pile.getBoundingClientRect(), top = pile.lastChild;
        if (from) { top.style.setProperty('--dx', from.left + from.width / 2 - to.left - to.width / 2 + 'px'); top.style.setProperty('--dy', from.top + from.height / 2 - to.top - to.height / 2 + 'px'); }
        top.classList.add('ce-fly');
        origin = null;
      }

      var cards = v.hand || (v.hands && v.hands[api.me]) ? sorted(v.hand ? v.hand.cards : v.hands[api.me]) : null;
      var focused = document.activeElement && hand.contains(document.activeElement) ? document.activeElement.getAttribute('data-card') : null;
      GNC.clear(hand);
      hand.style.display = cards ? '' : 'none';
      if (cards) {
        var rows = cards.length > 13 ? [cards.slice(0, Math.ceil(cards.length / 2)), cards.slice(Math.ceil(cards.length / 2))] : [cards];
        rows.forEach(function (row) {
          hand.appendChild(el('div', { class: 'ce-row' }, row.map(function (c) {
            var ok = mine() && v.hand.playable.indexOf(c) >= 0, fresh = held && held.indexOf(c) < 0;
            var b = el('button', { type: 'button', class: 'ce-card' + (ok ? ' ce-ok' : mine() ? ' ce-off' : '') + (fresh ? ' ce-new' : ''), 'data-card': c, 'aria-label': nameOf(c) + (ok ? ', can be played' : '') });
            b.innerHTML = face(c, v.actions);
            b.addEventListener('click', function () { play(c, b); });
            return el('div', { class: 'ce-slot' }, b);
          })));
        });
        held = cards;
        if (focused) { var f = hand.querySelector('[data-card="' + focused + '"]') || hand.querySelector('.ce-ok') || hand.querySelector('button'); if (f) f.focus(); }
      }
      pass.hidden = !(mine() && v.drew);
      var text = lastText();
      if (m.status !== 'active') help.textContent = v.winners.map(function (id) { return who(id).name; }).join(' and ') + (v.counts[v.winners[0]] ? ' held the lowest cards.' : ' went out.');
      else if (mine()) help.textContent = text + ' ' + (v.drew ? 'Play a raised card or pass.' : v.hand.playable.length ? 'Your turn: play a raised card.' : 'Nothing fits: draw a card.');
      else help.textContent = text + (v.current && !sending ? ' ' + who(v.current).name + ' to play.' : '');
    }

    return {
      update: function (match, info) {
        var before = v && v.moveCount, arriving = GNC.arriving(m, match, info) && !!match.view.last && (match.view.moveCount !== before || (info || {}).reason === 'draft');
        m = match; v = match.view;
        render(arriving);
        if (!arriving) return;
        until = Date.now() + (v.last.effect ? 1100 : 650);
        api.sound(v.last.type === 'pass' ? 'click' : 'card');
        if (v.last.effect === 'draw2') setTimeout(function () { api.sound('bad'); }, 260);
        if (v.last.player !== api.me) api.announce(lastText());
      },
      busy: function () { return until - Date.now(); },
      hint: function (a) {
        if (a.type !== 'play') { GNC.point(a.type === 'draw' ? stock : pass); return; }
        GNC.point(hand.querySelector('[data-card="' + a.card + '"]'));
        api.toast('Try the ' + nameOf(a.card) + (a.suit ? ' and call ' + SUITS[a.suit].toLowerCase() : '') + '.', 'info');
      },
      destroy: function () {},
    };
  }

  GNC.games.eights = { preview: preview, mount: mount, describe: function (rp, e, who, nameOfPlayer) {
    var p = e.public || {};
    if (e.type === 'draw') return who + ' drew a card' + (p.passed ? ' and could not play' : '') + '.';
    if (e.type === 'play') return who + ' played the ' + nameOf(p.card) + (p.card[0] === '8' ? ', calling ' + SUITS[p.suit].toLowerCase() : '') + (p.effect === 'draw2' ? '. ' + nameOfPlayer(p.target) + ' draws ' + p.drawn + ' and misses a turn' : p.effect === 'skip' ? '. ' + nameOfPlayer(p.target) + ' misses a turn' : p.effect === 'reverse' ? '. Play turns round' : '') + '.';
  } };
})();
