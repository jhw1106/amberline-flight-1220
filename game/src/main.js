// main.js — Amberline boot and game loop: the hangar board (6 aircraft x
// 12 mission kinds x 8 weathers x 4 times x 3 difficulties = 6,912 sorties,
// 84 part swaps), title attract flight, sortie state machine with faults and
// achievements, chase/cockpit/orbit cameras, ring scoring, landing debrief.

import { buildWorld } from './world-objects.js';
import { terrainHeight, clamp, isWater } from './world-terrain.js';
import { MISSIONS, scoreRing, gradeLanding, medalFor } from './missions.js';
import { FLEET, specFor } from './fleet.js';
import { TIMES, WEATHERS, DIFFICULTIES, makeEnv, SORTIE_COUNT } from './environment.js';
import { PART_SLOTS, applyParts, partSummary } from './hangar.js';
import { newFaultState, maybeFault, runChecklist, faultModifiers } from './faults.js';
import { TrophyCase } from './achievements.js';
import { newAircraft, stepFlight, ringCrossing } from './flight-model.js';
import { makeCamera, aimCamera, project, setHaze } from './camera.js';
import { drawSky, drawWeatherOverlay } from './render-sky.js';
import { drawTerrain } from './render-terrain.js';
import { drawObjects, drawRings, drawAircraftShadow } from './render-objects.js';
import { drawChaseAircraft, Particles } from './render-aircraft.js';
import { drawCockpit } from './render-cockpit.js';
import { drawHud } from './hud.js';
import { Input } from './input.js';
import { AmberAudio } from './audio.js';
import { poseScene } from './demo-scenes.js';

const canvas = document.getElementById('sky-canvas');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const world = buildWorld();
const cam = makeCamera(W, H);
const audio = new AmberAudio();
const particles = new Particles();
const trophies = new TrophyCase();

// Hangar selection: one cell of the 6,912-sortie board.
const pick = { plane: 0, mission: 0, time: 2, weather: 0, difficulty: 1, parts: PART_SLOTS.map(() => 0) };
let env = makeEnv(pick.time, pick.weather, pick.difficulty);
let buildSheet = [];

let aircraft = newAircraft(currentSpec());
let state = freshState();
state.phase = 'title';

function currentSpec() {
  const { spec, sheet } = applyParts(specFor(FLEET[pick.plane]), pick.parts);
  buildSheet = sheet;
  return spec;
}

function freshState() {
  const mission = MISSIONS[pick.mission];
  const rings = mission.rings();
  rings.forEach((r) => { r.radius *= env.difficulty.ringScale; });
  return {
    phase: 'flying', course: mission, courseName: mission.name,
    rings, nextRing: 0, score: 0, elapsed: 0,
    message: '', subMessage: '', messageUntil: 0, streak: 0,
    cameraMode: 'chase', frozen: false, finished: false,
    wasAirborne: false, muted: false, env, fault: newFaultState(),
    mods: faultModifiers(newFaultState(), 0),
    toast: '', toastUntil: 0, trophies: trophies.count,
    faultTimer: 18, sprayScore: 0,
  };
}

function say(message, sub = '', seconds = 2.6) {
  if (state.mods?.radio) message = message.replace(/[AEIOU]/g, '·');  // static
  state.message = message; state.subMessage = sub;
  state.messageUntil = performance.now() / 1000 + seconds;
}

function toast(text) {
  state.toast = text;
  state.toastUntil = performance.now() / 1000 + 4.2;
  state.trophies = trophies.count;
  audio.trophy();
}

function drainTrophies() {
  const t = trophies.nextToast();
  if (t) toast(t);
}

function startSortie() {
  env = makeEnv(pick.time, pick.weather, pick.difficulty);
  applyEnv();
  const spec = currentSpec();
  aircraft = newAircraft(spec);
  aircraft.fuel = spec.fuelCap * MISSIONS[pick.mission].fuel;
  aircraft.fuelCap = spec.fuelCap;
  state = freshState();
  hideCards();
  audio.start();
  trophies.flewPlane(FLEET[pick.plane].id);
  trophies.flewMission(MISSIONS[pick.mission].id);
  drainTrophies();
  say(`${MISSIONS[pick.mission].name.toUpperCase()} — FULL THROTTLE`,
    `${FLEET[pick.plane].name} · ${env.label} · hold Shift, ease back with W`, 4.4);
}

