import { sound } from "./assets.js";
import { GameEngine } from "./gameplay.js";
import { LEVEL_GROUPS, PHASES } from "./levels.js";
import { UIManager } from "./ui.js";

const canvas = document.getElementById("game-canvas");

let ui;
const game = new GameEngine(canvas, {
  onHudUpdate: (hudState) => ui.updateHud(hudState),
  onTutorialUpdate: (info) => ui.updateTutorial(info),
  onGameOver: (result) => ui.showEnd(result),
});

ui = new UIManager(PHASES, LEVEL_GROUPS, {
  onStart: (phaseIndex) => {
    const phase = PHASES[phaseIndex];
    sound.startMusic();
    ui.showPlaying(phase);
    game.startLevel(phase, ui.timedMode);
  },
  onPause: () => {
    game.pause();
    ui.showPause();
  },
  onResume: () => {
    ui.hidePause();
    game.resume();
  },
  onMenu: () => {
    game.stop();
    ui.showStart();
  },
  onToggleMute: () => sound.toggleMute(),
  onToggleMusic: (enabled) => sound.setMusicEnabled(enabled),
  onVolumeChange: (val) => sound.setVolume(val),
});

window.addEventListener("keydown", (e) => {
  if (e.code === "ArrowLeft" || e.code === "KeyA") {
    game.setInput("left", true);
  } else if (e.code === "ArrowRight" || e.code === "KeyD") {
    game.setInput("right", true);
  } else if (e.code === "ArrowUp" || e.code === "KeyW") {
    e.preventDefault();
    game.setInput("up", true);
  } else if (e.code === "ArrowDown" || e.code === "KeyS") {
    e.preventDefault();
    game.setInput("down", true);
  } else if (e.code === "Space") {
    e.preventDefault();
    game.pluck();
  } else if (e.code === "KeyP" || e.code === "Escape") {
    if (game.state === "playing") {
      game.pause();
      ui.showPause();
    } else if (game.state === "paused") {
      ui.hidePause();
      game.resume();
    }
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "ArrowLeft" || e.code === "KeyA") {
    game.setInput("left", false);
  } else if (e.code === "ArrowRight" || e.code === "KeyD") {
    game.setInput("right", false);
  } else if (e.code === "ArrowUp" || e.code === "KeyW") {
    game.setInput("up", false);
  } else if (e.code === "ArrowDown" || e.code === "KeyS") {
    game.setInput("down", false);
  }
});

function getCanvasCoords(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * canvas.width,
    y: ((e.clientY - rect.top) / rect.height) * canvas.height,
  };
}

let pointerStartPos = null;

canvas.addEventListener("pointermove", (e) => {
  const pos = getCanvasCoords(e);
  game.setPointer(pos.x, pos.y, true);
});

canvas.addEventListener("pointerleave", () => {
  game.setPointer(0, 0, false, false);
});

canvas.addEventListener("pointerdown", (e) => {
  const pos = getCanvasCoords(e);
  pointerStartPos = pos;
  game.setPointer(pos.x, pos.y, true, true);
});

window.addEventListener("pointerup", (e) => {
  if (!pointerStartPos) return;
  const pos = getCanvasCoords(e);
  const moved = Math.hypot(pos.x - pointerStartPos.x, pos.y - pointerStartPos.y);
  if (moved < 12) {
    game.pluck();
  }
  pointerStartPos = null;
  game.setPointer(pos.x, pos.y, true, false);
});
