// main.js — Amberline boot and game loop: title attract flight, sortie state
// machine, chase/cockpit/orbit cameras, ring scoring, landing debrief.

import { buildWorld } from './world-objects.js';
import { terrainHeight, clamp } from './world-terrain.js';
import { COURSES, scoreRing, gradeLanding, medalFor } from './missions.js';
import { newAircraft, stepFlight, ringCrossing } from './flight-model.js';
import { makeCamera, aimCamera, project } from './camera.js';
import { drawSky } from './render-sky.js';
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

let aircraft = newAircraft();
let selectedCourse = 0;
let state = freshState(0);
state.phase = 'title';

function freshState(courseIndex) {
  const course = COURSES[courseIndex];
  return {
    phase: 'flying', course, courseName: course.name, courseIndex,
    rings: course.rings(), nextRing: 0, score: 0, elapsed: 0,
    message: '', subMessage: '', messageUntil: 0, streak: 0,
    cameraMode: 'chase', frozen: false, finished: false,
    wasAirborne: false, muted: false,
  };
}

function say(message, sub = '', seconds = 2.6) {
  state.message = message; state.subMessage = sub;
  state.messageUntil = performance.now() / 1000 + seconds;
}

function startSortie(courseIndex) {
  selectedCourse = courseIndex;
  aircraft = newAircraft();
  aircraft.fuel = COURSES[courseIndex].fuel;
  state = freshState(courseIndex);
  hideCards();
  audio.start();
  say('RUNWAY 09 — FULL THROTTLE', 'Hold Shift, ease back with W at 120 km/h', 4.2);
}

function hideCards() {
  for (const id of ['title-card', 'pause-card', 'debrief-card'])
    document.getElementById(id).classList.add('hidden');
}

function finishSortie(title, body) {
  if (state.finished) return;
  state.finished = true; state.phase = 'debrief';
  const done = state.rings.filter((r) => r.passed).length;
  const medal = medalFor(state.score, done, state.rings.length);
  document.getElementById('debrief-title').textContent = title;
  document.getElementById('debrief-body').textContent = body;
  document.getElementById('debrief-stats').innerHTML =
    `<div><b>${state.score.toLocaleString('en-US')}</b><span>SCORE</span></div>` +
    `<div><b>${done}/${state.rings.length}</b><span>RINGS</span></div>` +
    `<div><b>${Math.floor(state.elapsed / 60)}:${String(Math.floor(state.elapsed % 60)).padStart(2, '0')}</b><span>TIME</span></div>` +
    `<div><b>${medal}</b><span>WINGS</span></div>`;
  document.getElementById('debrief-card').classList.remove('hidden');
  const key = `amberline-best-${state.course.id}`;
  const best = Number(localStorage.getItem(key) || 0);
  if (state.score > best) localStorage.setItem(key, String(state.score));
  showBest();
}

function showBest() {
  const parts = COURSES.map((c) => {
    const v = Number(localStorage.getItem(`amberline-best-${c.id}`) || 0);
    return v ? `${c.name} ${v.toLocaleString('en-US')}` : null;
  }).filter(Boolean);
  document.getElementById('best-line').textContent =
    parts.length ? `Club bests — ${parts.join(' · ')}` : '';
}

// --- input wiring -----------------------------------------------------------
const input = new Input(canvas, {
  toggleCamera() {
    const order = ['chase', 'cockpit', 'orbit'];
    state.cameraMode = order[(order.indexOf(state.cameraMode) + 1) % order.length];
    say(`${state.cameraMode.toUpperCase()} CAMERA`, '', 1.4);
  },
  toggleGear() {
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
  restart() { if (state.phase !== 'title') startSortie(selectedCourse); },
  toggleMute() {
    state.muted = !state.muted;
    if (audio.master) audio.master.gain.value = state.muted ? 0 : 0.5;
    say(state.muted ? 'SOUND OFF' : 'SOUND ON', '', 1.2);
  },
});

document.querySelectorAll('.course-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.course-btn').forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
    selectedCourse = Number(btn.dataset.course);
  });
});
document.getElementById('fly-button').addEventListener('click', () => startSortie(selectedCourse));
document.getElementById('resume-button').addEventListener('click', () => { state.phase = 'flying'; hideCards(); });
document.getElementById('restart-button').addEventListener('click', () => startSortie(selectedCourse));
document.getElementById('again-button').addEventListener('click', () => {
  hideCards();
  document.getElementById('title-card').classList.remove('hidden');
  state.phase = 'title';
});
showBest();

// Screenshot poses: ?shot=cover|cockpit|town|landing (real render, posed).
const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) {
  const posed = poseScene(shotName);
  aircraft = posed.aircraft; state = posed.state;
  hideCards();
}

// --- simulation ---------------------------------------------------------------
let lastMs = performance.now();
function frame(nowMs) {
  requestAnimationFrame(frame);
  const dt = clamp((nowMs - lastMs) / 1000, 0, 0.05);
  lastMs = nowMs;
  const time = nowMs / 1000;

  if (state.phase === 'title') flyAttract(time);
  else if (state.phase === 'flying' && !state.frozen) stepSortie(dt);

  render(time, dt);
  audio.update(aircraft, dt);
}
requestAnimationFrame(frame);

