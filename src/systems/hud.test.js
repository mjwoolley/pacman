import { describe, it, expect, beforeEach, vi } from 'vitest';
import { HUD, recentFruits } from './hud.js';
import { drawFruit, drawPacman } from '../sprites.js';
import { gameState } from './gameState.js';

vi.mock('../sprites.js', () => ({ drawFruit: vi.fn(), drawPacman: vi.fn() }));

describe('HUD', () => {
  beforeEach(() => gameState.reset());

  it('lists fruits for the levels so far, at most seven', () => {
    expect(recentFruits(1)).toEqual(['CHERRY']);
    expect(recentFruits(3)).toEqual(['CHERRY', 'STRAWBERRY', 'ORANGE']);
    expect(recentFruits(20)).toEqual(Array(7).fill('KEY'));
  });

  it('draws spare lives and level fruits', () => {
    new HUD().draw({ fillRect: vi.fn() });
    expect(drawPacman).toHaveBeenCalledTimes(2);
    expect(drawFruit).toHaveBeenCalledTimes(1);
  });
});
