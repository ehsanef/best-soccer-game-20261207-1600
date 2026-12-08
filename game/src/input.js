// Keyboard and mouse input: WASD / arrows to move, Space to shoot, X or K to
// pass, Shift to sprint, P to pause, R to restart, Enter / click to confirm.
// The mouse also aims: clicking the pitch passes toward the click, and a
// click near the goal shoots at it. Actions are edge-triggered and consumed
// once, so a held key never double-fires.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SHOOT = 4;
export const ACTION_PASS = 8;
export const ACTION_RESTART = 16;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let click = null;
  const KEY_ACTIONS = {
    ' ': ACTION_SHOOT, Enter: ACTION_CONFIRM, p: ACTION_PAUSE, P: ACTION_PAUSE,
    x: ACTION_PASS, X: ACTION_PASS, k: ACTION_PASS, K: ACTION_PASS,
    r: ACTION_RESTART, R: ACTION_RESTART,
  };
  function onKeyDown(event) {
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) event.preventDefault();
    keys.add(event.key.length === 1 ? event.key.toLowerCase() : event.key);
    const action = KEY_ACTIONS[event.key];
    if (action && !event.repeat) actions |= action;
  }
  function onKeyUp(event) {
    keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
  }
  function onPointer(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    click = { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY };
    actions |= ACTION_CONFIRM;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointer);
  return {
    direction() {
      let x = 0; let y = 0;
      if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('d') || keys.has('ArrowRight')) x += 1;
      if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('s') || keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
      return { x, y };
    },
    sprinting() { return keys.has('Shift'); },
    takeActions() { const taken = actions; actions = 0; return taken; },
    takeClick() { const taken = click; click = null; return taken; },
  };
}
