// Pocket Five — everything the eye sees: the pitch, the stands, the
// players, the ball and the scoreboard, drawn on one canvas.

import { CROWD, PITCH, TEAMS } from './config.js';

const VIEW = { width: 1280, height: 720 };

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  return {
    canvas,
    ctx,
    // Pitch rectangle inside the canvas, leaving room for the stands.
    pitchRect: { x: 90, y: 130, width: 1100, height: 500 },
    toScreen(x, y) {
      const r = this.pitchRect;
      return {
        x: r.x + (x / PITCH.width) * r.width,
        y: r.y + (y / PITCH.height) * r.height,
      };
    },
    scale() {
      return this.pitchRect.width / PITCH.width;
    },
  };
}

function drawStands(renderer, crowd) {
  const { ctx } = renderer;
  const r = renderer.pitchRect;
  // Stands: a dark band above and below the pitch, dotted with fans.
  ctx.fillStyle = '#17203a';
  ctx.fillRect(0, 0, VIEW.width, r.y - 14);
  ctx.fillRect(0, r.y + r.height + 14, VIEW.width, VIEW.height - (r.y + r.height + 14));
  const bounce = crowd.excitement;
  for (let row = 0; row < 3; row += 1) {
    const yTop = 26 + row * 28;
    const yBottom = VIEW.height - 26 - row * 28;
    for (let i = 0; i < 46; i += 1) {
      const x = 24 + i * 27 + (row % 2) * 8;
      const fan = crowd.fans[row * 46 + i];
      const jump = bounce * Math.abs(Math.sin(crowd.time * 9 + i * 1.7)) * CROWD.jumpHeight;
      ctx.fillStyle = fan.color;
      ctx.beginPath();
      ctx.arc(x, yTop - jump, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, yBottom - jump, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPitch(renderer) {
  const { ctx } = renderer;
  const r = renderer.pitchRect;
  const s = renderer.scale();
  // Mown stripes.
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
    ctx.fillRect(r.x + (i * r.width) / 8, r.y, r.width / 8, r.height);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(r.x, r.y, r.width, r.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(r.x + r.width / 2, r.y);
  ctx.lineTo(r.x + r.width / 2, r.y + r.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(r.x + r.width / 2, r.y + r.height / 2, PITCH.centreRadius * s, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(r.x + r.width / 2, r.y + r.height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and spots on both ends.
  for (const side of [0, 1]) {
    const boxW = PITCH.boxDepth * s;
    const boxH = PITCH.boxWidth * s;
    const bx = side === 0 ? r.x : r.x + r.width - boxW;
    const by = r.y + (r.height - boxH) / 2;
    ctx.strokeRect(bx, by, boxW, boxH);
    const spotX = side === 0 ? r.x + PITCH.spotDistance * s : r.x + r.width - PITCH.spotDistance * s;
    ctx.beginPath();
    ctx.arc(spotX, r.y + r.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs: quarter circles tucked into each corner of the pitch.
  const corners = [
    { x: r.x, y: r.y, start: 0, end: Math.PI / 2 },
    { x: r.x + r.width, y: r.y, start: Math.PI / 2, end: Math.PI },
    { x: r.x + r.width, y: r.y + r.height, start: Math.PI, end: Math.PI * 1.5 },
    { x: r.x, y: r.y + r.height, start: Math.PI * 1.5, end: Math.PI * 2 },
  ];
  for (const corner of corners) {
    ctx.beginPath();
    ctx.arc(corner.x, corner.y, 18, corner.start, corner.end);
    ctx.stroke();
  }
}

function drawGoals(renderer) {
  const { ctx } = renderer;
  const r = renderer.pitchRect;
  const s = renderer.scale();
  const goalH = PITCH.goalWidth * s;
  const goalD = PITCH.goalDepth * s;
  const cy = r.y + r.height / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? r.x - goalD : r.x + r.width;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, cy - goalH / 2, goalD, goalH);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(gx, cy - goalH / 2, goalD, goalH);
    // Netting.
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx + (goalD * i) / 4, cy - goalH / 2);
      ctx.lineTo(gx + (goalD * i) / 4, cy + goalH / 2);
      ctx.stroke();
    }
  }
}

function drawPlayer(renderer, player, isControlled, time) {
  const { ctx } = renderer;
  const s = renderer.scale();
  const pos = renderer.toScreen(player.x, player.y);
  const team = TEAMS[player.team];
  const shirt = player.role === 'keeper' ? team.keeperShirt : team.shirt;
  const radius = 13;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(pos.x + 3, pos.y + 9, radius, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring, pulsing gently.
  if (isControlled) {
    const pulse = 3 + Math.sin(time * 5) * 1.5;
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius + 7 + pulse, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body.
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), pos.x, pos.y + 0.5);
  // Stamina bar under the controlled player.
  if (isControlled) {
    const w = 40;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(pos.x - w / 2, pos.y + radius + 8, w, 6);
    ctx.fillStyle = player.stamina > 30 ? '#69db7c' : '#ffa94d';
    ctx.fillRect(pos.x - w / 2, pos.y + radius + 8, (w * player.stamina) / 100, 6);
  }
}

function drawBall(renderer, ball) {
  const { ctx } = renderer;
  const s = renderer.scale();
  const pos = renderer.toScreen(ball.x, ball.y);
  const lift = ball.z * s * 0.9;
  // Shadow stays on the grass, shrinking as the ball rises.
  const shadowScale = Math.max(0.4, 1 - ball.z * 0.09);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y + 6, 9 * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself, lifted off the grass on a shot.
  const radius = 9 + ball.z * 0.35;
  ctx.fillStyle = '#f8f9fa';
  ctx.beginPath();
  ctx.arc(pos.x, pos.y - lift, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#343a40';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#343a40';
  ctx.beginPath();
  ctx.arc(pos.x - 2, pos.y - lift - 1, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(pos.x + 3.5, pos.y - lift + 2.5, 2, 0, Math.PI * 2);
  ctx.fill();
}

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

function drawScoreboard(renderer, match) {
  const { ctx } = renderer;
  const red = TEAMS.red;
  const blue = TEAMS.blue;
  const boardW = 560;
  const boardX = (VIEW.width - boardW) / 2;
  ctx.fillStyle = '#0a0e1c';
  roundRect(ctx, boardX, 14, boardW, 62, 12);
  ctx.fill();
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = red.shirt;
  ctx.fillText(red.name, boardX + 110, 45);
  ctx.fillStyle = blue.shirt;
  ctx.fillText(blue.name, boardX + boardW - 110, 45);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`${match.score.red}  -  ${match.score.blue}`, boardX + boardW / 2, 44);
  // Small clock strip under the score, so the time reads at a glance.
  ctx.fillStyle = '#0a0e1c';
  roundRect(ctx, boardX + boardW / 2 - 52, 76, 104, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(formatClock(match.clock), boardX + boardW / 2, 89);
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

function drawBanner(renderer, text, subtext, color) {
  const { ctx } = renderer;
  ctx.fillStyle = 'rgba(10,14,28,0.82)';
  ctx.fillRect(0, 300, VIEW.width, 120);
  ctx.fillStyle = color;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW.width / 2, 345);
  if (subtext) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText(subtext, VIEW.width / 2, 392);
  }
}

function drawTitle(renderer, time) {
  const { ctx } = renderer;
  ctx.fillStyle = 'rgba(8,12,26,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd43b';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('POCKET FIVE', VIEW.width / 2, 240);
  ctx.fillStyle = '#ffffff';
  ctx.font = '30px system-ui, sans-serif';
  ctx.fillText('5-a-side street soccer', VIEW.width / 2, 300);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#ced4da';
  ctx.fillText('Harbor Reds  vs  Cobalt Blues  ·  2-minute match', VIEW.width / 2, 348);
  const blink = Math.sin(time * 3) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to kick off', VIEW.width / 2, 440);
  }
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#adb5bd';
  ctx.fillText('Move: WASD / arrows   ·   Shoot: Space   ·   Pass: X or click   ·   Sprint: Shift', VIEW.width / 2, 500);
  ctx.fillText('Control switches to the Red nearest the ball. First to the most goals wins.', VIEW.width / 2, 530);
}

function drawFullTime(renderer, match) {
  const { ctx } = renderer;
  const red = match.score.red;
  const blue = match.score.blue;
  const result = red > blue
    ? 'Harbor Reds win!'
    : blue > red
      ? 'Cobalt Blues win!'
      : 'A hard-fought draw!';
  drawBanner(renderer, 'FULL TIME', result, '#ffd43b');
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Harbor Reds ${red}  -  ${blue} Cobalt Blues`, VIEW.width / 2, 470);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#ced4da';
  ctx.fillText(
    `Shots ${match.shots.red} - ${match.shots.blue}   ·   Passes ${match.passes.red} - ${match.passes.blue}   ·   Press R to play again`,
    VIEW.width / 2,
    512,
  );
}

function drawHint(renderer, text) {
  const { ctx } = renderer;
  ctx.font = '16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(text, 16, VIEW.height - 16);
}

/** Draw one frame of the match. `ui` carries the screen state. */
export function renderFrame(renderer, match, crowd, ui) {
  const { ctx } = renderer;
  ctx.fillStyle = '#0b1020';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawStands(renderer, crowd);
  drawPitch(renderer);
  drawGoals(renderer);
  // Players, keepers last so they draw over the line.
  const outfield = match.players.filter((p) => p.role !== 'keeper');
  const keepers = match.players.filter((p) => p.role === 'keeper');
  for (const player of outfield) {
    drawPlayer(renderer, player, player === ui.controlled, ui.time);
  }
  for (const player of keepers) {
    drawPlayer(renderer, player, false, ui.time);
  }
  drawBall(renderer, match.ball);
  drawScoreboard(renderer, match);
  if (match.phase === 'goal') {
    const scorer = TEAMS[match.lastGoal];
    drawBanner(renderer, 'GOAL!', `${scorer.name} score — ${match.score.red} : ${match.score.blue}`, scorer.shirt);
  }
  if (ui.screen === 'title') drawTitle(renderer, ui.time);
  if (match.phase === 'fulltime') drawFullTime(renderer, match);
  if (ui.screen === 'play' && match.phase === 'play') {
    drawHint(renderer, 'WASD move · Space shoot · X pass · Shift sprint · P pause · M mute');
  }
  if (ui.screen === 'paused') {
    drawBanner(renderer, 'PAUSED', 'Press P to resume', '#ffffff');
  }
}