function applyEnv() {
  const hazeByTime = {
    dawn: [248, 190, 150], midday: [195, 222, 242],
    golden: [246, 178, 128], night: [38, 46, 84],
  };
  setHaze(hazeByTime[env.time.id], env.weather.fog);
}
applyEnv();

function hideCards() {
  for (const id of ['title-card', 'pause-card', 'debrief-card'])
    document.getElementById(id).classList.add('hidden');
}

function finishSortie(title, body) {
  if (state.finished) return;
  state.finished = true; state.phase = 'debrief';
  const done = state.rings.filter((r) => r.passed).length;
  const medal = medalFor(state.score, done, state.rings.length);
  if (done === state.rings.length) {
    trophies.unlock('full-course');
    if (env.time.id === 'night') trophies.unlock('night-owl');
    if (env.weather.id === 'thunder') trophies.unlock('storm-rider');
    if (env.weather.id === 'fog') trophies.unlock('fog-angel');
    if (state.course.id === 'endurance') trophies.unlock('endurance');
  }
  if (state.score >= 20000) trophies.unlock('score-20k');
  if (state.score >= 40000) trophies.unlock('score-40k');
  if (state.fault.active && !aircraft.crashed) trophies.unlock('fault-nursed');
  drainTrophies();
  document.getElementById('debrief-title').textContent = title;
  document.getElementById('debrief-body').textContent = body;
  document.getElementById('debrief-stats').innerHTML =
    `<div><b>${state.score.toLocaleString('en-US')}</b><span>SCORE ×${env.mult.toFixed(2)}</span></div>` +
    `<div><b>${done}/${state.rings.length}</b><span>RINGS</span></div>` +
    `<div><b>${Math.floor(state.elapsed / 60)}:${String(Math.floor(state.elapsed % 60)).padStart(2, '0')}</b><span>TIME</span></div>` +
    `<div><b>${medal}</b><span>WINGS</span></div>` +
    `<div><b>🏆 ${trophies.count}/24</b><span>TROPHIES</span></div>`;
  document.getElementById('debrief-build').textContent =
    `${FLEET[pick.plane].name} · ${env.label} — ${buildSheet.join(' · ')}`;
  document.getElementById('debrief-card').classList.remove('hidden');
  const key = `amberline-best-${state.course.id}`;
  const best = Number(localStorage.getItem(key) || 0);
  if (state.score > best) localStorage.setItem(key, String(state.score));
  showBest();
}

function showBest() {
  const parts = MISSIONS.map((c) => {
    const v = Number(localStorage.getItem(`amberline-best-${c.id}`) || 0);
    return v ? `${c.name} ${v.toLocaleString('en-US')}` : null;
  }).filter(Boolean);
  document.getElementById('best-line').textContent =
    `🏆 ${trophies.count}/24 trophies` +
    (parts.length ? ` · Club bests — ${parts.slice(0, 4).join(' · ')}` : '');
}

// --- hangar board -------------------------------------------------------------
function el(tag, cls, html) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  node.innerHTML = html;
  return node;
}

function refreshHangar() {
  const plane = FLEET[pick.plane], mission = MISSIONS[pick.mission];
  env = makeEnv(pick.time, pick.weather, pick.difficulty);
  applyEnv();
  document.querySelectorAll('#fleet-list .plane-btn').forEach((b, i) =>
    b.classList.toggle('selected', i === pick.plane));
  document.querySelectorAll('#mission-list .mission-btn').forEach((b, i) =>
    b.classList.toggle('selected', i === pick.mission));
  document.querySelectorAll('#time-list .chip').forEach((b, i) =>
    b.classList.toggle('selected', i === pick.time));
  document.querySelectorAll('#weather-list .chip').forEach((b, i) =>
    b.classList.toggle('selected', i === pick.weather));
  document.querySelectorAll('#difficulty-list .chip').forEach((b, i) =>
    b.classList.toggle('selected', i === pick.difficulty));
  document.getElementById('plane-blurb').textContent =
    `${plane.maker} · ${plane.hp} hp · ${plane.topKmh} km/h · stall ${plane.stallKmh} · ${plane.blurb}`;
  document.getElementById('mission-blurb').textContent =
    `${mission.kind} · ${mission.rings().length} rings · par ${Math.floor(mission.par / 60)}:${String(mission.par % 60).padStart(2, '0')} — ${mission.brief}`;
  PART_SLOTS.forEach((slot, i) => {
    const btn = document.querySelectorAll('#parts-list .part-btn')[i];
    const part = slot.parts[pick.parts[i]];
    btn.querySelector('.pname').textContent = part.name;
    btn.querySelector('.pdelta').textContent = partSummary(part);
  });
  document.getElementById('sortie-summary').innerHTML =
    `<b>${plane.name}</b> · ${mission.name} · ${env.label}<br>` +
    `Score ×<b>${env.mult.toFixed(2)}</b> · one of <b>${SORTIE_COUNT.toLocaleString('en-US')}</b> sorties`;
  // Attract aircraft wears the picked livery.
  aircraft.plane = plane;
  aircraft.spec = currentSpec();
  state.env = env;
}

