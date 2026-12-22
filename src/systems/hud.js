import { CELL, COLORS, DIR } from '../constants.js';
import { getFruit } from '../levels.js';
import { drawFruit, drawPacman } from '../sprites.js';
import { gameState } from './gameState.js';
import { drawText } from './text.js';

const MAX_FRUITS = 7;
const BLINK_MS = (16 / 60) * 1000;
const BOTTOM_Y = 35 * CELL; // centre line of the two-tile bottom strip

/** Fruits for the current level and up to six before it, newest last */
export function recentFruits(level) {
  const fruits = [];
  for (let l = Math.max(1, level - MAX_FRUITS + 1); l <= level; l++) fruits.push(getFruit(l));
  return fruits;
}

const formatScore = (score) => String(score).padStart(2, '0');

export class HUD {
  draw(ctx, timestamp = 0) {
    // "1UP" blinks to show whose turn it is
    if (Math.floor(timestamp / BLINK_MS) % 2 === 0) drawText(ctx, '1UP', 3, 0, COLORS.TEXT);
    drawText(ctx, 'HIGH SCORE', 9, 0, COLORS.TEXT);
    drawText(ctx, '2UP', 22, 0, COLORS.TEXT);
    drawText(ctx, formatScore(gameState.score).padStart(7), 0, 1, COLORS.TEXT);
    drawText(ctx, formatScore(gameState.highScore).padStart(7), 10, 1, COLORS.TEXT);

    // Spare lives (left) and level fruits (right)
    for (let i = 0; i < gameState.lives - 1; i++) {
      drawPacman(ctx, (3 + i * 2) * CELL, BOTTOM_Y, DIR.LEFT, 1);
    }
    recentFruits(gameState.level).forEach((fruit, i) => {
      drawFruit(ctx, (25 - i * 2) * CELL, BOTTOM_Y, fruit);
    });
  }
}
