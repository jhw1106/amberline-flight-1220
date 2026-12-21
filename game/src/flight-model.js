// flight-model.js — arcade-but-honest aerodynamics for all six club aircraft:
// throttle/energy trade, banked turns, a real stall break, gear drag, fuel
// burn, ground effect, wind drift, gusts, thermals, fault effects and damage
// that turns a sortie into decisions. Spec comes from fleet.js + hangar.js.

import { terrainHeight, clamp, WORLD, isWater } from './world-terrain.js';
import { FLEET, specFor } from './fleet.js';

export function newAircraft(spec = specFor(FLEET[0])) {
  return {
    x: -380, y: terrainHeight(-380, 0) + 3.2, z: 0,   // lined up on runway 09
    heading: Math.PI / 2,          // radians, 0 = north, clockwise from above
    pitch: 0, roll: 0,            // radians; pitch + = nose up
    speed: 0,                      // m/s along the flight path
    throttle: 0, vy: 0,
    gearDown: true, gearTransit: 0,
    fuel: spec.fuelCap, fuelCap: spec.fuelCap, damage: 0, engineOn: true,
    airborne: false, stalled: false, crashed: false, landed: false,
    propAngle: 0, gForce: 1, sinkAtTouchdown: 0, touchdownSpeed: 0,
    spec, plane: spec.plane, spraySeconds: 0, onWater: false,
  };
}

