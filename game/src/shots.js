// Harbor Cup Soccer — deterministic screenshot scenes. Each one sets the
// match to a moment that shows the game at its most complete: the title,
// a mid-match attack, a goal with the crowd on its feet, and full time.
// The play-test and the screenshots both drive these, never hand-edited
// pixels: every shot is a real render of the game's own code.
import { GOAL, PITCH, TEAMS } from './config.js';
import { resetKickoff, startMatch } from './game.js';
import { goalX } from './physics.js';

// Place a player by index, not by role: each team has two defenders,
// and finding by role would move the same one twice and leave the other
// on its kickoff spot, overlapping its partner.
function place(s, team, idx, x, y, face = null) {
  const p = s.players.find((q) => q.team === team && q.idx === idx);
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  if (face != null) p.face = face;
  return p;
}

// Midfield shape for the play shot: both teams spread across the pitch,
// the ball with our forward on the edge of the box.
// Indices: 0 GK, 1 DF, 2 DF, 3 MF, 4 FW.
function midfieldShape(s) {
  place(s, 0, 0, 108, 410, 0);
  place(s, 0, 1, 330, 250, 0.4);
  place(s, 0, 2, 330, 570, -0.4);
  place(s, 0, 3, 560, 300, 0.2);
  place(s, 0, 4, 830, 380, 0);
  place(s, 1, 0, 1172, 410, Math.PI);
  place(s, 1, 1, 950, 260, Math.PI);
  place(s, 1, 2, 950, 560, Math.PI);
  place(s, 1, 3, 720, 500, Math.PI);
  place(s, 1, 4, 640, 330, Math.PI);
}

export function applyShot(s, name, opts = {}) {
  if (name === 'start') {
    s.screen = 'title';
    s.phase = 'kickoff';
    s.clock = 120;
    s.score = [0, 0];
    resetKickoff(s, 0);
    s.screen = 'title';
    return;
  }

  if (name === 'play') {
    startMatch(s);
    s.screen = 'play';
    s.phase = 'play';
    s.clock = 72; // 01:12 on the clock
    s.score = [1, 0];
    midfieldShape(s);
    const fw = s.players.find((p) => p.team === 0 && p.role === 'FW');
    s.ball.owner = s.players.indexOf(fw);
    s.ball.lastTouch = 0;
    // The ball rides with its owner: put it at the forward's feet, not
    // at the centre spot the kickoff left it on.
    s.ball.x = fw.x + Math.cos(fw.face) * 17;
    s.ball.y = fw.y + Math.sin(fw.face) * 17;
    s.ball.z = 0;
    s.ball.vx = 0;
    s.ball.vy = 0;
    s.ball.vz = 0;
    s.controlled = s.players.indexOf(fw);
    s.feed = [{ text: 'GOAL! Ember Coast 1-0', t: 4 }];
    return;
  }

  if (name === 'goal') {
    startMatch(s);
    s.screen = 'play';
    s.phase = 'goal';
    s.phaseT = 2.4;
    s.clock = 41; // 00:41, late in the match
    s.score = [2, 1];
    s.goalScorer = 0;
    midfieldShape(s);
    // The scorer wheels away; the beaten keeper is on the grass.
    const fw = s.players.find((p) => p.team === 0 && p.role === 'FW');
    fw.x = 1080;
    fw.y = 470;
    fw.face = -0.6;
    const gk = s.players.find((p) => p.team === 1 && p.role === 'GK');
    gk.x = 1160;
    gk.y = 470;
    // The ball is in the net, under the bar.
    s.ball.owner = null;
    s.ball.x = goalX(1) + 12;
    s.ball.y = 400;
    s.ball.z = 6;
    s.ball.vx = 0;
    s.ball.vy = 0;
    s.ball.vz = 0;
    s.ball.lastTouch = 0;
    s.banner = { text: 'GOAL!', sub: 'Ember Coast score — 2 : 1', team: 0, t: 2.4 };
    s.crowd = 1;
    s.feed = [{ text: 'GOAL! Ember Coast 2-1', t: 4 }];
    if (!opts.keepParticles) {
      for (let i = 0; i < 90; i++) {
        const a = s.rng() * Math.PI * 2;
        const v = 120 + s.rng() * 260;
        s.particles.push({
          x: goalX(1), y: 410,
          vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
          life: 0.7 + s.rng() * 0.9, t: s.rng() * 0.4,
          color: [TEAMS[0].color, '#ffd23f', '#ffffff'][i % 3],
          size: 2 + s.rng() * 3,
        });
      }
    }
    return;
  }

  if (name === 'end') {
    startMatch(s);
    s.screen = 'fulltime';
    s.score = [2, 1];
    s.winner = 0;
    s.clock = 0;
    s.stats = { shots: [9, 6], passes: [31, 24], saves: [2, 4], tackles: [7, 5] };
    midfieldShape(s);
    s.ball.owner = null;
    s.ball.x = 640;
    s.ball.y = 410;
    s.ball.z = 0;
    s.ball.vx = 0;
    s.ball.vy = 0;
    s.ball.vz = 0;
    if (!opts.keepParticles) {
      for (let i = 0; i < 120; i++) {
        const a = s.rng() * Math.PI * 2;
        const v = 140 + s.rng() * 260;
        s.particles.push({
          x: 640, y: 400,
          vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
          life: 0.7 + s.rng() * 0.9, t: s.rng() * 0.4,
          color: [TEAMS[0].color, '#ffd23f', '#ffffff'][i % 3],
          size: 2 + s.rng() * 3,
        });
      }
    }
    return;
  }

  throw new Error(`unknown shot: ${name}`);
}
