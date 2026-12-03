// forge: the LETTERFORGE rules, kept apart from drawing and input so the same
// state machine drives a human player, the staged screenshots and the tests.
//
// The twist: every word you forge stokes the furnace. Heat multiplies the points
// of the next word, but the furnace cools while you idle, so the game rewards
// chaining words fast. Five rounds, each with a score quota and a clock; hit the
// quota and the round is banked, miss it and a life is lost.
import { makeSeededRandom } from './rng.js';
import { WORD_SET, findTraceableWords, wordBasePoints } from './words.js';

export const BOARD_SIZE = 5;
export const BOARD_CELLS = 25;
export const ROUND_SECONDS = 75;
export const QUOTAS = [400, 650, 950, 1300, 1700];
export const START_LIVES = 3;
export const START_HINTS = 3;
export const HEAT_PER_LETTER = 6;
export const HEAT_MAX = 100;
export const HEAT_COOL_PER_SECOND = 3;
export const HEAT_IDLE_DELAY = 2;
export const MIN_WORD = 3;

// Letters are dealt from a frequency-weighted bag so boards read like English.
const LETTER_BAG =
  'AAAAAAAAABBCCDDDDEEEEEEEEEEEEFFGGGHHIIIIIIIIJKLLLLMMNNNNNNOOOOOOOOPPQRRRRRRSSSSTTTTTTUUUVVWWXYYZ';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_ROUND = 'round';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

export const EVENT_NONE = 0;
export const EVENT_FORGED = 1;
export const EVENT_INVALID = 2;
export const EVENT_ROUND_DONE = 4;
export const EVENT_GAME_OVER = 8;
export const EVENT_WIN = 16;

/** Deal a board that holds at least `minWords` traceable dictionary words. */
export function dealBoard(rng, minWords = 4) {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const letters = [];
    for (let i = 0; i < BOARD_CELLS; i += 1) {
      letters.push(LETTER_BAG[rng.int(LETTER_BAG.length)]);
    }
    const found = findTraceableWords(letters);
    if (found.length >= minWords) return { letters, found };
  }
  // Extremely unlikely fallback: force-feed a known word across the top row.
  const letters = [];
  for (let i = 0; i < BOARD_CELLS; i += 1) letters.push(LETTER_BAG[rng.int(LETTER_BAG.length)]);
  const seed = 'FORGE';
  for (let i = 0; i < 5; i += 1) letters[i] = seed[i];
  return { letters, found: findTraceableWords(letters) };
}

function freshRoundState(game) {
  const dealt = dealBoard(game.rng);
  game.letters = dealt.letters;
  game.traceable = dealt.found;
  game.trace = [];
  game.traceWord = '';
  game.timeLeft = ROUND_SECONDS;
  game.roundScore = 0;
  game.forgedThisRound = [];
  game.hintPath = null;
  game.hintTimer = 0;
  game.flash = null;
  game.flashTimer = 0;
}

/** A new game. `seed` fixes every board, so a staged screenshot is reproducible. */
export function newGame(seed = 20261203) {
  const game = {
    seed,
    rng: makeSeededRandom(seed),
    screen: SCREEN_TITLE,
    round: 1,
    score: 0,
    best: 0,
    lives: START_LIVES,
    hints: START_HINTS,
    heat: 0,
    streak: 0,
    bestStreak: 0,
    idleTime: 0,
    letters: [],
    traceable: [],
    trace: [],
    traceWord: '',
    timeLeft: ROUND_SECONDS,
    roundScore: 0,
    forgedThisRound: [],
    forgedAll: [],
    hintPath: null,
    hintTimer: 0,
    flash: null,
    flashTimer: 0,
    message: '',
    messageTimer: 0,
    roundBonus: 0,
    totalForged: 0,
    longestWord: '',
  };
  freshRoundState(game);
  return game;
}

