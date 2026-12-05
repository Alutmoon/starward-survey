// Starward Survey — keyboard + mouse state. Keys are tracked by code so the
// layout is the same on any keyboard; the mouse reports canvas pixels and
// clicks, which main.js turns into world-space waypoints.
export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, clicked: null, down: false };
  const pressed = new Set(); // edge-triggered keys, consumed once per frame

  const onKeyDown = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  };
  const onKeyUp = (e) => keys.delete(e.code);
  const onBlur = () => { keys.clear(); mouse.down = false; };

  const rectOf = () => canvas.getBoundingClientRect();
  const onMouseMove = (e) => {
    const r = rectOf();
    mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
  };
  const onMouseDown = (e) => {
    onMouseMove(e);
    mouse.down = true;
    mouse.clicked = { x: mouse.x, y: mouse.y };
  };
  const onMouseUp = () => { mouse.down = false; };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    keys,
    mouse,
    // True once, on the frame the key went down.
    wasPressed(code) {
      return pressed.has(code);
    },
    // Thrust vector from WASD / arrows, normalised.
    thrustVector() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.hypot(x, y);
        x *= inv;
        y *= inv;
      }
      return { x, y };
    },
    brake() {
      return keys.has('Space');
    },
    endFrame() {
      pressed.clear();
      mouse.clicked = null;
    },
  };
}
