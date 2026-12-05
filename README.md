# Starward Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Alutmoon/starward-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Alutmoon/starward-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Starward Survey** — an original space exploration game built for the
[make.fun bounty "Make the best space exploration game"](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
($175, 50 places paid, entries close Mon Dec 7 2026 12:00 UTC).

## The game

You are the pilot of a survey ship dropped at the edge of an uncharted star
system, Helios Prime. Chart **6 planets** and catalogue **4 anomalies** —
a derelict generation ship, a comet, a nebula, and a black hole — before your
fuel or your hull runs out.

- **Fly with inertia.** WASD / arrow keys thrust, Space brakes, or click
  anywhere to set an autopilot waypoint and let the ship fly itself there.
- **Scan to discover.** Fly close to a planet or anomaly and press **E**.
  Every survey writes itself into the survey log and pays out data, fuel
  siphoned from the world, and alloy.
- **Fuel is the clock.** Thrust burns fuel, and even idling sips it. Recover
  drifting fuel pods, and survey planets to siphon more.
- **Mine the belt.** Asteroids carry alloy (press **E** near one). Spend
  alloy to patch your hull at any surveyed planet (**Q**).
- **Hazards.** Solar flares sweep the system on a schedule, the star's heat
  cooks you up close, asteroid strikes dent the hull, and the black hole
  **The Maw** pulls — do not get close.
- **Deep scan.** After 3 discoveries, anomalies appear on the star chart.
- **Win / lose.** Chart all 10 sites to complete the survey. Run out of fuel
  and you drift silent; lose your hull and the ship is lost.

## Screens

- Title / launch screen
- Live exploration with full HUD (fuel, hull, alloy, data, score, objective,
  survey log, star-chart minimap)
- Discovery moment (banner + log entry as a site is charted)
- Mission complete / mission lost with final score and the full find list

## Play it

```sh
node serve.ts        # serves game/ on http://localhost:8902
```

Open the URL in a desktop browser. No network requests, no build step —
`game/` is plain static files (`index.html` + ES modules under `game/src/`).

## Controls

| Key | Action |
| --- | --- |
| W A S D / arrows | Thrust |
| Mouse click | Set autopilot waypoint |
| E | Scan a nearby planet/anomaly, or harvest a nearby asteroid |
| Q | Repair hull at a surveyed planet (10 alloy → +25 hull) |
| Space | Brake |
| P | Pause / resume |
| M | Mute |
| R | Restart |
| Enter | Launch / fly again |

## Layout

- `main.ts` — entry program (Node 22): copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` via the vendored make.fun library.
- `game/` — the playable game, static files only.
- `game/src/` — `config.js` (tuning), `random.js` (seeded RNG),
  `world.js` (simulation), `render.js` (canvas drawing + HUD),
  `input.js`, `audio.js` (WebAudio synth, no audio files),
  `shots.js` (deterministic screenshot scenes), `main.js` (phase machine).
- `screenshots/` — 4 real renders of the game's own code (1280×720 JPEG).
- `vendor/makefun-game.ts` — copied from the kit unchanged.
- `serve.ts` — tiny static server for local play-testing.

## License

MIT — see [LICENSE](LICENSE).
