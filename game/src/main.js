// Starward Survey — entry point. Owns the phase machine (title -> playing ->
// paused / over), the frame loop, mouse autopilot waypoints, and the
// ?shot= / ?seed= scene hooks the play-test uses for screenshots.
// Exposes window.__game (live state, for play-testing) and window.__ready.
import { VIEW, STEP } from './config.js';
import { createWorld, stepWorld, EVENT_OVER, EVENT_DISCOVERY, EVENT_HIT, EVENT_FLARE } from './world.js';
import { render, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, cameraFor } from './render.js';
import { stageShot } from './shots.js';
import { createInput } from './input.js';
import { ensureAudio, setMuted, isMuted, sfx, startHum, stopHum } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);
const shotName = params.get('shot');

let state = createWorld(seed);
let screen = SCREEN_TITLE;
let best = 0;
try { best = Number(localStorage.getItem('starward-survey-best') || 0) || 0; } catch { best = 0; }

const input = createInput(canvas);

function saveBest() {
  if (state.score > best) {
    best = state.score;
    try { localStorage.setItem('starward-survey-best', String(best)); } catch { /* private mode */ }
  }
}

function startGame() {
  state = createWorld(seed);
  screen = SCREEN_PLAY;
  ensureAudio();
  startHum();
  sfx.click();
}

function toWorld(mx, my) {
  const cam = cameraFor(state);
  return { x: mx + cam.x, y: my + cam.y };
}

function handleEvents(events) {
  if (events & EVENT_DISCOVERY) sfx.discovery();
  else if (events & EVENT_HIT) sfx.hit();
  if (events & EVENT_FLARE) sfx.flare();
  if (events & EVENT_OVER) {
    screen = SCREEN_OVER;
    stopHum();
    saveBest();
    if (state.won) sfx.win();
    else sfx.lose();
  }
}

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;

  if (screen === SCREEN_PLAY) {
    const tv = input.thrustVector();
    // Manual thrust cancels the autopilot waypoint.
    if (tv.x !== 0 || tv.y !== 0) state.waypoint = null;
    const clicked = input.mouse.clicked;
    const waypoint = clicked ? toWorld(clicked.x, clicked.y) : null;
    if (waypoint) {
      const d = Math.hypot(waypoint.x - state.ship.x, waypoint.y - state.ship.y);
      if (d > 40) { state.waypoint = waypoint; sfx.click(); }
    }
    const ev = stepWorld(state, {
      tx: tv.x, ty: tv.y,
      brake: input.brake(),
      scan: input.wasPressed('KeyE'),
      repair: input.wasPressed('KeyQ'),
      waypoint: null,
    }, STEP);
    handleEvents(ev);
    if (input.wasPressed('KeyP')) {
      screen = SCREEN_PAUSED;
      stopHum();
    }
  } else if (screen === SCREEN_TITLE) {
    // Idle drift behind the title so the backdrop is alive.
    stepWorld(state, { tx: 0, ty: 0, brake: false, scan: false, repair: false, waypoint: null }, STEP);
    if (state.over) state = createWorld(seed);
    if (input.wasPressed('Enter') || input.wasPressed('Space') || input.mouse.clicked) startGame();
  } else if (screen === SCREEN_PAUSED) {
    if (input.wasPressed('KeyP') || input.wasPressed('Escape')) {
      screen = SCREEN_PLAY;
      startHum();
    }
  } else if (screen === SCREEN_OVER) {
    if (input.wasPressed('KeyR') || input.wasPressed('Enter')) startGame();
  }

  if (input.wasPressed('KeyM')) setMuted(!isMuted());
  if (input.wasPressed('KeyR') && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) startGame();

  render(ctx, state, screen, best);
  input.endFrame();
  requestAnimationFrame(frame);
}

// Screenshot scenes: stage a deterministic world, draw one frame, stop.
if (shotName) {
  state = createWorld(seed);
  const staged = stageShot(shotName, state);
  screen = staged.screen;
  best = Math.max(best, staged.best);
  render(ctx, state, screen, best);
  window.__game = state;
  window.__phase = screen;
  window.__ready = true;
} else {
  window.__game = state;
  window.__phase = screen;
  window.__ready = true;
  requestAnimationFrame(frame);
}

// Keep the exposed handle live: play-tests read window.__game.phase via a
// getter so it always reflects the current screen.
Object.defineProperty(window, '__game', {
  get() {
    return Object.assign(state, { phase: screen });
  },
  configurable: true,
});
