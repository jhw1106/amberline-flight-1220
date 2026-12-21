// fleet.js — the Amber Valley Aero Club fleet: six flyable aircraft, each with
// its own airframe, livery, engine and handling. Pick one in the hangar; the
// flight model, chase renderer and cockpit all read from this table.

export const FLEET = [
  {
    id: 'kestrel', name: 'AM-09 Kestrel', role: 'Club trainer', maker: 'Amberline Works',
    wing: 'low', tail: 'single', gear: 'tricycle', engines: 1, seats: 2,
    hp: 180, topKmh: 285, stallKmh: 94, climb: 7.5, agility: 1.0, drag: 1.0,
    fuelCap: 100, burn: 1.0, spanM: 11.4, reg: ['AM', '09'],
    colours: { body: '#fdf6e3', shade: '#d9bd8a', accent: '#14635e', cheat: '#ff8a3c', canopy: '#31556b' },
    blurb: 'Forgiving, honest, the club favourite since 1962.',
    stats: { speed: 3, agility: 3, climb: 3, range: 3 },
  },
  {
    id: 'sparrowhawk', name: 'AV-2 Sparrowhawk', role: 'Aerobatic biplane', maker: 'Halloway & Sons',
    wing: 'biplane', tail: 'single', gear: 'taildragger', engines: 1, seats: 1,
    hp: 260, topKmh: 262, stallKmh: 82, climb: 11.5, agility: 1.55, drag: 1.35,
    fuelCap: 72, burn: 1.25, spanM: 8.6, reg: ['SH', '02'],
    colours: { body: '#f7ead2', shade: '#d8b98c', accent: '#b3312c', cheat: '#b3312c', canopy: '#4a2c2c' },
    blurb: 'Two wings, huge ailerons, turns inside a phone box.',
    stats: { speed: 3, agility: 5, climb: 5, range: 2 },
  },
  {
    id: 'heron', name: 'AV-3 Heron', role: 'Floatplane', maker: 'Lakeshore Aviation',
    wing: 'high', tail: 'single', gear: 'floats', engines: 1, seats: 4,
    hp: 300, topKmh: 238, stallKmh: 88, climb: 6.2, agility: 0.82, drag: 1.3,
    fuelCap: 130, burn: 1.1, spanM: 13.8, reg: ['HE', '03'],
    colours: { body: '#eef6fb', shade: '#b9d2e2', accent: '#1d6fb8', cheat: '#ffb347', canopy: '#274b63' },
    blurb: 'Lands on the lake as happily as on runway 09.',
    stats: { speed: 2, agility: 2, climb: 3, range: 5 },
  },
  {
    id: 'comet', name: 'AV-4 Comet', role: 'Twin tourer', maker: 'Amberline Works',
    wing: 'low', tail: 'twin', gear: 'tricycle', engines: 2, seats: 6,
    hp: 520, topKmh: 342, stallKmh: 112, climb: 9.8, agility: 0.88, drag: 0.92,
    fuelCap: 160, burn: 1.55, spanM: 14.6, reg: ['CO', '04'],
    colours: { body: '#f2f0ea', shade: '#c9c4b8', accent: '#e86a17', cheat: '#22303c', canopy: '#22303c' },
    blurb: 'Two engines, six seats, the mail run in half the time.',
    stats: { speed: 4, agility: 3, climb: 4, range: 5 },
  },
  {
    id: 'albatross', name: 'AV-5 Albatross', role: 'Motor glider', maker: 'Vela Sailplanes',
    wing: 'glider', tail: 't-tail', gear: 'tricycle', engines: 1, seats: 2,
    hp: 90, topKmh: 205, stallKmh: 68, climb: 4.6, agility: 0.78, drag: 0.55,
    fuelCap: 60, burn: 0.42, spanM: 18.9, reg: ['AL', '05'],
    colours: { body: '#ffffff', shade: '#d7dee6', accent: '#7a4fd0', cheat: '#38b6a5', canopy: '#2c3a55' },
    blurb: 'Sips fuel, rides thermals, out-glides everything.',
    stats: { speed: 2, agility: 2, climb: 2, range: 5 },
  },
  {
    id: 'falcon', name: 'AV-6 Falcon', role: 'Reno racer', maker: 'Kestrel Racing Co.',
    wing: 'gull', tail: 'single', gear: 'tricycle', engines: 1, seats: 1,
    hp: 640, topKmh: 428, stallKmh: 128, climb: 14.5, agility: 1.28, drag: 0.72,
    fuelCap: 84, burn: 1.9, spanM: 9.7, reg: ['FA', '06'],
    colours: { body: '#23262e', shade: '#101216', accent: '#f5b921', cheat: '#f5b921', canopy: '#141a26' },
    blurb: 'Black and gold, 428 km/h, bites if you fly her slow.',
    stats: { speed: 5, agility: 4, climb: 5, range: 1 },
  },
];

export const planeById = (id) => FLEET.find((p) => p.id === id) ?? FLEET[0];

// Derived flight-model spec for one aircraft (hangar parts scale it further).
export function specFor(plane) {
  return {
    plane,
    thrust: 6.2 + plane.hp / 58,              // m/s^2 at full throttle
    maxSpeed: plane.topKmh / 3.6,
    stallSpeed: plane.stallKmh / 3.6,
    agility: plane.agility,
    dragK: 0.0016 * plane.drag,
    fuelCap: plane.fuelCap,
    burnK: plane.burn,
    spanM: plane.spanM,
    floats: plane.gear === 'floats',
    glideK: plane.wing === 'glider' ? 0.35 : 1,   // sink when dead-stick
  };
}
