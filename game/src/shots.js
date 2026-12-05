// Starward Survey — screenshot scenes behind ?shot=title|play|discovery|victory.
// Each scene plays the real rules forward from a fresh world with a simple
// autopilot (fly to the nearest uncharted site, scan in range, brake near
// it, grab fuel pods on the way), so every frame is what a real game looks
// like and the same seed always gives the same frame.
import { STEP, SHIP } from './config.js';
import { createWorld, stepWorld, nearestTarget, planetPos, EVENT_OVER } from './world.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';
import { dist, angleTo, clamp } from './random.js';

const SAMPLE = STEP;
const TITLE_SECONDS = 6;
const PLAY_SECONDS = 60;
const DISCOVERY_SECONDS = 180;
const VICTORY_LIMIT_SECONDS = 1500;

// Autopilot input: thrust toward the nearest uncharted site, scan when in
// range, brake when close and fast. Returns the input object stepWorld takes.
function autopilot(state) {
  const target = nearestTarget(state);
  const s = state.ship;
  const input = { tx: 0, ty: 0, brake: false, scan: false, repair: false, waypoint: null };
  if (!target) return input;
  const d = target.d;
  const speed = Math.hypot(s.vx, s.vy);
  const inRange = target.kind === 'planet'
    ? d < SHIP.scanRange * 0.9
    : d < (target.ref.id === 'maw' ? 200 : SHIP.scanRange * 0.9);
  if (inRange) {
    input.scan = true;
    if (speed > 40) input.brake = true;
    return input;
  }
  // Grab a fuel pod on the way if one is close and fuel is low.
  if (state.fuel < 55) {
    let pod = null;
    let podD = 320;
    for (const p of state.pods) {
      if (p.taken) continue;
      const dd = dist(s.x, s.y, p.x, p.y);
      if (dd < podD) { podD = dd; pod = p; }
    }
    if (pod) {
      const a = angleTo(s.x, s.y, pod.x, pod.y);
      const mag = clamp(podD / 200, 0.3, 1);
      input.tx = Math.cos(a) * mag;
      input.ty = Math.sin(a) * mag;
      return input;
    }
  }
  const a = angleTo(s.x, s.y, target.x, target.y);
  // Ease off as we close, and brake if we are flying past the target.
  const closing = s.vx * Math.cos(a) + s.vy * Math.sin(a);
  const mag = clamp(d / 300, 0.3, 1);
  if (speed > 240 && closing < 0) input.brake = true;
  // Coast when fast and already flying at the target.
  if (!(speed > 200 && closing / Math.max(1, speed) > 0.85)) {
    input.tx = Math.cos(a) * mag;
    input.ty = Math.sin(a) * mag;
  }
  // Dodge the nearest rock dead ahead: sidestep it instead of ramming it.
  for (const r of state.rocks) {
    const rd = dist(s.x, s.y, r.x, r.y);
    if (rd < 140 && rd > 1) {
      const ra = angleTo(s.x, s.y, r.x, r.y);
      const ahead = Math.cos(ra - Math.atan2(s.vy, s.vx)) > 0.5 || speed < 60;
      if (ahead && Math.cos(ra - a) > 0.4) {
        const side = Math.sin(ra - a) > 0 ? -1 : 1;
        input.tx = Math.cos(a + side * 1.1) * 0.9;
        input.ty = Math.sin(a + side * 1.1) * 0.9;
        break;
      }
    }
  }
  return input;
}

function runSeconds(state, seconds, stopOnOver) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const events = stepWorld(state, autopilot(state), SAMPLE);
    if (stopOnOver && (events & EVENT_OVER)) break;
  }
}

// Stage `world` to the named scene and return the screen to draw and the
// best score to show. Unknown names fall back to the title scene.
export function stageShot(name, world) {
  if (name === 'play') {
    // Mid-game: stop once 4 sites are charted (or 60 s), so the frame shows
    // live exploration with a populated log — not the end screen.
    const steps = Math.floor(60 / SAMPLE);
    for (let i = 0; i < steps; i += 1) {
      if (world.discoveries >= 4 || world.over) break;
      stepWorld(world, autopilot(world), SAMPLE);
    }
    return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY, best: world.score };
  }
  if (name === 'discovery') {
    // Fly until the second discovery lands, then freeze on its banner.
    const steps = Math.floor(DISCOVERY_SECONDS / SAMPLE);
    for (let i = 0; i < steps; i += 1) {
      stepWorld(world, autopilot(world), SAMPLE);
      if (world.discoveries >= 2 && world.banner) {
        // Let the banner settle for half a second.
        for (let j = 0; j < 30; j += 1) stepWorld(world, { tx: 0, ty: 0, brake: true, scan: false, repair: false, waypoint: null }, SAMPLE);
        break;
      }
      if (world.over) break;
    }
    return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY, best: world.score };
  }
  if (name === 'victory') {
    runSeconds(world, VICTORY_LIMIT_SECONDS, true);
    return { screen: SCREEN_OVER, best: world.score };
  }
  runSeconds(world, TITLE_SECONDS, false);
  return { screen: SCREEN_TITLE, best: 0 };
}

export { planetPos };