function buildHangar() {
  const fleetList = document.getElementById('fleet-list');
  FLEET.forEach((plane, i) => {
    const bars = `SPD ${'▮'.repeat(plane.stats.speed)}${'▯'.repeat(5 - plane.stats.speed)} ` +
      `AGI ${'▮'.repeat(plane.stats.agility)}${'▯'.repeat(5 - plane.stats.agility)} ` +
      `RNG ${'▮'.repeat(plane.stats.range)}${'▯'.repeat(5 - plane.stats.range)}`;
    const btn = el('button', 'plane-btn',
      `<b><span class="swatch" style="background:${plane.colours.accent}"></span>${plane.name}</b>` +
      `<small>${plane.role} · ${plane.topKmh} km/h</small><span class="bars">${bars}</span>`);
    btn.addEventListener('click', () => { pick.plane = i; refreshHangar(); });
    fleetList.appendChild(btn);
  });
  const missionList = document.getElementById('mission-list');
  MISSIONS.forEach((mission, i) => {
    const btn = el('button', 'mission-btn',
      `<b>${i + 1}. ${mission.name}</b><small>${mission.kind} · ${mission.rings().length} rings</small>`);
    btn.addEventListener('click', () => { pick.mission = i; refreshHangar(); });
    missionList.appendChild(btn);
  });
  const chipRow = (id, items, key, label) => {
    const host = document.getElementById(id);
    items.forEach((item, i) => {
      const btn = el('button', 'chip', label(item));
      btn.addEventListener('click', () => { pick[key] = i; refreshHangar(); });
      host.appendChild(btn);
    });
  };
  chipRow('time-list', TIMES, 'time', (t) => `${t.name}<small>${t.clock} · ×${t.mult}</small>`);
  chipRow('weather-list', WEATHERS, 'weather',
    (w) => `${w.name}<small>${w.wind[1] ? `${w.wind[0]}°/${w.wind[1]}kt` : 'calm'} · ×${w.mult}</small>`);
  chipRow('difficulty-list', DIFFICULTIES, 'difficulty',
    (d) => `${d.name}<small>×${d.mult}</small>`);
  const partsList = document.getElementById('parts-list');
  PART_SLOTS.forEach((slot, i) => {
    const btn = el('button', 'part-btn',
      `<span class="slot">${slot.icon} ${slot.name.toUpperCase()}</span>` +
      `<span class="pname"></span><span class="pdelta"></span>`);
    btn.title = `${slot.parts.length} options — click to swap`;
    btn.addEventListener('click', () => {
      pick.parts[i] = (pick.parts[i] + 1) % slot.parts.length;
      refreshHangar();
    });
    partsList.appendChild(btn);
  });
  refreshHangar();
}
buildHangar();

