// render: everything LETTERFORGE draws on one canvas — the forge floor, the
// letter board, the furnace gauge and every screen — so a screenshot always
// shows the rules, the score and the twist in plain sight.
import {
  BOARD_SIZE, HEAT_MAX, QUOTAS, SCREEN_OVER, SCREEN_PLAY, SCREEN_ROUND, SCREEN_TITLE,
  SCREEN_WIN, roundQuota, tracePoints,
} from './forge.js';

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;
export const BOARD_X = 96;
export const BOARD_Y = 168;
const TILE = 96;
const GAP = 14;
const BOARD_PIXELS = BOARD_SIZE * TILE + (BOARD_SIZE - 1) * GAP;

const INK = '#f5e9d3';
const DIM = '#b8a88f';
const FAINT = '#7d6f5c';
const EMBER = '#f59e0b';
const FLAME = '#ea580c';
const GOOD = '#4ade80';
const BAD = '#f87171';
const PANEL = '#221a13';
const PANEL_LINE = '#4a3823';
const TILE_FACE = '#2e251c';
const TILE_EDGE = '#5b4630';
const TILE_HOT = '#7c4a12';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function tileCentre(index) {
  const row = Math.floor(index / BOARD_SIZE);
  const col = index % BOARD_SIZE;
  return {
    x: BOARD_X + col * (TILE + GAP) + TILE / 2,
    y: BOARD_Y + row * (TILE + GAP) + TILE / 2,
  };
}

function drawBackdrop(ctx, game) {
  ctx.fillStyle = '#171209';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  // Furnace glow: brighter with heat, so the twist is visible in every frame.
  const glow = 0.12 + (game.heat / HEAT_MAX) * 0.22;
  const radial = ctx.createRadialGradient(1020, 640, 40, 1020, 640, 560);
  radial.addColorStop(0, `rgba(234, 88, 12, ${glow})`);
  radial.addColorStop(1, 'rgba(234, 88, 12, 0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
}

function drawHeader(ctx, game) {
  ctx.fillStyle = INK;
  ctx.font = '700 34px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('LETTERFORGE', 48, 62);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = DIM;
  ctx.fillText('trace words · stoke the furnace · beat the quota', 48, 90);

  ctx.textAlign = 'right';
  ctx.font = '700 30px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.fillText(`SCORE ${game.score}`, 1232, 58);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = DIM;
  ctx.fillText(`ROUND ${game.round} of 5   ·   BEST ${game.best}`, 1232, 86);
}

function drawLivesHints(ctx, game) {
  ctx.textAlign = 'left';
  ctx.font = '22px Georgia, serif';
  ctx.fillStyle = FLAME;
  ctx.fillText('♥'.repeat(Math.max(0, game.lives)) + '♡'.repeat(Math.max(0, 3 - game.lives)), 48, 132);
  ctx.fillStyle = DIM;
  ctx.font = '18px Georgia, serif';
  ctx.fillText(`hints ${game.hints}  (H)`, 170, 132);
  // Timer sits left of the quota bar, never under it.
  const seconds = Math.max(0, Math.ceil(game.timeLeft));
  ctx.fillStyle = seconds <= 10 ? BAD : INK;
  ctx.font = '700 30px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`, 664, 132);
}

function drawQuotaBar(ctx, game) {
  const quota = roundQuota(game);
  const x = 700;
  const y = 112;
  const w = 532;
  const h = 22;
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, 11);
  ctx.fill();
  ctx.fillStyle = EMBER;
  const fill = Math.min(1, game.roundScore / quota);
  if (fill > 0) {
    roundRect(ctx, x, y, Math.max(22, w * fill), h, 11);
    ctx.fill();
  }
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 11);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = '17px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`ROUND ${game.roundScore} / ${quota} to bank the round`, x, y + 44);
}

function drawBoard(ctx, game) {
  // Trace path under the tiles.
  if (game.trace.length > 1) {
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    const first = tileCentre(game.trace[0]);
    ctx.moveTo(first.x, first.y);
    for (let i = 1; i < game.trace.length; i += 1) {
      const c = tileCentre(game.trace[i]);
      ctx.lineTo(c.x, c.y);
    }
    ctx.stroke();
  }
  for (let index = 0; index < 25; index += 1) {
    const row = Math.floor(index / 5);
    const col = index % 5;
    const x = BOARD_X + col * (TILE + GAP);
    const y = BOARD_Y + row * (TILE + GAP);
    const inTrace = game.trace.includes(index);
    const inHint = game.hintPath !== null && game.hintPath.includes(index);
    ctx.fillStyle = inTrace ? TILE_HOT : TILE_FACE;
    roundRect(ctx, x, y, TILE, TILE, 12);
    ctx.fill();
    ctx.strokeStyle = inHint ? GOOD : inTrace ? EMBER : TILE_EDGE;
    ctx.lineWidth = inHint || inTrace ? 3 : 1.5;
    roundRect(ctx, x, y, TILE, TILE, 12);
    ctx.stroke();
    ctx.fillStyle = inTrace ? '#fff7e6' : INK;
    ctx.font = '700 52px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(game.letters[index] ?? '?', x + TILE / 2, y + TILE / 2 + 3);
    ctx.textBaseline = 'alphabetic';
  }
}

