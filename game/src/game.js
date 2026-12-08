// Spice Derby — game.js
// The match itself: phases (title, kickoff, playing, goal, fulltime),
// the clock, the score, who has the ball, shooting and passing, tackles,
// restarts after the ball goes out, and the goal celebration that makes
// the crowd jump. Rendering and sound live in their own files.

import { AI, BALL, MATCH, PITCH, PLAYER, TEAMS, mulberry32 } from './config.js';
import { bestPassTarget, decidePlayer, kickoffSpots } from './ai.js';
import { createBall, createPlayer, crossedGoalLine, movePlayer, separatePlayers, strikeBall, updateBall } from './physics.js';

const GOAL_COLORS = ['#ffd23f', '#ff6b6b', '#4ecdc4', '#f7f7f7', '#ff9f1c'];

export function createGame(audio, seed = 20261207) {
  const rand = mulberry32(seed);
  const game = {
    phase: 'title', // title | kickoff | playing | goal | fulltime
    time: 0,
    clock: MATCH.durationSec,
    score: [0, 0],
    scorers: [],
    players: [],
    ball: createBall(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2),
    ballCarrier: null,
    controlled: null,
    shotCharge: 0,
    shotCharging: false,
    excitement: 0.15,
    confetti: [],
    banner: null,
    countdown: 0,
    pauseTimer: 0,
    restartInfo: null,
    goalsThisMatch: 0,
  };

  function buildTeams(kickoffTeam) {
    game.players = [];
    for (let t = 0; t < 2; t++) {
      const spots = kickoffSpots(TEAMS[t].attackDir);
      spots.forEach((s, i) => {
        const p = createPlayer(t, s.role, s.x, s.y, i === 0 ? 1 : i + 1);
        p.homeX = s.x; p.homeY = s.y;
        game.players.push(p);
      });
    }
    // Kickoff: the ball sits at the centre spot with a forward beside it.
    const kickers = game.players.filter((p) => p.team === kickoffTeam && p.role === 'fw');
    const kicker = kickers[0];
    game.ball = createBall(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2);
    game.ballCarrier = kicker;
    kicker.hasBall = true;
    kicker.x = game.ball.x - 14 * TEAMS[kickoffTeam].attackDir;
    kicker.y = game.ball.y + 6;
    game.controlled = pickControlled();
  }

  function pickControlled() {
    // The human plays for Cengkeh (team 0): the outfield player nearest
    // the ball takes the gold ring.
    const mates = game.players.filter((p) => p.team === 0 && p.role !== 'gk');
    if (mates.length === 0) return null;
    return mates.reduce((a, b) =>
      (Math.hypot(a.x - game.ball.x, a.y - game.ball.y) < Math.hypot(b.x - game.ball.x, b.y - game.ball.y) ? a : b));
  }

  function clockText() {
    const s = Math.max(0, Math.ceil(game.clock));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function phaseLabel() {
    if (game.phase === 'title') return 'KICK-OFF';
    if (game.phase === 'fulltime') return 'FULL TIME';
    if (game.phase === 'goal') return 'GOAL!';
    if (game.phase === 'kickoff') return 'KICK-OFF';
    return game.clock <= 15 ? 'FINAL MINUTES' : 'DERBY DAY';
  }

  function countdownLabel() {
    return game.countdown > 0.6 ? '3' : game.countdown > 0.3 ? '2' : '1';
  }

  function startMatch() {
    game.score = [0, 0];
    game.scorers = [];
    game.clock = MATCH.durationSec;
    game.goalsThisMatch = 0;
    game.excitement = 0.15;
    game.confetti = [];
    buildTeams(0);
    game.phase = 'kickoff';
    game.countdown = MATCH.kickoffPauseSec;
    game.banner = null;
    audio.whistle(1);
  }

  function fullTime() {
    game.phase = 'fulltime';
    game.fullTimeAt = game.time;
    game.banner = null;
    game.shotCharge = 0;
    audio.fullTimeWhistle();
    game.excitement = 0.6;
  }

  function celebrateGoal(scoringTeam, scorer) {
    game.score[scoringTeam]++;
    game.goalsThisMatch++;
    const minute = Math.max(1, Math.round((MATCH.durationSec - game.clock) / MATCH.durationSec * 90));
    game.scorers.push({ minute, teamName: TEAMS[scoringTeam].name, player: scorer });
    game.phase = 'goal';
    game.pauseTimer = MATCH.goalCelebrationSec;
    game.banner = { title: 'GOAL!', sub: `${TEAMS[scoringTeam].name} — ${scorer}`, color: '#ffd23f' };
    game.excitement = 1;
    audio.goalCheer();
    // Confetti over the pitch.
    game.confetti = [];
    for (let i = 0; i < 140; i++) {
      game.confetti.push({
        x: PITCH.x + rand() * PITCH.w,
        y: PITCH.y + rand() * 120,
        vy: 60 + rand() * 140,
        vx: (rand() - 0.5) * 60,
        color: GOAL_COLORS[Math.floor(rand() * GOAL_COLORS.length)],
      });
    }
    game.ballCarrier = null;
    for (const p of game.players) p.hasBall = false;
  }

  function kickoffAfterGoal(concedingTeam) {
    buildTeams(concedingTeam);
    game.phase = 'kickoff';
    game.countdown = MATCH.kickoffPauseSec;
    game.banner = null;
    game.excitement = 0.35;
  }

  function restartAfterOut(info) {
    // info: { kind: 'throw'|'goal-kick'|'corner', team, x, y }
    game.restartInfo = info;
    game.phase = 'kickoff';
    game.countdown = MATCH.restartPauseSec;
    game.banner = { title: info.label, sub: TEAMS[info.team].name, color: '#ffffff' };
    const taker = game.players
      .filter((p) => p.team === info.team && p.role !== 'gk')
      .reduce((a, b) => (Math.hypot(a.x - info.x, a.y - info.y) < Math.hypot(b.x - info.x, b.y - info.y) ? a : b));
    game.ball = createBall(info.x, info.y);
    game.ballCarrier = taker;
    taker.hasBall = true;
    taker.x = info.x - 16;
    taker.y = info.y;
    game.controlled = pickControlled();
  }

  function checkOutOfBounds() {
    const b = game.ball;
    const { x, y, w, h } = PITCH;
    if (game.ballCarrier) return;
    // Inside the goal mouth a ball past the line is a goal, never "out":
    // the goal check runs first, so this only fires outside the mouth.
    const goalTop = y + (h - PITCH.goalWidth) / 2;
    const goalBottom = goalTop + PITCH.goalWidth;
    const inMouth = b.y > goalTop && b.y < goalBottom;
    const outX = !inMouth && (b.x < x - 2 || b.x > x + w + 2);
    if (outX || b.y < y - 2 || b.y > y + h + 2) {
      const last = b.lastTouchTeam >= 0 ? b.lastTouchTeam : 0;
      const other = 1 - last;
      if (b.y < y || b.y > y + h) {
        // Over the touchline: a throw-in to the other team.
        restartAfterOut({
          kind: 'throw', label: 'THROW-IN', team: other,
          x: Math.max(x + 30, Math.min(x + w - 30, b.x)),
          y: b.y < y ? y + 14 : y + h - 14,
        });
      } else if (b.x < x) {
        // Behind the left goal line: corner if the attackers touched it
        // last, else a goal kick for Pala's defence.
        if (last === 0) restartAfterOut({ kind: 'corner', label: 'CORNER', team: 0, x: x + 24, y: b.y < y + h / 2 ? y + 24 : y + h - 24 });
        else restartAfterOut({ kind: 'goal-kick', label: 'GOAL KICK', team: 1, x: x + 90, y: y + h / 2 });
      } else {
        if (last === 1) restartAfterOut({ kind: 'corner', label: 'CORNER', team: 1, x: x + w - 24, y: b.y < y + h / 2 ? y + 24 : y + h - 24 });
        else restartAfterOut({ kind: 'goal-kick', label: 'GOAL KICK', team: 0, x: x + w - 90, y: y + h / 2 });
      }
    }
  }

  function shoot(p, power) {
    const attackDir = TEAMS[p.team].attackDir;
    const gx = attackDir === 1 ? PITCH.x + PITCH.w : PITCH.x;
    const gy = PITCH.y + PITCH.h / 2 + (rand() - 0.5) * 70;
    const speed = BALL.minShotSpeed + (BALL.maxShotSpeed - BALL.minShotSpeed) * power;
    strikeBall(game.ball, gx, gy, speed, BALL.shotRisePx * (0.5 + power));
    game.ball.lastTouchTeam = p.team;
    game.lastShooter = p;
    game.ball.lastTouchPlayer = p;
    game.ball.lastTouchAt = game.time;
    p.hasBall = false;
    game.ballCarrier = null;
    audio.kick(power);
  }

  function passBall(p, target, tx, ty) {
    const dest = target || { x: tx, y: ty };
    const lead = 0.35;
    const dx = dest.x + (dest.vx || 0) * lead - game.ball.x;
    const dy = dest.y + (dest.vy || 0) * lead - game.ball.y;
    const len = Math.hypot(dx, dy) || 1;
    game.ball.vx = (dx / len) * BALL.passSpeed;
    game.ball.vy = (dy / len) * BALL.passSpeed;
    game.ball.vz = 0;
    game.ball.lastTouchTeam = p.team;
    game.ball.lastTouchPlayer = p;
    game.ball.lastTouchAt = game.time;
    p.hasBall = false;
    game.ballCarrier = null;
    audio.kick(0.35);
  }

  function stealCheck() {
    // A defender overlapping the carrier wins the ball, with a cooldown.
    if (!game.ballCarrier) return;
    const c = game.ballCarrier;
    for (const p of game.players) {
      if (p.team === c.team || p.tackleTimer > 0) continue;
      if (Math.hypot(p.x - c.x, p.y - c.y) < PLAYER.tackleRange) {
        c.hasBall = false;
        p.hasBall = true;
        game.ballCarrier = p;
        game.ball.lastTouchTeam = p.team;
        p.tackleTimer = PLAYER.tackleCooldownSec;
        game.controlled = pickControlled();
        return;
      }
    }
  }

  function trapCheck() {
    // A loose ball is trapped by the nearest player who runs onto it.
    if (game.ballCarrier) return;
    const speed = Math.hypot(game.ball.vx, game.ball.vy);
    if (speed > 520 && game.ball.z > 10) return; // too hot to trap
    for (const p of game.players) {
      // The player who just struck it cannot trap their own shot or pass
      // straight back: the ball has to travel away from them first.
      if (p === game.ball.lastTouchPlayer && game.time - (game.ball.lastTouchAt || 0) < 0.5) continue;
      if (Math.hypot(p.x - game.ball.x, p.y - game.ball.y) < BALL.trapRange) {
        p.hasBall = true;
        game.ballCarrier = p;
        game.ball.lastTouchTeam = p.team;
        game.ball.vx = 0; game.ball.vy = 0; game.ball.vz = 0; game.ball.z = 0;
        game.controlled = pickControlled();
        return;
      }
    }
  }

  function updatePlaying(dt, input) {
    game.clock -= dt;
    if (game.clock <= 0) { game.clock = 0; fullTime(); return; }
    // Crowd murmur follows the action: louder near a goal or a shot.
    const nearGoal = Math.min(
      Math.hypot(game.ball.x - PITCH.x, game.ball.y - (PITCH.y + PITCH.h / 2)),
      Math.hypot(game.ball.x - (PITCH.x + PITCH.w), game.ball.y - (PITCH.y + PITCH.h / 2)),
    );
    const targetExcite = nearGoal < 240 ? 0.55 : 0.18;
    game.excitement += (targetExcite - game.excitement) * dt * 1.5;
    audio.setCrowd(game.excitement);

    // --- the human's player ---
    const me = game.controlled;
    if (me) {
      // Shot charging: hold Space, release to shoot.
      if (input.state.shootHeld && me.hasBall) {
        game.shotCharging = true;
        game.shotCharge = Math.min(1, game.shotCharge + dt / 0.6);
      } else if (game.shotCharging) {
        game.shotCharging = false;
        if (me.hasBall) shoot(me, 0.35 + game.shotCharge * 0.65);
        game.shotCharge = 0;
      }
      // Pass on X, or a mouse click toward the click point.
      if (input.state.passPressed && me.hasBall) {
        const target = bestPassTarget(me, game.players.filter((q) => q.team === 0), game.ball);
        if (target) passBall(me, target);
      }
      if (input.state.clickX !== null && me.hasBall) {
        const target = bestPassTarget(me, game.players.filter((q) => q.team === 0), game.ball);
        // Click near a teammate: pass to them. Click elsewhere: pass toward the spot.
        let chosen = null;
        let bestD = 70;
        for (const m of game.players.filter((q) => q.team === 0 && q !== me)) {
          const d = Math.hypot(m.x - input.state.clickX, m.y - input.state.clickY);
          if (d < bestD) { bestD = d; chosen = m; }
        }
        passBall(me, chosen || target, input.state.clickX, input.state.clickY);
      }
      movePlayer(me, input.state.moveX, input.state.moveY, dt, input.state.sprint);
      if (me.hasBall) {
        game.ball.x = me.x + (input.state.moveX || TEAMS[0].attackDir) * 16;
        game.ball.y = me.y + (input.state.moveY || 0) * 16;
      }
    }

    // --- everyone else thinks and moves ---
    for (const p of game.players) {
      if (p === me) continue;
      const d = decidePlayer(p, game, dt);
      if (d.action === 'shoot' && p.hasBall) shoot(p, 0.5 + rand() * 0.4);
      else if (d.action === 'pass' && p.hasBall) passBall(p, d.target);
      movePlayer(p, d.moveX, d.moveY, dt, d.sprint);
      if (p.hasBall) {
        const len = Math.hypot(d.moveX, d.moveY) || 1;
        game.ball.x = p.x + (d.moveX / len) * 16;
        game.ball.y = p.y + (d.moveY / len) * 16;
      }
    }

    separatePlayers(game.players);
    if (!game.ballCarrier) updateBall(game.ball, dt);
    stealCheck();
    trapCheck();

    // Goal?
    const crossed = crossedGoalLine(game.ball);
    if (crossed !== 0) {
      const scoringTeam = crossed === 1 ? 0 : 1; // right goal belongs to Cengkeh's attack
      const shooter = game.lastShooter && game.lastShooter.team === scoringTeam ? game.lastShooter : null;
      const scorerName = shooter
        ? TEAMS[scoringTeam].squad[(shooter.number - 1) % TEAMS[scoringTeam].squad.length]
        : TEAMS[scoringTeam].squad[3];
      celebrateGoal(scoringTeam, scorerName);
      return;
    }
    checkOutOfBounds();
  }

  function update(dt, input) {
    game.time += dt;
    // Confetti always falls.
    for (const c of game.confetti) {
      c.y += c.vy * dt;
      c.x += c.vx * dt;
    }
    game.confetti = game.confetti.filter((c) => c.y < PITCH.y + PITCH.h + 60);

    if (game.phase === 'title') {
      if (input.state.anyKey || input.state.clickX !== null) {
        audio.unlock();
        startMatch();
      }
      return;
    }
    if (game.phase === 'fulltime') {
      // R (or Enter) restarts, but only on a fresh press half a second
      // after the whistle, so the key that ended the match cannot do it.
      const pressed = input.state.keyPressed;
      if (game.time - (game.fullTimeAt || 0) > 0.5 && (pressed === 'KeyR' || pressed === 'Enter')) startMatch();
      return;
    }
    if (game.phase === 'kickoff') {
      game.countdown -= dt;
      if (game.countdown <= 0) {
        game.phase = 'playing';
        game.banner = null;
        audio.whistle(1);
      }
      return;
    }
    if (game.phase === 'goal') {
      game.pauseTimer -= dt;
      if (game.pauseTimer <= 0) {
        // The team that conceded kicks off again.
        kickoffAfterGoal(1 - lastScorerTeam());
      }
      return;
    }
    updatePlaying(dt, input);
  }

  function lastScorerTeam() {
    const last = game.scorers[game.scorers.length - 1];
    return last ? TEAMS.findIndex((t) => t.name === last.teamName) : 0;
  }

  // Deterministic scenes for screenshots: the game's own code, with the
  // match placed at a chosen moment. ?shot=cover|play|goal|fulltime.
  function applyShotScene(scene) {
    if (scene === 'cover') {
      buildTeams(0);
      game.phase = 'title';
      return;
    }
    if (scene === 'play') {
      buildTeams(0);
      game.phase = 'playing';
      game.clock = 74; // 01:14 left, mid-match
      game.score = [1, 1];
      // An attack building on the right: the controlled forward dribbles
      // at the Pala box, a teammate runs ahead, defenders close in.
      game.ballCarrier = null;
      for (const p of game.players) p.hasBall = false;
      const atk = game.players.find((p) => p.team === 0 && p.role === 'fw' && p.number === 4);
      atk.x = PITCH.x + PITCH.w - 330; atk.y = PITCH.y + PITCH.h / 2 - 30;
      game.ball = createBall(atk.x + 18, atk.y + 4);
      game.ball.vx = 120; game.ball.vy = 30;
      atk.hasBall = true;
      game.ballCarrier = atk;
      const mate = game.players.find((p) => p.team === 0 && p.role === 'fw' && p.number === 5);
      mate.x = PITCH.x + PITCH.w - 210; mate.y = PITCH.y + PITCH.h / 2 - 130;
      const def1 = game.players.find((p) => p.team === 1 && p.role === 'df' && p.number === 2);
      def1.x = atk.x + 55; def1.y = atk.y - 60;
      const def2 = game.players.find((p) => p.team === 1 && p.role === 'df' && p.number === 3);
      def2.x = atk.x + 90; def2.y = atk.y + 80;
      game.controlled = atk;
      game.excitement = 0.45;
      return;
    }
    if (scene === 'goal') {
      buildTeams(0);
      game.phase = 'goal';
      game.clock = 58;
      game.score = [2, 1];
      game.pauseTimer = 2.0;
      game.scorers = [{ minute: 34, teamName: 'Cengkeh FC', player: 'Rian Tomagola' }];
      game.banner = { title: 'GOAL!', sub: 'Cengkeh FC — Rian Tomagola', color: '#ffd23f' };
      game.excitement = 1;
      game.ball = createBall(PITCH.x + PITCH.w - 20, PITCH.y + PITCH.h / 2);
      game.confetti = [];
      for (let i = 0; i < 140; i++) {
        game.confetti.push({
          x: PITCH.x + rand() * PITCH.w,
          y: PITCH.y + rand() * 120,
          vy: 60 + rand() * 140,
          vx: (rand() - 0.5) * 60,
          color: GOAL_COLORS[Math.floor(rand() * GOAL_COLORS.length)],
        });
      }
      return;
    }
    if (scene === 'fulltime') {
      buildTeams(0);
      game.phase = 'fulltime';
      game.clock = 0;
      game.score = [3, 2];
      game.scorers = [
        { minute: 12, teamName: 'Cengkeh FC', player: 'Bima Saputra' },
        { minute: 34, teamName: 'Pala FC', player: 'Yusuf Bula' },
        { minute: 57, teamName: 'Cengkeh FC', player: 'Rian Tomagola' },
        { minute: 71, teamName: 'Cengkeh FC', player: 'Fajar Nusa' },
        { minute: 83, teamName: 'Pala FC', player: 'Raka Lestari' },
      ];
      game.excitement = 0.6;
      game.fullTimeAt = 0;
    }
  }

  // Public surface: what render.js and main.js use, and what the
  // playtest reads through window.SPICE_DERBY.
  return {
    get phase() { return game.phase; },
    get score() { return game.score; },
    get scorers() { return game.scorers; },
    get players() { return game.players; },
    get ball() { return game.ball; },
    get controlled() { return game.controlled; },
    get ballCarrier() { return game.ballCarrier; },
    get shotCharge() { return game.shotCharge; },
    get excitement() { return game.excitement; },
    get confetti() { return game.confetti; },
    get banner() { return game.banner; },
    get countdown() { return game.countdown; },
    get teams() { return TEAMS; },
    get clock() { return game.clock; },
    get time() { return game.time; },
    clockText,
    phaseLabel,
    countdownLabel,
    update,
    startMatch,
    applyShotScene,
    buildTeams,
    debug: {
      state() {
        return {
          phase: game.phase,
          clock: Math.round(game.clock * 10) / 10,
          score: [...game.score],
          ball: { x: Math.round(game.ball.x), y: Math.round(game.ball.y), vx: Math.round(game.ball.vx), vy: Math.round(game.ball.vy) },
          carrier: game.ballCarrier ? { team: game.ballCarrier.team, number: game.ballCarrier.number } : null,
          controlled: game.controlled ? { team: game.controlled.team, number: game.controlled.number, stamina: Math.round(game.controlled.stamina) } : null,
          players: game.players.map((p) => ({ team: p.team, role: p.role, x: Math.round(p.x), y: Math.round(p.y), hasBall: p.hasBall })),
        };
      },
      forceGoal(team) {
        // Place the ball a step from the goal and let it cross: the real
        // goal path (celebration, score, banner) runs, for testing.
        const gx = team === 0 ? PITCH.x + PITCH.w - 4 : PITCH.x + 4;
        game.ball.x = gx;
        game.ball.y = PITCH.y + PITCH.h / 2;
        game.ball.vx = team === 0 ? 400 : -400;
        game.ball.vy = 0;
        game.ball.lastTouchTeam = team;
        game.ballCarrier = null;
        for (const p of game.players) p.hasBall = false;
      },
      setClock(sec) { game.clock = sec; },
    },
  };
}
