// Pocket Five — the game loop: screens, the clock, the whistle and the
// wiring between input, brains, world and renderer.
// Play it at game/index.html. Query flags:
//   ?shot=start|play|goal|end  fixed screenshot state
//   ?seed=N                    deterministic random numbers
//   ?duration=S                match length in seconds
//   ?autoplay=1                the AI plays both teams (playtest mode)

import { CROWD, MATCH, PITCH } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { applyAction, controlledPlayer, decidePlayer } from './ai.js';
import { createRenderer, renderFrame } from './render.js';
import { createMatch, passBall, shootBall, startMatch, stepMatch } from './world.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? '7');
const duration = Number(params.get('duration') ?? String(MATCH.durationSeconds));
const autoplay = params.get('autoplay') === '1';
const shotName = params.get('shot');
const mutedAtStart = params.get('mute') === '1';

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const input = new Input(canvas);
const sounds = new SoundBank();
if (mutedAtStart) sounds.muted = true;

const crowdColors = ['#e03131', '#2563eb', '#ffd43b', '#f8f9fa', '#ff8787', '#748ffc', '#ffa94d'];
function makeCrowd() {
  const random = Math.random;
  const fans = [];
  for (let i = 0; i < CROWD.rows * CROWD.perRow; i += 1) {
    fans.push({ color: crowdColors[Math.floor(random() * crowdColors.length)] });
  }
  return { fans, excitement: 0, time: 0 };
}

let match = createMatch({ seed, durationSeconds: duration });
let crowd = makeCrowd();
let screen = 'title'; // title | play | paused
let time = 0;
let lastTimestamp = 0;
let shotApplied = false;

// A screenshot preset puts the world in a fixed state and holds it there:
// the loop still draws, but the clock and the players do not advance.
if (shotName) {
  shotApplied = applyShot(match, shotName);
  screen = shotName === 'start' ? 'title' : 'play';
  crowd.excitement = shotName === 'goal' ? 1 : 0.15;
}

function kickOff() {
  sounds.unlock();
  sounds.whistle(false);
  startMatch(match);
  screen = 'play';
}

function restart() {
  match = createMatch({ seed, durationSeconds: duration });
  crowd = makeCrowd();
  screen = 'title';
  if (shotName && shotApplied) {
    applyShot(match, shotName);
    screen = shotName === 'start' ? 'title' : 'play';
  }
}

function onGoal(team) {
  sounds.cheer();
  sounds.goalSting();
  crowd.excitement = 1;
}

function onFullTime() {
  sounds.whistle(true);
  crowd.excitement = 0.6;
}

function handleKeys() {
  if (input.wasPressed('enter', ' ')) {
    sounds.unlock();
    if (screen === 'title') kickOff();
  }
  if (input.wasPressed('p')) {
    if (screen === 'play') screen = 'paused';
    else if (screen === 'paused') screen = 'play';
  }
  if (input.wasPressed('r')) restart();
  if (input.wasPressed('m')) sounds.toggleMute();
  if (screen === 'title' && input.takeClick()) {
    kickOff();
  }
}

function frame(timestamp) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000 || 0.016);
  lastTimestamp = timestamp;
  time += dt;
  crowd.time = time;
  crowd.excitement = Math.max(0, crowd.excitement - CROWD.excitementDecay * dt);

  handleKeys();

  if (screen === 'play' && match.phase === 'play') {
    const humanMove = autoplay ? null : input.moveVector();
    const controlled = autoplay ? null : controlledPlayer(match);
    const moves = new Map();
    let humanAction = null;
    if (controlled) {
      if (input.wasPressed(' ', 'z')) humanAction = 'shoot';
      else if (input.wasPressed('x')) humanAction = 'pass';
      const click = input.takeClick();
      if (click && match.ball.owner === controlled) {
        // Click toward the click point: a shot when the goal is near,
        // a pass when a mate is nearer that way.
        const goal = { x: PITCH.width, y: PITCH.height / 2 };
        const clickWorld = screenToPitch(click);
        const distGoal = Math.hypot(goal.x - controlled.x, goal.y - controlled.y);
        const distClick = Math.hypot(clickWorld.x - controlled.x, clickWorld.y - controlled.y);
        if (distGoal < 16 && distClick > distGoal * 0.7) humanAction = 'shoot';
        else humanAction = 'pass';
      }
    }
    for (const player of match.players) {
      const isControlled = player === controlled;
      const decision = decidePlayer(match, player, isControlled, isControlled ? humanMove : null);
      if (isControlled) {
        decision.sprint = input.sprinting;
        if (humanAction) {
          decision.action = humanAction;
          humanAction = null;
        }
      }
      moves.set(player.id, { move: decision.move, sprint: decision.sprint });
      if (decision.action && match.ball.owner === player) {
        applyAction(match, player, decision.action, sounds);
      }
    }
    const result = stepMatch(match, moves, dt);
    if (result === 'goal') onGoal(match.lastGoal);
    if (result === 'fulltime') onFullTime();
  } else if (screen === 'play' && (match.phase === 'goal' || match.phase === 'fulltime')) {
    // During the goal celebration the players hold still while the timer
    // runs down to kick-off; after the whistle the ball just settles.
    stepMatch(match, new Map(), dt);
  }

  renderFrame(renderer, match, crowd, { screen, time, controlled: autoplay ? null : controlledPlayer(match) });
  input.endFrame();
}

function screenToPitch(point) {
  const r = renderer.pitchRect;
  return {
    x: ((point.x - r.x) / r.width) * PITCH.width,
    y: ((point.y - r.y) / r.height) * PITCH.height,
  };
}

// The playtest and the screenshot tool read the live state through this.
window.POCKET_FIVE = {
  get match() {
    return match;
  },
  get screen() {
    return screen;
  },
  get crowd() {
    return crowd;
  },
  restart,
  kickOff,
  version: '1.0.0',
};

requestAnimationFrame(frame);