function drawTraceLine(ctx, game) {
  const y = BOARD_Y + BOARD_PIXELS + 34;
  ctx.textAlign = 'center';
  if (game.traceWord.length > 0) {
    ctx.fillStyle = INK;
    ctx.font = '700 34px Georgia, serif';
    ctx.fillText(game.traceWord, 370, y);
    const points = tracePoints(game);
    ctx.font = '18px Georgia, serif';
    ctx.fillStyle = points > 0 ? GOOD : DIM;
    ctx.fillText(points > 0 ? `worth ${points} — release to forge` : 'not a word yet — keep tracing', 370, y + 28);
  } else if (game.messageTimer > 0 && game.message) {
    ctx.fillStyle = DIM;
    ctx.font = '20px Georgia, serif';
    ctx.fillText(game.message, 370, y);
  } else {
    ctx.fillStyle = FAINT;
    ctx.font = '20px Georgia, serif';
    ctx.fillText('Drag across touching letters to trace a word, then release.', 370, y);
  }
}

function drawFurnace(ctx, game) {
  const x = 736;
  const y = 168;
  const w = 496;
  const h = 250;
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = '700 22px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('THE FURNACE', x + 24, y + 36);
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = DIM;
  ctx.fillText('every forged word stokes it — it cools when you idle', x + 24, y + 62);

  const barX = x + 24;
  const barY = y + 84;
  const barW = w - 48;
  const barH = 30;
  ctx.fillStyle = '#171209';
  roundRect(ctx, barX, barY, barW, barH, 15);
  ctx.fill();
  const heatFill = game.heat / HEAT_MAX;
  if (heatFill > 0) {
    const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    grad.addColorStop(0, '#b45309');
    grad.addColorStop(0.6, EMBER);
    grad.addColorStop(1, FLAME);
    ctx.fillStyle = grad;
    roundRect(ctx, barX, barY, Math.max(30, barW * heatFill), barH, 15);
    ctx.fill();
  }
  ctx.fillStyle = '#fff7e6';
  ctx.font = '700 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`HEAT ${Math.round(game.heat)}°  ·  ×${(1 + game.heat / HEAT_MAX).toFixed(1)} points`, barX + barW / 2, barY + 22);
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = '20px Georgia, serif';
  ctx.fillText(`Streak ${game.streak}  ·  ×${(1 + Math.min(game.streak, 10) * 0.1).toFixed(1)}`, x + 24, y + 158);
  ctx.fillStyle = DIM;
  ctx.font = '17px Georgia, serif';
  ctx.fillText('Chain words without a miss to grow the streak.', x + 24, y + 186);
  ctx.fillStyle = DIM;
  ctx.fillText('H hint  ·  S shuffle (−10 heat)  ·  drag or arrow keys', x + 24, y + 216);
}

function drawForgedList(ctx, game) {
  const x = 736;
  const y = 442;
  const w = 496;
  const h = 246;
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = '700 22px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('FORGED THIS ROUND', x + 24, y + 36);
  const list = game.forgedThisRound.slice(-7);
  ctx.font = '19px Georgia, serif';
  if (list.length === 0) {
    ctx.fillStyle = FAINT;
    ctx.fillText('Nothing forged yet — trace your first word.', x + 24, y + 74);
  } else {
    list.forEach((entry, i) => {
      const rowY = y + 72 + i * 27;
      ctx.fillStyle = INK;
      ctx.fillText(entry.word, x + 24, rowY);
      ctx.textAlign = 'right';
      ctx.fillStyle = EMBER;
      ctx.fillText(`+${entry.points}`, x + w - 24, rowY);
      ctx.textAlign = 'left';
    });
  }
  if (game.flashTimer > 0 && game.flash) {
    ctx.textAlign = 'center';
    ctx.font = '700 30px Georgia, serif';
    ctx.fillStyle = game.flash.kind === 'good' ? GOOD : BAD;
    ctx.fillText(game.flash.text, 640, 780);
    ctx.textAlign = 'left';
  }
}

function drawPlay(ctx, game) {
  drawHeader(ctx, game);
  drawLivesHints(ctx, game);
  drawQuotaBar(ctx, game);
  drawBoard(ctx, game);
  drawTraceLine(ctx, game);
  drawFurnace(ctx, game);
  drawForgedList(ctx, game);
}

