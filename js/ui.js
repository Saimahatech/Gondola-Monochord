export class UIManager {
  constructor(levels, handlers) {
    this.levels = levels;
    this.handlers = handlers;
    this.selectedLevelIndex = 0;

    this.hud = document.getElementById("hud");
    this.hudLevel = document.getElementById("hud-level");
    this.hudLevelName = document.getElementById("hud-level-name");
    this.hudScore = document.getElementById("hud-score");
    this.hudCombo = document.getElementById("hud-combo");
    this.hudProgress = document.getElementById("hud-progress");

    this.screenStart = document.getElementById("screen-start");
    this.screenPause = document.getElementById("screen-pause");
    this.screenEnd = document.getElementById("screen-end");

    this.endTitle = document.getElementById("end-title");
    this.endSubtitle = document.getElementById("end-subtitle");
    this.endScore = document.getElementById("end-score");
    this.endCombo = document.getElementById("end-combo");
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

  showEnd({ won, score, bestCombo }) {
    this.screenEnd.classList.remove("hidden");
    this.endTitle.textContent = won ? "Harmonic Complete" : "Dissonance Struck";
    this.endSubtitle.textContent = won
      ? "You glided across the entire monochord in tune."
      : "The gondola lost its resonance. Try again!";
    this.endScore.textContent = score;
    this.endCombo.textContent = `x${bestCombo}`;
    this.btnNextLevel.classList.toggle("hidden", !won);
  }

  updateHud({ score, combo, progress }) {
    this.hudScore.textContent = score;
    this.hudCombo.textContent = `x${combo}`;
    this.hudProgress.style.width = `${progress}%`;
  }
}
