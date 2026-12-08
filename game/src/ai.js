// Spice Derby — ai.js
// The brains of every player the human is not controlling: teammates who
// hold shape and make runs, opponents who press, pass and shoot, and the
// goalkeepers who guard their line and dive at danger.

import { AI, BALL, MATCH, PITCH, PLAYER, TEAMS } from './config.js';

function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function goalCenter(teamAttackDir) {
  // The goal the team with this attack direction is shooting at.
  return teamAttackDir === 1
    ? { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 }
    : { x: PITCH.x, y: PITCH.y + PITCH.h / 2 };
}

function ownGoalCenter(teamAttackDir) {
  return teamAttackDir === 1
    ? { x: PITCH.x, y: PITCH.y + PITCH.h / 2 }
    : { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 };
}

// Pick the teammate best placed to receive a pass from `from`.
export function bestPassTarget(from, mates, ball) {
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (m === from || m.role === 'gk') continue;
    const d = dist(from, m);
    if (d < 40) continue;
    // Prefer forward passes and open teammates.
    const fwd = (m.x - from.x) * TEAMS[from.team].attackDir;
    let score = fwd * 0.6 - d * 0.25 + Math.random() * 30;
    void ball;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

// One AI decision tick for a single player. Returns what the game should
// do with the ball if this player has it: { action: 'pass'|'shoot'|null, target }.
export function decidePlayer(p, game, dt) {
  p.thinkTimer -= dt;
  const ball = game.ball;
  const team = TEAMS[p.team];
  const attack = goalCenter(team.attackDir);
  const ownGoal = ownGoalCenter(team.attackDir);
  const mates = game.players.filter((q) => q.team === p.team);
  const foes = game.players.filter((q) => q.team !== p.team);
  const nearestFoe = foes.reduce((a, b) => (dist(p, a) < dist(p, b) ? a : b));

  if (p.role === 'gk') {
    // Guard the line, shuffle with the ball, dive when it comes close.
    const guardX = ownGoal.x + (team.attackDir === 1 ? -AI.keeperLine : AI.keeperLine);
    let ty = PITCH.y + PITCH.h / 2 + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.45;
    ty = Math.max(PITCH.y + 70, Math.min(PITCH.y + PITCH.h - 70, ty));
    let tx = guardX;
    let sprint = false;
    if (p.hasBall) {
      // A keeper with the ball clears it upfield after a beat.
      return { action: 'pass', target: mates[2] || mates[1], moveX: 0, moveY: 0, sprint: false };
    }
    if (dist(p, ball) < AI.keeperDiveRange && Math.abs(ball.vx) > 120) {
      tx = ball.x; ty = ball.y; sprint = true;
    }
    return { action: null, moveX: tx - p.x, moveY: ty - p.y, sprint };
  }

  if (p.thinkTimer <= 0) {
    p.thinkTimer = AI.rethinkSec;
    if (p.hasBall) {
      p.tx = attack.x; p.ty = attack.y;
    } else if (game.ballCarrier && game.ballCarrier.team !== p.team) {
      // Opponents press the carrier; the nearest one hunts, the others
      // drop goal-side of the ball, spread across the pitch so they never
      // pile onto one spot.
      const carrier = game.ballCarrier;
      const hunters = mates.slice().sort((a, b) => dist(a, carrier) - dist(b, carrier));
      if (hunters[0] === p) { p.tx = carrier.x; p.ty = carrier.y; }
      else {
        const own = ownGoalCenter(team.attackDir);
        const spread = (p.number - 3) * 70;
        p.tx = carrier.x * 0.7 + own.x * 0.3;
        p.ty = carrier.y * 0.7 + own.y * 0.3 + spread;
        p.tx = Math.max(PITCH.x + 40, Math.min(PITCH.x + PITCH.w - 40, p.tx));
        p.ty = Math.max(PITCH.y + 40, Math.min(PITCH.y + PITCH.h - 40, p.ty));
      }
    } else if (game.ballCarrier === p) {
      p.tx = attack.x; p.ty = attack.y;
    } else {
      // Off the ball: hold shape around home, shifted toward the ball,
      // forwards push up when their team has it.
      const shift = (ball.x - (PITCH.x + PITCH.w / 2)) * 0.28;
      const pushUp = game.ballCarrier && game.ballCarrier.team === p.team && p.role === 'fw' ? 90 * team.attackDir : 0;
      p.tx = p.homeX + shift + pushUp;
      p.ty = p.homeY + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.3;
    }
  }

  if (p.hasBall) {
    const dGoal = dist(p, attack);
    const pressured = dist(p, nearestFoe) < AI.pressuredRange;
    if (dGoal < AI.shootRange && (pressured || dGoal < 190 || Math.random() < 0.02)) {
      // Shoot at a corner of the goal, not straight at the keeper.
      const gy = attack.y + (Math.random() < 0.5 ? -1 : 1) * (PITCH.goalWidth / 2 - 22);
      return { action: 'shoot', target: { x: attack.x, y: gy }, moveX: 0, moveY: 0, sprint: false };
    }
    if (pressured) {
      const target = bestPassTarget(p, mates, ball);
      if (target) return { action: 'pass', target, moveX: 0, moveY: 0, sprint: false };
    }
    // Dribble toward goal, steering around the nearest marker.
    let mx = attack.x - p.x;
    let my = attack.y - p.y;
    if (dist(p, nearestFoe) < 60) {
      const away = Math.atan2(p.y - nearestFoe.y, p.x - nearestFoe.x);
      mx += Math.cos(away) * 120;
      my += Math.sin(away) * 120;
    }
    return { action: null, moveX: mx, moveY: my, sprint: dGoal > 260 };
  }

  // Chase a loose ball if this player is their team's closest to it.
  if (!game.ballCarrier) {
    const closest = mates.reduce((a, b) => (dist(a, ball) < dist(b, ball) ? a : b));
    if (closest === p) return { action: null, moveX: ball.x - p.x, moveY: ball.y - p.y, sprint: dist(p, ball) > 120 };
  }
  // Steal: run into the carrier and the game resolves the tackle.
  if (game.ballCarrier && game.ballCarrier.team !== p.team) {
    return { action: null, moveX: p.tx - p.x, moveY: p.ty - p.y, sprint: dist(p, game.ballCarrier) < 160 };
  }
  return { action: null, moveX: p.tx - p.x, moveY: p.ty - p.y, sprint: false };
}

// After a goal, both teams walk back to a kickoff shape.
export function kickoffSpots(teamAttackDir) {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  const dir = teamAttackDir;
  const back = -dir;
  return [
    { role: 'gk', x: cx + back * 430, y: cy },
    { role: 'df', x: cx + back * 260, y: cy - 150 },
    { role: 'df', x: cx + back * 260, y: cy + 150 },
    { role: 'fw', x: cx + back * 60, y: cy - 90 },
    { role: 'fw', x: cx + back * 60, y: cy + 90 },
  ];
}

export { BALL, MATCH, PLAYER };
