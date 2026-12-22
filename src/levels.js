// Per-level tuning from the original arcade game (see "The Pac-Man Dossier").
// Speeds are fractions of MAX_SPEED. Pac-Man's slower "eating dots" speed is not
// listed: as on the arcade board it emerges from a 1-frame pause per dot.

const FRIGHT_SECONDS = [6, 5, 4, 3, 2, 5, 2, 2, 1, 5, 2, 1, 1, 3, 1, 1, 0, 1, 0];
const FRIGHT_FLASHES = [5, 5, 5, 5, 5, 5, 5, 5, 3, 5, 5, 3, 3, 5, 3, 3, 0, 3, 0];
const FLASH_MS = 2 * (14 / 60) * 1000; // one blue + white cycle

// Dots left when Blinky first speeds up ("Cruise Elroy"); he speeds up again at half that.
const ELROY_DOTS = [20, 30, 40, 40, 40, 50, 50, 50, 60, 60, 60, 80, 80, 80, 100, 100, 100, 100, 120];

const FRUIT_BY_LEVEL = [
  'CHERRY', 'STRAWBERRY', 'ORANGE', 'ORANGE', 'APPLE', 'APPLE',
  'MELON', 'MELON', 'GALAXIAN', 'GALAXIAN', 'BELL', 'BELL', 'KEY',
];

const atLevel = (table, level) => table[Math.min(level, table.length) - 1];

export function getFruit(level) {
  return atLevel(FRUIT_BY_LEVEL, level);
}

function getSpeeds(level) {
  if (level === 1) {
    return { pacman: 0.8, pacmanFright: 0.9, ghost: 0.75, tunnel: 0.4, ghostFright: 0.5, elroy: [0.8, 0.85] };
  }
  if (level <= 4) {
    return { pacman: 0.9, pacmanFright: 0.95, ghost: 0.85, tunnel: 0.45, ghostFright: 0.55, elroy: [0.9, 0.95] };
  }
  return {
    pacman: level <= 20 ? 1 : 0.9,
    pacmanFright: level <= 20 ? 1 : 0.9,
    ghost: 0.95, tunnel: 0.5, ghostFright: 0.6, elroy: [1, 1.05],
  };
}

// Alternating scatter/chase durations in ms, starting with scatter
function getModeTiming(level) {
  let seconds;
  if (level === 1) seconds = [7, 20, 7, 20, 5, 20, 5, Infinity];
  else if (level <= 4) seconds = [7, 20, 7, 20, 5, 1033, 1 / 60, Infinity];
  else seconds = [5, 20, 5, 20, 5, 1037, 1 / 60, Infinity];
  return seconds.map((s, i) => ({ mode: i % 2 === 0 ? 'scatter' : 'chase', duration: s * 1000 }));
}

// Total dots eaten before each ghost leaves the house
function getHouseDots(level) {
  if (level === 1) return { pinky: 0, inky: 30, clyde: 90 };
  if (level === 2) return { pinky: 0, inky: 0, clyde: 50 };
  return { pinky: 0, inky: 0, clyde: 0 };
}

const cache = new Map();

export function getLevel(level) {
  if (!cache.has(level)) {
    const frightDuration = atLevel(FRIGHT_SECONDS, level) * 1000;
    cache.set(level, {
      ...getSpeeds(level),
      elroyDots: atLevel(ELROY_DOTS, level),
      frightDuration,
      frightFlashStart: Math.max(0, frightDuration - atLevel(FRIGHT_FLASHES, level) * FLASH_MS),
      modeTiming: getModeTiming(level),
      houseDots: getHouseDots(level),
      fruit: getFruit(level),
    });
  }
  return cache.get(level);
}
