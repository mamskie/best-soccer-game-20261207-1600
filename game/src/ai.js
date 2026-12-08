// Pocket Five — the brains: how every player who is not under the
// human's control decides where to run, when to pass and when to shoot.
// The same code drives both teams; in autoplay it drives all ten.

import { MATCH, PITCH } from './config.js';
import { goalmouthCentre, ownGoalCentre, passBall, shootBall } from './world.js';

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function direction(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  return { x: dx / length, y: dy / length };
}

/** The spot a player drifts back to when the ball is far away. */
function anchorPoint(match, player) {
  const ball = match.ball;
  const attackRight = player.team === 'red';
  const sign = attackRight ? 1 : -1;
  // The whole formation slides a little toward the ball.
  const shiftX = (ball.x - PITCH.width / 2) * 0.18 * sign;
  const shiftY = (ball.y - PITCH.height / 2) * 0.12;
  return {
    x: player.homeX + shiftX,
    y: player.homeY + shiftY,
  };
}

/** Where the keeper stands: on the line, shading toward the ball. */
function keeperPoint(match, player) {
  const own = ownGoalCentre(match, player.team);
  const ball = match.ball;
  const guardX = player.team === 'red' ? own.x + 2.2 : own.x - 2.2;
  const shade = Math.max(-1, Math.min(1, (ball.y - PITCH.height / 2) / 9));
  return { x: guardX, y: PITCH.height / 2 + shade * 4.5 };
}

/**
 * Decide one player's movement and actions for this tick.
 * `controlled` is true for the human's player: the brain only fills in
 * when the human is not holding a direction.
 */
export function decidePlayer(match, player, controlled, humanMove) {
  const ball = match.ball;
  const move = { x: 0, y: 0 };
  let sprint = false;
  let action = null;

  const carrier = ball.owner;
  const myTeamHasBall = carrier && carrier.team === player.team;
  const iHaveBall = carrier === player;

  if (iHaveBall) {
    // With the ball: dribble toward goal, shoot in range, pass when pressed.
    const goal = goalmouthCentre(match, player.team);
    const goalDistance = distance(player, goal);
    const nearestFoe = nearestOpponent(match, player);
    const pressed = nearestFoe.distance < 3.2;
    if (goalDistance < MATCH.shootingRange && player.kickCooldown <= 0) {
      action = 'shoot';
    } else if (pressed && player.kickCooldown <= 0 && match.random() < 0.6) {
      action = 'pass';
    } else {
      const dribble = direction(player, {
        x: goal.x,
        y: goal.y + (player.y < PITCH.height / 2 ? 3 : -3),
      });
      move.x = dribble.x;
      move.y = dribble.y;
      sprint = player.stamina > 25 && goalDistance > 18;
    }
  } else if (myTeamHasBall) {
    // Off the ball: make a run into space ahead of the carrier.
    const attackRight = player.team === 'red';
    const ahead = {
      x: player.homeX + (attackRight ? 7 : -7),
      y: player.role === 'forward' ? (player.y < PITCH.height / 2 ? 9 : PITCH.height - 9) : player.homeY,
    };
    const target = carrier && distance(player, carrier) < 9 ? ahead : anchorPoint(match, player);
    const dir = direction(player, target);
    if (distance(player, target) > 1.2) {
      move.x = dir.x;
      move.y = dir.y;
    }
  } else {
    // The other team has it: press the carrier, or hold the shape.
    const closest = closestTeammateTo(match, ball, player.team);
    if (player.role === 'keeper') {
      const point = keeperPoint(match, player);
      const dir = direction(player, point);
      if (distance(player, point) > 0.6) {
        move.x = dir.x;
        move.y = dir.y;
      }
      // A keeper rushes a slow ball rolling toward goal.
      if (!carrier && ball.vx !== 0) {
        const headingToGoal = player.team === 'red' ? ball.vx < 0 : ball.vx > 0;
        const nearGoal = player.team === 'red' ? ball.x < 10 : ball.x > PITCH.width - 10;
        if (headingToGoal && nearGoal && distance(player, ball) < 7) {
          const dir2 = direction(player, ball);
          move.x = dir2.x;
          move.y = dir2.y;
          sprint = true;
        }
      }
    } else if (closest === player) {
      // The nearest outfield player presses the carrier.
      const target = carrier ?? ball;
      const dir = direction(player, target);
      move.x = dir.x;
      move.y = dir.y;
      sprint = distance(player, target) > 5 && player.stamina > 20;
    } else {
      // Everyone else drops into the shape, between ball and own goal.
      const anchor = anchorPoint(match, player);
      const own = ownGoalCentre(match, player.team);
      const between = {
        x: anchor.x * 0.6 + own.x * 0.2 + ball.x * 0.2,
        y: anchor.y * 0.7 + ball.y * 0.3,
      };
      const dir = direction(player, between);
      if (distance(player, between) > 1.4) {
        move.x = dir.x;
        move.y = dir.y;
      }
    }
  }

  // The human's stick overrides the brain's feet.
  if (controlled && humanMove) {
    move.x = humanMove.x;
    move.y = humanMove.y;
  }
  const hasMove = move.x !== 0 || move.y !== 0;
  return { move: hasMove ? move : null, sprint, action };
}

function nearestOpponent(match, player) {
  let best = null;
  let bestDistance = Infinity;
  for (const other of match.players) {
    if (other.team === player.team) continue;
    const d = distance(player, other);
    if (d < bestDistance) {
      best = other;
      bestDistance = d;
    }
  }
  return { player: best, distance: bestDistance };
}

function closestTeammateTo(match, point, team) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of match.players) {
    if (player.team !== team || player.role === 'keeper') continue;
    const d = distance(player, point);
    if (d < bestDistance) {
      best = player;
      bestDistance = d;
    }
  }
  return best;
}

/** Run one decided action (pass or shoot) against the world. */
export function applyAction(match, player, action, sounds) {
  if (!action || player.kickCooldown > 0) return;
  if (action === 'pass') {
    if (passBall(match, player)) sounds.kick(0.7);
  } else if (action === 'shoot') {
    shootBall(match, player);
    sounds.kick(1);
  }
}

/** Which red outfield player the human controls: nearest to the ball. */
export function controlledPlayer(match) {
  const ball = match.ball;
  let best = null;
  let bestDistance = Infinity;
  for (const player of match.players) {
    if (player.team !== 'red' || player.role === 'keeper') continue;
    const d = distance(player, ball);
    if (d < bestDistance) {
      best = player;
      bestDistance = d;
    }
  }
  // When red has the ball, control the carrier.
  if (ball.owner && ball.owner.team === 'red') return ball.owner;
  return best;
}
