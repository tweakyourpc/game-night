/*
 * Sea Battle in the browser.
 *   placing: drag a ship to move it, tap a selected ship (or press R) to turn it, or let
 *            Shuffle arrange the fleet; nothing is sent until "Set sail"
 *   firing:  tap a square in the enemy waters; arrow keys and Enter work too
 * Ships are drawn as SVG hulls. Spectators and replays see both waters without the ships
 * that are still hidden.
 */
(function () {
  var N = 10, FLEET = [5, 4, 3, 3, 2], NAMES = ['Galleon', 'Frigate', 'Brig', 'Cutter', 'Sloop'];
  var CSS = [
    '.sb { display: grid; gap: 10px; }',
    '.sb-seas { display: flex; flex-wrap: wrap; gap: 14px 22px; justify-content: center; align-items: flex-start; }',
    '.sb-sea { flex: 1 1 300px; max-width: min(460px, max(300px, calc(100vh - 330px))); min-width: 0; }',
    '.sb-sea h3 { margin: 0 0 6px; font: 600 1rem/1.3 var(--gn-font-ui); text-align: center; }',
    '.sb-frame { padding: 0 8px 8px 0; display: grid; grid-template: 20px 1fr / 20px 1fr; color: #fff; font: 600 10px/1 var(--gn-font-ui); }',
    '.sb-cols { grid-area: 1 / 2; display: grid; grid-template-columns: repeat(10, 1fr); place-items: center; } .sb-rows { grid-area: 2 / 1; display: grid; grid-template-rows: repeat(10, 1fr); place-items: center; }',
    '.sb-water { grid-area: 2 / 2; position: relative; aspect-ratio: 1; border-radius: 4px; overflow: hidden; background: radial-gradient(circle at 30% 20%, rgba(255,255,255,.2), transparent 55%), repeating-linear-gradient(172deg, rgba(255,255,255,.06) 0 3px, transparent 3px 11px), linear-gradient(160deg, #2f7ea3, #16465f); }',
    '.sb-grid { position: absolute; inset: 0; display: grid; grid-template: repeat(10, 1fr) / repeat(10, 1fr); }',
    '.sb-grid > button { position: relative; border: 0; padding: 0; min-width: 0; min-height: 0; background: none; box-shadow: inset 0 0 0 .5px rgba(255,255,255,.3); display: grid; place-items: center; touch-action: manipulation; cursor: default; }',
    '.sb-grid > button:focus-visible { outline: 3px solid var(--gn-focus); outline-offset: -2px; z-index: 3; }',
    '.sb-live > button:not(.sb-shot) { cursor: crosshair; } .sb-live > button:not(.sb-shot):hover { background: rgba(255,255,255,.35); }',
    '.sb-placing > button { touch-action: none; cursor: pointer; }',
    '.sb-miss::after { content: ""; width: 30%; height: 30%; border-radius: 50%; background: #e8f4fa; box-shadow: 0 0 0 2px rgba(10,40,60,.5); }',
    '.sb-hit::after { content: ""; width: 62%; height: 62%; background: #ff4b2b; clip-path: polygon(50% 0, 62% 30%, 95% 15%, 74% 45%, 100% 62%, 68% 66%, 70% 100%, 48% 74%, 22% 96%, 30% 64%, 0 55%, 30% 40%, 12% 8%, 42% 28%); }',
    '.sb-hit { background: rgba(120,10,0,.35) !important; }',
    '.sb-newest { box-shadow: inset 0 0 0 2px var(--gn-highlight) !important; }',
    '.sb-boom::after { animation: sb-boom .5s cubic-bezier(.2,1.6,.4,1); } @keyframes sb-boom { from { transform: scale(0) rotate(-60deg); } }',
    '.sb-aim { background: var(--gn-highlight) !important; animation: sb-aim .5s ease-in-out infinite alternate; } @keyframes sb-aim { from { opacity: .35; } to { opacity: .8; } }',
    '.sb-ship { position: absolute; pointer-events: none; overflow: visible; transition: left .12s, top .12s; }',
    '.sb-ship .hull { fill: #8a5a33; stroke: #2d190b; stroke-width: 1; } .sb-ship .deck { fill: #c8935a; } .sb-ship .mast { fill: #f6efdc; stroke: #2d190b; stroke-width: .6; }',
    '.sb-ship.sb-sunk { opacity: .85; } .sb-sunk .hull { fill: #3d2f29; } .sb-sunk .deck { fill: #5b4a42; } .sb-sunk .mast { fill: #8b8078; }',
    '.sb-ship.sb-picked .hull { stroke: var(--gn-highlight); stroke-width: 2.4; }',
    '.sb-fleet { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 10px; list-style: none; margin: 8px 0 0; padding: 0; font: 500 .8rem/1.3 var(--gn-font-ui); } .sb-fleet li { display: flex; align-items: center; gap: 3px; }',
    '.sb-fleet i { width: 7px; height: 7px; border-radius: 2px; background: currentColor; } .sb-fleet .down { opacity: .65; text-decoration: line-through; } .sb-fleet .down i { background: #ff6a4d; }',
    '@media (max-width: 700px) { .sb-own { flex: 0 1 230px; } .sb-own .sb-fleet { display: none; } }',
  ].join('\n');

  function cells(s, i) { var out = []; for (var k = 0; k < FLEET[i]; k++) out.push(s.v ? (s.r + k) * N + s.c : s.r * N + s.c + k); return out; }

  /** Seen from above: bow to the right (or down), sails along the deck. */
  function hull(n) {
    var L = n * 20, s = '<path class="hull" d="M3 5 C2 8 2 12 3 15 C10 18.500 ' + (L - 22) + ' 18.500 ' + (L - 14) + ' 17 Q' + (L - 5) + ' 14 ' + (L - 1) + ' 10 Q' + (L - 5) + ' 6 ' + (L - 14) + ' 3 C' + (L - 22) + ' 1.500 10 1.500 3 5z"/>' +
      '<path class="deck" d="M6 7v6h' + (L - 24) + 'q7-1 10-3q-3-2-10-3z"/>';
    for (var k = 0; k < n - 1; k++) s += '<path class="mast" d="M' + (14 + k * 20) + ' 3.500q7 6.500 0 13q-3.500-6.500 0-13z"/>';
    return s;
  }
  function shipSvg(i, s, cls) {
    var n = FLEET[i];
    return '<svg class="sb-ship ' + (cls || '') + '" viewBox="0 0 ' + (s.v ? '20 ' + n * 20 : n * 20 + ' 20') + '" preserveAspectRatio="none" aria-hidden="true" style="left:' + s.c * 10 + '%;top:' + s.r * 10 + '%;width:' + (s.v ? 1 : n) * 10 + '%;height:' + (s.v ? n : 1) * 10 + '%">' +
      (s.v ? '<g transform="matrix(0 1 1 0 0 0)">' : '<g>') + hull(n) + '</g></svg>';
  }

  function preview(el) {
    var h = '<svg viewBox="0 0 240 150"><rect width="240" height="150" fill="#1d5a78"/>', put = function (i, x, y, down) { return '<g class="sb-ship' + (down ? ' sb-sunk' : '') + '" transform="translate(' + x + ' ' + y + ')">' + hull(FLEET[i]) + '</g>'; };
    GNC.css('sb-css', CSS);
    for (var i = 1; i < 12; i++) h += '<path d="M' + i * 20 + ' 0v150M0 ' + i * 20 + 'h240" stroke="rgba(255,255,255,.25)" stroke-width=".7"/>';
    h += put(0, 20, 40) + put(2, 140, 80) + put(4, 60, 100, true);
    [[70, 110, 1], [90, 110, 1], [150, 30, 0], [190, 50, 0], [30, 90, 0], [150, 90, 1]].forEach(function (s) { h += s[2] ? '<path d="M' + (s[0] - 6) + ' ' + (s[1] - 6) + 'l12 12m0-12l-12 12" stroke="#ff4b2b" stroke-width="5" stroke-linecap="round"/>' : '<circle cx="' + s[0] + '" cy="' + s[1] + '" r="4.500" fill="#e8f4fa"/>'; });
    el.innerHTML = h + '</svg>';
  }

  function cellName(i) { return 'ABCDEFGHIJ'[i % N] + (Math.floor(i / N) + 1); }

  function mount(host, api) {
    GNC.css('sb-css', CSS);
    var el = api.el, m = null, v = null, sending = false, aim = -1, until = 0, plan = null, picked = -1, seas = {}, layout = '';
    var bar = el('div', { class: 'gn-scorebar', role: 'list', 'aria-label': 'Players' }), area = el('div', { class: 'sb-seas' });
    var help = el('p', { class: 'gn-gamehelp', 'aria-live': 'polite' }), tools = el('div', { class: 'gn-row gn-wrap', style: { justifyContent: 'center' } });
    host.appendChild(el('div', { class: 'sb' }, bar, help, area, tools));

    function seat() { return v.players.indexOf(api.me); }
    function foe() { return v.players[1 - Math.max(0, seat())]; }
    function who(id) { return api.player(id) || { name: '?' }; }
    function mine() { return m && m.status === 'active' && m.actors.indexOf(api.me) >= 0 && !sending; }
    function placing() { return seat() >= 0 && v.phase === 'place' && !v.placed[api.me]; }

    /** One stretch of water: {node, title, ships, grid, fleet}. */
    function sea(id, cls, pick) {
      var g = GNC.grid(N, N, 'sb-grid', pick), ships = el('div'), title = el('h3'), fleet = el('ul', { class: 'sb-fleet' });
      var label = function (text) { return el('span', { 'aria-hidden': 'true' }, text); };
      var node = el('section', { class: 'sb-sea ' + cls }, title, el('div', { class: 'sb-frame gn-board-frame' },
        el('div', { class: 'sb-cols' }, 'ABCDEFGHIJ'.split('').map(label)), el('div', { class: 'sb-rows' }, FLEET.concat(FLEET).map(function (x, i) { return label(String(i + 1)); })),
        el('div', { class: 'sb-water' }, ships, g.node)), fleet);
      area.appendChild(node);
      return (seas[id] = { node: node, title: title, ships: ships, grid: g, fleet: fleet });
    }

    function paint(id, hidden, fresh) {
      var s = seas[id], w = v.waters[id], own = id === api.me, last = v.last && v.last.at === id ? v.last : null;
      var all = v.fleets ? v.fleets[id] : own && v.mine && v.mine.ships, html = '', down = {};
      w.sunk.forEach(function (x) { down[x.i] = x.ship; });
      FLEET.forEach(function (n, i) { var ship = down[i] || (all && all[i]); if (ship) html += shipSvg(i, ship, down[i] ? 'sb-sunk' : ''); });
      s.ships.innerHTML = html;
      s.title.textContent = hidden;
      s.grid.node.setAttribute('aria-label', hidden);
      s.grid.cells.forEach(function (c, i) {
        var x = w.shots[i], is = last && last.cell === i;
        c.className = (x === '.' ? '' : 'sb-shot ' + (x === 'x' ? 'sb-hit' : 'sb-miss')) + (is ? ' sb-newest' : '') + (is && fresh ? ' sb-boom' : '') + (id === foe() && aim === i ? ' sb-aim' : '');
        c.setAttribute('aria-label', cellName(i) + (x === 'x' ? ', hit' : x === 'o' ? ', miss' : ''));
      });
      GNC.clear(s.fleet);
      FLEET.forEach(function (n, i) {
        s.fleet.appendChild(el('li', { class: down[i] ? 'down' : '' }, Array.apply(null, Array(n)).map(function () { return el('i', { 'aria-hidden': 'true' }); }), ' ' + NAMES[i], down[i] ? el('span', { class: 'gn-sr' }, ', sunk') : null));
      });
    }

    // ------------------------------------------------------------ placing the fleet
    function key() { return 'sb.fleet.' + m.id; }
    function clear(i, ship) {
      if (ship.r < 0 || ship.c < 0 || (ship.v ? ship.r : ship.c) + FLEET[i] > N || (ship.v ? ship.c : ship.r) >= N) return false;
      var taken = {};
      plan.forEach(function (s, k) { if (k !== i && s) cells(s, k).forEach(function (x) { taken[x] = true; }); });
      return !cells(ship, i).some(function (x) { return taken[x]; });
    }
    function shuffle() {
      plan = [null, null, null, null, null];
      FLEET.forEach(function (n, i) {
        var s;
        do { s = { r: Math.floor(Math.random() * N), c: Math.floor(Math.random() * N), v: Math.random() < 0.5 }; } while (!clear(i, s));
        plan[i] = s;
      });
      picked = -1;
    }
    function shipAt(x) { for (var i = 0; i < 5; i++) if (cells(plan[i], i).indexOf(x) >= 0) return i; return -1; }
    function put(i, r, c, turn) {
      var n = FLEET[i], down = turn ? !plan[i].v : plan[i].v;
      var s = { r: Math.max(0, Math.min(down ? N - n : N - 1, r)), c: Math.max(0, Math.min(down ? N - 1 : N - n, c)), v: down };
      if (!clear(i, s)) return false;
      plan[i] = s;
      GNC.store.set(key(), JSON.stringify(plan));
      paintPlan();
      return true;
    }
    function turn() {
      if (picked < 0) return api.toast('Choose a ship first.', 'info');
      var s = plan[picked];
      // turning may need a little room: try nearby squares before giving up
      for (var d = 0; d < 5; d++) if (put(picked, s.r - (s.v ? 0 : d), s.c - (s.v ? d : 0), true)) return api.sound('click');
      api.toast('No room to turn there. Move the ship first.', 'info');
    }
    function paintPlan() {
      var s = seas[api.me];
      s.ships.innerHTML = plan.map(function (x, i) { return shipSvg(i, x, i === picked ? 'sb-picked' : ''); }).join('');
      s.grid.node.setAttribute('aria-label', 'Your waters. Choose a ship, then the square for its first end. Press R to turn it.');
      s.title.textContent = 'Place your fleet';
      s.grid.cells.forEach(function (c, i) { var k = shipAt(i); c.setAttribute('aria-label', cellName(i) + (k >= 0 ? ', ' + NAMES[k] + (k === picked ? ', selected' : '') : '')); });
    }
    function placeListeners(g) {
      var held = null;
      g.node.classList.add('sb-placing');
      var at = function (e) { var b = document.elementFromPoint(e.clientX, e.clientY); b = b && b.closest('[data-i]'); return b && g.node.contains(b) ? +b.dataset.i : -1; };
      g.node.addEventListener('pointerdown', function (e) {
        var x = at(e), i = x < 0 || !plan ? -1 : shipAt(x);
        if (i < 0) return;
        held = { i: i, was: picked === i, dr: Math.floor(x / N) - plan[i].r, dc: x % N - plan[i].c, moved: false, from: x };
        picked = i; paintPlan();
      });
      g.node.addEventListener('pointermove', function (e) {
        var x = held ? at(e) : -1;
        if (x < 0 || (x === held.from && !held.moved)) return;
        if (put(held.i, Math.floor(x / N) - held.dr, x % N - held.dc)) held.moved = true;
      });
      var up = function () { if (held && held.moved) api.sound('place'); else if (held && held.was) turn(); g.skip = !!held; held = null; };
      g.node.addEventListener('pointerup', up); g.node.addEventListener('pointercancel', up);
      g.node.addEventListener('keydown', function (e) { if (e.key === 'r' || e.key === 'R') turn(); });
    }
    function pickPlace(x) {
      var g = seas[api.me].grid;
      if (g.skip) { g.skip = false; return; }                // the pointer handlers have dealt with it
      if (!placing() || sending) return;
      var i = shipAt(x);
      if (i >= 0) { if (i === picked) return turn(); picked = i; api.sound('click'); return paintPlan(); }
      if (picked >= 0) { if (put(picked, Math.floor(x / N), x % N)) api.sound('place'); else api.toast('Another ship is in the way.', 'info'); }
    }
    function sail(e) {
      e.currentTarget.disabled = true;
      sending = true;
      var placed = Object.assign({}, v.placed), ships = plan.map(function (s) { return { r: s.r, c: s.c, v: s.v }; });
      placed[api.me] = true;
      api.sound('splash');
      api.act({ type: 'place', ships: ships }, { draft: Object.assign({}, v, { placed: placed, mine: { ships: ships } }),
        retry: function (x) { return x.view.phase === 'place' && !x.view.placed[api.me]; } }).then(function () { sending = false; render(); });
    }

    // ------------------------------------------------------------ the battle
    function fire(x) {
      if (!mine() || v.phase !== 'fire') return;
      if (v.waters[foe()].shots[x] !== '.') { api.toast('You have already fired there.', 'info'); return; }
      sending = true; aim = x;
      render();
      api.sound('drop');
      api.act({ type: 'fire', cell: x }).then(function () { sending = false; aim = -1; render(); });
    }

    function render(fresh) {
      var want = seat() < 0 ? 'watch' : placing() ? 'place' : 'fight';
      if (want !== layout) {
        layout = want; GNC.clear(area); seas = {};
        if (want === 'watch') v.players.forEach(function (id) { sea(id, '', function () {}); });
        else if (want === 'place') placeListeners(sea(api.me, '', pickPlace).grid);
        else { sea(foe(), 'sb-foe', fire); sea(api.me, 'sb-own', function () {}); }
      }
      GNC.clear(tools);
      GNC.plates(bar, api, v.players.map(function (id) {
        return { id: id, turn: m.status === 'active' && (v.phase === 'place' ? !v.placed[id] : v.current === id), score: v.phase === 'fire' ? 5 - v.waters[id].sunk.length : null,
          note: v.phase === 'fire' ? 'afloat' : v.placed[id] ? 'ready' : 'placing' };
      }));
      if (want === 'place') {
        if (!plan) {
          try { plan = JSON.parse(GNC.store.get(key()) || 'null'); } catch (e) { plan = null; }
          if (!plan || plan.length !== 5 || !plan.every(function (s, i) { return s && clear(i, s); })) shuffle();
        }
        paintPlan();
        tools.appendChild(el('button', { class: 'gn-btn gn-quiet', onclick: function () { shuffle(); GNC.store.set(key(), JSON.stringify(plan)); paintPlan(); api.sound('roll'); } }, 'Shuffle'));
        tools.appendChild(el('button', { class: 'gn-btn gn-quiet', onclick: turn }, 'Turn ship'));
        tools.appendChild(el('button', { class: 'gn-btn gn-go', disabled: sending, onclick: sail }, 'Set sail'));
        help.textContent = 'Drag ships to move them. Tap a selected ship to turn it.';
        return;
      }
      v.players.forEach(function (id) {
        paint(id, seat() >= 0 ? (id === api.me ? 'Your fleet' : who(id).name + '’s waters') : who(id).name + '’s waters', fresh);
      });
      if (seas[foe()]) seas[foe()].grid.node.classList.toggle('sb-live', mine() && v.phase === 'fire');
      if (m.status !== 'active') help.textContent = v.winner ? who(v.winner).name + ' sank the whole fleet.' : '';
      else if (v.phase === 'place') help.textContent = 'Waiting for ' + v.players.filter(function (id) { return !v.placed[id]; }).map(function (id) { return who(id).name; }).join(' and ') + ' to place ships.';
      else help.textContent = (v.last ? shotText(v.last) + ' ' : '') + (aim >= 0 ? 'Firing at ' + cellName(aim) + '…' : mine() ? 'Choose a square to fire at.' : v.current ? who(v.current).name + ' is aiming.' : '');
    }
    function shotText(l) {
      var you = l.player === api.me;
      return (you ? 'You' : who(l.player).name) + (l.sank !== null ? ' sank ' + (l.at === api.me ? 'your ' : 'the ') + NAMES[l.sank] + '!' : l.hit ? ' hit at ' + cellName(l.cell) + '!' : ' missed at ' + cellName(l.cell) + '.');
    }

    return {
      update: function (match, info) {
        var was = v && v.fired, arriving = GNC.arriving(m, match, info) && match.view.fired > (was || 0);
        m = match; v = match.view;
        if (arriving) aim = -1;
        render(arriving);
        if (!arriving) return;
        until = Date.now() + 750;
        api.sound(v.last.hit ? 'boom' : 'splash');
        api.announce(shotText(v.last));
      },
      busy: function () { return until - Date.now(); },
      hint: function (a) {
        if (a.type === 'fire') { GNC.point(seas[foe()].grid.cells[a.cell]); api.announce('Try ' + cellName(a.cell) + '.'); }
        else if (a.ships && placing()) { plan = a.ships.map(function (s) { return { r: s.r, c: s.c, v: !!s.v }; }); picked = -1; paintPlan(); }
      },
      destroy: function () {},
    };
  }

  GNC.games.seabattle = { preview: preview, mount: mount, describe: function (rp, e, who) {
    var p = e.public || {};
    if (e.type === 'ready') return who + '’s fleet is at sea.';
    if (e.type === 'fire') return who + ' fired at ' + cellName(p.cell) + ': ' + (p.sank !== null && p.sank !== undefined ? 'the ' + NAMES[p.sank] + ' is sunk!' : p.hit ? 'a hit.' : 'a miss.');
  } };
})();
