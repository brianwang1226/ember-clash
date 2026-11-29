// The fight itself: hit boxes, projectiles, meter and hitstop.
// `resolve` runs once per step after both fighters moved: it checks each
// attack box against the other fighter's body, applies damage, sparks,
// hitstop and screen shake, and moves projectiles.
import { FIGHTER, MOVES, PROJECTILE, STEP } from './config.js';
import { STATE } from './fighter.js';

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class Combat {
  constructor() {
    this.projectiles = [];
    this.hitstop = 0; // seconds the world freezes after a clean hit
  }

  reset() {
    this.projectiles = [];
    this.hitstop = 0;
  }

  /** Throw a projectile from `fighter` when its special fires. */
  spawnProjectile(fighter, palette) {
    const dir = fighter.facing;
    this.projectiles.push({
      owner: fighter.id,
      x: fighter.x + dir * 60,
      y: fighter.y - 110,
      vx: dir * MOVES.special.speed,
      life: PROJECTILE.lifeSeconds,
      palette,
    });
  }

  /**
   * Resolve one step. `fx` carries the callbacks the game wires up:
   * onHit(attacker, defender, move, blocked), onProjectile(owner).
   */
  resolve(a, b, fx) {
    if (this.hitstop > 0) {
      this.hitstop -= STEP;
      return;
    }
    this.checkAttack(a, b, fx);
    this.checkAttack(b, a, fx);
    this.updateProjectiles(a, b, fx);
  }

  checkAttack(attacker, defender, fx) {
    const box = attacker.attackBox();
    if (!box || attacker.hasHit) return;
    const body = defender.bodyBox();
    if (!boxesOverlap(box, body)) return;
    attacker.hasHit = true;
    const move = attacker.move;
    const blocked = defender.blocking && defender.state !== STATE.JUMP
      && defender.facing !== attacker.facing;
    const result = defender.takeHit(move, attacker, blocked);
    attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + (blocked ? 6 : 10));
    defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + (blocked ? 4 : 6));
    if (move.projectile) return; // the projectile itself is spawned below
    this.hitstop = (move.hitstop / 60) * (blocked ? 0.5 : 1);
    fx.onHit(attacker, defender, move, result === 'blocked');
  }

  updateProjectiles(a, b, fx) {
    for (const p of this.projectiles) {
      p.x += p.vx * STEP;
      p.life -= STEP;
    }
    // Two fireballs meeting in the air cancel each other out.
    for (let i = 0; i < this.projectiles.length; i += 1) {
      for (let j = i + 1; j < this.projectiles.length; j += 1) {
        const p = this.projectiles[i];
        const q = this.projectiles[j];
        if (p.owner !== q.owner && Math.abs(p.x - q.x) < 40 && Math.abs(p.y - q.y) < 40) {
          p.life = 0;
          q.life = 0;
          fx.onClash((p.x + q.x) / 2, (p.y + q.y) / 2);
        }
      }
    }
    for (const p of this.projectiles) {
      if (p.life <= 0) continue;
      const target = p.owner === a.id ? b : a;
      if (target.state === STATE.KO) continue;
      const body = target.bodyBox();
      const hitBox = { x: p.x - PROJECTILE.width / 2, y: p.y - PROJECTILE.height / 2, w: PROJECTILE.width, h: PROJECTILE.height };
      if (!boxesOverlap(hitBox, body)) continue;
      p.life = 0;
      const blocked = target.blocking && target.state !== STATE.JUMP
        && target.facing !== (p.vx > 0 ? 1 : -1);
      const move = MOVES.special;
      const result = target.takeHit(move, p.owner === a.id ? a : b, blocked);
      this.hitstop = (move.hitstop / 60) * (blocked ? 0.5 : 1);
      fx.onHit(p.owner === a.id ? a : b, target, move, result === 'blocked');
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0 && p.x > -80 && p.x < 1360);
  }
}
