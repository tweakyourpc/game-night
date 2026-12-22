(function () {
  var SIZE = 10, FLEET = [5, 4, 3, 3, 2], SHIPS = ['carrier', 'battleship', 'cruiser', 'submarine', 'destroyer'], LETTERS = 'ABCDEFGHIJ';
  var CSS = '.fleet{display:grid;gap:14px;justify-items:center}.fleet-grid{display:grid;grid-template-columns:repeat(11,minmax(0,1fr));grid-template-rows:repeat(11,minmax(0,1fr));width:min(94vw,620px);aspect-ratio:1;border:2px solid var(--gn-highlight);border-radius:var(--gn-radius);overflow:hidden;background:var(--gn-board-base);box-shadow:var(--gn-frame)}.fleet-cell,.fleet-label{display:flex;align-items:center;justify-content:center;min-width:0;min-height:0;padding:0;border:1px solid color-mix(in srgb,var(--gn-highlight) 45%,transparent);background:transparent;color:var(--gn-p0);font:600 clamp(9px,2.3vw,16px) var(--gn-font-ui)}.fleet-cell{cursor:pointer}.fleet-label{font-size:clamp(8px,2vw,14px);color:#fff;background:color-mix(in srgb,var(--gn-board-base) 82%,#000)}.fleet-cell:disabled{cursor:default}.fleet-cell:focus-visible{outline:3px solid var(--gn-focus);outline-offset:-3px;z-index:1}.fleet-cell.ship{background:color-mix(in srgb,var(--gn-p0) 48%,var(--gn-board-base))}.fleet-cell.hit{background:#b94a35;color:white}.fleet-cell.miss{color:#fff;background:color-mix(in srgb,var(--gn-board-base) 70%,#000)}.fleet-help{text-align:center;font-family:var(--gn-font-ui);min-height:1.4em;margin:0}';
  function inject() { if (!document.getElementById('fleet-css')) { var s = document.createElement('style'); s.id = 'fleet-css'; s.textContent = CSS; document.head.appendChild(s); } }
  function preview(el) { el.innerHTML = '<svg viewBox="0 0 120 120" aria-hidden="true"><rect x="8" y="8" width="104" height="104" rx="6" fill="var(--gn-board-base)" stroke="var(--gn-highlight)" stroke-width="2"/><path d="M18.4 8v104M28.8 8v104M39.2 8v104M49.6 8v104M60 8v104M70.4 8v104M80.8 8v104M91.2 8v104M101.6 8v104M8 18.4h104M8 28.8h104M8 39.2h104M8 49.6h104M8 60h104M8 70.4h104M8 80.8h104M8 91.2h104M8 101.6h104" stroke="var(--gn-highlight)" opacity=".6"/><rect x="20" y="21" width="39" height="7" rx="3" fill="var(--gn-p0)"/><circle cx="83" cy="67" r="4" fill="#b94a35"/><circle cx="49" cy="84" r="3" fill="var(--gn-muted)"/></svg>'; }
  function mount(host, api) {
    inject(); var el = api.el, m = null, v = null, axis = 'h', sending = false, root = el('div', { class: 'fleet' }), bar = el('div', { class: 'gn-scorebar', role: 'list', 'aria-label': 'Players' }), controls = el('div', { class: 'gn-actions' }), board = el('div', { class: 'fleet-grid', role: 'grid', 'aria-label': 'Ocean grid' }), help = el('p', { class: 'fleet-help', 'aria-live': 'polite' });
    root.appendChild(bar); root.appendChild(controls); root.appendChild(board); root.appendChild(help); host.appendChild(root);
    function seat(id) { return api.player(id) || { color: '#888', text: '#fff', symbol: '?' }; }
    function mine() { return m && m.status === 'active' && m.actors.indexOf(api.me) >= 0 && !sending; }
    function send(action) { if (!mine()) return; sending = true; render(); api.act(action).then(function (r) { sending = false; if (r.ok) api.sound('click'); render(); }); }
    function render() {
      GNC.clear(bar); v.players.forEach(function (id, i) { var p = seat(id); bar.appendChild(el('span', { class: 'gn-score' + (m.actors.indexOf(id) >= 0 ? ' gn-turn' : ''), role: 'listitem' }, el('span', { class: 'gn-seat-chip', style: { background: p.color, color: p.text } }, p.symbol), p.name + (v.ready[i] ? ' · ready' : ''))); });
      GNC.clear(controls);
      if (v.phase === 'place' && mine()) {
        var turn = el('button', { type: 'button', class: 'gn-btn gn-quiet' }, 'Direction: ' + (axis === 'h' ? 'horizontal' : 'vertical')); turn.addEventListener('click', function () { axis = axis === 'h' ? 'v' : 'h'; render(); }); controls.appendChild(turn);
      }
      GNC.clear(board);
      var placing = v.phase === 'place' && mine(), firing = v.phase === 'battle' && mine(), own = v.ownFleet || [], marks = v.phase === 'place' ? own : v.outgoing || [];
      board.appendChild(el('span', { class: 'fleet-label fleet-corner', 'aria-hidden': 'true' }, ''));
      for (var hc = 0; hc < SIZE; hc++) board.appendChild(el('span', { class: 'fleet-label', role: 'columnheader', 'aria-label': 'Column ' + LETTERS[hc] }, LETTERS[hc]));
      for (var r = 0; r < SIZE; r++) {
        board.appendChild(el('span', { class: 'fleet-label', role: 'rowheader', 'aria-label': 'Row ' + (r + 1) }, String(r + 1)));
        for (var c = 0; c < SIZE; c++) {
        var val = (marks[r] || [])[c], cls = 'fleet-cell' + (v.phase === 'place' && val ? ' ship' : '') + (val === 'hit' ? ' hit' : '') + (val === 'miss' ? ' miss' : '');
        var b = el('button', { class: cls, type: 'button', role: 'gridcell', disabled: !(placing || firing) || (firing && !!val), 'aria-label': LETTERS[c] + (r + 1) + (val ? ', ' + (val === 'hit' ? 'hit' : val === 'miss' ? 'miss' : 'ship') : ', empty') });
        if (val === 'hit') b.textContent = '×'; else if (val === 'miss') b.textContent = '•';
        (function (rr, cc) { b.addEventListener('click', function () { if (placing) { var len = FLEET[v.ownPlaced], cells = []; for (var n = 0; n < len; n++) cells.push({ r: rr + (axis === 'v' ? n : 0), c: cc + (axis === 'h' ? n : 0) }); send({ type: 'ship', cells: cells }); } else if (firing) send({ type: 'fire', r: rr, c: cc }); }); })(r,c);
        board.appendChild(b);
        }
      }
      if (m.status === 'finished') help.textContent = v.winner === api.me ? 'You sank the fleet. You win!' : seat(v.winner).name + ' sank your fleet.';
      else if (v.phase === 'place') help.textContent = placing ? 'Place your ' + SHIPS[v.ownPlaced] + ' (' + FLEET[v.ownPlaced] + ' squares), ' + (v.ownPlaced + 1) + ' of ' + FLEET.length + '.' : 'Waiting for ' + v.players.filter(function (p, i) { return !v.ready[i]; }).map(function (p) { return seat(p).name; }).join(' and ') + ' to place ships.';
      else help.textContent = firing ? 'Choose a square on the opposing ocean.' : 'Waiting for ' + seat(v.current).name + ' to fire.';
    }
    return { update: function (match) { m = match; v = match.view; render(); }, destroy: function () {} };
  }
  GNC.games.fleetwood = { preview: preview, mount: mount, describe: function (rp, e, who) {
    var p = e.public || {};
    if (e.type === 'fleet-ready') return who + (p.ready ? '’s fleet is ready.' : ' placed a ship.');
    if (e.type === 'hit' || e.type === 'miss') return who + ' fired at ' + LETTERS[p.c] + (p.r + 1) + ': ' + (e.type === 'hit' ? 'a hit.' : 'a miss.');
  } };
})();
