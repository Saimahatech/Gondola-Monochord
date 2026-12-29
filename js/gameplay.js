import { drawGondola, sound } from "./assets.js";

export class GameEngine {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.callbacks = callbacks;

    this.width = canvas.width;
    this.height = canvas.height;
    this.stringY = this.height * 0.62;

    this.state = "idle"; // idle | playing | paused | ended
    this.level = null;
    this.rafId = null;
    this.lastTime = 0;

    this.stars = Array.from({ length: 55 }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * (this.height * 0.58),
      r: 0.8 + Math.random() * 1.6,
      alpha: 0.3 + Math.random() * 0.6,
    }));

    this.resetEntities();
  }

  resetEntities() {
    this.gondola = {
      x: 150,
      y: this.stringY - 12,
      vy: 0,
      onString: true,
      tilt: 0,
    };
    this.stringWave = 0;
    this.stringWaveVel = 0;
    this.elapsed = 0;
    this.score = 0;
    this.combo = 1;
    this.bestCombo = 1;
    this.pluckCount = 0;

    this.obstacles = [];
    this.orbs = [];
    this.particles = [];
    this.obstacleTimer = 0.8;
    this.orbTimer = 0.4;
  }

  startLevel(level) {
    this.level = level;
    this.resetEntities();
    this.state = "playing";
    this.lastTime = performance.now();
    this.callbacks.onHudUpdate(this.getHudState());
    this.loop(this.lastTime);
  }

  pause() {
    if (this.state !== "playing") return;
    this.state = "paused";
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  resume() {
    if (this.state !== "paused") return;
    this.state = "playing";
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  stop() {
    this.state = "idle";
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  pluckJump() {
    if (this.state !== "playing") return;
    if (this.gondola.onString || this.gondola.y > this.stringY - 24) {
      this.gondola.vy = -520;
      this.gondola.onString = false;
      this.stringWaveVel = 260;
      this.pluckCount += 1;
      sound.playPluck(this.pluckCount);
      this.spawnParticles(this.gondola.x, this.stringY, this.level.stringColor, 10);
    }
  }

  fastDrop() {
    if (this.state !== "playing") return;
    if (!this.gondola.onString) {
      this.gondola.vy = Math.max(this.gondola.vy, 460);
    }
  }

  spawnParticles(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 140;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color,
        r: 2 + Math.random() * 2.5,
      });
    }
  }

  getHudState() {
    const progress = this.level
      ? Math.min(100, (this.elapsed / this.level.duration) * 100)
      : 0;
    return {
      score: Math.floor(this.score),
      combo: this.combo,
      progress,
    };
  }

  loop(now) {
    if (this.state !== "playing") return;
    const dt = Math.min(0.033, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.update(dt);
    this.render();

    if (this.state === "playing") {
      this.rafId = requestAnimationFrame((t) => this.loop(t));
    }
  }

  update(dt) {
    const lvl = this.level;
    this.elapsed += dt;
    this.score += dt * 10 * this.combo;

    // Monochord string spring physics
    const springK = 140;
    const damping = 7;
    this.stringWaveVel += (-springK * this.stringWave - damping * this.stringWaveVel) * dt;
    this.stringWave += this.stringWaveVel * dt;

    // Gondola physics
    const gravity = 1280;
    this.gondola.vy += gravity * dt;
    this.gondola.y += this.gondola.vy * dt;

    const restY = this.stringY - 12 + this.stringWave * 0.25;
    if (this.gondola.y >= restY) {
      this.gondola.y = restY;
      this.gondola.vy = 0;
      this.gondola.onString = true;
    } else {
      this.gondola.onString = false;
    }
    this.gondola.tilt = Math.max(-0.32, Math.min(0.28, this.gondola.vy * 0.00055));

    // Spawn dissonance obstacles
    this.obstacleTimer -= dt;
    if (this.obstacleTimer <= 0) {
      this.obstacleTimer = lvl.obstacleRate * (0.75 + Math.random() * 0.55);
      const isAerial = Math.random() < 0.3;
      this.obstacles.push({
        x: this.width + 30,
        y: isAerial ? this.stringY - 95 : this.stringY - 16,
        r: 15,
      });
    }

    // Spawn harmonic orbs
    this.orbTimer -= dt;
    if (this.orbTimer <= 0) {
      this.orbTimer = lvl.orbRate * (0.7 + Math.random() * 0.6);
      const heightOffset = 35 + Math.random() * 115;
      this.orbs.push({
        x: this.width + 30,
        y: this.stringY - heightOffset,
        r: 10,
        pulse: Math.random() * Math.PI * 2,
      });
    }

    // Move & collide obstacles
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      obs.x -= lvl.speed * dt;
      const dx = obs.x - this.gondola.x;
      const dy = obs.y - this.gondola.y;
      if (dx * dx + dy * dy < (obs.r + 16) * (obs.r + 16)) {
        sound.playDissonance();
        this.spawnParticles(this.gondola.x, this.gondola.y, "#f87171", 18);
        this.state = "ended";
        this.callbacks.onGameOver({
          won: false,
          score: Math.floor(this.score),
          bestCombo: this.bestCombo,
        });
        return;
      }
      if (obs.x < -40) this.obstacles.splice(i, 1);
    }

    // Move & collect orbs
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const orb = this.orbs[i];
      orb.x -= lvl.speed * dt;
      orb.pulse += dt * 4;
      const dx = orb.x - this.gondola.x;
      const dy = orb.y - this.gondola.y;
      if (dx * dx + dy * dy < (orb.r + 22) * (orb.r + 22)) {
        this.combo = Math.min(8, this.combo + 1);
        this.bestCombo = Math.max(this.bestCombo, this.combo);
        this.score += 50 * this.combo;
        sound.playOrb(this.combo);
        this.spawnParticles(orb.x, orb.y, "#93c5fd", 12);
        this.orbs.splice(i, 1);
        continue;
      }
      if (orb.x < -40) {
        this.orbs.splice(i, 1);
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    this.callbacks.onHudUpdate(this.getHudState());

    // Level complete check
    if (this.elapsed >= lvl.duration) {
      this.state = "ended";
      this.callbacks.onGameOver({
        won: true,
        score: Math.floor(this.score),
        bestCombo: this.bestCombo,
      });
    }
  }

  render() {
    const ctx = this.ctx;
    const lvl = this.level;

    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, this.height);
    sky.addColorStop(0, lvl.skyTop);
    sky.addColorStop(1, lvl.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.width, this.height);

    // Stars
    for (const s of this.stars) {
      ctx.fillStyle = `rgba(255, 255, 255, ${s.alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Water reflection below string
    ctx.fillStyle = "rgba(6, 10, 20, 0.55)";
    ctx.fillRect(0, this.stringY + 24, this.width, this.height - this.stringY);

    // Monochord string
    ctx.save();
    ctx.strokeStyle = lvl.stringColor;
    ctx.lineWidth = 3;
    ctx.shadowColor = lvl.stringColor;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(0, this.stringY);
    ctx.quadraticCurveTo(
      this.gondola.x,
      this.stringY + this.stringWave,
      this.width,
      this.stringY
    );
    ctx.stroke();
    ctx.restore();

    // Harmonic Orbs
    for (const orb of this.orbs) {
      const r = orb.r + Math.sin(orb.pulse) * 1.8;
      ctx.save();
      ctx.fillStyle = "#93c5fd";
      ctx.shadowColor = "#60a5fa";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Dissonance Obstacles (dark jagged diamonds)
    for (const obs of this.obstacles) {
      ctx.save();
      ctx.translate(obs.x, obs.y);
      ctx.fillStyle = "#ef4444";
      ctx.strokeStyle = "#fca5a5";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -obs.r);
      ctx.lineTo(obs.r, 0);
      ctx.lineTo(0, obs.r);
      ctx.lineTo(-obs.r, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Gondola
    drawGondola(ctx, this.gondola.x, this.gondola.y, this.gondola.tilt, lvl.accentColor);

    // Particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
