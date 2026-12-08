// Spice Derby — render.js
// Everything the eye sees: the stands and their crowd, the striped pitch
// with its marked areas, the goals, the two kits, the ball with its
// shadow, and the scoreboard, clock and banners drawn over the top.
// Nothing here moves the game; it only paints the state game.js hands it.

import { BALL, CANVAS_H, CANVAS_W, PITCH, PLAYER, TEAMS } from './config.js';
import { mulberry32 } from './config.js';

const STRIPES = 12;

// The crowd is seeded once so the stands look the same every load.
const crowdRand = mulberry32(20261207);
const CROWD_COLORS = ['#ffd23f', '#ff6b6b', '#4ecdc4', '#f7f7f7', '#ff9f1c', '#a06cd5', '#95d5b2'];
const crowd = [];
for (let i = 0; i < 520; i++) {
  const side = i % 4; // 0 top, 1 bottom, 2 left, 3 right
  let x, y;
  if (side === 0) { x = 40 + crowdRand() * (CANVAS_W - 80); y = 18 + crowdRand() * 44; }
  else if (side === 1) { x = 40 + crowdRand() * (CANVAS_W - 80); y = CANVAS_H - 62 + crowdRand() * 44; }
  else if (side === 2) { x = 24 + crowdRand() * 46; y = 90 + crowdRand() * (CANVAS_H - 180); }
  else { x = CANVAS_W - 70 + crowdRand() * 46; y = 90 + crowdRand() * (CANVAS_H - 180); }
  crowd.push({
    x, y,
    r: 2.5 + crowdRand() * 2.5,
    color: CROWD_COLORS[Math.floor(crowdRand() * CROWD_COLORS.length)],
    phase: crowdRand() * Math.PI * 2,
    speed: 3 + crowdRand() * 4,
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, excitement, time) {
  for (const c of crowd) {
    const jump = excitement > 0.25 ? Math.abs(Math.sin(time * c.speed + c.phase)) * excitement * 9 : 0;
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(c.x, c.y - jump, c.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  // Mowing stripes.
  for (let i = 0; i < STRIPES; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2fae4e' : '#2a9c46';
    ctx.fillRect(x + (w / STRIPES) * i, y, w / STRIPES + 1, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = PITCH.lineWidth;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty areas, six-yard boxes, penalty spots and corner arcs, both ends.
  for (const dir of [0, 1]) {
    const gx = dir === 0 ? x : x + w;
    const s = dir === 0 ? 1 : -1;
    ctx.strokeRect(dir === 0 ? x : x + w - 132, y + h / 2 - 132, 132, 264);
    ctx.strokeRect(dir === 0 ? x : x + w - 54, y + h / 2 - 78, 54, 156);
    ctx.beginPath();
    ctx.arc(gx + s * 96, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(gx + s * 96, y + h / 2, 62, dir === 0 ? -0.93 : Math.PI - 0.93, dir === 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [y, y + h]) {
      ctx.beginPath();
      ctx.arc(gx, cy, 14, dir === 0 ? (cy === y ? 0 : -Math.PI / 2) : (cy === y ? Math.PI / 2 : Math.PI), dir === 0 ? (cy === y ? Math.PI / 2 : 0) : (cy === y ? Math.PI : Math.PI * 1.5));
      ctx.stroke();
    }
  }
}

function drawGoal(ctx, side) {
  // side -1: left goal (Pala's), 1: right goal (Cengkeh's).
  const { x, y, w, h, goalDepth, goalWidth } = PITCH;
  const gy = y + (h - goalWidth) / 2;
  const gx = side === -1 ? x - goalDepth : x + w;
  // Net, drawn as a faint white grid.
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(gx, gy, goalDepth, goalWidth);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(gx + (goalDepth / 5) * i, gy);
    ctx.lineTo(gx + (goalDepth / 5) * i, gy + goalWidth);
    ctx.stroke();
  }
  for (let i = 1; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(gx, gy + (goalWidth / 8) * i);
    ctx.lineTo(gx + goalDepth, gy + (goalWidth / 8) * i);
    ctx.stroke();
  }
  // Frame: posts and crossbar, white and thick enough to read at a glance.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  const outerX = side === -1 ? x - goalDepth : x + w;
  const innerX = side === -1 ? x : x + w;
  ctx.beginPath();
  ctx.moveTo(outerX, gy);
  ctx.lineTo(innerX, gy);
  ctx.moveTo(outerX, gy + goalWidth);
  ctx.lineTo(innerX, gy + goalWidth);
  ctx.moveTo(outerX, gy);
  ctx.lineTo(outerX, gy + goalWidth);
  ctx.stroke();
}

function drawPlayer(ctx, p, game, time) {
  const team = TEAMS[p.team];
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + PLAYER.radius - 2, PLAYER.radius * 0.9, PLAYER.radius * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled player: gold ring, arrow and stamina bar.
  if (game.controlled === p) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 5, 0, Math.PI * 2);
    ctx.stroke();
    const bob = Math.sin(time * 6) * 3;
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER.radius - 16 + bob);
    ctx.lineTo(p.x - 7, p.y - PLAYER.radius - 26 + bob);
    ctx.lineTo(p.x + 7, p.y - PLAYER.radius - 26 + bob);
    ctx.closePath();
    ctx.fill();
    // Stamina bar.
    const bw = 34;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, p.x - bw / 2, p.y + PLAYER.radius + 7, bw, 5, 2);
    ctx.fill();
    ctx.fillStyle = p.stamina < 18 ? '#ff5252' : '#7CFC00';
    roundRect(ctx, p.x - bw / 2, p.y + PLAYER.radius + 7, bw * (p.stamina / 100), 5, 2);
    ctx.fill();
  }
  // Shirt.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.shirtTrim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.radius - 1, 0, Math.PI * 2);
  ctx.stroke();
  // Facing tick: a small nose in the direction of travel.
  if (Math.hypot(p.vx, p.vy) > 30) {
    const a = Math.atan2(p.vy, p.vx);
    ctx.fillStyle = team.shirtTrim;
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(a) * (PLAYER.radius - 2), p.y + Math.sin(a) * (PLAYER.radius - 2), 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
}

function drawBall(ctx, ball, time) {
  const speed = Math.hypot(ball.vx, ball.vy);
  // Motion trail when it travels fast, so it reads at speed.
  if (speed > 260) {
    const steps = 5;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      ctx.fillStyle = `rgba(255,255,255,${0.22 * (1 - t)})`;
      ctx.beginPath();
      ctx.arc(ball.x - ball.vx * 0.012 * i, ball.y - ball.vy * 0.012 * i, BALL.radius * (1 - t * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Shadow stays on the grass; the ball rises above it on shots.
  const shrink = Math.max(0.45, 1 - ball.z / 120);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 3, BALL.radius * shrink, BALL.radius * 0.55 * shrink, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL.radius - 0.5, 0, Math.PI * 2);
  ctx.stroke();
  // Patches, spinning with travel.
  const spin = time * 2 + ball.x * 0.02;
  ctx.fillStyle = '#222222';
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 4.5, by + Math.sin(a) * 4.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(ball.x, by, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, game) {
  const cx = CANVAS_W / 2;
  const w = 460;
  const h = 52;
  const x = cx - w / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(10,14,24,0.88)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Team names and score.
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillText('CENGKEH', cx - 74, y + 19);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${game.score[0]}  –  ${game.score[1]}`, cx, y + 20);
  ctx.textAlign = 'left';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillText('PALA', cx + 74, y + 19);
  // Clock and phase underneath.
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${game.clockText()}   ·   ${game.phaseLabel()}`, cx, y + 42);
}

function drawBanner(ctx, title, sub, color) {
  const cx = CANVAS_W / 2;
  const cy = CANVAS_H / 2 - 40;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // A dark pill behind the banner so it reads over players and confetti.
  ctx.fillStyle = 'rgba(8,12,20,0.66)';
  roundRect(ctx, cx - 320, cy - 78, 640, 158, 20);
  ctx.fill();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = color;
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.fillText(title, cx, cy);
  ctx.shadowBlur = 0;
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(sub, cx, cy + 62);
  }
  ctx.restore();
}

function drawTitle(ctx, game, time) {
  ctx.fillStyle = 'rgba(8,12,20,0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cx = CANVAS_W / 2;
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.fillText('SPICE DERBY', cx, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Cengkeh FC  vs  Pala FC  —  a five-a-side derby from the Spice Islands', cx, 205);
  // Lineups.
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#ffb3ba';
  ctx.fillText('CENGKEH  ·  Bima Saputra, Agus Salim, Rian Tomagola, Dedi Wahab, Fajar Nusa', cx, 258);
  ctx.fillStyle = '#a9c2ff';
  ctx.fillText('PALA  ·  Sinta Mori, Yusuf Bula, Tono Kiemas, Raka Lestari, Eko Mandar', cx, 284);
  // Controls.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Move  WASD / Arrows      Sprint  Shift      Shoot  hold SPACE      Pass  X / Click', cx, 350);
  ctx.fillStyle = '#c8d2e0';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('You control the gold-ringed player — the one nearest the ball. First to the final whistle wins.', cx, 382);
  ctx.fillText('Two minutes on the clock. Sprinting drains stamina; a tired player runs slower.', cx, 408);
  const pulse = 0.65 + Math.sin(time * 4) * 0.35;
  ctx.fillStyle = `rgba(255,210,63,${pulse})`;
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO KICK OFF', cx, 480);
  ctx.fillStyle = '#9fb0c3';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('M — mute sound', cx, 540);
}

function drawFullTime(ctx, game) {
  ctx.fillStyle = 'rgba(8,12,20,0.78)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const cx = CANVAS_W / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.fillText('FULL TIME', cx, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`Cengkeh FC  ${game.score[0]}  –  ${game.score[1]}  Pala FC`, cx, 225);
  const winner = game.score[0] > game.score[1] ? 'Cengkeh FC take the derby!' : game.score[1] > game.score[0] ? 'Pala FC steal the derby!' : 'Honours even in the Spice Derby.';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(winner, cx, 285);
  // Scorers.
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px system-ui, sans-serif';
  if (game.scorers.length === 0) ctx.fillText('No goals — a goalless stalemate in front of a full house.', cx, 340);
  else {
    ctx.fillText('Goals', cx, 335);
    game.scorers.forEach((s, i) => {
      ctx.fillText(`${s.minute}′  ${s.teamName}  —  ${s.player}`, cx, 368 + i * 28);
    });
  }
  const pulse = 0.65 + Math.sin(performance.now() / 300) * 0.35;
  ctx.fillStyle = `rgba(255,210,63,${pulse})`;
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText('PRESS R FOR A REMATCH', cx, 520);
}

export function drawScene(ctx, game, time) {
  // Stands.
  const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  bg.addColorStop(0, '#0d1b2e');
  bg.addColorStop(1, '#0a1420');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawCrowd(ctx, game.excitement, time);
  drawPitch(ctx);
  drawGoal(ctx, -1);
  drawGoal(ctx, 1);
  // Players, sorted so lower ones draw last.
  const players = [...game.players].sort((a, b) => a.y - b.y);
  for (const p of players) drawPlayer(ctx, p, game, time);
  drawBall(ctx, game.ball, time);
  // Confetti while the crowd celebrates a goal.
  if (game.confetti.length > 0) {
    for (const c of game.confetti) {
      ctx.fillStyle = c.color;
      ctx.fillRect(c.x, c.y, 5, 8);
    }
  }
  drawScoreboard(ctx, game);
  // Shot power meter while charging.
  if (game.shotCharge > 0 && game.phase === 'playing') {
    const w = 220;
    const x = CANVAS_W / 2 - w / 2;
    const y = CANVAS_H - 34;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    roundRect(ctx, x, y, w, 14, 7);
    ctx.fill();
    ctx.fillStyle = game.shotCharge > 0.75 ? '#ff5252' : '#ffd23f';
    roundRect(ctx, x, y, w * game.shotCharge, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SHOT POWER', CANVAS_W / 2, y - 12);
  }
  if (game.banner) drawBanner(ctx, game.banner.title, game.banner.sub, game.banner.color);
  if (game.phase === 'title') drawTitle(ctx, game, time);
  if (game.phase === 'fulltime') drawFullTime(ctx, game);
  if (game.phase === 'kickoff' && game.countdown > 0) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(game.countdownLabel(), CANVAS_W / 2, CANVAS_H / 2 - 40);
  }
}
