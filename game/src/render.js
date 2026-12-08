// Harbor Cup Soccer — everything the eye sees: the striped pitch, the
// marked areas, the goals and nets, the two readable kits, the ball with
// its shadow, the bouncing crowd, the scoreboard and clock, and the title,
// goal and full-time screens. Canvas 2D only, no images.
import { BALL, CROWD_ROWS, GOAL, H, PALETTE, PITCH, TEAMS, W } from './config.js';
import { clamp, mulberry32 } from './random.js';
import { goalCenterY, goalX } from './physics.js';
import { formatClock, resultLine } from './game.js';

// Crowd dots, seeded once: the stands look the same every load.
const crowdDots = [];
{
  const rng = mulberry32(20261208);
  const colors = ['#e8dcc8', '#d94f3d', '#4f7fd9', '#e8b93c', '#7fb069', '#c9ced6', '#e07840'];
  for (const row of CROWD_ROWS) {
    for (let i = 0; i < row.count; i++) {
      crowdDots.push({
        x: 30 + rng() * (W - 60),
        y: row.y + (rng() - 0.5) * 12,
        c: colors[Math.floor(rng() * colors.length)],
        ph: rng() * Math.PI * 2,
        amp: 1 + rng() * 2.5,
      });
    }
  }
}

export function draw(ctx, s) {
  ctx.clearRect(0, 0, W, H);
  drawSurroundings(ctx, s);
  drawPitch(ctx);
  drawGoals(ctx);
  if (s.screen === 'title') {
    drawPlayers(ctx, s);
    drawBall(ctx, s);
    drawScoreboard(ctx, s);
    drawTitle(ctx, s);
    return;
  }
  drawPlayers(ctx, s);
  drawBall(ctx, s);
  drawParticles(ctx, s);
  drawScoreboard(ctx, s);
  drawFeed(ctx, s);
  if (s.banner) drawBanner(ctx, s);
  if (s.phase === 'kickoff' && s.screen === 'play') drawCenterText(ctx, 'KICK OFF', '#ffffff', 46);
  if (s.paused) drawCenterText(ctx, 'PAUSED — press P to resume', '#ffffff', 34);
  if (s.screen === 'fulltime') drawFullTime(ctx, s);
}

function drawSurroundings(ctx, s) {
  // The bowl around the pitch, and the stands top and bottom.
  ctx.fillStyle = '#1d2b1f';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = PALETTE.stand;
  ctx.fillRect(0, 58, W, 30);
  ctx.fillRect(0, 742, W, 46);
  // The crowd: dots that bounce harder the more excited they are.
  const bounce = s.crowd;
  for (const d of crowdDots) {
    const jump = bounce > 0.45 ? Math.abs(Math.sin(s.time * 7 + d.ph)) * d.amp * bounce * 3 : 0;
    ctx.fillStyle = d.c;
    ctx.fillRect(d.x, d.y - jump, 4, 4);
  }
  // Advertising boards between the stands and the pitch.
  ctx.fillStyle = '#0f141a';
  ctx.fillRect(0, 88, W, 4);
  ctx.fillRect(0, 730, W, 4);
}

