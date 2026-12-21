// world-terrain.js — the Amber Valley heightfield: patchwork fields, a winding
// river, wheat terraces and the hill ring that catches the last light.
// Pure functions of (x, z) so terrain, collision and the minimap always agree.

export const WORLD = {
  runway: { x: 0, z: 0, length: 980, width: 48, headingDeg: 90 },
  town: { x: 1150, z: -950, radius: 620 },
  lake: { x: -2100, z: 1500, radius: 520 },
  ceiling: 2600,
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Deterministic 2D hash -> [0,1). Fields, trees and rooftops key off this.
export function hash2(ix, iz) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0; h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

// The river S-curves down the west side of the valley.
export function riverCenterX(z) { return -1500 + 560 * Math.sin(z / 1500) + 240 * Math.sin(z / 613); }
export function riverDistance(x, z) { return Math.abs(x - riverCenterX(z)); }

// Rolling value noise from layered sines — cheap, smooth, endless.
function rolling(x, z) {
  return Math.sin(x / 900 + Math.sin(z / 700) * 1.7) * 0.55
       + Math.sin(z / 640 + Math.sin(x / 1100) * 1.3) * 0.35
       + Math.sin((x + z) / 380) * 0.18
       + Math.sin((x - z) / 210) * 0.07;
}

// Terrain height in metres. Flat valley floor near the strip and town,
// terraced farmland mid-distance, a proper hill ring far out.
export function terrainHeight(x, z) {
  const d = Math.hypot(x, z);
  const hilliness = smooth(1500, 5200, d);
  let h = 14 + rolling(x, z) * (10 + hilliness * 420);
  h += smooth(3600, 6800, d) * 620;                       // outer ridge
  const rd = riverDistance(x, z);
  h -= smooth(190, 40, rd) * 16;                          // river carve
  const lakeD = Math.hypot(x - WORLD.lake.x, z - WORLD.lake.z);
  h = h * smooth(WORLD.lake.radius, WORLD.lake.radius * 0.45, lakeD) + 4 * (1 - smooth(WORLD.lake.radius, WORLD.lake.radius * 0.45, lakeD));
  // Flatten the airfield plateau and the town bench.
  const stripD = Math.max(Math.abs(x) - 620, Math.abs(z) - 190);
  h = h * smooth(-60, 420, stripD) + 12 * (1 - smooth(-60, 420, stripD));
  const townD = Math.hypot(x - WORLD.town.x, z - WORLD.town.z);
  h = h * smooth(430, 900, townD) + 26 * (1 - smooth(430, 900, townD));
  return h;
}

export function isWater(x, z) {
  if (riverDistance(x, z) < 52) return true;
  return Math.hypot(x - WORLD.lake.x, z - WORLD.lake.z) < WORLD.lake.radius * 0.72;
}

// Golden-hour field palette: wheat, young green, ploughed russet, pasture.
const FIELD_PALETTE = [
  [198, 162, 78], [210, 178, 96], [134, 162, 78], [112, 148, 72],
  [176, 118, 72], [192, 138, 80], [148, 170, 86], [220, 192, 112],
  [122, 156, 92], [182, 152, 84],
];

// Colour of one terrain cell, before sun shading and haze.
// ix/iz are field-grid indices so neighbouring cells share a crop.
export function terrainColour(x, z, h) {
  if (isWater(x, z)) return [64, 128, 168];
  const d = Math.hypot(x, z);
  if (h > 560) return [148, 128, 140];                    // high crags, dusk violet
  if (h > 330) return [116, 118, 78];                     // hill pasture
  if (h > 190) return [104, 128, 64];                     // wooded slopes
  // Fields lie on a rotated, irregular grid so the valley never reads as a
  // checkerboard: rotate 23 degrees, vary field size by district, and let
  // neighbouring fields merge when their hashes agree.
  const ca = Math.cos(0.4), sa = Math.sin(0.4);
  const rx = x * ca - z * sa, rz = x * sa + z * ca;
  const district = hash2(Math.floor((rx + 9000) / 1700), Math.floor((rz + 9000) / 1700));
  const cell = district < 0.33 ? 230 : district < 0.72 ? 360 : 540;
  const fx = Math.floor((rx + 9000) / cell), fz = Math.floor((rz + 9000) / (cell * 0.72));
  const fieldHash = hash2(fx, fz);
  const pick = FIELD_PALETTE[Math.floor(fieldHash * FIELD_PALETTE.length)];
  let stripe = 0.93 + 0.07 * Math.sin((fieldHash > 0.5 ? rx : rz) / 24 + fieldHash * 9);
  stripe *= 0.92 + hash2(Math.floor(x / 64), Math.floor(z / 64)) * 0.16;
  stripe *= 0.96 + Math.sin(x / 310 + Math.sin(z / 260) * 2.2) * 0.05;
  const edgeX = Math.abs(((rx + 9000) % cell) - cell / 2);
  const edgeZ = Math.abs(((rz + 9000) % (cell * 0.72)) - cell * 0.36);
  const hedged = hash2(fx * 3 + 1, fz * 3 + 2) > 0.3;
  if (hedged && (edgeX > cell / 2 - 13 || edgeZ > cell * 0.36 - 13)) stripe *= 0.76;
  const townD = Math.hypot(x - WORLD.town.x, z - WORLD.town.z);
  if (townD < 560 && d > 700) {                           // town ground: warm stone
    const t = smooth(560, 380, townD);
    return [pick[0] * stripe * (1 - t) + 172 * t, pick[1] * stripe * (1 - t) + 138 * t,
            pick[2] * stripe * (1 - t) + 104 * t];
  }
  return [pick[0] * stripe, pick[1] * stripe, pick[2] * stripe];
}

// Sun direction (unit, pointing from the scene toward the low western sun).
export const SUN_DIR = (() => {
  const v = [-0.72, 0.30, -0.42]; const m = Math.hypot(...v);
  return v.map((c) => c / m);
})();

export { clamp, smooth };
