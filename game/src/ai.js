// Harbor Cup Soccer — the brains of the nine players nobody controls:
// pressing, marking, supporting runs, interceptions and goalkeeping.
// Each player gets a target every frame; physics.js does the moving.
import { BALL, GOAL, PITCH, PLAYER } from './config.js';
import { clamp, dist } from './random.js';
import { goalCenterY, goalX, pitchCenter } from './physics.js';

// Where a player stands when play resets: their formation spot, mirrored
// for the team attacking left.
export function formationSpot(p, idx) {
  const t = p.team;
  const f = p.formation;
  const x = t === 0 ? f.x : PITCH.x + PITCH.w - (f.x - PITCH.x);
  return { x, y: f.y };
}

// Decide every AI player's target for this frame. `controlled` is the
// index of the human's player (AI never moves them); `passTo` is the
// player a pass is travelling to, who runs to meet it.
export function updateAI(players, ball, controlled, passTo, dt, rng) {
  const owner = ball.owner != null ? players[ball.owner] : null;
  const ownerTeam = owner ? owner.team : ball.lastTouch;
  const loose = ball.owner == null;

  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (i === controlled) continue;
    p.aiT = (p.aiT || 0) + dt;

    // The goalkeeper: hold the line, track the ball, dive at shots.
    if (p.role === 'GK') {
      goalkeeperAI(p, ball, players, dt, rng);
      continue;
    }

    // A pass is coming to me: run to where it will arrive.
    if (passTo === i && loose) {
      const t = interceptPoint(ball);
      moveToward(p, t.x, t.y, PLAYER.speed * 1.05, dt);
      continue;
    }

    // Loose ball: the nearest of each team chases it, the rest hold shape.
    if (loose) {
      if (nearestOfTeam(players, ball.x, ball.y, p.team) === i) {
        moveToward(p, ball.x, ball.y, PLAYER.speed * 1.08, dt);
      } else {
        holdShape(p, ball, dt);
      }
      continue;
    }

    if (ownerTeam === p.team) {
      // We have the ball.
      if (ball.owner === i) carrierAI(p, players, ball, dt, rng);
      else supportAI(p, players, ball, dt);
    } else {
      // They have the ball: press with the nearest, mark with the rest.
      const d = dist(p.x, p.y, owner.x, owner.y);
      const nearest = nearestOfTeam(players, owner.x, owner.y, p.team);
      const second = secondOfTeam(players, owner.x, owner.y, p.team);
      if (i === nearest || (i === second && d < 260)) {
        moveToward(p, owner.x, owner.y, PLAYER.speed * 1.06, dt);
      } else {
        markAI(p, owner, ball, dt);
      }
    }
  }
}

function moveToward(p, tx, ty, speed, dt) {
  // Local steering: reuse the physics helper through a tiny shim here so
  // ai.js stays the only file that decides where anyone goes.
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    p.vx *= Math.max(0, 1 - 8 * dt);
    p.vy *= Math.max(0, 1 - 8 * dt);
  } else {
    p.vx += (dx / d) * PLAYER.accel * dt;
    p.vy += (dy / d) * PLAYER.accel * dt;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > speed) {
      p.vx = (p.vx / sp) * speed;
      p.vy = (p.vy / sp) * speed;
    }
    p.face = Math.atan2(p.vy, p.vx);
  }
  p.x = clamp(p.x + p.vx * dt, PITCH.x - 8, PITCH.x + PITCH.w + 8);
  p.y = clamp(p.y + p.vy * dt, PITCH.y - 8, PITCH.y + PITCH.h + 8);
}

// Where a moving ball will be in a moment, for interceptions.
export function interceptPoint(ball) {
  const t = 0.35;
  return { x: ball.x + ball.vx * t, y: ball.y + ball.vy * t };
}

function nearestOfTeam(players, x, y, team) {
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (p.team !== team || p.role === 'GK') continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

function secondOfTeam(players, x, y, team) {
  let best = -1;
  let second = -1;
  let bestD = Infinity;
  let secondD = Infinity;
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (p.team !== team || p.role === 'GK') continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      second = best;
      secondD = bestD;
      best = i;
      bestD = d;
    } else if (d < secondD) {
      second = i;
      secondD = d;
    }
  }
  return second;
}

