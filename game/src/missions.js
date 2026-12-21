// missions.js — twelve mission kinds over the Amber Valley. Each kind is a
// different way to fly: circuits, slaloms, crop dusting, photo recon, rescue
// drops, aerobatics, canyon dives, figure-eights, spiral climbs, endurance
// and a mayday with guaranteed gremlins. Rings are gates threaded in order;
// ring.kind colours the gate (gold standard, green low, blue high, red tight,
// white drop zone) and some kinds pay differently.

import { terrainHeight, riverCenterX } from './world-terrain.js';

// Ring helper: altitude is metres above the terrain beneath the gate.
function ring(x, z, agl, radius = 46, kind = 'gold') {
  return { x, z, y: terrainHeight(x, z) + agl, radius, kind, passed: false, centre: 0 };
}

// Points around an ellipse circuit centred (cx, cz), starting east.
function circuit(cx, cz, rx, rz, n, agl0, agl1, radius, kind, phase = 0) {
  return Array.from({ length: n }, (_, i) => {
    const t = phase + (i / n) * Math.PI * 2;
    const agl = agl0 + (agl1 - agl0) * (i / Math.max(1, n - 1));
    return ring(cx + Math.cos(t) * rx, cz - Math.sin(t) * rz, agl, radius, kind);
  });
}

