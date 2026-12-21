// camera.js — chase / cockpit / orbit camera and the pinhole projection every
// renderer shares. World: x east, y up, z south; heading 0 = north, clockwise.

export function makeCamera(width, height) {
  return {
    width, height, focal: (height / 2) / Math.tan(0.54),   // ~62° vertical FOV
    pos: [0, 0, 0], heading: 0, pitch: 0, roll: 0,
    fwd: [0, 0, -1], right: [1, 0, 0], up: [0, 1, 0],
    lookYaw: 0, lookPitch: 0,                              // mouse-drag offset
  };
}

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const m = Math.hypot(...a) || 1; return a.map((c) => c / m); };

// Rebuild basis vectors from heading/pitch/roll (+ mouse look offset).
export function aimCamera(cam, pos, heading, pitch, roll) {
  cam.pos = pos; cam.heading = heading + cam.lookYaw;
  cam.pitch = pitch + cam.lookPitch; cam.roll = roll;
  const ch = Math.cos(cam.heading), sh = Math.sin(cam.heading);
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  cam.fwd = [sh * cp, sp, -ch * cp];
  const right0 = norm([-cam.fwd[2], 0, cam.fwd[0]]);
  const up0 = cross(right0, cam.fwd);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  cam.right = right0.map((c, i) => c * cr + up0[i] * sr);
  cam.up = up0.map((c, i) => c * cr - right0[i] * sr);
}

// World point -> camera space [right, up, depth]. Depth <= 0 is behind.
export function toCamera(cam, x, y, z) {
  const dx = x - cam.pos[0], dy = y - cam.pos[1], dz = z - cam.pos[2];
  return [
    dx * cam.right[0] + dy * cam.right[1] + dz * cam.right[2],
    dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2],
    dx * cam.fwd[0] + dy * cam.fwd[1] + dz * cam.fwd[2],
  ];
}

// Camera-space point -> screen pixels (call only when depth > near).
export function toScreen(cam, c) {
  return [cam.width / 2 + (c[0] / c[2]) * cam.focal,
          cam.height / 2 - (c[1] / c[2]) * cam.focal, c[2]];
}

export function project(cam, x, y, z) {
  const c = toCamera(cam, x, y, z);
  return c[2] > 0.5 ? toScreen(cam, c) : null;
}

// Clip a camera-space polygon against the near plane (Sutherland–Hodgman).
export function clipNear(poly, near = 2.5) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ain = a[2] > near, bin = b[2] > near;
    if (ain) out.push(a);
    if (ain !== bin) {
      const t = (near - a[2]) / (b[2] - a[2]);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, near]);
    }
  }
  return out;
}

// Fill a world-space polygon; returns its mean depth, or -1 if culled.
export function fillPoly(ctx, cam, pts, fill) {
  const camPts = clipNear(pts.map((p) => toCamera(cam, p[0], p[1], p[2])));
  if (camPts.length < 3) return -1;
  ctx.beginPath();
  camPts.forEach((c, i) => {
    const s = toScreen(cam, c);
    if (i === 0) ctx.moveTo(s[0], s[1]); else ctx.lineTo(s[0], s[1]);
  });
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  return camPts.reduce((sum, c) => sum + c[2], 0) / camPts.length;
}

// Blend an [r,g,b] colour toward the haze by distance — aerial perspective.
// Haze colour and fog density follow the sortie's time of day and weather.
export const HAZE = [246, 178, 128];
let fogDensity = 0;
export function setHaze(rgb, fog = 0) {
  HAZE[0] = rgb[0]; HAZE[1] = rgb[1]; HAZE[2] = rgb[2];
  fogDensity = fog;
}
export function hazed(rgb, depth, strength = 1) {
  const range = 5200 - fogDensity * 3900;
  const t = Math.min(1, Math.pow(Math.max(0, depth) / range, 1.35)) * (0.82 + fogDensity * 0.16) * strength;
  const r = Math.round(rgb[0] + (HAZE[0] - rgb[0]) * t);
  const g = Math.round(rgb[1] + (HAZE[1] - rgb[1]) * t);
  const b = Math.round(rgb[2] + (HAZE[2] - rgb[2]) * t);
  return `rgb(${r},${g},${b})`;
}

export function shade(rgb, f) {
  return [Math.min(255, rgb[0] * f), Math.min(255, rgb[1] * f), Math.min(255, rgb[2] * f)];
}
