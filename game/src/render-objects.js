// render-objects.js — buildings with lit dusk windows, tree canopies, the
// glowing course rings with their light beacons, and the aircraft's shadow.

import { terrainHeight, hash2, clamp } from './world-terrain.js';
import { toCamera, toScreen, fillPoly, hazed, shade } from './camera.js';
import { glowDot } from './render-terrain.js';

// Draw every building and tree, far to near, culled by range.
export function drawObjects(ctx, cam, world) {
  const items = [];
  for (const b of world.buildings) {
    const c = toCamera(cam, b.x, b.y + b.h / 2, b.z);
    if (c[2] > -80 && c[2] < 4600) items.push({ kind: 'b', o: b, depth: c[2] });
  }
  for (const t of world.trees) {
    const c = toCamera(cam, t.x, t.y + t.s, t.z);
    if (c[2] > 6 && c[2] < 3400) items.push({ kind: 't', o: t, depth: c[2] });
  }
  items.sort((a, b) => b.depth - a.depth);
  for (const it of items) {
    if (it.kind === 'b') drawBuilding(ctx, cam, it.o, it.depth);
    else drawTree(ctx, cam, it.o, it.depth);
  }
}

function corners(b, grow = 0) {
  const hw = b.w / 2 + grow, hd = b.d / 2 + grow;
  const cs = Math.cos(b.rot || 0), sn = Math.sin(b.rot || 0);
  return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]
    .map(([lx, lz]) => [b.x + lx * cs - lz * sn, b.z + lx * sn + lz * cs]);
}

// One building: shaded walls, gabled or flat roof, windows coming on at dusk.
function drawBuilding(ctx, cam, b, depth) {
  const base = corners(b);
  const wallShade = [0.78, 1.02, 0.66, 0.9];
  for (let i = 0; i < 4; i++) {
    const [ax, az] = base[i], [bx, bz] = base[(i + 1) % 4];
    const midC = toCamera(cam, (ax + bx) / 2, b.y + b.h / 2, (az + bz) / 2);
    // Skip faces pointing away: compare face centre depth to building centre.
    const centreC = toCamera(cam, b.x, b.y + b.h / 2, b.z);
    if (midC[2] > centreC[2] + 2) continue;
    fillPoly(ctx, cam,
      [[ax, b.y - 2, az], [bx, b.y - 2, bz], [bx, b.y + b.h, bz], [ax, b.y + b.h, az]],
      hazed(shade(b.wall, wallShade[i]), depth));
    if (depth < 1900 && b.lit > 0.25) drawWindows(ctx, cam, b, ax, az, bx, bz, i);
  }
  // Roof: gable ridge along the long axis, or a flat cap for hangars/silos.
  const eave = corners(b, 2.2).map(([x, z]) => [x, b.y + b.h, z]);
  if (b.style === 'hangar' || b.style === 'silo' || b.style === 'tower') {
    fillPoly(ctx, cam, eave, hazed(shade(b.roof, 1.05), depth));
    if (b.style === 'tower') {           // conical cap on the water tower
      const apex = [b.x, b.y + b.h + 17, b.z];
      for (let i = 0; i < 4; i++)
        fillPoly(ctx, cam, [eave[i], eave[(i + 1) % 4], apex],
          hazed(shade(b.roof, 0.85 + i * 0.1), depth));
    }
  } else {
    const ridgeH = b.h * 0.42 + 5;
    const alongX = b.w >= b.d;
    const r0 = alongX ? [b.x - b.w / 2, b.y + b.h + ridgeH, b.z]
                      : [b.x, b.y + b.h + ridgeH, b.z - b.d / 2];
    const r1 = alongX ? [b.x + b.w / 2, b.y + b.h + ridgeH, b.z]
                      : [b.x, b.y + b.h + ridgeH, b.z + b.d / 2];
    const quads = alongX
      ? [[eave[0], eave[1], r1, r0], [eave[2], eave[3], r0, r1],
         [eave[1], eave[2], r1], [eave[3], eave[0], r0]]
      : [[eave[1], eave[2], r1, r0], [eave[3], eave[0], r0, r1],
         [eave[0], eave[1], r0], [eave[2], eave[3], r1]];
    quads.forEach((q, i) => fillPoly(ctx, cam, q,
      hazed(shade(b.roof, [1.12, 0.72, 0.9, 0.9][i]), depth)));
    if (b.style === 'church') drawSpire(ctx, cam, b, depth);
  }
  if (b.style === 'windsock') drawWindsock(ctx, cam, b);
}

