// Spice Derby — config.js
// Every tuning number for the match lives here, so the rest of the game
// reads plain words (PITCH, TEAM, MATCH) instead of magic numbers.
// Original teams from the Spice Islands: Cengkeh FC (clove, red) host
// Pala FC (nutmeg, blue) in a 5-a-side derby.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// The pitch, in canvas pixels. The stands and crowd ring sit outside it.
export const PITCH = {
  x: 150,
  y: 84,
  w: 980,
  h: 552,
  goalDepth: 34,
  goalWidth: 150,
  lineWidth: 3,
};

export const MATCH = {
  // A full match lasts two minutes of playing time; the clock counts down.
  durationSec: 120,
  goalCelebrationSec: 2.6,
  kickoffPauseSec: 1.2,
  restartPauseSec: 0.9,
  playersPerTeam: 5, // goalkeeper + 4 outfield players
};

export const TEAMS = [
  {
    id: 'cengkeh',
    name: 'Cengkeh FC',
    short: 'CEN',
    shirt: '#d7263d',
    shirtTrim: '#ffffff',
    shorts: '#ffffff',
    socks: '#d7263d',
    // Attacks the right-hand goal.
    attackDir: 1,
    // Starting XI names, shown on the title screen.
    squad: ['Bima Saputra', 'Agus Salim', 'Rian Tomagola', 'Dedi Wahab', 'Fajar Nusa'],
  },
  {
    id: 'pala',
    name: 'Pala FC',
    short: 'PAL',
    shirt: '#2456d6',
    shirtTrim: '#ffd23f',
    shorts: '#101828',
    socks: '#ffd23f',
    // Attacks the left-hand goal.
    attackDir: -1,
    squad: ['Sinta Mori', 'Yusuf Bula', 'Tono Kiemas', 'Raka Lestari', 'Eko Mandar'],
  },
];

// Player tuning. Speeds are canvas pixels per second.
export const PLAYER = {
  radius: 13,
  walkSpeed: 185,
  sprintSpeed: 265,
  tiredSpeed: 150,
  accel: 1500,
  staminaMax: 100,
  sprintDrainPerSec: 24,
  staminaRegenPerSec: 14,
  tiredBelow: 18,
  dribbleSpeed: 165,
  tackleRange: 30, // must clear the 24px players keep apart, or no tackle ever lands
  tackleCooldownSec: 0.7,
};

export const BALL = {
  radius: 8,
  friction: 0.86, // velocity kept per second while rolling
  maxShotSpeed: 780,
  minShotSpeed: 320,
  passSpeed: 430,
  // A shot rises: peak height in pixels, purely visual (shadow stays put).
  shotRisePx: 46,
  // How close a player must be to trap a loose ball.
  trapRange: 17,
};

export const AI = {
  // How often each AI player rethinks its target, in seconds.
  rethinkSec: 0.25,
  // Shoot when closer than this to the enemy goal.
  shootRange: 300,
  // Pass when a marker is closer than this.
  pressuredRange: 55,
  // Goalkeeper behaviour.
  keeperLine: 26,
  keeperDiveRange: 150,
  keeperDiveSpeed: 430,
  // How hard the AI presses: 1.0 is full press.
  pressUrgency: 1.0,
};

// Deterministic random numbers, so a screenshot seed replays the same match.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
