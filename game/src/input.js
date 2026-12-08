// Spice Derby — input.js
// Keyboard and mouse, in one place. The game reads plain flags from here
// (move vector, sprint, shoot charging, pass pressed, click target) and
// never touches DOM events itself.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    shootHeld: false,
    shootPressed: false,
    passPressed: false,
    // Mouse position in canvas pixels, and the last click (consumed by game).
    mouseX: 0,
    mouseY: 0,
    clickX: null,
    clickY: null,
    anyKey: false,
    // The code of the most recent non-repeat keydown; cleared each frame,
    // so the game can react to a single press (R for rematch, Enter to start).
    keyPressed: null,
  };

  const MOVE_KEYS = {
    ArrowUp: [0, -1], KeyW: [0, -1],
    ArrowDown: [0, 1], KeyS: [0, 1],
    ArrowLeft: [-1, 0], KeyA: [-1, 0],
    ArrowRight: [1, 0], KeyD: [1, 0],
  };

  function recompute() {
    let x = 0;
    let y = 0;
    for (const code of keys) {
      const v = MOVE_KEYS[code];
      if (v) { x += v[0]; y += v[1]; }
    }
    const len = Math.hypot(x, y);
    state.moveX = len > 0 ? x / len : 0;
    state.moveY = len > 0 ? y / len : 0;
    state.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  }

  function canvasPos(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    state.anyKey = true;
    state.keyPressed = event.code;
    keys.add(event.code);
    if (event.code === 'Space') { state.shootHeld = true; state.shootPressed = true; }
    if (event.code === 'KeyX') state.passPressed = true;
    recompute();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    if (event.code === 'Space') state.shootHeld = false;
    recompute();
  });
  window.addEventListener('blur', () => { keys.clear(); state.shootHeld = false; recompute(); });

  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPos(event);
    state.mouseX = p.x;
    state.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = canvasPos(event);
    state.mouseX = p.x;
    state.mouseY = p.y;
    state.clickX = p.x;
    state.clickY = p.y;
    state.anyKey = true;
  });

  return {
    state,
    // Called once per frame by the game after it has read the edge flags.
    endFrame() {
      state.shootPressed = false;
      state.passPressed = false;
      state.keyPressed = null;
      state.clickX = null;
      state.clickY = null;
    },
  };
}
