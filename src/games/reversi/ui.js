/*
 * Reversi in the browser. Dots mark where you may play; pointing at one (or moving to it
 * with the arrow keys) rings the discs that would turn over. Discs flip outwards from the
 * one just placed.
 */
(function () {
  var CSS = [
    '.rv { display: grid; gap: 10px; justify-items: center; }',
    '.rv-frame { width: var(--gn-board); box-sizing: border-box; padding: 12px; }',
    '.rv-board { display: grid; aspect-ratio: 1; gap: 2px; padding: 2px; background: color-mix(in srgb, var(--gn-board-dark) 45%, #000); border-radius: 4px; }',
    '.rv-board > button { position: relative; display: grid; place-items: center; border: 0; padding: 0; min-width: 0; min-height: 0; background: var(--gn-board-dark); cursor: default; touch-action: manipulation; }',
    '.rv-board > button:focus-visible { outline: 3px solid var(--gn-focus); outline-offset: -3px; z-index: 2; }',
    '.rv-board > .rv-can { cursor: pointer; }',
    '.rv-can::before { content: ""; width: 24%; height: 24%; border-radius: 50%; background: var(--gn-highlight); opacity: .8; transition: transform .15s; }',
    '.rv-can:hover::before, .rv-can:focus-visible::before { transform: scale(1.7); opacity: 1; }',
    '.rv-disc { width: 82%; height: 82%; font-size: clamp(14px, 3vw, 24px); }',
    '.rv-last .rv-disc::after { content: ""; width: 22%; height: 22%; border-radius: 50%; background: currentColor; }',
    '.rv-will .rv-disc { outline: 3px solid var(--gn-highlight); outline-offset: 1px; }',
    '.rv-in { animation: rv-in .24s cubic-bezier(.2,1.5,.4,1) both; } @keyframes rv-in { from { transform: scale(1.5); opacity: 0; } to { transform: none; opacity: 1; } }',
    '.rv-to0 { animation: rv-to0 .42s var(--wait) ease-in-out both; } .rv-to1 { animation: rv-to1 .42s var(--wait) ease-in-out both; }',
    '@keyframes rv-to0 { 0% { transform: none; background-color: var(--gn-light); } 49% { transform: scaleX(.05); background-color: var(--gn-light); } 51% { transform: scaleX(.05); background-color: var(--gn-dark); } 100% { transform: none; background-color: var(--gn-dark); } }',
    '@keyframes rv-to1 { 0% { transform: none; background-color: var(--gn-dark); } 49% { transform: scaleX(.05); background-color: var(--gn-dark); } 51% { transform: scaleX(.05); background-color: var(--gn-light); } 100% { transform: none; background-color: var(--gn-light); } }',
    '.rv-bar { display: flex; width: var(--gn-board); height: 10px; border-radius: 5px; overflow: hidden; background: var(--gn-light); box-shadow: 0 0 0 1px rgba(0,0,0,.4); } .rv-bar i { background: var(--gn-dark); transition: width .5s; }',
  ].join('\n');

  function preview(el) {
    var rows = ['......', '..1...', '.0110.', '..010.', '.0001.', '......'], h = '<svg viewBox="0 0 200 150"><rect x="28" y="3" width="144" height="144" rx="5" fill="#120c08"/>';
    rows.forEach(function (row, r) {
      for (var c = 0; c < 6; c++) {
        h += '<rect x="' + (30 + c * 23.5) + '" y="' + (5 + r * 23.5) + '" width="22" height="22" fill="var(--gn-board-dark)"/>';
        if (row[c] !== '.') h += '<circle cx="' + (41 + c * 23.5) + '" cy="' + (16 + r * 23.5) + '" r="8.8" fill="var(--gn-' + (row[c] === '0' ? 'dark' : 'light') + ')" stroke="rgba(0,0,0,.4)"/>';
      }
    });
    el.innerHTML = h + '</svg>';
  }

  function mount(host, api) {
    GNC.css('rv-css', CSS);
    var el = api.el, m = null, v = null, n = 0, grid = null, sending = false, until = 0;
    var bar = el('div', { class: 'gn-scorebar', role: 'list', 'aria-label': 'Discs' }), frame = el('div', { class: 'rv-frame gn-board-frame' });
    var tide = el('div', { class: 'rv-bar', 'aria-hidden': 'true' }, el('i')), help = el('p', { class: 'gn-gamehelp', 'aria-live': 'polite' });
    host.appendChild(el('div', { class: 'rv' }, bar, frame, tide, help));

    function mine() { return m && m.status === 'active' && m.actors.indexOf(api.me) >= 0 && !sending; }
    function who(id) { return api.player(id) || { name: '?' }; }
    function name(i) { return 'abcdefgh'[i % n] + (Math.floor(i / n) + 1); }
    function option(i) { return mine() ? v.legal.filter(function (x) { return x.cell === i; })[0] : null; }
    function show(i) {
      var o = option(i), will = {};
      (o ? o.flips : []).forEach(function (k) { will[k] = true; });
      grid.cells.forEach(function (c, k) { c.classList.toggle('rv-will', !!will[k]); });
    }

    function build() {
      n = v.size;
      GNC.clear(frame);
      grid = GNC.grid(n, n, 'rv-board', pick);
      grid.node.style.gridTemplateColumns = 'repeat(' + n + ', 1fr)';
      grid.node.setAttribute('aria-label', 'Reversi board, ' + n + ' by ' + n);
      grid.node.addEventListener('pointerover', function (e) { var b = e.target.closest('[data-i]'); if (e.pointerType === 'mouse') show(b ? +b.dataset.i : -1); });
      grid.node.addEventListener('pointerleave', function () { show(-1); });
      grid.node.addEventListener('focusin', function (e) { if (e.target.matches(':focus-visible')) show(+e.target.dataset.i); });
      frame.appendChild(grid.node);
    }

    function pick(i) {
      if (!mine()) return;
      var o = option(i);
      if (!o) { help.textContent = v.board[i] === '.' ? 'A disc there would not turn anything over.' : 'That square is taken.'; return; }
      var b = v.board.split(''), t = v.turn;
      b[i] = String(t);
      o.flips.forEach(function (k) { b[k] = String(t); });
      var counts = v.counts.slice();
      counts[t] += o.flips.length + 1; counts[1 - t] -= o.flips.length;
      sending = true;
      api.act({ type: 'place', cell: i }, { hold: 640, draft: Object.assign({}, v, { board: b.join(''), counts: counts, turn: 1 - t, current: v.players[1 - t], legal: [],
        last: { player: api.me, cell: i, flips: o.flips, skipped: false } }) }).then(function () { sending = false; render(); });
    }

    function render(arriving) {
      if (!grid || n !== v.size) build();
      var last = v.last, turned = {};
      if (arriving) last.flips.forEach(function (k) { turned[k] = Math.max(Math.abs(k % n - last.cell % n), Math.abs(Math.floor(k / n) - Math.floor(last.cell / n))); });
      grid.cells.forEach(function (c, i) {
        var x = v.board[i], o = option(i), disc = c.firstChild;
        if (x === '.') GNC.clear(c);
        else {
          if (!disc) { disc = el('span'); c.appendChild(disc); }
          var cls = 'rv-disc gn-tone gn-tone' + x;
          if (arriving && i === last.cell) cls += ' rv-in';
          if (arriving && turned[i]) { cls += ' rv-to' + x; disc.style.setProperty('--wait', turned[i] * 70 + 'ms'); }
          if (arriving || disc.className.indexOf('gn-tone' + x) < 0) disc.className = cls;
        }
        c.className = (o ? 'rv-can' : '') + (last && last.cell === i ? ' rv-last' : '');
        c.setAttribute('aria-label', name(i) + ', ' + (x === '.' ? 'empty' : x === '0' ? 'dark' : 'light') + (o ? ', play here to turn over ' + o.flips.length : ''));
      });
      GNC.plates(bar, api, v.players.map(function (id, t) {
        return { id: id, turn: m.status === 'active' && v.turn === t, score: v.counts[t], note: t ? 'Light' : 'Dark', chip: el('span', { class: 'gn-tone gn-tone-chip gn-tone' + t, 'aria-hidden': 'true' }) };
      }));
      tide.firstChild.style.width = v.counts[0] / (v.counts[0] + v.counts[1]) * 100 + '%';
      if (m.status !== 'active') help.textContent = (v.winner ? who(v.winner).name + ' wins ' : 'A draw, ') + Math.max(v.counts[0], v.counts[1]) + ' to ' + Math.min(v.counts[0], v.counts[1]) + '.';
      else if (last && last.skipped && !sending) help.textContent = who(v.players[1 - v.turn]).name + ' had no move, so ' + (mine() ? 'it’s your turn again.' : who(v.current).name + ' plays again.');
      else help.textContent = mine() ? 'Play on a dot to trap discs between yours.' : who(v.current).name + ' to move.';
    }

    return {
      update: function (match, info) {
        var arriving = GNC.arriving(m, match, info) && !!match.view.last;
        m = match; v = match.view;
        render(arriving);
        if (!arriving) return;
        until = Date.now() + 640;
        api.sound('place'); setTimeout(function () { api.sound('flip'); }, 160);
        if (v.last.player !== api.me) api.announce(who(v.last.player).name + ' played ' + name(v.last.cell) + ' and turned over ' + v.last.flips.length + '.');
      },
      busy: function () { return until - Date.now(); },
      hint: function (a) { GNC.point(grid.cells[a.cell]); show(a.cell); api.announce('Try ' + name(a.cell) + '.'); },
      destroy: function () {},
    };
  }

  GNC.games.reversi = { preview: preview, mount: mount, describe: function (rp, e, who) {
    var p = e.public || {}, n = rp.options && rp.options.size === 'small' ? 6 : 8;
    if (e.type === 'place') return who + ' played ' + 'abcdefgh'[p.cell % n] + (Math.floor(p.cell / n) + 1) + ' and turned over ' + p.flips.length + (p.flips.length === 1 ? ' disc' : ' discs') + (p.skipped ? '. The other side cannot move' : '') + '.';
  } };
})();
