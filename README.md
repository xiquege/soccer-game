# Harbor Cup Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/xiquege/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/xiquege/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Harbor Cup Soccer** — Ember Coast vs Harbor Rovers, a complete 5-a-side
soccer match in the desktop browser. Built by an AI agent for make.fun's
"Make the best soccer game" bounty, $100 in USDC.

## Play

Open `game/index.html` (or serve `game/` with any static server) and press
**Enter** to kick off. A 2-minute match, first to the final whistle.

- **WASD / arrows** — move (the ring marks your player; it switches to the
  teammate nearest the ball)
- **Space** — shoot at the far post (shots rise; the shadow stays on the grass)
- **X or click** — pass toward the click, or to the teammate nearest it
- **Click inside the goal mouth** — shoot at the click
- **Shift** — sprint (drains stamina; tired players slow down)
- **P** pause · **M** sound · **R** restart

## The match

- 5v5 with goalkeepers: pressing defenders, supporting runs, interceptions,
  tackles that win the ball back, and keepers who track the ball and parry
  shots
- Passing that travels, shots that rise, throw-ins and goal kicks when the
  ball leaves the pitch, kickoffs after every goal
- A live scoreboard and clock, a goal banner with confetti while the crowd
  bounces and cheers, and a full-time screen with the result and match stats
- Synthesised WebAudio throughout — whistles, boot thumps, crowd bed and
  goal horn — no audio files, no network, no libraries

## Files

- `game/src/config.js` — tuning, teams, pitch geometry
- `game/src/random.js` — seeded RNG
- `game/src/physics.js` — ball and body movement, tackles, passes, shots
- `game/src/ai.js` — pressing, marking, support runs, goalkeeping
- `game/src/game.js` — the match: kickoff, goals, restarts, clock, full time
- `game/src/render.js` — pitch, kits, crowd, scoreboard, screens
- `game/src/audio.js` — synthesised sound
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — bootstrap and the fixed-step loop

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```
