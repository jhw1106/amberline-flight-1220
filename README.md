# Amberline — 6,912 sorties · 12 mission kinds · 6 aircraft · 84 part swaps · 42 faults · 24 achievements

[![make.fun competition](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/jhw1106/amberline-flight-1220/rank.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/jhw1106/amberline-flight-1220/reward.svg)](https://make.fun/c/best-flight-game-20261220-1200)

A full aero-club flight game over the Amber Valley: patchwork fields, a
winding river, a dusk-lit town with a church spire, a lake, and runway 09
waiting at the end of every sortie. Built for the
[make.fun](https://make.fun) best-flight-game bounty — plain static files,
no build step, no network.

![Cover](screenshots/1-cover.jpg)
![The hangar board](screenshots/2-hangar.jpg)

## 6,912 sorties on one hangar board

Every sortie is one cell of **12 mission kinds × 6 aircraft × 8 weathers ×
4 times of day × 3 difficulties = 6,912 sorties**, and every axis really
flies:

- **6 aircraft** — AM-09 Kestrel trainer, AV-2 Sparrowhawk aerobatic
  biplane, AV-3 Heron floatplane (lands on the lake), AV-4 Comet twin
  tourer, AV-5 Albatross motor glider, AV-6 Falcon 428 km/h racer. Each has
  its own livery, planform, engine, stall speed, agility, tank and burn.
- **12 mission kinds** — Valley Rings circuit, River Slalom, Dusk Mail Run,
  Crop Duster (hold **X** to spray low passes), Photo Recon (centre hits pay
  double), Rescue Drop (slow white drop zones), Aerobatic Box, Canyon Dive,
  Figure-Eight, Spiral Climb, 24-ring Endurance Trophy, and Mayday! with
  guaranteed gremlins. 174 rings across the twelve kinds, colour-coded gold /
  green-low / blue-high / red-tight / white-drop-zone.
- **8 weathers** — Calm, Valley Breeze, Crosswind 18kt, Gust Front, Rain
  Squall, Valley Fog, Thunderhead (rain, lightning, turbulence), Thermal
  Day (free lift over sun-baked fields). Wind really drifts the aeroplane.
- **4 times of day** — Dawn Patrol, Midday, Golden Hour, Night Mail (stars,
  moon, lit windows, runway edge lights). Sun position drives sky, shading
  and haze.
- **3 difficulties** — Club / Pro / Ace: ring size, fault odds and score
  multiplier (up to ×3.60 stacked with weather and night).
- **84 part swaps** — 6 hangar slots (engine, propeller, wing kit, fuel
  system, landing gear, avionics) × 14 named parts each, every one trading
  power / drag / stall / tank / burn / agility on the build sheet.
- **42 faults** — magneto drops, carb icing, fuel leaks, gear motor failure,
  pitot icing, trim runaways and 36 more, each with a real mechanical effect
  and a checklist: hold **F** to fix what can be fixed, nurse the rest home.
- **24 achievements** — from First Gold to Ace of the Valley, kept across
  sorties, plus per-mission club bests in `localStorage`.

## Fly it

Serve `game/` with any static server (or `node serve.ts`) and open it in a
desktop browser. Dress your sortie on the hangar board, then take off from
runway 09, thread every glowing ring in order, and bring her home for the
touchdown bonus.

| Control | Action |
| --- | --- |
| W / S or ↑ / ↓ | pitch |
| A / D or ← / → | bank |
| Shift / Ctrl | throttle up / down |
| G | landing gear |
| C | chase / cockpit / orbit camera |
| F (hold) | run the fault checklist |
| X (hold) | crop spray / drop |
| Space | brake / airbrake |
| Mouse drag | look around (double-click recentres) |
| P / R / M | pause / restart / mute |

Mind the stall horn at low speed, watch fuel on the mail run, and grease the
landing: centre hits, speed through the rings, a smooth touchdown, beating
par and nursing a fault home all pay — multiplied by weather, darkness and
difficulty.

## How it's built

Vanilla JavaScript + Canvas 2D software 3D, split into single-job modules
under `game/src/`: the fleet table and hangar parts catalogue, environment
(times/weathers/difficulties), twelve mission generators, the 42-fault
checklist system, achievements, terrain heightfield with rotated irregular
fields, seeded town/farms/trees, an arcade-but-honest flight model (energy,
stall break, gear drag, fuel, wind, gusts, thermals, damage), sky with sun
and moon, three cloud families, rain and lightning, terrain mesh with runway
lighting, buildings with lit windows, six chase-view aircraft and cockpit
gauges, a glass HUD with compass/speed/altitude tapes, minimap, fault banner
and trophy toasts, procedural WebAudio engine, wind, stall horn, alarms and
chimes. `main.ts` hands the game in with the vendored make.fun dossier
library.

MIT licensed. Original code, art, names and sounds throughout.
