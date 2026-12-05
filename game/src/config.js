// Starward Survey — tuning constants. One place for every number the
// simulation and the renderer share, so a balance change is a one-line edit.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 5200, height: 3600 };
export const STAR = { x: 2600, y: 1800, radius: 150, heatRadius: 620, heatDps: 6 };

export const SHIP = {
  radius: 14,
  accel: 340, // px/s^2 at full thrust
  maxSpeed: 320,
  brake: 420, // px/s^2 while Space is held
  turnRate: 5.2, // rad/s toward the thrust direction
  fuelIdleDrain: 0.25, // per second, always
  fuelThrustDrain: 1.6, // per second at full thrust
  scanRange: 150, // distance from a target's edge that allows a scan
  harvestRange: 130,
};

export const ECONOMY = {
  fuelStart: 100,
  hullStart: 100,
  planetScanFuel: 9, // siphoned on a planet survey
  planetScanAlloy: 4,
  planetScanData: 25,
  anomalyData: 40,
  anomalyFuel: 5,
  podFuel: 20,
  rockAlloy: 6,
  asteroidHitDamage: 6,
  flareDamage: 14,
  mawDamage: 22,
  repairCostAlloy: 10, // per 25 hull at a surveyed planet (press Q near it)
  repairAmount: 25,
};

export const PLANETS = [
  { name: 'Veyl', color: '#d97b3f', radius: 46, orbit: 520, speed: 0.021, size: 1.0, blurb: 'Desert world — dune seas hide 3 alloy deposits.' },
  { name: 'Ostran', color: '#4fae8d', radius: 38, orbit: 760, speed: -0.016, size: 0.85, blurb: 'Ocean world — tidal flats rich in survey data.' },
  { name: 'Mirelle', color: '#7d6fd0', radius: 54, orbit: 1010, speed: 0.012, size: 1.15, blurb: 'Storm giant — ammonia clouds, deep-scan prize.' },
  { name: 'Kaveth', color: '#b8b0a0', radius: 30, orbit: 420, speed: 0.034, size: 0.7, blurb: 'Airless rock — cratered, cratered, cratered.' },
  { name: 'Solmarr', color: '#3f8fd9', radius: 44, orbit: 1290, speed: -0.009, size: 1.0, blurb: 'Ice world — frozen seas under a thin sky.' },
  { name: 'Threnody', color: '#c94f5e', radius: 36, orbit: 1560, speed: 0.007, size: 0.8, blurb: 'Volcanic world — lava rivers, unstable ground.' },
];

export const ANOMALIES = [
  { id: 'ark', name: 'Hollow Ark', kind: 'Derelict station', x: 700, y: 700, color: '#e8c85a', blurb: 'A derelict generation ship, silent for 200 years.' },
  { id: 'comet', name: 'Iceline Comet', kind: 'Comet', x: 4500, y: 600, color: '#9fd8ff', blurb: 'A comet shedding frozen volatiles — fuel-rich ice.' },
  { id: 'veil', name: 'Veil Shroud', kind: 'Nebula', x: 4600, y: 3000, color: '#c07fd0', blurb: 'A nebula that bends sensors — and light.' },
  { id: 'maw', name: 'The Maw', kind: 'Black hole', x: 800, y: 3000, color: '#111318', blurb: 'A black hole. It pulls. Do not get close.' },
];

export const FLARE = { firstAt: 40, every: 55, warnSeconds: 5, duration: 4 };
export const WIN_DISCOVERIES = 10; // 6 planets + 4 anomalies
export const STEP = 1 / 60;
