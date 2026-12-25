/*
 * Mancala in the browser. Your pits are the bottom row and your store is on the right.
 * Stones are sown one at a time so a move can be followed; the counts are always shown.
 */
(function () {
  var BEADS = ['#d8503f', '#2f8fc4', '#e7b53a', '#4aa36a', '#9a63c7', '#e9e1d2'];
  var CSS = [
    '.mc-coach { width: min(100%, 680px); font-family: var(--gn-font-ui); }',
    '.mc-coach .gn-row { justify-content: center; } .mc-coach label { min-height: 44px; cursor: pointer; }',
    '.mc-notes:not(:empty) { padding: 4px 16px; background: var(--gn-surface); color: var(--gn-surface-text); border-radius: var(--gn-radius); overflow-wrap: anywhere; }',
    '.mc-notes p { margin: 10px 0; } .mc-notes p + p { border-top: 1px solid var(--gn-line); padding-top: 10px; }',
    '.mc-pit[data-number]::before { content: attr(data-number); position: absolute; left: 0; top: -4px; z-index: 1; color: #20201b; background: #fff4cf; font: bold 12px/18px var(--gn-font-ui); width: 18px; border-radius: 50%; }',
    '.mc { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; justify-items: center; }',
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

  function stones(n) { return n + (n === 1 ? ' stone' : ' stones'); }

  // Number both rows from the viewer's left, just like the accessible pit labels.
  function explain(v, api) {
    var l = v.last, own = l.player === api.me, p = api.player(l.player);
    var who = own ? 'You' : p.bot ? 'The computer' : p.name;
    var home = 7 * l.seat + 6, end = l.path[l.path.length - 1];
    var store = own ? 'your store on the right' : p.bot ? 'the computer’s store on the left' : 'the store on the left';
    var gained = l.path.filter(function (x) { return x === home; }).length;
    var lines = [who + ' sowed ' + stones(l.stones) + ' from ' + (own ? 'bottom pit ' : 'top pit ') + (own ? l.pit + 1 : 6 - l.pit) + '.'];
    if (l.capture) {
      lines.push('The last stone landed in an empty pit on the same side. It took ' + stones(l.capture.stones - 1) +
        ' from the opposite pit. All ' + l.capture.stones + ' went into ' + store + '.');
    } else if (l.again) {
      lines.push('The last stone landed in ' + store + ', so ' + (own ? 'you go again.' : p.bot ? 'the computer goes again.' : p.name + ' goes again.'));
    } else if (gained) {
      lines.push((gained === 1 ? 'One stone is' : stones(gained) + ' are') + ' safe in ' + store + '.');
    }
    if (l.path.some(function (x, i) { return i && (l.path[i - 1] + 1) % 14 !== x; }))
      lines.push('Sowing skips the opposing store.');
    if (v.status === 'finished') {
      var swept = l.swept.reduce(function (n, pair) { return n + pair[1]; }, 0);
      lines.push('One row is empty, so play ends.' + (swept ? ' The remaining ' + stones(swept) + ' went to ' +
        (Math.floor(l.swept[0][0] / 7) === v.players.indexOf(api.me) ? 'your store.' : 'the opposing store.') : ''));
    } else if (!l.again && !l.capture) {
      if (Math.floor(end / 7) !== l.seat) lines.push('The last stone landed across the board, so the turn passes.');
      else if (v.pits[end] === 1) lines.push('The opposite pit was empty, so there was no capture. The turn passes.');
      else lines.push('The last pit already held stones, so there was no capture. The turn passes.');
    }
    if (p.bot) {
      if (l.reason === 'only') lines.push('This was its only nonempty pit.');
      else if (l.reason === 'random') lines.push('On Easy, the computer sometimes picks at random. It did this time.');
      else if (l.depth) {
        var look = l.depth === 1 ? 'It compared the immediate results' : 'It looked up to ' + l.depth + ' moves ahead';
        lines.push(look + ' for the best lead in stored stones.' + (l.reason === 'close' ? ' It picked a move close to its best.' : ''));
      }
    }
    return lines.join(' ');
  }

  function coach(api, spots) {
    var el = api.el, synth = window.speechSynthesis;
    var supported = !!(synth && window.SpeechSynthesisUtterance);
    var novice = el('input', { type: 'checkbox' }), voice = el('input', { type: 'checkbox', disabled: !supported });
    var transcript = el('div', { class: 'mc-notes', 'aria-live': 'polite', 'aria-relevant': 'additions' });
    var speak = el('label', { class: 'gn-check', hidden: true }, voice, supported ? 'Read aloud' : 'Speech unavailable');
    var repeat = el('button', { class: 'gn-link', hidden: true, onclick: function () { stop(); say(latest()); } }, 'Repeat');
    var node = el('div', { class: 'mc-coach', hidden: true },
      el('div', { class: 'gn-row gn-wrap' }, el('label', { class: 'gn-check' }, novice, 'Novice mode'), speak, repeat), transcript);
    var intro = 'Pick a bottom pit. Drop one stone in each spot toward your store on the right. Finish there to play again.';
    var history = [], seen = -1, speaking = null, timer, release, queue = [];
    function latest() { return history.length ? history[history.length - 1] : intro; }
    function finishReading() {
      clearTimeout(timer);
      speaking = null;
      if (queue.length) return readNext();
      if (release) { release(); release = null; }
    }
    function stop() {
      if (!speaking) return;
      queue = [];
      finishReading();
      synth.cancel();
    }
    function failed() {
      queue = [];
      stop();
      repeat.hidden = true;
      voice.checked = false;
      api.toast('Speech is unavailable. You can still read each move below the board.', 'info');
    }
    function say(text) {
      if (!voice.checked || !novice.checked) return;
      // Keep individual utterances short for mobile voices. Never cut off the previous turn.
      queue.push.apply(queue, text.match(/[^.]+\.?/g).map(function (sentence) { return sentence.trim(); }).filter(Boolean));
      if (!speaking) readNext();
    }
    function readNext() {
      try {
        var u = new SpeechSynthesisUtterance(queue.shift());
        u.lang = 'en-US';
        u.onend = function () { if (speaking === u) finishReading(); };
        u.onerror = function () { if (speaking === u) failed(); };
        speaking = u;
        timer = setTimeout(failed, 15000);
        synth.speak(u);
      } catch { failed(); }
    }
    function show(text) {
      if (!novice.checked) return;
      if (transcript.firstChild && transcript.firstChild.textContent === intro) GNC.clear(transcript);
      while (transcript.children.length >= 3) transcript.firstChild.remove();
      transcript.appendChild(el('p', null, text));
    }
    novice.onchange = function () {
      stop();
      speak.hidden = !novice.checked;
      voice.checked = false;
      repeat.hidden = true;
      spots.forEach(function (pit, i) {
        if (i === 6 || i === 13) return;
        if (novice.checked) pit.dataset.number = i < 6 ? i + 1 : 13 - i;
        else delete pit.dataset.number;
      });
      GNC.clear(transcript);
      (history.length ? history : [intro]).forEach(show);
    };
    voice.onchange = function () { stop(); repeat.hidden = !voice.checked; say(latest()); };
    return {
      node: node, stop: stop,
      update: function (v, info) {
        if (!api.me || v.players.indexOf(api.me) < 0 || info.reason === 'draft' || info.reason === 'revert') return;
        node.hidden = false;
        if (!v.last || v.moveCount <= seen) return;
        seen = v.moveCount;
        var text = explain(v, api);
        history.push(text);
        if (history.length > 3) history.shift();
        show(text);
        say(text);
      },
      wait: function () { if (speaking) return new Promise(function (resolve) { release = resolve; }); },
    };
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
    var guide = coach(api, spots);
    host.appendChild(el('div', { class: 'mc' }, bar, board, help, guide.node));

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
        guide.update(v, info || {});
        if (arriving && v.last.player !== api.me) api.announce(who(v.last.player).name + ' sowed ' + v.last.stones + ' from pit ' + (v.last.pit + 1) +
          (v.last.capture ? ' and captured ' + v.last.capture.stones : '') + (v.last.again ? ', and goes again' : '') + '.');
      },
      busy: function () { return until - Date.now(); },
      hint: function (a) { GNC.point(spots[a.pit]); api.announce('Try pit ' + (a.pit + 1) + '.'); },
      waitForCoach: guide.wait,
      destroy: function () { finish(); guide.stop(); },
    };
  }

  GNC.games.mancala = { preview: preview, mount: mount, describe: function (rp, e, who) {
    var p = e.public || {};
    if (e.type === 'sow') return who + ' sowed ' + p.stones + (p.stones === 1 ? ' stone' : ' stones') + ' from pit ' + (p.pit + 1) + (p.capture ? ', capturing ' + p.capture.stones : '') + (p.again ? ', and goes again' : '') + '.';
  } };
})();
