// Juice: hit sparks, drifting embers, floating damage numbers and the
// screen shake that sells a heavy kick. All of it is drawn, never loaded.
export class Particles {
  constructor() {
    this.list = [];
  }

  /** A burst of sparks at (x, y) in the given colour. */
  burst(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      this.list.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 80,
        life: 0.35 + Math.random() * 0.25,
        age: 0,
        size: 2 + Math.random() * 4,
        colour,
        gravity: 900,
      });
    }
  }

  /** A slow ember that rises from a torch and fades. */
  ember(x, y) {
    this.list.push({
      x: x + (Math.random() - 0.5) * 10, y,
      vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 40,
      life: 1.2 + Math.random(), age: 0,
      size: 1.5 + Math.random() * 2, colour: '#ffb347', gravity: -40,
    });
  }

  update(dt) {
    for (const p of this.list) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
    }
    this.list = this.list.filter((p) => p.age < p.life);
  }

  draw(ctx) {
    for (const p of this.list) {
      const alpha = 1 - p.age / p.life;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.colour;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
}

/** Floating damage numbers that rise and fade above a hit. */
export class Floaters {
  constructor() {
    this.list = [];
  }

  add(x, y, text, colour) {
    this.list.push({ x, y, text, colour, age: 0, life: 0.8 });
  }

  update(dt) {
    for (const f of this.list) {
      f.age += dt;
      f.y -= 55 * dt;
    }
    this.list = this.list.filter((f) => f.age < f.life);
  }

  draw(ctx) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px system-ui, sans-serif';
    for (const f of this.list) {
      ctx.globalAlpha = 1 - f.age / f.life;
      ctx.fillStyle = f.colour;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }
}

/** Screen shake: a decaying offset the renderer applies to the world. */
export class Shake {
  constructor() {
    this.strength = 0;
  }

  add(amount) {
    this.strength = Math.min(18, this.strength + amount);
  }

  update(dt) {
    this.strength = Math.max(0, this.strength - 60 * dt);
  }

  offset() {
    if (this.strength <= 0.2) return { x: 0, y: 0 };
    return {
      x: (Math.random() - 0.5) * this.strength,
      y: (Math.random() - 0.5) * this.strength * 0.6,
    };
  }
}
