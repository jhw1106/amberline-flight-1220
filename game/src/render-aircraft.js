// render-aircraft.js — all six club aircraft from chase view: each fleet
// entry's livery, wing planform (low / biplane / high / gull / glider),
// tail, floats or gear, bubble canopy with a pilot, spinning prop disc(s),
// flaps that droop with the gear, nav lights and exhaust shimmer.

import { clamp } from './world-terrain.js';
import { FLEET } from './fleet.js';

// Draw the aircraft centred at (cx, cy); scale = wingspan in pixels.
export function drawChaseAircraft(ctx, cx, cy, span, a, time) {
  const plane = a.plane ?? FLEET[0];
  const C = plane.colours;
  const u = span / 100;                       // design unit: span = 100u
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-a.roll * 0.92);
  ctx.scale(1, 1 - Math.abs(a.pitch) * 0.22);
  const gearDrop = a.gearDown ? 1 : 0;
  const chordK = plane.wing === 'glider' ? 0.55 : plane.wing === 'biplane' ? 1.18 : 1;

  // Propeller disc at the nose (far end, drawn first).
  const noseY = -34 * u;
  const propR = 15 * u;
  const disc = ctx.createRadialGradient(0, noseY, propR * 0.1, 0, noseY, propR);
  disc.addColorStop(0, 'rgba(240,230,210,0.30)');
  disc.addColorStop(0.8, 'rgba(220,205,180,0.16)');
  disc.addColorStop(1, 'rgba(220,205,180,0)');
  ctx.fillStyle = disc;
  ctx.beginPath(); ctx.ellipse(0, noseY, propR, propR * 0.94, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,210,0.35)'; ctx.lineWidth = Math.max(1, 0.5 * u);
  ctx.beginPath(); ctx.ellipse(0, noseY, propR, propR * 0.94, 0, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 3; i++) {               // blurred blade ghosts
    const ang = a.propAngle + i * Math.PI * 2 / 3;
    ctx.strokeStyle = 'rgba(60,44,36,0.34)';
    ctx.lineWidth = Math.max(1.2, 1.7 * u);
    ctx.beginPath(); ctx.moveTo(0, noseY);
    ctx.lineTo(Math.cos(ang) * propR * 0.96, noseY + Math.sin(ang) * propR * 0.9);
    ctx.stroke();
  }

  // Main wing: tapered, slight dihedral, teal tips with amber bands.
  const wing = (side) => {
    const tipX = side * 50 * u, tipY = -7.5 * u;
    const grad = ctx.createLinearGradient(0, -16 * u, 0, 6 * u);
    grad.addColorStop(0, C.body); grad.addColorStop(0.55, C.body); grad.addColorStop(1, C.shade);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * 4 * u, -15 * u);
    ctx.lineTo(tipX, tipY - 4.6 * u);
    ctx.quadraticCurveTo(side * 52 * u, tipY, tipX, tipY + 3.4 * u);
    ctx.lineTo(side * 5 * u, 4.5 * u);
    ctx.closePath(); ctx.fill();
    // Accent tip cap + cheatline band.
    ctx.fillStyle = C.accent;
    ctx.beginPath();
    ctx.moveTo(side * 41 * u, -10.6 * u); ctx.lineTo(tipX, tipY - 4.6 * u);
    ctx.quadraticCurveTo(side * 52 * u, tipY, tipX, tipY + 3.4 * u);
    ctx.lineTo(side * 41 * u, -0.6 * u); ctx.closePath(); ctx.fill();
    ctx.fillStyle = C.cheat;
    ctx.beginPath();
    ctx.moveTo(side * 37.5 * u, -11.4 * u); ctx.lineTo(side * 41 * u, -10.6 * u);
    ctx.lineTo(side * 41 * u, -0.6 * u); ctx.lineTo(side * 37.5 * u, -1.4 * u);
    ctx.closePath(); ctx.fill();
    // Aileron hinge line + flap, drooping when the gear is down.
    ctx.strokeStyle = 'rgba(120,90,50,0.55)'; ctx.lineWidth = Math.max(1, 0.42 * u);
    ctx.beginPath();
    ctx.moveTo(side * 14 * u, 1.8 * u); ctx.lineTo(side * 40 * u, -2.2 * u); ctx.stroke();
    ctx.fillStyle = 'rgba(216,190,140,0.9)';
    ctx.beginPath();
    ctx.moveTo(side * 8 * u, 3.4 * u); ctx.lineTo(side * 22 * u, 0.6 * u);
    ctx.lineTo(side * 22 * u, (0.6 + gearDrop * 2.6) * u);
    ctx.lineTo(side * 8 * u, (3.4 + gearDrop * 2.6) * u);
    ctx.closePath(); ctx.fill();
    // Registration letters on the wing.
    ctx.save();
    ctx.translate(side * 27 * u, -5.4 * u); ctx.rotate(side * -0.1);
    ctx.fillStyle = C.accent;
    ctx.globalAlpha = 0.9;
    ctx.font = `800 ${5.6 * u}px "Avenir Next", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(side < 0 ? plane.reg[0] : plane.reg[1], 0, 0);
    ctx.globalAlpha = 1;
    ctx.restore();
    // Nav light: red left, green right, with halo.
    const nav = side < 0 ? '#ff4438' : '#38ff88';
    const glow = ctx.createRadialGradient(tipX, tipY, 0, tipX, tipY, 6 * u);
    glow.addColorStop(0, nav); glow.addColorStop(1, nav + '00');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(tipX, tipY, 6 * u, 0, Math.PI * 2); ctx.fill();
  };
  wing(-1); wing(1);
  drawWingVariant(ctx, u, plane, C, a, time, chordK);

  // Tailplane + fin with accent flash (twin fins / T-tail per fleet entry).
  ctx.fillStyle = C.body;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 2.4 * u, 24 * u); ctx.lineTo(side * 19 * u, 19.5 * u);
    ctx.lineTo(side * 19 * u, 24.5 * u); ctx.lineTo(side * 2.4 * u, 29 * u);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = C.accent;
    ctx.beginPath();
    ctx.moveTo(side * 15.5 * u, 20.4 * u); ctx.lineTo(side * 19 * u, 19.5 * u);
    ctx.lineTo(side * 19 * u, 24.5 * u); ctx.lineTo(side * 15.5 * u, 25.2 * u);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = C.body;
    if (plane.tail === 'twin') {          // fin on each tailplane tip
      ctx.fillStyle = C.accent;
      ctx.beginPath();
      ctx.moveTo(side * 17.4 * u, 25 * u); ctx.lineTo(side * 17.4 * u, 15 * u);
      ctx.quadraticCurveTo(side * 19 * u, 13.5 * u, side * 19.6 * u, 16 * u);
      ctx.lineTo(side * 19.6 * u, 25 * u); ctx.closePath(); ctx.fill();
      ctx.fillStyle = C.body;
    }
  }
  const finGrad = ctx.createLinearGradient(0, 6 * u, 0, 30 * u);
  finGrad.addColorStop(0, C.accent); finGrad.addColorStop(1, C.accent);
  ctx.fillStyle = finGrad;
  ctx.beginPath();
  ctx.moveTo(-1.7 * u, 30 * u); ctx.lineTo(-1.7 * u, 12 * u);
  ctx.quadraticCurveTo(0, 5.5 * u, 1.9 * u, 11 * u);
  ctx.lineTo(1.9 * u, 30 * u); ctx.closePath(); ctx.fill();
  ctx.fillStyle = C.cheat;
  ctx.beginPath();
  ctx.moveTo(-1.7 * u, 17 * u); ctx.lineTo(1.9 * u, 14.5 * u);
  ctx.lineTo(1.9 * u, 18.5 * u); ctx.lineTo(-1.7 * u, 21 * u);
  ctx.closePath(); ctx.fill();
  // Tail strobe.
  if (Math.sin(time * 7) > 0.86) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(0, 30.5 * u, 1.5 * u, 0, Math.PI * 2); ctx.fill();
  }

  // Fuselage: teardrop from spinner to tail, sunlit spine, shaded belly.
  const body = ctx.createLinearGradient(-8 * u, 0, 8 * u, 0);
  body.addColorStop(0, C.shade); body.addColorStop(0.32, C.body);
  body.addColorStop(0.62, C.body); body.addColorStop(1, C.shade);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -36 * u);
  ctx.bezierCurveTo(6.4 * u, -33 * u, 8.2 * u, -24 * u, 8.0 * u, -12 * u);
  ctx.bezierCurveTo(7.8 * u, 2 * u, 5.2 * u, 18 * u, 2.6 * u, 29 * u);
  ctx.lineTo(-2.6 * u, 29 * u);
  ctx.bezierCurveTo(-5.2 * u, 18 * u, -7.8 * u, 2 * u, -8.0 * u, -12 * u);
  ctx.bezierCurveTo(-8.2 * u, -24 * u, -6.4 * u, -33 * u, 0, -36 * u);
  ctx.closePath(); ctx.fill();
  // Amber cheatline sweeping to the tail.
  ctx.strokeStyle = C.cheat; ctx.lineWidth = Math.max(1.2, 1.5 * u);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 7.6 * u, -20 * u);
    ctx.bezierCurveTo(side * 7.9 * u, -4 * u, side * 5.4 * u, 14 * u, side * 2.8 * u, 27 * u);
    ctx.stroke();
  }
  // Engine cowling seams + exhaust stubs with heat shimmer.
  ctx.strokeStyle = 'rgba(110,82,48,0.6)'; ctx.lineWidth = Math.max(1, 0.4 * u);
  ctx.beginPath(); ctx.ellipse(0, -27 * u, 7.4 * u, 3.4 * u, 0, 0, Math.PI); ctx.stroke();
  ctx.fillStyle = '#5a4632';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(side * 6.8 * u, -21 * u, 1.1 * u, 2.2 * u, side * 0.3, 0, Math.PI * 2); ctx.fill();
  }
  // Spinner.
  const spinner = ctx.createRadialGradient(-1 * u, -35 * u, 0.4 * u, 0, -34 * u, 3.4 * u);
  spinner.addColorStop(0, '#fff6da'); spinner.addColorStop(1, '#c96a2c');
  ctx.fillStyle = spinner;
  ctx.beginPath(); ctx.ellipse(0, -34.4 * u, 2.9 * u, 3.6 * u, 0, 0, Math.PI * 2); ctx.fill();

  // Bubble canopy: sky reflection, frame, pilot with headset and scarf.
  const canopy = ctx.createLinearGradient(-6 * u, -18 * u, 6 * u, 2 * u);
  canopy.addColorStop(0, 'rgba(190,225,255,0.92)');
  canopy.addColorStop(0.45, 'rgba(90,140,190,0.88)');
  canopy.addColorStop(1, 'rgba(40,70,120,0.92)');
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.moveTo(0, -19 * u);
  ctx.bezierCurveTo(5.6 * u, -17 * u, 6.4 * u, -8 * u, 5.8 * u, 0);
  ctx.bezierCurveTo(5.2 * u, 5 * u, 2.6 * u, 7.5 * u, 0, 7.5 * u);
  ctx.bezierCurveTo(-2.6 * u, 7.5 * u, -5.2 * u, 5 * u, -5.8 * u, 0);
  ctx.bezierCurveTo(-6.4 * u, -8 * u, -5.6 * u, -17 * u, 0, -19 * u);
  ctx.closePath(); ctx.fill();
  // Pilot silhouette.
  ctx.fillStyle = '#31556b';
  ctx.beginPath(); ctx.arc(0, -4.5 * u, 3.1 * u, 0, Math.PI * 2); ctx.fill();      // helmet
  ctx.beginPath(); ctx.ellipse(0, 2.6 * u, 3.9 * u, 4.4 * u, 0, 0, Math.PI * 2); ctx.fill(); // shoulders
  ctx.strokeStyle = 'rgba(20,16,20,0.9)'; ctx.lineWidth = Math.max(1, 0.9 * u);
  ctx.beginPath(); ctx.arc(0, -4.5 * u, 3.3 * u, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke(); // headset band
  ctx.fillStyle = '#ffcf5e';                                                        // scarf knot
  ctx.beginPath(); ctx.arc(2.6 * u, 0.6 * u, 1.1 * u, 0, Math.PI * 2); ctx.fill();
  // Canopy frame + sun glint.
  ctx.strokeStyle = 'rgba(24,60,58,0.95)'; ctx.lineWidth = Math.max(1.2, 0.85 * u);
  ctx.beginPath();
  ctx.moveTo(0, -19 * u);
  ctx.bezierCurveTo(5.6 * u, -17 * u, 6.4 * u, -8 * u, 5.8 * u, 0);
  ctx.bezierCurveTo(5.2 * u, 5 * u, 2.6 * u, 7.5 * u, 0, 7.5 * u);
  ctx.bezierCurveTo(-2.6 * u, 7.5 * u, -5.2 * u, 5 * u, -5.8 * u, 0);
  ctx.bezierCurveTo(-6.4 * u, -8 * u, -5.6 * u, -17 * u, 0, -19 * u);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = Math.max(1, 1.1 * u);
  ctx.beginPath(); ctx.moveTo(-3.6 * u, -15 * u);
  ctx.quadraticCurveTo(-5 * u, -7 * u, -3.8 * u, -1 * u); ctx.stroke();

  // Landing gear: legs, spats and wheels when down — or the Heron's floats,
  // which never retract, plus a spray boom when crop dusting.
  if (plane.gear === 'floats') {
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#7c8894'; ctx.lineWidth = Math.max(1.3, 1.3 * u);
      ctx.beginPath(); ctx.moveTo(side * 6 * u, -6 * u); ctx.lineTo(side * 12 * u, 8 * u);
      ctx.moveTo(side * 6 * u, 6 * u); ctx.lineTo(side * 12 * u, 12 * u); ctx.stroke();
      const fg = ctx.createLinearGradient(side * 9 * u, 0, side * 15 * u, 0);
      fg.addColorStop(0, C.shade); fg.addColorStop(0.5, C.body); fg.addColorStop(1, C.accent);
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.ellipse(side * 12 * u, 4 * u, 3.1 * u, 17 * u, side * 0.03, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.cheat;
      ctx.beginPath(); ctx.ellipse(side * 12 * u, -9 * u, 2.6 * u, 4.5 * u, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (gearDrop > 0.05) {
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#8a8f96'; ctx.lineWidth = Math.max(1.4, 1.5 * u);
      ctx.beginPath(); ctx.moveTo(side * 9 * u, 1 * u);
      ctx.lineTo(side * 13.5 * u, 11 * u); ctx.stroke();
      ctx.fillStyle = C.accent;
      ctx.beginPath(); ctx.ellipse(side * 13.5 * u, 12.6 * u, 2.5 * u, 4.6 * u, side * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#22242a';
      ctx.beginPath(); ctx.ellipse(side * 13.5 * u, 15.4 * u, 2.1 * u, 2.9 * u, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c8ccd2';
      ctx.beginPath(); ctx.arc(side * 13.5 * u, 15.4 * u, 0.95 * u, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#8a8f96'; ctx.lineWidth = Math.max(1.2, 1.2 * u);
    ctx.beginPath(); ctx.moveTo(0, -22 * u); ctx.lineTo(0, -13 * u); ctx.stroke();
    ctx.fillStyle = '#22242a';
    ctx.beginPath(); ctx.ellipse(0, -11.6 * u, 1.5 * u, 2.2 * u, 0, 0, Math.PI * 2); ctx.fill();
  }

  // Crop-spray plume trailing the boom while X is held low.
  if (a.spraying) {
    for (const side of [-1, 1]) {
      const g = ctx.createLinearGradient(side * 20 * u, 8 * u, side * 30 * u, 46 * u);
      g.addColorStop(0, 'rgba(190,240,200,0.55)'); g.addColorStop(1, 'rgba(190,240,200,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(side * 8 * u, 7 * u); ctx.lineTo(side * 42 * u, 9 * u);
      ctx.lineTo(side * 52 * u, 48 * u); ctx.lineTo(side * 14 * u, 48 * u);
      ctx.closePath(); ctx.fill();
    }
  }

  // Wingtip vapour trails in a hard turn.
  if (Math.abs(a.roll) > 0.62 && a.speed > 52) {
    ctx.strokeStyle = 'rgba(255,244,224,0.4)';
    ctx.lineWidth = Math.max(1.4, 1.6 * u);
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 49 * u, -6 * u);
      ctx.quadraticCurveTo(side * 54 * u, 12 * u, side * 47 * u, 34 * u);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Planform variants drawn over the shared wing: the Sparrowhawk's upper
// wing and struts, the Heron's high wing on cabane struts, the Comet's twin
// nacelles with their own prop discs, the Falcon's gull kink, the
// Albatross's narrow-chord sailplane wing shading.
function drawWingVariant(ctx, u, plane, C, a, time, chordK) {
  void time; void chordK;
  if (plane.wing === 'biplane') {
    for (const side of [-1, 1]) {
      // Upper wing, slightly forward and staggered.
      const grad = ctx.createLinearGradient(0, -26 * u, 0, -8 * u);
      grad.addColorStop(0, C.body); grad.addColorStop(1, C.shade);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(side * 3 * u, -24 * u);
      ctx.lineTo(side * 47 * u, -18 * u);
      ctx.quadraticCurveTo(side * 50 * u, -15 * u, side * 47 * u, -11 * u);
      ctx.lineTo(side * 4 * u, -6 * u);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = C.accent;
      ctx.beginPath();
      ctx.moveTo(side * 39 * u, -19.4 * u); ctx.lineTo(side * 47 * u, -18 * u);
      ctx.quadraticCurveTo(side * 50 * u, -15 * u, side * 47 * u, -11 * u);
      ctx.lineTo(side * 39 * u, -9.6 * u); ctx.closePath(); ctx.fill();
      // Interplane struts + rigging wires.
      ctx.strokeStyle = 'rgba(70,50,40,0.85)'; ctx.lineWidth = Math.max(1.1, 1.1 * u);
      for (const sx of [16, 32]) {
        ctx.beginPath(); ctx.moveTo(side * sx * u, -13 * u); ctx.lineTo(side * sx * u, -4 * u); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(60,45,40,0.4)'; ctx.lineWidth = Math.max(0.7, 0.5 * u);
      ctx.beginPath();
      ctx.moveTo(side * 16 * u, -13 * u); ctx.lineTo(side * 32 * u, -4 * u);
      ctx.moveTo(side * 32 * u, -13 * u); ctx.lineTo(side * 16 * u, -4 * u);
      ctx.stroke();
    }
    // Roundels on the upper wing.
    for (const side of [-1, 1]) {
      ctx.fillStyle = C.accent;
      ctx.beginPath(); ctx.arc(side * 30 * u, -14.5 * u, 4.6 * u, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fdf6e3';
      ctx.beginPath(); ctx.arc(side * 30 * u, -14.5 * u, 2.9 * u, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.accent;
      ctx.beginPath(); ctx.arc(side * 30 * u, -14.5 * u, 1.4 * u, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (plane.wing === 'high') {
    // Cabane struts up to the parasol wing line + wing-walk stripes.
    ctx.strokeStyle = 'rgba(60,80,100,0.9)'; ctx.lineWidth = Math.max(1.2, 1.3 * u);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 5 * u, -8 * u); ctx.lineTo(side * 15 * u, -13 * u);
      ctx.moveTo(side * 5 * u, 2 * u); ctx.lineTo(side * 15 * u, -4 * u);
      ctx.stroke();
      ctx.fillStyle = 'rgba(40,50,60,0.35)';
      ctx.fillRect(side > 0 ? 8 * u : -20 * u, -12.5 * u, 12 * u, 3 * u);
    }
  }
  if (plane.engines === 2) {
    // Twin nacelles on the wing, each with its own spinning prop disc.
    for (const side of [-1, 1]) {
      const nx = side * 21 * u, ny = -13 * u;
      const disc = ctx.createRadialGradient(nx, ny - 6 * u, 1, nx, ny - 6 * u, 10.5 * u);
      disc.addColorStop(0, 'rgba(240,230,210,0.3)'); disc.addColorStop(1, 'rgba(220,205,180,0)');
      ctx.fillStyle = disc;
      ctx.beginPath(); ctx.ellipse(nx, ny - 6 * u, 10.5 * u, 9.8 * u, 0, 0, Math.PI * 2); ctx.fill();
      const ng = ctx.createLinearGradient(nx - 4 * u, 0, nx + 4 * u, 0);
      ng.addColorStop(0, C.shade); ng.addColorStop(0.5, C.body); ng.addColorStop(1, C.shade);
      ctx.fillStyle = ng;
      ctx.beginPath(); ctx.ellipse(nx, ny + 2 * u, 4.3 * u, 11 * u, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.accent;
      ctx.beginPath(); ctx.ellipse(nx, ny - 7.5 * u, 3.4 * u, 2.6 * u, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(60,44,36,0.4)'; ctx.lineWidth = Math.max(1, 1.3 * u);
      for (let i = 0; i < 3; i++) {
        const ang = a.propAngle * 1.13 + i * Math.PI * 2 / 3 + side;
        ctx.beginPath(); ctx.moveTo(nx, ny - 6 * u);
        ctx.lineTo(nx + Math.cos(ang) * 10 * u, ny - 6 * u + Math.sin(ang) * 9.4 * u);
        ctx.stroke();
      }
    }
  }
  if (plane.wing === 'gull') {
    // Inverted-gull centre section shading + gold racing stripes.
    ctx.strokeStyle = C.cheat; ctx.lineWidth = Math.max(1.4, 2 * u);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 5 * u, -13 * u);
      ctx.quadraticCurveTo(side * 18 * u, -8 * u, side * 46 * u, -9.5 * u);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(side * 5 * u, -9 * u);
      ctx.quadraticCurveTo(side * 18 * u, -4.5 * u, side * 44 * u, -5.5 * u);
      ctx.stroke();
    }
  }
  if (plane.wing === 'glider') {
    // Sailplane winglets + registration along the long wing.
    for (const side of [-1, 1]) {
      ctx.fillStyle = C.accent;
      ctx.beginPath();
      ctx.moveTo(side * 46 * u, -10 * u); ctx.lineTo(side * 51 * u, -13 * u);
      ctx.lineTo(side * 51 * u, -6 * u); ctx.lineTo(side * 46 * u, -4 * u);
      ctx.closePath(); ctx.fill();
    }
  }
}

// Exhaust puffs + ring-burst particles share one tiny particle pool.
export class Particles {
  constructor() { this.list = []; }
  burst(x, y, colour, n = 26, speed = 260) {
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.85);
      this.list.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - 40,
        life: 0.9 + Math.random() * 0.5, age: 0, colour, r: 2 + Math.random() * 3.4 });
    }
  }
  step(ctx, dt) {
    this.list = this.list.filter((p) => (p.age += dt) < p.life);
    for (const p of this.list) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; p.vx *= 0.985;
      const alpha = clamp(1 - p.age / p.life, 0, 1);
      ctx.fillStyle = p.colour + Math.round(alpha * 255).toString(16).padStart(2, '0');
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
  }
}
