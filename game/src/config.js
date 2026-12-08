// Harbor Cup Soccer — tuning, teams, pitch geometry and palette.
// One clear job: every number the game balances on lives here, so a tweak
// never means hunting through the simulation or the renderer.
export const W = 1280;
export const H = 800;

// The pitch sits between the scoreboard bar and the bottom stands.
export const PITCH = { x: 60, y: 92, w: 1160, h: 636 };
export const GOAL = { half: 72, depth: 30, bar: 48 }; // mouth half-height, net depth, crossbar z
export const MATCH_SECONDS = 120; // a 2-minute match: short enough to finish, long enough to matter

export const PLAYER = {
  radius: 14,
  speed: 238, // px/s, with the ball a touch slower (see game.js)
  sprint: 312,
  accel: 1500,
  carrySlow: 0.92,
  tiredSlow: 0.78,
  staminaDrain: 26, // per second of sprinting
  staminaRegen: 14, // per second while not sprinting
  tackleRange: 21, // an opponent this close to the carrier starts a tackle
  tackleTime: 0.38, // seconds of contact before the ball is won
  trapRange: 24, // a loose ball this close is trapped
};

export const BALL = {
  radius: 7,
  friction: 0.55, // rolling drag, per second
  airFriction: 0.12,
  gravity: 900, // z falls back to the grass at this rate
  bounce: 0.45, // what a landing keeps
  passSpeed: 560,
  passHop: 80, // a pass leaves the grass a little, so it reads as travelling
  shootSpeed: 800,
  shootRise: 230, // a shot climbs: the shadow stays on the grass, the ball rises
  maxSpeed: 980,
};

// The two clubs. Original names, kits and colours; nothing borrowed.
export const TEAMS = [
  {
    name: 'Ember Coast',
    short: 'EMBER',
    color: '#e8483f', // ember red
    trim: '#ffd23f',
    dark: '#8f1f18',
    attack: 1, // attacks the right-hand goal
    numbers: [1, 2, 3, 4, 9],
  },
  {
    name: 'Harbor Rovers',
    short: 'HARBOR',
    color: '#2f6fd0', // harbour blue
    trim: '#ffffff',
    dark: '#173f7d',
    attack: -1, // attacks the left-hand goal
    numbers: [1, 5, 6, 7, 10],
  },
];

// Kickoff shape, in pitch coordinates, for a team attacking right (+x).
// Mirrored for the team attacking left. Roles: 0 GK, 1 DF, 2 DF, 3 MF, 4 FW.
export const FORMATION = [
  { role: 'GK', x: 108, y: 410 },
  { role: 'DF', x: 310, y: 250 },
  { role: 'DF', x: 310, y: 570 },
  { role: 'MF', x: 530, y: 410 },
  { role: 'FW', x: 690, y: 410 },
];

export const PALETTE = {
  grassA: '#3f9e4d',
  grassB: '#379245',
  line: 'rgba(255,255,255,0.92)',
  stand: '#20262e',
  hud: '#141a21',
  hudEdge: '#2b3542',
  gold: '#ffd23f',
  white: '#f4f6f8',
};

// Crowd dots: seeded at boot, so the stands look the same every load.
export const CROWD_ROWS = [
  { y: 70, count: 150 },
  { y: 756, count: 150 },
  { y: 776, count: 150 },
];
