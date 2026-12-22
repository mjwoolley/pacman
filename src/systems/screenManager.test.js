import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ScreenManager } from './screenManager.js';
import { drawText } from './text.js';

vi.mock('./text.js', () => ({ drawText: vi.fn() }));

const drawnText = () => drawText.mock.calls.map((c) => c[1]);

describe('ScreenManager', () => {
  let sm;
  let ctx;

  beforeEach(() => {
    sm = new ScreenManager();
    ctx = {};
    drawText.mockClear();
  });

  it('starts with timer at 0', () => {
    expect(sm.timer).toBe(0);
  });

  it('isReadyComplete returns false before 2s', () => {
    sm.updateTimer(1.5);
    expect(sm.isReadyComplete()).toBe(false);
  });

  it('isReadyComplete returns true after 2s', () => {
    sm.updateTimer(2.1);
    expect(sm.isReadyComplete()).toBe(true);
  });

  it('isGameOverPromptVisible returns false before 3s', () => {
    sm.updateTimer(2.5);
    expect(sm.isGameOverPromptVisible()).toBe(false);
  });

  it('isGameOverPromptVisible returns true after 3s', () => {
    sm.updateTimer(3.1);
    expect(sm.isGameOverPromptVisible()).toBe(true);
  });

  it('reset sets timer to 0', () => {
    sm.updateTimer(5);
    sm.reset();
    expect(sm.timer).toBe(0);
  });

  it('a new game waits for the opening tune', () => {
    sm.updateTimer(2.1);
    expect(sm.isReadyComplete(true)).toBe(false);
    sm.updateTimer(2.3);
    expect(sm.isReadyComplete(true)).toBe(true);
  });

  it('drawReady renders READY! text', () => {
    sm.drawReady(ctx);
    expect(drawnText()).toEqual(['READY!']);
  });

  it('drawGameOver shows GAME OVER, then a restart prompt after 3s', () => {
    sm.drawGameOver(ctx);
    sm.updateTimer(3.5);
    sm.drawGameOver(ctx);
    expect(drawnText()).toEqual(['GAME  OVER', 'PRESS ANY KEY']);
  });
});
