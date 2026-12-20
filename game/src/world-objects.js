// world-objects.js — everything standing on the terrain: the river town with
// its church spire and water tower, farmsteads, tree lines, hangars, a windmill
// and the arched bridge. All placement is seeded, so the valley never changes.

import { WORLD, terrainHeight, hash2, isWater, riverCenterX } from './world-terrain.js';

const ROOFS = [[178, 84, 56], [196, 102, 62], [150, 70, 60], [120, 84, 96], [205, 130, 74]];
const WALLS = [[238, 220, 188], [230, 204, 168], [242, 228, 200], [222, 190, 156], [236, 214, 196]];

// One building: footprint, height, wall/roof colours, roof style.
function building(x, z, w, d, h, seed, style = 'gable') {
  return {
    x, z, w, d, h, y: terrainHeight(x, z), style,
    wall: WALLS[Math.floor(hash2(seed, 7) * WALLS.length)],
    roof: ROOFS[Math.floor(hash2(seed, 13) * ROOFS.length)],
    rot: (hash2(seed, 29) - 0.5) * 0.5,
    lit: hash2(seed, 41),               // how many windows glow at dusk
  };
}

// The town: a loose grid around a market square, spire at its heart.
export function buildTown() {
  const out = [];
  const { x: cx, z: cz } = WORLD.town;
  let seed = 100;
  for (let gx = -4; gx <= 4; gx++) for (let gz = -4; gz <= 4; gz++) {
    if (Math.abs(gx) + Math.abs(gz) > 6) continue;
    const n = 1 + Math.floor(hash2(gx + 40, gz + 40) * 3);
    for (let i = 0; i < n; i++) {
      seed++;
      const x = cx + gx * 128 + (hash2(seed, 1) - 0.5) * 74;
      const z = cz + gz * 128 + (hash2(seed, 2) - 0.5) * 74;
      if (Math.hypot(x - cx, z - cz) < 120) continue;    // keep the square open
      const tall = Math.hypot(x - cx, z - cz) < 300 ? 1.7 : 1;
      out.push(building(x, z, 26 + hash2(seed, 3) * 30, 24 + hash2(seed, 4) * 26,
        (16 + hash2(seed, 5) * 26) * tall, seed));
    }
  }
  // Church with a tall spire — the town's landmark from the air.
  out.push({ ...building(cx, cz, 44, 78, 34, 999, 'church'), roof: [96, 92, 120] });
  // Water tower on the north bench.
  out.push({ x: cx - 330, z: cz - 360, w: 30, d: 30, h: 74, y: terrainHeight(cx - 330, cz - 360),
    style: 'tower', wall: [168, 178, 188], roof: [150, 74, 56], rot: 0, lit: 0 });
  return out;
}

// Scattered farmsteads with red barns across the field grid.
export function buildFarms() {
  const out = [];
  for (let gx = -9; gx <= 9; gx++) for (let gz = -9; gz <= 9; gz++) {
    const seed = gx * 131 + gz * 17 + 5000;
    if (hash2(seed, 3) < 0.72) continue;
    const x = gx * 680 + (hash2(seed, 4) - 0.5) * 420;
    const z = gz * 680 + (hash2(seed, 5) - 0.5) * 420;
    if (Math.hypot(x, z) < 900 || isWater(x, z)) continue;
    if (Math.hypot(x - WORLD.town.x, z - WORLD.town.z) < 700) continue;
    if (terrainHeight(x, z) > 240) continue;
    out.push(building(x, z, 34, 26, 15, seed));
    out.push({ ...building(x + 52, z + 18, 44, 30, 19, seed + 1), wall: [172, 66, 50], roof: [110, 76, 66] });
    out.push({ x: x - 44, z: z + 30, w: 13, d: 13, h: 40, y: terrainHeight(x - 44, z + 30),
      style: 'silo', wall: [196, 198, 200], roof: [150, 152, 158], rot: 0, lit: 0 });
  }
  return out;
}

// Airfield furniture: two hangars, a clubhouse, windsock pole, fuel drums.
export function buildAirfield() {
  const out = [];
  out.push({ ...building(-260, 150, 120, 66, 30, 71, 'hangar'), wall: [150, 164, 158], roof: [104, 120, 116] });
  out.push({ ...building(-90, 158, 96, 58, 26, 72, 'hangar'), wall: [172, 150, 120], roof: [128, 96, 70] });
  out.push(building(120, 150, 64, 40, 20, 73));
  out.push({ x: 300, z: 92, w: 4, d: 4, h: 26, y: terrainHeight(300, 92), style: 'windsock',
    wall: [240, 240, 240], roof: [255, 122, 44], rot: 0, lit: 0 });
  return out;
}

// Tree lines along field edges and the riverbank: position + size + tint.
export function buildTrees() {
  const out = [];
  for (let gx = -16; gx <= 16; gx++) for (let gz = -16; gz <= 16; gz++) {
    const seed = gx * 733 + gz * 389 + 9000;
    const x = gx * 340 + (hash2(seed, 1) - 0.5) * 300;
    const z = gz * 340 + (hash2(seed, 2) - 0.5) * 300;
    const h = terrainHeight(x, z);
    if (h > 420 || isWater(x, z)) continue;
    if (Math.abs(x) < 700 && Math.abs(z) < 220) continue;          // keep strip clear
    if (Math.hypot(x - WORLD.town.x, z - WORLD.town.z) < 480) continue;
    const density = hash2(seed, 3);
    const nearRiver = Math.abs(x - riverCenterX(z)) < 260;
    if (density < (nearRiver ? 0.12 : 0.4)) continue;
    const count = 3 + Math.floor(hash2(seed, 4) * 6);
    for (let i = 0; i < count; i++) {
      const tx = x + (hash2(seed + i, 5) - 0.5) * 130;
      const tz = z + (hash2(seed + i, 6) - 0.5) * 130;
      if (isWater(tx, tz)) continue;
      out.push({ x: tx, z: tz, y: terrainHeight(tx, tz),
        s: 16 + hash2(seed + i, 7) * 17, tint: hash2(seed + i, 8),
        pine: terrainHeight(tx, tz) > 210 });
    }
  }
  return out;
}

// The old stone bridge where the valley road crosses the river.
export const BRIDGE = { z: -420, get x() { return riverCenterX(this.z); } };

// A white windmill on the south rise — a turning landmark for the mail run.
export const WINDMILL = { x: -780, z: 1180, y: 0 };
WINDMILL.y = terrainHeight(WINDMILL.x, WINDMILL.z);

export function buildWorld() {
  return {
    buildings: [...buildTown(), ...buildFarms(), ...buildAirfield()],
    trees: buildTrees(),
  };
}
