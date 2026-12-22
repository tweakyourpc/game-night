/*
 * Checkers in the browser. Each player sees their own pieces at the bottom.
 *   mouse or touch: drag a piece, or tap it and then a marked square
 *   keyboard: arrow keys move around the board, Enter picks up and puts down
 * When a capture is compulsory only the capturing pieces are offered; during a multi-jump
 * the continuing piece stays selected. Squares are named a1-h8 from Dark's side.
 */
(function () {
  var N = 8, CROWN = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M14 30l18 20 18-32 18 32 18-20-9 48H23z" fill="currentColor"/><path d="M24 86h52" stroke="currentColor" stroke-width="7" stroke-linecap="round"/></svg>';
  var CSS = [
    '.ck { display: grid; gap: 10px; justify-items: center; }',
    '.ck-frame { width: min(var(--gn-board), max(300px, calc(100vh - 305px))); box-sizing: border-box; padding: 12px; }',
    '.ck-board { display: grid; grid-template-columns: repeat(8, 1fr); aspect-ratio: 1; }',
    '.ck-board > button { position: relative; display: grid; place-items: center; border: 0; padding: 0; min-width: 0; min-height: 0; background: var(--gn-board-cell); cursor: default; touch-action: manipulation; user-select: none; -webkit-user-select: none; }',
    '.ck-board > .ck-d { background: var(--gn-board-dark); }',
    '.ck-board > button:focus-visible { outline: 3px solid var(--gn-focus); outline-offset: -3px; z-index: 3; }',
    '.ck-was::after { content: ""; position: absolute; inset: 0; background: var(--gn-highlight); opacity: .25; }',
    '.ck-board > .ck-to { cursor: pointer; } .ck-to::before { content: ""; position: absolute; width: 30%; height: 30%; border-radius: 50%; background: var(--gn-highlight); box-shadow: 0 0 0 3px rgba(0,0,0,.3); }',
    '.ck-take::before { width: 58%; height: 58%; box-sizing: border-box; background: none; border: 5px solid var(--gn-highlight); }',
    '.ck-piece { position: relative; width: 80%; height: 80%; font-size: clamp(14px, 3.4vw, 26px); z-index: 1; }',
    '.ck-piece::before { content: ""; position: absolute; inset: 15%; border-radius: 50%; box-shadow: inset 0 0 0 2px currentColor; opacity: .3; }',
    '.ck-piece svg { width: 56%; height: 56%; }',
    '.ck-can .ck-piece { outline: 3px solid var(--gn-highlight); outline-offset: -1px; } .ck-sel .ck-piece { outline: 4px solid var(--gn-focus); transform: scale(1.08); }',
    '.ck-must .ck-piece { animation: ck-must .7s ease-in-out infinite alternate; } @keyframes ck-must { to { outline-offset: 3px; } }',
    '.ck-slide { animation: ck-slide .28s cubic-bezier(.3,.7,.3,1) both; z-index: 5; } .ck-hop { animation: ck-hop .34s ease-in-out both; z-index: 5; }',
    '@keyframes ck-slide { from { transform: translate(var(--dx), var(--dy)); } } @keyframes ck-hop { from { transform: translate(var(--dx), var(--dy)); } 50% { transform: translate(calc(var(--dx) / 2), calc(var(--dy) / 2)) scale(1.3); } to { transform: none; } }',
    '.ck-gone { position: absolute; animation: ck-gone .35s .16s ease-in both; pointer-events: none; } @keyframes ck-gone { to { opacity: 0; transform: scale(.3); } }',
    '.ck-crown svg { animation: ck-crown .5s .3s cubic-bezier(.2,1.7,.4,1) both; } @keyframes ck-crown { from { transform: scale(0) rotate(-40deg); } }',
    '.ck-co { position: absolute; font: 700 10px/1 var(--gn-font-ui); opacity: .7; pointer-events: none; color: #21170f; } .ck-d .ck-co { color: #fff; } .ck-co.f { right: 3px; bottom: 2px; } .ck-co.r { left: 3px; top: 3px; }',
  ].join('\n');

  function preview(el) {
    var h = '<svg viewBox="0 0 240 180">', men = { '0,3': 1, '0,5': 1, '1,2': 1, '1,6': 1, '2,3': 1, '3,4': 0, '4,1': 0, '4,5': 0, '5,2': 0, '5,6': 0, '2,7': 1 };
    for (var r = 0; r < 6; r++) for (var c = 0; c < 8; c++) {
      h += '<rect x="' + c * 30 + '" y="' + r * 30 + '" width="30" height="30" fill="var(--gn-board-' + ((r + c) % 2 ? 'dark' : 'cell') + ')"/>';
      var o = men[r + ',' + c];
      if (o !== undefined) h += '<circle cx="' + (c * 30 + 15) + '" cy="' + (r * 30 + 16.5) + '" r="11.800" fill="rgba(0,0,0,.45)"/><circle cx="' + (c * 30 + 15) + '" cy="' + (r * 30 + 15) + '" r="11.800" fill="var(--gn-' + (o ? 'light' : 'dark') + ')"/><circle cx="' + (c * 30 + 15) + '" cy="' + (r * 30 + 15) + '" r="7.500" fill="none" stroke="var(--gn-' + (o ? 'light' : 'dark') + '-ink)" opacity=".6"/>';
    }
    el.innerHTML = h + '</svg>';
  }

  function sqName(rc) { return 'abcdefgh'[rc[1]] + (N - rc[0]); }

  function mount(host, api) {
    GNC.css('ck-css', CSS);
    var el = api.el, m = null, v = null, sel = -1, sending = false, dropped = false, shown = [], until = 0;
    var grid = GNC.grid(N, N, 'ck-board', onPick, { can: function (i) { return from(sq(i)).length > 0; }, start: function (i) { sel = sq(i); paint(); }, drop: function (a, b) {
      if (b < 0 || a === b) return;
      dropped = true;
      if (!tryMove(sq(a), sq(b))) dropped = false;
    } });
    var bar = el('div', { class: 'gn-scorebar', role: 'list', 'aria-label': 'Players' }), offer = el('div', { 'aria-live': 'polite' });
    var help = el('p', { class: 'gn-gamehelp', 'aria-live': 'polite' }), controls = el('div', { class: 'gn-row gn-wrap', style: { justifyContent: 'center' } });
    host.appendChild(el('div', { class: 'ck' }, bar, offer, el('div', { class: 'ck-frame gn-board-frame' }, grid.node), help, controls));

    function seat() { return v.players.indexOf(api.me); }
    function flipped() { return seat() === 1; }
    function sq(i) { return flipped() ? 63 - i : i; }                 // screen square <-> board square
    function num(rc) { return rc[0] * N + rc[1]; }
    function mine() { return m && m.status === 'active' && m.actors.indexOf(api.me) >= 0 && v.current === api.me && !sending; }
    function from(s) { return mine() ? v.legal.filter(function (x) { return num(x.from) === s; }) : []; }
    function who(id) { return api.player(id) || { name: '?' }; }
    function tone(o) { return o ? 'Light' : 'Dark'; }
    function send(action, opts) { sending = true; return api.act(action, opts).then(function (r) { sending = false; render(); return r; }); }

    function onPick(i) {
      var s = sq(i), p = v.rows[s >> 3][s & 7];
      if (!mine()) return;
      if (sel >= 0 && s !== sel && tryMove(sel, s)) return;
      if (from(s).length) { if (!v.continuing) sel = s === sel ? -1 : s; api.sound('click'); return paint(); }
      if (p && p.o === v.turn) help.textContent = v.continuing ? 'Keep jumping with the same piece.' : v.mustCapture ? 'You must capture: choose a highlighted piece.' : 'That piece has nowhere to go.';
    }

    function tryMove(a, b) {
      var mv = from(a).filter(function (x) { return num(x.to) === b; })[0];
      if (!mv) return false;
      var rows = v.rows.map(function (r) { return r.slice(); }), p = rows[mv.from[0]][mv.from[1]], pieces = v.pieces.slice(), gone = null;
      var crowned = !p.k && mv.to[0] === (p.o ? N - 1 : 0);
      rows[mv.from[0]][mv.from[1]] = null;
      rows[mv.to[0]][mv.to[1]] = { o: p.o, k: p.k || crowned };
      if (mv.capture) { gone = { at: mv.capture, king: rows[mv.capture[0]][mv.capture[1]].k }; rows[mv.capture[0]][mv.capture[1]] = null; pieces[1 - p.o]--; }
      sel = -1;
      send({ type: 'move', from: mv.from, to: mv.to }, { hold: 340, draft: Object.assign({}, v, { rows: rows, pieces: pieces, current: null, legal: [], continuing: null, mustCapture: false, drawOffer: null,
        last: { player: api.me, from: mv.from, to: mv.to, captured: gone, crowned: crowned } }) });
      return true;
    }

    function paint() {
      var targets = {}, last = v.last;
      if (v.continuing && mine()) sel = num(v.continuing);
      from(sel).forEach(function (x) { targets[num(x.to)] = x; });
      grid.cells.forEach(function (c, i) {
        var s = sq(i), rc = [s >> 3, s & 7], p = v.rows[rc[0]][rc[1]], can = from(s).length > 0, t = targets[s];
        c.className = ((rc[0] + rc[1]) % 2 ? 'ck-d' : '') + (last && (num(last.from) === s || num(last.to) === s) ? ' ck-was' : '') + (can ? ' ck-can gn-grab' + (v.mustCapture ? ' ck-must' : '') : '') +
          (s === sel ? ' ck-sel' : '') + (t ? ' ck-to' + (t.capture ? ' ck-take' : '') : '');
        c.setAttribute('aria-label', sqName(rc) + (p ? ', ' + tone(p.o) + (p.k ? ' king' : ' man') : ', empty') + (can ? (v.mustCapture ? ', must capture' : ', can move') : '') + (s === sel ? ', selected' : '') +
          (t ? (t.capture ? ', jump here to capture ' + sqName(t.capture) : ', move here') : ''));
      });
    }

    function render(arriving) {
      var last = v.last, k = flipped() ? -1 : 1;
      grid.node.setAttribute('aria-label', 'Checkers board, seen from ' + tone(flipped() ? 1 : 0) + '’s side');
      grid.cells.forEach(function (c, i) {
        var s = sq(i), p = v.rows[s >> 3][s & 7], moving = arriving && num(last.to) === s, key = (p ? p.o + (p.k ? 'k' : 'm') : '-') + k;
        if (shown[i] === key && !moving) return;
        shown[i] = key;
        GNC.clear(c);
        if (i > 55) c.appendChild(el('span', { class: 'ck-co f', 'aria-hidden': 'true' }, 'abcdefgh'[s & 7]));
        if (i % 8 === 0) c.appendChild(el('span', { class: 'ck-co r', 'aria-hidden': 'true' }, String(N - (s >> 3))));
        if (!p) return;
        var d = el('span', { class: 'ck-piece gn-tone gn-tone' + p.o, 'data-piece': '', 'aria-hidden': 'true' });
        if (p.k) d.innerHTML = CROWN;
        if (moving && !dropped) {
          d.style.setProperty('--dx', (last.from[1] - last.to[1]) * k * 125 + '%'); d.style.setProperty('--dy', (last.from[0] - last.to[0]) * k * 125 + '%');
          d.classList.add(last.captured ? 'ck-hop' : 'ck-slide');
        }
        if (moving && last.crowned) d.classList.add('ck-crown');
        c.appendChild(d);
      });
      if (arriving && last.captured) {
        var g = el('span', { class: 'ck-piece ck-gone gn-tone gn-tone' + (1 - v.players.indexOf(last.player)), 'aria-hidden': 'true' });
        if (last.captured.king) g.innerHTML = CROWN;
        grid.cells[sq(num(last.captured.at))].appendChild(g);
        setTimeout(function () { g.remove(); }, 540);
      }
      dropped = false;
      paint();

      var me = seat(), foe = who(v.players[1 - me]);
      GNC.plates(bar, api, v.players.map(function (id, o) {
        return { id: id, turn: m.status === 'active' && v.current === id, score: v.pieces[o], note: tone(o), chip: el('span', { class: 'gn-tone gn-tone-chip gn-tone' + o, 'aria-hidden': 'true' }) };
      }));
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
      else if (mine()) help.textContent = v.continuing ? 'Keep jumping: the same piece must capture again.' : v.mustCapture ? 'You must capture. Choose a highlighted piece.' : 'Drag a piece, or tap it and then a square.';
      else help.textContent = v.current ? who(v.current).name + ' to move.' : '';
    }

    return {
      update: function (match, info) {
        var before = v && JSON.stringify(v.rows), arriving = GNC.arriving(m, match, info) && !!match.view.last && before !== JSON.stringify(match.view.rows);
        m = match; v = match.view;
        sel = -1;
        render(arriving);
        if (v.drawOffer && v.drawOffer !== api.me && seat() >= 0) api.announce(who(v.drawOffer).name + ' offers a draw.');
        if (!arriving) return;
        var last = v.last;
        until = Date.now() + 420;
        api.sound(last.captured ? 'capture' : 'place');
        if (last.crowned) setTimeout(function () { api.sound('score'); }, 260);
        if (last.player !== api.me) api.announce(who(last.player).name + ' moved ' + sqName(last.from) + ' to ' + sqName(last.to) + (last.captured ? ', capturing on ' + sqName(last.captured.at) : '') + (last.crowned ? ', and was crowned' : '') + '.');
      },
      busy: function () { return until - Date.now(); },
      hint: function (a) {
        if (a.type !== 'move') return api.toast('No better idea here.', 'info');
        sel = num(a.from); paint();
        GNC.point(grid.cells[sq(num(a.from))]); GNC.point(grid.cells[sq(num(a.to))]);
        api.announce('Try ' + sqName(a.from) + ' to ' + sqName(a.to) + '.');
      },
      destroy: function () {},
    };
  }

  GNC.games.checkers = { preview: preview, mount: mount };
})();
