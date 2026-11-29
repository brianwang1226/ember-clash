// One fighter: physics, the state machine and the move list.
// States: idle, walk, jump, crouch, block, attack, hitstun, blockstun,
// dash, ko, win. An attack is startup -> active -> recovery frames; only
// the active frames can hit, and only once per swing.
import { FIGHTER, FLOOR_Y, MOVES, VIEW } from './config.js';

export const STATE = {
  IDLE: 'idle', WALK: 'walk', JUMP: 'jump', CROUCH: 'crouch',
  BLOCK: 'block', ATTACK: 'attack', HITSTUN: 'hitstun',
  BLOCKSTUN: 'blockstun', DASH: 'dash', KO: 'ko', WIN: 'win',
};

export class Fighter {
  constructor(id, name, palette, x, facing) {
    this.id = id;
    this.name = name;
    this.palette = palette;
    this.x = x;
    this.y = FLOOR_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing; // 1 faces right, -1 faces left
    this.state = STATE.IDLE;
    this.stateT = 0; // seconds in this state
    this.animT = 0; // seconds, drives idle bob and walk cycle
    this.health = FIGHTER.maxHealth;
    this.displayHealth = FIGHTER.maxHealth; // drains slowly: chip damage
    this.meter = 0;
    this.wins = 0;
    this.move = null; // active MOVES entry
    this.moveT = 0; // frames since the move started
    this.hasHit = false;
    this.blocking = false;
    this.crouching = false;
    this.onGround = true;
    this.dashT = 0;
    this.dashDir = 0;
    this.koT = 0;
  }

  get width() { return FIGHTER.width; }
  get height() { return this.crouching ? FIGHTER.height * 0.72 : FIGHTER.height; }
  get alive() { return this.health > 0; }
  get canAct() {
    return this.state === STATE.IDLE || this.state === STATE.WALK
      || this.state === STATE.CROUCH || this.state === STATE.BLOCK;
  }

  reset(x, facing) {
    this.x = x;
    this.y = FLOOR_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.state = STATE.IDLE;
    this.stateT = 0;
    this.health = FIGHTER.maxHealth;
    this.displayHealth = FIGHTER.maxHealth;
    this.meter = 0;
    this.move = null;
    this.hasHit = false;
    this.blocking = false;
    this.crouching = false;
    this.onGround = true;
  }

  /** Start a move. Returns false when the fighter cannot attack now. */
  startMove(key) {
    if (!this.canAct) return false;
    if (key === 'special' && this.meter < FIGHTER.specialCost) return false;
    const move = MOVES[key];
    if (!move) return false;
    if (move.crouch && !this.crouching) return false;
    this.move = move;
    this.moveT = 0;
    this.hasHit = false;
    this.state = STATE.ATTACK;
    this.stateT = 0;
    if (key === 'special') this.meter -= FIGHTER.specialCost;
    return true;
  }

  /** The move's frame within its startup/active/recovery window. */
  movePhase() {
    if (!this.move) return 'none';
    const t = this.moveT;
    if (t < this.move.startup) return 'startup';
    if (t < this.move.startup + this.move.active) return 'active';
    if (t < this.move.startup + this.move.active + this.move.recovery) return 'recovery';
    return 'done';
  }

  /** The attack's reach box, only while its active frames run. */
  attackBox() {
    if (this.state !== STATE.ATTACK || !this.move || this.move.projectile) return null;
    if (this.movePhase() !== 'active') return null;
    const reach = this.move.range;
    const front = this.x + this.facing * (this.width / 2);
    const top = this.y - (this.move.crouch ? 70 : 120);
    return {
      x: this.facing === 1 ? front : front - reach,
      y: top,
      w: reach,
      h: this.move.crouch ? 60 : 70,
    };
  }

  /** The body box a hit can land on. */
  bodyBox() {
    return {
      x: this.x - this.width / 2,
      y: this.y - this.height,
      w: this.width,
      h: this.height,
    };
  }

  /** Take a hit: damage, stun, knockback. Returns 'hit' or 'blocked'. */
  takeHit(move, attacker, blocked) {
    if (blocked) {
      const chip = move.chip;
      this.health = Math.max(0, this.health - chip);
      this.state = STATE.BLOCKSTUN;
      this.stateT = 0;
      this.stunSeconds = move.blockstun / 60;
      this.move = null;
      this.vx = attacker.facing * move.knockback * 0.4;
      this.meter = Math.min(FIGHTER.maxMeter, this.meter + 4);
      return 'blocked';
    }
    this.health = Math.max(0, this.health - move.damage);
    this.state = STATE.HITSTUN;
    this.stateT = 0;
    this.stunSeconds = move.hitstun / 60;
    this.move = null;
    this.vx = attacker.facing * move.knockback;
    if (this.health <= 0) {
      this.state = STATE.KO;
      this.koT = 0;
      this.vx = attacker.facing * 260;
      this.vy = -320;
    }
    return 'hit';
  }

