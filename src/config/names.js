/**
 * Display names, in one place. Internal ids (game ids, storage keys) never change when
 * a display name does, so renaming a game here is safe for existing installations.
 */
var GN = typeof GN !== 'undefined' ? GN : {};

GN.NAMES = {
  platform: 'Game Night',
  games: {
    // this is also the order on the lobby shelf
    wordwright: 'Wordwright',
    chess: 'Chess',
    eights: 'Crazy Eights',
    ginrummy: 'Gin Rummy',
    gofish: 'Go Fish',
    war: 'War',
    seabattle: 'Sea Battle',
    fleetwood: 'Fleetwood',
    fourinarow: 'Four in a Row',
    checkers: 'Checkers',
    reversi: 'Reversi',
    mancala: 'Mancala',
    fivefold: 'Fivefold',          // the five-dice scorecard game; rename freely
    dots: 'Dots and Boxes',
    tictactoe: 'Tic-tac-toe',
  },
};
