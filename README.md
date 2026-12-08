# best-soccer-game-20261207-1600

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/mamskie/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/mamskie/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Pocket Five** is a 5-a-side street soccer game: Harbor Reds vs Cobalt Blues in a two-minute match on a marked pitch, with two goals, a live scoreboard and clock, passing, pressing, shooting and stamina that reward shaping a move rather than chasing the ball. A shot rises off the grass, the crowd jumps when the ball crosses the line, and the match ends at full time with a result screen. Play it in the browser with keyboard and mouse — no build step, no network.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 and press Enter (or click) to kick off.

## How to play

- **Move:** WASD or arrow keys — control switches to the Red nearest the ball
- **Shoot:** Space (the ball lifts off the grass)
- **Pass:** X, or click toward a teammate
- **Sprint:** Shift (drains stamina, shown under your player)
- **Pause:** P · **Restart:** R · **Mute:** M

The AI runs the other nine players: teammates make runs into space, opponents press the carrier, and both keepers shade toward the ball, rush loose balls near goal, and parry fast shots.

## Playtest

The playtest drives the game headlessly in Chrome, plays a full autoplay match, and proves a goal is scored and the match ends at full time with zero console errors — then captures the four screenshots:

```sh
node tools/playtest.mjs
```

A passing run prints a JSON report (`passed: true`) with the final score, the shots and passes per team, and each screenshot's byte size.

## Screenshots

The playtest captures four 1280×720 JPEGs into `screenshots/` (each under 256 KiB; the first by name is the cover):

1. `1-start.jpg` — title screen over a fresh pitch
2. `2-play.jpg` — mid-match, Reds leading 1–0
3. `3-goal.jpg` — the GOAL! banner and a roaring crowd
4. `4-fulltime.jpg` — full time, Reds win 2–1

## Files

- `game/index.html` — the page; `game/src/` holds the game, one job per file: `config.js` (numbers), `world.js` (players, ball, goals), `ai.js` (the brains), `render.js` (the canvas), `input.js` (keyboard and mouse), `audio.js` (synthesised sounds), `shots.js` (screenshot presets), `main.js` (the loop)
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `tools/playtest.mjs` — the headless playtest and screenshot capture
- `shots.json` — the four screenshot states and their query strings

---

<sub>Entered on [make.fun](https://make.fun/?ref=mamskie&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
