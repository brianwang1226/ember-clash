// The match: title -> intro -> fight -> round end -> next round -> winner.
// Owns the two fighters, the timer, the combat resolver, the particles and
// the sounds, and hands the renderer exactly what to draw each frame.
import { FLOOR_Y, FIGHTER, PALETTE, ROUND, STEP, VIEW } from './config.js';
import { Fighter, STATE } from './fighter.js';
import { Combat } from './combat.js';
import { Floaters, Particles, Shake } from './effects.js';
import { SoundBank } from './audio.js';
import { PLAYER_KEYS, readButtons } from './input.js';
import { drawBackdrop, drawFloor } from './stage.js';
import { drawBanner, drawFighter, drawHUD, drawTitle, drawWinner } from './render.js';

export const SCREEN = {
  TITLE: 'title', INTRO: 'intro', FIGHT: 'fight',
  ROUND_END: 'round_end', WINNER: 'winner', PAUSED: 'paused',
};

export class Game {
  constructor() {
    this.ember = new Fighter('ember', 'Ember', PALETTE.ember, 420, 1);
    this.frost = new Fighter('frost', 'Frost', PALETTE.frost, 860, -1);
    this.combat = new Combat();
    this.particles = new Particles();
    this.floaters = new Floaters();
    this.shake = new Shake();
    this.sound = new SoundBank();
    this.screen = SCREEN.TITLE;
    this.round = 1;
    this.roundsPlayed = 0;
    this.timeLeft = ROUND.timeSeconds;
    this.time = 0;
    this.screenT = 0;
    this.winner = null;
    this.roundWinner = null;
    this.banner = '';
    this.bannerSub = '';
    this.bannerColour = '#ffd98a';
    this.koSlowmo = 0;
  }

  /** Start a fresh match from the title screen. */
  startMatch() {
    this.ember.wins = 0;
    this.frost.wins = 0;
    this.round = 1;
    this.roundsPlayed = 0;
    this.winner = null;
    this.startRound();
  }

  startRound() {
    this.ember.reset(420, 1);
    this.frost.reset(860, -1);
    this.combat.reset();
    this.timeLeft = ROUND.timeSeconds;
    this.screen = SCREEN.INTRO;
    this.screenT = 0;
    this.banner = `ROUND ${this.round}`;
    this.bannerSub = 'First to 2 rounds wins the match';
    this.bannerColour = '#ffd98a';
    this.sound.round();
  }

  /** One fixed step. `keys` is the Keyboard; buttons are read per player. */
  step(keys, nowMs) {
    this.time += STEP;
    this.particles.update(STEP);
    this.floaters.update(STEP);
    this.shake.update(STEP);
    this.sound.music(nowMs);

    if (this.screen === SCREEN.TITLE) {
      // Idle animation on the title screen.
      this.ember.animT += STEP;
      this.frost.animT += STEP;
      return;
    }
    if (this.screen === SCREEN.PAUSED) return;

    if (this.screen === SCREEN.INTRO) {
      this.screenT += STEP;
      if (this.screenT >= ROUND.introSeconds) {
        this.screen = SCREEN.FIGHT;
        this.screenT = 0;
        this.banner = 'FIGHT!';
        this.bannerSub = '';
        this.bannerColour = '#ff5a3c';
        this.sound.bell();
      }
      return;
    }

    if (this.screen === SCREEN.ROUND_END) {
      this.screenT += STEP;
      // The loser slides to the floor while the winner celebrates.
      this.ember.update(STEP, { left: false, right: false, up: false, down: false, jab: false, kick: false, special: false }, nowMs, keys, PLAYER_KEYS.ember);
      this.frost.update(STEP, { left: false, right: false, up: false, down: false, jab: false, kick: false, special: false }, nowMs, keys, PLAYER_KEYS.frost);
      if (this.screenT >= ROUND.endSeconds) {
        if (this.winner) {
          this.screen = SCREEN.WINNER;
          this.screenT = 0;
        } else {
          this.round += 1;
          this.startRound();
        }
      }
      return;
    }

    if (this.screen === SCREEN.WINNER) return;

    // FIGHT: the timer runs, fighters move, hits resolve.
    this.screenT += STEP;
    this.timeLeft -= STEP;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.endRound(this.ember.health === this.frost.health ? null
        : this.ember.health > this.frost.health ? this.ember : this.frost, 'TIME UP');
      keys.endStep();
      return;
    }

    const emberButtons = readButtons(keys.down, PLAYER_KEYS.ember);
    const frostButtons = readButtons(keys.down, PLAYER_KEYS.frost);
    this.ember.face(this.frost);
    this.frost.face(this.ember);
    this.ember.update(STEP, emberButtons, nowMs, keys, PLAYER_KEYS.ember);
    this.frost.update(STEP, frostButtons, nowMs, keys, PLAYER_KEYS.frost);
    this.pushApart();
    this.fireSpecials();
    this.combat.resolve(this.ember, this.frost, {
      onHit: (attacker, defender, move, blocked) => this.onHit(attacker, defender, move, blocked),
      onClash: (x, y) => {
        this.particles.burst(x, y, '#bfefff', 26, 320);
        this.shake.add(5);
        this.sound.block();
      },
    });
    keys.endStep();

