// Harbor Cup Soccer — bootstrap and the fixed-step loop: a 60 Hz
// simulation, a render every animation frame, and the keyboard and mouse
// wiring. The canvas is 1280x800 logical; CSS stretches it to the window.
import { GOAL, H, PITCH, W } from './config.js';
import { createMatch, doPass, doShoot, startMatch, update } from './game.js';
import { draw } from './render.js';
import { applyShot } from './shots.js';
import { ensureAudio, isMuted, playClick, setMuted } from './audio.js';
import { initInput, moveVector, sprintHeld } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? '1') || 1;
const shotName = params.get('shot');

const match = createMatch(seed);
window.__soccer = { match, startMatch, doPass, doShoot, update };

function onKey(k) {
  ensureAudio();
  if (k === 'Enter') {
    if (match.screen === 'title' || match.screen === 'fulltime') {
      playClick();
      startMatch(match);
    }
    return;
  }
  if (k === 'p' || k === 'P') {
    if (match.screen === 'play') match.paused = !match.paused;
    return;
  }
  if (k === 'm' || k === 'M') {
    setMuted(!isMuted());
    match.muted = isMuted();
    return;
  }
  if (k === 'r' || k === 'R') {
    if (match.screen !== 'title') {
      playClick();
      startMatch(match);
    }
    return;
  }
  if (match.screen !== 'play' || match.paused) return;
  if (k === ' ') {
    doShoot(match);
  } else if (k === 'x' || k === 'X') {
    doPass(match);
  }
}

function onClick(p) {
  ensureAudio();
  if (match.screen === 'title' || match.screen === 'fulltime') {
    playClick();
    startMatch(match);
    return;
  }
  if (match.screen !== 'play' || match.paused || match.phase !== 'play') return;
  if (match.ball.owner == null) return;
  const carrier = match.players[match.ball.owner];
  if (!carrier || carrier.team !== 0) return;
  // A click inside the goal mouth is a shot at the click; anywhere else
  // on the pitch is a pass toward the click.
  const inMouth =
    p.x > PITCH.x + PITCH.w - 60 && Math.abs(p.y - 410) < GOAL.half + 30;
  if (inMouth) doShoot(match, p);
  else doPass(match, p);
}

initInput(canvas, { onKey, onClick });

// Deterministic screenshot scenes: set the state, let it settle for a
// moment (particles spread, the crowd bounces), then freeze the
// simulation and keep rendering so the frame is stable.
if (shotName) {
  match.shotMode = true;
  applyShot(match, shotName);
  for (let i = 0; i < 40; i++) update(match, { mx: 0, my: 0, sprint: false }, 1 / 60);
  applyShot(match, shotName, { keepParticles: true });
  match.shotMode = true;
}

let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!match.shotMode) {
    acc += dt;
    let steps = 0;
    while (acc >= 1 / 60 && steps < 5) {
      const mv = moveVector();
      update(match, { mx: mv.x, my: mv.y, sprint: sprintHeld() }, 1 / 60);
      acc -= 1 / 60;
      steps++;
    }
    if (steps === 5) acc = 0;
  } else {
    // Frozen scene: only the clock of the world (crowd bounce, blinking
    // prompts) advances, so the screenshot is stable.
    match.time += dt;
  }
  draw(ctx, match);
  if (shotName) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Keep the live region honest for screen readers.
const status = document.getElementById('status');
setInterval(() => {
  if (!status) return;
  status.textContent =
    match.screen === 'play'
      ? `Ember Coast ${match.score[0]}, Harbor Rovers ${match.score[1]}, ${Math.ceil(match.clock)} seconds left.`
      : match.screen === 'fulltime'
        ? `Full time. Ember Coast ${match.score[0]}, Harbor Rovers ${match.score[1]}.`
        : 'Harbor Cup Soccer. Press Enter to kick off.';
}, 1000);