// Advance the aircraft one step.
// input: {pitch, roll, throttleDelta, brake, spray}
// env:   {wind:[vx,vz], weather} from environment.js (optional)
// mods:  fault modifiers from faults.js (optional)
export function stepFlight(a, input, dt, env = null, mods = null, time = 0) {
  if (a.crashed) return;
  const spec = a.spec;
  const m = mods ?? { thrust: 1, drag: 0, rollBias: 0, pitchBias: 0, fuelLeak: 0 };
  a.propAngle += dt * (4 + a.throttle * 46) * (a.engineOn ? 1 : 0.12);

  // --- controls -----------------------------------------------------------
  a.throttle = clamp(a.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  const authority = clamp(a.speed / 42, 0.25, 1.15) * spec.agility;
  a.roll += (input.roll * 1.9 * authority + m.rollBias * 0.5) * dt;
  a.roll *= Math.pow(0.35, dt);                       // gentle self-levelling
  a.roll = clamp(a.roll, -1.25, 1.25);
  a.pitch += (input.pitch * 0.85 * authority + m.pitchBias * 0.22) * dt;
  a.pitch = clamp(a.pitch, -0.62, 0.55);
  if (!a.airborne) { a.roll *= 0.8; a.pitch = clamp(a.pitch, -0.02, 0.30); }

  // Weather shakes: turbulence rolls and pitches the airframe.
  const turb = env?.weather?.turb ?? 0;
  if (a.airborne && turb > 0) {
    a.roll += Math.sin(time * 3.1 + a.x * 0.004) * turb * dt * 0.55;
    a.pitch += Math.sin(time * 2.3 + a.z * 0.005) * turb * dt * 0.16;
  }

  // --- energy -------------------------------------------------------------
  const thrust = a.engineOn && a.fuel > 0 ? a.throttle * spec.thrust * m.thrust : 0;
  const drag = spec.dragK * a.speed * a.speed
    + (a.gearDown && !spec.floats ? 0.55 : 0)
    + Math.abs(a.roll) * 0.8 + m.drag * 0.9;
  const gravityAlongPath = -Math.sin(a.pitch) * 9.81 * 0.82;
  a.speed += (thrust - drag + gravityAlongPath) * dt;
  if (input.brake && !a.airborne) a.speed -= 14 * dt;
  if (input.brake && a.airborne) a.speed -= 3.2 * dt;  // slip / airbrake
  a.speed = clamp(a.speed, 0, spec.maxSpeed * 1.12);

  // --- fuel & engine --------------------------------------------------------
  if (a.engineOn && a.fuel > 0) {
    a.fuel = Math.max(0, a.fuel - dt * (0.10 + a.throttle * 0.34) * spec.burnK);
  }
  if (m.fuelLeak > 0) a.fuel = Math.max(0, a.fuel - dt * m.fuelLeak * 0.55);
  if (a.fuel <= 0) a.engineOn = false;

  // --- stall ----------------------------------------------------------------
  const stallAt = spec.stallSpeed + (a.gearDown ? -2.5 : 0) + Math.abs(a.roll) * 7;
  a.stalled = a.airborne && a.speed < stallAt;
  if (a.stalled) {
    a.pitch -= dt * 0.55;                              // nose drops through
    a.roll += Math.sin(performance.now() / 130) * dt * 0.35;
  }

  // --- kinematics -----------------------------------------------------------
  const turnRate = a.airborne ? Math.tan(a.roll) * 9.81 / Math.max(a.speed, 18) : 0;
  a.heading += clamp(turnRate, -0.85, 0.85) * dt;
  const groundY = terrainHeight(a.x, a.z);
  const liftFactor = a.stalled ? 0.35 : clamp((a.speed - stallAt * 0.72) / 16, 0, 1);
  let vy = Math.sin(a.pitch) * a.speed * liftFactor;
  if (a.airborne && a.speed < stallAt) vy -= (stallAt - a.speed) * 0.55 * spec.glideK;
  // Thermals: rising columns over sun-baked fields on a thermal day.
  const thermal = env?.weather?.thermal ?? 0;
  if (a.airborne && thermal > 0) {
    const lift = Math.max(0, Math.sin(a.x / 620) * Math.cos(a.z / 540)) * 4.2 * thermal;
    vy += lift;
    a.inThermal = lift > 1.6;
  } else a.inThermal = false;
  a.vy = vy;

  // Wind drift + gusts push the whole aeroplane sideways.
  let windX = 0, windZ = 0;
  if (env && a.airborne) {
    const gust = 1 + (env.weather.gust ?? 0) * Math.sin(time * 1.7 + a.x * 0.002) * 0.9;
    windX = env.wind[0] * gust; windZ = env.wind[1] * gust;
  }
  const vx = Math.sin(a.heading) * Math.cos(a.pitch) * a.speed + windX;
  const vz = -Math.cos(a.heading) * Math.cos(a.pitch) * a.speed + windZ;
  a.x += vx * dt; a.z += vz * dt; a.y += vy * dt;
  a.y = Math.min(a.y, WORLD.ceiling);
  a.gForce = 1 + Math.abs(Math.tan(a.roll)) * 0.9 + Math.max(0, input.pitch) * 0.6;

  // --- ground contact ---------------------------------------------------------
  const gearHeight = a.gearDown ? 3.2 : 1.4;
  const floor = groundY + gearHeight;
  a.onWater = isWater(a.x, a.z);
  if (a.y <= floor) {
    const onRunway = Math.abs(a.x) < WORLD.runway.length / 2 + 60 && Math.abs(a.z) < 34;
    const onLake = a.onWater && spec.floats;
    if (a.airborne) {
      a.sinkAtTouchdown = Math.abs(Math.min(vy, 0));
      a.touchdownSpeed = a.speed * 3.6;
      const rough = (!onRunway && !onLake) || (!a.gearDown && !spec.floats)
        || a.sinkAtTouchdown > 6.5 || Math.abs(a.roll) > 0.42 || a.speed * 3.6 > 230;
      if (rough) {
        a.damage += (onRunway || onLake) && a.gearDown ? 45 : 100;
        if (a.damage >= 100) { a.crashed = true; a.speed = 0; }
      } else {
        a.landed = true;
      }
      a.airborne = false;
    }
    a.y = floor;
    if (a.pitch < 0) a.pitch *= 0.6;
    // Rolling resistance; grass and a belly landing stop you fast.
    const surface = onRunway || onLake ? 0.7 : 6.5;
    a.speed -= dt * surface * (a.gearDown || spec.floats ? 1 : 3.2);
    a.speed = Math.max(0, a.speed);
  } else if (a.y > floor + 1.2 && a.speed > stallAt * 0.9) {
    a.airborne = true; a.landed = false;
  }

  // Rotate: enough speed + back pressure lifts her off the strip.
  if (!a.airborne && a.speed > stallAt + 4 && a.pitch > 0.10) {
    a.airborne = true; a.landed = false; a.y += 1.5;
  }
}

// Heading in degrees 000-359 for the compass tape.
export function headingDeg(a) {
  return ((a.heading * 180 / Math.PI) % 360 + 360) % 360;
}

// Is the aircraft inside the ring's disc this frame (crossing its plane)?
export function ringCrossing(a, prev, ring) {
  const dNow = Math.hypot(a.x - ring.x, a.y - ring.y, a.z - ring.z);
  const dPrev = Math.hypot(prev.x - ring.x, prev.y - ring.y, prev.z - ring.z);
  if (dNow < ring.radius && dNow <= dPrev + 0.001) {
    return { hit: true, offsetRatio: dNow / ring.radius };
  }
  return { hit: false, offsetRatio: dNow / ring.radius };
}