// Hold a goal-side shape between the ball and our own goal.
function holdShape(p, ball, dt) {
  const ownGoal = goalX(p.team === 0 ? -1 : 1);
  const spot = formationSpot(p, 0);
  const tx = spot.x * 0.45 + (ownGoal + (ball.x - ownGoal) * 0.25) * 0.55;
  const ty = clamp(spot.y * 0.5 + ball.y * 0.5, PITCH.y + 20, PITCH.y + PITCH.h - 20);
  moveToward(p, tx, ty, PLAYER.speed * 0.85, dt);
}

// Stand goal-side of the ball carrier, between them and our goal.
function markAI(p, carrier, ball, dt) {
  const ownGoal = goalX(p.team === 0 ? -1 : 1);
  const cy = goalCenterY();
  const gx = ownGoal;
  const t = 0.45; // almost halfway to our goal from the carrier
  const tx = carrier.x + (gx - carrier.x) * t + (p.formation.x - 640) * 0.15;
  const ty = clamp(carrier.y + (cy - carrier.y) * t * 0.4 + (p.formation.y - 410) * 0.35, PITCH.y + 20, PITCH.y + PITCH.h - 20);
  moveToward(p, tx, ty, PLAYER.speed * 0.9, dt);
}

// Support runs: spread wide, one runner ahead of the ball, one behind.
function supportAI(p, players, ball, dt) {
  const atk = p.team === 0 ? 1 : -1;
  const oppGoal = goalX(atk);
  const carrier = players[ball.owner];
  const ahead = carrier.x + atk * 170;
  let tx;
  let ty;
  if (p.role === 'FW') {
    // The forward makes the run in behind, toward the far post.
    tx = clamp(oppGoal - atk * 130, PITCH.x + 60, PITCH.x + PITCH.w - 60);
    ty = carrier.y < goalCenterY() ? goalCenterY() + 150 : goalCenterY() - 150;
  } else if (p.role === 'MF') {
    tx = clamp(ahead, PITCH.x + 60, PITCH.x + PITCH.w - 60);
    ty = clamp(carrier.y + (p.formation.y - 410) * 0.8, PITCH.y + 30, PITCH.y + PITCH.h - 30);
  } else {
    // Defenders hold width and stay goal-side of the ball.
    tx = clamp(carrier.x - atk * 190, PITCH.x + 60, PITCH.x + PITCH.w - 60);
    ty = p.formation.y;
  }
  moveToward(p, tx, ty, PLAYER.speed * 0.92, dt);
}

// The carrier's decisions: shoot when close with a lane, pass when
// pressed, otherwise dribble at the goal and away from the nearest defender.
function carrierAI(p, players, ball, dt, rng) {
  const atk = p.team === 0 ? 1 : -1;
  const oppGoal = goalX(atk);
  const cy = goalCenterY();
  const dGoal = dist(p.x, p.y, oppGoal, cy);
  const presser = nearestOpponent(players, p);
  const pressD = presser ? dist(p.x, p.y, presser.x, presser.y) : 999;

  // Shoot: close, and the lane to goal is not crowded.
  const laneClear = laneOpen(players, p, oppGoal, cy);
  if (dGoal < 330 && laneClear && rng() < dt * 1.6) {
    p.wantShoot = true;
    return;
  }
  if (dGoal < 210 && rng() < dt * 2.4) {
    p.wantShoot = true;
    return;
  }
  // Pressed: pass to the most open teammate upfield.
  if (pressD < 55 && rng() < dt * 3.0) {
    const mate = bestPassTarget(players, p);
    if (mate != null) {
      p.wantPass = mate;
      return;
    }
  }
  // Dribble: toward goal, steering around the nearest defender.
  let tx = oppGoal - atk * 40;
  let ty = cy + (p.y - cy) * 0.4;
  if (presser && pressD < 120) {
    const away = Math.atan2(p.y - presser.y, p.x - presser.x);
    tx = p.x + Math.cos(away) * 60 + atk * 90;
    ty = p.y + Math.sin(away) * 60;
  }
  moveToward(p, clamp(tx, PITCH.x + 20, PITCH.x + PITCH.w - 20), clamp(ty, PITCH.y + 20, PITCH.y + PITCH.h - 20), PLAYER.speed * PLAYER.carrySlow, dt);
}

