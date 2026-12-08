// Pocket Five — the match world: players, ball, physics and goals.
// No rendering here, no input here: pure match state the loop steps
// forward in fixed slices and the renderer draws.

import { BALL, FORMATION, MATCH, PITCH, PLAYER, mulberry32 } from './config.js';

export function createMatch({ seed = 1, durationSeconds = MATCH.durationSeconds } = {}) {
  const random = mulberry32(seed);
  const players = [];
  for (const side of ['red', 'blue']) {
    FORMATION.forEach((slot, i) => {
      const attackRight = side === 'red';
      const homeX = attackRight ? slot.x * PITCH.width : PITCH.width - slot.x * PITCH.width;
      players.push({
        id: `${side}-${i}`,
        team: side,
        role: slot.role,
        number: i + 1,
        x: homeX,
        y: slot.y * PITCH.height,
        homeX,
        homeY: slot.y * PITCH.height,
        vx: 0,
        vy: 0,
        stamina: 100,
        facing: attackRight ? 0 : Math.PI,
        tackleCooldown: 0,
        kickCooldown: 0,
      });
    });
  }
  const match = {
    random,
    players,
    ball: { x: PITCH.width / 2, y: PITCH.height / 2, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: 'red' },
    score: { red: 0, blue: 0 },
    clock: durationSeconds,
    durationSeconds,
    phase: 'kickoff', // kickoff | play | goal | fulltime
    phaseTime: 0,
    lastGoal: null,
    goalFlash: 0,
    shots: { red: 0, blue: 0 },
    passes: { red: 0, blue: 0 },
    possession: { red: 0, blue: 0 },
    events: [],
  };
  // Kick-off: the ball starts at the feet of the red forward, so the
  // human is in control from the first whistle.
  const kickoffForward = players.find((p) => p.team === 'red' && p.role === 'forward');
  if (kickoffForward) {
    kickoffForward.x = PITCH.width / 2 - 1.5;
    kickoffForward.y = PITCH.height / 2;
    match.ball.owner = kickoffForward;
  }
  return match;
}

export function goalmouthCentre(match, team) {
  // The goal the team attacks: red attacks right, blue attacks left.
  return team === 'red'
    ? { x: PITCH.width, y: PITCH.height / 2 }
    : { x: 0, y: PITCH.height / 2 };
}

export function ownGoalCentre(match, team) {
  return team === 'red'
    ? { x: 0, y: PITCH.height / 2 }
    : { x: PITCH.width, y: PITCH.height / 2 };
}

function clampToPitch(player) {
  const margin = PLAYER.radius + 0.4;
  player.x = Math.max(margin, Math.min(PITCH.width - margin, player.x));
  player.y = Math.max(margin, Math.min(PITCH.height - margin, player.y));
}

function movePlayer(match, player, move, sprint, dt) {
  const speed = sprint && player.stamina > 1 ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  // A player with no orders stands still: treat a null move as zero.
  const mx = move ? move.x : 0;
  const my = move ? move.y : 0;
  if (sprint && move) {
    player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrainPerSecond * dt);
  } else {
    player.stamina = Math.min(100, player.stamina + PLAYER.staminaRegenPerSecond * dt);
  }
  const accel = 46;
  player.vx += mx * accel * dt;
  player.vy += my * accel * dt;
  const current = Math.hypot(player.vx, player.vy);
  const max = move ? speed : 0;
  if (current > max) {
    const scale = max / current;
    player.vx *= scale;
    player.vy *= scale;
  }
  if (!move) {
    player.vx *= Math.pow(0.0001, dt);
    player.vy *= Math.pow(0.0001, dt);
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  if (move) player.facing = Math.atan2(move.y, move.x);
  clampToPitch(player);
  if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
  if (player.kickCooldown > 0) player.kickCooldown -= dt;
}

/** Step every player with the movement each one was told to make. */
export function stepPlayers(match, moves, dt) {
  for (const player of match.players) {
    const instruction = moves.get(player.id) ?? { move: null, sprint: false };
    movePlayer(match, player, instruction.move, instruction.sprint, dt);
  }
  // Players are solid: push overlapping pairs apart.
  for (let i = 0; i < match.players.length; i += 1) {
    for (let j = i + 1; j < match.players.length; j += 1) {
      const a = match.players[i];
      const b = match.players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2;
      if (distance > 0 && distance < min) {
        const push = (min - distance) / 2;
        const nx = dx / distance;
        const ny = dy / distance;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        clampToPitch(a);
        clampToPitch(b);
      }
    }
  }
}

