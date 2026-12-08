// Harbor Cup Soccer — the match itself: kickoff, play, goals, restarts,
// the clock, and full time. One clear job: what happens, and when.
// Physics moves bodies, ai.js moves the other nine players, render.js
// draws it all; this file owns the rules.
import { BALL, FORMATION, GOAL, MATCH_SECONDS, PITCH, PLAYER, TEAMS } from './config.js';
import { clamp, dist, mulberry32 } from './random.js';
import { carryBall, goalCheck, goalX, kickBall, outCheck, passBall, shootBall, stepBall, steerPlayer, tackleCheck, trapCheck } from './physics.js';
import { bestPassTarget, formationSpot, updateAI } from './ai.js';
import { playCheer, playGoalHorn, playKick, playSave, playWhistle } from './audio.js';

export function createMatch(seed = 1) {
  const rng = mulberry32(seed);
  const players = [];
  for (let team = 0; team < 2; team++) {
    for (let i = 0; i < 5; i++) {
      const spot = FORMATION[i];
      const x = team === 0 ? spot.x : PITCH.x + PITCH.w - (spot.x - PITCH.x);
      players.push({
        team, idx: i, role: spot.role, num: TEAMS[team].numbers[i],
        formation: spot, x, y: spot.y, vx: 0, vy: 0,
        face: team === 0 ? 0 : Math.PI, stamina: 100,
        tackleT: 0, aiT: 0, wantShoot: false, wantPass: null,
      });
    }
  }
  return {
    rng,
    screen: 'title', // title | play | fulltime
    phase: 'kickoff', // kickoff | play | goal | restart
    phaseT: 0,
    clock: MATCH_SECONDS,
    score: [0, 0],
    players,
    ball: { x: 640, y: 410, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, owner: null, lastTouch: 0 },
    controlled: 4, // our forward starts on the ball at kickoff
    passTo: null,
    kickoffTeam: 0,
    stats: { shots: [0, 0], passes: [0, 0], saves: [0, 0], tackles: [0, 0] },
    feed: [],
    banner: null,
    crowd: 0.25, // crowd excitement 0..1: the stands bounce with it
    particles: [],
    paused: false,
    muted: false,
    time: 0,
    winner: null,
    goalScorer: null,
  };
}

// Put everyone on their kickoff spots; `team` takes the kickoff.
export function resetKickoff(s, team) {
  for (const p of s.players) {
    const spot = formationSpot(p, p.idx);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.face = team === 0 ? 0 : Math.PI;
    if (p.team !== team) p.face = team === 0 ? Math.PI : 0;
    p.tackleT = 0;
    p.wantShoot = false;
    p.wantPass = null;
  }
  const fw = s.players.find((p) => p.team === team && p.role === 'FW');
  s.ball.x = 640;
  s.ball.y = 410;
  s.ball.z = 0;
  s.ball.vx = 0;
  s.ball.vy = 0;
  s.ball.vz = 0;
  s.ball.owner = s.players.indexOf(fw);
  s.ball.lastTouch = team;
  s.kickoffTeam = team;
  s.passTo = null;
  s.controlled = team === 0 ? s.players.indexOf(fw) : nearestToBall(s, 0);
  s.phase = 'kickoff';
  s.phaseT = 0.9;
}

export function startMatch(s) {
  s.screen = 'play';
  s.score = [0, 0];
  s.clock = MATCH_SECONDS;
  s.stats = { shots: [0, 0], passes: [0, 0], saves: [0, 0], tackles: [0, 0] };
  s.feed = [];
  s.banner = null;
  s.crowd = 0.25;
  s.particles = [];
  s.winner = null;
  resetKickoff(s, 0);
  playWhistle(1);
}

export function nearestToBall(s, team) {
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < s.players.length; i++) {
    const p = s.players[i];
    if (p.team !== team || p.role === 'GK') continue;
    const d = dist(p.x, p.y, s.ball.x, s.ball.y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

function addFeed(s, text) {
  s.feed.unshift({ text, t: 4 });
  if (s.feed.length > 4) s.feed.length = 4;
}

function burst(s, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = s.rng() * Math.PI * 2;
    const v = speed * (0.4 + s.rng() * 0.8);
    s.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: 0.7 + s.rng() * 0.9, t: 0, color, size: 2 + s.rng() * 3,
    });
  }
}

