// Pocket Five — shared constants for a 5-a-side street soccer match.
// One place for every number the rest of the game tunes against.

export const PITCH = {
  // Logical pitch coordinates, in metres. The renderer maps these to the canvas.
  width: 64,
  height: 40,
  goalWidth: 12,
  goalDepth: 2.5,
  // Centre circle, penalty boxes and corner arcs, in metres.
  centreRadius: 6,
  boxWidth: 16,
  boxDepth: 10,
  spotDistance: 9,
};

export const MATCH = {
  // A full match lasts two minutes of play; the playtest may shorten it.
  durationSeconds: 120,
  // Seconds the GOAL! banner and crowd celebration run before kick-off.
  goalCelebrationSeconds: 2.6,
  // How long the full-time screen holds before the loop goes quiet.
  fullTimeHoldSeconds: 4,
  // A shot from inside this distance is a genuine chance, not a hope.
  shootingRange: 15,
};

export const BALL = {
  radius: 0.55,
  friction: 0.92, // velocity kept per second while rolling
  stopSpeed: 0.6,
  maxSpeed: 34,
  kickPower: 15,
  shootPower: 30,
  passPower: 17,
};

export const PLAYER = {
  radius: 1.1,
  walkSpeed: 9.5,
  sprintSpeed: 13.5,
  // Stamina: 100 at kick-off, sprint drains, walking restores.
  staminaMax: 100,
  staminaDrainPerSecond: 34,
  staminaRegenPerSecond: 16,
  // How close a player must be to trap the ball.
  trapRadius: 1.9,
  // How close a player must be to tackle the carrier.
  tackleRadius: 1.7,
};

export const TEAMS = {
  red: {
    name: 'Harbor Reds',
    short: 'HAR',
    shirt: '#e03131',
    shorts: '#ffffff',
    socks: '#e03131',
    keeperShirt: '#f59e0b',
  },
  blue: {
    name: 'Cobalt Blues',
    short: 'COB',
    shirt: '#2563eb',
    shorts: '#1e293b',
    socks: '#2563eb',
    keeperShirt: '#10b981',
  },
};

// Formation slots as fractions of the pitch (x from own goal to attack).
// Each side has a keeper, two defenders and two forwards.
export const FORMATION = [
  { role: 'keeper', x: 0.05, y: 0.5 },
  { role: 'defender', x: 0.28, y: 0.24 },
  { role: 'defender', x: 0.28, y: 0.76 },
  { role: 'forward', x: 0.58, y: 0.28 },
  { role: 'forward', x: 0.58, y: 0.72 },
];

export const CROWD = {
  rows: 3,
  // Dots per row along each long side of the stands.
  perRow: 46,
  excitementDecay: 0.35, // excitement lost per second after a goal
  jumpHeight: 9, // pixels a fan bounces when the crowd is roaring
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
