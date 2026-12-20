# Amberline — Golden Hour Flight

[![make.fun competition](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/jhw1106/amberline-flight-1220/rank.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/jhw1106/amberline-flight-1220/reward.svg)](https://make.fun/c/best-flight-game-20261220-1200)

A golden-hour ring-run flight game over the Amber Valley: patchwork fields, a
winding river, a dusk-lit town with a church spire, and runway 09 waiting at
the end of every sortie. Built for the [make.fun](https://make.fun)
best-flight-game bounty — plain static files, no build step, no network.

![Cover](screenshots/1-cover.jpg)

## Fly it

Serve `game/` with any static server (or `node serve.ts`) and open it in a
desktop browser. Pick one of three sorties — **Valley Rings** (12 gates),
**River Slalom** (14 low gates) or the tight-fuel **Dusk Mail Run** (16) —
then take off from runway 09, thread every glowing ring in order, and bring
her home for the touchdown bonus.

| Control | Action |
| --- | --- |
| W / S or ↑ / ↓ | pitch |
| A / D or ← / → | bank |
| Shift / Ctrl | throttle up / down |
| G | landing gear |
| C | chase / cockpit / orbit camera |
| Space | brake / airbrake |
| Mouse drag | look around (double-click recentres) |
| P / R / M | pause / restart / mute |

Mind the stall horn at low speed, watch fuel on the mail run, and grease the
landing: centre hits, speed through the rings, a smooth touchdown and beating
par all pay. Best scores per course are kept in `localStorage`.

## How it's built

Vanilla JavaScript + Canvas 2D software 3D, split into single-job modules
under `game/src/`: terrain heightfield and field palette, seeded town/farms/
trees, an arcade-but-honest flight model (energy, stall break, gear drag,
fuel, damage), sky/sun/clouds, terrain mesh with runway lighting, buildings
with lit dusk windows, the chase aircraft and cockpit gauges, a glass HUD
with compass/speed/altitude tapes and minimap, procedural WebAudio engine,
wind, stall horn and chimes. `main.ts` hands the game in with the vendored
make.fun dossier library.

MIT licensed. Original code, art, names and sounds throughout.
