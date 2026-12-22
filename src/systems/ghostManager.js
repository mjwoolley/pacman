import { CELL, COLORS, DIR, GHOST_MODE, MAZE_OFFSET_Y, SCORE } from '../constants.js';
import { Ghost } from '../entities/ghost.js';
import { gameState } from './gameState.js';
import { soundManager } from './soundManager.js';
import { getLevel } from '../levels.js';
import { drawPoints } from '../sprites.js';

const EAT_FREEZE = 1; // seconds the action stops to show the points

// Ghost spawn configurations — single source of truth for constructor and resetPositions
const GHOST_CONFIGS = [
  { name: 'blinky', color: COLORS.BLINKY, scatter: { col: 25, row: 0 }, startCol: 13.5, startRow: 11, startDir: DIR.LEFT, inHouse: false },
  { name: 'pinky',  color: COLORS.PINKY,  scatter: { col: 2, row: 0 },  startCol: 13.5, startRow: 14, startDir: DIR.DOWN, inHouse: true },
  { name: 'inky',   color: COLORS.INKY,   scatter: { col: 27, row: 30 }, startCol: 11.5, startRow: 14, startDir: DIR.UP,   inHouse: true },
  { name: 'clyde',  color: COLORS.CLYDE,  scatter: { col: 0, row: 30 },  startCol: 15.5, startRow: 14, startDir: DIR.UP,   inHouse: true },
];

export class GhostManager {
  constructor() {
    const [blinkyConf, pinkyConf, inkyConf, clydeConf] = GHOST_CONFIGS;
    const blinky = new Ghost(blinkyConf.name, blinkyConf.color, blinkyConf.scatter, blinkyConf.startCol, blinkyConf.startRow, blinkyConf.startDir, blinkyConf.inHouse);
    const pinky = new Ghost(pinkyConf.name, pinkyConf.color, pinkyConf.scatter, pinkyConf.startCol, pinkyConf.startRow, pinkyConf.startDir, pinkyConf.inHouse);
    const inky = new Ghost(inkyConf.name, inkyConf.color, inkyConf.scatter, inkyConf.startCol, inkyConf.startRow, inkyConf.startDir, inkyConf.inHouse);
    const clyde = new Ghost(clydeConf.name, clydeConf.color, clydeConf.scatter, clydeConf.startCol, clydeConf.startRow, clydeConf.startDir, clydeConf.inHouse);

    // Chase target functions
    blinky.chaseTargetFn = (pac) => pac.getTile();

    pinky.chaseTargetFn = (pac) => ({
      col: pac.getTile().col + pac.dir.x * 4,
      row: pac.getTile().row + pac.dir.y * 4,
    });

    inky.chaseTargetFn = (pac, blinkyRef) => {
      const ahead = {
        col: pac.getTile().col + pac.dir.x * 2,
        row: pac.getTile().row + pac.dir.y * 2,
      };
      const bt = blinkyRef.getTile();
      return {
        col: ahead.col + (ahead.col - bt.col),
        row: ahead.row + (ahead.row - bt.row),
      };
    };

    clyde.chaseTargetFn = (pac) => {
      const pt = pac.getTile();
      const ct = clyde.getTile();
      const d = Math.sqrt((pt.col - ct.col) ** 2 + (pt.row - ct.row) ** 2);
      return d > 8 ? pt : { col: 0, row: 30 };
    };

    this.ghosts = [blinky, pinky, inky, clyde];
    this.blinky = blinky;
    this.modeIndex = 0;
    this.modeTimer = 0;
    this.globalMode = 'scatter';
    this.frightenedActive = false;
    this.frightenedTimer = 0;
    this.scorePopups = [];
    this.freezeTimer = 0; // >0 while the game is stopped to show ghost points
  }

  resetPositions() {
    for (let i = 0; i < this.ghosts.length; i++) {
      const ghost = this.ghosts[i];
      const conf = GHOST_CONFIGS[i];
      ghost.x = conf.startCol * CELL + CELL / 2;
      ghost.y = conf.startRow * CELL + CELL / 2;
      ghost.dir = conf.startDir;
      ghost.inHouse = conf.inHouse;
      ghost.exitingHouse = false;
      ghost.enteringHouse = false;
      ghost.hidden = false;
      ghost.mode = this.globalMode;
      ghost.eaten = false;
    }

    // Reset frightened state
    this.frightenedActive = false;
    this.frightenedTimer = 0;
    gameState.powerPelletActive = false;
    this.scorePopups = [];
    this.freezeTimer = 0;
  }

