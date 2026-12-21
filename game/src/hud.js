// hud.js — glass-panel flight HUD: compass tape, speed/altitude tapes,
// score and ring progress, next-gate director, circular minimap, warnings.

import { clamp, terrainHeight, WORLD } from './world-terrain.js';
import { headingDeg } from './flight-model.js';
import { toCamera, toScreen } from './camera.js';

const GLASS = 'rgba(18,16,30,0.58)';
const EDGE = 'rgba(255,190,90,0.5)';
const INK = '#fff3d6';
const AMBER = '#ffb347';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = GLASS;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 1.3; ctx.stroke();
}

function text(ctx, str, x, y, size, colour = INK, align = 'left', weight = 700) {
  ctx.fillStyle = colour; ctx.textAlign = align;
  ctx.font = `${weight} ${size}px "Avenir Next", "Segoe UI", sans-serif`;
  ctx.fillText(str, x, y);
}

// Full HUD for chase view (cockpit view uses its own gauges + slim HUD).
// state carries env (time/weather/difficulty), fault state and toasts.
export function drawHud(ctx, W, H, a, state, cam, time, slim = false) {
  const mods = state.mods ?? {};
  drawCompassTape(ctx, W, a, mods.compassDrift ?? 0);
  if (!slim) {
    const shownSpeed = Math.max(0, a.speed * 3.6 + (mods.speedErr ?? 0));
    drawTape(ctx, 26, H * 0.30, H * 0.40, shownSpeed, 55, 'km/h', 'SPEED', 285);
    drawTape(ctx, W - 96, H * 0.30, H * 0.40, a.y, 160, 'm', 'ALT', null);
    drawSystemsPanel(ctx, W, H, a, state);
    drawMinimap(ctx, 96, H - 104, 78, a, state);
    drawSortiePanel(ctx, W, H, a, state);
  }
  drawScorePanel(ctx, a, state);
  drawDirector(ctx, W, H, a, state, cam, time);
  drawWarnings(ctx, W, H, a, state, time, slim);
  drawFaultBanner(ctx, W, H, state, time);
  drawToast(ctx, W, H, state, time);
  if (state.message && time < state.messageUntil) {
    const fade = clamp((state.messageUntil - time) / 0.5, 0, 1);
    ctx.save(); ctx.globalAlpha = fade;
    text(ctx, state.message, W / 2, H * 0.205, 30, '#ffd98a', 'center', 800);
    if (state.subMessage) text(ctx, state.subMessage, W / 2, H * 0.205 + 30, 17, INK, 'center', 600);
    ctx.restore();
  }
}

function drawCompassTape(ctx, W, a, drift = 0) {
  const w = 460, x = W / 2 - w / 2, y = 18, h = 44;
  panel(ctx, x, y, w, h);
  const hdg = (headingDeg(a) + drift + 360) % 360;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.clip();
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -70; d <= 70; d += 5) {
    const deg = ((Math.round(hdg / 5) * 5 + d) % 360 + 360) % 360;
    const sx = W / 2 + (d - (hdg - Math.round(hdg / 5) * 5)) * 3.1;
    const big = deg % 45 === 0;
    ctx.strokeStyle = big ? AMBER : 'rgba(255,243,214,0.55)';
    ctx.lineWidth = big ? 2.2 : 1.2;
    ctx.beginPath(); ctx.moveTo(sx, y + h - 6); ctx.lineTo(sx, y + h - (big ? 20 : 13)); ctx.stroke();
    if (big) text(ctx, names[deg], sx, y + 21, 16, AMBER, 'center', 800);
    else if (deg % 15 === 0) text(ctx, String(Math.round(deg / 10)).padStart(2, '0'), sx, y + 19, 12, INK, 'center', 600);
  }
  ctx.restore();
  ctx.fillStyle = '#ffcf5e';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 9, y - 2); ctx.lineTo(W / 2 + 9, y - 2); ctx.lineTo(W / 2, y + 10);
  ctx.closePath(); ctx.fill();
  text(ctx, `${String(Math.round(hdg)).padStart(3, '0')}°`, W / 2, y + h + 21, 16, INK, 'center', 800);
}