// --- input wiring -----------------------------------------------------------
const input = new Input(canvas, {
  toggleCamera() {
    const order = ['chase', 'cockpit', 'orbit'];
    state.cameraMode = order[(order.indexOf(state.cameraMode) + 1) % order.length];
    say(`${state.cameraMode.toUpperCase()} CAMERA`, '', 1.4);
  },
  toggleGear() {
    if (aircraft.spec.floats) { say('FLOATS STAY DOWN — SHE LANDS ON WATER TOO', '', 1.8); return; }
    if (state.mods.gearStuck) { say('GEAR MOTOR DEAD — CHECKLIST ON F', '', 1.8); return; }
    if (!aircraft.airborne) { say('GEAR STAYS DOWN ON THE GROUND', '', 1.6); return; }
    aircraft.gearDown = !aircraft.gearDown;
    say(aircraft.gearDown ? 'GEAR DOWN — THREE GREENS' : 'GEAR UP — CLEAN', '', 1.6);
  },
  pause() {
    if (state.phase === 'flying') {
      state.phase = 'paused';
      document.getElementById('pause-card').classList.remove('hidden');
    } else if (state.phase === 'paused') {
      state.phase = 'flying'; hideCards();
    }
  },
  restart() { if (state.phase !== 'title') startSortie(); },
  toggleMute() {
    state.muted = !state.muted;
    if (audio.master) audio.master.gain.value = state.muted ? 0 : 0.5;
    say(state.muted ? 'SOUND OFF' : 'SOUND ON', '', 1.2);
  },
});

document.getElementById('fly-button').addEventListener('click', () => startSortie());
document.getElementById('resume-button').addEventListener('click', () => { state.phase = 'flying'; hideCards(); });
document.getElementById('restart-button').addEventListener('click', () => startSortie());
document.getElementById('again-button').addEventListener('click', () => {
  hideCards();
  document.getElementById('title-card').classList.remove('hidden');
  state.phase = 'title';
  refreshHangar();
});
showBest();

// Screenshot poses: ?shot=cover|hangar|cockpit|storm (real render, posed).
const shotName = new URLSearchParams(location.search).get('shot');
if (shotName && shotName !== 'hangar') {
  const posed = poseScene(shotName);
  aircraft = posed.aircraft; state = posed.state;
  env = state.env; applyEnv();
  hideCards();
} else if (shotName === 'hangar') {
  // A dressed hangar board: Falcon, Mayday, thunderhead at golden hour, Ace.
  pick.plane = 5; pick.mission = 11; pick.time = 2; pick.weather = 6; pick.difficulty = 2;
  pick.parts = [3, 4, 2, 1, 2, 3];
  refreshHangar();
}

// --- simulation ---------------------------------------------------------------
let lastMs = performance.now();
function frame(nowMs) {
  requestAnimationFrame(frame);
  const dt = clamp((nowMs - lastMs) / 1000, 0, 0.05);
  lastMs = nowMs;
  const time = nowMs / 1000;

  if (state.phase === 'title') flyAttract(time);
  else if (state.phase === 'flying' && !state.frozen) stepSortie(dt, time);

  render(time, dt);
  audio.update(aircraft, dt);
}
requestAnimationFrame(frame);

// Title backdrop: the picked aircraft circles the town in the picked light.
function flyAttract(time) {
  const r = 1250, cx = 500, cz = -650, ang = time * 0.055;
  aircraft.x = cx + Math.cos(ang) * r;
  aircraft.z = cz + Math.sin(ang) * r;
  aircraft.y = 430 + Math.sin(time * 0.4) * 26;
  aircraft.heading = Math.atan2(-Math.sin(ang), -Math.cos(ang)) + Math.PI;
  aircraft.roll = 0.34; aircraft.pitch = 0.03;
  aircraft.speed = 56; aircraft.throttle = 0.72; aircraft.gearDown = false;
  aircraft.propAngle += 0.9;
  if (!state.rings.length) state.rings = MISSIONS[0].rings();
}

