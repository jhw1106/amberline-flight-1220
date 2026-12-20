// flight-model.js — arcade-but-honest aerodynamics for the Amberline trainer:
// throttle/energy trade, banked turns, a real stall break, gear drag, fuel
// burn, ground effect and damage that turns a sortie into decisions.

import { terrainHeight, clamp, WORLD } from './world-terrain.js';

export function newAircraft() {
  return {
    x: -380, y: terrainHeight(-380, 0) + 3.2, z: 0,   // lined up on runway 09
    heading: Math.PI / 2,          // radians, 0 = north, clockwise from above
    pitch: 0, roll: 0,            // radians; pitch + = nose up
    speed: 0,                      // m/s along the flight path
    throttle: 0, vy: 0,
    gearDown: true, gearTransit: 0,
    fuel: 100, damage: 0, engineOn: true,
    airborne: false, stalled: false, crashed: false, landed: false,
    propAngle: 0, gForce: 1, sinkAtTouchdown: 0, touchdownSpeed: 0,
  };
}

const STALL_SPEED = 26;            // m/s clean, gear/flaps shift it a little
const MAX_SPEED = 118;

// Advance the aircraft one step. input: {pitch, roll, throttleDelta, brake}
export function stepFlight(a, input, dt) {
  if (a.crashed) return;
  a.propAngle += dt * (4 + a.throttle * 46) * (a.engineOn ? 1 : 0.12);

  // --- controls -----------------------------------------------------------
  a.throttle = clamp(a.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  const authority = clamp(a.speed / 42, 0.25, 1.15);
  a.roll += input.roll * dt * 1.9 * authority;
  a.roll *= Math.pow(0.35, dt);                       // gentle self-levelling
  a.roll = clamp(a.roll, -1.25, 1.25);
  a.pitch += input.pitch * dt * 0.85 * authority;
  a.pitch = clamp(a.pitch, -0.62, 0.55);
  if (!a.airborne) { a.roll *= 0.8; a.pitch = clamp(a.pitch, -0.02, 0.30); }

  // --- energy -------------------------------------------------------------
  const thrust = a.engineOn && a.fuel > 0 ? a.throttle * 13.5 : 0;
  const drag = 0.0016 * a.speed * a.speed + (a.gearDown ? 0.55 : 0) + Math.abs(a.roll) * 0.8;
  const gravityAlongPath = -Math.sin(a.pitch) * 9.81 * 0.82;
  a.speed += (thrust - drag + gravityAlongPath) * dt;
  if (input.brake && !a.airborne) a.speed -= 14 * dt;
  if (input.brake && a.airborne) a.speed -= 3.2 * dt;  // slip / airbrake
  a.speed = clamp(a.speed, 0, MAX_SPEED);

  // --- fuel & engine --------------------------------------------------------
  if (a.engineOn && a.fuel > 0) a.fuel = Math.max(0, a.fuel - dt * (0.16 + a.throttle * 0.62));
  if (a.fuel <= 0) a.engineOn = false;

  // --- stall ----------------------------------------------------------------
  const stallAt = STALL_SPEED + (a.gearDown ? -2.5 : 0) + Math.abs(a.roll) * 7;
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
  if (a.airborne && a.speed < stallAt) vy -= (stallAt - a.speed) * 0.55;
  a.vy = vy;

  const vx = Math.sin(a.heading) * Math.cos(a.pitch) * a.speed;
  const vz = -Math.cos(a.heading) * Math.cos(a.pitch) * a.speed;
  a.x += vx * dt; a.z += vz * dt; a.y += vy * dt;
  a.y = Math.min(a.y, WORLD.ceiling);
  a.gForce = 1 + Math.abs(Math.tan(a.roll)) * 0.9 + Math.max(0, input.pitch) * 0.6;

  // --- ground contact ---------------------------------------------------------
  const gearHeight = a.gearDown ? 3.2 : 1.4;
  const floor = groundY + gearHeight;
  if (a.y <= floor) {
    const onRunway = Math.abs(a.x) < WORLD.runway.length / 2 + 60 && Math.abs(a.z) < 34;
    if (a.airborne) {
      a.sinkAtTouchdown = Math.abs(Math.min(vy, 0));
      a.touchdownSpeed = a.speed * 3.6;
      const rough = !onRunway || !a.gearDown || a.sinkAtTouchdown > 6.5
        || Math.abs(a.roll) > 0.42 || a.speed * 3.6 > 210;
      if (rough) {
        a.damage += onRunway && a.gearDown ? 45 : 100;
        if (a.damage >= 100) { a.crashed = true; a.speed = 0; }
      } else {
        a.landed = true;
      }
      a.airborne = false;
    }
    a.y = floor;
    if (a.pitch < 0) a.pitch *= 0.6;
    // Rolling resistance; grass and a belly landing stop you fast.
    a.speed -= dt * (onRunway ? 0.7 : 6.5) * (a.gearDown ? 1 : 3.2);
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
  // Ring plane faces the course direction: use distance-to-centre + approach.
  const dNow = Math.hypot(a.x - ring.x, a.y - ring.y, a.z - ring.z);
  const dPrev = Math.hypot(prev.x - ring.x, prev.y - ring.y, prev.z - ring.z);
  if (dNow < ring.radius && dNow <= dPrev + 0.001) {
    return { hit: true, offsetRatio: dNow / ring.radius };
  }
  return { hit: false, offsetRatio: dNow / ring.radius };
}
