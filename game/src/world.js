// Starward Survey — the star system and its rules. A seeded world: a star at
// the centre, six orbiting planets, four anomalies, a drifting asteroid belt
// and floating fuel pods. The ship flies with inertia; scanning a planet or
// an anomaly is a discovery; fuel is the clock and hull is the other one.
import { WORLD, STAR, SHIP, ECONOMY, PLANETS, ANOMALIES, FLARE, WIN_DISCOVERIES, STEP } from './config.js';
import { mulberry32, range, clamp, dist, angleTo, turnDelta } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_DISCOVERY = 1 << 0;
export const EVENT_OVER = 1 << 1;
export const EVENT_HIT = 1 << 2;
export const EVENT_FLARE = 1 << 3;

function makeStars(rng, count, w, h) {
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    stars.push({ x: rng() * w, y: rng() * h, r: range(rng, 0.6, 2.2), tw: range(rng, 0, Math.PI * 2), warm: rng() < 0.25 });
  }
  return stars;
}

function makeRocks(rng, count) {
  const rocks = [];
  // A belt ring between the 3rd and 5th orbits, plus a scatter elsewhere.
  for (let i = 0; i < count; i += 1) {
    const belt = i < count * 0.7;
    let x;
    let y;
    if (belt) {
      const a = rng() * Math.PI * 2;
      const r = range(rng, 1080, 1450);
      x = STAR.x + Math.cos(a) * r;
      y = STAR.y + Math.sin(a) * r * 0.78;
    } else {
      x = range(rng, 300, WORLD.width - 300);
      y = range(rng, 300, WORLD.height - 300);
    }
    const verts = [];
    const n = 7 + Math.floor(rng() * 4);
    for (let v = 0; v < n; v += 1) verts.push(range(rng, 0.7, 1.15));
    rocks.push({
      x, y,
      vx: range(rng, -9, 9), vy: range(rng, -7, 7),
      radius: range(rng, 13, 30),
      rot: rng() * Math.PI * 2, rotSpeed: range(rng, -0.3, 0.3),
      verts, alloy: 1, hitCooldown: 0,
    });
  }
  return rocks;
}

function makePods(rng, count) {
  const pods = [];
  for (let i = 0; i < count; i += 1) {
    pods.push({
      x: range(rng, 400, WORLD.width - 400),
      y: range(rng, 400, WORLD.height - 400),
      bob: rng() * Math.PI * 2, taken: false,
    });
  }
  return pods;
}

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const state = {
    seed,
    time: 0,
    score: 0,
    fuel: ECONOMY.fuelStart,
    hull: ECONOMY.hullStart,
    alloy: 0,
    data: 0,
    discoveries: 0,
    over: false,
    won: false,
    overReason: '',
    log: [],
    banner: null, // { text, sub, until }
    flare: { nextAt: FLARE.firstAt, warnUntil: 0, activeUntil: 0 },
    ship: { x: STAR.x + 700, y: STAR.y + 320, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    waypoint: null, // { x, y } world coords, or null
    stars: makeStars(rng, 420, WORLD.width, WORLD.height),
    planets: PLANETS.map((p, i) => ({
      ...p,
      angle: rng() * Math.PI * 2,
      phase: i,
      surveyed: false,
      scanT: 0,
    })),
    anomalies: ANOMALIES.map((a) => ({ ...a, catalogued: false, scanT: 0 })),
    rocks: makeRocks(rng, 26),
    pods: makePods(rng, 9),
    scanCooldown: 0,
    hitFlash: 0,
  };
  log(state, 'Survey launched — chart 6 planets and 4 anomalies. Fuel is the clock.');
  return state;
}

export function log(state, text) {
  state.log.unshift({ t: state.time, text });
  if (state.log.length > 40) state.log.length = 40;
}

