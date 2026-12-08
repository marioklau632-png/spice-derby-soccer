// Spice Derby — physics.js
// The ball and the players, as numbers. No drawing here: this file moves
// things, bounces them off the pitch and the goal frames, and answers
// "who has the ball?" for the game logic.

import { BALL, PITCH, PLAYER } from './config.js';

export function createBall(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    z: 0, // height above the grass: shots rise, the shadow stays on the ground
    vz: 0,
    lastTouchTeam: -1,
    rolling: true,
  };
}

// A shot or a pass: give the ball a velocity and, for a shot, a little air.
export function strikeBall(ball, tx, ty, speed, rise = 0) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = rise;
  ball.rolling = false;
}

export function updateBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  // Gravity pulls a rising ball back to the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= 900 * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; ball.rolling = true; }
  }
  // Rolling friction; a ball in the air keeps its pace a touch longer.
  const f = Math.pow(ball.rolling ? BALL.friction : 0.97, dt * 60);
  ball.vx *= f;
  ball.vy *= f;
  if (Math.hypot(ball.vx, ball.vy) < 4) { ball.vx = 0; ball.vy = 0; }

  // Walls: the ball stays on the pitch except through a goal mouth.
  const goalTop = PITCH.y + (PITCH.h - PITCH.goalWidth) / 2;
  const goalBottom = goalTop + PITCH.goalWidth;
  const inMouth = ball.y > goalTop && ball.y < goalBottom;
  if (ball.y < PITCH.y + BALL.radius) { ball.y = PITCH.y + BALL.radius; ball.vy = Math.abs(ball.vy) * 0.55; }
  if (ball.y > PITCH.y + PITCH.h - BALL.radius) { ball.y = PITCH.y + PITCH.h - BALL.radius; ball.vy = -Math.abs(ball.vy) * 0.55; }
  // Goal frames: the posts stop the ball when it is outside the mouth.
  if (!inMouth || ball.z > 26) {
    if (ball.x < PITCH.x + BALL.radius) { ball.x = PITCH.x + BALL.radius; ball.vx = Math.abs(ball.vx) * 0.55; }
    if (ball.x > PITCH.x + PITCH.w - BALL.radius) { ball.x = PITCH.x + PITCH.w - BALL.radius; ball.vx = -Math.abs(ball.vx) * 0.55; }
  }
  return inMouth;
}

// Did the ball cross a goal line inside the mouth? Returns -1, 0 or 1:
// -1 means the left goal (Pala's), 1 the right goal (Cengkeh's). The line
// itself is the trigger, so a ball in the mouth scores the moment it
// crosses it, before any out-of-bounds restart can claim it.
export function crossedGoalLine(ball) {
  const goalTop = PITCH.y + (PITCH.h - PITCH.goalWidth) / 2;
  const goalBottom = goalTop + PITCH.goalWidth;
  if (ball.y <= goalTop || ball.y >= goalBottom || ball.z > 26) return 0;
  if (ball.x < PITCH.x) return -1;
  if (ball.x > PITCH.x + PITCH.w) return 1;
  return 0;
}

export function createPlayer(teamIndex, role, x, y, number) {
  return {
    team: teamIndex,
    role, // 'gk' | 'df' | 'fw'
    number,
    x, y,
    vx: 0, vy: 0,
    homeX: x, homeY: y,
    stamina: PLAYER.staminaMax,
    sprinting: false,
    tackleTimer: 0,
    thinkTimer: Math.random() * 0.25,
    tx: x, ty: y, // current AI target
    hasBall: false,
  };
}

export function movePlayer(p, dx, dy, dt, sprintWanted) {
  const wantSprint = sprintWanted && p.stamina > 0;
  p.sprinting = wantSprint;
  let speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  if (p.stamina < PLAYER.tiredBelow) speed = Math.min(speed, PLAYER.tiredSpeed);
  if (p.hasBall) speed = Math.min(speed, PLAYER.dribbleSpeed);
  const len = Math.hypot(dx, dy);
  if (len > 0.01) {
    p.vx += ((dx / len) * speed - p.vx) * Math.min(1, PLAYER.accel * dt / speed);
    p.vy += ((dy / len) * speed - p.vy) * Math.min(1, PLAYER.accel * dt / speed);
  } else {
    p.vx *= Math.pow(0.0001, dt);
    p.vy *= Math.pow(0.0001, dt);
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  // Players stay inside the pitch.
  p.x = Math.max(PITCH.x + PLAYER.radius, Math.min(PITCH.x + PITCH.w - PLAYER.radius, p.x));
  p.y = Math.max(PITCH.y + PLAYER.radius, Math.min(PITCH.y + PITCH.h - PLAYER.radius, p.y));
  // Stamina: sprinting drains it, everything else restores it.
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrainPerSec * dt);
  else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegenPerSec * dt);
  if (p.tackleTimer > 0) p.tackleTimer -= dt;
}

// Soft separation so players never stand inside each other.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}
