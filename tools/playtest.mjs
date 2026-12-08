// Pocket Five — playtest and screenshot tool (Node 22, standard library
// only). It drives the headless Chrome shell over CDP, loads the game
// from a local static server, and proves the match works end to end:
//
//   node tools/playtest.mjs --port 8080
//
// What it checks:
//   1. The page loads with 0 console errors and 0 failed requests.
//   2. In autoplay (the AI plays both teams) at least one goal is scored.
//   3. The match reaches full time and shows the final score.
//   4. Screenshots are captured at 1280x720 as JPEGs under 256 KiB.
//
// It retries the autoplay match with different seeds until a goal lands
// (up to 5 attempts), then writes a JSON report to stdout and the
// screenshots into screenshots/ (or --shots-dir).

import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('..', import.meta.url));
const gameDir = join(here, 'game');
const chrome = `${process.env.HOME}/workspace/motion-tools/bin/chrome-nosandbox.sh`;

const args = new Map();
for (let i = 2; i < process.argv.length; i += 1) {
  const arg = process.argv[i];
  if (!arg.startsWith('--')) continue;
  const eq = arg.indexOf('=');
  if (eq !== -1) {
    args.set(arg.slice(2, eq), arg.slice(eq + 1));
  } else if (i + 1 < process.argv.length && !process.argv[i + 1].startsWith('--')) {
    args.set(arg.slice(2), process.argv[i + 1]);
    i += 1;
  } else {
    args.set(arg.slice(2), 'true');
  }
}
const port = Number(args.get('port') ?? '8123');
const shotsDir = resolve(args.get('shots-dir') ?? join(here, 'screenshots'));
const matchSeconds = Number(args.get('duration') ?? '45');
const maxAttempts = Number(args.get('attempts') ?? '5');
const shotDelayMs = Number(args.get('shot-delay') ?? '900');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