// The human's pass: X passes to the best teammate in the facing cone,
// a mouse click passes toward the click (or to the teammate nearest it).
export function doPass(s, clickPoint = null) {
  const ball = s.ball;
  if (ball.owner == null) return false;
  const carrier = s.players[ball.owner];
  if (carrier.team !== 0) return false;
  let target = null;
  let tx;
  let ty;
  if (clickPoint) {
    // Clicking near the goal is a shot, not a pass (see doShoot).
    target = nearestTeammateTo(s, clickPoint.x, clickPoint.y, carrier);
    if (target != null) {
      const q = s.players[target];
      tx = q.x + q.vx * 0.25;
      ty = q.y + q.vy * 0.25;
    } else {
      tx = clamp(clickPoint.x, PITCH.x + 10, PITCH.x + PITCH.w - 10);
      ty = clamp(clickPoint.y, PITCH.y + 10, PITCH.y + PITCH.h - 10);
    }
  } else {
    target = bestPassTarget(s.players, carrier);
    if (target == null) return false;
    const q = s.players[target];
    tx = q.x + q.vx * 0.3;
    ty = q.y + q.vy * 0.3;
  }
  s.passTo = target;
  s.stats.passes[0]++;
  passBall(ball, tx, ty, carrier);
  ball.passTo = target; // the intended receiver traps it at any speed
  playKick(0.8);
  burst(s, ball.x, ball.y, '#ffffff', 4, 60);
  return true;
}

