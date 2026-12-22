import { describe, it, expect } from 'vitest';
import { fitBoard } from './viewport.js';

describe('fitBoard', () => {
  it('fills the height of a laptop window', () => {
    const { cssWidth, cssHeight } = fitBoard(1440, 780, 2);
    expect(cssHeight).toBeCloseTo(764);
    expect(cssWidth / cssHeight).toBeCloseTo(28 / 36);
  });

  it('is limited by width in a narrow window', () => {
    expect(fitBoard(400, 900, 1).cssWidth).toBeCloseTo(400);
  });

  it('renders at least as sharp as the display', () => {
    const { cssHeight, multiple } = fitBoard(1440, 780, 2);
    expect(multiple * 288).toBeGreaterThanOrEqual(cssHeight * 2);
  });
});
