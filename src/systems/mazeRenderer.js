import { CELL, PX, MAZE_COLS, MAZE_ROWS, TUNNEL_ROW, MAZE_OFFSET_Y, COLORS } from "../constants.js";
import { MAZE_DATA } from "../maze.js";
import { drawPellet } from "../sprites.js";

const PELLET_BLINK_MS = (10 / 60) * 1000;
const HOUSE = { top: 12, bottom: 16, left: 10, right: 17 };

/**
 * Returns true if the tile at (row, col) is a wall (type 1).
 * Out-of-bounds cells on left/right are treated as non-wall (for tunnel openings).
 * Out-of-bounds cells on top/bottom are treated as wall (border continuity).
 */
export function isWall(row, col) {
  if (row < 0 || row >= MAZE_ROWS) return true;
  if (col < 0 || col >= MAZE_COLS) return false;
  return MAZE_DATA[row][col] === 1;
}

function isHouse(row, col) {
  return row >= HOUSE.top && row <= HOUSE.bottom && col >= HOUSE.left && col <= HOUSE.right;
}

/** Open floor Pac-Man can reach, i.e. not the dead space beside the tunnels. */
function isCorridor(row, col) {
  if (row < 0 || row >= MAZE_ROWS || isWall(row, col) || isHouse(row, col)) return false;
  if (col < 0 || col >= MAZE_COLS) return row === TUNNEL_ROW;
  const besideTunnel = (row >= 10 && row <= 12) || (row >= 16 && row <= 18);
  return !(besideTunnel && (col < 5 || col > 22));
}

export class MazeRenderer {
  constructor() {
    this.dots = new Set();
    this._initDots();
    this._wallPath = null; // built on first draw
  }

  _initDots() {
    for (let row = 0; row < MAZE_ROWS; row++) {
      for (let col = 0; col < MAZE_COLS; col++) {
        const t = MAZE_DATA[row][col];
        if (t === 2 || t === 3) this.dots.add(`${row},${col}`);
      }
    }
  }

  eatDot(row, col) {
    this.dots.delete(`${row},${col}`);
  }

  /** True if any of the four tiles meeting at a grid corner is open corridor. */
  _cornerOpen(row, col) {
    for (const r of [row - 1, row]) {
      for (const c of [col - 1, col]) {
        if (isCorridor(r, c)) return true;
      }
    }
    return false;
  }

