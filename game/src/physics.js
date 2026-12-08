// Harbor Cup Soccer — the ball and the bodies: movement, dribbling,
// tackles, passes and shots, and what happens when the ball leaves the
// pitch. No decisions about who should move live here; game.js and ai.js
// call these helpers, and the numbers come from config.js.
import { BALL, GOAL, PITCH, PLAYER } from './config.js';
import { clamp, dist } from './random.js';

export function pitchCenter() {
  return { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };
}

export function goalX(teamAttack) {
  // The goal a team attacks: +1 is the right-hand goal, -1 the left.
  return teamAttack === 1 ? PITCH.x + PITCH.w : PITCH.x;
}

export function goalCenterY() {
  return PITCH.y + PITCH.h / 2;
}

// Move a player toward a target at up to `speed`, with acceleration.
// Returns nothing; mutates the player.
export function steerPlayer(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    p.vx *= Math.max(0, 1 - 8 * dt);
    p.vy *= Math.max(0, 1 - 8 * dt);
  } else {
    const want = speed;
    p.vx += (dx / d) * PLAYER.accel * dt;
    p.vy += (dy / d) * PLAYER.accel * dt;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > want) {
      p.vx = (p.vx / sp) * want;
      p.vy = (p.vy / sp) * want;
    }
    p.face = Math.atan2(p.vy, p.vx);
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = clamp(p.x, PITCH.x - GOAL.depth - 6, PITCH.x + PITCH.w + GOAL.depth + 6);
  p.y = clamp(p.y, PITCH.y - 6, PITCH.y + PITCH.h + 6);
}

// The ball rolls, flies and lands. `z` is height above the grass; the
// shadow stays on the grass, so a shot visibly rises.
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  const drag = ball.z > 1 ? BALL.airFriction : BALL.friction;
  const keep = Math.exp(-drag * dt);
  ball.vx *= keep;
  ball.vy *= keep;
  if (ball.z > 0) {
    ball.vz -= BALL.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 120) {
        ball.vz = -ball.vz * BALL.bounce;
      } else {
        ball.vz = 0;
      }
    }
  } else {
    ball.z = 0;
    ball.vz = 0;
  }
  const sp = Math.hypot(ball.vx, ball.vy);
  if (sp > BALL.maxSpeed) {
    ball.vx = (ball.vx / sp) * BALL.maxSpeed;
    ball.vy = (ball.vy / sp) * BALL.maxSpeed;
  }
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;
  if (ball.kickGrace > 0) ball.kickGrace -= dt;
}

// A carried ball rides a step ahead of its owner, in the direction faced.
export function carryBall(ball, owner) {
  const fx = Math.cos(owner.face);
  const fy = Math.sin(owner.face);
  ball.x = owner.x + fx * 17;
  ball.y = owner.y + fy * 17;
  ball.z = Math.max(0, ball.z - 240 * 0.016);
  ball.vx = owner.vx;
  ball.vy = owner.vy;
}

// Kick the loose ball: `power` 0..1 scales the speed, `rise` the height.
// The kicker gets a short no-trap grace: the ball starts 17px ahead of
// them, inside trap range, so without it a kick away from the direction
// they face is instantly re-trapped by their own feet.
export function kickBall(ball, tx, ty, speed, rise, owner) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = rise;
  ball.owner = null;
  ball.kicker = owner ?? null;
  ball.kickGrace = 0.3;
  ball.passTo = null; // a shot has no intended receiver
  if (owner) ball.lastTouch = owner.team;
}

// Pass to a point: fast along the grass with a small hop, so it reads as
// a ball travelling rather than teleporting.
export function passBall(ball, tx, ty, owner) {
  const d = dist(ball.x, ball.y, tx, ty);
  const speed = Math.min(BALL.passSpeed + d * 0.35, 760);
  kickBall(ball, tx, ty, speed, BALL.passHop, owner);
}

// Shoot at the goal a team attacks, aimed at the far post from the
// shooter's height on the pitch, with a rising ball.
export function shootBall(ball, shooter, rng) {
  const gx = goalX(shooter.team === 0 ? 1 : -1);
  const cy = goalCenterY();
  // Aim at the far post: a shooter low on the pitch aims high, and back.
  const aimY = cy + (shooter.y < cy ? 1 : -1) * (GOAL.half - 14) * (0.55 + rng() * 0.4);
  const d = dist(ball.x, ball.y, gx, aimY);
  const speed = Math.min(BALL.shootSpeed + Math.max(0, 420 - d) * 0.25, 920);
  kickBall(ball, gx, aimY, speed, BALL.shootRise * (0.85 + rng() * 0.35), shooter);
  return { gx, aimY };
}

// A tackle: an opponent in range of the carrier wins the ball after
// sustained contact. Returns the tackler when the ball changes feet.
export function tackleCheck(players, ball, dt) {
  const owner = ball.owner;
  if (owner == null) return null;
  const carrier = players[owner];
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (p.team === carrier.team) continue;
    if (p.role === 'GK' && Math.abs(p.x - goalX(p.team === 0 ? -1 : 1)) < 60) continue;
    if (dist(p.x, p.y, carrier.x, carrier.y) < PLAYER.tackleRange + 4) {
      p.tackleT = (p.tackleT || 0) + dt;
      if (p.tackleT >= PLAYER.tackleTime) {
        p.tackleT = 0;
        ball.owner = i;
        ball.lastTouch = p.team;
        return p;
      }
    } else {
      p.tackleT = 0;
    }
  }
  return null;
}

// A loose ball is trapped by the nearest player inside trap range —
// never the player who just kicked it, while their grace lasts — and
// never by anyone standing in the way of a ball travelling fast: a shot
// at 800 px/s is not trapped, it is parried by a set keeper or it goes
// in. The one exception is the pass's intended receiver, who is
// expecting it and traps it at any speed.
export function trapCheck(players, ball) {
  if (ball.owner != null || ball.z > 30) return null;
  const speed = Math.hypot(ball.vx, ball.vy);
  let best = null;
  let bestD = PLAYER.trapRange;
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (ball.kickGrace > 0 && p === ball.kicker) continue;
    if (speed > 420 && i !== ball.passTo) continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  if (best != null) {
    ball.owner = best;
    ball.lastTouch = players[best].team;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
  }
  return best;
}

// Has the ball crossed a goal line inside the mouth and under the bar?
// Returns the scoring team (0 home, 1 away) or null.
export function goalCheck(ball) {
  const cy = goalCenterY();
  if (Math.abs(ball.y - cy) > GOAL.half || ball.z >= GOAL.bar) return null;
  if (ball.x < PITCH.x) return 1; // in the left goal: away attacks left, so away scores
  if (ball.x > PITCH.x + PITCH.w) return 0; // in the right goal: home attacks right
  return null;
}

// Out of bounds, not a goal: where the ball left, and which team restarts.
export function outCheck(ball) {
  const cy = goalCenterY();
  const inMouth = Math.abs(ball.y - cy) <= GOAL.half && ball.z < GOAL.bar;
  if (ball.x < PITCH.x - 2 && !inMouth) return { side: 'left', x: PITCH.x + 4 };
  if (ball.x > PITCH.x + PITCH.w + 2 && !inMouth) return { side: 'right', x: PITCH.x + PITCH.w - 4 };
  if (ball.y < PITCH.y - 2) return { side: 'top', y: PITCH.y + 4 };
  if (ball.y > PITCH.y + PITCH.h + 2) return { side: 'bottom', y: PITCH.y + PITCH.h - 4 };
  return null;
}
