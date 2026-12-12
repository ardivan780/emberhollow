// Canvas-2D particles for EMBERHOLLOW: ember sparks off the lantern,
// shard bursts, frost crystals, hedge leaves when the maze rearranges.
// A fixed pool, no allocation in the hot loop, seeded jitter only.

export class ParticlePool {
  constructor(capacity = 420) {
    this.capacity = capacity;
    this.items = [];
    this.jitterSeed = 987654321;
  }

  jitter() {
    this.jitterSeed = (this.jitterSeed * 1103515245 + 12345) & 0x7fffffff;
    return this.jitterSeed / 0x7fffffff;
  }

  burst(x, y, count, color, speed = 90, life = 0.6, size = 3, gravity = 140) {
    for (let i = 0; i < count && this.items.length < this.capacity; i++) {
      const angle = this.jitter() * Math.PI * 2;
      const v = speed * (0.35 + this.jitter() * 0.85);
      this.items.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - speed * 0.35,
        life: life * (0.6 + this.jitter() * 0.7),
        age: 0, color, size: size * (0.6 + this.jitter() * 0.9), gravity,
      });
    }
  }

  trail(x, y, color) {
    if (this.items.length >= this.capacity) return;
    this.items.push({
      x: x + (this.jitter() - 0.5) * 10, y: y + (this.jitter() - 0.5) * 10,
      vx: (this.jitter() - 0.5) * 16, vy: -26 - this.jitter() * 22,
      life: 0.7, age: 0, color, size: 2.2, gravity: -30,
    });
  }

  leafFall(x, y, w, h) {
    for (let i = 0; i < 26 && this.items.length < this.capacity; i++) {
      this.items.push({
        x: x + this.jitter() * w, y: y + this.jitter() * h * 0.4,
        vx: (this.jitter() - 0.5) * 40, vy: 24 + this.jitter() * 36,
        life: 1.1, age: 0, color: this.jitter() > 0.5 ? '#7fae4c' : '#a8c66a',
        size: 3.4, gravity: 18,
      });
    }
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.age += dt;
      if (p.age >= p.life) { this.items.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  draw(ctx) {
    for (const p of this.items) {
      const share = 1 - p.age / p.life;
      ctx.globalAlpha = Math.max(0, share);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + share * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  clear() { this.items.length = 0; }
}
