/*
 * Tic-tac-toe in the browser: one board, or Ultimate's nine boards in one. The first
 * player draws X and the second O, each in their seat colour, as if in ink on paper.
 */
(function () {
  var CSS = [
    '.tt { display: grid; gap: 12px; justify-items: center; }',
    '.tt-paper { position: relative; box-sizing: border-box; width: min(var(--gn-board), 460px); padding: 18px; border-radius: var(--gn-radius); background: var(--gn-tex-surface); background-color: var(--gn-surface); box-shadow: var(--gn-frame); }',
    '.tt-ultimate { width: var(--gn-board); padding: 12px; }',
    '.tt-board { position: relative; display: grid; grid-template: repeat(3, 1fr) / repeat(3, 1fr); aspect-ratio: 1; }',
    '.tt-big { position: relative; display: grid; grid-template: repeat(3, 1fr) / repeat(3, 1fr); aspect-ratio: 1; gap: 2%; }',
    '.tt-big::before, .tt-board::before { content: ""; position: absolute; inset: 0; pointer-events: none; opacity: .8; background: linear-gradient(var(--gn-surface-text), var(--gn-surface-text)) 33.33% 0 / var(--rule, 4px) 100% no-repeat, linear-gradient(var(--gn-surface-text), var(--gn-surface-text)) 66.67% 0 / var(--rule, 4px) 100% no-repeat,',
    '  linear-gradient(var(--gn-surface-text), var(--gn-surface-text)) 0 33.33% / 100% var(--rule, 4px) no-repeat, linear-gradient(var(--gn-surface-text), var(--gn-surface-text)) 0 66.67% / 100% var(--rule, 4px) no-repeat; }',
    '.tt-small { position: relative; padding: 5%; border-radius: 8px; transition: background .2s, box-shadow .2s; } .tt-small .tt-board { --rule: 1.5px; } .tt-small .tt-board::before { opacity: .45; }',
    '.tt-small.tt-open { background: color-mix(in srgb, var(--gn-highlight) 40%, transparent); box-shadow: 0 0 0 3px var(--gn-highlight); }',
    '.tt-board > button { position: relative; border: 0; padding: 0; min-width: 0; min-height: 0; background: none; display: grid; place-items: center; cursor: default; touch-action: manipulation; border-radius: 6px; }',
    '.tt-board > .tt-can { cursor: pointer; } .tt-can:hover { background: rgba(0,0,0,.07); }',
    '.tt-board > button:focus-visible { outline: 3px solid var(--gn-accent); outline-offset: -3px; z-index: 2; }',
    '.tt-mark { width: 72%; height: 72%; fill: none; stroke: currentColor; stroke-width: 15; stroke-linecap: round; overflow: visible; } .tt-small .tt-mark { width: 78%; height: 78%; }',
    '.tt-ghost { opacity: 0; } .tt-can:hover .tt-ghost, .tt-can:focus-visible .tt-ghost { opacity: .28; }',
    '.tt-draw path { stroke-dasharray: 1; animation: tt-draw .22s ease-out both; } .tt-draw path + path { animation-delay: .16s; } .tt-draw .tt-ring { animation-duration: .36s; } @keyframes tt-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }',
    '.tt-new { background: color-mix(in srgb, var(--gn-highlight) 45%, transparent) !important; }',
    '.tt-claim { position: absolute; inset: 0; display: grid; place-items: center; border-radius: 8px; background: color-mix(in srgb, var(--gn-surface) 78%, transparent); pointer-events: none; font: 700 .9rem/1 var(--gn-font-ui); color: var(--gn-muted); } .tt-claim .tt-mark { width: 82%; height: 82%; stroke-width: 13; }',
    '.tt-pop { animation: tt-pop .4s .2s cubic-bezier(.2,1.5,.4,1) both; } @keyframes tt-pop { from { transform: scale(1.6); opacity: 0; } }',
    '.tt-strike { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 3; } .tt-strike path { stroke: var(--gn-accent); stroke-width: 4; stroke-linecap: round; opacity: .9; stroke-dasharray: 1; animation: tt-draw .45s .3s ease-out both; }',
  ].join('\n');

  function mark(o, cls) {
    return '<svg class="tt-mark ' + (cls || '') + '" viewBox="0 0 100 100" aria-hidden="true">' + (o ? '<path class="tt-ring" pathLength="1" d="M56 12C30 8 10 28 11 52c1 24 20 38 41 36 23-2 38-20 36-41C86 24 70 11 50 13"/>'
      : '<path pathLength="1" d="M14 13C38 36 62 60 87 88"/><path pathLength="1" d="M86 12C62 38 38 62 13 87"/>') + '</svg>';
  }

  function preview(el) {
    var h = '<svg viewBox="0 0 220 140"><rect x="42" y="4" width="136" height="132" rx="8" fill="var(--gn-surface)"/><path d="M90 16v108M130 16v108M54 50h112M54 90h112" stroke="var(--gn-surface-text)" stroke-width="3" stroke-linecap="round"/>';
    [[0, 0, 0], [1, 0, 1], [2, 1, 1], [1, 1, 0], [2, 2, 0], [0, 2, 1]].forEach(function (x) {
      h += '<g style="color:var(--gn-p' + x[2] + ')" transform="translate(' + (57 + x[0] * 40) + ' ' + (18 + x[1] * 39) + ') scale(.27)">' + mark(x[2]).replace(/<\/?svg[^>]*>/g, '').replace(/<path /g, '<path fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="round" ') + '</g>';
    });
    el.innerHTML = h + '</svg>';
  }

  function mount(host, api) {
    GNC.css('tt-css', CSS);
    var el = api.el, m = null, v = null, sending = false, boards = [], built = '';
    var bar = el('div', { class: 'gn-scorebar', role: 'list', 'aria-label': 'Players' }), paper = el('div', { class: 'tt-paper' }), help = el('p', { class: 'gn-gamehelp', 'aria-live': 'polite' });
    host.appendChild(el('div', { class: 'tt' }, bar, paper, help));

    function who(id) { return api.player(id) || { color: '#888', name: '?' }; }
    function mine() { return m && m.status === 'active' && m.actors.indexOf(api.me) >= 0 && !sending; }
    function big() { return v.variant === 'ultimate'; }
    var PLACES = ['top left', 'top middle', 'top right', 'middle left', 'centre', 'middle right', 'bottom left', 'bottom middle', 'bottom right'];
    function open(b) { return !big() || (!v.big[b] && (v.next < 0 || v.next === b)); }

    function build() {
      built = v.variant;
      boards = [];
      GNC.clear(paper);
      paper.classList.toggle('tt-ultimate', big());
      var outer = big() ? el('div', { class: 'tt-big' }) : paper;
      if (big()) { outer.style.setProperty('--rule', '4px'); paper.appendChild(outer); }
      for (var b = 0; b < (big() ? 9 : 1); b++) (function (k) {
        var g = GNC.grid(3, 3, 'tt-board', function (c) { pick(k, c); }), box = big() ? el('div', { class: 'tt-small' }, g.node) : g.node;
        outer.appendChild(box);
        boards.push({ cells: g.cells, node: g.node, box: box });
      })(b);
    }

    function pick(b, c) {
      if (!mine()) return;
      var now = big() ? v.boards[b] : v.board;
      if (now[c]) return;
      if (!open(b)) { help.textContent = v.big[b] ? 'That board is already decided.' : 'Play in the highlighted board.'; api.sound('bad'); return; }
      var marks = now.slice(), draft = Object.assign({}, v, { current: null, last: { player: api.me, cell: c, board: b } });
      marks[c] = api.me;
      if (big()) { draft.boards = v.boards.slice(); draft.boards[b] = marks; draft.next = -2; } else draft.board = marks;
      sending = true;
      api.act({ type: 'mark', cell: c, board: big() ? b : undefined }, { draft: draft, hold: 380 }).then(function () { sending = false; render(); });
    }

    function strike(line) {
      var p = function (i) { return [(i % 3) * 33.3 + 16.7, Math.floor(i / 3) * 33.3 + 16.7]; }, a = p(line[0]), b = p(line[2]), dx = (b[0] - a[0]) * 0.17, dy = (b[1] - a[1]) * 0.17;
      var s = el('span');
      s.innerHTML = '<svg class="tt-strike" viewBox="0 0 100 100" aria-hidden="true"><path pathLength="1" d="M' + (a[0] - dx) + ' ' + (a[1] - dy) + 'L' + (b[0] + dx) + ' ' + (b[1] + dy) + '"/></svg>';
      return s.firstChild;
    }

    function render(arriving) {
      if (built !== v.variant) build();
      var last = v.last, seat = v.players.indexOf(api.me);
      boards.forEach(function (b, k) {
        var marks = big() ? v.boards[k] : v.board, free = mine() && open(k);
        b.cells.forEach(function (c, i) {
          var id = marks[i], newest = last && last.cell === i && (last.board || 0) === k, o = v.players.indexOf(id), key = id ? id : free ? 'free' : '';
          c.className = (free && !id ? 'tt-can' : '') + (newest && m.status === 'active' ? ' tt-new' : '');
          c.setAttribute('aria-label', (big() ? 'Board ' + PLACES[k] + ', square ' : '') + PLACES[i] + (id ? ', ' + (o ? 'O' : 'X') : ', empty'));
          if (c.dataset.k === key && !(arriving && newest)) return;
          c.dataset.k = key;
          c.style.color = id ? who(id).color : free ? who(api.me).color : '';
          c.innerHTML = id ? mark(o, arriving && newest ? 'tt-draw' : '') : free ? mark(seat, 'tt-ghost') : '';
        });
        if (!big()) return;
        b.box.classList.toggle('tt-open', m.status === 'active' && v.next !== -2 && open(k));
        b.node.setAttribute('aria-label', 'Board ' + PLACES[k] + (v.big[k] ? (v.big[k] === 'draw' ? ', drawn' : ', won by ' + who(v.big[k]).name) : ''));
        var old = b.box.querySelector('.tt-claim'), claim = v.big[k];
        if (old && !claim) old.remove();
        if (claim && !old) {
          var node = el('div', { class: 'tt-claim' + (last && last.board === k && last.claimed ? ' tt-pop' : ''), style: { color: claim === 'draw' ? null : who(claim).color } });
          if (claim === 'draw') node.textContent = 'Drawn'; else node.innerHTML = mark(v.players.indexOf(claim));
          b.box.appendChild(node);
        }
      });
      var line = paper.querySelector('.tt-strike');
      if (line && !v.line) line.remove();
      if (!line && v.line) (big() ? paper.firstChild : boards[0].node).appendChild(strike(v.line));

      GNC.plates(bar, api, v.players.map(function (id, o) {
        var chip = el('span', { style: { width: '26px', height: '26px', color: who(id).color, display: 'grid', placeItems: 'center' } });
        chip.innerHTML = mark(o);
        return { id: id, turn: m.status === 'active' && v.current === id, chip: chip, score: big() ? v.big.filter(function (x) { return x === id; }).length : null, note: big() ? 'boards' : null };
      }));
      if (m.status !== 'active') help.textContent = v.winner ? who(v.winner).name + (big() ? (v.line ? ' won three boards in a row.' : ' claimed more boards.') : ' made three in a row.') : 'Nobody wins this one.';
      else if (mine()) help.textContent = !big() ? 'Choose a square.' : v.next >= 0 ? 'Play in the highlighted board. Your square decides where ' + who(v.players[1 - seat]).name + ' plays next.' : 'Play in any open board.';
      else help.textContent = v.current ? who(v.current).name + ' to play.' : '';
    }

    return {
      update: function (match, info) {
        var arriving = GNC.arriving(m, match, info) && !!match.view.last;
        m = match; v = match.view;
        render(arriving);
        if (!arriving) return;
        api.sound('line');
        if (v.last.player !== api.me) api.announce(who(v.last.player).name + ' played ' + (big() ? 'board ' + PLACES[v.last.board] + ', ' : '') + PLACES[v.last.cell] + '.');
      },
      hint: function (a) { GNC.point(boards[a.board || 0].cells[a.cell]); api.announce('Try ' + PLACES[a.cell] + '.'); },
      destroy: function () {},
    };
  }

  GNC.games.tictactoe = { preview: preview, mount: mount, describe: function (rp, e, who) {
    var p = e.public || {}, names = ['top left', 'top middle', 'top right', 'middle left', 'centre', 'middle right', 'bottom left', 'bottom middle', 'bottom right'];
    if (e.type === 'mark') return who + ' played ' + (p.board !== undefined && p.board !== null ? 'in the ' + names[p.board] + ' board, ' : '') + names[p.cell] + (p.claimed && p.claimed !== 'draw' ? ', and claimed the board' : '') + '.';
  } };
})();