  /** True while any eaten ghost is on its way home */
  hasEyes() {
    return this.ghosts.some((g) => g.mode === GHOST_MODE.EATEN);
  }

  triggerFrightened() {
    gameState.ghostEatCombo = 0;
    if (getLevel(gameState.level).frightDuration === 0) {
      // On the hardest levels ghosts only turn around
      gameState.powerPelletActive = false;
      for (const ghost of this.ghosts) {
        if (!ghost.inHouse && ghost.mode !== GHOST_MODE.EATEN) ghost.reverseDirection();
      }
      return;
    }
    this.frightenedActive = true;
    this.frightenedTimer = 0;
    gameState.powerPelletActive = true;
    for (const ghost of this.ghosts) {
      ghost.enterFrightened();
    }
  }

  checkGhostCollision(pacman) {
    const pacTile = pacman.getTile();
    for (const ghost of this.ghosts) {
      if (ghost.mode === GHOST_MODE.FRIGHTENED) {
        const gt = ghost.getTile();
        if (gt.col === pacTile.col && gt.row === pacTile.row) {
          gameState.ghostEatCombo++;
          const points = SCORE.GHOST_BASE * (2 ** (gameState.ghostEatCombo - 1));
          gameState.addScore(points);
          ghost.mode = GHOST_MODE.EATEN;
          ghost.eaten = true;
          soundManager.playEatGhost();
          this.scorePopups.push({
            x: ghost.x,
            y: ghost.y + MAZE_OFFSET_Y,
            points,
            timer: EAT_FREEZE,
          });
          ghost.hidden = true;
          this.freezeTimer = EAT_FREEZE;
          return; // one at a time; the rest are checked after the freeze
        }
      }
    }
  }

  /** Count down the pause after eating a ghost. Returns true while it lasts. */
  updateFreeze(dt) {
    if (this.freezeTimer <= 0) return false;
    this.freezeTimer -= dt;
    if (this.freezeTimer <= 0) {
      this.scorePopups = [];
      for (const ghost of this.ghosts) ghost.hidden = false;
    }
    return true;
  }

  update(dt, pacman) {
    const level = getLevel(gameState.level);

    // Update frightened timer
    if (this.frightenedActive) {
      this.frightenedTimer += dt * 1000;
      if (this.frightenedTimer >= level.frightDuration) {
        this.frightenedActive = false;
        gameState.powerPelletActive = false;
        for (const ghost of this.ghosts) {
          if (ghost.mode === GHOST_MODE.FRIGHTENED) {
            ghost.mode = this.globalMode;
          }
        }
      }
    }

    // Check ghost collision
    this.checkGhostCollision(pacman);

    // Mode timing (scatter/chase switching); the clock stops while ghosts are frightened
    if (!this.frightenedActive) this.modeTimer += dt * 1000;

    const timing = level.modeTiming[this.modeIndex];
    if (timing && this.modeTimer >= timing.duration && timing.duration !== Infinity) {
      this.modeIndex++;
      this.modeTimer = 0;
      if (this.modeIndex < level.modeTiming.length) {
        this.globalMode = level.modeTiming[this.modeIndex].mode;
      }
      // Reverse direction on ghosts not in house, not frightened, not eaten
      for (const ghost of this.ghosts) {
        if (!ghost.inHouse && !ghost.exitingHouse &&
            ghost.mode !== GHOST_MODE.FRIGHTENED && ghost.mode !== GHOST_MODE.EATEN) {
          ghost.reverseDirection();
        }
      }
    }

    // Ghost house release
    const dotsEaten = 244 - gameState.dotsRemaining;
    for (const ghost of this.ghosts) {
      if (ghost.inHouse && dotsEaten >= level.houseDots[ghost.name]) {
        ghost.exitingHouse = true;
      }
    }

    // Set mode and update
    for (const ghost of this.ghosts) {
      if (!ghost.inHouse && !ghost.exitingHouse &&
          ghost.mode !== GHOST_MODE.FRIGHTENED && ghost.mode !== GHOST_MODE.EATEN) {
        ghost.mode = this.globalMode;
      }
      ghost.updateFrightenedTimer(dt);
      ghost.update(dt, pacman, this.blinky);
    }
  }

  draw(ctx) {
    for (const ghost of this.ghosts) {
      ghost.draw(ctx);
    }

    // Draw score popups
    for (const popup of this.scorePopups) {
      drawPoints(ctx, popup.x, popup.y, popup.points, COLORS.INKY);
    }
  }
}
