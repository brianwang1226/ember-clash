// Every number the fight is tuned with, in one place: stage size, fighter
// physics, the move list, round rules. Nothing here is read from the network.
export const VIEW = { width: 1280, height: 720 };
export const FLOOR_Y = 620; // y of the dojo floor the fighters stand on
export const STEP = 1 / 60;

export const FIGHTER = {
  width: 64, // body width used for push-apart and hit tests
  height: 168,
  walkSpeed: 260, // px per second
  dashSpeed: 620,
  jumpSpeed: 760,
  gravity: 2400,
  maxHealth: 100,
  maxMeter: 100,
  specialCost: 50,
};

export const ROUND = {
  timeSeconds: 60,
  winsToTakeMatch: 2,
  introSeconds: 1.6, // "ROUND 1" banner before FIGHT
  fightSeconds: 0.9, // "FIGHT!" banner
  endSeconds: 2.4, // K.O. banner before the next round or the winner screen
};

// One move, one row: how long it takes to come out, how long it can hit,
// how long it leaves you open, how far it reaches, what it does on hit.
// Light is fast and safe; heavy is slow, long and hard; the special throws
// a projectile and costs meter. A sweep is done crouching.
export const MOVES = {
  jab: {
    name: 'Ember Jab',
    startup: 4, active: 3, recovery: 8,
    range: 78, damage: 5, chip: 1,
    hitstun: 13, blockstun: 8, knockback: 90, hitstop: 3,
  },
  kick: {
    name: 'Heavy Kick',
    startup: 9, active: 4, recovery: 15,
    range: 104, damage: 9, chip: 2,
    hitstun: 19, blockstun: 12, knockback: 190, hitstop: 5,
  },
  sweep: {
    name: 'Low Sweep',
    startup: 8, active: 4, recovery: 17,
    range: 92, damage: 7, chip: 1,
    hitstun: 24, blockstun: 12, knockback: 150, hitstop: 4,
    crouch: true,
  },
  special: {
    name: 'Fireball',
    startup: 12, active: 1, recovery: 19,
    range: 0, damage: 12, chip: 3,
    hitstun: 20, blockstun: 14, knockback: 220, hitstop: 5,
    projectile: true, speed: 560,
  },
};

export const PROJECTILE = { width: 46, height: 30, lifeSeconds: 2.2 };

// Colours: Ember is flame (crimson / amber), Frost is ice (cyan / deep blue).
// The stage is a sunset dojo rooftop so neither fighter blends into it.
export const PALETTE = {
  ember: { main: '#e8442e', dark: '#8f1d12', light: '#ffb347', glow: '#ff7a3c', skin: '#f2c89b' },
  frost: { main: '#2fb7e8', dark: '#145a86', light: '#bfefff', glow: '#6fe3ff', skin: '#e8d5c0' },
  stage: {
    skyTop: '#2b1a4e', skyMid: '#c94b6d', skyLow: '#ff9e5e',
    sun: '#ffd98a', mountainFar: '#5a2d63', mountainNear: '#3a1f4d',
    pagoda: '#241433', floor: '#7a4a2b', floorDark: '#5d3620', floorLine: '#a06a3d',
  },
};
