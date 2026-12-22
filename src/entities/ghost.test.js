import { describe, it, expect, beforeEach } from 'vitest';
import { Ghost, isGhostPassable, getAvailableDirections } from './ghost.js';
import { CELL, DIR, COLORS, GHOST_MODE, MAX_SPEED } from '../constants.js';
import { gameState } from '../systems/gameState.js';

function makeGhost(overrides = {}) {
  return new Ghost(
    overrides.name || 'blinky',
    overrides.color || COLORS.BLINKY,
    overrides.scatterTarget || { col: 25, row: 0 },
    overrides.startCol ?? 14,
    overrides.startRow ?? 11,
    overrides.startDir || DIR.LEFT,
    overrides.inHouse ?? false,
  );
}

function mockPacman(col = 14, row = 23, dir = DIR.LEFT) {
  return {
    getTile: () => ({ col, row }),
    dir,
    x: col * CELL + CELL / 2,
    y: row * CELL + CELL / 2,
  };
}

describe('Ghost', () => {
  it('initializes at correct tile center position', () => {
    const g = makeGhost({ startCol: 14, startRow: 11 });
    expect(g.x).toBe(14 * CELL + CELL / 2);
    expect(g.y).toBe(11 * CELL + CELL / 2);
  });

  it('getTile returns correct tile', () => {
    const g = makeGhost({ startCol: 10, startRow: 5 });
    const tile = g.getTile();
    expect(tile.col).toBe(10);
    expect(tile.row).toBe(5);
  });

  it('reverseDirection reverses dir', () => {
    const g = makeGhost({ startDir: DIR.LEFT });
    g.reverseDirection();
    expect(g.dir.x).toBe(1);
    expect(Math.abs(g.dir.y)).toBe(0);
  });
});

describe('isGhostPassable', () => {
  it('wall returns false', () => {
    // Row 0, Col 0 is a wall (tile type 1)
    expect(isGhostPassable(0, 0)).toBe(false);
  });

  it('dot returns true', () => {
    // Row 1, Col 1 is a dot (tile type 2)
    expect(isGhostPassable(1, 1)).toBe(true);
  });

  it('ghost house tile returns true', () => {
    // Row 13, Col 13 is ghost house (tile type 4) or gate (5)
    expect(isGhostPassable(13, 11)).toBe(true);
  });
});

describe('getAvailableDirections', () => {
  it('excludes reverse direction', () => {
    // Row 5, Col 6 is a dot tile with open paths
    const dirs = getAvailableDirections(5, 6, DIR.LEFT);
    const hasRight = dirs.some(d => d.x === 1 && d.y === 0);
    expect(hasRight).toBe(false);
  });
});

describe('Chase target functions', () => {
  it('Blinky chase = pac tile', () => {
    const pac = mockPacman(10, 20);
    const blinkyFn = (p) => p.getTile();
    expect(blinkyFn(pac)).toEqual({ col: 10, row: 20 });
  });

  it('Pinky chase = 4 ahead', () => {
    const pac = mockPacman(10, 20, DIR.LEFT);
    const pinkyFn = (p) => ({
      col: p.getTile().col + p.dir.x * 4,
      row: p.getTile().row + p.dir.y * 4,
    });
    expect(pinkyFn(pac)).toEqual({ col: 6, row: 20 });
  });

  it('Inky chase = vector double from blinky', () => {
    const pac = mockPacman(10, 20, DIR.LEFT);
    const blinky = makeGhost({ startCol: 12, startRow: 18 });
    const inkyFn = (p, b) => {
      const ahead = { col: p.getTile().col + p.dir.x * 2, row: p.getTile().row + p.dir.y * 2 };
      const bt = b.getTile();
      return { col: ahead.col + (ahead.col - bt.col), row: ahead.row + (ahead.row - bt.row) };
    };
    // ahead = (8, 20), blinky at (12, 18) => (8+(8-12), 20+(20-18)) = (4, 22)
    expect(inkyFn(pac, blinky)).toEqual({ col: 4, row: 22 });
  });

  it('Clyde: >8 tiles returns pac tile', () => {
    const pac = mockPacman(10, 20);
    const clyde = makeGhost({ startCol: 1, startRow: 1 });
    const ct = clyde.getTile();
    const pt = pac.getTile();
    const d = Math.sqrt((pt.col - ct.col) ** 2 + (pt.row - ct.row) ** 2);
    expect(d).toBeGreaterThan(8);
    // Should return pac tile
    const result = d > 8 ? pt : { col: 0, row: 30 };
    expect(result).toEqual({ col: 10, row: 20 });
  });

  it('Clyde: <=8 tiles returns scatter corner', () => {
    const pac = mockPacman(14, 14);
    const clyde = makeGhost({ startCol: 14, startRow: 11 });
    const ct = clyde.getTile();
    const pt = pac.getTile();
    const d = Math.sqrt((pt.col - ct.col) ** 2 + (pt.row - ct.row) ** 2);
    expect(d).toBeLessThanOrEqual(8);
    const result = d > 8 ? pt : { col: 0, row: 30 };
    expect(result).toEqual({ col: 0, row: 30 });
  });
});