export function startGame(game) {  game.round = 1;
  game.score = 0;
  game.lives = START_LIVES;
  game.hints = START_HINTS;
  game.heat = 0;
  game.streak = 0;
  game.bestStreak = 0;
  game.totalForged = 0;
  game.longestWord = '';
  game.forgedAll = [];
  game.roundBonus = 0;
  game.message = '';
  game.messageTimer = 0;
  freshRoundState(game);
  game.screen = SCREEN_PLAY;
}

/** Restart in place (same object the renderer holds), with a fresh seed. */
export function restartGame(game) {
  const best = game.best;
  const fresh = newGame(game.seed + 1);
  for (const key of Object.keys(fresh)) game[key] = fresh[key];
  game.best = best;
  startGame(game);
}

function quotaFor(game) {
  return QUOTAS[game.round - 1];
}

export function roundQuota(game) {
  return quotaFor(game);
}

function heatMultiplier(game) {
  return 1 + game.heat / HEAT_MAX;
}

function streakMultiplier(game) {
  return 1 + Math.min(game.streak, 10) * 0.1;
}

/** Points the current trace would earn if forged now (0 when it is not a word). */
export function tracePoints(game) {
  if (game.traceWord.length < MIN_WORD) return 0;
  if (!WORD_SET.has(game.traceWord.toLowerCase())) return 0;
  return Math.round(wordBasePoints(game.traceWord) * heatMultiplier(game) * streakMultiplier(game));
}

function adjacent(a, b) {
  const ar = Math.floor(a / 5);
  const ac = a % 5;
  const br = Math.floor(b / 5);
  const bc = b % 5;
  return Math.abs(ar - br) <= 1 && Math.abs(ac - bc) <= 1 && a !== b;
}

/** Begin a trace on tile `index`. Returns false when the tile cannot start one. */
export function beginTrace(game, index) {
  if (game.screen !== SCREEN_PLAY) return false;
  game.trace = [index];
  game.traceWord = game.letters[index];
  return true;
}

/** Extend the trace to an adjacent, unused tile. Backtracking one step undoes it. */
export function extendTrace(game, index) {
  if (game.trace.length === 0) return beginTrace(game, index);
  const last = game.trace[game.trace.length - 1];
  if (game.trace.length > 1 && index === game.trace[game.trace.length - 2]) {
    game.trace.pop();
    game.traceWord = game.traceWord.slice(0, -1);
    return true;
  }
  if (game.trace.includes(index)) return false;
  if (!adjacent(last, index)) return false;
  game.trace.push(index);
  game.traceWord += game.letters[index];
  return true;
}

function note(game, text) {
  game.message = text;
  game.messageTimer = 2.5;
}

function stoke(game, letters) {
  game.heat = Math.min(HEAT_MAX, game.heat + letters * HEAT_PER_LETTER);
  game.idleTime = 0;
}

/** Forge the traced word. Returns an event mask; invalid traces flash and cost the streak. */
export function submitTrace(game) {
  if (game.trace.length === 0) return EVENT_NONE;
  const word = game.traceWord;
  game.trace = [];
  game.traceWord = '';
  if (word.length < MIN_WORD) {
    note(game, 'Too short — forge words of 3 letters or more.');
    game.streak = 0;
    game.flash = { kind: 'bad', text: word };
    game.flashTimer = 0.9;
    return EVENT_INVALID;
  }
  if (!WORD_SET.has(word.toLowerCase())) {
    note(game, `"${word}" is not in the forge book.`);
    game.streak = 0;
    game.flash = { kind: 'bad', text: word };
    game.flashTimer = 0.9;
    return EVENT_INVALID;
  }
  if (game.forgedThisRound.some((f) => f.word === word)) {
    note(game, `"${word}" is already forged this round.`);
    game.streak = 0;
    game.flash = { kind: 'bad', text: word };
    game.flashTimer = 0.9;
    return EVENT_INVALID;
  }
  const points = Math.round(wordBasePoints(word) * heatMultiplier(game) * streakMultiplier(game));
  game.score += points;
  game.roundScore += points;
  game.streak += 1;
  game.bestStreak = Math.max(game.bestStreak, game.streak);
  if (word.length > game.longestWord.length) game.longestWord = word;
  game.totalForged += 1;
  const entry = { word, points, heat: game.heat };
  game.forgedThisRound.push(entry);
  game.forgedAll.push(entry);
  stoke(game, word.length);
  game.flash = { kind: 'good', text: `+${points}  ${word}` };
  game.flashTimer = 1.1;
  if (game.roundScore >= quotaFor(game)) return finishRound(game) | EVENT_FORGED;
  return EVENT_FORGED;
}

