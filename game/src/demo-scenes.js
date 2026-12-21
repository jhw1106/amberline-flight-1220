// demo-scenes.js — deterministic posed scenes for screenshots (?shot=cover |
// hangar | cockpit | storm). Each poses the real aircraft, mission, weather
// and HUD in a representative moment; rendering is the game's own.

import { terrainHeight } from './world-terrain.js';
import { MISSIONS } from './missions.js';
import { FLEET, specFor } from './fleet.js';
import { makeEnv } from './environment.js';
import { newFaultState, faultModifiers } from './faults.js';
import { newAircraft } from './flight-model.js';

const headingToward = (from, to) => Math.atan2(to.x - from.x, -(to.z - from.z));

// time/weather/difficulty indices into environment.js tables.
function baseState(missionIndex, planeIndex, timeIdx, weatherIdx, diffIdx) {
  const mission = MISSIONS[missionIndex];
  const env = makeEnv(timeIdx, weatherIdx, diffIdx);
  const rings = mission.rings();
  rings.forEach((r) => { r.radius *= env.difficulty.ringScale; });
  return {
    phase: 'flying', course: mission, courseName: mission.name,
    rings, nextRing: 0, score: 0, elapsed: 0,
    message: '', subMessage: '', messageUntil: 0, streak: 0,
    cameraMode: 'chase', frozen: true, finished: false,
    env, fault: newFaultState(), mods: faultModifiers(newFaultState(), 0),
    toast: '', toastUntil: 0, trophies: 17,
    planeIndex,
  };
}

function markPassed(state, count) {
  state.rings.forEach((ring, i) => { ring.passed = i < count; });
  state.nextRing = count;
}

function posedAircraft(planeIndex) {
  const a = newAircraft(specFor(FLEET[planeIndex]));
  a.engineOn = true; a.airborne = true; a.propAngle = 0.7;
  return a;
}

export function poseScene(name) {
  if (name === 'cockpit') {
    // Comet twin on runway 09 at rotate speed, golden hour.
    const state = baseState(2, 3, 2, 1, 1);
    const a = posedAircraft(3);
    Object.assign(a, {
      x: -40, z: 0, y: terrainHeight(-40, 0) + 3.4, heading: Math.PI / 2,
      pitch: 0.055, roll: 0, speed: 42, throttle: 1, gearDown: true,
      fuel: 148, airborne: false, vy: 0,
    });
    state.cameraMode = 'cockpit';
    state.elapsed = 14;
    state.message = 'ROTATE — EASE HER UP';
    state.subMessage = 'AV-4 Comet · Dusk Mail Run · Valley Breeze';
    state.messageUntil = 999;
    return { aircraft: a, state };
  }

  if (name === 'storm') {
    // Heron floatplane over the lit town in a thunderhead, rain streaking,
    // a fault on the banner and the checklist half run.
    const state = baseState(5, 2, 2, 6, 2);
    markPassed(state, 4);
    const ring = state.rings[4];
    const a = posedAircraft(2);
    Object.assign(a, { x: ring.x - 235, z: ring.z + 150, y: ring.y + 38,
      pitch: 0.02, roll: -0.24, speed: 52, throttle: 0.82, gearDown: true, fuel: 88 });
    a.heading = headingToward(a, ring);
    state.score = 18450; state.elapsed = 196; state.streak = 4;
    state.message = 'RESCUE DROP — ZONE 5';
    state.subMessage = 'Slow and low drops true · ×3.60 in this weather';
    state.messageUntil = 999;
    state.fault.active = {
      name: 'Carburettor icing', system: 'Engine', effect: 'power', amount: 0.78,
      fixable: true, checklist: 'Carb heat FULL, throttle cycle', since: 9,
    };
    state.fault.checklist = 0.55;
    state.mods = faultModifiers(state.fault, 187);
    state.toast = '🏆 Storm Rider — Complete a sortie in a Thunderhead';
    state.toastUntil = 999;
    return { aircraft: a, state };
  }

  if (name === 'night') {
    // Falcon on final for runway 09 under a full moon, town lights below.
    const state = baseState(2, 5, 3, 0, 2);
    markPassed(state, state.rings.length);
    const a = posedAircraft(5);
    Object.assign(a, {
      x: -760, z: 6, y: terrainHeight(0, 0) + 46, heading: Math.PI / 2,
      pitch: -0.045, roll: -0.05, speed: 44, throttle: 0.34, gearDown: true,
      fuel: 31, vy: -2.6,
    });
    state.score = 41280; state.elapsed = 248;
    state.message = 'FINAL — CLEARED TO LAND 09';
    state.subMessage = 'Night Mail · Ace · ×2.70';
    state.messageUntil = 999;
    return { aircraft: a, state };
  }

  // Cover: Falcon banked westbound straight into the low sun, a fat gold
  // ring dead ahead, river and patchwork fields spread below, town lights
  // behind the wing. Sun azimuth 268 / elevation 8 puts the disc in frame.
  const state = baseState(0, 5, 2, 1, 1);
  markPassed(state, 5);
  const ring = state.rings[5];               // west side of the circuit
  const a = posedAircraft(5);
  Object.assign(a, {
    x: ring.x + 300, z: ring.z + 26, y: ring.y + 16,
    pitch: 0.035, roll: -0.27, speed: 74, throttle: 0.86, gearDown: false, fuel: 58,
  });
  a.heading = headingToward(a, ring);        // ~west, into the sun
  state.score = 12950; state.elapsed = 97; state.streak = 5;
  state.message = 'RING 6 — THREAD THE GOLD';
  state.subMessage = 'AV-6 Falcon · Golden Hour · Valley Breeze · ×1.47';
  state.messageUntil = 999;
  state.toast = '🏆 On a Roll — Five rings without a miss in between';
  state.toastUntil = 999;
  return { aircraft: a, state };
}
