// render-sky.js — the sky for every time of day and weather: gradient dome,
// sun (or moon) disc placed by azimuth/elevation, stars at night, layered
// ridge silhouettes, three cloud families (puff cumulus, cirrus streaks,
// towering thunderheads), rain streaks, fog bank and evening birds.

import { hash2, clamp } from './world-terrain.js';
import { toCamera, toScreen } from './camera.js';
import { makeEnv } from './environment.js';

const DEFAULT_ENV = makeEnv(2, 0, 0);   // golden hour, calm

// Fixed cloud bank: position, size, puff seed, family. Drifts slowly east.
export const CLOUDS = Array.from({ length: 46 }, (_, i) => ({
  x: (hash2(i, 1) - 0.5) * 13000,
  y: 620 + hash2(i, 2) * 900,
  z: (hash2(i, 3) - 0.5) * 13000,
  s: 200 + hash2(i, 4) * 520,
  seed: i * 7 + 3,
  family: i % 5 === 0 ? 'cirrus' : i % 7 === 0 ? 'tower' : 'puff',
}));

export function drawSky(ctx, cam, time, env = DEFAULT_ENV) {
  const { width: W, height: H } = cam;
  const horizonY = H / 2 + Math.tan(cam.pitch) * cam.focal;
  const grad = ctx.createLinearGradient(0, 0, 0, Math.max(H, horizonY + 200));
  const stops = [0, 0.34, 0.58, 0.8, 1];
  env.time.sky.forEach((c, i) => grad.addColorStop(stops[i], c));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Storm-dark weather greys the whole dome.
  if (env.weather.dark > 0) {
    ctx.fillStyle = `rgba(38,40,58,${env.weather.dark * 0.42})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (env.time.stars > 0) drawStars(ctx, cam, time, env.time.stars);
  drawSun(ctx, cam, env);
  drawRidges(ctx, cam, horizonY, env);
  drawClouds(ctx, cam, time, env);
  if (env.time.id === 'golden' || env.time.id === 'dawn') drawBirds(ctx, cam, time);
  if (env.weather.id === 'thunder') drawLightning(ctx, cam, time);
}

// Deterministic star field that parallaxes with heading.
function drawStars(ctx, cam, time, strength) {
  ctx.save();
  for (let i = 0; i < 220; i++) {
    const az = hash2(i, 11) * Math.PI * 2;
    const el = 0.06 + hash2(i, 12) * 1.25;
    const dir = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];
    const c = toCamera(cam, cam.pos[0] + dir[0] * 9000, cam.pos[1] + dir[1] * 9000,
      cam.pos[2] + dir[2] * 9000);
    if (c[2] < 100) continue;
    const [sx, sy] = toScreen(cam, c);
    if (sx < 0 || sx > cam.width || sy < 0 || sy > cam.height) continue;
    const tw = 0.55 + 0.45 * Math.sin(time * (1 + hash2(i, 13) * 3) + i);
    ctx.fillStyle = `rgba(235,240,255,${strength * tw * (0.35 + hash2(i, 14) * 0.65)})`;
    const r = hash2(i, 15) > 0.92 ? 2.1 : 1.2;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// Sun disc + halo (moon at night), projected from the env sun direction.
function drawSun(ctx, cam, env) {
  const night = env.time.id === 'night';
  const dir = night ? [-0.45, 0.52, -0.62] : env.sun;
  const m = Math.hypot(...dir);
  const c = toCamera(cam, cam.pos[0] + dir[0] / m * 9000,
    cam.pos[1] + dir[1] / m * 9000, cam.pos[2] + dir[2] / m * 9000);
  if (c[2] < 100) return;
  const [sx, sy] = toScreen(cam, c);
  if (sx < -520 || sx > cam.width + 520 || sy < -520 || sy > cam.height + 320) return;
  if (night) {
    const halo = ctx.createRadialGradient(sx, sy, 8, sx, sy, 190);
    halo.addColorStop(0, 'rgba(220,228,255,0.5)');
    halo.addColorStop(1, 'rgba(180,195,255,0)');
    ctx.fillStyle = halo; ctx.fillRect(sx - 190, sy - 190, 380, 380);
    ctx.fillStyle = '#eef1ff';
    ctx.beginPath(); ctx.arc(sx, sy, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(190,198,225,0.8)';
    for (const [ox, oy, r] of [[-11, -6, 7], [9, 10, 9], [14, -13, 5], [-4, 15, 5]]) {
      ctx.beginPath(); ctx.arc(sx + ox, sy + oy, r, 0, Math.PI * 2); ctx.fill();
    }
    return;
  }
  const low = clamp(1 - env.time.sunEl / 60, 0.25, 1);
  const halo = ctx.createRadialGradient(sx, sy, 10, sx, sy, 520);
  halo.addColorStop(0, 'rgba(255,240,200,0.95)');
  halo.addColorStop(0.16, `rgba(255,196,110,${0.55 * low + 0.2})`);
  halo.addColorStop(0.55, `rgba(255,140,80,${0.2 * low})`);
  halo.addColorStop(1, 'rgba(255,120,70,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sx - 520, sy - 520, 1040, 1040);
  const discR = env.time.id === 'midday' ? 40 : 58;
  const disc = ctx.createRadialGradient(sx, sy, 2, sx, sy, discR);
  disc.addColorStop(0, '#fffdf2'); disc.addColorStop(0.72, '#ffedb8');
  disc.addColorStop(1, 'rgba(255,205,120,0)');
  ctx.fillStyle = disc;
  ctx.beginPath(); ctx.arc(sx, sy, discR, 0, Math.PI * 2); ctx.fill();
}

// Two parallax ridge lines so the horizon never reads as empty.
function drawRidges(ctx, cam, horizonY, env) {
  const night = env.time.id === 'night';
  const layers = [
    { amp: 52, base: 20, colour: night ? 'rgba(24,28,58,0.75)' : 'rgba(140,96,122,0.42)', seed: 5, par: 0.35 },
    { amp: 34, base: 6, colour: night ? 'rgba(14,17,40,0.9)' : 'rgba(106,74,104,0.55)', seed: 11, par: 0.6 },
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

// Cloud families, tinted by time of day and darkened by weather.
function drawClouds(ctx, cam, time, env) {
  const cover = env.weather.cloud;
  const dark = env.weather.dark;
  const tint = {
    dawn: ['255,214,190', '226,150,150', '140,110,160'],
    midday: ['255,255,255', '240,246,252', '170,195,225'],
    golden: ['255,224,196', '244,170,150', '150,110,150'],
    night: ['90,100,150', '60,68,115', '30,36,75'],
  }[env.time.id];
  const mix = (rgb, a) => {
    const [r, g, b] = rgb.split(',').map(Number);
    const d = 1 - dark * 0.62;
    return `rgba(${Math.round(r * d)},${Math.round(g * d)},${Math.round(b * d + dark * 18)},${a})`;
  };
  const drift = time * (5 + Math.abs(env.wind[0]) * 2.2);
  const sorted = CLOUDS
    .filter((cl, i) => hash2(i, 21) < cover + 0.18)
    .map((cl) => ({ cl, c: toCamera(cam, cl.x + drift, cl.y, cl.z) }))
    .filter((o) => o.c[2] > 300)
    .sort((a, b) => b.c[2] - a.c[2]);
  for (const { cl, c } of sorted) {
    const [sx, sy] = toScreen(cam, c);
    const scale = cam.focal / c[2];
    const w = cl.s * scale;
    if (sx < -w * 1.6 || sx > cam.width + w * 1.6 || sy < -w || sy > cam.height) continue;
    if (cl.family === 'cirrus') {
      // Long thin streaks high up.
      for (let i = 0; i < 4; i++) {
        const px = sx + (hash2(cl.seed + i, 1) - 0.5) * w * 1.2;
        const py = sy - w * 0.5 + i * w * 0.09;
        const g = ctx.createRadialGradient(px, py, 2, px, py, w * 0.85);
        g.addColorStop(0, mix(tint[0], 0.34)); g.addColorStop(1, mix(tint[2], 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(px, py, w * 0.95, w * 0.075, -0.06, 0, Math.PI * 2); ctx.fill();
      }
      continue;
    }
    const puffs = cl.family === 'tower' ? 11 : 7;
    const rise = cl.family === 'tower' ? 0.85 : 0.3;
    for (let i = 0; i < puffs; i++) {
      const px = sx + (hash2(cl.seed + i, 1) - 0.5) * w * (cl.family === 'tower' ? 0.8 : 1.5);
      const py = sy + (hash2(cl.seed + i, 2) - 0.5) * w * 0.3 - (i / puffs) * w * rise;
      const pr = w * (0.2 + hash2(cl.seed + i, 3) * 0.26) * (cl.family === 'tower' ? 1.25 : 1);
      const g = ctx.createRadialGradient(px, py - pr * 0.35, pr * 0.1, px, py, pr);
      g.addColorStop(0, mix(tint[0], 0.58));
      g.addColorStop(0.55, mix(tint[1], 0.42));
      g.addColorStop(1, mix(tint[2], 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(px, py, pr * 1.5, pr * 0.74, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (cl.family === 'tower' && dark > 0.3) {
      // Rain shaft under the anvil.
      const g = ctx.createLinearGradient(0, sy, 0, sy + w * 0.9);
      g.addColorStop(0, 'rgba(70,76,105,0.34)'); g.addColorStop(1, 'rgba(70,76,105,0)');
      ctx.fillStyle = g;
      ctx.fillRect(sx - w * 0.34, sy, w * 0.68, w * 0.9);
    }
  }
}

// Occasional lightning: a jagged bolt + screen flash, deterministic in time.
function drawLightning(ctx, cam, time) {
  const slot = Math.floor(time / 3.7);
  const phase = time - slot * 3.7;
  if (hash2(slot, 31) > 0.55 || phase > 0.22) return;
  const flash = phase < 0.07 ? 0.34 : 0.16;
  ctx.fillStyle = `rgba(225,232,255,${flash})`;
  ctx.fillRect(0, 0, cam.width, cam.height);
  const x0 = cam.width * (0.2 + hash2(slot, 32) * 0.6);
  ctx.strokeStyle = 'rgba(245,248,255,0.95)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  let x = x0, y = 40;
  ctx.moveTo(x, y);
  for (let i = 0; i < 7; i++) {
    x += (hash2(slot * 9 + i, 33) - 0.5) * 90;
    y += 52 + hash2(slot * 9 + i, 34) * 40;
    ctx.lineTo(x, y);
  }
  ctx.stroke();
}

// Rain streaks + fog wash, drawn over the world (called after terrain).
export function drawWeatherOverlay(ctx, cam, time, env) {
  const { width: W, height: H } = cam;
  if (env.weather.fog > 0) {
    const g = ctx.createLinearGradient(0, H * 0.25, 0, H);
    const a = env.weather.fog * 0.55;
    g.addColorStop(0, `rgba(214,220,228,${a * 0.35})`);
    g.addColorStop(1, `rgba(214,220,228,${a})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  const rain = env.weather.rain;
  if (rain <= 0) return;
  ctx.strokeStyle = `rgba(200,220,245,${0.28 + rain * 0.3})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  const slant = env.wind[0] * 1.6;
  const n = Math.floor(240 * rain);
  for (let i = 0; i < n; i++) {
    const seed = i * 13.73;
    const x = ((hash2(i, 41) * W + time * slant * 14) % (W + 60) + W + 60) % (W + 60) - 30;
    const y = ((hash2(i, 42) * H + time * (620 + hash2(i, 43) * 260)) % (H + 40)) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x + slant * 0.55, y + 17 + hash2(i, 44) * 12);
    void seed;
  }
  ctx.stroke();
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
