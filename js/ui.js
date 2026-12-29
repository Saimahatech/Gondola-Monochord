export class UIManager {
  constructor(levels, handlers) {
    this.levels = levels;
    this.handlers = handlers;
    this.selectedLevelIndex = 0;

    this.hud = document.getElementById("hud");
    this.hudLevel = document.getElementById("hud-level");
    this.hudLevelName = document.getElementById("hud-level-name");
    this.hudScore = document.getElementById("hud-score");
    this.hudBalancePct = document.getElementById("hud-balance-pct");
    this.hudNodes = document.getElementById("hud-nodes");
    this.hudNeedle = document.getElementById("hud-balance-needle");

    this.tutorialBanner = document.getElementById("tutorial-banner");
    this.tutorialStep = document.getElementById("tutorial-step");
    this.tutorialText = document.getElementById("tutorial-text");

    this.screenStart = document.getElementById("screen-start");
    this.screenInstructions = document.getElementById("screen-instructions");
    this.screenSettings = document.getElementById("screen-settings");
    this.screenPause = document.getElementById("screen-pause");
    this.screenEnd = document.getElementById("screen-end");
    this.showTutorialHints = true;

    this.endTitle = document.getElementById("end-title");
    this.endSubtitle = document.getElementById("end-subtitle");
    this.endScore = document.getElementById("end-score");
    this.endNodes = document.getElementById("end-nodes");
    this.btnNextLevel = document.getElementById("btn-next-level");
    this.btnMute = document.getElementById("btn-mute");

    this.renderLevelSelect();
    this.bindEvents();
  }

  renderLevelSelect() {
    const container = document.getElementById("level-select");
    container.innerHTML = "";
    this.levels.forEach((lvl, idx) => {
      const btn = document.createElement("button");
      btn.className = `level-chip ${idx === this.selectedLevelIndex ? "active" : ""}`;
      btn.textContent = `${lvl.id}. ${lvl.name}`;
      btn.addEventListener("click", () => {
        this.selectedLevelIndex = idx;
        this.renderLevelSelect();
      });
      container.appendChild(btn);
    });
  }

  bindEvents() {
    document.getElementById("btn-start").addEventListener("click", () => {
      this.handlers.onStart(this.selectedLevelIndex);
    });
    document.getElementById("btn-instructions").addEventListener("click", () => {
      this.screenStart.classList.add("hidden");
      this.screenInstructions.classList.remove("hidden");
    });
    document.getElementById("btn-instructions-back").addEventListener("click", () => {
      this.screenInstructions.classList.add("hidden");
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
    document.getElementById("setting-sound").addEventListener("change", (e) => {
      const muted = this.handlers.onToggleMute();
      this.btnMute.textContent = muted ? "🔇" : "🔊";
      e.target.checked = !muted;
    });
    document.getElementById("setting-tutorial").addEventListener("change", (e) => {
      this.showTutorialHints = e.target.checked;
      if (!this.showTutorialHints) {
        this.tutorialBanner.classList.add("hidden");
      }
    });
    document.getElementById("btn-pause").addEventListener("click", () => {
      this.handlers.onPause();
    });
    document.getElementById("btn-resume").addEventListener("click", () => {
      this.handlers.onResume();
    });
    document.getElementById("btn-restart-pause").addEventListener("click", () => {
      this.handlers.onStart(this.selectedLevelIndex);
    });
    document.getElementById("btn-menu-pause").addEventListener("click", () => {
      this.handlers.onMenu();
    });
    document.getElementById("btn-retry").addEventListener("click", () => {
      this.handlers.onStart(this.selectedLevelIndex);
    });
    document.getElementById("btn-menu-end").addEventListener("click", () => {
      this.handlers.onMenu();
    });
    this.btnNextLevel.addEventListener("click", () => {
      this.selectedLevelIndex = (this.selectedLevelIndex + 1) % this.levels.length;
      this.renderLevelSelect();
      this.handlers.onStart(this.selectedLevelIndex);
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

  showPlaying(level) {
    this.hudLevel.textContent = level.id;
    this.hudLevelName.textContent = level.name;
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

  showEnd({ won, score, resonated, totalNodes }) {
    this.tutorialBanner.classList.add("hidden");
    this.screenEnd.classList.remove("hidden");
    this.endTitle.textContent = won ? "Harmonic Complete" : "Gondola Capsized";
    this.endSubtitle.textContent = won
      ? "You balanced the monochord and docked in harmony."
      : "The gondola tilted too far off balance. Try again!";
    this.endScore.textContent = score;
    this.endNodes.textContent = `${resonated} / ${totalNodes}`;
    this.btnNextLevel.classList.toggle("hidden", !won);
  }

  updateHud({ score, tilt, balancePct, resonated, totalNodes, targetProgress }) {
    this.hudScore.textContent = score;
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
