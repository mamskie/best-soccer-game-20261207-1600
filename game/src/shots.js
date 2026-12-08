// Pocket Five — screenshot presets.
// `?shot=start|play|goal|end` puts the game into a fixed, readable state
// so the maker's screenshots show the same match every time. Each preset
// is a small script of world edits applied right after the match is made.

import { PITCH } from './config.js';

function place(match, placements) {
  for (const placement of placements) {
    const player = match.players.find((p) => p.id === placement.id);
    if (!player) continue;
    player.x = placement.x;
    player.y = placement.y;
    if (placement.facing !== undefined) player.facing = placement.facing;
  }
}

function setBall(match, x, y, ownerId = null) {
  match.ball.x = x;
  match.ball.y = y;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.z = 0;
  match.ball.vz = 0;
  match.ball.owner = ownerId ? match.players.find((p) => p.id === ownerId) ?? null : null;
}

export const SHOTS = {
  /** Title screen over a fresh pitch, both teams in formation. */
  start(match) {
    match.phase = 'kickoff';
    match.clock = match.durationSeconds;
    setBall(match, PITCH.width / 2, PITCH.height / 2, 'red-4');
  },

  /** Mid-match: Reds lead 1-0, a pass is travelling up the left wing. */
  play(match) {
    match.phase = 'play';
    match.score.red = 1;
    match.score.blue = 0;
    match.clock = 72;
    match.shots = { red: 4, blue: 2 };
    match.passes = { red: 9, blue: 6 };
    place(match, [
      { id: 'red-0', x: 3, y: 20 },
      { id: 'red-1', x: 18, y: 10 },
      { id: 'red-2', x: 17, y: 30 },
      { id: 'red-3', x: 34, y: 8, facing: 0 },
      { id: 'red-4', x: 40, y: 24, facing: 0.4 },
      { id: 'blue-0', x: 61, y: 20 },
      { id: 'blue-1', x: 46, y: 12 },
      { id: 'blue-2', x: 45, y: 29 },
      { id: 'blue-3', x: 30, y: 16 },
      { id: 'blue-4', x: 26, y: 26 },
    ]);
    setBall(match, 36, 10);
    match.ball.vx = 16;
    match.ball.vy = 6;
    match.ball.lastTouch = 'red';
  },

  /** The moment after a goal: the banner is up and the crowd is roaring. */
  goal(match) {
    match.phase = 'goal';
    match.phaseTime = 0.6;
    match.score.red = 2;
    match.score.blue = 1;
    match.clock = 34;
    match.lastGoal = 'red';
    match.goalFlash = 1;
    match.shots = { red: 7, blue: 5 };
    match.passes = { red: 14, blue: 11 };
    place(match, [
      { id: 'red-0', x: 4, y: 20 },
      { id: 'red-1', x: 20, y: 12 },
      { id: 'red-2', x: 19, y: 31 },
      { id: 'red-3', x: 52, y: 14, facing: 0 },
      { id: 'red-4', x: 58, y: 20, facing: 0 },
      { id: 'blue-0', x: 62, y: 23 },
      { id: 'blue-1', x: 50, y: 10 },
      { id: 'blue-2', x: 49, y: 30 },
      { id: 'blue-3', x: 38, y: 18 },
      { id: 'blue-4', x: 36, y: 28 },
    ]);
    setBall(match, PITCH.width - 1.2, PITCH.height / 2);
  },

  /** Full time: Reds win 2-1, the final scoreboard is on show. */
  end(match) {
    match.phase = 'fulltime';
    match.phaseTime = 1;
    match.score.red = 2;
    match.score.blue = 1;
    match.clock = 0;
    match.shots = { red: 9, blue: 6 };
    match.passes = { red: 18, blue: 15 };
    place(match, [
      { id: 'red-0', x: 4, y: 20 },
      { id: 'red-1', x: 20, y: 12 },
      { id: 'red-2', x: 19, y: 31 },
      { id: 'red-3', x: 40, y: 14 },
      { id: 'red-4', x: 44, y: 24 },
      { id: 'blue-0', x: 60, y: 20 },
      { id: 'blue-1', x: 46, y: 12 },
      { id: 'blue-2', x: 45, y: 29 },
      { id: 'blue-3', x: 32, y: 16 },
      { id: 'blue-4', x: 30, y: 26 },
    ]);
    setBall(match, PITCH.width / 2, PITCH.height / 2);
  },
};

/** Apply a named preset, returning true when one matched. */
export function applyShot(match, name) {
  const preset = SHOTS[name];
  if (!preset) {
    console.warn(`Pocket Five: unknown shot preset "${name}"`);
    return false;
  }
  match.lastGoal = null;
  match.goalFlash = 0;
  preset(match);
  return true;
}