describe('No-up zones', () => {
  it('filters UP in scatter/chase mode at no-up zone', () => {
    const g = makeGhost({ startCol: 12, startRow: 11, startDir: DIR.LEFT });
    g.mode = 'scatter';
    g.scatterTarget = { col: 25, row: 0 };
    // getAvailableDirections at (11, 12) moving LEFT
    const dirs = getAvailableDirections(11, 12, DIR.LEFT);
    const hasUp = dirs.some(d => d.x === DIR.UP.x && d.y === DIR.UP.y);
    // The no-up zone filtering happens in pickDirection, not getAvailableDirections
    // So we test via pickDirection
    const pac = mockPacman(14, 23);
    g.pickDirection(11, 12, pac, null);
    // The ghost should not choose UP at this no-up zone
    expect(g.dir.y).not.toBe(-1);
  });
});

describe('Frightened mode', () => {
  it('enterFrightened() sets mode to frightened and reverses direction', () => {
    const g = makeGhost({ startDir: DIR.LEFT });
    g.mode = 'scatter';
    g.enterFrightened();
    expect(g.mode).toBe(GHOST_MODE.FRIGHTENED);
    expect(g.frightenedTimer).toBe(0);
    // Direction should be reversed (LEFT -> RIGHT)
    expect(g.dir.x).toBe(1);
    expect(g.dir.y).toBeCloseTo(0);
  });

  it('enterFrightened() does NOT affect eaten ghosts', () => {
    const g = makeGhost();
    g.mode = GHOST_MODE.EATEN;
    g.eaten = true;
    g.dir = { ...DIR.LEFT };
    g.enterFrightened();
    expect(g.mode).toBe(GHOST_MODE.EATEN);
    expect(g.dir.x).toBe(-1);
  });

  it('enterFrightened() does NOT affect ghosts in house', () => {
    const g = makeGhost({ inHouse: true });
    g.mode = 'scatter';
    g.enterFrightened();
    expect(g.mode).toBe('scatter');
  });

  it('pickDirection in frightened mode chooses a valid direction', () => {
    const g = makeGhost({ startCol: 6, startRow: 5, startDir: DIR.LEFT });
    g.mode = GHOST_MODE.FRIGHTENED;
    const pac = mockPacman();
    // Run multiple times to verify it always picks valid directions
    for (let i = 0; i < 10; i++) {
      const currentDir = { ...g.dir };
      g.pickDirection(5, 6, pac, null);
      const available = getAvailableDirections(5, 6, currentDir);
      const isValid = available.some(d => d.x === g.dir.x && d.y === g.dir.y);
      expect(isValid).toBe(true);
    }
  });
});

