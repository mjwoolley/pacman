import { COLORS } from '../constants.js';
import { drawText } from './text.js';

const MESSAGE_ROW = 20; // canvas tile row just below the ghost house

const READY_DURATION = 2; // seconds
const INTRO_DURATION = 4.3; // new game: wait for the opening tune
const GAME_OVER_HOLD = 3; // seconds before showing prompt

export class ScreenManager {
  constructor() {
    this.timer = 0;
  }

  reset() {
    this.timer = 0;
  }

  updateTimer(dt) {
    this.timer += dt;
  }

  isReadyComplete(withIntro = false) {
    return this.timer >= (withIntro ? INTRO_DURATION : READY_DURATION);
  }

  isGameOverPromptVisible() {
    return this.timer >= GAME_OVER_HOLD;
  }

  drawStart(ctx) {
    drawText(ctx, 'PRESS ANY KEY', 7.5, MESSAGE_ROW, COLORS.READY);
  }

  drawReady(ctx) {
    drawText(ctx, 'READY!', 11, MESSAGE_ROW, COLORS.READY);
  }

  drawGameOver(ctx) {
    if (this.isGameOverPromptVisible()) {
      drawText(ctx, 'PRESS ANY KEY', 7.5, MESSAGE_ROW, COLORS.READY);
    } else {
      drawText(ctx, 'GAME  OVER', 9, MESSAGE_ROW, '#FF0000');
    }
  }
}