// Vertical scrolling tape (speed left, altitude right).
function drawTape(ctx, x, y, h, value, span, unit, label, redAbove) {
  const w = 70;
  panel(ctx, x, y, w, h);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.clip();
  const step = span / 8;
  const base = Math.floor(value / step) * step;
  for (let v = base - span / 2; v <= base + span / 2 + step; v += step) {
    if (v < 0) continue;
    const sy = y + h / 2 - (v - value) / span * h;
    const red = redAbove !== null && v >= redAbove;
    ctx.strokeStyle = red ? '#ff5545' : 'rgba(255,243,214,0.6)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x + w - 16, sy); ctx.lineTo(x + w - 5, sy); ctx.stroke();
    text(ctx, String(Math.round(v)), x + w - 21, sy + 5, 13, red ? '#ff8a7a' : INK, 'right', 600);
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,154,60,0.92)';
  ctx.beginPath(); ctx.roundRect(x + 4, y + h / 2 - 17, w - 8, 34, 8); ctx.fill();
  text(ctx, String(Math.round(value)), x + w / 2, y + h / 2 + 7, 21, '#2c1503', 'center', 800);
  text(ctx, `${label} ${unit}`, x + w / 2, y - 9, 12, AMBER, 'center', 800);
}

function drawScorePanel(ctx, a, state) {
  panel(ctx, 24, 18, 292, 104);
  const kind = state.course?.kind ? ` · ${state.course.kind.toUpperCase()}` : '';
  text(ctx, `${state.courseName.toUpperCase()}${kind}`, 42, 46, 13.5, AMBER, 'left', 800);
  text(ctx, `SCORE ${state.score.toLocaleString('en-US')}`, 42, 76, 25, INK, 'left', 800);
  const done = state.rings.filter((r) => r.passed).length;
  text(ctx, `RINGS ${done}/${state.rings.length}`, 42, 102, 15, '#ffd9a0', 'left', 700);
  // Ring progress pips.
  state.rings.forEach((ring, i) => {
    const px = 150 + i * 13.5;
    if (px > 300) return;
    ctx.fillStyle = ring.passed ? '#51ff9a' : i === state.nextRing ? '#ffcf5e' : 'rgba(255,220,170,0.35)';
    ctx.beginPath(); ctx.arc(px, 96, i === state.nextRing ? 5.4 : 4.2, 0, Math.PI * 2); ctx.fill();
  });
  const t = state.elapsed;
  text(ctx, `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`,
    298, 46, 17, INK, 'right', 700);
}

function drawSystemsPanel(ctx, W, H, a, state) {
  const x = W - 276, y = 18, w = 252, h = 104;
  panel(ctx, x, y, w, h);
  text(ctx, 'THROTTLE', x + 18, y + 30, 12, AMBER, 'left', 800);
  bar(ctx, x + 18, y + 38, w - 36, 11, a.throttle, '#ff9a3c');
  const fuelFrac = a.fuel / Math.max(1, a.fuelCap ?? 100);
  text(ctx, 'FUEL', x + 18, y + 70, 12, fuelFrac < 0.18 ? '#ff8a7a' : AMBER, 'left', 800);
  bar(ctx, x + 18, y + 78, w - 36, 11, fuelFrac, fuelFrac < 0.18 ? '#ff5545' : '#51d88a');
  const gearTxt = a.gearDown ? 'GEAR ▼ DOWN' : 'GEAR ▲ UP';
  text(ctx, gearTxt, x + w - 18, y + 30, 13, a.gearDown ? '#51ff9a' : '#ffd9a0', 'right', 800);
  const agl = Math.max(0, a.y - terrainHeight(a.x, a.z));
  text(ctx, `AGL ${Math.round(agl)} m`, x + w - 18, y + 70, 13, INK, 'right', 700);
}

function bar(ctx, x, y, w, h, t, colour) {
  ctx.fillStyle = 'rgba(255,243,214,0.16)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(h, w * clamp(t, 0, 1)), h, h / 2); ctx.fill();
}

