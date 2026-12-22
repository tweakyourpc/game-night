/*
 * Four in a Row in the browser. Each column is one large button.
 *   mouse: hovering previews where the disc lands; a click drops it
 *   touch: the first tap previews; tapping the same column again drops it
 *   keyboard: arrows move between columns (with preview); Enter or Space drops
 * Discs are real elements behind a board face with holes in it (a CSS mask), so they fall
 * into place. Your own disc falls at once; the server confirms it.
 */
(function () {
  var COLS = 7, ROWS = 6;
  var CSS = [
    '.f4 { display: grid; gap: 10px; justify-items: center; }',
    '.f4-frame { width: min(100%, 640px, max(300px, calc((100vh - 270px) * 1.16))); box-sizing: border-box; padding: 10px; }',
    '.f4-grid { position: relative; aspect-ratio: 7 / 6; overflow: hidden; border-radius: 6px; background: var(--gn-board-dark); }',
    '.f4-face { position: absolute; inset: 0; z-index: 2; pointer-events: none; background: var(--gn-tex-board); background-color: var(--gn-board-base); -webkit-mask: radial-gradient(circle closest-side, transparent 83%, #000 86%) 0 0 / calc(100% / 7) calc(100% / 6); mask: radial-gradient(circle closest-side, transparent 83%, #000 86%) 0 0 / calc(100% / 7) calc(100% / 6); }',
    '.f4-rims { position: absolute; inset: 0; z-index: 3; pointer-events: none; background: radial-gradient(circle closest-side, transparent 80%, rgba(0,0,0,.5) 82%, rgba(0,0,0,.18) 87%, rgba(255,255,255,.2) 90%, transparent 94%) 0 0 / calc(100% / 7) calc(100% / 6); }',
    '.f4-cols { position: absolute; inset: 0; z-index: 4; display: grid; grid-template-columns: repeat(7, 1fr); }',
    '.f4-col { border: 0; padding: 0; background: none; cursor: pointer; touch-action: manipulation; border-radius: 8px; } .f4-col[aria-disabled=true] { cursor: default; }',
    '.f4-col.f4-sel { background: rgba(255,255,255,.17); } .f4-col:focus-visible { outline: 3px solid var(--gn-focus); outline-offset: -3px; }',
    '.f4-disc { position: absolute; z-index: 1; width: calc(100% / 7); height: calc(100% / 6); display: grid; place-items: center; }',
    '.f4-disc span { width: 88%; height: 88%; border-radius: 50%; display: grid; place-items: center; font-size: clamp(13px, 3.4vw, 28px); font-weight: 700; background-image: var(--gn-tex-piece); box-shadow: inset 0 0 0 .22em rgba(0,0,0,.16), inset 0 -.2em 0 rgba(0,0,0,.2); }',
    '.f4-ghost { opacity: .42; }',
    '.f4-fall { animation: f4-fall var(--ms) both; } @keyframes f4-fall { 0% { transform: translateY(var(--from)); animation-timing-function: cubic-bezier(.45,0,.9,.6); } 68% { transform: none; animation-timing-function: ease-out; } 82% { transform: translateY(-13%); animation-timing-function: ease-in; } 100% { transform: none; } }',
    '.f4-won .f4-disc:not(.f4-win) { filter: brightness(.6) saturate(.7); transition: filter .4s .5s; }',
    '.f4-win span { animation: f4-win .6s .6s ease-in-out infinite alternate; box-shadow: inset 0 0 0 .22em #fff, 0 0 12px 4px var(--gn-highlight); } @keyframes f4-win { to { transform: scale(1.08); } }',
    '.f4-arrows { display: grid; grid-template-columns: repeat(7, 1fr); height: 20px; text-align: center; color: var(--gn-highlight); font-size: 17px; line-height: 18px; } .f4-arrows span { visibility: hidden; } .f4-arrows .on { visibility: visible; }',
  ].join('\n');

  function preview(el) {
    var marks = { 35: 0, 36: 1, 29: 0, 37: 1, 30: 0, 23: 0, 38: 1, 31: 1, 39: 0, 24: 1 };
    var h = '<svg viewBox="0 0 210 160"><rect x="20" y="6" width="170" height="148" rx="10" fill="var(--gn-board-base)"/>';
    for (var i = 0; i < 42; i++) h += '<circle cx="' + (39 + i % 7 * 22) + '" cy="' + (24 + Math.floor(i / 7) * 22.4) + '" r="9" fill="' + (marks[i] === undefined ? 'var(--gn-board-dark)' : 'var(--gn-p' + marks[i] + ')') + '" stroke="rgba(0,0,0,.35)" stroke-width="1.500"/>';
    el.innerHTML = h + '</svg>';
  }

  function mount(host, api) {
    GNC.css('f4-css', CSS);
    var el = api.el, m = null, v = null, sel = -1, hover = -1, sending = false, touch = false, discs = {}, until = 0;
    var bar = el('div', { class: 'gn-scorebar', role: 'list', 'aria-label': 'Players' }), help = el('p', { class: 'gn-gamehelp', 'aria-live': 'polite' });
    var arrows = el('div', { class: 'f4-arrows', 'aria-hidden': 'true' }), cols = el('div', { class: 'f4-cols' });
    var layer = el('div'), grid = el('div', { class: 'f4-grid', role: 'group', 'aria-label': 'Grid, 7 columns by 6 rows' }, layer, el('div', { class: 'f4-face' }), el('div', { class: 'f4-rims' }), cols);
    for (var c = 0; c < COLS; c++) (function (k) {
      arrows.appendChild(el('span', null, '▼'));
      var b = el('button', { type: 'button', class: 'f4-col', 'data-c': k });
      b.addEventListener('click', function (e) { onColumn(k, e); });
      b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { hover = k; aim(); } });
      b.addEventListener('focus', function () { if (!touch && b.matches(':focus-visible')) { sel = k; aim(); } });
      cols.appendChild(b);
    })(c);
    cols.addEventListener('pointerdown', function (e) { touch = e.pointerType !== 'mouse'; }, true);
    cols.addEventListener('pointerleave', function () { hover = -1; aim(); });
    cols.addEventListener('keydown', function (e) {
      var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], next = d && cols.children[Number(e.target.dataset.c) + d];
      if (d) { touch = false; e.preventDefault(); if (next) next.focus(); }
    });
    host.appendChild(el('div', { class: 'f4' }, bar, el('div', { class: 'f4-frame gn-board-frame' }, arrows, grid), help));

    function mine() { return m && m.status === 'active' && m.actors.indexOf(api.me) >= 0 && !sending; }
    function who(id) { return api.player(id) || { color: '#888', text: '#fff', symbol: '?', name: '?' }; }
    function landing(k) { for (var r = ROWS - 1; r >= 0; r--) if (!v.rows[r][k]) return r; return -1; }
    function disc(r, k, id, cls) {
      var p = who(id);
      return el('div', { class: 'f4-disc' + (cls || ''), 'aria-hidden': 'true', style: { left: k / COLS * 100 + '%', top: r / ROWS * 100 + '%' } }, el('span', { style: { backgroundColor: p.color, color: p.text } }, p.symbol));
    }

    /** The preview: an arrow, a lit column and a pale disc where yours would land. */
    function aim() {
      var old = layer.querySelector('.f4-ghost'), k = !v || !mine() ? -1 : hover >= 0 && !touch ? hover : sel;
      if (old) old.remove();
      for (var i = 0; i < COLS; i++) { arrows.children[i].className = i === k ? 'on' : ''; cols.children[i].classList.toggle('f4-sel', i === k); }
      if (k >= 0 && landing(k) >= 0) layer.appendChild(disc(landing(k), k, api.me, ' f4-ghost'));
    }

    function onColumn(k, e) {
      if (!mine()) return;
      if (landing(k) < 0) { api.toast('That column is full.', 'info'); api.sound('bad'); return; }
      if (touch && e.detail !== 0 && sel !== k) { sel = k; api.sound('click'); aim(); return; }      // first tap previews
      var r = landing(k), rows = v.rows.map(function (x) { return x.slice(); });
      rows[r][k] = api.me;
      sending = true; sel = -1;
      api.act({ type: 'drop', col: k }, { hold: 520, draft: Object.assign({}, v, { rows: rows, current: null, last: { player: api.me, row: r, col: k } }) }).then(function () { sending = false; render(); });
    }

    function render(arriving) {
      var win = {}, last = v.last;
      (v.line || []).forEach(function (rc) { win[rc[0] * COLS + rc[1]] = true; });
      for (var i = 0; i < COLS * ROWS; i++) {
        var r = Math.floor(i / COLS), k = i % COLS, id = v.rows[r][k], falls = arriving && last && last.row === r && last.col === k;
        if (discs[i] && (discs[i].who !== id || falls)) { discs[i].node.remove(); delete discs[i]; }
        if (id && !discs[i]) {
          var node = disc(r, k, id);
          if (falls) { node.classList.add('f4-fall'); node.style.setProperty('--from', -(r + 1) * 100 + '%'); node.style.setProperty('--ms', 260 + r * 45 + 'ms'); }
          discs[i] = { who: id, node: node };
          layer.appendChild(node);
        }
        if (discs[i]) discs[i].node.classList.toggle('f4-win', !!win[i]);
      }
      layer.classList.toggle('f4-won', !!v.line);
      for (var c = 0; c < COLS; c++) {
        var tall = v.rows.filter(function (row) { return row[c]; }), top = tall.length ? who(tall[0][c]).name : '';
        cols.children[c].setAttribute('aria-disabled', mine() ? 'false' : 'true');
        cols.children[c].setAttribute('aria-label', 'Column ' + (c + 1) + (tall.length === ROWS ? ', full' : ', ' + (ROWS - tall.length) + ' spaces free') + (top ? ', top disc ' + top : ''));
      }
      GNC.plates(bar, api, v.players.map(function (id) { return { id: id, turn: m.status === 'active' && v.current === id }; }));
      if (m.status !== 'active') help.textContent = v.winner ? who(v.winner).name + ' made four in a row.' : 'The grid is full: a draw.';
      else if (mine()) help.textContent = touch ? 'Tap a column to see where your disc lands, then tap again.' : 'Click a column to drop your disc.';
      else help.textContent = v.current ? who(v.current).name + ' to drop.' : '';
      aim();
    }

    return {
      update: function (match, info) {
        var arriving = GNC.arriving(m, match, info) && !!match.view.last;
        m = match; v = match.view;
        if (sel >= 0 && landing(sel) < 0) sel = -1;
        render(arriving);
        if (!arriving) return;
        until = Date.now() + 520;
        setTimeout(function () { api.sound('drop'); }, 170 + v.last.row * 30);
        if (v.last.player !== api.me) api.announce(who(v.last.player).name + ' dropped in column ' + (v.last.col + 1) + '.');
      },
      busy: function () { return until - Date.now(); },
      hint: function (a) { sel = a.col; hover = -1; aim(); GNC.point(cols.children[a.col]); api.announce('Try column ' + (a.col + 1) + '.'); },
      destroy: function () {},
    };
  }

  GNC.games.fourinarow = { preview: preview, mount: mount };
})();