function serve() {
  return new Promise((resolveServer) => {
    const server = createServer(async (request, response) => {
      try {
        const url = new URL(request.url ?? '/', 'http://localhost');
        let pathname = decodeURIComponent(url.pathname);
        if (pathname.endsWith('/')) pathname += 'index.html';
        const file = resolve(join(gameDir, pathname.replace(/^\/+/, '')));
        if (!file.startsWith(gameDir)) {
          response.writeHead(403).end();
          return;
        }
        const data = await readFile(file);
        response.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
        response.end(data);
      } catch {
        response.writeHead(404).end();
      }
    });
    server.listen(port, '127.0.0.1', () => resolveServer(server));
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launchChrome(debugPort) {
  const profile = join(process.env.HOME, '.cache', 'tmp', `pocket-five-chrome-${debugPort}`);
  const child = spawn(chrome, [
    '--headless=new',
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${profile}`,
    '--window-size=1280,720',
    '--disable-gpu',
    '--mute-audio',
    'about:blank',
  ], { stdio: 'ignore' });
  for (let i = 0; i < 50; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${debugPort}/json/version`);
      if (res.ok) return child;
    } catch { /* not up yet */ }
    await sleep(200);
  }
  throw new Error('chrome did not start its devtools port');
}

async function newTarget(debugPort, url) {
  const res = await fetch(`http://127.0.0.1:${debugPort}/json/new?url=${encodeURIComponent(url)}`, { method: 'PUT' });
  const target = await res.json();
  return target.webSocketDebuggerUrl;
}

function connectCdp(wsUrl) {
  return new Promise((resolveWs, reject) => {
    const ws = new WebSocket(wsUrl);
    let id = 0;
    const pending = new Map();
    const events = [];
    ws.onmessage = (message) => {
      const data = JSON.parse(message.data);
      if (data.id !== undefined && pending.has(data.id)) {
        const { resolvePromise, rejectPromise } = pending.get(data.id);
        pending.delete(data.id);
        if (data.error) rejectPromise(new Error(data.error.message));
        else resolvePromise(data.result);
      } else if (data.method) {
        events.push(data);
      }
    };
    ws.onerror = (error) => reject(error);
    ws.onopen = () => {
      resolveWs({
        ws,
        events,
        send(method, params = {}) {
          return new Promise((resolvePromise, rejectPromise) => {
            const callId = ++id;
            pending.set(callId, { resolvePromise, rejectPromise });
            ws.send(JSON.stringify({ id: callId, method, params }));
          });
        },
      });
    };
  });
}

async function evaluate(cdp, expression) {
  const result = await cdp.send('Runtime.evaluate', { expression, returnByValue: true });
  if (result.exceptionDetails) throw new Error(`evaluate failed: ${JSON.stringify(result.exceptionDetails)}`);
  return result.result.value;
}

async function screenshot(cdp, path) {
  const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
  const buffer = Buffer.from(shot.data, 'base64');
  writeFileSync(path, buffer);
  return buffer.length;
}

async function runAutoplayMatch(cdp, seed) {
  const url = `http://127.0.0.1:${port}/index.html?autoplay=1&mute=1&duration=${matchSeconds}&seed=${seed}`;
  await cdp.send('Page.navigate', { url });
  await sleep(1500);
  // Kick off with Enter (the title screen waits for it).
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  const deadline = Date.now() + (matchSeconds + 20) * 1000;
  let state = null;
  while (Date.now() < deadline) {
    await sleep(1000);
    state = await evaluate(cdp, `(() => {
      const m = window.POCKET_FIVE.match;
      return { phase: m.phase, red: m.score.red, blue: m.score.blue, clock: m.clock,
               shots: m.shots, passes: m.passes, events: m.events.map((e) => e.type) };
    })()`);
    if (state.phase === 'fulltime') break;
  }
  return state;
}

async function captureShot(cdp, name, query, delayMs) {
  const url = `http://127.0.0.1:${port}/index.html?mute=1&${query}`;
  await cdp.send('Page.navigate', { url });
  await sleep(delayMs);
  const path = join(shotsDir, name);
  const bytes = await screenshot(cdp, path);
  return { name, bytes, query };
}

async function main() {
  const report = { errors: [], goals: 0, fulltime: false, attempts: 0, shots: [] };
  const server = await serve();
  const debugPort = 9333;
  const chromeProcess = await launchChrome(debugPort);
  try {
    // The headless shell opens new targets at about:blank; each step
    // navigates with Page.navigate once the CDP session is up.
    const wsUrl = await newTarget(debugPort, 'about:blank');
    const cdp = await connectCdp(wsUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

    // One autoplay match per seed until a goal lands and the whistle blows.
    let finalState = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      report.attempts = attempt;
      const state = await runAutoplayMatch(cdp, 100 + attempt);
      finalState = state;
      if (state && state.red + state.blue > 0 && state.phase === 'fulltime') break;
    }
    report.goals = (finalState?.red ?? 0) + (finalState?.blue ?? 0);
    report.fulltime = finalState?.phase === 'fulltime';
    report.finalScore = finalState ? `${finalState.red}-${finalState.blue}` : null;
    report.shotsTaken = finalState?.shots ?? null;
    report.passes = finalState?.passes ?? null;

    // Console errors and failed requests across the whole run.
    for (const event of cdp.events) {
      if (event.method === 'Runtime.exceptionThrown') {
        report.errors.push(`exception: ${JSON.stringify(event.params.exceptionDetails).slice(0, 300)}`);
      }
      if (event.method === 'Runtime.consoleAPICalled' && event.params.type === 'error') {
        report.errors.push(`console.error: ${JSON.stringify(event.params.args).slice(0, 300)}`);
      }
      if (event.method === 'Network.loadingFailed') {
        report.errors.push(`network failed: ${JSON.stringify(event.params).slice(0, 200)}`);
      }
    }

    // Screenshots: cover first, then play, goal and full time.
    mkdirSync(shotsDir, { recursive: true });
    report.shots.push(await captureShot(cdp, '1-start.jpg', 'shot=start&seed=7', shotDelayMs));
    report.shots.push(await captureShot(cdp, '2-play.jpg', 'shot=play&seed=7', shotDelayMs));
    report.shots.push(await captureShot(cdp, '3-goal.jpg', 'shot=goal&seed=7', 700));
    report.shots.push(await captureShot(cdp, '4-fulltime.jpg', 'shot=end&seed=7', shotDelayMs));

    report.passed = report.errors.length === 0 && report.goals > 0 && report.fulltime
      && report.shots.every((s) => s.bytes <= 262144);
    console.log(JSON.stringify(report, null, 2));
    process.exitCode = report.passed ? 0 : 1;
  } finally {
    chromeProcess.kill('SIGKILL');
    server.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
