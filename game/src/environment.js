// environment.js — time of day, weather and difficulty. Every sortie is one
// cell of 12 missions x 6 aircraft x 8 weathers x 4 times x 3 difficulties
// = 6,912 sorties, and every axis really flies: sun position and sky palette,
// wind/gusts/rain/fog/turbulence, ring size, fault odds and score multiplier.

// Sky palettes are gradient stops top->horizon; sunAz/sunEl place the disc.
export const TIMES = [
  {
    id: 'dawn', name: 'Dawn Patrol', clock: '05:50', sunAz: 78, sunEl: 7,
    sky: ['#3a4a86', '#7d6aa8', '#e08a7a', '#ffb37a', '#ffe0ae'],
    ambient: [1.0, 0.86, 0.78], haze: 'rgba(255,190,150,', stars: 0.15, mult: 1.1,
  },
  {
    id: 'midday', name: 'Midday', clock: '12:20', sunAz: 178, sunEl: 58,
    sky: ['#2f6fd0', '#5f9fe0', '#9fd0ee', '#cfeaf6', '#eef8fc'],
    ambient: [1.05, 1.05, 1.02], haze: 'rgba(200,225,245,', stars: 0, mult: 1.0,
  },
  {
    id: 'golden', name: 'Golden Hour', clock: '18:40', sunAz: 268, sunEl: 8,
    sky: ['#46548f', '#8a6aa8', '#dd7f7e', '#f59a5c', '#ffe3ae'],
    ambient: [1.06, 0.9, 0.76], haze: 'rgba(255,180,130,', stars: 0.05, mult: 1.0,
  },
  {
    id: 'night', name: 'Night Mail', clock: '22:15', sunAz: 300, sunEl: -14,
    sky: ['#05081c', '#0d1430', '#1c2450', '#33355e', '#4a4066'],
    ambient: [0.42, 0.46, 0.62], haze: 'rgba(40,50,90,', stars: 1, mult: 1.35,
  },
];

// wind: [fromDeg, knots]; gust/turbulence shake the airframe; rain/fog are
// 0..1 render + visibility; thermal gives free lift in patches.
export const WEATHERS = [
  { id: 'calm', name: 'Calm & Clear', wind: [0, 0], gust: 0, turb: 0, rain: 0, fog: 0, cloud: 0.35, dark: 0, thermal: 0, mult: 1.0 },
  { id: 'breeze', name: 'Valley Breeze', wind: [250, 9], gust: 0.15, turb: 0.1, rain: 0, fog: 0, cloud: 0.5, dark: 0, thermal: 0.2, mult: 1.05 },
  { id: 'crosswind', name: 'Crosswind 18kt', wind: [175, 18], gust: 0.3, turb: 0.25, rain: 0, fog: 0, cloud: 0.55, dark: 0.1, thermal: 0, mult: 1.2 },
  { id: 'gustfront', name: 'Gust Front', wind: [290, 24], gust: 0.85, turb: 0.7, rain: 0.15, fog: 0.1, cloud: 0.85, dark: 0.45, thermal: 0, mult: 1.4 },
  { id: 'squall', name: 'Rain Squall', wind: [230, 16], gust: 0.5, turb: 0.45, rain: 0.85, fog: 0.3, cloud: 0.95, dark: 0.6, thermal: 0, mult: 1.45 },
  { id: 'fog', name: 'Valley Fog', wind: [90, 4], gust: 0.05, turb: 0.05, rain: 0, fog: 0.9, cloud: 0.7, dark: 0.25, thermal: 0, mult: 1.5 },
  { id: 'thunder', name: 'Thunderhead', wind: [315, 28], gust: 1.0, turb: 1.0, rain: 1.0, fog: 0.35, cloud: 1.0, dark: 0.85, thermal: 0, mult: 1.8 },
  { id: 'thermals', name: 'Thermal Day', wind: [200, 7], gust: 0.2, turb: 0.3, rain: 0, fog: 0, cloud: 0.65, dark: 0, thermal: 1.0, mult: 1.1 },
];

export const DIFFICULTIES = [
  { id: 'club', name: 'Club', ringScale: 1.15, faultOdds: 0.06, mult: 1.0, blurb: 'Wide rings, kind skies' },
  { id: 'pro', name: 'Pro', ringScale: 1.0, faultOdds: 0.22, mult: 1.4, blurb: 'Standard rings, real faults' },
  { id: 'ace', name: 'Ace', ringScale: 0.78, faultOdds: 0.45, mult: 2.0, blurb: 'Tight rings, gremlins aboard' },
];

// Wind vector in m/s blowing toward (vx, vz). fromDeg is where it comes from.
export function windVector(weather) {
  const [fromDeg, knots] = weather.wind;
  const ms = knots * 0.514;
  const toward = (fromDeg + 180) * Math.PI / 180;
  return [Math.sin(toward) * ms, -Math.cos(toward) * ms];
}

// Sun direction (unit, toward the sun) for a time of day.
export function sunDirection(time) {
  const az = time.sunAz * Math.PI / 180, el = time.sunEl * Math.PI / 180;
  return [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];
}

export function makeEnv(timeIdx, weatherIdx, diffIdx) {
  const time = TIMES[timeIdx], weather = WEATHERS[weatherIdx], difficulty = DIFFICULTIES[diffIdx];
  return {
    time, weather, difficulty,
    wind: windVector(weather),
    sun: sunDirection(time),
    mult: time.mult * weather.mult * difficulty.mult,
    label: `${time.name} · ${weather.name} · ${difficulty.name}`,
  };
}

export const SORTIE_COUNT = 12 * 6 * WEATHERS.length * TIMES.length * DIFFICULTIES.length;
