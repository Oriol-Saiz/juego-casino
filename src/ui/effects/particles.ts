/**
 * ---------------------------------------------------------------------------
 *  SISTEMA DE PARTICULAS
 * ---------------------------------------------------------------------------
 *  Monedas, confeti, destellos y chispas, todo en un unico <canvas> y un unico
 *  bucle. Ninguna particula es un elemento del DOM: 400 monedas cayendo con divs
 *  hunden cualquier movil, y en canvas cuestan casi nada.
 *
 *  Es una clase normal, sin React: se le dice "emite monedas aqui" y ella se
 *  encarga. El componente solo le presta el canvas.
 * ---------------------------------------------------------------------------
 */

export type ParticleKind = 'coin' | 'confetti' | 'spark' | 'star';

export interface Particle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Rotacion y velocidad de rotacion, en radianes. */
  rot: number;
  vrot: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  /** Para las monedas: simula el giro sobre su eje. */
  flip: number;
  vflip: number;
  gravity: number;
}

export interface EmitOptions {
  x: number;
  y: number;
  count?: number;
  colors?: string[];
  /** Fuerza del impulso inicial. */
  power?: number;
  /** Angulo de salida en radianes; por defecto hacia arriba en abanico. */
  spread?: number;
  direction?: number;
  gravity?: number;
  size?: number;
  /** Dispersion del punto de origen, en pixeles. Evita que todo salga del mismo sitio. */
  jitter?: number;
}

const TAU = Math.PI * 2;

export class ParticleSystem {
  private particles: Particle[] = [];
  private ctx: CanvasRenderingContext2D | null = null;
  private raf = 0;
  private lastTime = 0;
  private running = false;
  private width = 0;
  private height = 0;
  private dpr = 1;

  /** Tope de particulas vivas: por encima de esto no se nota la diferencia. */
  readonly maxParticles = 700;

  attach(canvas: HTMLCanvasElement): void {
    this.ctx = canvas.getContext('2d');
    this.resize(canvas);
  }

