/*
 * Dots and Boxes in the browser. The picture is SVG; every undrawn line has a large,
 * labelled button on top of it.
 *   mouse: hover previews the line; click draws it
 *   touch: first tap previews; tapping the same line again draws it
 *   keyboard: Tab to a line (its label names the two dots), Enter or Space draws it
 * Claimed boxes show the owner's initials and symbol as well as their colour.
 */
(function () {
  var ROWS_LABEL = '123456789';
  var COLS_LABEL = 'ABCDEFGHIJ';
  var CSS = [
    '.dt { display: grid; gap: 10px; justify-items: center; }',
    '.dt-frame { box-sizing: border-box; width: var(--gn-board); padding: 8px; border-radius: var(--gn-radius); background: var(--gn-tex-surface); background-color: var(--gn-surface); box-shadow: var(--gn-frame); }',
    '.dt-board { position: relative; width: 100%; }',
    '.dt-board svg { display: block; width: 100%; height: auto; }',
    '.dt-dot { fill: var(--gn-surface-text); }',
    '.dt-guide { stroke: var(--gn-line); stroke-width: .04; stroke-dasharray: .08 .12; }',
    '.dt-under { stroke: var(--gn-surface-text); stroke-width: .15; stroke-linecap: round; }',
    '.dt-line { stroke-width: .09; stroke-linecap: round; }',
    '.dt-halo { stroke: var(--gn-highlight); stroke-width: .26; stroke-linecap: round; opacity: .75; }',
    '.dt-new { stroke-dasharray: 1.2; stroke-dashoffset: 1.2; animation: dt-draw .35s ease-out forwards; }',
    '@keyframes dt-draw { to { stroke-dashoffset: 0; } }',
    '.dt-preview { stroke-width: .12; stroke-linecap: round; stroke-dasharray: .14 .1; opacity: .9; }',
    '.dt-box rect { rx: .06; }',
    '.dt-box text { font-family: var(--gn-font-ui); font-weight: 700; text-anchor: middle; dominant-baseline: central; }',
    '.dt-box.dt-fresh { transform-box: fill-box; transform-origin: center; animation: dt-pop .4s cubic-bezier(.2,1.5,.4,1) both; }',
    '@keyframes dt-pop { from { transform: scale(.2); opacity: 0; } to { transform: none; opacity: 1; } }',
    '.dt-hit { position: absolute; border: 0; padding: 0; background: transparent; cursor: pointer; border-radius: 8px; touch-action: manipulation; }',
    '.dt-hit:hover:not(:disabled), .dt-hit.dt-sel { background: rgba(0,0,0,.06); }',
    '.dt-hit:focus-visible { outline: 3px solid var(--gn-focus); outline-offset: -2px; }',
    '.dt-hit:disabled { cursor: default; }',
      ].join('\n');

  function injectCss() {
    if (document.getElementById('dt-css')) return;
    var st = document.createElement('style'); st.id = 'dt-css'; st.textContent = CSS; document.head.appendChild(st);
  }

  function preview(el) {
    var X = function (c) { return 50 + c * 30; }, Y = function (r) { return 20 + r * 30; };
    var html = '<svg viewBox="0 0 220 130"><rect x="30" y="4" width="160" height="122" rx="8" fill="var(--gn-surface)"/>';
    [[0, 0, 0], [0, 1, 1], [1, 1, 0], [2, 3, 1]].forEach(function (b) { html += '<rect x="' + (X(b[1]) + 4) + '" y="' + (Y(b[0]) + 4) + '" width="22" height="22" rx="3" fill="var(--gn-p' + b[2] + ')"/>'; });
    [[0, 0, 0, 1, 0], [0, 1, 0, 2, 1], [0, 0, 1, 0, 0], [0, 1, 1, 1, 1], [1, 0, 1, 1, 0], [1, 1, 2, 1, 0], [0, 2, 1, 2, 1], [1, 1, 1, 2, 1], [1, 2, 2, 2, 0], [2, 1, 2, 2, 0], [2, 3, 2, 4, 1], [2, 3, 3, 3, 0], [2, 4, 3, 4, 1], [3, 3, 3, 4, 1], [0, 3, 1, 3, 0]].forEach(function (l) {
      var at = ' x1="' + X(l[1]) + '" y1="' + Y(l[0]) + '" x2="' + X(l[3]) + '" y2="' + Y(l[2]) + '" stroke-linecap="round"/>';
      html += '<line stroke="var(--gn-surface-text)" stroke-width="5.500"' + at + '<line stroke="var(--gn-p' + l[4] + ')" stroke-width="3.500"' + at;
    });
    for (var r = 0; r < 4; r++) for (var c = 0; c < 5; c++) html += '<circle cx="' + X(c) + '" cy="' + Y(r) + '" r="4" fill="var(--gn-surface-text)"/>';
    el.innerHTML = html + '</svg>';
  }

  /** Short labels for players: initials, made unique within the match. */
  function initials(players) {
    var out = {};
    var first = players.map(function (p) { return (p.name || '?').trim().charAt(0).toUpperCase() || '?'; });
    players.forEach(function (p, i) {
      var clash = first.filter(function (x) { return x === first[i]; }).length > 1;
      out[p.id] = clash ? (p.name || '??').trim().slice(0, 2).replace(/^./, function (x) { return x.toUpperCase(); }) : first[i];
    });
    return out;
  }

  function mount(host, api) {
    injectCss();
    var el = api.el;
    var m = null, v = null, sel = null, hover = null, sending = false, pointerKind = 'mouse', until = 0;
    var tags = initials(api.players);
    var root = el('div', { class: 'dt' });
    var bar = el('div', { class: 'gn-scorebar', role: 'list', 'aria-label': 'Boxes claimed' });
    var frame = el('div', { class: 'dt-frame' });
    var board = el('div', { class: 'dt-board', role: 'group' });
    var help = el('p', { class: 'gn-gamehelp', 'aria-live': 'polite' });
    frame.appendChild(board);
    root.appendChild(bar); root.appendChild(frame); root.appendChild(help);
    host.appendChild(root);
    board.addEventListener('pointerdown', function (e) { pointerKind = e.pointerType || 'mouse'; }, true);

    function myTurn() { return m && m.status === 'active' && m.actors.indexOf(api.me) >= 0 && !sending; }
    function seat(id) { return api.player(id) || { color: '#888', text: '#fff', symbol: '?', name: '?' }; }
    var same = function (a, b) { return a && b && a.o === b.o && a.r === b.r && a.c === b.c; };
    function ends(e) { return e.o === 'h' ? [[e.r, e.c], [e.r, e.c + 1]] : [[e.r, e.c], [e.r + 1, e.c]]; }
    function dotName(p) { return COLS_LABEL[p[1]] + ROWS_LABEL[p[0]]; }
    function edgeName(e) { var d = ends(e); return 'Line ' + dotName(d[0]) + ' to ' + dotName(d[1]); }

    function send(e) {
      if (!myTurn()) return;
      // the line, and any box it completes, appear at once
      var copy = function (a) { return a.map(function (row) { return row.slice(); }); };
      var d = Object.assign({}, v, { h: copy(v.h), v: copy(v.v), boxes: copy(v.boxes), scores: Object.assign({}, v.scores), current: null }), won = [];
      (e.o === 'h' ? d.h : d.v)[e.r][e.c] = api.me;
      [[e.r, e.c], e.o === 'h' ? [e.r - 1, e.c] : [e.r, e.c - 1]].forEach(function (b) {
        var r = b[0], c = b[1];
        if (r < 0 || c < 0 || r >= v.rows || c >= v.cols || d.boxes[r][c] || !(d.h[r][c] && d.h[r + 1][c] && d.v[r][c] && d.v[r][c + 1])) return;
        d.boxes[r][c] = api.me; d.scores[api.me]++; d.left--; won.push([r, c]);
      });
      d.last = { player: api.me, edge: e, boxes: won };
      sending = true; sel = null; hover = null;
      api.act({ type: 'line', edge: e }, { draft: d, hold: 380 }).then(function (r) {
        sending = false;
        if (r.ok && won.length && r.match.status === 'active') api.announce(won.length === 2 ? 'Two boxes! Draw again.' : 'Box! Draw again.');
        render();
      });
    }

    function onEdge(e, ev) {
      if (!myTurn()) return;
      var viaKey = ev && ev.detail === 0;
      if (viaKey || pointerKind === 'mouse' || same(sel, e)) return send(e);
      sel = e; api.sound('click'); render();
    }

    function render(animate) {
      var R = v.rows, C = v.cols, W = C + 1, Hh = R + 1;
      GNC.plates(bar, api, v.players.map(function (id) {
        var p = seat(id);
        return { id: id, turn: m.status === 'active' && v.current === id, score: v.scores[id], chip: el('span', { class: 'gn-seat-chip', style: { background: p.color, color: p.text }, 'aria-hidden': 'true' }, tags[id]) };
      }));

      var last = v.last, fresh = {};
      if (animate && last) last.boxes.forEach(function (b) { fresh[b[0] + ',' + b[1]] = true; });
      var s = '<svg viewBox="0 0 ' + W + ' ' + Hh + '" aria-hidden="true">';
      for (var r = 0; r < R; r++) for (var c = 0; c < C; c++) {
        var o = v.boxes[r][c];
        if (!o) continue;
        var p = seat(o);
        s += '<g class="dt-box' + (fresh[r + ',' + c] ? ' dt-fresh' : '') + '"><rect x="' + (c + 0.56) + '" y="' + (r + 0.56) + '" width=".88" height=".88" fill="' + p.color + '"/>' +
          '<text x="' + (c + 1) + '" y="' + (r + 0.92) + '" font-size=".34" fill="' + p.text + '">' + GNC.esc(tags[o]) + '</text>' +
          '<text x="' + (c + 1) + '" y="' + (r + 1.24) + '" font-size=".2" fill="' + p.text + '">' + p.symbol + '</text></g>';
      }
      var lineSvg = function (e, cls, color) {
        var d = ends(e);
        return '<line class="' + cls + '" x1="' + (d[0][1] + 0.5) + '" y1="' + (d[0][0] + 0.5) + '" x2="' + (d[1][1] + 0.5) + '" y2="' + (d[1][0] + 0.5) + '"' +
          (color ? ' stroke="' + color + '"' : '') + ' pathLength="1.2"/>';
      };
      var undrawn = [];
      [['h', R + 1, C], ['v', R, C + 1]].forEach(function (k) {
        for (var rr = 0; rr < k[1]; rr++) for (var cc = 0; cc < k[2]; cc++) {
          var e = { o: k[0], r: rr, c: cc };
          var by = (k[0] === 'h' ? v.h : v.v)[rr][cc];
          if (!by) { undrawn.push(e); s += lineSvg(e, 'dt-guide'); continue; }
          var isLast = last && same(last.edge, e), fresh1 = isLast && animate ? ' dt-new' : '';
          s += (isLast ? lineSvg(e, 'dt-halo' + fresh1) : '') + lineSvg(e, 'dt-under' + fresh1) + lineSvg(e, 'dt-line' + fresh1, seat(by).color);
        }
      });
      var show = sel || (pointerKind === 'mouse' ? hover : null);
      if (show && myTurn()) s += lineSvg(show, 'dt-preview', seat(api.me).color);
      for (var dr = 0; dr <= R; dr++) for (var dc = 0; dc <= C; dc++) s += '<circle class="dt-dot" cx="' + (dc + 0.5) + '" cy="' + (dr + 0.5) + '" r=".09"/>';
      s += '</svg>';

      var focused = board.contains(document.activeElement) ? document.activeElement.getAttribute('data-k') : null;
      board.innerHTML = s;
      board.setAttribute('aria-label', 'Dots, ' + (R + 1) + ' rows by ' + (C + 1) + ' columns. ' + undrawn.length + ' lines left to draw.');
      undrawn.forEach(function (e) {
        var key = e.o + e.r + '-' + e.c;
        var horiz = e.o === 'h';
        var x = horiz ? e.c + 0.62 : e.c + 0.5 - 0.3, y = horiz ? e.r + 0.5 - 0.3 : e.r + 0.62;
        var w = horiz ? 0.76 : 0.6, h = horiz ? 0.6 : 0.76;
        var b = el('button', { class: 'dt-hit' + (same(sel, e) ? ' dt-sel' : ''), 'data-k': key, disabled: !myTurn(),
          'aria-label': edgeName(e) + (same(sel, e) ? '. Activate again to draw it' : ''),
          style: { left: (x / W * 100) + '%', top: (y / Hh * 100) + '%', width: (w / W * 100) + '%', height: (h / Hh * 100) + '%' } });
        b.addEventListener('click', function (ev) { onEdge(e, ev); });
        b.addEventListener('pointerenter', function (ev) { if (ev.pointerType === 'mouse' && !same(hover, e)) { hover = e; render(); } });
        board.appendChild(b);
      });
      board.onpointerleave = function () { if (hover) { hover = null; render(); } };
      if (focused) { var f = board.querySelector('[data-k="' + focused + '"]'); if (f) f.focus(); }

      if (m.status !== 'active') {
        var names = v.winners.map(function (id) { return seat(id).name; });
        help.textContent = names.length > 1 ? 'Tie between ' + names.join(' and ') + '.' : names[0] + ' claimed the most boxes.';
      } else if (!sending) {
        help.textContent = (myTurn() ? (last && last.player === api.me && last.boxes.length ? 'Box! Draw again.' : pointerKind === 'mouse' ? 'Click a line between two dots.' : 'Tap a line to preview it, then tap again to draw.')
          : 'Waiting for ' + seat(v.current).name + '.') + ' ' + v.left + (v.left === 1 ? ' box left.' : ' boxes left.');
      }
    }

    return {
      update: function (match, info) {
        var animate = GNC.arriving(m, match, info) && !!match.view.last;
        m = match; v = match.view;
        if (sel && (!myTurn() || (sel.o === 'h' ? v.h : v.v)[sel.r][sel.c])) sel = null;
        render(animate);
        if (!animate) return;
        until = Date.now() + 420;
        api.sound(v.last.boxes.length ? 'score' : 'line');
        if (v.last.player !== api.me) {
          api.announce(seat(v.last.player).name + ' drew ' + edgeName(v.last.edge) + (v.last.boxes.length ? ' and claimed ' + v.last.boxes.length + (v.last.boxes.length > 1 ? ' boxes' : ' box') : '') + '.');
        }
      },
      busy: function () { return until - Date.now(); },
      hint: function (a) { var e = a.edge; sel = e; render(); GNC.point(board.querySelector('[data-k="' + e.o + e.r + '-' + e.c + '"]')); api.announce('Try ' + edgeName(e) + '.'); },
      destroy: function () {},
    };
  }

  GNC.games.dots = { preview: preview, mount: mount };
})();
