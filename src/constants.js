// Classic Pac-Man runs on a 28x36 tile grid (28x31 maze + HUD rows)
export const TILE_SIZE = 8;
export const SCALE = 3; // Render at 3x for modern displays
export const CELL = TILE_SIZE * SCALE; // 24px per cell

export const MAZE_COLS = 28;
export const MAZE_ROWS = 31;
export const TUNNEL_ROW = 14;

// Canvas dimensions (includes HUD space: 3 rows top, 2 rows bottom)
export const CANVAS_COLS = 28;
export const CANVAS_ROWS = 36;
export const CANVAS_WIDTH = CANVAS_COLS * CELL;
export const CANVAS_HEIGHT = CANVAS_ROWS * CELL;

// Maze offset (3 tile rows from top for score HUD)
export const MAZE_OFFSET_Y = 3 * CELL;

// Pac-Man starting position (tile coordinates)
// The arcade starts him straddling columns 13 and 14, hence the half tile.
export const PACMAN_START = { col: 13.5, row: 23 };

// Centre line of the ghost house door (x), in canvas units
export const DOOR_X = 14 * CELL;

// 100% speed on the arcade hardware: 75.75 px/s on 8px tiles.
// Per-level percentages live in levels.js.
export const MAX_SPEED = (75.75 / TILE_SIZE) * CELL; // canvas units per second
export const PX = SCALE; // one arcade pixel, in canvas units

// Scoring
export const SCORE = {
  DOT: 10,
  POWER_PELLET: 50,
  GHOST_BASE: 200, // doubles per ghost eaten in sequence
  CHERRY: 100,
  STRAWBERRY: 300,
  ORANGE: 500,
  APPLE: 700,
  MELON: 1000,
  GALAXIAN: 2000,
  BELL: 3000,
  KEY: 5000,
};

// Lives
export const STARTING_LIVES = 3;
export const EXTRA_LIFE_SCORE = 10000;

// Ghost names
export const GHOSTS = {
  BLINKY: 'blinky',
  PINKY: 'pinky',
  INKY: 'inky',
  CLYDE: 'clyde',
};

// Colors
export const COLORS = {
  WALL: '#2121FF',
  WALL_FLASH: '#DEDEFF',
  DOOR: '#FFB8FF',
  DOT: '#FFB897',
  POWER_PELLET: '#FFB897',
  BACKGROUND: '#000000',
  PACMAN: '#FFFF00',
  BLINKY: '#FF0000',
  PINKY: '#FFB8FF',
  INKY: '#00FFFF',
  CLYDE: '#FFB852',
  TEXT: '#FFFFFF',
  READY: '#FFFF00',
};

// Game states
export const STATE = {
  READY: 'ready',
  PLAYING: 'playing',
  DYING: 'dying',
  GAME_OVER: 'game_over',
  WIN: 'win',
};

// Directions
export const DIR = {
  NONE: { x: 0, y: 0 },
  UP: { x: 0, y: -1 },
  DOWN: { x: 0, y: 1 },
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 },
};

// Ghost modes
export const GHOST_MODE = {
  SCATTER: 'scatter',
  CHASE: 'chase',
  FRIGHTENED: 'frightened',
  EATEN: 'eaten',
};