  /** One fixed step of the fighter, driven by the buttons it holds. */
  update(dt, buttons, nowMs, keyboard, binding) {
    this.animT += dt;
    this.stateT += dt;
    // The red health bar catches up with the real one.
    if (this.displayHealth > this.health) {
      this.displayHealth = Math.max(this.health, this.displayHealth - 26 * dt);
    }

    if (this.state === STATE.KO) {
      this.koT += dt;
      this.vy += FIGHTER.gravity * dt;
      this.y += this.vy * dt;
      this.x += this.vx * dt * 0.4;
      if (this.y > FLOOR_Y + 40) { this.y = FLOOR_Y + 40; this.vy = 0; }
      return;
    }
    if (this.state === STATE.WIN) {
      this.vx = 0;
      return;
    }

    const forward = this.facing === 1 ? buttons.right : buttons.left;
    const back = this.facing === 1 ? buttons.left : buttons.right;

    // Hitstun and blockstun: no input, just slide and recover.
    if (this.state === STATE.HITSTUN || this.state === STATE.BLOCKSTUN) {
      const stun = this.stunSeconds ?? (this.state === STATE.HITSTUN ? 0.32 : 0.22);
      this.x += this.vx * dt;
      this.vx *= 0.82;
      if (this.stateT >= stun) {
        this.state = STATE.IDLE;
        this.stateT = 0;
        this.vx = 0;
      }
      this.clamp();
      return;
    }

    // Attack: the move plays out on its own clock.
    if (this.state === STATE.ATTACK) {
      this.moveT += 1;
      if (this.movePhase() === 'done') {
        this.move = null;
        this.state = STATE.IDLE;
        this.stateT = 0;
      }
      this.x += this.vx * dt;
      this.vx *= 0.8;
      this.clamp();
      return;
    }

    // Dash: a short burst from a double-tap.
    if (this.state === STATE.DASH) {
      this.dashT += dt;
      this.x += this.dashDir * FIGHTER.dashSpeed * dt;
      if (this.dashT > 0.16) {
        this.state = STATE.IDLE;
        this.stateT = 0;
      }
      this.clamp();
      return;
    }

    // Ground movement.
    this.blocking = false;
    this.crouching = false;
    const dir = (buttons.right ? 1 : 0) - (buttons.left ? 1 : 0);
    if (this.onGround) {
      if (buttons.down) {
        this.state = STATE.CROUCH;
        this.crouching = true;
        this.vx = 0;
        if (back) this.blocking = true;
      } else if (back && !forward) {
        // Holding back blocks.
        this.state = STATE.BLOCK;
        this.blocking = true;
        this.vx = 0;
      } else if (dir !== 0) {
        this.state = STATE.WALK;
        this.vx = dir * FIGHTER.walkSpeed;
        this.x += this.vx * dt;
        // Double-tap to dash.
        const code = dir === 1 ? binding.right : binding.left;
        if (keyboard.wasPressed(code) && keyboard.tapDirection(code, nowMs)) {
          this.state = STATE.DASH;
          this.dashT = 0;
          this.dashDir = dir;
        }
      } else {
        this.state = STATE.IDLE;
        this.vx = 0;
      }
      if (buttons.up) {
        this.vy = -FIGHTER.jumpSpeed;
        this.onGround = false;
        this.state = STATE.JUMP;
      }
    } else {
      // Air control, weaker than on the ground.
      this.state = STATE.JUMP;
      this.x += dir * FIGHTER.walkSpeed * 0.55 * dt;
      this.vy += FIGHTER.gravity * dt;
      this.y += this.vy * dt;
      if (this.y >= FLOOR_Y) {
        this.y = FLOOR_Y;
        this.vy = 0;
        this.onGround = true;
        this.state = STATE.IDLE;
      }
    }

    // Attacks: jab, heavy kick, crouch sweep, special projectile.
    if (this.onGround) {
      if (buttons.jab && keyboard.wasPressed(binding.jab)) this.startMove('jab');
      else if (buttons.kick && keyboard.wasPressed(binding.kick)) {
        this.startMove(this.crouching ? 'sweep' : 'kick');
      } else if (buttons.special && keyboard.wasPressed(binding.special)) {
        this.startMove('special');
      }
    }
    this.clamp();
  }

  clamp() {
    this.x = Math.max(70, Math.min(VIEW.width - 70, this.x));
  }

  /** Face the opponent every step: fighters never fight backwards. */
  face(opponent) {
    if (this.state === STATE.KO) return;
    this.facing = opponent.x >= this.x ? 1 : -1;
  }

  /** Win pose when the match ends. */
  celebrate() {
    if (this.state !== STATE.KO) {
      this.state = STATE.WIN;
      this.stateT = 0;
      this.move = null;
    }
  }
}
