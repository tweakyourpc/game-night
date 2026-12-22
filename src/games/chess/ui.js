/*
 * Chess in the browser. Each player sees their own side at the bottom.
 *   mouse or touch: drag a piece, or tap it and then a marked square
 *   keyboard: arrow keys move around the board, Enter or Space picks up and puts down
 * Moves appear at once and are confirmed by the server. The pieces are this project's own
 * drawings, made of SVG paths.
 */
(function () {
  var FILES = 'abcdefgh', NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }, WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  var BASE = '<path d="M24 90h52v-6c0-4-3-7-7-7H31c-4 0-7 3-7 7z"/>';
  var ART = {
    p: '<path d="M43 50h14c0 12 5 20 12 27H31c7-7 12-15 12-27z"/><path d="M36 45h28l-5 7H41z"/><circle cx="50" cy="32" r="14"/>',
    r: '<path d="M36 44h28l4 33H32z"/><path d="M28 18h11v8h6v-8h10v8h6v-8h11v20l-8 7H36l-8-7z"/>',
    n: '<path d="M33 77c-1-15 13-20 15-33-6 5-12 6-17 11-4 4-10 2-12-3-1-4 2-7 5-11 5-8 8-16 17-21l1-10 11 8c18 3 27 18 26 40 0 8-2 14-3 19z"/><circle class="ch-ink" cx="43" cy="34" r="3"/><path class="ch-cut" d="M58 26c9 6 12 18 11 32"/>',
    b: '<path d="M39 62h22c1 6 4 11 8 15H31c4-4 7-9 8-15z"/><path d="M50 18c-13 9-19 19-19 28 0 8 6 14 13 17h12c7-3 13-9 13-17 0-9-6-19-19-28z"/><circle cx="50" cy="13" r="5"/><path class="ch-cut" d="M50 32v18M42 40h16"/>',
    q: '<path d="M32 62h36c-1 6 1 11 4 15H28c3-4 5-9 4-15z"/><path d="M18 32l13 32h38l13-32-17 17-2-28-13 26-13-26-2 28z"/><circle cx="17" cy="29" r="5"/><circle cx="37" cy="18" r="5"/><circle cx="63" cy="18" r="5"/><circle cx="83" cy="29" r="5"/>',
    k: '<path class="ch-cross" d="M50 7v18M41 14h18"/><path d="M31 64h38l3 13H28z"/><path d="M50 27c-6 0-10 5-9 12-8-9-25-7-25 8 0 9 9 13 15 19h38c6-6 15-10 15-19 0-15-17-17-25-8 1-7-3-12-9-12z"/><path class="ch-cut" d="M50 40v24"/>',
  };
  function art(x, extra) {
    return '<svg class="ch-art ' + (x === x.toUpperCase() ? 'ch-w' : 'ch-b') + '" viewBox="0 0 100 100" aria-hidden="true"' + (extra || '') + '>' + ART[x.toLowerCase()] + BASE + '</svg>';
  }
  var CSS = [
    '.ch { display: flex; flex-wrap: wrap; gap: 14px; justify-content: center; align-items: flex-start; }',
    '.ch > .gn-scorebar, .ch > [data-offer] { flex: 1 0 100%; }',
    '.ch > [data-offer]:empty { display: none; }',
    '.ch-frame { width: var(--gn-board); box-sizing: border-box; padding: 10px; }',
    '.ch-board { position: relative; display: grid; grid-template-columns: repeat(8, 1fr); aspect-ratio: 1; }',
    '.ch-board > button { position: relative; display: grid; place-items: center; border: 0; padding: 0; min-width: 0; min-height: 0; background: var(--gn-board-cell); touch-action: manipulation; user-select: none; -webkit-user-select: none; }',
    '.ch-board > .ch-d { background: var(--gn-board-dark); }',
    '.ch-board > button:focus-visible { outline: 3px solid var(--gn-focus); outline-offset: -3px; z-index: 3; }',
    '.ch-was::after { content: ""; position: absolute; inset: 0; background: var(--gn-highlight); opacity: .34; }',
    '.ch-sel::after { content: ""; position: absolute; inset: 0; background: var(--gn-focus); opacity: .5; }',
    '.ch-to { cursor: pointer; }',
    '.ch-to::before { content: ""; position: absolute; width: 28%; height: 28%; border-radius: 50%; background: var(--gn-highlight); box-shadow: 0 0 0 2px rgba(0,0,0,.4); z-index: 2; }',
    '.ch-take::before { width: 84%; height: 84%; background: none; border: 4px solid var(--gn-highlight); box-shadow: 0 0 0 2px rgba(0,0,0,.4), inset 0 0 0 2px rgba(0,0,0,.4); box-sizing: border-box; }',
    '.ch-check { background: radial-gradient(circle, #f2503d 25%, rgba(200,30,20,.75) 60%, rgba(150,10,10,.55)) !important; }',
    '.ch-p { position: relative; width: 94%; height: 94%; z-index: 1; }',
    '.ch-art { display: block; width: 100%; height: 100%; stroke-width: 4; stroke-linejoin: round; stroke-linecap: round; filter: drop-shadow(0 2px 1px rgba(0,0,0,.35)); }',
    '.ch-w { fill: var(--gn-light); stroke: #2b2019; } .ch-b { fill: var(--gn-dark); stroke: #f1e6d2; }',
    '.ch-w .ch-cut { stroke: #2b2019; } .ch-b .ch-cut { stroke: #f1e6d2; } .ch-art .ch-cut { fill: none; stroke-width: 3; }',
    '.ch-w .ch-ink { fill: #2b2019; stroke: none; } .ch-b .ch-ink { fill: #f1e6d2; stroke: none; }',
    '.ch-art .ch-cross { stroke-width: 6; }',
    '.ch-slide { animation: ch-slide .26s cubic-bezier(.3,.7,.3,1) both; z-index: 5; }',
    '@keyframes ch-slide { from { transform: translate(var(--dx), var(--dy)); } to { transform: none; } }',
    '.ch-gone { position: absolute; inset: 3%; animation: ch-gone .3s .1s ease-in both; pointer-events: none; }',
    '@keyframes ch-gone { to { opacity: 0; transform: scale(.5); } }',
    '.ch-co { position: absolute; font: 700 10px/1 var(--gn-font-ui); pointer-events: none; opacity: .75; color: #21170f; }',
    '.ch-d .ch-co { color: #fff; } .ch-co.f { right: 3px; bottom: 2px; } .ch-co.r { left: 3px; top: 3px; }',
    '.ch-side { flex: 1 1 190px; max-width: 300px; min-width: 0; display: grid; gap: 10px; }',
    '@media (max-width: 760px) { .ch-side { max-width: none; flex-basis: 100%; } }',
    '.ch-moves { background: var(--gn-surface); color: var(--gn-surface-text); border-radius: var(--gn-radius); padding: 10px 12px; font-family: var(--gn-font-numbers); height: 210px; overflow: auto; box-shadow: var(--gn-shadow); }',
    '.ch-moves ol { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: 2.2em 1fr 1fr; gap: 3px 4px; } .ch-moves li { display: contents; }',
    '.ch-moves i { font-style: normal; color: var(--gn-muted); } .ch-moves .now { font-weight: 700; background: var(--gn-surface-alt); border-radius: 4px; }',
    '@media (max-width: 760px) { .ch-moves { height: 92px; } }',
    '.ch-taken { display: flex; flex-wrap: wrap; align-items: center; min-height: 26px; font-family: var(--gn-font-ui); } .ch-taken svg { width: 24px; height: 24px; margin-right: -7px; } .ch-taken b { margin-left: 14px; }',
    '.ch-promo { position: absolute; inset: 0; z-index: 12; display: grid; place-items: center; background: rgba(0,0,0,.45); }',
    '.ch-promo > div { background: var(--gn-surface); color: var(--gn-surface-text); padding: 12px; border-radius: var(--gn-radius); text-align: center; font-family: var(--gn-font-ui); }',
    '.ch-promo button { width: 62px; height: 62px; padding: 4px; margin: 4px; border: 2px solid var(--gn-line); border-radius: 8px; background: var(--gn-surface-alt); cursor: pointer; } .ch-promo button:hover, .ch-promo button:focus-visible { border-color: var(--gn-accent); outline: none; background: var(--gn-highlight); }',
  ].join('\n');

  function preview(el) {
    GNC.css('ch-css', CSS);
    var rows = ['r..qk..r', '.pp..ppp', '..n.b...', '...pp...', '...PP...', '..N..N..'], h = '<svg viewBox="0 0 240 180">';
    rows.forEach(function (row, r) {
      for (var c = 0; c < 8; c++) {
        h += '<rect x="' + c * 30 + '" y="' + r * 30 + '" width="30" height="30" fill="var(--gn-board-' + ((r + c) % 2 ? 'dark' : 'cell') + ')"/>';
        if (row[c] !== '.') h += art(row[c], ' x="' + (c * 30 + 1) + '" y="' + (r * 30 + 1) + '" width="28" height="28"');
      }
    });
    el.innerHTML = h + '</svg>';
  }

  function squareName(s) { return FILES[s & 7] + (8 - (s >> 3)); }
  function sideOf(x) { return x === '.' ? -1 : x === x.toUpperCase() ? 0 : 1; }

  /** The position after a move, before the server has confirmed it. */
  function after(v, me, from, to, promo) {
    var b = v.board.split(''), x = b[from], taken = b[to], at = to;
    if (x.toLowerCase() === 'p' && to === v.ep && taken === '.') { at = (from & 56) + (to & 7); taken = b[at]; b[at] = '.'; }
    b[to] = promo ? (v.turn ? promo : promo.toUpperCase()) : x; b[from] = '.';
    if (x.toLowerCase() === 'k' && Math.abs(to - from) === 2) { var row = from & 56, k = to > from; b[row + (k ? 5 : 3)] = b[row + (k ? 7 : 0)]; b[row + (k ? 7 : 0)] = '.'; }
    return Object.assign({}, v, { board: b.join(''), turn: 1 - v.turn, current: v.players[1 - v.turn], legal: [], ep: -1, check: false,
      drawOffer: null, last: { player: me, from: from, to: to, piece: x, promo: promo || null, captured: taken === '.' ? null : taken, capturedAt: at } });
  }

  function mount(host, api) {
    GNC.css('ch-css', CSS);
    var el = api.el, m = null, v = null, sel = -1, sending = false, dropped = false, shownBoard = [];
    var grid = GNC.grid(8, 8, 'ch-board', onPick, { can: function (i) { return !sending && from(sq(i)).length > 0; }, start: function (i) { select(sq(i)); }, drop: function (a, b) {
      if (b < 0 || a === b) return;
      dropped = true;
      if (!tryMove(sq(a), sq(b))) dropped = false;
    } });
    var bar = el('div', { class: 'gn-scorebar', role: 'list', 'aria-label': 'Players' }), offer = el('div', { 'data-offer': '' });
    var frame = el('div', { class: 'ch-frame gn-board-frame' }, grid.node), help = el('p', { class: 'gn-gamehelp', 'aria-live': 'polite' });
    var moves = el('div', { class: 'ch-moves', tabindex: '0', role: 'region', 'aria-label': 'Moves so far' }), taken = el('div'), controls = el('div', { class: 'gn-row gn-wrap' });
    host.appendChild(el('div', { class: 'ch' }, bar, offer, frame, el('div', { class: 'ch-side' }, help, taken, moves, controls)));

    function seat() { return v.players.indexOf(api.me); }
    function flipped() { return seat() === 1; }
    function sq(i) { return flipped() ? 63 - i : i; }                 // screen square <-> board square
    function mine() { return m && m.status === 'active' && m.actors.indexOf(api.me) >= 0 && v.current === api.me && !sending; }
    function from(s) { return mine() ? v.legal.filter(function (x) { return x[0] === s; }) : []; }
    function who(id) { return api.player(id) || { name: '?' }; }

    function send(action, opts) {
      sending = true;
      return api.act(action, opts).then(function (r) { sending = false; render(); return r; });
    }
    function select(s) { sel = s; paint(); }

    function onPick(i) {
      var s = sq(i);
      if (!mine()) return;
      if (sel >= 0 && s !== sel && tryMove(sel, s)) return;
      if (from(s).length && s !== sel) { api.sound('click'); return select(s); }
      if (v.board[s] !== '.' && sideOf(v.board[s]) === v.turn && s !== sel) help.textContent = v.check ? 'You are in check: that ' + NAMES[v.board[s].toLowerCase()] + ' cannot help.' : 'That ' + NAMES[v.board[s].toLowerCase()] + ' has no legal move.';
      select(-1);
    }

    function tryMove(a, b) {
      var mv = from(a).filter(function (x) { return x[1] === b; })[0];
      if (!mv) return false;
      if (mv[2]) { promote(a, b); return true; }
      go(a, b);
      return true;
    }
    function go(a, b, promo) {
      sel = -1;
      send({ type: 'move', from: a, to: b, promo: promo }, { draft: after(v, api.me, a, b, promo), hold: 280 });
    }
    function promote(a, b) {
      var close = function () { box.remove(); grid.cells[sq(a)].focus(); };
      var box = el('div', { class: 'ch-promo', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Promote the pawn' }, el('div', null, el('div', null, 'Promote to'),
        ['q', 'n', 'r', 'b'].map(function (k) {
          var btn = el('button', { type: 'button', 'aria-label': NAMES[k], onclick: function () { close(); go(a, b, k); } });
          btn.innerHTML = art(v.turn ? k : k.toUpperCase());
          return btn;
        })));
      box.addEventListener('keydown', function (e) { if (e.key === 'Escape') { close(); select(-1); } else GNC.trap(box, e); });
      box.addEventListener('click', function (e) { if (e.target === box) { close(); select(-1); } });
      frame.style.position = 'relative'; frame.appendChild(box);
      box.querySelector('button').focus();
    }

    /** Classes and labels only: pieces stay where they are. */
    function paint() {
      var targets = {}, last = v.last;
      from(sel).forEach(function (x) { targets[x[1]] = true; });
      grid.cells.forEach(function (c, i) {
        var s = sq(i), x = v.board[s], can = from(s).length > 0, king = v.check && x.toLowerCase() === 'k' && sideOf(x) === v.turn;
        c.className = ((s >> 3) + (s & 7) & 1 ? 'ch-d' : '') + (last && (last.from === s || last.to === s) ? ' ch-was' : '') + (s === sel ? ' ch-sel' : '') +
          (targets[s] ? ' ch-to' + (x !== '.' || (s === v.ep && v.board[sel].toLowerCase() === 'p') ? ' ch-take' : '') : '') + (king ? ' ch-check' : '') + (can ? ' gn-grab' : '');
        c.setAttribute('aria-label', squareName(s) + ', ' + (x === '.' ? 'empty' : (sideOf(x) ? 'black ' : 'white ') + NAMES[x.toLowerCase()]) +
          (king ? ', in check' : '') + (targets[s] ? ', move here' : can ? ', can move' : '') + (s === sel ? ', selected' : ''));
      });
    }

    function render(arriving) {
      var last = v.last;
      grid.node.setAttribute('aria-label', 'Chess board, seen from ' + (flipped() ? 'Black' : 'White') + '’s side');
      grid.cells.forEach(function (c, i) {
        var s = sq(i), x = v.board[s], moving = arriving && last && last.to === s;
        if (shownBoard[i] === x + flipped() && !moving && !c.querySelector('.ch-gone')) return;
        shownBoard[i] = x + flipped();
        GNC.clear(c);
        if (i > 55) c.appendChild(el('span', { class: 'ch-co f', 'aria-hidden': 'true' }, FILES[s & 7]));
        if (i % 8 === 0) c.appendChild(el('span', { class: 'ch-co r', 'aria-hidden': 'true' }, String(8 - (s >> 3))));
        if (x === '.') return;
        var p = el('span', { class: 'ch-p', 'data-piece': '' });
        p.innerHTML = art(x);
        c.appendChild(p);
        if (moving && !dropped) slide(p, last.from, s);
      });
      if (arriving && last) {
        if (last.captured) {
          var g = el('span', { class: 'ch-gone' });
          g.innerHTML = art(last.captured);
          grid.cells[sq(last.capturedAt)].appendChild(g);
          setTimeout(function () { g.remove(); }, 420);
        }
        if (last.piece.toLowerCase() === 'k' && Math.abs(last.to - last.from) === 2) {
          var right = last.to > last.from, rook = grid.cells[sq(last.to + (right ? -1 : 1))].querySelector('.ch-p');
          if (rook) slide(rook, (last.to & 56) + (right ? 7 : 0), last.to + (right ? -1 : 1));
        }
      }
      dropped = false;
      paint();

      GNC.plates(bar, api, v.players.map(function (id, o) {
        return { id: id, turn: m.status === 'active' && v.turn === o, note: o ? 'Black' : 'White', chip: el('span', { class: 'gn-tone gn-tone-chip gn-tone' + (1 - o), 'aria-hidden': 'true' }) };
      }));
      renderSide();
    }
    function slide(p, a, b) {
      var k = flipped() ? -1 : 1;
      p.style.setProperty('--dx', ((a & 7) - (b & 7)) * k / 0.94 * 100 + '%'); p.style.setProperty('--dy', ((a >> 3) - (b >> 3)) * k / 0.94 * 100 + '%');
      p.classList.add('ch-slide');
    }

    function renderSide() {
      var me = seat(), foe = who(v.players[1 - me]), left = {}, start = { p: 8, n: 2, b: 2, r: 2, q: 1 }, sum = [0, 0];
      v.board.split('').forEach(function (x) { if (x !== '.') { left[x] = (left[x] || 0) + 1; sum[sideOf(x)] += WORTH[x.toLowerCase()]; } });
      GNC.clear(taken);
      [me === 1 ? 1 : 0, me === 1 ? 0 : 1].forEach(function (o) {
        var row = el('div', { class: 'ch-taken' }), html = '', words = [];
        ['q', 'r', 'b', 'n', 'p'].forEach(function (k) {
          var x = o ? k.toUpperCase() : k, gone = Math.max(0, start[k] - (left[x] || 0));       // what this side has captured
          if (gone) words.push(gone + ' ' + NAMES[k] + (gone > 1 ? 's' : ''));
          for (var i = 0; i < gone; i++) html += art(x);
        });
        var lead = sum[o] - sum[1 - o];
        row.innerHTML = html;
        if (html || lead > 0) { row.appendChild(el('span', { class: 'gn-sr' }, who(v.players[o]).name + ' captured ' + (words.join(', ') || 'nothing'))); if (lead > 0) row.appendChild(el('b', { title: 'Material ahead' }, '+' + lead)); taken.appendChild(row); }
      });

      GNC.clear(moves);
      var list = el('ol'), n = v.san.length;
      for (var i = 0; i < n; i += 2) list.appendChild(el('li', null, el('i', null, i / 2 + 1 + '.'), el('span', { class: i === n - 1 ? 'now' : '' }, v.san[i]), el('span', { class: i + 1 === n - 1 ? 'now' : '' }, v.san[i + 1] || '')));
      moves.appendChild(n ? list : el('span', { class: 'gn-help' }, 'Moves will be listed here.'));
      moves.scrollTop = moves.scrollHeight;

      GNC.clear(offer); GNC.clear(controls);
      if (m.status === 'active' && me >= 0) {
        if (v.drawOffer) {
          var own = v.drawOffer === api.me;
          offer.appendChild(el('div', { class: 'gn-offer', role: own ? null : 'alert' }, own ? 'You offered a draw.' : foe.name + ' offers a draw.',
            own ? el('button', { class: 'gn-btn gn-quiet', onclick: function () { send({ type: 'withdraw-draw' }); } }, 'Withdraw offer') : [
              el('button', { class: 'gn-btn', onclick: function () { send({ type: 'accept-draw' }); } }, 'Accept draw'),
              el('button', { class: 'gn-btn gn-quiet', onclick: function () { send({ type: 'decline-draw' }); } }, 'Decline')]));
        }
        controls.appendChild(el('button', { class: 'gn-btn gn-quiet', disabled: sending || !!v.drawOffer, onclick: function () {
          api.confirm('Offer a draw?', 'The game ends in a draw only if ' + foe.name + ' accepts.', 'Offer draw').then(function (y) { if (y) send({ type: 'offer-draw' }); });
        } }, 'Offer draw'));
        controls.appendChild(el('button', { class: 'gn-btn gn-quiet gn-danger', disabled: sending, onclick: function () {
          api.confirm('Resign?', foe.name + ' wins.', 'Resign').then(function (y) { if (y) send({ type: 'resign' }); });
        } }, 'Resign'));
      }
      if (m.status !== 'active') help.textContent = v.winner ? who(v.winner).name + ' wins: ' + v.reason + '.' : 'Draw: ' + v.reason + '.';
      else if (mine()) help.textContent = v.check ? 'You are in check.' : 'Drag a piece, or tap it and then a square.';
      else help.textContent = who(v.current).name + ' to move' + (v.check ? ', in check.' : '.');
    }

    return {
      update: function (match, info) {
        var before = v && v.board, arriving = GNC.arriving(m, match, info) && before !== match.view.board;
        m = match; v = match.view;
        if (before !== v.board) sel = -1;
        render(arriving);
        if (!arriving) { if (v.drawOffer && v.drawOffer !== api.me && seat() >= 0) api.announce(who(v.drawOffer).name + ' offers a draw.'); return; }
        var last = v.last;
        api.sound(last.captured ? 'capture' : 'place');
        if (v.check) setTimeout(function () { api.sound('check'); }, 180);
        if (last.player !== api.me) api.announce(who(last.player).name + ': ' + NAMES[last.piece.toLowerCase()] + ' ' + squareName(last.from) + ' to ' + squareName(last.to) +
          (last.captured ? ', capturing a ' + NAMES[last.captured.toLowerCase()] : '') + (v.check ? '. Check' : '') + '.');
      },
      hint: function (a) {
        if (a.type !== 'move') { api.toast(a.type === 'accept-draw' ? 'The draw is worth taking.' : 'No better idea here.', 'info'); return; }
        select(a.from);
        GNC.point(grid.cells[sq(a.from)]); GNC.point(grid.cells[sq(a.to)]);
        api.announce('Try ' + squareName(a.from) + ' to ' + squareName(a.to) + '.');
      },
      destroy: function () {},
    };
  }

  GNC.games.chess = { preview: preview, mount: mount, describe: function (rp, e, who) {
    var p = e.public || {};
    if (e.type === 'move') return who + ' played ' + p.san + (p.captured ? ', taking the ' + NAMES[p.captured.toLowerCase()] : '') + '.';
  } };
})();