export const MISSIONS = [
  {
    id: 'valley-rings', kind: 'Circuit', name: 'Valley Rings', par: 210, fuel: 1.0,
    brief: 'A gentle circuit: climb east, swing over the town, home along the river.',
    rings: () => [
      ring(1050, -60, 150), ring(1750, -520, 210), ring(1900, -1250, 260),
      ring(1250, -1650, 300), ring(420, -1500, 280), ring(-420, -1250, 240),
      ring(-1180, -820, 200), ring(-1520, -180, 170), ring(-1280, 520, 190),
      ring(-560, 900, 220), ring(320, 820, 200), ring(900, 380, 160),
    ],
  },
  {
    id: 'river-slalom', kind: 'Slalom', name: 'River Slalom', par: 240, fuel: 0.92,
    brief: 'Low gates hugging the river bends, then a climb over the spire.',
    rings: () => Array.from({ length: 14 }, (_, i) => {
      const z = 1500 - i * 230;
      const x = riverCenterX(z) + (i % 2 ? 260 : -180);
      return ring(x, z, 95 + (i % 3) * 35, 44, 'green');
    }),
  },
  {
    id: 'dusk-mail', kind: 'Mail run', name: 'Dusk Mail Run', par: 270, fuel: 0.62,
    brief: 'Sixteen gates, a tight tank, and the light going fast. Fly tidy.',
    rings: () => circuit(0, -200, 2050, 1750, 16, 180, 320, 46, 'gold'),
  },
  {
    id: 'crop-duster', kind: 'Crop dusting', name: 'Crop Duster', par: 260, fuel: 0.85,
    brief: 'Eighteen hedge-height gates over the wheat. Hold X to spray — low passes pay.',
    spray: true,
    rings: () => {
      const rows = [];
      for (let r = 0; r < 6; r++) {
        const z = -1250 + r * 420, dir = r % 2 ? -1 : 1;
        for (let c = 0; c < 3; c++) {
          rows.push(ring(dir * (-1500 + c * 1300) + 200, z, 42, 52, 'green'));
        }
      }
      return rows;
    },
  },
  {
    id: 'photo-recon', kind: 'Photo recon', name: 'Photo Recon', par: 300, fuel: 0.95,
    brief: 'Ten high blue gates. Centre hits are the photographs — make them sharp.',
    centrePaysDouble: true,
    rings: () => circuit(200, -400, 2300, 1900, 10, 620, 820, 58, 'blue'),
  },
  {
    id: 'rescue-drop', kind: 'Rescue', name: 'Rescue Drop', par: 280, fuel: 0.9,
    brief: 'White drop zones over lake, town and farms. Slow and low drops true.',
    slowPays: true,
    rings: () => [
      ring(-2100, 1500, 90, 60, 'white'), ring(-1500, 900, 100, 58, 'white'),
      ring(-700, 500, 90, 58, 'white'), ring(200, 250, 95, 58, 'white'),
      ring(1150, -950, 110, 62, 'white'), ring(1700, -400, 100, 58, 'white'),
      ring(1500, 600, 95, 58, 'white'), ring(600, 1100, 90, 58, 'white'),
      ring(-300, 1400, 100, 58, 'white'), ring(-1250, 1650, 90, 58, 'white'),
      ring(-1900, 900, 95, 58, 'white'), ring(-900, 100, 100, 58, 'white'),
    ],
  },
  {
    id: 'aerobatic-box', kind: 'Aerobatics', name: 'Aerobatic Box', par: 200, fuel: 0.8,
    brief: 'Fourteen small red gates in a tight box over the field. Bring the biplane.',
    rings: () => circuit(300, -300, 950, 780, 14, 170, 330, 34, 'red'),
  },
  {
    id: 'canyon-dive', kind: 'Dive', name: 'Canyon Dive', par: 220, fuel: 0.85,
    brief: 'Start high over the west hills, dive the river gorge gate by gate.',
    rings: () => Array.from({ length: 12 }, (_, i) => {
      const z = -2100 + i * 330;
      return ring(riverCenterX(z) + Math.sin(i * 1.7) * 240, z,
        640 - i * 48, 48, i > 8 ? 'green' : 'gold');
    }),
  },
  {
    id: 'figure-eight', kind: 'Pattern', name: 'Figure-Eight', par: 250, fuel: 0.9,
    brief: 'Sixteen gates crossing over the runway — left lobe, right lobe, no rest.',
    rings: () => Array.from({ length: 16 }, (_, i) => {
      const t = (i / 16) * Math.PI * 2;
      return ring(Math.sin(t) * 1750, -Math.sin(t) * Math.cos(t) * 1500 - 150,
        210 + Math.abs(Math.sin(t)) * 130, 45, 'gold');
    }),
  },
  {
    id: 'spiral-climb', kind: 'Climb', name: 'Spiral Climb', par: 290, fuel: 0.95,
    brief: 'A fourteen-gate helix from the valley floor to thin air. Watch the stall.',
    rings: () => Array.from({ length: 14 }, (_, i) => {
      const t = i * 0.62;
      return ring(Math.cos(t) * 1150, -500 - Math.sin(t) * 1150,
        150 + i * 105, 52, i > 9 ? 'blue' : 'gold');
    }),
  },
  {
    id: 'endurance', kind: 'Endurance', name: 'Endurance Trophy', par: 480, fuel: 1.0,
    brief: 'Twenty-four gates, the whole valley twice. Fuel and patience win it.',
    rings: () => circuit(0, -100, 2350, 1950, 24, 200, 380, 48, 'gold', 0.13),
  },
  {
    id: 'mayday', kind: 'Emergency', name: 'Mayday!', par: 240, fuel: 0.8,
    brief: 'Twelve gates and the gremlins are aboard. Checklist on F, nurse her home.',
    faultStorm: true,
    rings: () => circuit(-100, -250, 1650, 1350, 12, 170, 300, 47, 'red', 0.4),
  },
];

// Back-compat name used by older modules.
export const COURSES = MISSIONS;

// Score one threaded ring: base + centre bonus + speed bonus (kind adjusts).
export function scoreRing(offsetRatio, speedKmh, mission = null, ringKind = 'gold') {
  let centreBonus = Math.round(500 * Math.max(0, 1 - offsetRatio));
  if (mission?.centrePaysDouble) centreBonus *= 2;
  let speedBonus = Math.round(Math.max(0, speedKmh - 150) * 1.2);
  if (mission?.slowPays) speedBonus = Math.round(Math.max(0, 190 - speedKmh) * 2.2);
  const base = ringKind === 'red' ? 800 : ringKind === 'blue' ? 700 : 600;
  return { base, centreBonus, speedBonus, total: base + centreBonus + speedBonus };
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
  if (score >= 30000) return 'GOLD WINGS';
  if (score >= 20000) return 'SILVER WINGS';
  if (score >= 12000) return 'BRONZE WINGS';
  return 'CLUB PILOT';
}
