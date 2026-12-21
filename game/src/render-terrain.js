// render-terrain.js — the valley floor as a painter-sorted heightfield mesh,
// sun-shaded by slope, hazed with distance; plus runway 09 with lit edges,
// the valley road and the arched stone bridge.

import { WORLD, terrainHeight, terrainColour, SUN_DIR, riverCenterX } from './world-terrain.js';
import { BRIDGE, WINDMILL } from './world-objects.js';
import { toCamera, toScreen, clipNear, fillPoly, hazed, shade } from './camera.js';

const STEP = 150, HALF = 32;                 // 59×59 vertices, ~4.8 km each way

export function drawTerrain(ctx, cam, env = null) {
  const sun = env?.sun ?? SUN_DIR;
  const ambient = env?.time?.ambient ?? [1, 1, 1];
  const dark = env?.weather?.dark ?? 0;
  const snapX = Math.round(cam.pos[0] / STEP) * STEP;
  const snapZ = Math.round(cam.pos[2] / STEP) * STEP;
  const n = HALF * 2 + 1;
  const heights = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    heights[j * n + i] = terrainHeight(snapX + (i - HALF) * STEP, snapZ + (j - HALF) * STEP);
  }
  const quads = [];
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const x0 = snapX + (i - HALF) * STEP, z0 = snapZ + (j - HALF) * STEP;
    const h00 = heights[j * n + i], h10 = heights[j * n + i + 1];
    const h01 = heights[(j + 1) * n + i], h11 = heights[(j + 1) * n + i + 1];
    const cx = x0 + STEP / 2, cz = z0 + STEP / 2, ch = (h00 + h10 + h01 + h11) / 4;
    const c = toCamera(cam, cx, ch, cz);
    if (c[2] < -STEP) continue;
    // Slope shading against the low western sun.
    const nx = (h00 + h01 - h10 - h11) / (2 * STEP);
    const nz = (h00 + h10 - h01 - h11) / (2 * STEP);
    const inv = 1 / Math.hypot(nx, 1, nz);
    const lambert = Math.max(0, (-nx * sun[0] + Math.max(sun[1], 0.08) - nz * sun[2]) * inv);
    quads.push({ x0, z0, h00, h10, h01, h11, cx, cz, ch, depth: c[2],
      light: (0.62 + lambert * 0.85) * (1 - dark * 0.34) });
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const q of quads) {
    const raw = terrainColour(q.cx, q.cz, q.ch);
    const base = [raw[0] * ambient[0], raw[1] * ambient[1], raw[2] * ambient[2]];
    const pts = [
      [q.x0, q.h00, q.z0], [q.x0 + STEP, q.h10, q.z0],
      [q.x0 + STEP, q.h11, q.z0 + STEP], [q.x0, q.h01, q.z0 + STEP],
    ];
    fillPoly(ctx, cam, pts, hazed(shade(base, q.light), q.depth));
  }
  drawRoads(ctx, cam);
  drawRunway(ctx, cam);
  drawBridge(ctx, cam);
  drawWindmill(ctx, cam);
}

// Valley road: airfield -> town, and the riverbank lane.
function drawRoads(ctx, cam) {
  const routes = [
    [[-500, 210], [300, 260], [820, -180], [1080, -640], [1150, -950]],
    [[-1400, 1500], [-1250, 600], [-1420, -420], [-1180, -1300]],
  ];
  for (const route of routes) {
    for (let i = 0; i < route.length - 1; i++) {
      const [ax, az] = route[i], [bx, bz] = route[i + 1];
      const dx = bx - ax, dz = bz - az, m = Math.hypot(dx, dz) || 1;
      const px = -dz / m * 11, pz = dx / m * 11;
      const seg = (x, z) => [x, terrainHeight(x, z) + 1.6, z];
      fillPoly(ctx, cam,
        [seg(ax - px, az - pz), seg(ax + px, az + pz), seg(bx + px, bz + pz), seg(bx - px, bz - pz)],
        'rgba(96,78,70,0.9)');
    }
  }
}

