// render-sky.js — the golden-hour sky: gradient dome, low sun with halo,
// layered ridge silhouettes, warm-lit cloud banks and evening birds.

import { hash2 } from './world-terrain.js';
import { toCamera, toScreen } from './camera.js';

// Fixed cloud bank: position, size, puff seed. Drifts slowly east.
export const CLOUDS = Array.from({ length: 34 }, (_, i) => ({
  x: (hash2(i, 1) - 0.5) * 13000,
  y: 640 + hash2(i, 2) * 560,
  z: (hash2(i, 3) - 0.5) * 13000,
  s: 220 + hash2(i, 4) * 420,
  seed: i * 7 + 3,
}));

export function drawSky(ctx, cam, time) {
  const { width: W, height: H } = cam;
  // Where is the horizon on screen? Pitch/roll move it; sample the view axis.
  const horizonY = H / 2 + Math.tan(cam.pitch) * cam.focal;
  const grad = ctx.createLinearGradient(0, 0, 0, Math.max(H, horizonY + 200));
  grad.addColorStop(0, '#46548f');
  grad.addColorStop(0.34, '#8a6aa8');
  grad.addColorStop(0.58, '#dd7f7e');
  grad.addColorStop(0.76, '#f59a5c');
  grad.addColorStop(0.92, '#ffc978');
  grad.addColorStop(1, '#ffe3ae');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  drawSun(ctx, cam);
  drawRidges(ctx, cam, horizonY);
  drawClouds(ctx, cam, time);
  drawBirds(ctx, cam, time);
}

// Sun disc + halo, placed by projecting the sun direction to infinity.
function drawSun(ctx, cam) {
  const c = toCamera(cam, cam.pos[0] - 7200, cam.pos[1] + 3000, cam.pos[2] - 4200);
  if (c[2] < 100) return;
  const [sx, sy] = toScreen(cam, c);
  if (sx < -500 || sx > cam.width + 500 || sy < -500 || sy > cam.height + 300) return;
  const halo = ctx.createRadialGradient(sx, sy, 10, sx, sy, 460);
  halo.addColorStop(0, 'rgba(255,236,190,0.95)');
  halo.addColorStop(0.18, 'rgba(255,190,110,0.55)');
  halo.addColorStop(0.55, 'rgba(255,140,80,0.18)');
  halo.addColorStop(1, 'rgba(255,120,70,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sx - 460, sy - 460, 920, 920);
  const disc = ctx.createRadialGradient(sx, sy, 2, sx, sy, 54);
  disc.addColorStop(0, '#fffbe8'); disc.addColorStop(0.7, '#ffe9b0'); disc.addColorStop(1, 'rgba(255,205,120,0)');
  ctx.fillStyle = disc;
  ctx.beginPath(); ctx.arc(sx, sy, 54, 0, Math.PI * 2); ctx.fill();
}

// Two parallax ridge lines so the horizon never reads as empty.
function drawRidges(ctx, cam, horizonY) {
  const layers = [
    { amp: 52, base: 20, colour: 'rgba(140,96,122,0.42)', seed: 5, par: 0.35 },
    { amp: 34, base: 6, colour: 'rgba(106,74,104,0.55)', seed: 11, par: 0.6 },
  ];
  for (const L of layers) {
    ctx.beginPath();
    ctx.moveTo(-40, cam.height);
    for (let x = -40; x <= cam.width + 40; x += 26) {
      const world = (x / cam.width + cam.heading / (Math.PI * 2) * L.par) * 14;
      const n = Math.sin(world * 1.7 + L.seed) * 0.55 + Math.sin(world * 4.3 + L.seed * 2) * 0.3
              + Math.sin(world * 9.1 + L.seed) * 0.15;
      const y = horizonY - L.base - Math.max(0, n) * L.amp
              + Math.tan(cam.roll) * (x - cam.width / 2) * 0.55;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(cam.width + 40, cam.height);
    ctx.closePath(); ctx.fillStyle = L.colour; ctx.fill();
  }
}

// Puff-cluster clouds, lit peach on top and violet underneath.
function drawClouds(ctx, cam, time) {
  const sorted = CLOUDS
    .map((cl) => ({ cl, c: toCamera(cam, cl.x + time * 6, cl.y, cl.z) }))
    .filter((o) => o.c[2] > 300)
    .sort((a, b) => b.c[2] - a.c[2]);
  for (const { cl, c } of sorted) {
    const [sx, sy] = toScreen(cam, c);
    const scale = cam.focal / c[2];
    const w = cl.s * scale;
    if (sx < -w || sx > cam.width + w || sy < -w * 0.6 || sy > cam.height) continue;
    const puffs = 7;
    for (let i = 0; i < puffs; i++) {
      const px = sx + (hash2(cl.seed + i, 1) - 0.5) * w * 1.5;
      const py = sy + (hash2(cl.seed + i, 2) - 0.5) * w * 0.30;
      const pr = w * (0.20 + hash2(cl.seed + i, 3) * 0.24);
      const g = ctx.createRadialGradient(px, py - pr * 0.35, pr * 0.1, px, py, pr);
      g.addColorStop(0, 'rgba(255,224,196,0.55)');
      g.addColorStop(0.55, 'rgba(244,170,150,0.38)');
      g.addColorStop(1, 'rgba(150,110,150,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(px, py, pr * 1.5, pr * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// A loose skein of swallows crossing the light.
function drawBirds(ctx, cam, time) {
  ctx.strokeStyle = 'rgba(40,26,48,0.75)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const bx = cam.pos[0] + Math.sin(time * 0.05 + i) * 900 - 600 + i * 90;
    const by = cam.pos[1] + 120 + Math.sin(time * 0.7 + i * 1.7) * 26;
    const bz = cam.pos[2] - 1400 - i * 60;
    const c = toCamera(cam, bx, by, bz);
    if (c[2] < 200) continue;
    const [sx, sy] = toScreen(cam, c);
    const s = Math.max(3, 2600 / c[2]);
    const flap = Math.sin(time * 9 + i * 2.1) * s * 0.7;
    ctx.beginPath();
    ctx.moveTo(sx - s, sy + flap); ctx.quadraticCurveTo(sx, sy - s * 0.4, sx + s, sy + flap);
    ctx.stroke();
  }
}
