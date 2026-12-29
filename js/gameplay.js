import { drawGondola, sound } from "./assets.js";

export class GameEngine {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.callbacks = callbacks;

    this.width = canvas.width;
    this.height = canvas.height;
    this.leftAnchorX = 90;
    this.rightAnchorX = this.width - 90;
    this.anchorY = this.height * 0.44;

    this.state = "idle"; // idle | playing | paused | ended
    this.level = null;
    this.rafId = null;
    this.lastTime = 0;
    this.input = { left: false, right: false, up: false, down: false };
    this.pointer = { x: 0, y: 0, active: false, down: false, targetT: null, dragTarget: null };

    this.stars = Array.from({ length: 55 }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * (this.height * 0.55),
      r: 0.8 + Math.random() * 1.5,
      alpha: 0.3 + Math.random() * 0.6,
    }));

    this.resetEntities();
  }

  resetEntities() {
    this.gondola = {
      t: 0.08, // 0..1 along cable
      vt: 0,
      tilt: 0, // -1..1 (safe zone is -0.4..0.4)
      tiltVel: 0,
    };
    this.cableWave = 0;
    this.cableWaveVel = 0;
    this.elapsed = 0;
    this.score = 0;
    this.nodes = [];
    this.particles = [];
    this.ripples = [];
    this.floatingTexts = [];
    this.completionTimer = 0;
    this.stabilitySamples = [];
    this.perfectPlucks = 0;
    this.tutorialStep = 1;
  }

  startLevel(level, timedMode = false) {
    this.level = level;
    this.timedMode = timedMode;
    this.timeLeft = timedMode ? Math.max(18, 20 + level.nodes.length * 5) : null;
    this.skyGradient = this.ctx.createLinearGradient(0, 0, 0, this.height);
    this.skyGradient.addColorStop(0, level.skyTop);
    this.skyGradient.addColorStop(1, level.skyBottom);
    this.resetEntities();
    this.nodes = level.nodes.map((n) => ({
      ...n,
      resonated: false,
      pulse: 0,
    }));
    this.state = "playing";
    this.lastTime = performance.now();
    this.callbacks.onHudUpdate(this.getHudState());
    this.updateTutorial();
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

  setInput(dir, active) {
    this.input[dir] = active;
  }

  setPointer(x, y, active, down = this.pointer.down) {
    this.pointer.x = x;
    this.pointer.y = y;
    this.pointer.active = active;

    if (active && down && !this.pointer.down) {
      // Check if grabbing an anchor adjustment point
      if (Math.hypot(x - this.leftAnchorX, y - this.anchorY) < 22 || Math.hypot(x - this.rightAnchorX, y - this.anchorY) < 22) {
        this.pointer.dragTarget = { type: "anchor" };
      } else {
        // Check if grabbing an unresonated node
        for (const node of this.nodes) {
          if (!node.resonated) {
            const pt = this.getCablePoint(node.xRatio);
            if (Math.hypot(x - pt.x, y - pt.y) < 22) {
              this.pointer.dragTarget = { type: "node", node };
              break;
            }
          }
        }
      }
    }

    this.pointer.down = down;

    if (active && down) {
      if (this.pointer.dragTarget?.type === "anchor") {
        this.anchorY = Math.max(this.height * 0.25, Math.min(this.height * 0.58, y));
        this.pointer.targetT = null;
      } else if (this.pointer.dragTarget?.type === "node") {
        const span = this.rightAnchorX - this.leftAnchorX;
        this.pointer.dragTarget.node.xRatio = Math.max(0.14, Math.min(0.86, (x - this.leftAnchorX) / span));
        this.pointer.targetT = null;
      } else {
        const span = this.rightAnchorX - this.leftAnchorX;
        this.pointer.targetT = Math.max(0.04, Math.min(0.96, (x - this.leftAnchorX) / span));
      }
    } else if (!down) {
      this.pointer.dragTarget = null;
      this.pointer.targetT = null;
    }
  }

  getCablePoint(t) {
    const x = this.leftAnchorX + (this.rightAnchorX - this.leftAnchorX) * t;
    const sag = 4 * t * (1 - t) * (this.level ? this.level.cableSag : 45);
    const wave = Math.sin(t * Math.PI) * this.cableWave;
    return { x, y: this.anchorY + sag + wave };
  }

  isBalanced() {
    const tol = this.level?.balanceTolerance ?? 0.42;
    return Math.abs(this.gondola.tilt) <= tol;
  }

  pluck() {
    if (this.state !== "playing") return;
    const pos = this.getCablePoint(this.gondola.t);

    if (!this.isBalanced()) {
      // Plucking off-balance amplifies sway
      this.cableWaveVel += (this.gondola.tilt > 0 ? 1 : -1) * 140;
      sound.playDissonance();
      this.spawnParticles(pos.x, pos.y, "#f87171", 8);
      return;
    }

    // Check if near an unresonated node
    const snap = this.level?.nodeSnapRadius ?? 0.045;
    let hitNode = null;
    for (const node of this.nodes) {
      if (!node.resonated && Math.abs(this.gondola.t - node.xRatio) < snap) {
        hitNode = node;
        break;
      }
    }

    if (hitNode) {
      hitNode.resonated = true;
      const dist = Math.abs(this.gondola.t - hitNode.xRatio);
      const accuracy = Math.max(0, 1 - dist / snap);
      const stability = this.getStabilityPercent() / 100;
      const points = Math.round(150 + accuracy * 150 + stability * 100);
      if (accuracy > 0.75) this.perfectPlucks += 1;

      this.score += points;
      this.cableWaveVel = -90;
      this.gondola.tiltVel *= 0.2;
      sound.playPluck(hitNode.note);
      sound.playOrb(this.nodes.filter((n) => n.resonated).length);
      this.spawnParticles(pos.x, pos.y, "#4ade80", 18);
      this.ripples.push({ x: pos.x, y: pos.y, r: 12, maxR: 75, life: 0.65, maxLife: 0.65, color: "#4ade80" });
      this.floatingTexts.push({ x: pos.x, y: pos.y - 24, text: `+${points} HARMONY`, life: 0.9, maxLife: 0.9, color: "#4ade80" });
      this.updateTutorial();
    } else {
      this.cableWaveVel += 90;
      sound.playPluck(0);
      this.spawnParticles(pos.x, pos.y, this.level.stringColor, 6);
    }
  }

  updateTutorial() {
    if (!this.level) {
      this.callbacks.onTutorialUpdate(null);
      return;
    }
    if (!this.level.isTutorial) {
      if (!this.isBalanced()) {
        this.callbacks.onTutorialUpdate({
          step: "HINT",
          text: "High tension! Counter-balance before plucking.",
        });
      } else {
        this.callbacks.onTutorialUpdate(null);
      }
      return;
    }
    const resonatedCount = this.nodes.filter((n) => n.resonated).length;
    if (resonatedCount === 0) {
      if (Math.abs(this.gondola.t - this.nodes[0].xRatio) < 0.05) {
        this.callbacks.onTutorialUpdate({
          step: "STEP 2",
          text: "Balanced on a node! Press Space or Click to pluck & resonate.",
        });
      } else {
        this.callbacks.onTutorialUpdate({
          step: "STEP 1",
          text: "Use ←/→ (or drag) to glide. Reach 100% target by tuning nodes & docking!",
        });
      }
    } else if (resonatedCount < this.nodes.length) {
      this.callbacks.onTutorialUpdate({
        step: "STEP 2",
        text: "Resonate the remaining node while keeping the balance needle green.",
      });
    } else {
      this.callbacks.onTutorialUpdate({
        step: "STEP 3",
        text: "All nodes in harmony! Glide into the Anchor Dock on the right.",
      });
    }
  }

  spawnParticles(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 120;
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

  getStabilityPercent() {
    const tiltPenalty = Math.abs(this.gondola.tilt) * 75;
    const velPenalty = Math.abs(this.gondola.tiltVel) * 15;
    const wavePenalty = Math.abs(this.cableWave) * 0.25;
    return Math.max(0, Math.min(100, Math.round(100 - tiltPenalty - velPenalty - wavePenalty)));
  }

  getHudState() {
    const resonated = this.nodes.filter((n) => n.resonated).length;
    const totalNodes = this.nodes.length || 1;
    const nodeProgress = (resonated / totalNodes) * 80;
    const dockProgress = resonated === totalNodes ? Math.min(1, Math.max(0, (this.gondola.t - 0.08) / (0.91 - 0.08))) * 20 : 0;
    const targetProgress = Math.round(nodeProgress + dockProgress);
    return {
      score: Math.floor(this.score),
      tilt: this.gondola.tilt,
      balancePct: this.getStabilityPercent(),
      resonated,
      totalNodes: this.nodes.length,
      targetProgress: Math.min(100, Math.max(0, targetProgress)),
      timeLeft: this.timedMode ? Math.max(0, this.timeLeft) : null,
    };
  }

  loop(now) {
    if (this.state !== "playing" && this.state !== "completing") return;
    const dt = Math.min(0.033, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.update(dt);
    this.render();

    if (this.state === "playing" || this.state === "completing") {
      this.rafId = requestAnimationFrame((t) => this.loop(t));
    }
  }

  update(dt) {
    const lvl = this.level;
    this.elapsed += dt;

    if (this.timedMode && this.state === "playing") {
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        sound.playDissonance();
        this.state = "ended";
        this.callbacks.onGameOver({
          won: false,
          timedOut: true,
          score: Math.floor(this.score),
          resonated: this.nodes.filter((n) => n.resonated).length,
          totalNodes: this.nodes.length,
        });
        return;
      }
    }

    // Cable spring physics
    this.cableWaveVel += (-110 * this.cableWave - 6 * this.cableWaveVel) * dt;
    this.cableWave += this.cableWaveVel * dt;

    // Keyboard anchor tension/height adjustment
    const adjustDir = (this.input.down ? 1 : 0) - (this.input.up ? 1 : 0);
    if (adjustDir !== 0) {
      this.anchorY = Math.max(this.height * 0.25, Math.min(this.height * 0.58, this.anchorY + adjustDir * 120 * dt));
    }

    // Horizontal movement along cable (keyboard + smooth mouse/touch positioning)
    const moveDir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    if (moveDir !== 0) {
      this.gondola.vt += moveDir * 0.6 * dt;
    } else if (this.pointer.targetT !== null) {
      const diff = this.pointer.targetT - this.gondola.t;
      this.gondola.vt += Math.max(-0.85, Math.min(0.85, diff * 4.5)) * dt;
    }
    this.gondola.vt *= Math.pow(0.08, dt);
    this.gondola.t = Math.max(0.04, Math.min(0.96, this.gondola.t + this.gondola.vt * dt));

    // Balance physics: wind + movement inertia + string vibration tension + restoring
    const wind =
      Math.sin(this.elapsed * lvl.windFreq) *
      (lvl.windStrength / 100) *
      (0.7 + 0.3 * Math.cos(this.elapsed * 0.7));
    const inertia = -this.gondola.vt * 1.4;
    const stringTensionTorque = (this.cableWave / 45) * 0.65;
    const restoring = -this.gondola.tilt * 1.9;
    this.gondola.tiltVel += (wind + inertia + stringTensionTorque + restoring) * dt;
    this.gondola.tiltVel *= Math.pow(0.18, dt);
    this.gondola.tilt += this.gondola.tiltVel * dt;

    // Check capsize
    if (Math.abs(this.gondola.tilt) >= 1.0) {
      sound.playDissonance();
      this.state = "ended";
      this.callbacks.onGameOver({
        won: false,
        score: Math.floor(this.score),
        resonated: this.nodes.filter((n) => n.resonated).length,
        totalNodes: this.nodes.length,
      });
      return;
    }

    // Score ticks up gently while balanced & sample stability
    this.stabilitySamples.push(this.getStabilityPercent());
    if (this.isBalanced()) {
      this.score += dt * 15;
    }

    // Check dock arrival -> trigger satisfying completion animation
    const allResonated = this.nodes.every((n) => n.resonated);
    if (this.state === "playing" && allResonated && this.gondola.t >= 0.91 && this.isBalanced()) {
      this.score += 500;
      sound.playOrb(6);
      sound.playPluck(7);
      const dockPos = this.getCablePoint(0.95);
      this.spawnParticles(dockPos.x, dockPos.y, "#4ade80", 28);
      this.ripples.push({ x: dockPos.x, y: dockPos.y, r: 10, maxR: 130, life: 1.1, maxLife: 1.1, color: "#4ade80" });
      this.floatingTexts.push({ x: dockPos.x - 30, y: dockPos.y - 30, text: "HARMONY ACHIEVED!", life: 1.1, maxLife: 1.1, color: "#f4c95d" });
      this.state = "completing";
      this.completionTimer = 1.15;
    }

    if (this.state === "completing") {
      this.completionTimer -= dt;
      if (this.completionTimer <= 0) {
        this.state = "ended";
        const avgStability =
          this.stabilitySamples.length > 0
            ? this.stabilitySamples.reduce((a, b) => a + b, 0) / this.stabilitySamples.length
            : 100;
        const stars = avgStability >= 85 ? 3 : avgStability >= 65 ? 2 : 1;
        this.callbacks.onGameOver({
          won: true,
          score: Math.floor(this.score),
          resonated: this.nodes.length,
          totalNodes: this.nodes.length,
          stars,
          avgStability: Math.round(avgStability),
          perfectPlucks: this.perfectPlucks,
        });
        return;
      }
    }

    // Update node pulse & particles
    for (const node of this.nodes) {
      node.pulse += dt * 3.5;
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.life -= dt;
      rp.r = 12 + (1 - rp.life / rp.maxLife) * (rp.maxR - 12);
      if (rp.life <= 0) this.ripples.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 28 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    if (lvl.isTutorial) this.updateTutorial();
    this.callbacks.onHudUpdate(this.getHudState());
  }

  render() {
    const ctx = this.ctx;
    const lvl = this.level;

    // Sky (cached gradient)
    ctx.fillStyle = this.skyGradient || lvl.skyTop;
    ctx.fillRect(0, 0, this.width, this.height);

    // Stars
    for (const s of this.stars) {
      ctx.fillStyle = `rgba(255, 255, 255, ${s.alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Canal water
    ctx.fillStyle = "rgba(6, 10, 20, 0.65)";
    ctx.fillRect(0, this.height * 0.78, this.width, this.height * 0.22);

    // Anchor towers & pulleys
    ctx.fillStyle = "#111827";
    ctx.fillRect(this.leftAnchorX - 14, this.anchorY - 16, 28, this.height - this.anchorY + 16);
    ctx.fillRect(this.rightAnchorX - 14, this.anchorY - 16, 28, this.height - this.anchorY + 16);

    [this.leftAnchorX, this.rightAnchorX].forEach((ax) => {
      ctx.fillStyle = "#334155";
      ctx.strokeStyle = lvl.accentColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ax, this.anchorY, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Upper guide track rail
    ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(this.leftAnchorX, this.anchorY - 14);
    ctx.lineTo(this.rightAnchorX, this.anchorY - 14);
    ctx.stroke();
    ctx.setLineDash([]);

    // Anchor Dock indicator on right tower
    const allResonated = this.nodes.every((n) => n.resonated);
    ctx.save();
    ctx.fillStyle = allResonated ? "#4ade80" : "rgba(255,255,255,0.2)";
    ctx.beginPath();
    ctx.arc(this.rightAnchorX, this.anchorY - 26, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Monochord Cable with Tension Visual Indicator
    const tension = Math.min(1, (Math.abs(this.cableWave) + Math.abs(this.gondola.tilt) * 45) / 70);
    const cableColor = tension > 0.65 ? "#f87171" : tension > 0.35 ? "#fbbf24" : lvl.stringColor;
    ctx.save();
    ctx.strokeStyle = cableColor;
    ctx.lineWidth = 2.5 + tension * 2;
    ctx.shadowColor = cableColor;
    ctx.shadowBlur = 8 + tension * 12;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const pt = this.getCablePoint(i / 40);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
    ctx.restore();

    // Resonance Nodes
    for (const node of this.nodes) {
      const pt = this.getCablePoint(node.xRatio);
      const r = 11 + Math.sin(node.pulse) * 2;
      ctx.save();
      ctx.strokeStyle = node.resonated ? "#4ade80" : "#93c5fd";
      ctx.lineWidth = 2.5;
      ctx.fillStyle = node.resonated ? "rgba(74, 222, 128, 0.25)" : "rgba(147, 197, 253, 0.15)";
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Gondola trolley & suspension cable
    const gPos = this.getCablePoint(this.gondola.t);
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.roundRect(gPos.x - 10, gPos.y - 5, 20, 8, 3);
    ctx.fill();

    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(gPos.x, gPos.y + 3);
    ctx.lineTo(gPos.x, gPos.y + 34);
    ctx.stroke();

    // On-canvas Balance Arc Indicator
    const balanced = this.isBalanced();
    ctx.save();
    ctx.strokeStyle = balanced ? "rgba(74, 222, 128, 0.55)" : "rgba(248, 113, 113, 0.75)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(gPos.x, gPos.y + 38, 36, Math.PI * 0.75, Math.PI * 0.25, true);
    ctx.stroke();
    ctx.restore();

    drawGondola(
      ctx,
      gPos.x,
      gPos.y + 38,
      this.gondola.tilt * 0.65,
      balanced ? lvl.accentColor : "#f87171"
    );

    // Interactive Pointer Reticle
    if (this.pointer.active) {
      ctx.save();
      ctx.strokeStyle = "rgba(244, 201, 93, 0.65)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(this.pointer.x, this.pointer.y, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(244, 201, 93, 0.9)";
      ctx.beginPath();
      ctx.arc(this.pointer.x, this.pointer.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Harmonic Resonance Ripples
    for (const rp of this.ripples) {
      ctx.globalAlpha = Math.max(0, rp.life / rp.maxLife);
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Floating Resonance Feedback Text
    ctx.font = "bold 13px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }
}