  resize(canvas: HTMLCanvasElement): void {
    const rect = canvas.getBoundingClientRect();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = rect.width;
    this.height = rect.height;
    canvas.width = Math.max(1, Math.floor(rect.width * this.dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * this.dpr));
    this.ctx?.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  get size(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }

  get count(): number {
    return this.particles.length;
  }

  private push(p: Particle): void {
    if (this.particles.length >= this.maxParticles) this.particles.shift();
    this.particles.push(p);
  }

  /** Monedas que salen disparadas y caen con gravedad. */
  emitCoins({
    x,
    y,
    count = 26,
    power = 520,
    spread = Math.PI * 0.8,
    direction = -Math.PI / 2,
    size = 13,
    jitter = 40,
    colors = ['#ffc73a', '#ffe89a', '#ff9f1c'],
  }: EmitOptions): void {
    for (let i = 0; i < count; i++) {
      const angle = direction + (Math.random() - 0.5) * spread;
      const speed = power * (0.55 + Math.random() * 0.65);
      this.push({
        kind: 'coin',
        x: x + (Math.random() - 0.5) * jitter,
        y: y + (Math.random() - 0.5) * jitter * 0.4,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rot: Math.random() * TAU,
        vrot: (Math.random() - 0.5) * 6,
        size: size * (0.75 + Math.random() * 0.6),
        life: 0,
        maxLife: 1.5 + Math.random() * 0.9,
        color: colors[Math.floor(Math.random() * colors.length)]!,
        flip: Math.random() * TAU,
        vflip: 6 + Math.random() * 9,
        gravity: 1250,
      });
    }
  }

  /** Confeti: papelitos que planean y giran. */
  emitConfetti({
    x,
    y,
    count = 40,
    power = 460,
    spread = Math.PI * 1.1,
    direction = -Math.PI / 2,
    jitter = 90,
    colors = ['#ff2ea6', '#22e8ff', '#ffc73a', '#b6ff3a', '#a855f7'],
  }: EmitOptions): void {
    for (let i = 0; i < count; i++) {
      const angle = direction + (Math.random() - 0.5) * spread;
      const speed = power * (0.4 + Math.random() * 0.8);
      this.push({
        kind: 'confetti',
        x: x + (Math.random() - 0.5) * jitter,
        y: y + (Math.random() - 0.5) * jitter * 0.5,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rot: Math.random() * TAU,
        vrot: (Math.random() - 0.5) * 12,
        size: 6 + Math.random() * 7,
        life: 0,
        maxLife: 2.2 + Math.random() * 1.4,
        color: colors[Math.floor(Math.random() * colors.length)]!,
        flip: Math.random() * TAU,
        vflip: 4 + Math.random() * 8,
        // Poca gravedad: el confeti flota, no cae como una piedra.
        gravity: 420,
      });
    }
  }

  /** Chispas rapidas que se apagan enseguida: para el impacto de un simbolo. */
  emitSparks({
    x,
    y,
    count = 16,
    power = 400,
    colors = ['#ffffff', '#22e8ff', '#ff2ea6'],
  }: EmitOptions): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * TAU;
      const speed = power * (0.3 + Math.random() * 0.9);
      this.push({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rot: angle,
        vrot: 0,
        size: 2 + Math.random() * 2.5,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.35,
        color: colors[Math.floor(Math.random() * colors.length)]!,
        flip: 0,
        vflip: 0,
        gravity: 200,
      });
    }
  }

  /** Estrellas que suben flotando, para los premios gordos. */
  emitStars({ x, y, count = 12, colors = ['#ffc73a', '#ffffff'] }: EmitOptions): void {
    for (let i = 0; i < count; i++) {
      this.push({
        kind: 'star',
        x: x + (Math.random() - 0.5) * 120,
        y: y + (Math.random() - 0.5) * 60,
        vx: (Math.random() - 0.5) * 60,
        vy: -40 - Math.random() * 90,
        rot: Math.random() * TAU,
        vrot: (Math.random() - 0.5) * 3,
        size: 9 + Math.random() * 12,
        life: 0,
        maxLife: 1.1 + Math.random() * 0.8,
        color: colors[Math.floor(Math.random() * colors.length)]!,
        flip: 0,
        vflip: 0,
        gravity: -40,
      });
    }
  }

  /** Lluvia de monedas desde arriba de la pantalla, para los EPIC WIN. */
  coinRain(count = 40): void {
    for (let i = 0; i < count; i++) {
      this.push({
        kind: 'coin',
        x: Math.random() * this.width,
        y: -30 - Math.random() * 260,
        vx: (Math.random() - 0.5) * 90,
        vy: 120 + Math.random() * 260,
        rot: Math.random() * TAU,
        vrot: (Math.random() - 0.5) * 5,
        size: 11 + Math.random() * 12,
        life: 0,
        maxLife: 3.4,
        color: ['#ffc73a', '#ffe89a', '#ff9f1c'][Math.floor(Math.random() * 3)]!,
        flip: Math.random() * TAU,
        vflip: 5 + Math.random() * 8,
        gravity: 620,
      });
    }
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.update(dt);
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  clear(): void {
    this.particles.length = 0;
    this.ctx?.clearRect(0, 0, this.width, this.height);
  }

  private update(dt: number): void {
    const alive: Particle[] = [];
    for (const p of this.particles) {
      p.life += dt;
      if (p.life >= p.maxLife) continue;

      p.vy += p.gravity * dt;
      // Roce del aire: sin esto las particulas parecen ir en el vacio.
      p.vx *= 1 - 1.1 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      p.flip += p.vflip * dt;

      // Fuera de pantalla por abajo o por los lados: se descarta.
      if (p.y > this.height + 60 || p.x < -80 || p.x > this.width + 80) continue;
      alive.push(p);
    }
    this.particles = alive;
  }

  private draw(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.clearRect(0, 0, this.width, this.height);

    for (const p of this.particles) {
      // Se desvanecen en el ultimo 35% de su vida.
      const t = p.life / p.maxLife;
      const alpha = t > 0.65 ? 1 - (t - 0.65) / 0.35 : 1;
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);

      switch (p.kind) {
        case 'coin': {
          // El "canto" de la moneda se simula estrechando la elipse.
          const squash = Math.abs(Math.cos(p.flip));
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * (0.22 + squash * 0.78), 0, 0, TAU);
          ctx.fill();
          ctx.shadowBlur = 0;
          if (squash > 0.45) {
            ctx.fillStyle = 'rgba(255,255,255,0.55)';
            ctx.beginPath();
            ctx.ellipse(-p.size * 0.25, -p.size * 0.2, p.size * 0.3, p.size * 0.3 * squash, 0, 0, TAU);
            ctx.fill();
          }
          break;
        }
        case 'confetti': {
          ctx.fillStyle = p.color;
          const h = p.size * (0.35 + Math.abs(Math.cos(p.flip)) * 0.65);
          ctx.fillRect(-p.size / 2, -h / 2, p.size, h);
          break;
        }
        case 'spark': {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size * 0.5;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-p.vx * 0.012, -p.vy * 0.012);
          ctx.stroke();
          break;
        }
        case 'star': {
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 14;
          drawStar(ctx, p.size);
          break;
        }
      }

      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}

function drawStar(ctx: CanvasRenderingContext2D, radius: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const a = (i / 10) * TAU - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}
