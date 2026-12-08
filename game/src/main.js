// Spice Derby — main.js
// Boot and the frame loop. One requestAnimationFrame drives the game:
// read the input, step the match, paint the scene. Also the debug surface
// the playtest uses (window.SPICE_DERBY) and the ?shot= scenes that place
// the match at a chosen moment for screenshots.

import { CANVAS_H, CANVAS_W } from './config.js';
import { createAudio } from './audio.js';
import { createGame } from './game.js';
import { createInput } from './input.js';
import { drawScene } from './render.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '20261207');
const shot = params.get('shot');

const audio = createAudio();
const game = createGame(audio, seed);
const input = createInput(canvas);

if (shot) {
  game.applyShotScene(shot);
} else {
  game.buildTeams(0);
}

// M mutes; R restarts from full time (the game reads keyPressed itself).
window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyM') {
    const muted = audio.toggleMute();
    document.getElementById('mute-note').textContent = muted ? 'Sound off (M to turn on)' : 'Sound on (M to mute)';
  }
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.update(dt, input);
  drawScene(canvas.getContext('2d'), game, now / 1000);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// What the playtest drives and reads: the live state, the debug hooks,
// and a one-line summary for a quick health check.
window.SPICE_DERBY = {
  get state() { return game.phase; },
  get score() { return [...game.score]; },
  get clock() { return game.clock; },
  get ball() { return { x: game.ball.x, y: game.ball.y }; },
  get carrier() { return game.ballCarrier ? { team: game.ballCarrier.team, number: game.ballCarrier.number } : null; },
  debug: game.debug,
  summary() {
    return `phase=${game.phase} score=${game.score[0]}-${game.score[1]} clock=${game.clockText()} ball=(${Math.round(game.ball.x)},${Math.round(game.ball.y)})`;
  },
};