function nearestTeammateTo(s, x, y, carrier) {
  let best = null;
  let bestD = 130;
  for (let i = 0; i < s.players.length; i++) {
    const q = s.players[i];
    if (q.team !== 0 || q === carrier) continue;
    const d = dist(q.x, q.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

// The human's shot: Space shoots at the far post; a mouse click inside
// the goal mouth shoots at the click.
export function doShoot(s, clickPoint = null) {
  const ball = s.ball;
  if (ball.owner == null) return false;
  const carrier = s.players[ball.owner];
  if (carrier.team !== 0) return false;
  s.stats.shots[0]++;
  if (clickPoint) {
    // A click inside the goal mouth shoots at the click.
    const gx = goalX(1);
    const tx = gx;
    const ty = clamp(clickPoint.y, 410 - GOAL.half + 10, 410 + GOAL.half - 10);
    const d = dist(ball.x, ball.y, tx, ty);
    const speed = Math.min(BALL.shootSpeed + Math.max(0, 420 - d) * 0.25, 920);
    kickBall(ball, tx, ty, speed, BALL.shootRise * (0.85 + s.rng() * 0.35), carrier);
  } else {
    shootBall(ball, carrier, s.rng);
  }
  playKick(1);
  burst(s, ball.x, ball.y, '#ffffff', 7, 90);
  return true;
}

// One simulation step. `input` is {mx, my, sprint} for the human player.
export function update(s, input, dt) {
  s.time += dt;
  // Particles and feed always animate, even on the title screen.
  for (const pt of s.particles) {
    pt.t += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 260 * dt;
  }
  s.particles = s.particles.filter((pt) => pt.t < pt.life);
  for (const f of s.feed) f.t -= dt;
  s.feed = s.feed.filter((f) => f.t > 0);
  s.crowd = Math.max(0.2, s.crowd - dt * 0.12);
  if (s.banner) {
    s.banner.t -= dt;
    if (s.banner.t <= 0) s.banner = null;
  }

  if (s.screen !== 'play' || s.paused) return;
  if (s.phase === 'kickoff') {
    s.phaseT -= dt;
    if (s.phaseT <= 0) {
      s.phase = 'play';
      addFeed(s, 'Kick off!');
    }
    return;
  }
  if (s.phase === 'goal' || s.phase === 'restart') {
    s.phaseT -= dt;
    if (s.phaseT <= 0) {
      if (s.phase === 'goal') {
        // The conceding team kicks off.
        resetKickoff(s, 1 - s.goalScorer);
      } else {
        // A restart already placed the ball: just play on.
        s.phase = 'play';
      }
    }
    return;
  }

  // --- the clock runs only while the ball is in play ---
  s.clock -= dt;
  if (s.clock <= 0) {
    s.clock = 0;
    fullTime(s);
    return;
  }

  const ball = s.ball;

  // --- the human's player: move, sprint, stamina ---
  const me = s.players[s.controlled];
  if (me && ball.owner !== s.controlled) {
    // Auto-switch to the outfield player nearest the ball when it is loose
    // or the other team has it.
    const near = nearestToBall(s, 0);
    if (near !== -1 && near !== s.controlled) s.controlled = near;
  }
  const ctrl = s.players[s.controlled];
  if (ctrl) {
    const sprinting = input.sprint && ctrl.stamina > 1 && (input.mx !== 0 || input.my !== 0);
    if (sprinting) ctrl.stamina = Math.max(0, ctrl.stamina - PLAYER.staminaDrain * dt);
    else ctrl.stamina = Math.min(100, ctrl.stamina + PLAYER.staminaRegen * dt);
    let speed = sprinting ? PLAYER.sprint : PLAYER.speed;
    if (ctrl.stamina < 20) speed *= PLAYER.tiredSlow;
    if (ball.owner === s.controlled) speed *= PLAYER.carrySlow;
    if (input.mx !== 0 || input.my !== 0) {
      steerPlayer(ctrl, ctrl.x + input.mx * 100, ctrl.y + input.my * 100, speed, dt);
    } else {
      ctrl.vx *= Math.max(0, 1 - 8 * dt);
      ctrl.vy *= Math.max(0, 1 - 8 * dt);
      ctrl.x += ctrl.vx * dt;
      ctrl.y += ctrl.vy * dt;
    }
    // Face the ball when standing still, so a pass goes somewhere useful.
    if (input.mx === 0 && input.my === 0) {
      ctrl.face = Math.atan2(ball.y - ctrl.y, ball.x - ctrl.x);
    }
  }

  // --- AI: the other nine players, plus our own teammates' runs ---
  updateAI(s.players, ball, s.controlled, s.passTo, dt, s.rng);

  // --- AI carrier decisions made this frame ---
  for (let i = 0; i < s.players.length; i++) {
    const p = s.players[i];
    if (ball.owner !== i || p.team === 0) continue;
    if (p.wantShoot) {
      p.wantShoot = false;
      s.stats.shots[p.team]++;
      shootBall(ball, p, s.rng);
      playKick(1);
      burst(s, ball.x, ball.y, '#ffffff', 7, 90);
    } else if (p.wantPass != null) {
      const target = p.wantPass;
      const mate = s.players[target];
      p.wantPass = null;
      s.passTo = target;
      s.stats.passes[p.team]++;
      passBall(ball, mate.x + mate.vx * 0.3, mate.y + mate.vy * 0.3, p);
      ball.passTo = target;
      playKick(0.8);
    }
  }

  // --- the ball ---
  if (ball.owner != null) {
    carryBall(ball, s.players[ball.owner]);
    // A goalkeeper with the ball distributes it after a beat — to the most
    // open defender, or a long clearance upfield — instead of standing on
    // their line with it while everyone waits.
    if (s.players[ball.owner].role === 'GK') {
      s.gkHoldT = (s.gkHoldT || 0) + dt;
      if (s.gkHoldT > 1.0) {
        s.gkHoldT = 0;
        const gk = s.players[ball.owner];
        const mate = bestPassTarget(s.players, gk);
        if (mate != null) {
          const q = s.players[mate];
          s.passTo = mate;
          s.stats.passes[gk.team]++;
          passBall(ball, q.x + q.vx * 0.3, q.y + q.vy * 0.3, gk);
          ball.passTo = mate;
        } else {
          const atk = gk.team === 0 ? 1 : -1;
          passBall(ball, clamp(gk.x + atk * 500, PITCH.x + 40, PITCH.x + PITCH.w - 40), 410, gk);
        }
        playKick(0.7);
      }
    } else {
      s.gkHoldT = 0;
    }
    const steal = tackleCheck(s.players, ball, dt);
    if (steal) {
      s.stats.tackles[steal.team]++;
      s.passTo = null;
      playKick(0.6);
      addFeed(s, `${TEAMS[steal.team].name} win it back!`);
      if (steal.team === 0) s.controlled = s.players.indexOf(steal);
    }
  } else {
    stepBall(ball, dt);
    const incomingSpeed = Math.hypot(ball.vx, ball.vy);
    const trapped = trapCheck(s.players, ball);
    if (trapped != null) {
      if (s.passTo === trapped) s.passTo = null;
      if (s.players[trapped].team === 0) s.controlled = trapped;
      // A goalkeeper smothering a shot is a save. (Read the speed before
      // the trap zeroes it: trapCheck stops the ball dead.)
      if (s.players[trapped].role === 'GK' && incomingSpeed > 200) {
        s.stats.saves[s.players[trapped].team]++;
        playSave();
      }
    }
  }

  // --- a shot on target the keeper gets a glove to: deflect, don't teleport ---
  // The keeper can reach anything under the bar (z < 44); a ball above
  // that sails over their gloves, exactly as it sails under the bar.
  if (ball.owner == null && ball.z < 44) {
    for (const p of s.players) {
      if (p.role !== 'GK') continue;
      // Only a keeper set on their line parries: one still rushing out
      // does not glove a shot mid-flight.
      const ownGoal = goalX(p.team === 0 ? -1 : 1);
      if (Math.abs(p.x - ownGoal) > 30) continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      const ballSpeed = Math.hypot(ball.vx, ball.vy);
      if (d < 16 && ballSpeed > 420) {
        // The keeper parries: the ball spills away from goal, slower and up.
        const incoming = Math.atan2(ball.vy, ball.vx);
        const spill = incoming + Math.PI + (s.rng() - 0.5) * 1.1;
        ball.vx = Math.cos(spill) * ballSpeed * 0.35;
        ball.vy = Math.sin(spill) * ballSpeed * 0.3 + (s.rng() - 0.5) * 260;
        ball.vz = 120 + s.rng() * 120;
        ball.kicker = p; // the keeper must not instantly re-trap the parry
        ball.kickGrace = 0.3;
        ball.x += ball.vx * 0.03;
        ball.y += ball.vy * 0.03;
        s.stats.saves[p.team]++;
        playSave();
        addFeed(s, `${TEAMS[p.team].name} keeper saves!`);
        break;
      }
    }
  }

  // --- goals ---
  const scorer = goalCheck(ball);
  if (scorer != null) {
    onGoal(s, scorer);
    return;
  }

  // --- out of bounds: throw-in / goal kick to the other team ---
  const out = outCheck(ball);
  if (out) {
    const restartTeam = 1 - ball.lastTouch;
    const gk = s.players.find((p) => p.team === restartTeam && p.role === 'GK');
    const fw = s.players.find((p) => p.team === restartTeam && p.role === 'FW');
    let rx;
    let ry;
    if (out.side === 'left' || out.side === 'right') {
      // Behind the goal: a goal kick from the keeper.
      rx = goalX(restartTeam === 0 ? -1 : 1) + (restartTeam === 0 ? 46 : -46);
      ry = 410;
      ball.owner = s.players.indexOf(gk);
    } else {
      rx = clamp(ball.x, PITCH.x + 30, PITCH.x + PITCH.w - 30);
      ry = out.y;
      ball.owner = s.players.indexOf(fw);
    }
    ball.x = rx;
    ball.y = ry;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.lastTouch = restartTeam;
    // Everyone back to shape, then play resumes from the restart.
    for (const p of s.players) {
      const spot = formationSpot(p, p.idx);
      p.x = spot.x * 0.6 + p.x * 0.4;
      p.y = spot.y * 0.6 + p.y * 0.4;
      p.vx = 0;
      p.vy = 0;
    }
    if (restartTeam === 0) s.controlled = ball.owner;
    s.passTo = null;
    s.phase = 'restart';
    s.phaseT = 0.9;
    addFeed(s, out.side === 'left' || out.side === 'right' ? 'Goal kick' : 'Throw-in');
  }
}

function onGoal(s, team) {
  s.score[team]++;
  s.goalScorer = team;
  const scorerName = TEAMS[team].name;
  s.banner = { text: 'GOAL!', sub: `${scorerName} score — ${s.score[0]} : ${s.score[1]}`, team, t: 2.6 };
  addFeed(s, `GOAL! ${scorerName} ${s.score[0]}-${s.score[1]}`);
  s.crowd = 1;
  const gx = goalX(team === 0 ? 1 : -1);
  burst(s, gx, 410, TEAMS[team].color, 90, 320);
  burst(s, gx, 410, '#ffd23f', 60, 260);
  burst(s, gx, 410, '#ffffff', 40, 200);
  playGoalHorn();
  s.phase = 'goal';
  s.phaseT = 2.2;
  // The ball stays in the net while the crowd celebrates.
  s.ball.vx = 0;
  s.ball.vy = 0;
  s.ball.vz = 0;
}

function fullTime(s) {
  s.screen = 'fulltime';
  s.phase = 'play';
  if (s.score[0] > s.score[1]) s.winner = 0;
  else if (s.score[1] > s.score[0]) s.winner = 1;
  else s.winner = 'draw';
  playWhistle(3);
  playCheer(s.winner === 0);
  if (s.winner === 0) {
    burst(s, 640, 400, TEAMS[0].color, 120, 340);
    burst(s, 640, 400, '#ffd23f', 80, 280);
  }
}

export function formatClock(seconds) {
  const t = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(t / 60);
  const sec = t % 60;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

export function resultLine(s) {
  if (s.winner === 'draw') return 'A hard-fought draw';
  return `${TEAMS[s.winner].name} win the Harbor Cup!`;
}
