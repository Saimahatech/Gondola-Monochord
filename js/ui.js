const STORAGE_KEY = "gondola_monochord_progress_v1";

const ACHIEVEMENTS = [
  { id: "first_harmony", icon: "🎵", title: "First Harmony", desc: "Complete your first phase." },
  { id: "steady_hand", icon: "⚖️", title: "Steady Hand", desc: "Finish a phase with 90%+ average stability." },
  { id: "perfect_pitch", icon: "🎯", title: "Perfect Pitch", desc: "Pluck every node in a phase with high accuracy." },
  { id: "canal_master", icon: "🏅", title: "Canal Master", desc: "Complete all 6 phases of Level 1." },
  { id: "grand_virtuoso", icon: "👑", title: "Grand Virtuoso", desc: "Complete all 30 phases." },
];

export class UIManager {
  constructor(phases, levelGroups, handlers) {
    this.phases = phases;
    this.levelGroups = levelGroups;
    this.handlers = handlers;

    const saved = this.loadProgress();
    this.unlockedPhase = saved.unlockedPhase;
    this.completedPhases = new Set(saved.completedPhases);
    this.bestScores = saved.bestScores;
    this.earnedAchievements = new Set(saved.earnedAchievements);

    this.selectedLevelId = 1;
    this.selectedPhaseIndex = Math.min(this.unlockedPhase - 1, this.phases.length - 1);
    this.selectedLevelId = this.phases[this.selectedPhaseIndex].levelId;

    this.hud = document.getElementById("hud");
    this.hudLevel = document.getElementById("hud-level");
    this.hudLevelName = document.getElementById("hud-level-name");
    this.hudScore = document.getElementById("hud-score");
    this.hudTimerWrap = document.getElementById("hud-timer-wrap");
    this.hudTimer = document.getElementById("hud-timer");
    this.hudBalancePct = document.getElementById("hud-balance-pct");
    this.timedMode = false;
    this.hudNodes = document.getElementById("hud-nodes");
    this.hudNeedle = document.getElementById("hud-balance-needle");

    this.tutorialBanner = document.getElementById("tutorial-banner");
    this.tutorialStep = document.getElementById("tutorial-step");
    this.tutorialText = document.getElementById("tutorial-text");

    this.screenStart = document.getElementById("screen-start");
    this.screenInstructions = document.getElementById("screen-instructions");
    this.screenAchievements = document.getElementById("screen-achievements");
    this.screenSettings = document.getElementById("screen-settings");
    this.screenPause = document.getElementById("screen-pause");
    this.screenEnd = document.getElementById("screen-end");
    this.showTutorialHints = true;

    this.endTitle = document.getElementById("end-title");
    this.endStars = document.getElementById("end-stars");
    this.endSubtitle = document.getElementById("end-subtitle");
    this.endAchievement = document.getElementById("end-achievement");
    this.endScore = document.getElementById("end-score");
    this.endNodes = document.getElementById("end-nodes");
    this.btnNextLevel = document.getElementById("btn-next-level");
    this.btnMute = document.getElementById("btn-mute");

    this.renderLevelSelect();
    this.bindEvents();
  }

  loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          unlockedPhase: Math.max(1, Math.min(this.phases.length, parsed.unlockedPhase || 1)),
          completedPhases: Array.isArray(parsed.completedPhases) ? parsed.completedPhases : [],
          bestScores: parsed.bestScores && typeof parsed.bestScores === "object" ? parsed.bestScores : {},
          earnedAchievements: Array.isArray(parsed.earnedAchievements) ? parsed.earnedAchievements : [],
        };
      }
    } catch {
      // Ignore storage errors
    }
    return { unlockedPhase: 1, completedPhases: [], bestScores: {}, earnedAchievements: [] };
  }

  saveProgress() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          unlockedPhase: this.unlockedPhase,
          completedPhases: Array.from(this.completedPhases),
          bestScores: this.bestScores,
          earnedAchievements: Array.from(this.earnedAchievements),
        })
      );
    } catch {
      // Ignore storage errors
    }
  }

  resetProgress() {
    this.unlockedPhase = 1;
    this.completedPhases.clear();
    this.bestScores = {};
    this.earnedAchievements.clear();
    this.selectedLevelId = 1;
    this.selectedPhaseIndex = 0;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    this.renderLevelSelect();
  }

  renderAchievements() {
    const list = document.getElementById("achievements-list");
    list.innerHTML = "";
    ACHIEVEMENTS.forEach((ach) => {
      const earned = this.earnedAchievements.has(ach.id);
      const item = document.createElement("div");
      item.className = "instruction-item";
      item.style.opacity = earned ? "1" : "0.45";
      item.innerHTML = `
        <span class="step-num">${earned ? ach.icon : "🔒"}</span>
        <div>
          <strong>${ach.title}${earned ? " — Earned" : ""}</strong>
          <p>${ach.desc}</p>
        </div>
      `;
      list.appendChild(item);
    });
  }

  renderLevelSelect() {
    const container = document.getElementById("level-select");
    container.innerHTML = "";

    // 5 Level Tabs
    const levelRow = document.createElement("div");
    levelRow.style.display = "flex";
    levelRow.style.gap = "6px";
    levelRow.style.justifyContent = "center";
    levelRow.style.flexWrap = "wrap";
    levelRow.style.marginBottom = "8px";

    this.levelGroups.forEach((grp) => {
      const btn = document.createElement("button");
      btn.className = `level-chip ${grp.id === this.selectedLevelId ? "active" : ""}`;
      btn.textContent = `L${grp.id}: ${grp.name}`;
      btn.addEventListener("click", () => {
        this.selectedLevelId = grp.id;
        const firstInLevel = this.phases.findIndex((p) => p.levelId === grp.id);
        if (firstInLevel !== -1 && this.phases[firstInLevel].id <= this.unlockedPhase) {
          this.selectedPhaseIndex = firstInLevel;
        }
        this.renderLevelSelect();
      });
      levelRow.appendChild(btn);
    });
    container.appendChild(levelRow);

    // 6 Phases for selected level
    const phaseRow = document.createElement("div");
    phaseRow.style.display = "flex";
    phaseRow.style.gap = "6px";
    phaseRow.style.justifyContent = "center";
    phaseRow.style.flexWrap = "wrap";

    this.phases.forEach((phase, idx) => {
      if (phase.levelId !== this.selectedLevelId) return;
      const unlocked = phase.id <= this.unlockedPhase;
      const completed = this.completedPhases.has(phase.id);
      const btn = document.createElement("button");
      btn.className = `level-chip ${idx === this.selectedPhaseIndex ? "active" : ""}`;
      btn.disabled = !unlocked;
      btn.style.opacity = unlocked ? "1" : "0.4";
      btn.style.cursor = unlocked ? "pointer" : "not-allowed";
      btn.textContent = unlocked ? `P${phase.phaseNum}${completed ? " ✓" : ""}` : `🔒 P${phase.phaseNum}`;
      btn.addEventListener("click", () => {
        if (!unlocked) return;
        this.selectedPhaseIndex = idx;
        this.renderLevelSelect();
      });
      phaseRow.appendChild(btn);
    });
    container.appendChild(phaseRow);
  }

  bindEvents() {
    document.getElementById("btn-start").addEventListener("click", () => {
      this.handlers.onStart(this.selectedPhaseIndex);
    });
    document.getElementById("btn-instructions").addEventListener("click", () => {
      this.screenStart.classList.add("hidden");
      this.screenInstructions.classList.remove("hidden");
    });
    document.getElementById("btn-instructions-back").addEventListener("click", () => {
      this.screenInstructions.classList.add("hidden");
      this.screenStart.classList.remove("hidden");
    });
    document.getElementById("btn-achievements").addEventListener("click", () => {
      this.renderAchievements();
      this.screenStart.classList.add("hidden");
      this.screenAchievements.classList.remove("hidden");
    });
    document.getElementById("btn-achievements-back").addEventListener("click", () => {
      this.screenAchievements.classList.add("hidden");
      this.screenStart.classList.remove("hidden");
    });
    document.getElementById("btn-settings").addEventListener("click", () => {
      this.screenStart.classList.add("hidden");
      this.screenSettings.classList.remove("hidden");
    });
    document.getElementById("btn-settings-back").addEventListener("click", () => {
      this.screenSettings.classList.add("hidden");
      this.screenStart.classList.remove("hidden");
    });
    document.getElementById("btn-reset-progress").addEventListener("click", () => {
      this.resetProgress();
      this.screenSettings.classList.add("hidden");
      this.screenStart.classList.remove("hidden");
    });
    document.getElementById("setting-sound").addEventListener("change", (e) => {
      const muted = this.handlers.onToggleMute();
      this.btnMute.textContent = muted ? "🔇" : "🔊";
      e.target.checked = !muted;
    });
    document.getElementById("setting-music").addEventListener("change", (e) => {
      this.handlers.onToggleMusic(e.target.checked);
    });
    document.getElementById("setting-volume").addEventListener("input", (e) => {
      this.handlers.onVolumeChange(Number(e.target.value) / 100);
    });
    document.getElementById("setting-tutorial").addEventListener("change", (e) => {
      this.showTutorialHints = e.target.checked;
      if (!this.showTutorialHints) {
        this.tutorialBanner.classList.add("hidden");
      }
    });
    document.getElementById("setting-timed").addEventListener("change", (e) => {
      this.timedMode = e.target.checked;
    });
    document.getElementById("btn-pause").addEventListener("click", () => {
      this.handlers.onPause();
    });
    document.getElementById("btn-resume").addEventListener("click", () => {
      this.handlers.onResume();
    });
    document.getElementById("btn-restart-pause").addEventListener("click", () => {
      this.handlers.onStart(this.selectedPhaseIndex);
    });
    document.getElementById("btn-replay-tutorial").addEventListener("click", () => {
      this.showTutorialHints = true;
      document.getElementById("setting-tutorial").checked = true;
      this.selectedLevelId = 1;
      this.selectedPhaseIndex = 0;
      this.renderLevelSelect();
      this.handlers.onStart(0);
    });
    document.getElementById("btn-menu-pause").addEventListener("click", () => {
      this.handlers.onMenu();
    });
    document.getElementById("btn-retry").addEventListener("click", () => {
      this.handlers.onStart(this.selectedPhaseIndex);
    });
    document.getElementById("btn-menu-end").addEventListener("click", () => {
      this.handlers.onMenu();
    });
    this.btnNextLevel.addEventListener("click", () => {
      if (this.selectedPhaseIndex + 1 < this.phases.length) {
        this.selectedPhaseIndex += 1;
        this.selectedLevelId = this.phases[this.selectedPhaseIndex].levelId;
        this.renderLevelSelect();
        this.handlers.onStart(this.selectedPhaseIndex);
      } else {
        this.showStart();
      }
    });
    this.btnMute.addEventListener("click", () => {
      const muted = this.handlers.onToggleMute();
      this.btnMute.textContent = muted ? "🔇" : "🔊";
    });
  }

  showStart() {
    this.hud.classList.add("hidden");
    this.tutorialBanner.classList.add("hidden");
    this.screenPause.classList.add("hidden");
    this.screenEnd.classList.add("hidden");
    this.screenStart.classList.remove("hidden");
  }

  showPlaying(phase) {
    this.hudLevel.textContent = `${phase.levelId}-${phase.phaseNum}`;
    this.hudLevelName.textContent = phase.levelName;
    this.screenStart.classList.add("hidden");
    this.screenPause.classList.add("hidden");
    this.screenEnd.classList.add("hidden");
    this.hud.classList.remove("hidden");
  }

  showPause() {
    this.screenPause.classList.remove("hidden");
  }

  hidePause() {
    this.screenPause.classList.add("hidden");
  }

  showEnd({ won, timedOut = false, score, resonated, totalNodes, stars = 0, avgStability = 0, perfectPlucks = 0 }) {
    if (won) {
      const currentPhase = this.phases[this.selectedPhaseIndex];
      this.completedPhases.add(currentPhase.id);
      this.bestScores[currentPhase.id] = Math.max(this.bestScores[currentPhase.id] || 0, score);
      if (currentPhase.id >= this.unlockedPhase && this.unlockedPhase < this.phases.length) {
        this.unlockedPhase = currentPhase.id + 1;
      }
      this.saveProgress();
      this.renderLevelSelect();
    }
    this.tutorialBanner.classList.add("hidden");
    this.screenEnd.classList.remove("hidden");
    this.endTitle.textContent = won ? "Harmonic Complete" : timedOut ? "Time's Up!" : "Gondola Capsized";
    this.endStars.textContent = won ? "★".repeat(stars) + "☆".repeat(3 - stars) : "";

    let achievement = "";
    if (won) {
      if (this.completedPhases.size >= 1) {
        this.earnedAchievements.add("first_harmony");
        achievement = "BADGE: FIRST HARMONY";
      }
      if (avgStability >= 90) {
        this.earnedAchievements.add("steady_hand");
        achievement = "BADGE: STEADY HAND (90%+ STABILITY)";
      }
      if (perfectPlucks >= totalNodes) {
        this.earnedAchievements.add("perfect_pitch");
        achievement = "BADGE: PERFECT PITCH";
      }
      if ([1, 2, 3, 4, 5, 6].every((id) => this.completedPhases.has(id))) {
        this.earnedAchievements.add("canal_master");
        achievement = "BADGE: CANAL MASTER";
      }
      if (this.completedPhases.size >= this.phases.length) {
        this.earnedAchievements.add("grand_virtuoso");
        achievement = "BADGE: GRAND VIRTUOSO";
      }
      this.saveProgress();
    }
    this.endAchievement.textContent = achievement;
    this.endAchievement.classList.toggle("hidden", !achievement);

    this.endSubtitle.textContent = won
      ? `Average Stability: ${avgStability}% — Docked in harmony!`
      : timedOut
        ? "The countdown ran out before docking. Try again!"
        : "The gondola tilted too far off balance. Try again!";
    this.endScore.textContent = score;
    this.endNodes.textContent = `${resonated} / ${totalNodes}`;
    this.btnNextLevel.classList.toggle("hidden", !won);
  }

  updateHud({ score, tilt, balancePct, resonated, totalNodes, targetProgress, timeLeft }) {
    this.hudScore.textContent = score;
    if (timeLeft !== null && timeLeft !== undefined) {
      this.hudTimerWrap.classList.remove("hidden");
      this.hudTimer.textContent = `${timeLeft.toFixed(1)}s`;
    } else {
      this.hudTimerWrap.classList.add("hidden");
    }
    this.hudBalancePct.textContent = `BALANCE: ${balancePct}%`;
    this.hudNodes.textContent = `Nodes: ${resonated}/${totalNodes} • ${targetProgress}%`;
    const pct = Math.max(4, Math.min(96, 50 + tilt * 46));
    this.hudNeedle.style.left = `${pct}%`;
  }

  updateTutorial(info) {
    if (!info || !this.showTutorialHints) {
      this.tutorialBanner.classList.add("hidden");
      return;
    }
    this.tutorialBanner.classList.remove("hidden");
    this.tutorialStep.textContent = info.step;
    this.tutorialText.textContent = info.text;
  }
}