function freeBall(match, dt) {
  const ball = match.ball;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const drag = Math.pow(BALL.friction, dt * 10);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // The ball rises on a shot and falls back to the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 26 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const r = BALL.radius;
  const goalHalf = PITCH.goalWidth / 2;
  const cy = PITCH.height / 2;
  const inMouth = Math.abs(ball.y - cy) < goalHalf;
  // Top and bottom touchlines always bounce.
  if (ball.y < r) {
    ball.y = r;
    ball.vy = Math.abs(ball.vy);
  }
  if (ball.y > PITCH.height - r) {
    ball.y = PITCH.height - r;
    ball.vy = -Math.abs(ball.vy);
  }
  // Goal lines: through the mouth the ball flies into the net (a goal is
  // called once it reaches the back), anywhere else it bounces.
  // Red defends the left goal and attacks the right, blue the opposite:
  // a ball through the left line is a blue goal, through the right a red one.
  if (ball.x < -PITCH.goalDepth && inMouth) return 'blue-scores';
  if (ball.x > PITCH.width + PITCH.goalDepth && inMouth) return 'red-scores';
  if (ball.x < r && !inMouth) {
    ball.x = r;
    ball.vx = Math.abs(ball.vx);
  }
  if (ball.x > PITCH.width - r && !inMouth) {
    ball.x = PITCH.width - r;
    ball.vx = -Math.abs(ball.vx);
  }
  // The keeper can parry a fast ball that comes within reach: a save
  // deflects it away from goal instead of letting it through.
  if (!inMouth || ball.z > 1.5) return null;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 8) {
    const keepers = match.players.filter((p) => p.role === 'keeper');
    for (const keeper of keepers) {
      const nearOwnGoal = keeper.team === 'red' ? keeper.x < 8 : keeper.x > PITCH.width - 8;
      const ballNear = Math.hypot(keeper.x - ball.x, keeper.y - ball.y) < 2.8;
      const headingAtGoal = keeper.team === 'red' ? ball.vx < 0 : ball.vx > 0;
      if (nearOwnGoal && ballNear && headingAtGoal && keeper.tackleCooldown <= 0) {
        keeper.tackleCooldown = 1.5;
        ball.vx = -ball.vx * 0.45 + (match.random() - 0.5) * 6;
        ball.vy = (match.random() - 0.5) * 16;
        ball.vz = 3;
        match.events.push({ type: 'save', team: keeper.team, time: match.clock });
        break;
      }
    }
  }
  return null;
}

/** A loose ball is trapped by the nearest player inside the trap radius. */
function trapBall(match) {
  const ball = match.ball;
  if (ball.owner || Math.hypot(ball.vx, ball.vy) > 14) return;
  let best = null;
  let bestDistance = PLAYER.trapRadius;
  for (const player of match.players) {
    const distance = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (distance < bestDistance) {
      best = player;
      bestDistance = distance;
    }
  }
  if (best) {
    ball.owner = best;
    ball.lastTouch = best.team;
    ball.vx = 0;
    ball.vy = 0;
  }
}

/** A defender close to the carrier can win the ball back. */
function tryTackles(match) {
  const ball = match.ball;
  if (!ball.owner) return;
  const carrier = ball.owner;
  for (const player of match.players) {
    if (player.team === carrier.team || player.tackleCooldown > 0) continue;
    const distance = Math.hypot(player.x - carrier.x, player.y - carrier.y);
    if (distance < PLAYER.tackleRadius) {
      const stealChance = player.role === 'defender' ? 0.55 : 0.4;
      if (match.random() < stealChance) {
        ball.owner = player;
        ball.lastTouch = player.team;
        carrier.tackleCooldown = 1.2;
        player.tackleCooldown = 1.2;
        match.events.push({ type: 'tackle', team: player.team, time: match.clock });
      } else {
        player.tackleCooldown = 0.8;
      }
    }
  }
}

export function kickBall(match, player, targetX, targetY, power, lift = 0) {
  const ball = match.ball;
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const distance = Math.hypot(dx, dy) || 1;
  const speed = Math.min(power, BALL.maxSpeed);
  ball.vx = (dx / distance) * speed;
  ball.vy = (dy / distance) * speed;
  ball.vz = lift;
  ball.owner = null;
  ball.lastTouch = player.team;
  player.kickCooldown = 0.35;
  player.facing = Math.atan2(dy, dx);
}

