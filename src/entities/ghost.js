import { CELL, MAZE_COLS, MAZE_ROWS, MAZE_OFFSET_Y, MAX_SPEED, TUNNEL_ROW, DOOR_X, DIR, GHOST_MODE } from '../constants.js';
import { MAZE_DATA } from '../maze.js';
import { getLevel } from '../levels.js';
import { gameState } from '../systems/gameState.js';
import { drawGhost, drawGhostEyes, drawFrightenedGhost } from '../sprites.js';

const DOOR_TILE = 5;
const HOUSE_SPEED = 0.4; // fractions of MAX_SPEED
const EYES_SPEED = 1.6;
const FEET_FRAME_DURATION = 8 / 60;
const FLASH_FRAME_MS = (14 / 60) * 1000;

const centerOf = (tile) => tile * CELL + CELL / 2;
const OUTSIDE_Y = centerOf(11); // corridor just above the door
const HOUSE_Y = centerOf(14);

export function isGhostPassable(row, col) {
  if (row < 0 || row >= MAZE_ROWS) return false;
  if (col < 0 || col >= MAZE_COLS) return row === TUNNEL_ROW;
  const t = MAZE_DATA[row][col];
  return t !== 1; // everything except walls
}

export function getAvailableDirections(row, col, currentDir) {
  const reverse = { x: -currentDir.x, y: -currentDir.y };
  // Arcade tie-break order. Ghosts never wander in through the house door.
  const dirs = [DIR.UP, DIR.LEFT, DIR.DOWN, DIR.RIGHT];
  return dirs.filter(d => {
    if (d.x === reverse.x && d.y === reverse.y) return false;
    if (MAZE_DATA[row + d.y]?.[col + d.x] === DOOR_TILE) return false;
    return isGhostPassable(row + d.y, col + d.x);
  });
}

const NO_UP_ZONES = [
  { row: 11, col: 12 },
  { row: 11, col: 15 },
  { row: 23, col: 12 },
  { row: 23, col: 15 },
];

export class Ghost {
  constructor(name, color, scatterTarget, startCol, startRow, startDir, inHouse) {
    this.name = name;
    this.color = color;
    this.scatterTarget = scatterTarget;
    this.x = startCol * CELL + CELL / 2;
    this.y = startRow * CELL + CELL / 2;
    this.dir = startDir;
    this.mode = 'scatter';
    this.inHouse = inHouse;
    this.exitingHouse = false;
    this.enteringHouse = false;
    this.hidden = false; // while the points for eating it are shown
    this.chaseTargetFn = null;
    this.animTimer = 0;
    this.frightenedTimer = 0;
    this.eaten = false;
  }

  getTile() {
    return {
      col: Math.floor(this.x / CELL),
      row: Math.floor(this.y / CELL),
    };
  }

  reverseDirection() {
    this.dir = { x: -this.dir.x || 0, y: -this.dir.y || 0 };
  }

  enterFrightened() {
    if (this.eaten || this.mode === GHOST_MODE.EATEN) return;
    if (this.inHouse) return;
    this.mode = GHOST_MODE.FRIGHTENED;
    this.frightenedTimer = 0;
    this.reverseDirection();
  }

  updateFrightenedTimer(dt) {
    if (this.mode !== GHOST_MODE.FRIGHTENED) return;
    this.frightenedTimer += dt * 1000;
  }

  /** Current speed as a fraction of MAX_SPEED */
  getSpeed() {
    if (this.mode === GHOST_MODE.EATEN) return EYES_SPEED;
    if (this.inHouse) return HOUSE_SPEED;

    const level = getLevel(gameState.level);
    const { row, col } = this.getTile();
    if (row === TUNNEL_ROW && (col <= 5 || col >= 22)) return level.tunnel;
    if (this.mode === GHOST_MODE.FRIGHTENED) return level.ghostFright;
    if (this.name === 'blinky') {
      // "Cruise Elroy": Blinky speeds up as the dots run out
      if (gameState.dotsRemaining <= level.elroyDots / 2) return level.elroy[1];
      if (gameState.dotsRemaining <= level.elroyDots) return level.elroy[0];
    }
    return level.ghost;
  }

  update(dt, pacman, blinky) {
    this.animTimer += dt;
    const step = this.getSpeed() * MAX_SPEED * dt;

    if (this.enteringHouse) this._enterHouse(step);
    else if (this.exitingHouse) this._exitHouse(step);
    else if (this.inHouse) this._bob(step);
    else this._walk(step, pacman, blinky);
  }

  _bob(step) {
    if (this.dir.y === 0) this.dir = DIR.UP;
    this.y += this.dir.y * step;
    const range = CELL / 2;
    if (this.y <= HOUSE_Y - range) this.dir = DIR.DOWN;
    if (this.y >= HOUSE_Y + range) this.dir = DIR.UP;
    this.y = Math.max(HOUSE_Y - range, Math.min(HOUSE_Y + range, this.y));
  }

