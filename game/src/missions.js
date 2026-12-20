// missions.js — three golden-hour sorties over the Amber Valley. Each ring is
// a gate the pilot threads in order; centre hits and a greased landing pay best.

import { terrainHeight } from './world-terrain.js';

// Ring helper: altitude is metres above the terrain beneath the gate.
function ring(x, z, agl, radius = 46) {
  return { x, z, y: terrainHeight(x, z) + agl, radius, passed: false, centre: 0 };
}

export const COURSES = [
  {
    id: 'valley-rings', name: 'Valley Rings', par: 210, fuel: 100,
    brief: 'A gentle circuit: climb east, swing over the town, home along the river.',
    rings: () => [
      ring(1050, -60, 150), ring(1750, -520, 210), ring(1900, -1250, 260),
      ring(1250, -1650, 300), ring(420, -1500, 280), ring(-420, -1250, 240),
      ring(-1180, -820, 200), ring(-1520, -180, 170), ring(-1280, 520, 190),
      ring(-560, 900, 220), ring(320, 820, 200), ring(900, 380, 160),
    ],
  },
  {
    id: 'river-slalom', name: 'River Slalom', par: 240, fuel: 92,
    brief: 'Low gates hugging the river bends, then a climb over the spire.',
    rings: () => [
      ring(900, 240, 120), ring(240, 760, 110), ring(-520, 980, 100),
      ring(-1150, 700, 95), ring(-1420, 60, 90), ring(-1250, -620, 95),
      ring(-820, -1150, 120), ring(-80, -1380, 150), ring(720, -1300, 180),
      ring(1150, -950, 230), ring(1700, -620, 210), ring(1850, 120, 180),
      ring(1400, 720, 150), ring(760, 640, 130),
    ],
  },
  {
    id: 'dusk-mail', name: 'Dusk Mail Run', par: 270, fuel: 74,
    brief: 'Sixteen gates, a tight tank, and the light going fast. Fly tidy.',
    rings: () => [
      ring(1000, -320, 160), ring(1680, -900, 240), ring(2050, -1700, 320),
      ring(1400, -2200, 360), ring(500, -2050, 330), ring(-450, -1900, 300),
      ring(-1350, -1400, 260), ring(-1900, -600, 220), ring(-2050, 350, 200),
      ring(-1600, 1150, 210), ring(-780, 1180, 190), ring(-60, 1450, 230),
      ring(760, 1250, 250), ring(1500, 820, 220), ring(1750, 60, 190),
      ring(1150, 300, 150),
    ],
  },
];

// Score one threaded ring: base + centre bonus + speed bonus.
export function scoreRing(offsetRatio, speedKmh) {
  const centreBonus = Math.round(500 * Math.max(0, 1 - offsetRatio));
  const speedBonus = Math.round(Math.max(0, speedKmh - 150) * 1.2);
  return { base: 600, centreBonus, speedBonus, total: 600 + centreBonus + speedBonus };
}

// Landing grade from touchdown sink, speed and centreline offset.
export function gradeLanding(sinkMs, speedKmh, offsetM) {
  if (sinkMs > 6.5 || speedKmh > 175) return { label: 'HEAVY ARRIVAL', points: 150 };
  if (sinkMs < 1.6 && offsetM < 9) return { label: 'GREASED IT', points: 1500 };
  if (sinkMs < 3.2 && offsetM < 16) return { label: 'SMOOTH TOUCHDOWN', points: 950 };
  return { label: 'DOWN SAFELY', points: 500 };
}

export function medalFor(score, ringsDone, ringsTotal) {
  if (ringsDone < ringsTotal) return '—';
  if (score >= 15000) return 'GOLD WINGS';
  if (score >= 11500) return 'SILVER WINGS';
  if (score >= 8000) return 'BRONZE WINGS';
  return 'CLUB PILOT';
}
