// input: mouse drag tracing and keyboard play for LETTERFORGE, wired to the
// canvas only — no DOM buttons, so the game is one surface to screenshot.
import {
  BOARD_X, BOARD_Y, VIEW_HEIGHT, VIEW_WIDTH,
} from './render.js';
import {
  SCREEN_OVER, SCREEN_PLAY, SCREEN_ROUND, SCREEN_TITLE, SCREEN_WIN,
  beginTrace, extendTrace, nextRound, restartGame, startGame, submitTrace, shuffleBoard, useHint,
} from './forge.js';

const TILE = 96;
const GAP = 14;

function tileAt(x, y) {
  const relX = x - BOARD_X;
  const relY = y - BOARD_Y;
  if (relX < 0 || relY < 0) return -1;
  const col = Math.floor(relX / (TILE + GAP));
  const row = Math.floor(relY / (TILE + GAP));
  if (col > 4 || row > 4) return -1;
  const inX = relX - col * (TILE + GAP);
  const inY = relY - row * (TILE + GAP);
  if (inX > TILE || inY > TILE) return -1;
  return row * 5 + col;
}

/** Wire pointer and keyboard controls onto `canvas` for `game`. */
export function wireInput(canvas, game) {
  let tracing = false;
  let cursor = 12;

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * VIEW_HEIGHT,
    };
  }

  function advance() {
    if (game.screen === SCREEN_TITLE) {
      startGame(game);
    } else if (game.screen === SCREEN_ROUND) {
      nextRound(game);
    } else if (game.screen === SCREEN_OVER || game.screen === SCREEN_WIN) {
      restartGame(game);
    }
  }

  canvas.addEventListener('pointerdown', (event) => {
    canvas.focus();
    if (game.screen !== SCREEN_PLAY) {
      advance();
      return;
    }
    const point = canvasPoint(event);
    const index = tileAt(point.x, point.y);
    if (index >= 0) {
      tracing = true;
      beginTrace(game, index);
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!tracing || game.screen !== SCREEN_PLAY) return;
    const point = canvasPoint(event);
    const index = tileAt(point.x, point.y);
    if (index >= 0) extendTrace(game, index);
  });

  function endTrace() {
    if (!tracing) return;
    tracing = false;
    if (game.screen === SCREEN_PLAY) submitTrace(game);
  }

  canvas.addEventListener('pointerup', endTrace);
  canvas.addEventListener('pointercancel', endTrace);
  canvas.addEventListener('pointerleave', endTrace);

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      if (game.screen !== SCREEN_PLAY) {
        event.preventDefault();
        advance();
      } else if (game.trace.length > 0) {
        event.preventDefault();
        submitTrace(game);
      }
      return;
    }
    if (game.screen !== SCREEN_PLAY) return;
    if (event.key === 'h' || event.key === 'H') {
      useHint(game);
      return;
    }
    if (event.key === 's' || event.key === 'S') {
      shuffleBoard(game);
      return;
    }
    if (event.key === 'Backspace' && game.trace.length > 0) {
      game.trace.pop();
      game.traceWord = game.traceWord.slice(0, -1);
      return;
    }
    const moves = { ArrowUp: -5, ArrowDown: 5, ArrowLeft: -1, ArrowRight: 1 };
    const step = moves[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const row = Math.floor(cursor / 5);
    const col = cursor % 5;
    const nextRow = Math.min(4, Math.max(0, row + Math.floor(step / 5)));
    const nextCol = Math.min(4, Math.max(0, col + (step % 5)));
    cursor = nextRow * 5 + nextCol;
    if (game.trace.length === 0) beginTrace(game, cursor);
    else extendTrace(game, cursor);
  });
}