function stepSortie(dt, time) {
  state.elapsed += dt;
  const prev = { x: aircraft.x, y: aircraft.y, z: aircraft.z };
  const wasAirborne = aircraft.airborne;
  const controls = input.read(dt);

  // Faults: spring one now and then (Mayday! springs them often), run the
  // checklist while F is held, feed modifiers into the flight model.
  state.faultTimer -= dt;
  if (aircraft.airborne && state.faultTimer <= 0) {
    const odds = state.course.faultStorm ? 0.85 : env.difficulty.faultOdds;
    const sprung = maybeFault(state.fault, odds);
    state.faultTimer = state.course.faultStorm ? 26 : 45;
    if (sprung) {
      audio.alarm();
      say(`⚠ ${sprung.name.toUpperCase()}`, sprung.fixable ? `${sprung.checklist} — hold F` : sprung.checklist, 4);
    }
  }
  const fixed = runChecklist(state.fault, dt, controls.checklist);
  if (fixed) {
    state.score += Math.round(400 * env.mult);
    trophies.unlock('fault-fixed'); drainTrophies();
    say('CHECKLIST COMPLETE', `${fixed} cleared · +${Math.round(400 * env.mult)}`, 2.6);
  }
  state.mods = faultModifiers(state.fault, aircraft.speed * 3.6);

  // Crop spraying: low + X held pays by the second and paints a plume.
  aircraft.spraying = controls.spray && aircraft.airborne
    && aircraft.y - terrainHeight(aircraft.x, aircraft.z) < 70;
  if (aircraft.spraying) {
    aircraft.spraySeconds += dt;
    state.sprayScore += dt * 55 * env.mult;
    if (aircraft.spraySeconds >= 60) { trophies.unlock('crop-master'); drainTrophies(); }
  }

  const steps = 3;
  for (let i = 0; i < steps; i++)
    stepFlight(aircraft, controls, dt / steps, env, state.mods, time);
  if (aircraft.airborne) state.wasAirborne = true;

  // Trophy telemetry.
  const kmh = aircraft.speed * 3.6;
  if (kmh > 300) { trophies.unlock('speed-300'); drainTrophies(); }
  if (kmh > 400) { trophies.unlock('speed-400'); drainTrophies(); }
  if (aircraft.y > 1000) { trophies.unlock('high-1000'); drainTrophies(); }
  if (aircraft.y > 1800) { trophies.unlock('high-1800'); drainTrophies(); }
  if (aircraft.airborne && kmh > 160
    && aircraft.y - terrainHeight(aircraft.x, aircraft.z) < 25) {
    trophies.unlock('low-pass'); drainTrophies();
  }

  // Ring threading.
  if (state.nextRing < state.rings.length) {
    const ring = state.rings[state.nextRing];
    const cross = ringCrossing(aircraft, prev, ring);
    if (cross.hit && aircraft.airborne) {
      ring.passed = true; ring.centre = 1 - cross.offsetRatio;
      const scored = scoreRing(cross.offsetRatio, kmh, state.course, ring.kind);
      const gained = Math.round(scored.total * env.mult);
      state.score += gained; state.streak++;
      state.nextRing++;
      audio.ringChime(state.streak);
      trophies.unlock('first-ring');
      if (cross.offsetRatio < 0.1) trophies.unlock('dead-centre');
      if (state.streak >= 5) trophies.unlock('streak-5');
      if (state.streak >= 10) trophies.unlock('streak-10');
      drainTrophies();
      const at = project(cam, ring.x, ring.y, ring.z);
      if (at) particles.burst(at[0], at[1], '#ffcf5e', 34, 300);
      if (state.nextRing >= state.rings.length) {
        say('ALL RINGS — BRING HER HOME', 'Land on runway 09 for the touchdown bonus', 4);
        audio.fanfare();
      } else {
        say(cross.offsetRatio < 0.3 ? 'DEAD CENTRE!' : `RING ${state.nextRing} CLEAR`,
          `+${gained}  (centre +${scored.centreBonus} · speed +${scored.speedBonus}) ×${env.mult.toFixed(2)}`, 2.2);
      }
    }
  }

  // Touchdown / crash / full stop.
  if (wasAirborne && !aircraft.airborne && !aircraft.crashed) {
    audio.touchdown(aircraft.sinkAtTouchdown);
    const onRunway = Math.abs(aircraft.x) < 550 && Math.abs(aircraft.z) < 34;
    const onLake = isWater(aircraft.x, aircraft.z) && aircraft.spec.floats;
    if ((onRunway && aircraft.gearDown) || onLake) {
      const grade = gradeLanding(aircraft.sinkAtTouchdown, aircraft.touchdownSpeed, Math.abs(aircraft.z));
      const timeBonus = Math.max(0, Math.round((state.course.par - state.elapsed) * 6));
      const sprayBonus = Math.round(state.sprayScore);
      state.score += Math.round((grade.points + timeBonus) * env.mult) + sprayBonus;
      if (grade.label === 'GREASED IT') { trophies.unlock('greased'); drainTrophies(); }
      if (onLake) { trophies.unlock('lake-landing'); drainTrophies(); }
      if (!aircraft.engineOn) { trophies.unlock('dead-stick'); drainTrophies(); }
      say(onLake ? 'ON THE LAKE — BEAUTIFUL' : grade.label,
        `+${grade.points} landing · +${timeBonus} time${sprayBonus ? ` · +${sprayBonus} spray` : ''} — brake to a stop`, 3.6);
    } else {
      say('OFF-FIELD LANDING', 'No touchdown bonus — taxi back or restart with R', 3.2);
    }
  }
  if (aircraft.crashed) {
    audio.crash();
    finishSortie('DOWN IN THE VALLEY',
      `The ${FLEET[pick.plane].name} is bent but the club tractor is already rolling. ` +
      'Walk away, log it, and fly the circuit again.');
  } else if (state.wasAirborne && !aircraft.airborne && aircraft.speed < 2.5) {
    const done = state.rings.filter((r) => r.passed).length;
    if (done === state.rings.length) {
      finishSortie('SORTIE COMPLETE',
        'Every ring threaded and home before dark. The clubhouse kettle is on, pilot.');
    } else if (!aircraft.engineOn) {
      finishSortie('DEAD-STICK ARRIVAL',
        'Out of fuel and down in one piece — tidy gliding. The bowser is on its way.');
    } else {
      finishSortie('BACK ON THE GROUND',
        `${done} of ${state.rings.length} rings threaded. The valley keeps the rest for tomorrow.`);
    }
  }
}

