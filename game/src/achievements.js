// achievements.js — 24 club trophies, kept in localStorage across sorties.
// main.js feeds events in; unlocks come back as toast strings for the HUD.

export const ACHIEVEMENTS = [
  ['first-ring', 'First Gold', 'Thread your first ring'],
  ['dead-centre', 'Dead Centre', 'Thread a ring within 10% of centre'],
  ['streak-5', 'On a Roll', 'Five rings without a miss in between'],
  ['streak-10', 'Untouchable', 'Ten rings in a row'],
  ['full-course', 'Full House', 'Thread every ring on a sortie'],
  ['greased', 'Greased It', 'Land with a sink rate under 1.6 m/s'],
  ['night-owl', 'Night Owl', 'Complete a Night Mail sortie'],
  ['storm-rider', 'Storm Rider', 'Complete a sortie in a Thunderhead'],
  ['fog-angel', 'Fog Angel', 'Complete a sortie in Valley Fog'],
  ['speed-300', '300 Club', 'Exceed 300 km/h'],
  ['speed-400', '400 Club', 'Exceed 400 km/h in the Falcon'],
  ['high-1000', 'Thin Air', 'Climb above 1,000 m'],
  ['high-1800', 'Ceiling Scraper', 'Climb above 1,800 m'],
  ['low-pass', 'Hedge Hopper', 'Fly below 25 m AGL at speed, airborne'],
  ['dead-stick', 'Dead-Stick Hero', 'Land safely with the engine out'],
  ['fault-fixed', 'Gremlin Wrangler', 'Fix a fault with the checklist (F)'],
  ['fault-nursed', 'Nurse Her Home', 'Land safely with an active fault'],
  ['six-planes', 'Fleet Captain', 'Fly all six aircraft'],
  ['twelve-missions', 'Club Legend', 'Fly all twelve mission kinds'],
  ['score-20k', 'Twenty Thousand', 'Score 20,000 on one sortie'],
  ['score-40k', 'Ace of the Valley', 'Score 40,000 on one sortie'],
  ['lake-landing', 'Lake District', 'Put the Heron down on the lake'],
  ['crop-master', 'Crop Master', 'Spray 60 seconds of low passes'],
  ['endurance', 'Iron Bladder', 'Finish the 24-ring Endurance'],
];

const KEY = 'amberline-achievements-v2';
const PLANES_KEY = 'amberline-planes-flown';
const MISSIONS_KEY = 'amberline-missions-flown';

function loadSet(key) {
  try { return new Set(JSON.parse(localStorage.getItem(key) || '[]')); }
  catch { return new Set(); }
}
function saveSet(key, set) {
  try { localStorage.setItem(key, JSON.stringify([...set])); } catch { /* private mode */ }
}

export class TrophyCase {
  constructor() {
    this.unlocked = loadSet(KEY);
    this.planes = loadSet(PLANES_KEY);
    this.missions = loadSet(MISSIONS_KEY);
    this.queue = [];               // toast strings waiting for the HUD
  }
  get count() { return this.unlocked.size; }
  unlock(id) {
    if (this.unlocked.has(id)) return false;
    const def = ACHIEVEMENTS.find((a) => a[0] === id);
    if (!def) return false;
    this.unlocked.add(id); saveSet(KEY, this.unlocked);
    this.queue.push(`🏆 ${def[1]} — ${def[2]}`);
    return true;
  }
  flewPlane(id) {
    this.planes.add(id); saveSet(PLANES_KEY, this.planes);
    if (this.planes.size >= 6) this.unlock('six-planes');
  }
  flewMission(id) {
    this.missions.add(id); saveSet(MISSIONS_KEY, this.missions);
    if (this.missions.size >= 12) this.unlock('twelve-missions');
  }
  nextToast() { return this.queue.shift() ?? null; }
}
