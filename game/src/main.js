// main: boot LETTERFORGE. A normal visit opens the title screen; a visit with
// ?shot=howto|play|cover|end stages that scene from a fixed seed instead, so
// the screenshots are real frames of the game played by its own rules. A staged
// frame is frozen: the clock never advances and no animation loop runs.
import { drawGame, VIEW_HEIGHT, VIEW_WIDTH } from './render.js';
import { newGame, update } from './forge.js';
import { wireInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_WIDTH, window.innerHeight / VIEW_HEIGHT);
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(VIEW_WIDTH * scale * ratio);
  canvas.height = Math.round(VIEW_HEIGHT * scale * ratio);
  canvas.style.width = `${Math.round(VIEW_WIDTH * scale)}px`;
  canvas.style.height = `${Math.round(VIEW_HEIGHT * scale)}px`;
  ctx.setTransform(canvas.width / VIEW_WIDTH, 0, 0, canvas.height / VIEW_HEIGHT, 0, 0);
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? '20261203') || 20261203;

let game;
if (shot !== null) {
  const staged = stageShot(shot, seed);
  game = staged.game;
  game.screen = staged.screen;
  document.title = `LETTERFORGE — ${shot} (seed ${seed})`;
} else {
  game = newGame(seed);
}

fitCanvas();
window.addEventListener('resize', fitCanvas);
wireInput(canvas, game);
drawGame(ctx, game);

if (shot === null) {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    update(game, dt);
    drawGame(ctx, game);
    if (status !== null) {
      status.textContent = `Round ${game.round}, score ${game.score}, heat ${Math.round(game.heat)}, ${Math.ceil(game.timeLeft)} seconds left.`;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
