// render-cockpit.js — inside the Amberline: glareshield, six-pack of lit
// steam gauges, moving-map GPS, throttle quadrant, yoke and windshield frame.

import { clamp } from './world-terrain.js';
import { headingDeg } from './flight-model.js';

// One round gauge: bezel, tick ring, needle, digital readout, label.
function gauge(ctx, x, y, r, value, min, max, label, unit, redFrom = null) {
  const bezel = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r);
  bezel.addColorStop(0, '#4a4e58'); bezel.addColorStop(0.85, '#23262e'); bezel.addColorStop(1, '#101216');
  ctx.fillStyle = bezel;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,90,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  const face = ctx.createRadialGradient(x, y, r * 0.1, x, y, r * 0.88);
  face.addColorStop(0, '#1d2733'); face.addColorStop(1, '#0c1219');
  ctx.fillStyle = face;
  ctx.beginPath(); ctx.arc(x, y, r * 0.87, 0, Math.PI * 2); ctx.fill();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  for (let i = 0; i <= 10; i++) {
    const ang = a0 + (a1 - a0) * i / 10;
    const big = i % 5 === 0;
    ctx.strokeStyle = redFrom !== null && min + (max - min) * i / 10 >= redFrom
      ? '#ff5545' : 'rgba(255,236,200,0.85)';
    ctx.lineWidth = big ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(ang) * r * (big ? 0.62 : 0.7), y + Math.sin(ang) * r * (big ? 0.62 : 0.7));
    ctx.lineTo(x + Math.cos(ang) * r * 0.8, y + Math.sin(ang) * r * 0.8);
    ctx.stroke();
  }
  const t = clamp((value - min) / (max - min), 0, 1);
  const ang = a0 + (a1 - a0) * t;
  ctx.strokeStyle = '#ffb347'; ctx.lineWidth = Math.max(2, r * 0.055);
  ctx.beginPath(); ctx.moveTo(x - Math.cos(ang) * r * 0.18, y - Math.sin(ang) * r * 0.18);
  ctx.lineTo(x + Math.cos(ang) * r * 0.72, y + Math.sin(ang) * r * 0.72); ctx.stroke();
  ctx.fillStyle = '#e8e2d2';
  ctx.beginPath(); ctx.arc(x, y, r * 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd9a0'; ctx.textAlign = 'center';
  ctx.font = `700 ${Math.max(10, r * 0.3)}px "Avenir Next", sans-serif`;
  ctx.fillText(Math.round(value).toString(), x, y + r * 0.52);
  ctx.fillStyle = 'rgba(255,220,170,0.75)';
  ctx.font = `600 ${Math.max(8, r * 0.19)}px "Avenir Next", sans-serif`;
  ctx.fillText(`${label} ${unit}`, x, y + r * 0.74);
}

// Attitude indicator with a real horizon bar that rolls and pitches.
function attitude(ctx, x, y, r, a) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r * 0.9, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y); ctx.rotate(a.roll);
  const pitchPx = clamp(a.pitch, -0.6, 0.6) * r * 1.15;
  ctx.fillStyle = '#3d6ea8'; ctx.fillRect(-r * 1.4, -r * 1.4 + pitchPx, r * 2.8, r * 1.4);
  ctx.fillStyle = '#8a5a38'; ctx.fillRect(-r * 1.4, pitchPx, r * 2.8, r * 1.4);
  ctx.fillStyle = '#fff3d6'; ctx.fillRect(-r * 1.4, pitchPx - 1.4, r * 2.8, 2.8);
  ctx.strokeStyle = 'rgba(255,243,214,0.8)'; ctx.lineWidth = 1.6;
  for (const d of [-0.5, -0.25, 0.25, 0.5]) {
    const yy = pitchPx + d * r * 1.15;
    ctx.beginPath(); ctx.moveTo(-r * 0.32, yy); ctx.lineTo(r * 0.32, yy); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,190,90,0.4)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r * 0.9, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.2, y); ctx.lineTo(x - r * 0.2, y + r * 0.14);
  ctx.moveTo(x + r * 0.62, y); ctx.lineTo(x + r * 0.2, y); ctx.lineTo(x + r * 0.2, y + r * 0.14);
  ctx.stroke();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
}