// Title backdrop: the trainer circles the town in the last light.
function flyAttract(time) {
  const r = 1250, cx = 500, cz = -650, ang = time * 0.055;
  aircraft.x = cx + Math.cos(ang) * r;
  aircraft.z = cz + Math.sin(ang) * r;
  aircraft.y = 430 + Math.sin(time * 0.4) * 26;
  aircraft.heading = Math.atan2(-Math.sin(ang), -Math.cos(ang)) + Math.PI;
  aircraft.roll = 0.34; aircraft.pitch = 0.03;
  aircraft.speed = 56; aircraft.throttle = 0.72; aircraft.gearDown = false;
  aircraft.propAngle += 0.9;
  if (!state.rings.length) state.rings = COURSES[0].rings();
}

function stepSortie(dt) {
  state.elapsed += dt;
  const prev = { x: aircraft.x, y: aircraft.y, z: aircraft.z };
  const wasAirborne = aircraft.airborne;
  const steps = 3;
  for (let i = 0; i < steps; i++) stepFlight(aircraft, input.read(dt), dt / steps);
  if (aircraft.airborne) state.wasAirborne = true;

  // Ring threading.
  if (state.nextRing < state.rings.length) {
    const ring = state.rings[state.nextRing];
    const cross = ringCrossing(aircraft, prev, ring);
    if (cross.hit && aircraft.airborne) {
      ring.passed = true; ring.centre = 1 - cross.offsetRatio;
      const scored = scoreRing(cross.offsetRatio, aircraft.speed * 3.6);
      state.score += scored.total; state.streak++;
      state.nextRing++;
      audio.ringChime(state.streak);
      const at = project(cam, ring.x, ring.y, ring.z);
      if (at) particles.burst(at[0], at[1], '#ffcf5e', 34, 300);
      if (state.nextRing >= state.rings.length) {
        say('ALL RINGS — BRING HER HOME', 'Land on runway 09 for the touchdown bonus', 4);
        audio.fanfare();
      } else {
        say(cross.offsetRatio < 0.3 ? 'DEAD CENTRE!' : `RING ${state.nextRing} CLEAR`,
          `+${scored.total}  (centre +${scored.centreBonus} · speed +${scored.speedBonus})`, 2.2);
      }
    }
  }

  // Touchdown / crash / full stop.
  if (wasAirborne && !aircraft.airborne && !aircraft.crashed) {
    audio.touchdown(aircraft.sinkAtTouchdown);
    const onRunway = Math.abs(aircraft.x) < 550 && Math.abs(aircraft.z) < 34;
    if (onRunway && aircraft.gearDown) {
      const grade = gradeLanding(aircraft.sinkAtTouchdown, aircraft.touchdownSpeed, Math.abs(aircraft.z));
      const timeBonus = Math.max(0, Math.round((state.course.par - state.elapsed) * 6));
      state.score += grade.points + timeBonus;
      say(grade.label, `+${grade.points} landing · +${timeBonus} time bonus — brake to a stop`, 3.6);
    } else {
      say('OFF-FIELD LANDING', 'No touchdown bonus — taxi back or restart with R', 3.2);
    }
  }
  if (aircraft.crashed) {
    audio.crash();
    finishSortie('DOWN IN THE VALLEY',
      'The Amberline trainer is bent but the club tractor is already rolling. ' +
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
    // Chase: close behind and above so the trainer fills the frame.
    const dist = 16.5, height = 5.2;
    const bx = a.x - Math.sin(a.heading) * dist;
    const bz = a.z + Math.cos(a.heading) * dist;
    const by = Math.max(a.y + height, terrainHeight(bx, bz) + 3.4);
    aimCamera(cam, [bx, by, bz], a.heading, a.pitch * 0.55 - 0.085, a.roll * 0.55);
  }
}

function render(time, dt) {
  placeCamera();
  drawSky(ctx, cam, time);
  drawTerrain(ctx, cam);
  drawObjects(ctx, cam, world);
  drawRings(ctx, cam, state.rings, state.nextRing, time);
  drawAircraftShadow(ctx, cam, aircraft);

  if (state.cameraMode === 'cockpit') {
    drawCockpit(ctx, W, H, aircraft, state, time);
    if (state.phase !== 'title') drawHud(ctx, W, H, aircraft, state, cam, time, true);
  } else {
    const at = project(cam, aircraft.x, aircraft.y, aircraft.z);
    if (at) {
      const span = clamp(11.4 * cam.focal / Math.max(at[2], 6), 120, 760);
      drawChaseAircraft(ctx, at[0], at[1] + span * 0.045, span, aircraft, time);
    }
    if (state.phase !== 'title') drawHud(ctx, W, H, aircraft, state, cam, time);
  }
  particles.step(ctx, state.frozen ? 0 : dt);
  // Warm vignette to seat the whole frame in dusk.
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.98);
  vg.addColorStop(0, 'rgba(40,16,40,0)'); vg.addColorStop(1, 'rgba(40,16,40,0.34)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}

// Play-test / debug handle.
window.__amberline = {
  get aircraft() { return aircraft; },
  get state() { return state; },
  startSortie,
};