/** The quota is met: bank the round, pay a time bonus, open the next round. */
export function finishRound(game) {
  const bonus = Math.round(game.timeLeft) * 5;
  game.roundBonus = bonus;
  game.score += bonus;
  game.screen = SCREEN_ROUND;
  if (game.round >= QUOTAS.length) {
    game.screen = SCREEN_WIN;
    game.best = Math.max(game.best, game.score);
    return EVENT_WIN;
  }
  return EVENT_ROUND_DONE;
}

export function nextRound(game) {
  game.round += 1;
  game.heat = Math.max(30, Math.floor(game.heat / 2));
  freshRoundState(game);
  game.screen = SCREEN_PLAY;
}

/** The clock ran out: lose a life and retry the round, or the game ends. */
export function failRound(game) {
  game.lives -= 1;
  game.streak = 0;
  if (game.lives <= 0) {
    game.screen = SCREEN_OVER;
    game.best = Math.max(game.best, game.score);
    return EVENT_GAME_OVER;
  }
  freshRoundState(game);
  game.screen = SCREEN_PLAY;
  note(game, `Time! A life is lost — ${game.lives} left.`);
  return EVENT_NONE;
}

/** Spend a hint: light up one traceable word on the board for a few seconds. */
export function useHint(game) {
  if (game.screen !== SCREEN_PLAY) return false;
  if (game.hints <= 0) {
    note(game, 'No hints left — forge on!');
    return false;
  }
  const unmade = game.traceable.filter((t) => !game.forgedThisRound.some((f) => f.word.toLowerCase() === t.word));
  if (unmade.length === 0) {
    note(game, 'Every word on this board is already forged.');
    return false;
  }
  game.hints -= 1;
  const pick = unmade[game.rng.int(unmade.length)];
  game.hintPath = pick.path;
  game.hintTimer = 4;
  note(game, `Hint: a ${pick.word.length}-letter word glows on the board.`);
  return true;
}

/** Reshuffle the board's letters (costs 10 heat) when the board feels dead. */
export function shuffleBoard(game) {
  if (game.screen !== SCREEN_PLAY) return false;
  if (game.heat < 10 && game.score > 0) {
    note(game, 'Shuffle needs 10 heat — forge a word first.');
    return false;
  }
  game.heat = Math.max(0, game.heat - 10);
  const dealt = dealBoard(game.rng);
  game.letters = dealt.letters;
  game.traceable = dealt.found;
  game.trace = [];
  game.traceWord = '';
  game.hintPath = null;
  game.hintTimer = 0;
  note(game, 'Board reshuffled — fresh words to find.');
  return true;
}

/** Advance clocks: the round timer, the cooling furnace, hint and message fades. */
export function update(game, dt) {
  if (game.messageTimer > 0) game.messageTimer -= dt;
  if (game.flashTimer > 0) game.flashTimer -= dt;
  if (game.hintTimer > 0) {
    game.hintTimer -= dt;
    if (game.hintTimer <= 0) game.hintPath = null;
  }
  if (game.screen !== SCREEN_PLAY) return EVENT_NONE;
  game.timeLeft -= dt;
  game.idleTime += dt;
  if (game.idleTime > HEAT_IDLE_DELAY && game.heat > 0) {
    game.heat = Math.max(0, game.heat - HEAT_COOL_PER_SECOND * dt);
  }
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    return failRound(game);
  }
  return EVENT_NONE;
}
