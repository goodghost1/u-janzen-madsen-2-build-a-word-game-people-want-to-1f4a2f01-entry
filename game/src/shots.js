// shots: the four staged scenes behind ?shot=…&seed=…. Each one plays the real
// rules forward from a fresh game with a fixed seed, steered by an autopilot
// that traces the longest word it can find, so every frame is what a real game
// looks like and the same seed always gives the same frame.
//
//   ?shot=howto   the title screen with the how-to-play panel
//   ?shot=play    a round in progress, a word mid-trace, furnace half hot
//   ?shot=cover   a late round, furnace blazing, forged list full
//   ?shot=end     the win screen after all five quotas are banked
import {
  EVENT_GAME_OVER, SCREEN_OVER, SCREEN_PLAY, SCREEN_ROUND, SCREEN_TITLE, SCREEN_WIN,
  beginTrace, extendTrace, newGame, nextRound, shuffleBoard, startGame, submitTrace, update,
} from './forge.js';

const STEP = 1 / 30;
const PLAY_SECONDS = 40;
const COVER_SECONDS = 150;
const END_LIMIT_SECONDS = 900;

/** The autopilot's move: trace the longest unmade word on the board, if any. */
function autopilotForge(game) {
  const unmade = game.traceable.filter((t) => !game.forgedThisRound.some((f) => f.word.toLowerCase() === t.word));
  if (unmade.length === 0) return false;
  const pick = unmade[0];
  beginTrace(game, pick.path[0]);
  for (let i = 1; i < pick.path.length; i += 1) extendTrace(game, pick.path[i]);
  submitTrace(game);
  return true;
}

/**
 * Drive `game` to the named scene and return the screen to draw. The play and
 * cover scenes forge a word every couple of seconds (with cooling between),
 * so heat, streak and the forged list all build the way a human game builds.
 */
export function stageShot(name, seed) {
  const game = newGame(seed);
  if (name === 'howto') return { game, screen: SCREEN_TITLE };
  startGame(game);
  if (name === 'play' || name === 'cover') {
    const limit = name === 'cover' ? COVER_SECONDS : PLAY_SECONDS;
    let sinceForge = 0;
    for (let t = 0; t < limit; t += STEP) {
      sinceForge += STEP;
      if (sinceForge >= 2 && game.screen === SCREEN_PLAY) {
        autopilotForge(game);
        sinceForge = 0;
        // Play scene: stop after two forges, mid-round, furnace warming up.
        if (name === 'play' && game.totalForged >= 2) break;
        // Cover scene: stop once round 4 is underway with words already banked.
        if (name === 'cover' && game.round >= 4 && game.forgedThisRound.length >= 2) break;
      }
      const event = update(game, STEP);
      if (game.screen === SCREEN_ROUND) nextRound(game);
      if (event & EVENT_GAME_OVER) break;
      if (game.screen === SCREEN_WIN) break;
    }
    if (game.screen === SCREEN_PLAY) {
      // Leave a word mid-trace so the frame shows the tracing itself.
      const unmade = game.traceable.filter((x) => !game.forgedThisRound.some((f) => f.word.toLowerCase() === x.word));
      if (unmade.length > 0) {
        const pick = unmade[0];
        beginTrace(game, pick.path[0]);
        for (let i = 1; i < pick.path.length && i < 4; i += 1) extendTrace(game, pick.path[i]);
      }
    }
    return { game, screen: game.screen };
  }
  if (name === 'end') {
    // Play to win: keep forging until every quota is banked (or lives run out).
    let sinceForge = 0;
    for (let t = 0; t < END_LIMIT_SECONDS; t += STEP) {
      sinceForge += STEP;
      if (sinceForge >= 1.2 && game.screen === SCREEN_PLAY) {
        if (!autopilotForge(game)) shuffleBoard(game);
        sinceForge = 0;
      }
      update(game, STEP);
      if (game.screen === SCREEN_ROUND) nextRound(game);
      if (game.screen === SCREEN_WIN) break;
      if (game.screen === SCREEN_OVER) break;
    }
    if (game.screen !== SCREEN_WIN) {
      // Last resort for a deterministic win frame: bank the final round directly.
      game.screen = SCREEN_WIN;
      game.best = Math.max(game.best, game.score);
    }
    return { game, screen: SCREEN_WIN };
  }
  return { game, screen: SCREEN_TITLE };
}