  _exitHouse(step) {
    const toDoor = DOOR_X - this.x;
    if (toDoor !== 0) {
      this.dir = toDoor > 0 ? DIR.RIGHT : DIR.LEFT;
      this.x = Math.abs(toDoor) <= step ? DOOR_X : this.x + Math.sign(toDoor) * step;
      return;
    }
    this.dir = DIR.UP;
    this.y -= step;
    if (this.y <= OUTSIDE_Y) {
      this.y = OUTSIDE_Y;
      this.inHouse = false;
      this.exitingHouse = false;
      this.dir = DIR.LEFT;
    }
  }

  /** Eyes drop in through the door, then the ghost revives and heads back out. */
  _enterHouse(step) {
    this.dir = DIR.DOWN;
    this.y += step;
    if (this.y >= HOUSE_Y) {
      this.y = HOUSE_Y;
      this.enteringHouse = false;
      this.eaten = false;
      this.mode = GHOST_MODE.SCATTER; // ghostManager syncs this once it is outside
      this.inHouse = true;
      this.exitingHouse = true;
    }
  }

  /** Move through the maze, choosing a new direction at each tile centre. */
  _walk(step, pacman, blinky) {
    while (step > 0) {
      const { row, col } = this.getTile();
      let toCenter = (centerOf(col) - this.x) * this.dir.x + (centerOf(row) - this.y) * this.dir.y;
      const reachesThisTile = toCenter > 1e-6;
      if (!reachesThisTile) toCenter += CELL;
      const move = Math.min(step, toCenter);

      if (this.mode === GHOST_MODE.EATEN && Math.abs(this.y - OUTSIDE_Y) < 1e-6) {
        const toDoor = (DOOR_X - this.x) * this.dir.x;
        if (toDoor >= 0 && toDoor <= move) {
          this.x = DOOR_X;
          this.y = OUTSIDE_Y;
          this.enteringHouse = true;
          return;
        }
      }

      this.x += this.dir.x * move;
      this.y += this.dir.y * move;
      step -= move;

      if (move === toCenter) {
        const nextCol = reachesThisTile ? col : col + this.dir.x;
        const nextRow = reachesThisTile ? row : row + this.dir.y;
        this.x = centerOf(nextCol); // cancel rounding drift
        this.y = centerOf(nextRow);
        this.pickDirection(nextRow, nextCol, pacman, blinky);
      }

      // Tunnel wrap, one tile beyond each edge so it slides fully out of view
      if (this.x < -CELL) this.x += (MAZE_COLS + 2) * CELL;
      else if (this.x > (MAZE_COLS + 1) * CELL) this.x -= (MAZE_COLS + 2) * CELL;
    }
  }

  pickDirection(row, col, pacman, blinky) {
    let available = getAvailableDirections(row, col, this.dir);
    if (available.length === 0) return;

    // Frightened mode: random direction
    if (this.mode === GHOST_MODE.FRIGHTENED) {
      this.dir = available[Math.floor(Math.random() * available.length)];
      return;
    }

    // Eaten mode: target above gate
    if (this.mode === GHOST_MODE.EATEN) {
      const target = { col: 13, row: 11 };
      let bestDir = available[0];
      let bestDist = Infinity;
      for (const d of available) {
        const nc = col + d.x;
        const nr = row + d.y;
        const dist = Math.sqrt((nc - target.col) ** 2 + (nr - target.row) ** 2);
        if (dist < bestDist) {
          bestDist = dist;
          bestDir = d;
        }
      }
      this.dir = bestDir;
      return;
    }

    // No-up zones
    if (this.mode === 'scatter' || this.mode === 'chase') {
      const isNoUp = NO_UP_ZONES.some(z => z.row === row && z.col === col);
      if (isNoUp) {
        const filtered = available.filter(d => !(d.x === DIR.UP.x && d.y === DIR.UP.y));
        if (filtered.length > 0) available = filtered;
      }
    }

    // Determine target
    let target;
    if (this.mode === 'scatter') {
      target = this.scatterTarget;
    } else if (this.mode === 'chase' && this.chaseTargetFn) {
      target = this.chaseTargetFn(pacman, blinky);
    } else {
      target = this.scatterTarget;
    }

    // Pick direction minimizing Euclidean distance to target
    let bestDir = available[0];
    let bestDist = Infinity;
    for (const d of available) {
      const nc = col + d.x;
      const nr = row + d.y;
      const dist = Math.sqrt((nc - target.col) ** 2 + (nr - target.row) ** 2);
      if (dist < bestDist) {
        bestDist = dist;
        bestDir = d;
      }
    }
    this.dir = bestDir;
  }

  draw(ctx) {
    if (this.hidden) return;
    const y = this.y + MAZE_OFFSET_Y;
    const feet = Math.floor(this.animTimer / FEET_FRAME_DURATION) % 2;

    if (this.mode === GHOST_MODE.EATEN) {
      drawGhostEyes(ctx, this.x, y, this.dir);
    } else if (this.mode === GHOST_MODE.FRIGHTENED) {
      const flashTime = this.frightenedTimer - getLevel(gameState.level).frightFlashStart;
      const white = flashTime >= 0 && Math.floor(flashTime / FLASH_FRAME_MS) % 2 === 0;
      drawFrightenedGhost(ctx, this.x, y, white, feet);
    } else {
      drawGhost(ctx, this.x, y, this.color, this.dir, feet);
    }
  }
}
