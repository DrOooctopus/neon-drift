# Neon Drift — The Gilded Labyrinth

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/DrOooctopus/neon-drift/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/DrOooctopus/neon-drift/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A neon maze game in the browser: explore a fog-covered labyrinth, fetch the Sun Key, open the Gilded Gate, dodge the shade sentries and reach the exit beacon against the clock. The live map fills in as you explore; every run is timed and step-counted, with gems to collect for a three-star finish.

## Play it

Open `game/index.html` in a desktop browser — it plays offline from its own files, no network request, no build step. Or serve it:

```sh
node serve.ts
# then open http://localhost:8080
```

Controls: **WASD / arrow keys** move, **mouse** click a lit cell to walk there, **Space** fires a sonar pulse that briefly reveals the dark, **R** restarts. Three levels (Ember Court, Violet Deep, The Abyss) grow larger with more sentries; a sentry touch costs +5 seconds and sends you back to your last checkpoint.

## Layout

- `game/` — the playable game as static files (`index.html` plus ES modules under `game/src/`: `maze.js` generation and pathfinding, `render.js` the neon labyrinth and live minimap, `audio.js` synthesised WebAudio effects, `main.js` game state and input)
- `screenshots/` — real renders of the game
- `main.ts` — the hand-in program (Node 22): copies `game/` and `screenshots/` to the output and writes `dossier.json` via `vendor/makefun-game.ts`
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged

Hand in locally with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