// Full cockpit overlay. state carries score/ring info for the GPS page.
export function drawCockpit(ctx, W, H, a, state, time) {
  // Windshield pillars + centre post.
  ctx.fillStyle = 'rgba(26,24,32,0.96)';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(W * 0.085, 0); ctx.lineTo(W * 0.16, H * 0.62); ctx.lineTo(0, H * 0.72);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W, 0); ctx.lineTo(W * 0.915, 0); ctx.lineTo(W * 0.84, H * 0.62); ctx.lineTo(W, H * 0.72);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, W, H * 0.045);
  // Sun visors.
  ctx.fillStyle = 'rgba(40,36,44,0.92)';
  ctx.fillRect(W * 0.24, H * 0.045, W * 0.17, H * 0.075);
  ctx.fillRect(W * 0.59, H * 0.045, W * 0.17, H * 0.075);
  // Prop arc ghosting across the glass.
  ctx.strokeStyle = 'rgba(240,228,205,0.13)'; ctx.lineWidth = 26;
  ctx.beginPath(); ctx.arc(W / 2, H * 0.52, H * 0.34, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  ctx.strokeStyle = 'rgba(60,44,36,0.20)'; ctx.lineWidth = 7;
  for (let i = 0; i < 3; i++) {
    const ang = a.propAngle + i * Math.PI * 2 / 3;
    ctx.beginPath(); ctx.moveTo(W / 2, H * 0.52);
    ctx.lineTo(W / 2 + Math.cos(ang) * H * 0.33, H * 0.52 + Math.sin(ang) * H * 0.33);
    ctx.stroke();
  }
  // Glareshield + panel.
  const panelY = H * 0.615;
  const panel = ctx.createLinearGradient(0, panelY, 0, H);
  panel.addColorStop(0, '#2e3038'); panel.addColorStop(0.12, '#1e2026'); panel.addColorStop(1, '#121317');
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, panelY + 26);
  ctx.quadraticCurveTo(W / 2, panelY - 34, W, panelY + 26);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,90,0.28)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, panelY + 26); ctx.quadraticCurveTo(W / 2, panelY - 34, W, panelY + 26);
  ctx.stroke();
  // Panel placard.
  ctx.fillStyle = '#ffb347'; ctx.textAlign = 'center';
  ctx.font = `800 ${Math.round(H * 0.021)}px "Avenir Next", sans-serif`;
  ctx.fillText(`AMBERLINE  ·  ${(a.plane?.name ?? 'AM-09 Kestrel').toUpperCase()}`, W * 0.5, panelY + 17);

  const r = H * 0.071;
  const gy = panelY + H * 0.128;
  gauge(ctx, W * 0.315, gy, r, a.speed * 3.6, 0, 320, 'SPEED', 'km/h', 285);
  attitude(ctx, W * 0.435, gy, r, a);
  gauge(ctx, W * 0.555, gy, r, Math.max(0, a.y), 0, 2400, 'ALT', 'm');
  gauge(ctx, W * 0.675, gy, r, headingDeg(a), 0, 360, 'HDG', '°');
  const gy2 = gy + H * 0.152;
  gauge(ctx, W * 0.315, gy2, r * 0.82, a.vy * 60, -900, 900, 'CLIMB', 'm/min');
  gauge(ctx, W * 0.435, gy2, r * 0.82, a.throttle * 27, 0, 27, 'RPM', '×100', 25);
  gauge(ctx, W * 0.555, gy2, r * 0.82, a.fuel / Math.max(1, a.fuelCap ?? 100) * 100, 0, 100, 'FUEL', '%');
  gauge(ctx, W * 0.675, gy2, r * 0.82, a.gForce, 0, 4, 'LOAD', 'g', 3.2);

  drawGps(ctx, W * 0.082, panelY + H * 0.075, W * 0.128, H * 0.27, a, state);
  drawQuadrant(ctx, W * 0.795, panelY + H * 0.06, W * 0.13, H * 0.29, a, time);
  drawYoke(ctx, W * 0.5, H * 1.005, H * 0.17, a);
  drawAnnunciators(ctx, W, panelY, a, time);
}