function nearestOpponent(players, p) {
  let best = null;
  let bestD = Infinity;
  for (const q of players) {
    if (q.team === p.team) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  return best;
}

// Is the straight lane from the shooter to the goal mouth free of bodies?
function laneOpen(players, shooter, gx, cy) {
  for (const q of players) {
    if (q === shooter) continue;
    const d = dist(q.x, q.y, shooter.x, shooter.y);
    if (d < 30 || d > 420) continue;
    // Distance from q to the segment shooter->goal.
    const seg = Math.hypot(gx - shooter.x, cy - shooter.y) || 1;
    const t = clamp(((q.x - shooter.x) * (gx - shooter.x) + (q.y - shooter.y) * (cy - shooter.y)) / (seg * seg), 0, 1);
    const px = shooter.x + (gx - shooter.x) * t;
    const py = shooter.y + (cy - shooter.y) * t;
    if (dist(q.x, q.y, px, py) < 34) return false;
  }
  return true;
}

// The most open teammate: upfield, with space around them, in front.
export function bestPassTarget(players, passer) {
  const atk = passer.team === 0 ? 1 : -1;
  let best = null;
  let bestScore = -Infinity;
  for (let i = 0; i < players.length; i++) {
    const q = players[i];
    if (q.team !== passer.team || q === passer) continue;
    const d = dist(passer.x, passer.y, q.x, q.y);
    if (d < 40 || d > 560) continue;
    const upfield = (q.x - passer.x) * atk;
    const nearestFoe = nearestOpponent(players, q);
    const space = nearestFoe ? dist(q.x, q.y, nearestFoe.x, nearestFoe.y) : 300;
    const score = upfield * 0.9 + Math.min(space, 220) * 1.4 - d * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}

// The goalkeeper: shuffle along the line tracking the ball, dive at a
// shot heading for the goal, and smother a loose ball in the box.
// The dive reads the ball's line but guesses the height: a keeper a step
// off their line watches a well-placed shot go past them.
function goalkeeperAI(p, ball, players, dt, rng) {
  // With the ball at their feet, a keeper stands still: game.js has them
  // distribute it after a beat, instead of dribbling it on their own line.
  if (ball.owner != null && players[ball.owner] === p) return;
  const ownGoal = goalX(p.team === 0 ? -1 : 1);
  const atk = p.team === 0 ? 1 : -1; // the direction the keeper faces
  const cy = goalCenterY();
  const homeX = ownGoal + atk * 26;
  const ballComing = ball.owner == null && ball.vz < 400 &&
    Math.sign(ball.vx) === -atk && Math.abs(ball.x - ownGoal) < 300 &&
    Math.abs(ball.y - cy) < GOAL.half + 60;
  if (ballComing) {
    // Dive: burst at the ball's line to meet it before the goal. The dive
    // target is picked once per shot and held: re-rolling the guess every
    // frame would make the keeper wobble on the spot instead of diving.
    // The keeper also reads the shot first (a short reaction delay) and
    // guesses the height: a well-placed shot beats a keeper who starts
    // late and guesses wrong, while a central one is smothered.
    if (!p.diveTarget || p.diveFrames <= 0) {
      const t = clamp(Math.abs(ball.x - ownGoal) / (Math.abs(ball.vx) || 1), 0, 0.6);
      p.diveTarget = {
        x: ball.x + ball.vx * t,
        y: clamp(ball.y + ball.vy * t + (rng() - 0.5) * 128, cy - GOAL.half - 10, cy + GOAL.half + 10),
      };
      p.diveFrames = 40;
      p.diveDelay = 3; // ~0.05s to read the shot before moving
    }
    if (p.diveDelay > 0) {
      p.diveDelay--;
      moveToward(p, homeX, clamp(cy + (ball.y - cy) * 0.32, cy - GOAL.half - 16, cy + GOAL.half + 16), PLAYER.speed * 0.9, dt);
      return;
    }
    p.diveFrames--;
    moveToward(p, p.diveTarget.x, p.diveTarget.y, PLAYER.speed * 1.0, dt);
    return;
  }
  p.diveTarget = null;
  p.diveFrames = 0;
  if (ball.owner == null && dist(p.x, p.y, ball.x, ball.y) < 130 && Math.abs(ball.x - ownGoal) < 220) {
    moveToward(p, ball.x, ball.y, PLAYER.speed * 1.1, dt);
    return;
  }
  const ty = clamp(cy + (ball.y - cy) * 0.32, cy - GOAL.half - 16, cy + GOAL.half + 16);
  moveToward(p, homeX, ty, PLAYER.speed * 0.9, dt);
}
