import { CANVAS_WIDTH, CANVAS_HEIGHT, CANVAS_ROWS, TILE_SIZE } from './constants.js';

const ARCADE_HEIGHT = CANVAS_ROWS * TILE_SIZE; // 288 px
const MARGIN = 8; // CSS px kept clear above and below

/**
 * Largest board that fits the window. The backing store is a whole multiple of the
 * arcade resolution (at least as sharp as the display), so every pixel is the same size.
 */
export function fitBoard(windowWidth, windowHeight, pixelRatio) {
  const scale = Math.min(windowWidth / CANVAS_WIDTH, (windowHeight - 2 * MARGIN) / CANVAS_HEIGHT);
  const cssWidth = CANVAS_WIDTH * scale;
  const cssHeight = CANVAS_HEIGHT * scale;
  const multiple = Math.min(10, Math.max(3, Math.ceil((cssHeight * pixelRatio) / ARCADE_HEIGHT)));
  return { cssWidth, cssHeight, multiple };
}