// Circular minimap: river, town, runway, rings, own-ship arrow, north tick.
function drawMinimap(ctx, cx, cy, r, a, state) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = 'rgba(20,44,32,0.82)'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  const scale = r / 2600;
  const px = (wx) => cx + (wx - a.x) * scale;
  const py = (wz) => cy + (wz - a.z) * scale;
  ctx.strokeStyle = 'rgba(110,190,240,0.9)'; ctx.lineWidth = 5;
  ctx.beginPath();
  for (let wz = a.z - 3200; wz <= a.z + 3200; wz += 170) {
    const wx = -1500 + 560 * Math.sin(wz / 1500) + 240 * Math.sin(wz / 613);
    if (wz === a.z - 3200) ctx.moveTo(px(wx), py(wz)); else ctx.lineTo(px(wx), py(wz));
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,180,110,0.6)';
  ctx.beginPath(); ctx.arc(px(WORLD.town.x), py(WORLD.town.z), 520 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe9c9';
  ctx.fillRect(px(-490), py(-10), 980 * scale, Math.max(2.4, 20 * scale));
  state.rings.forEach((ring, i) => {
    ctx.strokeStyle = ring.passed ? '#51ff9a' : i === state.nextRing ? '#ffcf5e' : 'rgba(255,190,90,0.6)';
    ctx.lineWidth = i === state.nextRing ? 3 : 1.8;
    ctx.beginPath(); ctx.arc(px(ring.x), py(ring.z), Math.max(3.6, ring.radius * scale), 0, Math.PI * 2); ctx.stroke();
  });
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(a.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(7.5, 9); ctx.lineTo(0, 4.5); ctx.lineTo(-7.5, 9);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  text(ctx, 'N', cx, cy - r - 7, 14, AMBER, 'center', 800);
}

// Director: reticle, flight-path marker, next-ring diamond with distance.
function drawDirector(ctx, W, H, a, state, cam, time) {
  const cx = W / 2, cy = H / 2;
  ctx.strokeStyle = 'rgba(255,243,214,0.75)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy); ctx.lineTo(cx - 21, cy);
  ctx.moveTo(cx + 21, cy); ctx.lineTo(cx + 34, cy);
  ctx.moveTo(cx, cy - 30); ctx.lineTo(cx, cy - 21);
  ctx.stroke();
  // Pitch ladder rungs that roll with the aircraft.
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(-a.roll);
  ctx.strokeStyle = 'rgba(255,220,170,0.5)'; ctx.lineWidth = 1.6;
  for (const d of [-2, -1, 1, 2]) {
    const yy = d * 52 + a.pitch * 300;
    if (Math.abs(yy) > 150) continue;
    ctx.beginPath();
    ctx.moveTo(-86, yy); ctx.lineTo(-38, yy); ctx.lineTo(-38, yy + (d > 0 ? -7 : 7));
    ctx.moveTo(86, yy); ctx.lineTo(38, yy); ctx.lineTo(38, yy + (d > 0 ? -7 : 7));
    ctx.stroke();
    text(ctx, String(Math.abs(d) * 10), -104, yy + 5, 12, 'rgba(255,220,170,0.75)', 'right', 600);
  }
  ctx.restore();
  // Next ring marker (or home runway once the course is done).
  const target = state.nextRing < state.rings.length
    ? state.rings[state.nextRing] : { x: -200, y: terrainHeight(0, 0) + 26, z: 0 };
  const c = toCamera(cam, target.x, target.y, target.z);
  const dist = Math.hypot(a.x - target.x, a.y - target.y, a.z - target.z);
  let sx, sy, offscreen = false;
  if (c[2] > 12) {
    [sx, sy] = toScreen(cam, c);
    if (sx < 60 || sx > W - 60 || sy < 90 || sy > H - 90) offscreen = true;
  } else offscreen = true;
  if (offscreen) {
    const ang = Math.atan2(c[1], c[0]);
    sx = cx + Math.cos(ang) * (W * 0.36);
    sy = cy - Math.sin(ang) * (H * 0.34);
    sx = clamp(sx, 70, W - 70); sy = clamp(sy, 110, H - 110);
  }
  const pulse = 1 + Math.sin(time * 5) * 0.14;
  ctx.save();
  ctx.translate(sx, sy); ctx.rotate(Math.PI / 4); ctx.scale(pulse, pulse);
  ctx.strokeStyle = '#ffcf5e'; ctx.lineWidth = 3;
  ctx.strokeRect(-13, -13, 26, 26);
  ctx.fillStyle = 'rgba(255,207,94,0.25)'; ctx.fillRect(-13, -13, 26, 26);
  ctx.restore();
  const label = state.nextRing < state.rings.length
    ? `RING ${state.nextRing + 1} · ${Math.round(dist)} m` : `RUNWAY 09 · ${Math.round(dist)} m`;
  text(ctx, label, sx, sy + 36, 14, '#ffd98a', 'center', 800);
}

function drawWarnings(ctx, W, H, a, state, time, slim = false) {
  const warnings = [];
  if (a.stalled) warnings.push(['⚠ STALL — NOSE DOWN', '#ff5545']);
  else if (!a.engineOn && a.airborne) warnings.push(['ENGINE OUT — GLIDE HOME', '#ff8a5c']);
  else if (a.fuel < 14 && a.airborne) warnings.push(['LOW FUEL', '#ffb347']);
  else if (!a.gearDown && a.airborne && a.y - terrainHeight(a.x, a.z) < 150)
    warnings.push(['GEAR UP — PRESS G', '#ffb347']);
  if (warnings.length && Math.sin(time * 8) > -0.55) {
    const [msg, colour] = warnings[0];
    panel(ctx, W / 2 - 170, H * 0.115, 340, 42);
    text(ctx, msg, W / 2, H * 0.115 + 28, 19, colour, 'center', 800);
  }
  if (slim) return;
  // Bottom hint bar: controls at a glance.
  panel(ctx, W / 2 - 380, H - 46, 760, 34, 17);
  text(ctx, 'W/S pitch · A/D bank · Shift/Ctrl throttle · G gear · C camera · F checklist · X spray · P pause',
    W / 2, H - 24, 13.5, 'rgba(255,233,201,0.92)', 'center', 600);
}

// Bottom-right sortie card: aircraft, time, weather, wind, score multiplier.
function drawSortiePanel(ctx, W, H, a, state) {
  const env = state.env;
  if (!env) return;
  const w = 252, h = 104, x = W - 276, y = H - 122;
  panel(ctx, x, y, w, h);
  text(ctx, (a.plane?.name ?? 'AMBERLINE').toUpperCase(), x + 18, y + 28, 14, AMBER, 'left', 800);
  text(ctx, `${env.time.clock} ${env.time.name}`, x + 18, y + 52, 13.5, INK, 'left', 700);
  text(ctx, env.weather.name, x + 18, y + 74, 13.5, INK, 'left', 700);
  const [fromDeg, knots] = env.weather.wind;
  text(ctx, knots ? `WIND ${String(fromDeg).padStart(3, '0')}°/${knots}kt` : 'WIND CALM',
    x + w - 18, y + 94, 12.5, '#ffd9a0', 'right', 700);
  text(ctx, `${env.difficulty.name.toUpperCase()} ×${env.mult.toFixed(2)}`,
    x + w - 18, y + 74, 13, '#ffd9a0', 'right', 800);
  if (a.inThermal) text(ctx, '▲ THERMAL LIFT', x + 18, y + 94, 12.5, '#7dffb0', 'left', 800);
  else if (state.trophies !== undefined)
    text(ctx, `🏆 ${state.trophies}/24`, x + 18, y + 94, 12.5, '#ffd9a0', 'left', 700);
}

// Fault banner with checklist progress while F is held.
function drawFaultBanner(ctx, W, H, state, time) {
  const fault = state.fault?.active;
  if (!fault) return;
  const w = 560, x = W / 2 - w / 2, y = H * 0.285;
  ctx.fillStyle = 'rgba(70,18,18,0.72)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 58, 12); ctx.fill();
  ctx.strokeStyle = Math.sin(time * 6) > 0 ? '#ff5545' : 'rgba(255,85,69,0.4)';
  ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, `⚠ ${fault.name.toUpperCase()}`, W / 2, y + 24, 16, '#ffb0a0', 'center', 800);
  const hint = fault.fixable
    ? `${fault.checklist} — hold F`
    : fault.checklist;
  text(ctx, hint, W / 2, y + 46, 13, INK, 'center', 600);
  if (state.fault.checklist > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.roundRect(x + 14, y + 50, w - 28, 5, 3); ctx.fill();
    ctx.fillStyle = '#51ff9a';
    ctx.beginPath(); ctx.roundRect(x + 14, y + 50, (w - 28) * clamp(state.fault.checklist, 0, 1), 5, 3); ctx.fill();
  }
}

// Achievement toast, bottom centre above the hint bar.
function drawToast(ctx, W, H, state, time) {
  if (!state.toast || time > state.toastUntil) return;
  const fade = clamp((state.toastUntil - time) / 0.6, 0, 1);
  ctx.save(); ctx.globalAlpha = fade;
  const w = 560, x = W / 2 - w / 2, y = H - 104;
  ctx.fillStyle = 'rgba(46,32,8,0.78)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 42, 21); ctx.fill();
  ctx.strokeStyle = 'rgba(255,207,94,0.8)'; ctx.lineWidth = 1.4; ctx.stroke();
  text(ctx, state.toast, W / 2, y + 28, 16, '#ffe9a8', 'center', 800);
  ctx.restore();
}
