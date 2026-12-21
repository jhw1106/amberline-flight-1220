// faults.js — 42 ways an old club aeroplane can ruin your evening. Each fault
// has a real mechanical effect on the flight model or instruments; press F to
// run the checklist — fixable faults clear after a few seconds of heads-down
// work, the rest you nurse home. Nursing a fault to a safe landing pays.

// effect kinds understood by flight-model.js / hud.js:
// power (thrust scale), drag (extra drag), rollBias, pitchBias, fuelLeak,
// gearStuck, compassDrift, speedErr (tape offset), radio (garbled messages),
// oilTemp (power decays), flapAsym (roll bias grows with speed), trimRunaway.
const F = (name, system, effect, amount, fixable, checklist) =>
  ({ name, system, effect, amount, fixable, checklist });

export const FAULTS = [
  F('Magneto drop, left', 'Ignition', 'power', 0.82, true, 'Mags BOTH, lean mixture'),
  F('Magneto drop, right', 'Ignition', 'power', 0.85, true, 'Mags BOTH, check P-leads'),
  F('Carburettor icing', 'Engine', 'power', 0.78, true, 'Carb heat FULL, throttle cycle'),
  F('Fouled spark plugs', 'Ignition', 'power', 0.88, true, 'Lean aggressively, mag check'),
  F('Fuel starvation, left tank', 'Fuel', 'power', 0.7, true, 'Selector BOTH, boost pump ON'),
  F('Blocked fuel vent', 'Fuel', 'power', 0.8, true, 'Switch tanks, descend'),
  F('Primer unlocked', 'Engine', 'fuelLeak', 0.5, true, 'Primer IN and LOCKED'),
  F('Fuel cap siphoning', 'Fuel', 'fuelLeak', 0.8, false, 'Land soon — cap is venting fuel'),
  F('Pinhole fuel line', 'Fuel', 'fuelLeak', 0.35, false, 'Mixture rich, plan a short final'),
  F('Oil temperature rising', 'Engine', 'oilTemp', 1, true, 'Cowl flaps OPEN, reduce power'),
  F('Oil pressure sagging', 'Engine', 'oilTemp', 1.4, false, 'Power back, nearest field'),
  F('Exhaust baffle loose', 'Engine', 'drag', 0.5, false, 'It rattles; fly gentle'),
  F('Cowling latch popped', 'Airframe', 'drag', 0.9, false, 'Slow down, land and latch it'),
  F('Inspection panel departed', 'Airframe', 'drag', 0.4, false, 'Note it for the engineers'),
  F('Flap asymmetry', 'Controls', 'flapAsym', 1, true, 'Flaps UP, trim for roll'),
  F('Aileron trim tab bent', 'Controls', 'rollBias', 0.35, true, 'Trim against it, fly the ball'),
  F('Rudder trim runaway', 'Controls', 'rollBias', -0.3, true, 'Trim breaker OUT'),
  F('Elevator trim runaway', 'Controls', 'pitchBias', 0.4, true, 'Trim breaker OUT, hold pressure'),
  F('Stick friction too tight', 'Controls', 'pitchBias', -0.2, true, 'Friction knob slacken'),
  F('Cable stretch, elevator', 'Controls', 'pitchBias', 0.25, false, 'Bigger inputs, gentle flare'),
  F('Gear motor failure', 'Gear', 'gearStuck', 1, true, 'Hand-crank the gear down'),
  F('Gear microswitch lying', 'Gear', 'gearStuck', 1, true, 'Cycle the lever, check greens'),
  F('Nosewheel shimmy damper', 'Gear', 'drag', 0.3, false, 'Keep weight off the nose'),
  F('Brake dragging, left', 'Gear', 'rollBias', 0.15, false, 'Taxi slow, wide turns'),
  F('Pitot tube iced', 'Instruments', 'speedErr', -55, true, 'Pitot heat ON'),
  F('Static port blocked', 'Instruments', 'speedErr', 38, true, 'Alternate static OPEN'),
  F('Compass deviation card lost', 'Instruments', 'compassDrift', 24, false, 'Steer by the river and town'),
  F('Gyro precessing', 'Instruments', 'compassDrift', -18, true, 'Cage and reset the gyro'),
  F('Vacuum pump failing', 'Instruments', 'compassDrift', 40, false, 'Partial panel — needle, ball, airspeed'),
  F('Radio stuck transmit', 'Avionics', 'radio', 1, true, 'Pull the radio breaker'),
  F('Intercom squeal', 'Avionics', 'radio', 1, true, 'Squelch up, volume down'),
  F('Alternator offline', 'Electrical', 'radio', 1, true, 'Load-shed, battery only'),
  F('Ammeter discharge', 'Electrical', 'oilTemp', 0.7, true, 'Non-essentials OFF'),
  F('Landing light short', 'Electrical', 'radio', 1, true, 'Light breaker OUT'),
  F('Prop governor hunting', 'Propeller', 'power', 0.9, true, 'Prop lever cycle, set 2400'),
  F('Prop blade nick', 'Propeller', 'drag', 0.35, false, 'Vibration — reduce RPM'),
  F('Spinner backplate crack', 'Propeller', 'drag', 0.45, false, 'Land and inspect'),
  F('Door seal whistling', 'Airframe', 'drag', 0.25, true, 'Shoulder the door, latch twice'),
  F('Window latch failed', 'Airframe', 'drag', 0.55, true, 'Slow below 160, latch it'),
  F('Bird strike, wing leading edge', 'Airframe', 'rollBias', 0.28, false, 'Check stall speed has risen'),
  F('Wasps in the pitot cover', 'Instruments', 'speedErr', -80, true, 'Pitot heat, tap the gauge'),
  F('Gremlin in the hangar', 'Unknown', 'flapAsym', 1.3, true, 'Full checklist, twice'),
];

