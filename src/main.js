import { CANVAS_WIDTH, CANVAS_HEIGHT, CANVAS_COLS, CANVAS_ROWS, TILE_SIZE, SCALE, COLORS, DIR, STATE } from './constants.js';
import { MazeRenderer } from './systems/mazeRenderer.js';
import { DotManager } from './systems/dotManager.js';
import { gameState } from './systems/gameState.js';
import { Pacman } from './entities/pacman.js';
import { InputHandler } from './systems/input.js';
import { GhostManager } from './systems/ghostManager.js';
import { checkPacmanGhostCollision } from './systems/collisionManager.js';
import { Fruit } from './entities/fruit.js';
import { HUD } from './systems/hud.js';
import { ScreenManager } from './systems/screenManager.js';
import { soundManager, sirenFor } from './systems/soundManager.js';
import { fitBoard } from './viewport.js';

const HIT_FREEZE = 1; // seconds between being caught and the death animation
const CLEAR_HOLD = 2; // seconds the finished maze is shown before it flashes
const CLEAR_FLASH = 0.2; // seconds per blue or white flash
const CLEAR_FLASHES = 8;

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

function resize() {
  const { cssWidth, cssHeight, multiple } = fitBoard(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;
  canvas.width = CANVAS_COLS * TILE_SIZE * multiple;
  canvas.height = CANVAS_ROWS * TILE_SIZE * multiple;
  // Resizing a canvas resets its state
  ctx.setTransform(multiple / SCALE, 0, 0, multiple / SCALE, 0, 0);
  ctx.imageSmoothingEnabled = false;
}
window.addEventListener('resize', resize);
resize();

const pacman = new Pacman();
new InputHandler(pacman);
const hud = new HUD();
const screenManager = new ScreenManager();
let mazeRenderer;
let dotManager;
let ghostManager;
let fruit;

function setupMaze() {
  mazeRenderer = new MazeRenderer();
  dotManager = new DotManager();
  ghostManager = new GhostManager();
  fruit = new Fruit();
  dotManager.onEatDot = (row, col) => mazeRenderer.eatDot(row, col);
  dotManager.onPowerPellet = () => ghostManager.triggerFrightened();
  pacman.resetPosition();
  screenManager.reset();
}
setupMaze();

let lastTime = 0;
let freezeTimer = 0;
let started = false; // browsers only allow sound after a key press, so wait for one
let playingIntro = false;

function startGame() {
  started = true;
  playingIntro = true;
  screenManager.reset();
  soundManager.stopAll();
  soundManager.playIntro();
}

function currentAmbience() {
  if (gameState.currentState !== STATE.PLAYING || ghostManager.freezeTimer > 0) return null;
  if (ghostManager.hasEyes()) return 'eyes';
  if (ghostManager.frightenedActive) return 'frightened';
  return sirenFor(244 - gameState.dotsRemaining);
}

function updatePlaying(dt) {
  if (ghostManager.updateFreeze(dt)) return;

  pacman.update(dt);
  dotManager.checkCollection(pacman);
  if (gameState.won) {
    gameState.currentState = STATE.WIN;
    soundManager.stopAll();
    screenManager.reset();
    return;
  }

  ghostManager.update(dt, pacman);
  if (ghostManager.freezeTimer > 0) return; // just ate a ghost
  fruit.update(dt);
  fruit.checkCollection(pacman);

  if (checkPacmanGhostCollision(pacman, ghostManager.ghosts).died) {
    gameState.currentState = STATE.DYING;
    freezeTimer = HIT_FREEZE;
  }
}

function updateDying(dt) {
  if (freezeTimer > 0) {
    freezeTimer -= dt;
    if (freezeTimer <= 0) {
      pacman.startDeath();
      soundManager.playDeath();
    }
    return;
  }

  pacman.update(dt);
  if (!pacman.isDeathComplete()) return;
  gameState.loseLife();
  screenManager.reset();
  if (gameState.isGameOver()) {
    gameState.currentState = STATE.GAME_OVER;
  } else {
    pacman.resetPosition();
    ghostManager.resetPositions();
    fruit.active = false;
    gameState.currentState = STATE.READY;
  }
}

function update(dt) {
  switch (gameState.currentState) {
    case STATE.READY:
      if (!started) break;
      screenManager.updateTimer(dt);
      if (screenManager.isReadyComplete(playingIntro)) {
        playingIntro = false;
        gameState.currentState = STATE.PLAYING;
        // Pac-Man sets off to the left unless told otherwise
        if (pacman.nextDir === DIR.NONE) pacman.setDirection(DIR.LEFT);
      }
      break;
    case STATE.PLAYING:
      updatePlaying(dt);
      break;
    case STATE.DYING:
      updateDying(dt);
      break;
    case STATE.GAME_OVER:
      screenManager.updateTimer(dt);
      break;
    case STATE.WIN:
      screenManager.updateTimer(dt);
      if (screenManager.timer >= CLEAR_HOLD + CLEAR_FLASHES * CLEAR_FLASH) {
        gameState.nextLevel();
        setupMaze();
      }
      break;
  }
}

function draw(timestamp) {
  const state = gameState.currentState;
  ctx.fillStyle = COLORS.BACKGROUND;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const flashTime = state === STATE.WIN ? screenManager.timer - CLEAR_HOLD : -1;
  mazeRenderer.draw(ctx, timestamp, {
    flash: flashTime >= 0 && Math.floor(flashTime / CLEAR_FLASH) % 2 === 0,
    showDoor: state !== STATE.WIN,
  });
  hud.draw(ctx, timestamp);

  if (state === STATE.GAME_OVER) {
    screenManager.drawGameOver(ctx);
    return;
  }

  if (state !== STATE.WIN) fruit.draw(ctx);
  if (ghostManager.freezeTimer <= 0) pacman.draw(ctx);
  const ghostsVisible = state === STATE.DYING ? freezeTimer > 0 : flashTime < 0;
  if (ghostsVisible) ghostManager.draw(ctx);
  if (state === STATE.READY) {
    if (started) screenManager.drawReady(ctx);
    else screenManager.drawStart(ctx);
  }
}

function gameLoop(timestamp) {
  const dt = lastTime ? Math.min((timestamp - lastTime) / 1000, 0.05) : 0;
  lastTime = timestamp;
  update(dt);
  soundManager.setAmbience(currentAmbience());
  draw(timestamp);
  requestAnimationFrame(gameLoop);
}

document.addEventListener('keydown', () => {
  soundManager.init();
  if (!started) {
    startGame();
  } else if (gameState.currentState === STATE.GAME_OVER && screenManager.isGameOverPromptVisible()) {
    gameState.reset();
    setupMaze();
    startGame();
  }
});

// The game loop stops in a hidden tab; stop the sound loops with it
document.addEventListener('visibilitychange', () => {
  if (document.hidden) soundManager.suspend();
  else soundManager.resume();
});

requestAnimationFrame(gameLoop);
