/*
 * Mancala in the browser. Your pits are the bottom row and your store is on the right.
 * Stones are sown one at a time so a move can be followed; the counts are always shown.
 */
(function () {
  var BEADS = ['#d8503f', '#2f8fc4', '#e7b53a', '#4aa36a', '#9a63c7', '#e9e1d2'];
  var CSS = [
    '.mc { display: grid; gap: 12px; justify-items: center; }',
    '.mc-board { width: min(100%, 860px); padding: clamp(8px, 2vw, 18px); display: grid; grid-template-columns: 1.15fr repeat(6, 1fr) 1.15fr; grid-template-rows: 1fr 1fr; gap: clamp(4px, 1.1vw, 12px); }',
    '.mc-pit { position: relative; border: 0; padding: 0; margin: 0; min-width: 0; aspect-ratio: 3 / 4; border-radius: 46%; color: #fff; font: inherit;',
    '  background: radial-gradient(ellipse at 50% 38%, rgba(0,0,0,.36), rgba(0,0,0,.6)); box-shadow: inset 0 6px 12px rgba(0,0,0,.6), 0 1px 0 rgba(255,255,255,.22); touch-action: manipulation; }',
    '@media (min-width: 700px) { .mc-pit { aspect-ratio: 1; border-radius: 50%; } }',
    '.mc-store { grid-row: 1 / span 2; aspect-ratio: auto; border-radius: clamp(20px, 5vw, 44px); }',
    '.mc-pit.mc-can { cursor: pointer; outline: 3px solid var(--gn-highlight); outline-offset: 0; }',
    '.mc-pit.mc-can:hover { filter: brightness(1.25); }',
    '.mc-pit:focus-visible { outline: 4px solid var(--gn-focus); outline-offset: 2px; }',
    '.mc-pit.mc-lit { box-shadow: inset 0 6px 12px rgba(0,0,0,.5), 0 0 0 3px var(--gn-highlight), 0 0 14px var(--gn-highlight); }',
    '.mc-beads { position: absolute; inset: 13% 10% 25%; pointer-events: none; }',
    '.mc-store .mc-beads { inset: 7% 12% 15%; }',
    '.mc-beads i { position: absolute; width: var(--d); aspect-ratio: 1; border-radius: 50%; transform: translate(-50%, -50%);',
    '  background-image: radial-gradient(circle at 32% 28%, rgba(255,255,255,.85), rgba(255,255,255,.1) 34%, rgba(0,0,0,.28) 100%); box-shadow: 0 2px 2px rgba(0,0,0,.5); }',
    '.mc-beads .mc-in { animation: mc-in .16s ease-out; } @keyframes mc-in { from { transform: translate(-50%, -190%) scale(1.25); } }',
    '.mc-n { position: absolute; left: 50%; bottom: 5%; transform: translateX(-50%); min-width: 1.7em; padding: 1px 5px; border-radius: 99px; background: rgba(0,0,0,.72); font: 700 clamp(12px, 2vw, 18px)/1.35 var(--gn-font-numbers); text-align: center; pointer-events: none; box-sizing: border-box; }',
    '.mc-store .mc-n { font-size: clamp(16px, 3vw, 28px); bottom: 3%; }',
  ].join('\n');

  /** Where bead i of n sits in its pit, as percentages: a sunflower spiral. */
  function spot(i, n, tall) {
    var a = i * 2.39996, r = n < 2 ? 0 : 42 * Math.sqrt((i + 0.35) / Math.max(n, 7));
    return { x: 50 + r * Math.cos(a), y: 50 + r * Math.sin(a) * (tall ? 1.12 : 1) };
  }

  function preview(el) {
    var h = '<svg viewBox="0 0 260 130"><rect x="6" y="18" width="248" height="94" rx="26" fill="var(--gn-board-base)"/>', pits = [4, 4, 0, 5, 5, 1], k = 0;
    var bowl = function (x, y, rx, ry, n) {
      h += '<rect x="' + (x - rx) + '" y="' + (y - ry) + '" width="' + rx * 2 + '" height="' + ry * 2 + '" rx="' + rx + '" fill="rgba(0,0,0,.5)"/>';
      for (var i = 0; i < n; i++) { var s = spot(i, n); h += '<circle cx="' + (x + (s.x - 50) * rx / 42) + '" cy="' + (y + (s.y - 50) * ry / 46) + '" r="4.4" fill="' + BEADS[k++ % 6] + '" stroke="rgba(0,0,0,.35)"/>'; }
    };
    bowl(27, 65, 14, 36, 7); bowl(233, 65, 14, 36, 10);
    pits.forEach(function (n, i) { bowl(62 + i * 27.2, 43, 12, 15, n); bowl(62 + i * 27.2, 87, 12, 15, pits[5 - i]); });
    el.innerHTML = h + '</svg>';
  }

  function mount(host, api) {
    GNC.css('mc-css', CSS);
    var el = api.el, m = null, v = null, sending = false, timers = [], until = 0, shown = [];
    var bar = el('div', { class: 'gn-scorebar', role: 'list', 'aria-label': 'Stores' }), help = el('p', { class: 'gn-gamehelp', 'aria-live': 'polite' });
    var board = el('div', { class: 'mc-board gn-board-frame', role: 'group', 'aria-label': 'Mancala board' });
    // screen places in sowing order: 0-5 the near row, 6 the near store, 7-12 the far row, 13 the far store
    var spots = [];
    for (var k = 0; k < 14; k++) (function (place) {
      var store = place === 6 || place === 13;
      var pit = el(store ? 'div' : 'button', { class: 'mc-pit' + (store ? ' mc-store' : ''), role: store ? 'img' : null, type: store ? null : 'button',
        style: { gridColumn: store ? (place === 6 ? '8' : '1') : String(place < 6 ? place + 2 : 14 - place), gridRow: store ? '1 / span 2' : place < 6 ? '2' : '1' } },
      el('span', { class: 'mc-beads', 'aria-hidden': 'true' }), el('span', { class: 'mc-n', 'aria-hidden': 'true' }));
      if (!store && place < 6) pit.addEventListener('click', function () { pick(place); });
      if (!store && place > 6) { pit.tabIndex = -1; pit.setAttribute('aria-disabled', 'true'); }
      spots.push(pit);
    })(k);
    [13, 12, 11, 10, 9, 8, 7, 6, 0, 1, 2, 3, 4, 5].forEach(function (p) { board.appendChild(spots[p]); });
    host.appendChild(el('div', { class: 'mc' }, bar, board, help));

    function seat() { return v.players.indexOf(api.me) === 1 ? 1 : 0; }
    function real(place) { return (place + 7 * seat()) % 14; }
    function mine() { return m && m.status === 'active' && m.actors.indexOf(api.me) >= 0 && !sending; }
    function who(id) { return api.player(id) || { name: '?' }; }

    function setPit(place, n, drop) {
      var node = spots[place].firstChild, store = place === 6 || place === 13;
      spots[place].lastChild.textContent = String(n);
      if (shown[place] === n && node.childNodes.length === n) return;
      shown[place] = n;
      while (node.childNodes.length > n) node.lastChild.remove();
      while (node.childNodes.length < n) node.appendChild(el('i', { style: { backgroundColor: BEADS[(node.childNodes.length * 5 + place * 3) % 6] } }));
      node.style.setProperty('--d', (n > 12 ? 24 : n > 7 ? 29 : 36) * (store ? 0.95 : 1) + '%');
      Array.prototype.forEach.call(node.childNodes, function (b, i) { var s = spot(i, n, store); b.style.left = s.x + '%'; b.style.top = (store ? 50 + (s.y - 50) * 0.8 : s.y) + '%'; });
      if (drop && node.lastChild) { var last = node.lastChild; last.classList.remove('mc-in'); void last.offsetWidth; last.classList.add('mc-in'); }
    }
    function setAll(pits) { for (var i = 0; i < 14; i++) setPit(i, pits[real(i)]); }

    /** ms per stone, and for the whole move. */
    function pace(path) { return GNC.calm() ? 0 : Math.min(190, (api.me ? 2400 : 1000) / (path.length + 2)); }
    function length(path) { return Math.round(pace(path) * (path.length + 2)); }

    function finish() { timers.forEach(clearTimeout); timers = []; until = 0; spots.forEach(function (s) { s.classList.remove('mc-lit'); }); }

    /** Sow visibly from the pits before the move, then settle on the pits after it. */
    function sowing(before, last, after) {
      var step = pace(last.path), p = before.slice(), start = last.seat * 7 + last.pit, place = function (x) { return (x + 7 * seat()) % 14; };
      if (!step) { setAll(after); api.sound('stone'); return; }
      p[start] = 0;
      setAll(p);
      spots[place(start)].classList.add('mc-lit');
      last.path.forEach(function (x, i) {
        timers.push(setTimeout(function () {
          p[x]++;
          setPit(place(x), p[x], true);
          spots.forEach(function (s, j) { s.classList.toggle('mc-lit', j === place(x)); });
          api.sound('stone');
        }, step * (i + 1)));
      });
      if (last.capture) timers.push(setTimeout(function () {
        [last.capture.from, last.capture.opposite].forEach(function (x) { spots[place(x)].classList.add('mc-lit'); });
        api.sound('capture');
      }, step * (last.path.length + 0.6)));
      until = Date.now() + length(last.path);
      timers.push(setTimeout(function () { finish(); setAll(after); if (last.again) api.sound('score'); }, length(last.path)));
    }

    function pick(place) {
      if (!mine()) return;
      var n = v.pits[real(place)];
      if (!n) { help.textContent = 'That pit is empty.'; return; }
      finish();
      // the same sowing the server will do: skip the other store; a last stone in an empty own pit captures
      var s = v.turn, pits = v.pits.slice(), at = real(place), hand = n, path = [], capture = null;
      pits[at] = 0;
      while (hand) { at = (at + 1) % 14; if (at === (s ? 6 : 13)) continue; pits[at]++; hand--; path.push(at); }
      var home = s ? 13 : 6, again = at === home;
      if (!again && Math.floor(at / 7) === s && pits[at] === 1 && pits[12 - at]) {
        capture = { from: at, opposite: 12 - at, stones: pits[12 - at] + 1 };
        pits[home] += capture.stones; pits[at] = 0; pits[12 - at] = 0;
      }
      sending = true;
      api.act({ type: 'sow', pit: place }, { hold: length(path) + 60, draft: Object.assign({}, v, { pits: pits, current: null,
        last: { player: api.me, seat: s, pit: place, stones: n, path: path, capture: capture, again: again, swept: [] } }) }).then(function () { sending = false; render(); });
    }

    function render() {
      var last = v.last;
      spots.forEach(function (s, i) {
        var store = i === 6 || i === 13, n = v.pits[real(i)], can = i < 6 && mine() && n > 0;
        s.classList.toggle('mc-can', can);
        if (i < 6) s.setAttribute('aria-disabled', can ? 'false' : 'true');
        s.setAttribute('aria-label', (store ? who(v.players[real(i) === 13 ? 1 : 0]).name + '’s store' : (i < 6 ? 'Near' : 'Far') + ' pit ' + (i < 6 ? i + 1 : 13 - i)) + ', ' + n + (n === 1 ? ' stone' : ' stones'));
      });
      GNC.plates(bar, api, v.players.map(function (id, o) { return { id: id, turn: m.status === 'active' && v.current === id, score: v.pits[o ? 13 : 6] }; }));
      if (m.status !== 'active') help.textContent = v.winner ? who(v.winner).name + ' gathered the most stones.' : 'Level: a draw.';
      else if (last && last.again && v.current === last.player) help.textContent = (last.player === api.me ? 'Last stone in your store: go again!' : who(last.player).name + ' goes again.');
      else if (mine()) help.textContent = 'Choose one of your pits, in the bottom row.';
      else help.textContent = v.current ? who(v.current).name + ' to sow.' : '';
    }

    return {
      update: function (match, info) {
        var before = v && v.pits, arriving = GNC.arriving(m, match, info) && match.view.last && before && before.join() !== match.view.pits.join();
        m = match; v = match.view;
        finish();
        if (arriving) sowing(before, v.last, v.pits); else setAll(v.pits);
        render();
        if (arriving && v.last.player !== api.me) api.announce(who(v.last.player).name + ' sowed ' + v.last.stones + ' from pit ' + (v.last.pit + 1) +
          (v.last.capture ? ' and captured ' + v.last.capture.stones : '') + (v.last.again ? ', and goes again' : '') + '.');
      },
      busy: function () { return until - Date.now(); },
      hint: function (a) { GNC.point(spots[a.pit]); api.announce('Try pit ' + (a.pit + 1) + '.'); },
      destroy: finish,
    };
  }

  GNC.games.mancala = { preview: preview, mount: mount, describe: function (rp, e, who) {
    var p = e.public || {};
    if (e.type === 'sow') return who + ' sowed ' + p.stones + (p.stones === 1 ? ' stone' : ' stones') + ' from pit ' + (p.pit + 1) + (p.capture ? ', capturing ' + p.capture.stones : '') + (p.again ? ', and goes again' : '') + '.';
  } };
})();