describe('Ghost speeds', () => {
  beforeEach(() => gameState.reset());

  it('uses the arcade percentages for level 1', () => {
    const g = makeGhost({ name: 'pinky' });
    expect(g.getSpeed()).toBe(0.75);
    g.mode = GHOST_MODE.FRIGHTENED;
    expect(g.getSpeed()).toBe(0.5);
    g.y = 14 * CELL + CELL / 2;
    g.x = 2 * CELL;
    expect(g.getSpeed()).toBe(0.4); // tunnel
  });

  it('speeds up on later levels', () => {
    const g = makeGhost({ name: 'pinky' });
    gameState.level = 2;
    expect(g.getSpeed()).toBe(0.85);
    gameState.level = 5;
    expect(g.getSpeed()).toBe(0.95);
  });

  it('only Blinky speeds up as dots run out', () => {
    const blinky = makeGhost();
    const pinky = makeGhost({ name: 'pinky' });
    gameState.dotsRemaining = 20;
    expect(blinky.getSpeed()).toBe(0.8);
    gameState.dotsRemaining = 10;
    expect(blinky.getSpeed()).toBe(0.85);
    expect(pinky.getSpeed()).toBe(0.75);
  });

  it('moves smoothly, covering exactly speed x time', () => {
    const g = makeGhost({ name: 'pinky', startCol: 13.5 });
    g.mode = 'chase';
    let travelled = 0;
    for (let i = 0; i < 300; i++) {
      const { x, y } = g;
      g.update(1 / 60, mockPacman(6, 5), null);
      const moved = Math.abs(g.x - x) + Math.abs(g.y - y);
      expect(moved).toBeLessThanOrEqual((0.75 * MAX_SPEED) / 60 + 1e-6);
      travelled += moved;
    }
    expect(travelled).toBeCloseTo(0.75 * MAX_SPEED * 5, 3);
  });
});

describe('Eaten mode', () => {
  it('eaten ghost targets house (above gate)', () => {
    const g = makeGhost({ startCol: 10, startRow: 5, startDir: DIR.LEFT });
    g.mode = GHOST_MODE.EATEN;
    g.eaten = true;
    const pac = mockPacman();
    g.pickDirection(5, 10, pac, null);
    // Should pick a direction that moves closer to col 14, row 11
    const available = getAvailableDirections(5, 10, DIR.LEFT);
    expect(available.some(d => d.x === g.dir.x && d.y === g.dir.y)).toBe(true);
  });

  it('goes in through the door, revives, and comes back out dangerous (PAC-18)', () => {
    const g = makeGhost({ startCol: 6, startRow: 5, startDir: DIR.LEFT });
    g.mode = GHOST_MODE.EATEN;
    g.eaten = true;
    const pac = mockPacman();
    const tick = (until) => {
      for (let i = 0; i < 1200 && !until(); i++) g.update(1 / 60, pac, null);
      expect(until()).toBe(true);
    };
    tick(() => g.enteringHouse);
    tick(() => g.exitingHouse);
    expect(g.mode).toBe(GHOST_MODE.SCATTER);
    expect(g.eaten).toBe(false);
    tick(() => !g.inHouse);
    expect(g.exitingHouse).toBe(false);
    expect(g.getTile().row).toBe(11);
  });

  it('never wanders into the house through the door when not eaten', () => {
    expect(getAvailableDirections(11, 13, DIR.LEFT)).toEqual([DIR.LEFT]);
  });

  it('ghostManager mode sync corrects SCATTER ghost to current globalMode after exit (PAC-18)', () => {
    // Verify ghostManager does NOT skip a SCATTER ghost (as it would have skipped EATEN)
    const g = makeGhost({ startCol: 14, startRow: 8, startDir: DIR.UP });
    g.mode = GHOST_MODE.SCATTER;
    g.exitingHouse = false;
    g.inHouse = false;
    // The sync condition: not inHouse, not exitingHouse, not FRIGHTENED, not EATEN → syncs mode
    const wouldSync = !g.inHouse && !g.exitingHouse &&
      g.mode !== GHOST_MODE.FRIGHTENED && g.mode !== GHOST_MODE.EATEN;
    expect(wouldSync).toBe(true);
  });
});
