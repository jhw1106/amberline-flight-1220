// hangar.js — 84 part swaps: 6 slots x 14 parts. Every part really changes
// the aeroplane (power, drag, stall, tank, burn, gear drag, instrument fit);
// the hangar card in the title screen cycles them and shows the trade-offs.
// A part is [name, maker, delta] where delta scales spec fields.

const P = (name, maker, delta) => ({ name, maker, delta });

export const PART_SLOTS = [
  {
    id: 'engine', name: 'Engine', icon: '⚙',
    parts: [
      P('Stock flat-four', 'Amberline', {}),
      P('High-compression pistons', 'Kestrel Racing', { thrust: 1.12, burnK: 1.15 }),
      P('Turbocharger kit', 'Alpen Aero', { thrust: 1.22, burnK: 1.3, dragK: 1.05 }),
      P('Supercharger, two-stage', 'Halloway', { thrust: 1.3, burnK: 1.45 }),
      P('Lean-burn economy tune', 'Vela', { thrust: 0.94, burnK: 0.72 }),
      P('Racing camshaft', 'Kestrel Racing', { thrust: 1.16, burnK: 1.22, maxSpeed: 1.05 }),
      P('Water-methanol injection', 'Sparrow Works', { thrust: 1.26, burnK: 1.35, maxSpeed: 1.04 }),
      P('Ported cylinder heads', 'Amberline', { thrust: 1.08, burnK: 1.06 }),
      P('Cold-air induction', 'Northfield', { thrust: 1.06, burnK: 0.97 }),
      P('Electronic ignition', 'VoltAir', { thrust: 1.04, burnK: 0.92 }),
      P('Balanced crankshaft', 'Halloway', { thrust: 1.05, agility: 1.04 }),
      P('Oversize oil cooler', 'Desert Air', { thrust: 1.07, dragK: 1.04 }),
      P('Featherweight exhaust', 'Vela', { thrust: 1.05, dragK: 0.96, agility: 1.03 }),
      P('Club overhauled spare', 'Aero Club', { thrust: 0.97, burnK: 0.95 }),
    ],
  },
  {
    id: 'propeller', name: 'Propeller', icon: '✦',
    parts: [
      P('Stock two-blade', 'Amberline', {}),
      P('Constant-speed three-blade', 'Hartline', { thrust: 1.1, burnK: 1.05 }),
      P('Climb-pitch prop', 'Hartline', { thrust: 1.14, maxSpeed: 0.94 }),
      P('Cruise-pitch prop', 'Hartline', { thrust: 0.95, maxSpeed: 1.07, burnK: 0.94 }),
      P('Carbon scimitar blades', 'Vela', { thrust: 1.08, maxSpeed: 1.04, agility: 1.03 }),
      P('Wooden club prop', 'Halloway', { thrust: 0.96, burnK: 0.96 }),
      P('Four-blade quiet prop', 'Northfield', { thrust: 1.06, dragK: 1.03 }),
      P('Reversible-pitch kit', 'Lakeshore', { thrust: 1.05, agility: 1.02 }),
      P('Polished spinner + cuffs', 'Kestrel Racing', { dragK: 0.94, maxSpeed: 1.03 }),
      P('Ground-adjustable blades', 'Sparrow Works', { thrust: 1.07, maxSpeed: 1.02 }),
      P('Folding glider prop', 'Vela', { dragK: 0.88, thrust: 0.97 }),
      P('Wide-chord paddle blades', 'Desert Air', { thrust: 1.12, maxSpeed: 0.97 }),
      P('Swept-tip racing prop', 'Kestrel Racing', { maxSpeed: 1.08, thrust: 1.02, burnK: 1.1 }),
      P('Spare from the hangar shelf', 'Aero Club', { thrust: 0.98 }),
    ],
  },
  {
    id: 'wing', name: 'Wing kit', icon: '⌒',
    parts: [
      P('Stock wing', 'Amberline', {}),
      P('Winglets', 'Vela', { dragK: 0.92, stallSpeed: 0.97 }),
      P('Vortex generators', 'Northfield', { stallSpeed: 0.9, agility: 1.06, dragK: 1.03 }),
      P('Drooped leading edge', 'Alpen Aero', { stallSpeed: 0.88, maxSpeed: 0.98 }),
      P('Clip-tip racing wing', 'Kestrel Racing', { maxSpeed: 1.06, agility: 1.12, stallSpeed: 1.1 }),
      P('Long-span touring wing', 'Vela', { stallSpeed: 0.92, dragK: 0.9, agility: 0.92 }),
      P('Flaperon conversion', 'Sparrow Works', { agility: 1.14, stallSpeed: 0.95 }),
      P('Laminar-flow polish', 'Hartline', { dragK: 0.93, maxSpeed: 1.03 }),
      P('Gap seals + fairings', 'Amberline', { dragK: 0.95 }),
      P('Heavy-duty spar', 'Halloway', { agility: 1.05, dragK: 1.04 }),
      P('Spades on the ailerons', 'Halloway', { agility: 1.1 }),
      P('Speed brakes, upper wing', 'Alpen Aero', { agility: 1.04, stallSpeed: 0.96 }),
      P('Fabric re-cover, silver', 'Aero Club', { dragK: 1.02, stallSpeed: 0.98 }),
      P('Carbon spar caps', 'Vela', { agility: 1.08, dragK: 0.97 }),
    ],
  },
  {
    id: 'fuel', name: 'Fuel system', icon: '⛽',
    parts: [
      P('Stock tank', 'Amberline', {}),
      P('Long-range tip tanks', 'Northfield', { fuelCap: 1.45, dragK: 1.06, agility: 0.96 }),
      P('Ferry bladder tank', 'Desert Air', { fuelCap: 1.8, agility: 0.9, dragK: 1.08 }),
      P('Lightweight racing cell', 'Kestrel Racing', { fuelCap: 0.7, agility: 1.07 }),
      P('Header tank + boost pump', 'Amberline', { thrust: 1.03 }),
      P('Fuel-flow computer', 'VoltAir', { burnK: 0.9 }),
      P('Gravity-feed conversion', 'Aero Club', { burnK: 0.96, thrust: 0.98 }),
      P('Twin selector valves', 'Lakeshore', { burnK: 0.94 }),
      P('Insulated fuel lines', 'Alpen Aero', { thrust: 1.02, burnK: 0.97 }),
      P('Auxiliary belly tank', 'Sparrow Works', { fuelCap: 1.3, dragK: 1.09 }),
      P('Streamlined drop tank', 'Hartline', { fuelCap: 1.35, dragK: 1.04, maxSpeed: 0.99 }),
      P('Race fuel, 100LL+', 'Kestrel Racing', { thrust: 1.09, burnK: 1.18 }),
      P('Economy mixture control', 'Vela', { burnK: 0.85, thrust: 0.97 }),
      P('Club bowser special', 'Aero Club', { fuelCap: 1.1 }),
    ],
  },
  {
    id: 'gear', name: 'Landing gear', icon: '◎',
    parts: [
      P('Stock gear', 'Amberline', {}),
      P('Wheel spats', 'Amberline', { dragK: 0.94 }),
      P('Retractable conversion', 'Hartline', { dragK: 0.86, maxSpeed: 1.05 }),
      P('Tundra tyres', 'Desert Air', { dragK: 1.12, agility: 0.97 }),
      P('Ski kit', 'Alpen Aero', { dragK: 1.08 }),
      P('Float struts, streamlined', 'Lakeshore', { dragK: 0.95 }),
      P('Carbon gear legs', 'Vela', { agility: 1.04, dragK: 0.98 }),
      P('Heavy-duty oleos', 'Halloway', { agility: 0.98 }),
      P('Tailwheel steering kit', 'Sparrow Works', { agility: 1.03 }),
      P('Gear-door fairings', 'Northfield', { dragK: 0.93, maxSpeed: 1.02 }),
      P('Mudguards + scrapers', 'Aero Club', { dragK: 1.03 }),
      P('Racing micro-wheels', 'Kestrel Racing', { dragK: 0.9, maxSpeed: 1.03 }),
      P('Amphibious floats', 'Lakeshore', { dragK: 1.14, fuelCap: 1.05 }),
      P('Spare wheel + toolkit', 'Aero Club', { agility: 0.99 }),
    ],
  },
  {
    id: 'avionics', name: 'Avionics', icon: '◉',
    parts: [
      P('Steam gauges', 'Amberline', {}),
      P('Glass panel', 'VoltAir', { agility: 1.03 }),
      P('GPS moving map', 'VoltAir', { agility: 1.02 }),
      P('Autopilot, two-axis', 'Northfield', { agility: 1.05, burnK: 0.97 }),
      P('Angle-of-attack indexer', 'Alpen Aero', { stallSpeed: 0.95 }),
      P('Engine monitor', 'VoltAir', { burnK: 0.93 }),
      P('Stormscope', 'Northfield', { agility: 1.02 }),
      P('Traffic display', 'VoltAir', { agility: 1.01 }),
      P('Synthetic vision', 'VoltAir', { agility: 1.04 }),
      P('Lightweight headset + intercom', 'Aero Club', {}),
      P('Racing stopwatch panel', 'Kestrel Racing', { maxSpeed: 1.01 }),
      P('Compass, freshly swung', 'Aero Club', { agility: 1.01 }),
      P('Night-vision cockpit lighting', 'Northfield', { agility: 1.02 }),
      P('Paper chart + kneeboard', 'Aero Club', { burnK: 0.99 }),
    ],
  },
];

export const PART_COUNT = PART_SLOTS.reduce((n, s) => n + s.parts.length, 0);

// selection: array of part indices, one per slot. Returns a scaled spec copy
// plus the human-readable build sheet for the HUD/README.
export function applyParts(spec, selection) {
  const out = { ...spec };
  const sheet = [];
  PART_SLOTS.forEach((slot, i) => {
    const part = slot.parts[selection[i] ?? 0];
    sheet.push(`${slot.name}: ${part.name} (${part.maker})`);
    for (const [k, v] of Object.entries(part.delta)) {
      if (typeof out[k] === 'number') out[k] *= v;
    }
  });
  return { spec: out, sheet };
}

// One-line trade-off summary for the hangar card ("+12% power · +15% burn").
export function partSummary(part) {
  const labels = {
    thrust: 'power', maxSpeed: 'top speed', stallSpeed: 'stall', agility: 'agility',
    dragK: 'drag', fuelCap: 'tank', burnK: 'burn',
  };
  const bits = Object.entries(part.delta).map(([k, v]) => {
    const pct = Math.round((v - 1) * 100);
    return `${pct > 0 ? '+' : ''}${pct}% ${labels[k] ?? k}`;
  });
  return bits.length ? bits.join(' · ') : 'factory fit';
}
