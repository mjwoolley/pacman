import { CELL, COLORS, MAZE_OFFSET_Y, SCORE } from '../constants.js';
import { gameState } from '../systems/gameState.js';
import { soundManager } from '../systems/soundManager.js';
import { getFruit } from '../levels.js';
import { drawFruit, drawPoints } from '../sprites.js';

const FRUIT_COL = 13.5; // straddles columns 13 and 14, below the ghost house
const FRUIT_ROW = 17;
const FRUIT_TIMEOUT = 10; // seconds
const FRUIT_SPAWN_DOTS = [70, 170]; // dots eaten triggers
const MAX_FRUITS = 2;

export class Fruit {
  constructor() {
    this.active = false;
    this.timer = 0;
    this.fruitsSpawned = 0;
    this.nextSpawnIndex = 0;
    this.scorePopup = null;
  }

  get col() { return FRUIT_COL; }
  get row() { return FRUIT_ROW; }

  update(dt) {
    // Check if we should spawn
    const dotsEaten = 244 - gameState.dotsRemaining;
    if (!this.active && this.nextSpawnIndex < MAX_FRUITS &&
        dotsEaten >= FRUIT_SPAWN_DOTS[this.nextSpawnIndex]) {
      this.active = true;
      this.timer = FRUIT_TIMEOUT;
      this.fruitsSpawned++;
      this.nextSpawnIndex++;
    }

    // Countdown active fruit
    if (this.active) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.active = false;
      }
    }

    // Update score popup
    if (this.scorePopup) {
      this.scorePopup.timer -= dt;
      if (this.scorePopup.timer <= 0) {
        this.scorePopup = null;
      }
    }
  }

  checkCollection(pacman) {
    if (!this.active) return false;
    const tile = pacman.getTile();
    if (Math.abs(tile.col - FRUIT_COL) < 1 && tile.row === FRUIT_ROW) {
      this.active = false;
      soundManager.playFruit();
      const points = SCORE[getFruit(gameState.level)];
      gameState.addScore(points);
      this.scorePopup = {
        x: FRUIT_COL * CELL + CELL / 2,
        y: FRUIT_ROW * CELL + MAZE_OFFSET_Y + CELL / 2,
        points,
        timer: 1.0,
      };
      return true;
    }
    return false;
  }

  draw(ctx) {
    if (this.active) {
      const x = FRUIT_COL * CELL + CELL / 2;
      const y = FRUIT_ROW * CELL + MAZE_OFFSET_Y + CELL / 2;
      drawFruit(ctx, x, y, getFruit(gameState.level));
    }
    if (this.scorePopup) {
      const { x, y, points } = this.scorePopup;
      drawPoints(ctx, x, y, points, COLORS.PINKY);
    }
  }

  reset() {
    this.active = false;
    this.timer = 0;
    this.fruitsSpawned = 0;
    this.nextSpawnIndex = 0;
    this.scorePopup = null;
  }
}