function drawHowTo(ctx) {
  const lines = [
    ['1  TRACE', 'Drag across touching letters (or use arrow keys + Enter) to spell a word.'],
    ['2  FORGE', 'Release on a real word of 3+ letters. Each word stokes the furnace.'],
    ['3  HEAT PAYS', 'Hotter furnace = bigger multiplier. It cools while you idle — chain words fast.'],
    ['4  BANK IT', 'Hit the round quota before the clock runs out. 5 rounds, 3 lives, 3 hints.'],
  ];
  ctx.fillStyle = PANEL;
  roundRect(ctx, 190, 300, 900, 300, 18);
  ctx.fill();
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 2;
  roundRect(ctx, 190, 300, 900, 300, 18);
  ctx.stroke();
  ctx.textAlign = 'left';
  lines.forEach(([head, body], i) => {
    const y = 352 + i * 62;
    ctx.fillStyle = EMBER;
    ctx.font = '700 22px Georgia, serif';
    ctx.fillText(head, 224, y);
    ctx.fillStyle = INK;
    ctx.font = '20px Georgia, serif';
    ctx.fillText(body, 224, y + 28);
  });
}

function drawTitle(ctx, game) {
  drawBackdrop(ctx, game);
  ctx.textAlign = 'center';
  ctx.fillStyle = EMBER;
  ctx.font = '700 96px Georgia, serif';
  ctx.fillText('LETTERFORGE', 640, 190);
  ctx.fillStyle = INK;
  ctx.font = 'italic 30px Georgia, serif';
  ctx.fillText('Trace words. Stoke the furnace. Beat the quota.', 640, 240);
  drawHowTo(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOOD;
  ctx.font = '700 28px Georgia, serif';
  ctx.fillText('Click anywhere or press Enter to play', 640, 668);
  ctx.fillStyle = DIM;
  ctx.font = '18px Georgia, serif';
  ctx.fillText('A fresh twist on wordplay: your words are fuel, and the furnace only pays while it burns.', 640, 706);
  if (game.best > 0) {
    ctx.fillStyle = INK;
    ctx.fillText(`Best score so far: ${game.best}`, 640, 744);
  }
  ctx.textAlign = 'left';
}

function drawRound(ctx, game) {
  drawBackdrop(ctx, game);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOOD;
  ctx.font = '700 64px Georgia, serif';
  ctx.fillText(`ROUND ${game.round} BANKED!`, 640, 260);
  ctx.fillStyle = INK;
  ctx.font = '28px Georgia, serif';
  ctx.fillText(`Quota met — time bonus +${game.roundBonus} points.`, 640, 320);
  ctx.fillText(`Score ${game.score}  ·  Round ${game.round + 1} quota ${QUOTAS[game.round]}`, 640, 368);
  ctx.fillStyle = EMBER;
  ctx.font = '700 26px Georgia, serif';
  ctx.fillText('Click or press Enter for the next round', 640, 470);
  ctx.textAlign = 'left';
}

function drawOver(ctx, game, won) {
  drawBackdrop(ctx, game);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? GOOD : BAD;
  ctx.font = '700 72px Georgia, serif';
  ctx.fillText(won ? 'MASTER SMITH!' : 'THE FURNACE WENT COLD', 640, 250);
  ctx.fillStyle = INK;
  ctx.font = '28px Georgia, serif';
  ctx.fillText(
    won ? 'All five quotas banked — every word you forged kept the fire alive.' : `Out of lives on round ${game.round}. The forge remembers your words.`,
    640, 310,
  );
  ctx.font = '24px Georgia, serif';
  ctx.fillText(`Final score ${game.score}   ·   ${game.totalForged} words forged   ·   longest word ${game.longestWord || '—'}`, 640, 380);
  ctx.fillText(`Best streak ${game.bestStreak}   ·   best score ${game.best}`, 640, 424);
  const top = game.forgedAll.slice().sort((a, b) => b.points - a.points).slice(0, 5);
  if (top.length > 0) {
    ctx.fillStyle = EMBER;
    ctx.font = '700 24px Georgia, serif';
    ctx.fillText('BEST FORGES', 640, 490);
    ctx.fillStyle = INK;
    ctx.font = '22px Georgia, serif';
    top.forEach((entry, i) => {
      ctx.fillText(`${entry.word}  +${entry.points}`, 640, 528 + i * 32);
    });
  }
  ctx.fillStyle = GOOD;
  ctx.font = '700 26px Georgia, serif';
  ctx.fillText('Click or press Enter to forge again', 640, 730);
  ctx.textAlign = 'left';
}

/** Draw the whole game for the current screen. */
export function drawGame(ctx, game) {
  ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  if (game.screen === SCREEN_TITLE) {
    drawTitle(ctx, game);
    return;
  }
  if (game.screen === SCREEN_PLAY) {
    drawBackdrop(ctx, game);
    drawPlay(ctx, game);
    return;
  }
  if (game.screen === SCREEN_ROUND) {
    drawRound(ctx, game);
    return;
  }
  drawOver(ctx, game, game.screen === SCREEN_WIN);
}