// Warm window grid on a wall face, some panes lit, some dark.
function drawWindows(ctx, cam, b, ax, az, bx, bz, face) {
  const cols = Math.max(2, Math.floor(Math.hypot(bx - ax, bz - az) / 15));
  const rows = Math.max(1, Math.floor(b.h / 15));
  for (let r = 0; r < rows; r++) for (let cIdx = 0; cIdx < cols; cIdx++) {
    const seed = Math.floor(b.x) + face * 91 + r * 17 + cIdx * 7;
    if (hash2(seed, 3) > b.lit) continue;
    const t0 = (cIdx + 0.28) / cols, t1 = (cIdx + 0.72) / cols;
    const y0 = b.y + 4 + r * 15, y1 = y0 + 7.5;
    const p = (t, y) => [ax + (bx - ax) * t, y, az + (bz - az) * t];
    fillPoly(ctx, cam, [p(t0, y0), p(t1, y0), p(t1, y1), p(t0, y1)],
      hash2(seed, 5) > 0.3 ? 'rgba(255,196,96,0.95)' : 'rgba(120,150,190,0.8)');
  }
}

function drawSpire(ctx, cam, b, depth) {
  const y = b.y + b.h + 16;
  const base = [[b.x - 13, y, b.z - 13], [b.x + 13, y, b.z - 13],
                [b.x + 13, y, b.z + 13], [b.x - 13, y, b.z + 13]];
  const apex = [b.x, y + 58, b.z];
  for (let i = 0; i < 4; i++)
    fillPoly(ctx, cam, [base[i], base[(i + 1) % 4], apex],
      hazed(shade([84, 80, 112], 0.8 + i * 0.14), depth));
  glowDot(ctx, cam, b.x, y + 60, b.z, '#ffd98a', 3.4);
  // Clock face catching the light.
  const c = toCamera(cam, b.x, y - 8, b.z - 14);
  if (c[2] > 10) {
    const [sx, sy] = toScreen(cam, c);
    const r = Math.max(2, 9 * cam.focal / c[2]);
    ctx.fillStyle = '#fff3d0'; ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5a4a3a'; ctx.lineWidth = Math.max(1, r * 0.16);
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - r * 0.8);
    ctx.moveTo(sx, sy); ctx.lineTo(sx + r * 0.62, sy + r * 0.3); ctx.stroke();
  }
}

function drawWindsock(ctx, cam, b) {
  const c = toCamera(cam, b.x, b.y + b.h, b.z);
  if (c[2] < 8) return;
  const [sx, sy] = toScreen(cam, c);
  const s = cam.focal / c[2] * 0.55;
  ctx.fillStyle = '#f2f2f2'; ctx.fillRect(sx - 1, sy, 2, b.h * s);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#ffffff' : '#ff7a2c';
    const w0 = (3.4 - i * 0.62) * s, x0 = sx + i * 6.4 * s;
    ctx.beginPath();
    ctx.moveTo(x0, sy - w0 / 2 + i * 0.8 * s); ctx.lineTo(x0 + 6.4 * s, sy - w0 / 2 + (i + 1) * 0.8 * s);
    ctx.lineTo(x0 + 6.4 * s, sy + w0 / 2 + (i + 1) * 0.8 * s); ctx.lineTo(x0, sy + w0 / 2 + i * 0.8 * s);
    ctx.fill();
  }
}