function drawPitch(ctx) {
  // Mowed stripes, then the marked areas in white.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes, PITCH.h);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.fillStyle = PALETTE.line;
  const { x, y, w, h } = PITCH;
  const cy = y + h / 2;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes, spots and arcs, both ends.
  for (const dir of [1, -1]) {
    const gx = dir === 1 ? x + w : x;
    const sgn = dir === 1 ? -1 : 1;
    ctx.strokeRect(dir === 1 ? gx - 150 : gx, cy - 150, 150, 300);
    ctx.strokeRect(dir === 1 ? gx - 62 : gx, cy - 84, 62, 168);
    ctx.beginPath();
    ctx.arc(gx + sgn * 108, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + sgn * 108, cy, 62, dir === 1 ? Math.PI * 0.62 : -Math.PI * 0.38, dir === 1 ? Math.PI * 1.38 : Math.PI * 0.38);
    ctx.stroke();
    // Corner arcs.
    for (const cyy of [y, y + h]) {
      ctx.beginPath();
      ctx.arc(gx, cyy, 14, dir === 1 ? Math.PI / 2 : Math.PI, dir === 1 ? Math.PI : Math.PI * 1.5);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const cy = goalCenterY();
  for (const dir of [1, -1]) {
    const gx = dir === 1 ? PITCH.x + PITCH.w : PITCH.x;
    const nx = dir === 1 ? gx : gx - GOAL.depth;
    // Net: a pale box behind the line, with a mesh.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(nx, cy - GOAL.half, GOAL.depth, GOAL.half * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const yy = cy - GOAL.half + (i * GOAL.half * 2) / 5;
      ctx.beginPath();
      ctx.moveTo(nx, yy);
      ctx.lineTo(nx + GOAL.depth, yy);
      ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
      const xx = nx + (i * GOAL.depth) / 3;
      ctx.beginPath();
      ctx.moveTo(xx, cy - GOAL.half);
      ctx.lineTo(xx, cy + GOAL.half);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, cy - GOAL.half);
    ctx.lineTo(gx, cy + GOAL.half);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(gx, cy - GOAL.half, 4, 0, Math.PI * 2);
    ctx.arc(gx, cy + GOAL.half, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayers(ctx, s) {
  // Furthest first, so nearer players overlap correctly.
  const order = s.players.map((p, i) => i).sort((a, b) => s.players[a].y - s.players[b].y);
  for (const i of order) {
    const p = s.players[i];
    const team = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 11, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: kit colour, trim ring, number.
    ctx.fillStyle = team.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(p.face) * 14, p.y + Math.sin(p.face) * 14);
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
    // The goalkeeper wears gloves: gold cuffs.
    if (p.role === 'GK') {
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(p.x - 10, p.y + 8, 3.5, 0, Math.PI * 2);
      ctx.arc(p.x + 10, p.y + 8, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // The controlled player: white ring, arrow above, stamina bar below.
    if (s.screen === 'play' && i === s.controlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 19, 0, Math.PI * 2);
      ctx.stroke();
      const bob = Math.sin(s.time * 5) * 3;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 30 + bob);
      ctx.lineTo(p.x - 6, p.y - 39 + bob);
      ctx.lineTo(p.x + 6, p.y - 39 + bob);
      ctx.closePath();
      ctx.fill();
      // Stamina bar.
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(p.x - 18, p.y + 22, 36, 5);
      ctx.fillStyle = p.stamina > 35 ? '#7ee787' : p.stamina > 15 ? '#ffd23f' : '#ff6b5e';
      ctx.fillRect(p.x - 17, p.y + 23, 34 * clamp(p.stamina / 100, 0, 1), 3);
    }
    // The ball carrier gets a small gold dot above their head.
    if (s.ball.owner === i) {
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 22, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The pass target: a pulsing ring where the ball is going.
  if (s.passTo != null && s.ball.owner == null) {
    const q = s.players[s.passTo];
    if (q) {
      ctx.strokeStyle = 'rgba(255,210,63,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(q.x, q.y, 20 + Math.sin(s.time * 8) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawBall(ctx, s) {
  const b = s.ball;
  // Shadow on the grass, shrinking as the ball rises.
  const shScale = clamp(1 - b.z / 260, 0.45, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 6, 8 * shScale, 3.5 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself, lifted by its height, with a spin mark.
  const by = b.y - b.z * 0.45;
  const r = BALL.radius + b.z * 0.012;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(b.x + Math.cos(b.spin) * 3, by + Math.sin(b.spin) * 3, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, s) {
  for (const pt of s.particles) {
    ctx.globalAlpha = Math.max(0, 1 - pt.t / pt.life);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx, s) {
  // Top bar: kits, names, score, clock — the first thing a screenshot must show.
  ctx.fillStyle = PALETTE.hud;
  ctx.fillRect(0, 0, W, 58);
  ctx.fillStyle = PALETTE.hudEdge;
  ctx.fillRect(0, 56, W, 2);
  const cx = W / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Home side.
  ctx.fillStyle = TEAMS[0].color;
  ctx.fillRect(cx - 330, 12, 26, 26);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS[0].short, cx - 90, 26);
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(s.score[0]), cx - 58, 27);
  // Clock in the middle.
  ctx.fillStyle = '#0b0f14';
  ctx.fillRect(cx - 32, 8, 64, 34);
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(cx - 32, 8, 64, 34);
  ctx.fillStyle = s.clock <= 15 && s.screen === 'play' ? '#ff6b5e' : '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(formatClock(s.clock), cx, 26);
  // Away side.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(String(s.score[1]), cx + 58, 27);
  ctx.textAlign = 'left';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(TEAMS[1].short, cx + 90, 26);
  ctx.fillStyle = TEAMS[1].color;
  ctx.fillRect(cx + 304, 12, 26, 26);
  // Match label and sound state, right side.
  ctx.fillStyle = '#9fb0c3';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(s.screen === 'play' ? 'HARBOR CUP · 2:00 MATCH' : 'HARBOR CUP', W - 18, 20);
  ctx.fillText(s.muted ? 'M — sound off' : 'M — sound on', W - 18, 38);
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · SPACE shoot · X pass', 18, 20);
  ctx.fillText('Click: pass / shoot · SHIFT sprint · P pause', 18, 38);
}

function drawFeed(ctx, s) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '15px sans-serif';
  let y = 108;
  for (const f of s.feed) {
    ctx.globalAlpha = clamp(f.t / 1.2, 0, 1);
    ctx.fillStyle = 'rgba(10,14,18,0.72)';
    const w = ctx.measureText(f.text).width + 18;
    ctx.fillRect(70, y - 12, w, 24);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(f.text, 79, y);
    y += 30;
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, s) {
  const b = s.banner;
  const team = TEAMS[b.team];
  const pop = b.t > 2.3 ? (2.6 - b.t) / 0.3 : 1;
  ctx.save();
  ctx.translate(640, 330);
  ctx.scale(pop, pop);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,14,18,0.78)';
  ctx.fillRect(-260, -58, 520, 116);
  ctx.strokeStyle = team.color;
  ctx.lineWidth = 4;
  ctx.strokeRect(-260, -58, 520, 116);
  ctx.fillStyle = team.color;
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(b.text, 0, -12);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(b.sub, 0, 34);
  ctx.restore();
}

function drawCenterText(ctx, text, color, size) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${size}px sans-serif`;
  ctx.fillStyle = 'rgba(10,14,18,0.65)';
  const w = ctx.measureText(text).width + 48;
  ctx.fillRect(640 - w / 2, 300, w, size + 28);
  ctx.fillStyle = color;
  ctx.fillText(text, 640, 314 + size / 2 - 14);
}

function drawTitle(ctx, s) {
  ctx.fillStyle = 'rgba(8,12,16,0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('HARBOR CUP', 640, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('SOCCER', 640, 312);
  ctx.font = '22px sans-serif';
  ctx.fillStyle = '#dfe7ef';
  ctx.fillText('Ember Coast  vs  Harbor Rovers', 640, 372);
  ctx.fillText('A 2-minute match. First to the final whistle wins the cup.', 640, 404);
  const blink = Math.sin(s.time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('Press ENTER or click to kick off', 640, 480);
  }
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#9fb0c3';
  ctx.fillText('WASD / arrows — move    SPACE — shoot    X or click — pass    SHIFT — sprint', 640, 540);
  ctx.fillText('Your team wears ember red and attacks the right-hand goal.', 640, 570);
  ctx.fillText('Pass to shape a move, shoot when the lane opens, mind your stamina.', 640, 600);
}

function drawFullTime(ctx, s) {
  ctx.fillStyle = 'rgba(8,12,16,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText('FULL TIME', 640, 210);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(resultLine(s), 640, 268);
  // Final score, big.
  ctx.font = 'bold 84px sans-serif';
  ctx.fillStyle = TEAMS[0].color;
  ctx.fillText(String(s.score[0]), 520, 380);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('—', 640, 380);
  ctx.fillStyle = TEAMS[1].color;
  ctx.fillText(String(s.score[1]), 760, 380);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#dfe7ef';
  ctx.fillText(`${TEAMS[0].name}      ${TEAMS[1].name}`, 640, 440);
  // Match stats.
  const st = s.stats;
  ctx.font = '19px sans-serif';
  ctx.fillText(`Shots   ${st.shots[0]}  —  ${st.shots[1]}`, 640, 500);
  ctx.fillText(`Passes   ${st.passes[0]}  —  ${st.passes[1]}`, 640, 530);
  ctx.fillText(`Saves   ${st.saves[0]}  —  ${st.saves[1]}      Tackles won   ${st.tackles[0]}  —  ${st.tackles[1]}`, 640, 560);
  const blink = Math.sin(s.time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('Press R or ENTER to play again', 640, 640);
  }
}