// --- rendering ----------------------------------------------------------------
function placeCamera() {
  const a = aircraft;
  cam.lookYaw = input.lookYaw; cam.lookPitch = input.lookPitch;
  if (state.cameraMode === 'cockpit') {
    const fx = Math.sin(a.heading), fz = -Math.cos(a.heading);
    aimCamera(cam, [a.x + fx * 2.2, a.y + 2.6, a.z + fz * 2.2],
      a.heading, a.pitch * 0.82, a.roll * 0.88);
  } else if (state.cameraMode === 'orbit') {
    const side = a.heading + 1.85;
    const pos = [a.x + Math.sin(side) * 34, a.y + 7, a.z - Math.cos(side) * 34];
    const dx = a.x - pos[0], dz = a.z - pos[2], dy = a.y - pos[1];
    aimCamera(cam, pos, Math.atan2(dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)), 0);
    cam.lookYaw = 0; cam.lookPitch = 0;
  } else {
    // Chase: close behind and above so the aircraft fills the frame.
    const dist = 16.5, height = 5.2;
    const bx = a.x - Math.sin(a.heading) * dist;
    const bz = a.z + Math.cos(a.heading) * dist;
    const by = Math.max(a.y + height, terrainHeight(bx, bz) + 3.4);
    aimCamera(cam, [bx, by, bz], a.heading, a.pitch * 0.55 - 0.085, a.roll * 0.55);
  }
}

function render(time, dt) {
  placeCamera();
  drawSky(ctx, cam, time, env);
  drawTerrain(ctx, cam, env);
  drawObjects(ctx, cam, world);
  drawRings(ctx, cam, state.rings, state.nextRing, time);
  drawAircraftShadow(ctx, cam, aircraft);
  drawWeatherOverlay(ctx, cam, time, env);

  if (state.cameraMode === 'cockpit') {
    drawCockpit(ctx, W, H, aircraft, state, time);
    if (state.phase !== 'title') drawHud(ctx, W, H, aircraft, state, cam, time, true);
  } else {
    const at = project(cam, aircraft.x, aircraft.y, aircraft.z);
    if (at) {
      const span = clamp((aircraft.spec?.spanM ?? 11.4) * cam.focal / Math.max(at[2], 6), 120, 820);
      drawChaseAircraft(ctx, at[0], at[1] + span * 0.045, span, aircraft, time);
    }
    if (state.phase !== 'title') drawHud(ctx, W, H, aircraft, state, cam, time);
  }
  particles.step(ctx, state.frozen ? 0 : dt);
  // Warm vignette to seat the whole frame in dusk (lighter at midday).
  const vAlpha = env.time.id === 'midday' ? 0.14 : 0.34;
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.98);
  vg.addColorStop(0, 'rgba(40,16,40,0)'); vg.addColorStop(1, `rgba(40,16,40,${vAlpha})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}

// Play-test / debug handle.
window.__amberline = {
  get aircraft() { return aircraft; },
  get state() { return state; },
  get pick() { return pick; },
  startSortie, refreshHangar,
};