// Runway 09: asphalt, threshold piano keys, centreline, glowing edge lights.
export function drawRunway(ctx, cam) {
  const { length: L, width: W } = WORLD.runway;
  const y = terrainHeight(0, 0) + 1.2;
  const strip = (x0, x1, z0, z1, fill) =>
    fillPoly(ctx, cam, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], fill);
  strip(-L / 2 - 90, L / 2 + 90, -W / 2 - 26, W / 2 + 26, 'rgba(120,118,74,0.95)'); // mown verge
  strip(-L / 2, L / 2, -W / 2, W / 2, '#3c3a42');
  strip(-L / 2, L / 2, -W / 2, -W / 2 + 2.4, '#e8e2d2');
  strip(-L / 2, L / 2, W / 2 - 2.4, W / 2, '#e8e2d2');
  for (let i = 0; i < 8; i++) {                       // threshold keys, both ends
    const z = -W / 2 + 5 + i * 5.4;
    strip(-L / 2 + 14, -L / 2 + 74, z, z + 3.2, '#f4efe0');
    strip(L / 2 - 74, L / 2 - 14, z, z + 3.2, '#f4efe0');
  }
  for (let x = -L / 2 + 110; x < L / 2 - 90; x += 64) // centreline dashes
    strip(x, x + 34, -1.5, 1.5, '#f7f2df');
  for (let x = -L / 2 + 130; x < L / 2 - 110; x += 92) {  // touchdown markers
    strip(x, x + 26, -13, -9.5, '#e9e2cc'); strip(x, x + 26, 9.5, 13, '#e9e2cc');
  }
  // Apron + taxiway to the hangars.
  strip(-340, 190, W / 2, 118, '#4a4650');
  strip(-340, 190, 118, 196, '#55505c');
  // Edge lights: amber jewels down both sides, green threshold bar.
  for (let x = -L / 2; x <= L / 2; x += 61) {
    for (const z of [-W / 2 - 5, W / 2 + 5]) glowDot(ctx, cam, x, y + 2.2, z, '#ffb347', 3.2);
  }
  for (let z = -W / 2; z <= W / 2; z += 8) glowDot(ctx, cam, -L / 2 - 4, y + 2.2, z, '#51ff9a', 3.4);
  for (let z = -W / 2; z <= W / 2; z += 8) glowDot(ctx, cam, L / 2 + 4, y + 2.2, z, '#ff5545', 3.4);
  // PAPI lights beside the 09 threshold.
  ['#ffffff', '#ffffff', '#ff4438', '#ff4438'].forEach((col, i) =>
    glowDot(ctx, cam, -L / 2 + 150, y + 3, -W / 2 - 16 - i * 9, col, 4.2));
}

export function glowDot(ctx, cam, x, y, z, colour, r) {
  const c = toCamera(cam, x, y, z);
  if (c[2] < 4) return;
  const [sx, sy] = toScreen(cam, c);
  const s = Math.max(1.1, r * cam.focal / c[2] * 0.06 + r * 0.55);
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, s * 3.2);
  g.addColorStop(0, colour); g.addColorStop(0.35, colour + 'aa'); g.addColorStop(1, colour + '00');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(sx, sy, s * 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff8ea';
  ctx.beginPath(); ctx.arc(sx, sy, Math.max(0.8, s * 0.42), 0, Math.PI * 2); ctx.fill();
}

// Arched stone bridge with parapets and lamp posts.
function drawBridge(ctx, cam) {
  const bx = BRIDGE.x, bz = BRIDGE.z;
  const y = terrainHeight(bx, bz) + 15;
  fillPoly(ctx, cam, [[bx - 150, y, bz - 13], [bx + 150, y, bz - 13],
    [bx + 150, y, bz + 13], [bx - 150, y, bz + 13]], '#8a7a6c');
  for (const side of [-13, 13]) {
    fillPoly(ctx, cam, [[bx - 150, y, bz + side], [bx + 150, y, bz + side],
      [bx + 150, y + 5, bz + side], [bx - 150, y + 5, bz + side]], '#a08a76');
  }
  for (let i = -2; i <= 2; i++) {
    fillPoly(ctx, cam, [[bx + i * 56 - 9, y - 26, bz - 11], [bx + i * 56 + 9, y - 26, bz - 11],
      [bx + i * 56 + 9, y, bz - 11], [bx + i * 56 - 9, y, bz - 11]], '#6e5f52');
    glowDot(ctx, cam, bx + i * 62, y + 13, bz - 13, '#ffd98a', 3);
    glowDot(ctx, cam, bx + i * 62, y + 13, bz + 13, '#ffd98a', 3);
  }
}

// White tower windmill, sails turning slowly in the evening breeze.
function drawWindmill(ctx, cam) {
  const { x, z, y } = WINDMILL;
  const c = toCamera(cam, x, y + 46, z);
  if (c[2] < 30 || c[2] > 5200) return;
  const base = [[x - 17, y, z - 17], [x + 17, y, z - 17], [x + 17, y, z + 17], [x - 17, y, z + 17]];
  const top = base.map(([px, , pz]) => [x + (px - x) * 0.42, y + 62, z + (pz - z) * 0.42]);
  for (let i = 0; i < 4; i++) {
    fillPoly(ctx, cam, [base[i], base[(i + 1) % 4], top[(i + 1) % 4], top[i]],
      i % 2 ? '#e9dfc9' : '#f6efdb');
  }
  fillPoly(ctx, cam, top, '#8a5a44');
  const [sx, sy] = toScreen(cam, toCamera(cam, x, y + 54, z));
  const s = cam.focal / c[2];
  const ang = performance.now() / 2600;
  ctx.strokeStyle = 'rgba(250,244,226,0.95)'; ctx.lineWidth = Math.max(1.4, 2.6 * s);
  for (let i = 0; i < 4; i++) {
    const a = ang + i * Math.PI / 2;
    ctx.beginPath(); ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(a) * 44 * s, sy + Math.sin(a) * 44 * s); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a) * 16 * s, sy + Math.sin(a) * 16 * s);
    ctx.lineTo(sx + Math.cos(a + 0.24) * 44 * s, sy + Math.sin(a + 0.24) * 44 * s);
    ctx.stroke();
  }
}