export function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `T+${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function planetPos(p) {
  return {
    x: STAR.x + Math.cos(p.angle) * p.orbit,
    y: STAR.y + Math.sin(p.angle) * p.orbit * 0.78,
  };
}

export function nearestTarget(state) {
  const s = state.ship;
  let best = null;
  let bestD = Infinity;
  for (const p of state.planets) {
    if (p.surveyed) continue;
    const pos = planetPos(p);
    const d = dist(s.x, s.y, pos.x, pos.y) - p.radius;
    if (d < bestD) { bestD = d; best = { kind: 'planet', ref: p, x: pos.x, y: pos.y, d }; }
  }
  for (const a of state.anomalies) {
    if (a.catalogued) continue;
    const d = dist(s.x, s.y, a.x, a.y) - (a.id === 'maw' ? 90 : 60);
    if (d < bestD) { bestD = d; best = { kind: 'anomaly', ref: a, x: a.x, y: a.y, d }; }
  }
  return best;
}

function addDiscovery(state, label, sub, dataGain, fuelGain, alloyGain) {
  state.discoveries += 1;
  state.data += dataGain;
  state.fuel = clamp(state.fuel + fuelGain, 0, 100);
  state.alloy += alloyGain;
  state.score += 50 + dataGain;
  log(state, `${label} — ${sub}`);
  state.banner = { text: 'DISCOVERY!', sub: label, until: state.time + 3.2 };
  if (state.discoveries >= WIN_DISCOVERIES) {
    state.over = true;
    state.won = true;
    state.overReason = 'Survey complete — all 10 sites charted.';
    state.banner = null; // the end screen carries the news, not the banner
    state.score += Math.max(0, Math.round(1000 - state.time));
    log(state, `MISSION COMPLETE — final score ${state.score}.`);
  }
  return EVENT_DISCOVERY;
}

function tryScan(state) {
  if (state.scanCooldown > 0) return EVENT_NONE;
  const s = state.ship;
  for (const p of state.planets) {
    if (p.surveyed) continue;
    const pos = planetPos(p);
    if (dist(s.x, s.y, pos.x, pos.y) < p.radius + SHIP.scanRange) {
      p.surveyed = true;
      state.scanCooldown = 1.0;
      return addDiscovery(state, `Surveyed ${p.name}`, p.blurb, ECONOMY.planetScanData, ECONOMY.planetScanFuel, ECONOMY.planetScanAlloy);
    }
  }
  for (const a of state.anomalies) {
    if (a.catalogued) continue;
    const range = a.id === 'maw' ? 260 : SHIP.scanRange + 40;
    if (dist(s.x, s.y, a.x, a.y) < range) {
      a.catalogued = true;
      state.scanCooldown = 1.0;
      return addDiscovery(state, `Catalogued ${a.name}`, `${a.kind} — ${a.blurb}`, ECONOMY.anomalyData, ECONOMY.anomalyFuel, 0);
    }
  }
  // Harvest a rock in range instead.
  for (const r of state.rocks) {
    if (r.alloy <= 0) continue;
    if (dist(s.x, s.y, r.x, r.y) < r.radius + SHIP.harvestRange) {
      r.alloy -= 1;
      state.alloy += ECONOMY.rockAlloy;
      state.score += 6;
      state.scanCooldown = 0.6;
      log(state, `Harvested asteroid — +${ECONOMY.rockAlloy} alloy.`);
      return EVENT_NONE;
    }
  }
  return EVENT_NONE;
}

function tryRepair(state) {
  if (state.scanCooldown > 0) return;
  if (state.hull >= ECONOMY.hullStart || state.alloy < ECONOMY.repairCostAlloy) return;
  const s = state.ship;
  for (const p of state.planets) {
    if (!p.surveyed) continue;
    const pos = planetPos(p);
    if (dist(s.x, s.y, pos.x, pos.y) < p.radius + SHIP.scanRange) {
      state.alloy -= ECONOMY.repairCostAlloy;
      state.hull = clamp(state.hull + ECONOMY.repairAmount, 0, ECONOMY.hullStart);
      state.scanCooldown = 1.0;
      log(state, `Hull patched at ${p.name} — ${ECONOMY.repairCostAlloy} alloy for +${ECONOMY.repairAmount} hull.`);
      return;
    }
  }
}

// One fixed step. `input` is { tx, ty, brake, scan, repair, waypoint }.
// Returns an event bitmask.
export function stepWorld(state, input, dt) {
  if (state.over) return EVENT_NONE;
  let events = EVENT_NONE;
  state.time += dt;
  const s = state.ship;

  // --- Solar flare schedule ---
  const f = state.flare;
  if (state.time >= f.nextAt && f.activeUntil === 0 && f.warnUntil === 0) {
    f.warnUntil = state.time + FLARE.warnSeconds;
  }
  if (f.warnUntil > 0 && state.time >= f.warnUntil) {
    f.warnUntil = 0;
    f.activeUntil = state.time + FLARE.duration;
    f.nextAt = state.time + FLARE.duration + FLARE.every;
    events |= EVENT_FLARE;
    log(state, 'SOLAR FLARE — radiation spike! Keep clear of the star.');
  }
  if (f.activeUntil > 0 && state.time >= f.activeUntil) f.activeUntil = 0;
  const flareOn = f.activeUntil > 0;

  // --- Planets orbit ---
  for (const p of state.planets) p.angle += p.speed * dt;

  // --- Rocks drift ---
  for (const r of state.rocks) {
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    r.rot += r.rotSpeed * dt;
    if (r.hitCooldown > 0) r.hitCooldown -= dt;
    if (r.x < 60 || r.x > WORLD.width - 60) r.vx *= -1;
    if (r.y < 60 || r.y > WORLD.height - 60) r.vy *= -1;
  }
  for (const pod of state.pods) pod.bob += dt;

  // --- Ship: waypoint autopilot or manual thrust ---
  let tx = input.tx;
  let ty = input.ty;
  let thrusting = false;
  if (state.waypoint) {
    const d = dist(s.x, s.y, state.waypoint.x, state.waypoint.y);
    const speed = Math.hypot(s.vx, s.vy);
    if (d < 26 || (d < 90 && speed < 24)) {
      state.waypoint = null;
    } else {
      const a = angleTo(s.x, s.y, state.waypoint.x, state.waypoint.y);
      // Coast when fast and already flying at the target: thrusting at the
      // speed cap only burns fuel, so save it for the approach.
      const aligned = speed > 0 && (s.vx * Math.cos(a) + s.vy * Math.sin(a)) / speed > 0.85;
      if (!(speed > 210 && aligned)) {
        const want = clamp(d / 220, 0.25, 1);
        tx = Math.cos(a) * want;
        ty = Math.sin(a) * want;
      }
    }
  }
  if (input.waypoint) state.waypoint = input.waypoint;
  if (tx !== 0 || ty !== 0) {
    const mag = Math.min(1, Math.hypot(tx, ty));
    const a = Math.atan2(ty, tx);
    s.angle += clamp(turnDelta(s.angle, a), -SHIP.turnRate * dt, SHIP.turnRate * dt);
    s.vx += Math.cos(a) * SHIP.accel * mag * dt;
    s.vy += Math.sin(a) * SHIP.accel * mag * dt;
    thrusting = true;
    state.fuel -= SHIP.fuelThrustDrain * mag * dt;
  }
  if (input.brake) {
    const speed = Math.hypot(s.vx, s.vy);
    if (speed > 0) {
      const dec = Math.min(speed, SHIP.brake * dt);
      s.vx -= (s.vx / speed) * dec;
      s.vy -= (s.vy / speed) * dec;
    }
  }
  const speed = Math.hypot(s.vx, s.vy);
  if (speed > SHIP.maxSpeed) {
    s.vx = (s.vx / speed) * SHIP.maxSpeed;
    s.vy = (s.vy / speed) * SHIP.maxSpeed;
  }
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.x = clamp(s.x, 30, WORLD.width - 30);
  s.y = clamp(s.y, 30, WORLD.height - 30);
  if (s.x === 30 || s.x === WORLD.width - 30) s.vx *= -0.4;
  if (s.y === 30 || s.y === WORLD.height - 30) s.vy *= -0.4;
  s.thrusting = thrusting;
  state.fuel -= SHIP.fuelIdleDrain * dt;

  // --- The Maw pulls ---
  const maw = state.anomalies.find((a) => a.id === 'maw');
  const mawD = dist(s.x, s.y, maw.x, maw.y);
  if (mawD < 650 && mawD > 1) {
    const pull = (1 - mawD / 650) * 260 * dt;
    s.vx += ((maw.x - s.x) / mawD) * pull;
    s.vy += ((maw.y - s.y) / mawD) * pull;
  }

  // --- Star heat + flare damage ---
  const starD = dist(s.x, s.y, STAR.x, STAR.y);
  if (starD < STAR.heatRadius) {
    state.hull -= STAR.heatDps * dt * (flareOn ? 2.5 : 1);
    state.hitFlash = Math.max(state.hitFlash, 0.25);
  }
  if (flareOn && starD < STAR.heatRadius * 1.6) {
    state.hull -= ECONOMY.flareDamage * 0.25 * dt;
  }

  // --- Asteroid collisions ---
  for (const r of state.rocks) {
    if (r.hitCooldown > 0) continue;
    const d = dist(s.x, s.y, r.x, r.y);
    if (d < r.radius + SHIP.radius) {
      state.hull -= ECONOMY.asteroidHitDamage;
      state.hitFlash = 0.5;
      r.hitCooldown = 1.2;
      const a = angleTo(r.x, r.y, s.x, s.y);
      s.vx += Math.cos(a) * 190;
      s.vy += Math.sin(a) * 190;
      events |= EVENT_HIT;
      log(state, `Asteroid strike — hull -${ECONOMY.asteroidHitDamage}.`);
    }
  }
  if (mawD < 130) {
    state.hull -= ECONOMY.mawDamage * dt;
    state.hitFlash = Math.max(state.hitFlash, 0.4);
  }

  // --- Fuel pods ---
  for (const pod of state.pods) {
    if (pod.taken) continue;
    if (dist(s.x, s.y, pod.x, pod.y) < 46) {
      pod.taken = true;
      state.fuel = clamp(state.fuel + ECONOMY.podFuel, 0, 100);
      state.score += 10;
      log(state, `Fuel pod recovered — +${ECONOMY.podFuel} fuel.`);
    }
  }

  if (state.scanCooldown > 0) state.scanCooldown -= dt;
  if (state.hitFlash > 0) state.hitFlash -= dt;
  if (input.scan) events |= tryScan(state);
  if (input.repair) tryRepair(state);

  // --- End states ---
  if (state.fuel <= 0) {
    state.fuel = 0;
    state.over = true;
    state.won = false;
    state.overReason = 'Out of fuel — the survey ship drifts silent.';
    log(state, 'FUEL EMPTY — stranded.');
    events |= EVENT_OVER;
  } else if (state.hull <= 0) {
    state.hull = 0;
    state.over = true;
    state.won = false;
    state.overReason = 'Hull breached — the survey ship is lost.';
    log(state, 'HULL FAILURE — ship lost.');
    events |= EVENT_OVER;
  }
  if (state.over && state.won) events |= EVENT_OVER;
  return events;
}

export { STEP };
