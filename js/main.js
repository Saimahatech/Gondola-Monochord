import { sound } from "./assets.js";
import { GameEngine } from "./gameplay.js";
import { LEVELS } from "./levels.js";
import { UIManager } from "./ui.js";

const canvas = document.getElementById("game-canvas");

let ui;
const game = new GameEngine(canvas, {
  onHudUpdate: (hudState) => ui.updateHud(hudState),
  onGameOver: (result) => ui.showEnd(result),
});

ui = new UIManager(LEVELS, {
  onStart: (levelIndex) => {
    const level = LEVELS[levelIndex];
    ui.showPlaying(level);
    game.startLevel(level);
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
});

// Keyboard & Pointer Controls
window.addEventListener("keydown", (e) => {
  if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
    e.preventDefault();
    game.pluckJump();
  } else if (e.code === "ArrowDown" || e.code === "KeyS") {
    e.preventDefault();
    game.fastDrop();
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

canvas.addEventListener("pointerdown", () => {
  game.pluckJump();
});