// Moving-map GPS: valley, river, town, course rings, own ship.
function drawGps(ctx, x, y, w, h, a, state) {
  ctx.fillStyle = '#0b141c';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(120,220,255,0.4)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.clip();
  const scale = w / 5200;
  const px = (wx) => x + w / 2 + (wx - a.x) * scale;
  const py = (wz) => y + h / 2 + (wz - a.z) * scale;
  ctx.fillStyle = '#14301f'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(90,170,230,0.85)'; ctx.lineWidth = 4;
  ctx.beginPath();
  for (let wz = a.z - 3200; wz <= a.z + 3200; wz += 160) {
    const wx = -1500 + 560 * Math.sin(wz / 1500) + 240 * Math.sin(wz / 613);
    if (wz === a.z - 3200) ctx.moveTo(px(wx), py(wz)); else ctx.lineTo(px(wx), py(wz));
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,200,120,0.8)';
  ctx.fillRect(px(-490), py(-8), 980 * scale, Math.max(2, 16 * scale));
  ctx.fillStyle = 'rgba(255,170,110,0.55)';
  ctx.beginPath(); ctx.arc(px(1150), py(-950), 480 * scale, 0, Math.PI * 2); ctx.fill();
  state.rings.forEach((ring, i) => {
    ctx.strokeStyle = ring.passed ? '#51ff9a' : i === state.nextRing ? '#ffcf5e' : 'rgba(255,190,90,0.55)';
    ctx.lineWidth = i === state.nextRing ? 3 : 1.8;
    ctx.beginPath(); ctx.arc(px(ring.x), py(ring.z), Math.max(3.4, ring.radius * scale), 0, Math.PI * 2); ctx.stroke();
  });
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2); ctx.rotate(a.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(6.5, 8); ctx.lineTo(0, 4); ctx.lineTo(-6.5, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = '#9fe8ff'; ctx.textAlign = 'left';
  ctx.font = '700 12px "Avenir Next", sans-serif';
  ctx.fillText('GPS · AMBER VALLEY', x + 10, y + 18);
}

// Throttle quadrant with lever, mixture knob and gear handle lights.
function drawQuadrant(ctx, x, y, w, h, a, time) {
  ctx.fillStyle = '#17191f';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,90,0.3)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#ffd9a0'; ctx.textAlign = 'center';
  ctx.font = '700 12px "Avenir Next", sans-serif';
  ctx.fillText('THROTTLE', x + w / 2, y + 20);
  const trackY = y + 34, trackH = h - 96;
  ctx.fillStyle = '#0c0e12';
  ctx.beginPath(); ctx.roundRect(x + w / 2 - 9, trackY, 18, trackH, 9); ctx.fill();
  for (let i = 0; i <= 4; i++) {
    ctx.fillStyle = 'rgba(255,220,170,0.6)';
    ctx.fillRect(x + w / 2 + 14, trackY + trackH * i / 4, 10, 2);
  }
  const leverY = trackY + trackH * (1 - a.throttle);
  ctx.strokeStyle = '#c8ccd2'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(x + w / 2, trackY + trackH); ctx.lineTo(x + w / 2, leverY); ctx.stroke();
  const knob = ctx.createRadialGradient(x + w / 2 - 4, leverY - 4, 2, x + w / 2, leverY, 15);
  knob.addColorStop(0, '#4a4e58'); knob.addColorStop(1, '#14161a');
  ctx.fillStyle = knob;
  ctx.beginPath(); ctx.arc(x + w / 2, leverY, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffb347'; ctx.font = '800 13px "Avenir Next", sans-serif';
  ctx.fillText(`${Math.round(a.throttle * 100)}%`, x + w / 2, y + h - 40);
  // Gear lights: three greens when down and locked.
  const gearColour = a.gearDown ? '#51ff9a' : (Math.sin(time * 6) > 0 ? '#ffb347' : '#5a4a30');
  [-26, 0, 26].forEach((dx) => {
    ctx.fillStyle = gearColour;
    ctx.beginPath(); ctx.arc(x + w / 2 + dx, y + h - 18, 7, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = 'rgba(255,220,170,0.75)'; ctx.font = '600 10px "Avenir Next", sans-serif';
  ctx.fillText(a.gearDown ? 'GEAR DOWN' : 'GEAR UP', x + w / 2, y + h - 30 + 26);
}

// Ram's-horn yoke that rolls with the ailerons and pushes with pitch.
function drawYoke(ctx, x, y, r, a) {
  ctx.save();
  ctx.translate(x, y - a.pitch * r * 0.5); ctx.rotate(-a.roll * 0.8);
  ctx.strokeStyle = '#23262e'; ctx.lineWidth = r * 0.16; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, r * 0.9); ctx.lineTo(0, -r * 0.1); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-r * 1.05, -r * 0.55);
  ctx.quadraticCurveTo(-r * 1.1, r * 0.12, -r * 0.42, r * 0.05);
  ctx.lineTo(r * 0.42, r * 0.05);
  ctx.quadraticCurveTo(r * 1.1, r * 0.12, r * 1.05, -r * 0.55);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,190,90,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r * 1.05, -r * 0.55);
  ctx.quadraticCurveTo(-r * 1.1, r * 0.12, -r * 0.42, r * 0.05); ctx.stroke();
  ctx.fillStyle = '#2e3038';
  ctx.beginPath(); ctx.roundRect(-r * 0.34, -r * 0.16, r * 0.68, r * 0.4, 8); ctx.fill();
  ctx.fillStyle = '#ffb347'; ctx.textAlign = 'center';
  ctx.font = `800 ${Math.round(r * 0.22)}px "Avenir Next", sans-serif`;
  ctx.fillText('AM', 0, r * 0.12);
  ctx.restore();
}

// Warning annunciators along the glareshield.
function drawAnnunciators(ctx, W, panelY, a, time) {
  const lamps = [
    { label: 'STALL', on: a.stalled, colour: '#ff4438' },
    { label: 'GEAR', on: !a.gearDown && a.y < 260, colour: '#ffb347' },
    { label: 'FUEL', on: a.fuel < 18, colour: '#ffb347' },
    { label: 'ENGINE', on: !a.engineOn, colour: '#ff4438' },
  ];
  lamps.forEach((lamp, i) => {
    const x = W * 0.5 + (i - 1.5) * 92, y = panelY + 46;
    const lit = lamp.on && Math.sin(time * 9) > -0.35;
    ctx.fillStyle = lit ? lamp.colour : 'rgba(60,58,66,0.9)';
    ctx.beginPath(); ctx.roundRect(x - 40, y - 13, 80, 26, 6); ctx.fill();
    ctx.fillStyle = lit ? '#1c0f08' : 'rgba(200,190,175,0.55)';
    ctx.textAlign = 'center'; ctx.font = '800 13px "Avenir Next", sans-serif';
    ctx.fillText(lamp.label, x, y + 4.5);
  });
}