export function passBall(match, player) {
  const mates = match.players.filter((p) => p.team === player.team && p !== player);
  if (mates.length === 0) return false;
  const goal = goalmouthCentre(match, player.team);
  // Pick the mate furthest upfield who is not marked too tightly.
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const progress = player.team === 'red' ? mate.x - player.x : player.x - mate.x;
    const towardGoal = player.team === 'red'
      ? goal.x - mate.x
      : mate.x - goal.x;
    const score = progress * 1.6 - towardGoal * 0.1 + match.random() * 4;
    if (score > bestScore) {
      best = mate;
      bestScore = score;
    }
  }
  if (!best) return false;
  // Lead the pass: aim where the mate is running to.
  const lead = 0.45;
  kickBall(match, player, best.x + best.vx * lead, best.y + best.vy * lead, BALL.passPower);
  match.passes[player.team] += 1;
  match.events.push({ type: 'pass', team: player.team, time: match.clock });
  return true;
}

export function shootBall(match, player) {
  const goal = goalmouthCentre(match, player.team);
  const spread = (match.random() - 0.5) * (PITCH.goalWidth * 0.7);
  const targetY = PITCH.height / 2 + spread;
  const distance = Math.hypot(goal.x - player.x, targetY - player.y);
  const power = Math.min(BALL.shootPower, 18 + distance * 0.55);
  kickBall(match, player, goal.x, targetY, power, 5 + match.random() * 3);
  match.shots[player.team] += 1;
  match.events.push({ type: 'shot', team: player.team, time: match.clock });
}

function resetKickoff(match, concedingTeam) {
  for (const player of match.players) {
    player.x = player.homeX;
    player.y = player.homeY;
    player.vx = 0;
    player.vy = 0;
  }
  const ball = match.ball;
  ball.x = PITCH.width / 2;
  ball.y = PITCH.height / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.owner = null;
  // The team that conceded kicks off.
  const kickoffTeam = concedingTeam;
  const forward = match.players.find((p) => p.team === kickoffTeam && p.role === 'forward');
  if (forward) {
    forward.x = PITCH.width / 2 - (kickoffTeam === 'red' ? 1.5 : -1.5);
    forward.y = PITCH.height / 2;
    ball.owner = forward;
    ball.lastTouch = kickoffTeam;
  }
}

/** One fixed step of the match. Returns 'goal' or 'fulltime' when they happen. */
export function stepMatch(match, moves, dt) {
  if (match.phase === 'fulltime') return null;
  if (match.phase === 'goal') {
    match.phaseTime += dt;
    match.goalFlash = Math.max(0, match.goalFlash - dt * 0.4);
    if (match.phaseTime >= MATCH.goalCelebrationSeconds) {
      const conceding = match.lastGoal === 'red' ? 'blue' : 'red';
      resetKickoff(match, conceding);
      match.phase = match.clock <= 0 ? 'fulltime' : 'play';
      match.phaseTime = 0;
    }
    return null;
  }

  match.clock -= dt;
  match.phaseTime += dt;
  if (match.ball.owner) {
    match.possession[match.ball.owner.team] += dt;
  }

  stepPlayers(match, moves, dt);

  const ball = match.ball;
  if (ball.owner) {
    // The ball rides a step ahead of its carrier.
    const carrier = ball.owner;
    ball.x = carrier.x + Math.cos(carrier.facing) * 1.5;
    ball.y = carrier.y + Math.sin(carrier.facing) * 1.5;
    ball.vx = 0;
    ball.vy = 0;
    tryTackles(match);
  } else {
    const result = freeBall(match, dt);
    if (result === 'red-scores' || result === 'blue-scores') {
      const scoringTeam = result === 'red-scores' ? 'red' : 'blue';
      match.score[scoringTeam] += 1;
      match.lastGoal = scoringTeam;
      match.phase = 'goal';
      match.phaseTime = 0;
      match.goalFlash = 1;
      match.events.push({ type: 'goal', team: scoringTeam, time: match.clock });
      return 'goal';
    }
    trapBall(match);
  }

  if (match.clock <= 0) {
    match.clock = 0;
    if (match.phase === 'play') {
      match.phase = 'fulltime';
      match.phaseTime = 0;
      return 'fulltime';
    }
  }
  return null;
}

export function startMatch(match) {
  match.phase = 'play';
  match.phaseTime = 0;
}
