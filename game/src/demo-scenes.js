// demo-scenes.js — deterministic posed scenes for screenshots (?shot=cover |
// cockpit | town | landing). Each poses the real aircraft, course and HUD in
// a representative moment; rendering is the game's own, nothing composited.

import { terrainHeight } from './world-terrain.js';
import { COURSES } from './missions.js';
import { newAircraft } from './flight-model.js';

const headingToward = (from, to) => Math.atan2(to.x - from.x, -(to.z - from.z));

function baseState(courseIndex) {
  const course = COURSES[courseIndex];
  return {
    phase: 'flying', course, courseName: course.name,
    rings: course.rings(), nextRing: 0, score: 0, elapsed: 0,
    message: '', subMessage: '', messageUntil: 0, streak: 0,
    cameraMode: 'chase', frozen: true, finished: false,
  };
}

function markPassed(state, count) {
  state.rings.forEach((ring, i) => { ring.passed = i < count; });
  state.nextRing = count;
}

export function poseScene(name) {
  const a = newAircraft();
  a.engineOn = true; a.airborne = true; a.propAngle = 0.7;

  if (name === 'cockpit') {
    const state = baseState(0);
    Object.assign(a, {
      x: -40, z: 0, y: terrainHeight(-40, 0) + 3.4, heading: Math.PI / 2,
      pitch: 0.055, roll: 0, speed: 39, throttle: 1, gearDown: true,
      fuel: 96, airborne: false, vy: 0,
    });
    state.cameraMode = 'cockpit';
    state.elapsed = 14;
    state.message = 'ROTATE — EASE HER UP';
    state.messageUntil = 999;
    return { aircraft: a, state };
  }

  if (name === 'town') {
    const state = baseState(1);
    markPassed(state, 9);
    const ring = state.rings[9];
    Object.assign(a, { x: 838, z: -1206, y: ring.y + 40, pitch: 0.02, roll: 0.22,
      speed: 57, throttle: 0.74, gearDown: false, fuel: 63 });
    a.heading = headingToward(a, ring);
    state.score = 11240; state.elapsed = 158; state.streak = 4;
    state.message = 'OVER THE SPIRE — RING 10';
    state.messageUntil = 999;
    return { aircraft: a, state };
  }

  if (name === 'landing') {
    const state = baseState(0);
    markPassed(state, state.rings.length);
    Object.assign(a, {
      x: -712, z: 5, y: terrainHeight(0, 0) + 40, heading: Math.PI / 2,
      pitch: -0.045, roll: -0.05, speed: 35, throttle: 0.3, gearDown: true,
      fuel: 34, vy: -2.4,
    });
    state.score = 13850; state.elapsed = 226;
    state.message = 'FINAL — CLEARED TO LAND 09';
    state.messageUntil = 999;
    return { aircraft: a, state };
  }

  // Cover: chase view, banked toward a fat golden ring, river and fields
  // spread below, sun low ahead-left, town lights in the distance.
  const state = baseState(0);
  markPassed(state, 5);
  const ring = state.rings[5];
  Object.assign(a, { x: ring.x + 292, z: ring.z - 86, y: ring.y + 10,
    pitch: 0.045, roll: -0.2, speed: 58, throttle: 0.79, gearDown: false, fuel: 71 });
  a.heading = headingToward(a, ring);
  state.score = 8450; state.elapsed = 97; state.streak = 3;
  state.message = 'RING 6 — THREAD THE GOLD';
  state.messageUntil = 999;
  return { aircraft: a, state };
}