  /**
   * The arcade draws thin lines through the middle of wall tiles, with quarter-circle
   * turns. For each wall tile, which of its corners touch a corridor decides the shape.
   */
  _buildWallPath() {
    const path = new Path2D();
    const HALF = CELL / 2;

    for (let row = 0; row < MAZE_ROWS; row++) {
      for (let col = 0; col < MAZE_COLS; col++) {
        if (!isWall(row, col) || isHouse(row, col)) continue;
        const x = col * CELL;
        const y = row * CELL;
        const tl = this._cornerOpen(row, col);
        const tr = this._cornerOpen(row, col + 1);
        const bl = this._cornerOpen(row + 1, col);
        const br = this._cornerOpen(row + 1, col + 1);

        // A corner that differs from both its neighbours gets an arc around it
        const arc = (cx, cy, quarter) => {
          const start = (quarter * Math.PI) / 2;
          path.moveTo(cx + HALF * Math.cos(start), cy + HALF * Math.sin(start));
          path.arc(cx, cy, HALF, start, start + Math.PI / 2);
        };
        if (tl !== tr && tl !== bl) arc(x, y, 0);
        if (tr !== tl && tr !== br) arc(x + CELL, y, 1);
        if (br !== tr && br !== bl) arc(x + CELL, y + CELL, 2);
        if (bl !== tl && bl !== br) arc(x, y + CELL, 3);

        if (tl === tr && bl === br && tl !== bl) {
          path.moveTo(x, y + HALF);
          path.lineTo(x + CELL, y + HALF);
        } else if (tl === bl && tr === br && tl !== tr) {
          path.moveTo(x + HALF, y);
          path.lineTo(x + HALF, y + CELL);
        }
      }
    }

    // Second, outer line around the edge of the maze: upper then lower half
    const e = PX / 2;
    const right = MAZE_COLS * CELL;
    const bottom = MAZE_ROWS * CELL;
    const at = (tiles, inset) => tiles * CELL + inset * e;
    const outline = (points) => {
      path.moveTo(...points[0]);
      for (let i = 1; i < points.length - 1; i++) path.arcTo(...points[i], ...points[i + 1], HALF);
      path.lineTo(...points[points.length - 1]);
    };
    outline([
      [0, at(13, 1)], [at(5, 1), at(13, 1)], [at(5, 1), at(10, -1)], [e, at(10, -1)], [e, e],
      [right - e, e], [right - e, at(10, -1)], [at(23, -1), at(10, -1)], [at(23, -1), at(13, 1)], [right, at(13, 1)],
    ]);
    outline([
      [0, at(16, -1)], [at(5, 1), at(16, -1)], [at(5, 1), at(19, 1)], [e, at(19, 1)], [e, bottom - e],
      [right - e, bottom - e], [right - e, at(19, 1)], [at(23, -1), at(19, 1)], [at(23, -1), at(16, -1)], [right, at(16, -1)],
    ]);

    // Ghost house: square-cornered double line with a gap for the door
    const { top, left } = HOUSE;
    const houseRight = HOUSE.right + 1;
    const houseBottom = HOUSE.bottom + 1;
    path.moveTo(at(13, -1), at(top + 1, -1));
    path.lineTo(at(left + 1, -1), at(top + 1, -1));
    path.lineTo(at(left + 1, -1), at(houseBottom - 1, 1));
    path.lineTo(at(houseRight - 1, 1), at(houseBottom - 1, 1));
    path.lineTo(at(houseRight - 1, 1), at(top + 1, -1));
    path.lineTo(at(15, 1), at(top + 1, -1));
    path.lineTo(at(15, 1), top * CELL + HALF);
    path.lineTo(houseRight * CELL - HALF, top * CELL + HALF);
    path.lineTo(houseRight * CELL - HALF, houseBottom * CELL - HALF);
    path.lineTo(left * CELL + HALF, houseBottom * CELL - HALF);
    path.lineTo(left * CELL + HALF, top * CELL + HALF);
    path.lineTo(at(13, -1), top * CELL + HALF);
    path.closePath();

    return path;
  }

  /** `flash` is for the level-complete animation: white walls, no door. */
  draw(ctx, timestamp, { flash = false, showDoor = true } = {}) {
    this._wallPath ??= this._buildWallPath();
    ctx.save();
    ctx.translate(0, MAZE_OFFSET_Y);
    ctx.strokeStyle = flash ? COLORS.WALL_FLASH : COLORS.WALL;
    ctx.lineWidth = PX;
    ctx.stroke(this._wallPath);
    if (showDoor) {
      ctx.fillStyle = COLORS.DOOR;
      ctx.fillRect(13 * CELL, HOUSE.top * CELL + 5 * PX, 2 * CELL, 2 * PX);
    }
    ctx.restore();

    const pelletsLit = Math.floor(timestamp / PELLET_BLINK_MS) % 2 === 0;
    for (const key of this.dots) {
      const [row, col] = key.split(",").map(Number);
      const x = col * CELL + CELL / 2;
      const y = row * CELL + MAZE_OFFSET_Y + CELL / 2;
      if (MAZE_DATA[row][col] === 2) {
        ctx.fillStyle = COLORS.DOT;
        ctx.fillRect(x - PX, y - PX, PX * 2, PX * 2);
      } else if (pelletsLit) {
        drawPellet(ctx, x, y);
      }
    }
  }
}
