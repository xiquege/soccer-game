// Harbor Cup Soccer — keyboard and mouse, in logical (1280x800) canvas
// coordinates. The game reads `keys` and the click queue; it never reads
// the DOM directly, so the headless play-test can drive the same input.
export const keys = new Set();
export let mouse = { x: 640, y: 400, down: false };
const clickQueue = [];

export function initInput(canvas, hooks) {
  const toLogical = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * 1280,
      y: ((e.clientY - r.top) / r.height) * 800,
    };
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!e.repeat) hooks.onKey(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  });
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const p = toLogical(e);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toLogical(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    clickQueue.push(p);
    hooks.onClick(p);
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

// The held movement direction from WASD or the arrow keys.
export function moveVector() {
  let x = 0;
  let y = 0;
  if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('d') || keys.has('ArrowRight')) x += 1;
  if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('s') || keys.has('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    const n = Math.hypot(x, y);
    x /= n;
    y /= n;
  }
  return { x, y };
}

export function sprintHeld() {
  return keys.has('Shift');
}

export function takeClicks() {
  return clickQueue.splice(0, clickQueue.length);
}
