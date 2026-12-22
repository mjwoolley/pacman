import { CELL, MAZE_COLS, MAZE_ROWS, MAZE_OFFSET_Y, PACMAN_START, MAX_SPEED, TUNNEL_ROW, DIR } from "../constants.js";
import { MAZE_DATA } from "../maze.js";
import { getLevel } from "../levels.js";
import { gameState } from "../systems/gameState.js";
import { drawPacman, drawPacmanDeath, DEATH_FRAMES } from "../sprites.js";

const MOUTH_CYCLE = [0, 1, 2, 1]; // closed, half, open, half
const MOUTH_FRAME_DURATION = 2 / 60;
const DEATH_DURATION = 1.5; // seconds, matches the death sound

function isPassable(row, col) {
  if (row < 0 || row >= MAZE_ROWS) return false;
  if (col < 0 || col >= MAZE_COLS) return row === TUNNEL_ROW;
  const t = MAZE_DATA[row][col];
  return t === 0 || t === 2 || t === 3 || t === 6;
}

const centerOf = (tile) => tile * CELL + CELL / 2;

export class Pacman {
  constructor() {
    this.resetPosition();
  }

  setDirection(dir) {
    this.nextDir = dir;
  }

  startDeath() {
    this._dying = true;
    this.deathTimer = 0;
    this.dir = DIR.NONE;
    this.nextDir = DIR.NONE;
  }

  isDying() {
    return this._dying;
  }

  isDeathComplete() {
    return this._dying && this.deathTimer >= DEATH_DURATION;
  }

  resetPosition() {
    this.x = centerOf(PACMAN_START.col);
    this.y = centerOf(PACMAN_START.row);
    this.dir = DIR.NONE;
    this.nextDir = DIR.NONE;
    this.facing = DIR.LEFT; // last direction moved; kept while stopped at a wall
    this.eatPause = 0; // seconds left standing still after eating a dot
    this.animTimer = 0;
    this._dying = false;
    this.deathTimer = 0;
  }

  getTile() {
    return {
      col: Math.floor(this.x / CELL),
      row: Math.floor(this.y / CELL),
    };
  }

  update(dt) {
    if (this._dying) {
      this.deathTimer += dt;
      return;
    }

    const paused = Math.min(this.eatPause, dt);
    this.eatPause -= paused;
    dt -= paused;

    if (this.nextDir !== DIR.NONE) {
      const { row, col } = this.getTile();
      if (isPassable(row + this.nextDir.y, col + this.nextDir.x)) {
        this.dir = this.nextDir;
        this.nextDir = DIR.NONE;
      }
    }
    if (this.dir === DIR.NONE) return;

    this.facing = this.dir;
    this.animTimer += dt;
    const level = getLevel(gameState.level);
    const speed = gameState.powerPelletActive ? level.pacmanFright : level.pacman;
    this._move(speed * MAX_SPEED * dt);
  }

  _move(step) {
    const { row, col } = this.getTile();
    const centerX = centerOf(col);
    const centerY = centerOf(row);
    const wallAhead = !isPassable(row + this.dir.y, col + this.dir.x);

    this.x += this.dir.x * step;
    this.y += this.dir.y * step;

    // Cutting corners: slide diagonally onto the new corridor's centre line, which
    // is what lets Pac-Man out-turn the ghosts
    if (this.dir.x !== 0) this.y += Math.max(-step, Math.min(step, centerY - this.y));
    else this.x += Math.max(-step, Math.min(step, centerX - this.x));

    const pastCenter = (this.x - centerX) * this.dir.x + (this.y - centerY) * this.dir.y;
    if (wallAhead && pastCenter >= 0) {
      this.x = centerX;
      this.y = centerY;
      this.dir = DIR.NONE;
    }

    // Tunnel wrap, one tile beyond each edge so he slides fully out of view
    if (this.x < -CELL) this.x += (MAZE_COLS + 2) * CELL;
    else if (this.x > (MAZE_COLS + 1) * CELL) this.x -= (MAZE_COLS + 2) * CELL;
  }

  draw(ctx) {
    const y = this.y + MAZE_OFFSET_Y;
    if (this._dying) {
      const frame = Math.floor((this.deathTimer / DEATH_DURATION) * (DEATH_FRAMES + 1));
      if (frame < DEATH_FRAMES) drawPacmanDeath(ctx, this.x, y, frame);
      return;
    }
    const step = Math.floor(this.animTimer / MOUTH_FRAME_DURATION) % MOUTH_CYCLE.length;
    drawPacman(ctx, this.x, y, this.facing, MOUTH_CYCLE[step]);
  }
}