export const FAULT_COUNT = FAULTS.length;

// Live fault state for one sortie.
export function newFaultState() {
  return { active: null, checklist: 0, survived: 0, nextCheckAt: 0 };
}

// Maybe spring a fault (called periodically in flight). odds from difficulty.
export function maybeFault(state, odds, rng = Math.random) {
  if (state.active || rng() > odds) return null;
  state.active = { ...FAULTS[Math.floor(rng() * FAULTS.length)], since: 0 };
  state.checklist = 0;
  return state.active;
}

// Advance the checklist while F is held; returns 'fixed' when it clears.
export function runChecklist(state, dt, holding) {
  if (!state.active) return null;
  state.active.since += dt;
  if (!holding || !state.active.fixable) return null;
  state.checklist += dt / 3.2;                 // ~3 seconds heads-down
  if (state.checklist >= 1) {
    const name = state.active.name;
    state.active = null; state.checklist = 0; state.survived++;
    return name;
  }
  return null;
}

// Aggregate mechanical modifiers the flight model applies this step.
export function faultModifiers(state, speedKmh) {
  const m = { thrust: 1, drag: 0, rollBias: 0, pitchBias: 0, fuelLeak: 0,
    gearStuck: false, compassDrift: 0, speedErr: 0, radio: false };
  const f = state.active;
  if (!f) return m;
  switch (f.effect) {
    case 'power': m.thrust = f.amount; break;
    case 'oilTemp': m.thrust = Math.max(0.55, 1 - f.since * 0.008 * f.amount); break;
    case 'drag': m.drag = f.amount; break;
    case 'rollBias': m.rollBias = f.amount; break;
    case 'pitchBias': m.pitchBias = f.amount; break;
    case 'flapAsym': m.rollBias = f.amount * 0.22 * Math.min(1, speedKmh / 200); break;
    case 'fuelLeak': m.fuelLeak = f.amount; break;
    case 'gearStuck': m.gearStuck = true; break;
    case 'compassDrift': m.compassDrift = f.amount; break;
    case 'speedErr': m.speedErr = f.amount; break;
    case 'radio': m.radio = true; break;
  }
  return m;
}