// Canopy blob (or pine cone) with a warm rim on the sun side and a long shadow.
function drawTree(ctx, cam, t, depth) {
  const c = toCamera(cam, t.x, t.y + t.s * 0.9, t.z);
  if (c[2] < 6) return;
  const [sx, sy] = toScreen(cam, c);
  const s = cam.focal / c[2];
  const r = t.s * s;
  if (r < 0.7) return;
  // Ground shadow stretched away from the western sun.
  const sh = toCamera(cam, t.x + t.s * 1.15, t.y + 1, t.z + t.s * 0.62);
  if (sh[2] > 6) {
    const [hx, hy] = toScreen(cam, sh);
    ctx.fillStyle = 'rgba(52,36,52,0.30)';
    ctx.beginPath(); ctx.ellipse(hx, hy, r * 1.5, r * 0.34, 0.35, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(84,58,40,0.9)';
  ctx.lineWidth = Math.max(1, r * 0.13);
  ctx.beginPath(); ctx.moveTo(sx, sy + r * 0.85); ctx.lineTo(sx, sy + r * 0.1); ctx.stroke();
  const greens = t.pine ? [[52, 92, 58], [66, 112, 64]] : [[86, 128, 52], [116, 148, 58], [140, 158, 64]];
  const base = greens[Math.floor(t.tint * greens.length)];
  if (t.pine) {
    for (let i = 0; i < 3; i++) {
      const w = r * (1.05 - i * 0.27), yy = sy + r * (0.55 - i * 0.52);
      ctx.fillStyle = hazed(shade(base, 0.82 + i * 0.16), depth);
      ctx.beginPath();
      ctx.moveTo(sx - w, yy); ctx.lineTo(sx + w, yy); ctx.lineTo(sx, yy - r * 0.95);
      ctx.closePath(); ctx.fill();
    }
  } else {
    for (let i = 0; i < 4; i++) {
      const ox = (hash2(Math.floor(t.x) + i, 1) - 0.5) * r * 0.9;
      const oy = (hash2(Math.floor(t.z) + i, 2) - 0.5) * r * 0.55;
      const rr = r * (0.52 + hash2(i, Math.floor(t.x)) * 0.3);
      ctx.fillStyle = hazed(shade(base, 0.8 + i * 0.13), depth);
      ctx.beginPath(); ctx.arc(sx + ox, sy + oy, rr, 0, Math.PI * 2); ctx.fill();
    }
    // Amber rim light on the sunward edge.
    ctx.strokeStyle = 'rgba(255,186,92,0.55)';
    ctx.lineWidth = Math.max(1, r * 0.09);
    ctx.beginPath(); ctx.arc(sx, sy, r * 0.78, Math.PI * 0.72, Math.PI * 1.42); ctx.stroke();
  }
}

// The course rings: fat glowing torus gates, next one pulsing with a beacon.
export function drawRings(ctx, cam, rings, nextIndex, time) {
  const ordered = rings.map((ring, i) => ({
    ring, i, depth: toCamera(cam, ring.x, ring.y, ring.z)[2],
  })).filter((o) => o.depth > -60).sort((a, b) => b.depth - a.depth);
  for (const { ring, i, depth } of ordered) {
    const isNext = i === nextIndex;
    const done = ring.passed;
    // Ring plane faces back along the course (toward the previous gate).
    const prev = rings[Math.max(0, i - 1)];
    let nx = ring.x - prev.x, nz = ring.z - prev.z;
    if (i === 0) { nx = 1; nz = 0; }
    const m = Math.hypot(nx, nz) || 1; nx /= m; nz /= m;
    const ux = -nz, uz = nx;                       // horizontal ring axis
    const pts = [];
    const SEG = 30;
    for (let sIdx = 0; sIdx <= SEG; sIdx++) {
      const a = (sIdx / SEG) * Math.PI * 2;
      pts.push([ring.x + ux * Math.cos(a) * ring.radius,
                ring.y + Math.sin(a) * ring.radius,
                ring.z + uz * Math.cos(a) * ring.radius]);
    }
    const screen = pts.map((p) => {
      const c = toCamera(cam, p[0], p[1], p[2]);
      return c[2] > 3 ? toScreen(cam, c) : null;
    });
    if (screen.some((s) => !s)) continue;
    const pulse = isNext ? 1 + Math.sin(time * 4.2) * 0.16 : 1;
    const tube = clamp(3.4 * cam.focal / Math.max(depth, 60), 2.2, 26) * pulse;
    const stroke = (width, style) => {
      ctx.beginPath();
      screen.forEach(([sx, sy], k) => k === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy));
      ctx.closePath(); ctx.lineWidth = width; ctx.strokeStyle = style; ctx.stroke();
    };
    // Gate colour by mission kind: gold standard, green low, blue high,
    // red tight, white drop zone.
    const PAL = {
      gold: ['255,170,60', '#ffcf5e'], green: ['80,230,140', '#7dffb0'],
      blue: ['90,180,255', '#a8dcff'], red: ['255,90,80', '#ffb0a0'],
      white: ['240,244,255', '#ffffff'],
    }[ring.kind ?? 'gold'];
    if (done) {
      stroke(tube * 0.7, 'rgba(120,230,170,0.32)');
      stroke(tube * 0.3, 'rgba(210,255,225,0.45)');
    } else if (isNext) {
      stroke(tube * 3.1, `rgba(${PAL[0]},0.20)`);
      stroke(tube * 1.7, `rgba(${PAL[0]},0.75)`);
      stroke(tube, PAL[1]);
      stroke(tube * 0.42, '#fff6da');
      // Translucent disc + beacon pillar so the gate reads from far off.
      ctx.beginPath();
      screen.forEach(([sx, sy], k) => k === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy));
      ctx.closePath(); ctx.fillStyle = `rgba(${PAL[0]},0.10)`; ctx.fill();
      const groundY = terrainHeight(ring.x, ring.z);
      const topC = toCamera(cam, ring.x, ring.y + ring.radius, ring.z);
      const botC = toCamera(cam, ring.x, groundY, ring.z);
      if (topC[2] > 10 && botC[2] > 10) {
        const [tx, ty] = toScreen(cam, topC), [bx2, by2] = toScreen(cam, botC);
        const beam = ctx.createLinearGradient(tx, ty, bx2, by2);
        beam.addColorStop(0, `rgba(${PAL[0]},0.34)`);
        beam.addColorStop(1, `rgba(${PAL[0]},0)`);
        ctx.strokeStyle = beam; ctx.lineWidth = Math.max(3, tube * 0.9);
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(bx2, by2); ctx.stroke();
      }
      for (let k = 0; k < 8; k++) {                 // chase lights around the rim
        const a = time * 2.4 + k * Math.PI / 4;
        glowDot(ctx, cam, ring.x + ux * Math.cos(a) * ring.radius,
          ring.y + Math.sin(a) * ring.radius, ring.z + uz * Math.cos(a) * ring.radius,
          '#ffe9a8', 3.6);
      }
    } else {
      stroke(tube * 1.5, `rgba(${PAL[0]},0.34)`);
      stroke(tube * 0.8, `rgba(${PAL[0]},0.85)`);
    }
  }
}

// Soft aircraft shadow on the ground, offset by the low sun.
export function drawAircraftShadow(ctx, cam, a) {
  const gy = terrainHeight(a.x, a.z);
  const agl = a.y - gy;
  if (agl > 420) return;
  const c = toCamera(cam, a.x + agl * 0.85, gy + 1.5, a.z + agl * 0.5);
  if (c[2] < 8) return;
  const [sx, sy] = toScreen(cam, c);
  const s = cam.focal / c[2];
  const alpha = clamp(0.42 - agl / 1100, 0.05, 0.42);
  ctx.save();
  ctx.translate(sx, sy); ctx.rotate(-a.heading + cam.heading);
  ctx.fillStyle = `rgba(40,26,44,${alpha})`;
  ctx.beginPath(); ctx.ellipse(0, 0, 34 * s, 7.5 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 6 * s, 13 * s, 4 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