    // A KO ends the round (after the slow-mo beat).
    if (!this.ember.alive || !this.frost.alive) {
      if (this.koSlowmo <= 0) {
        this.koSlowmo = 0.55;
        this.sound.ko();
      }
      this.koSlowmo -= STEP;
      if (this.koSlowmo <= 0) {
        this.endRound(this.ember.alive ? this.ember : this.frost, 'K.O.!');
      }
    }
    keys.endStep();
  }

  /** Fire a special's projectile the moment its active frame starts. */
  fireSpecials() {
    for (const f of [this.ember, this.frost]) {
      if (f.state === STATE.ATTACK && f.move && f.move.projectile
        && f.movePhase() === 'active' && !f.hasHit) {
        f.hasHit = true;
        this.combat.spawnProjectile(f, f.palette);
        this.sound.fireball();
        this.particles.burst(f.x + f.facing * 60, f.y - 110, f.palette.glow, 10, 180);
      }
    }
  }

  /** Fighters cannot stand inside each other: push them apart. */
  pushApart() {
    const a = this.ember;
    const b = this.frost;
    const min = 58;
    const gap = b.x - a.x;
    if (Math.abs(gap) < min && a.onGround && b.onGround
      && a.state !== STATE.KO && b.state !== STATE.KO) {
      const push = (min - Math.abs(gap)) / 2;
      const dir = gap >= 0 ? 1 : -1;
      a.x -= push * dir;
      b.x += push * dir;
      a.clamp();
      b.clamp();
    }
  }

  /** A hit landed: sparks, numbers, shake, sound, and maybe a KO. */
  onHit(attacker, defender, move, blocked) {
    const hx = defender.x - defender.facing * 20;
    const hy = defender.y - 110;
    if (blocked) {
      this.particles.burst(hx, hy, '#bfefff', 12, 220);
      this.floaters.add(hx, hy - 20, 'BLOCK', '#bfefff');
      this.shake.add(3);
      this.sound.block();
      return;
    }
    this.particles.burst(hx, hy, attacker.palette.glow, 22, 380);
    this.particles.burst(hx, hy, '#ffffff', 8, 260);
    this.floaters.add(hx, hy - 20, `-${move.damage}`, '#ffd98a');
    this.shake.add(move.damage >= 9 ? 8 : 4);
    if (move.damage >= 9) this.sound.kick();
    else this.sound.hit();
    if (!defender.alive) {
      this.particles.burst(hx, hy, attacker.palette.glow, 40, 520);
    }
  }

  /** Close a round: count the win, show the banner, decide the match. */
  endRound(winner, reason) {
    this.roundsPlayed += 1;
    this.roundWinner = winner;
    if (winner) {
      winner.wins += 1;
      winner.celebrate();
      if (winner.wins >= ROUND.winsToTakeMatch) this.winner = winner;
    }
    this.screen = SCREEN.ROUND_END;
    this.screenT = 0;
    this.banner = reason;
    this.bannerSub = winner ? `${winner.name} takes round ${this.round}` : 'Draw — nobody takes the round';
    this.bannerColour = reason === 'K.O.!' ? '#ff5a3c' : '#ffd98a';
    this.sound.bell();
  }

  /** Draw the whole frame. */
  draw(ctx) {
    ctx.save();
    const off = this.shake.offset();
    ctx.translate(off.x, off.y);
    drawBackdrop(ctx, this.time);
    // Projectiles fly behind the fighters.
    for (const p of this.combat.projectiles) this.drawProjectile(ctx, p);
    drawFighter(ctx, this.ember);
    drawFighter(ctx, this.frost);
    drawFloor(ctx, this.time, this.particles);
    this.particles.draw(ctx);
    this.floaters.draw(ctx);
    ctx.restore();

    if (this.screen === SCREEN.TITLE) {
      drawTitle(ctx, this);
      return;
    }
    drawHUD(ctx, this);
    if (this.screen === SCREEN.INTRO) drawBanner(ctx, this.banner, this.bannerSub, this.bannerColour);
    if (this.screen === SCREEN.FIGHT && this.screenT < ROUND.fightSeconds) {
      drawBanner(ctx, this.banner, '', this.bannerColour);
    }
    if (this.screen === SCREEN.ROUND_END) drawBanner(ctx, this.banner, this.bannerSub, this.bannerColour);
    if (this.screen === SCREEN.WINNER) drawWinner(ctx, this);
    if (this.screen === SCREEN.PAUSED) {
      ctx.fillStyle = 'rgba(10, 4, 20, 0.6)';
      ctx.fillRect(0, 0, VIEW.width, 720);
      drawBanner(ctx, 'PAUSED', 'Press P to resume', '#fff');
    }
  }

  drawProjectile(ctx, p) {
    const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 26);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, p.palette.glow);
    grad.addColorStop(1, 'rgba(255, 122, 60, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 30, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.palette.light;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Title-screen fighters stand posed for the cover shot. */
  poseForTitle() {
    this.ember.reset(400, 1);
    this.frost.reset(880, -1);
    this.ember.state = STATE.IDLE;
    this.frost.state = STATE.IDLE;
  }
}
