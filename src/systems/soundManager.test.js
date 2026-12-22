import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SoundManager, sirenFor, soundManager } from './soundManager.js';

let sources;

global.AudioContext = class {
  state = 'suspended';
  destination = {};
  createGain() {
    return { connect: vi.fn(), gain: { value: 1 } };
  }
  createBuffer(_channels, length) {
    const data = new Float32Array(length);
    return { getChannelData: () => data };
  }
  createBufferSource() {
    const source = { connect: vi.fn(), start: vi.fn(), stop: vi.fn(), loop: false, buffer: null };
    sources.push(source);
    return source;
  }
  resume() { this.state = 'running'; }
  suspend() { this.state = 'suspended'; }
};

describe('SoundManager', () => {
  let sm;

  beforeEach(() => {
    sources = [];
    sm = new SoundManager();
    sm.init();
  });

  it('exports a singleton', () => {
    expect(soundManager).toBeInstanceOf(SoundManager);
  });

  it('init() is idempotent', () => {
    const ctx = sm._ctx;
    sm.init();
    expect(sm._ctx).toBe(ctx);
  });

  it('is silent, not broken, before init()', () => {
    const fresh = new SoundManager();
    expect(() => {
      fresh.playIntro();
      fresh.playChomp();
      fresh.setAmbience('siren1');
      fresh.stopAll();
    }).not.toThrow();
  });

  it('chomp alternates between two sounds', () => {
    for (let i = 0; i < 3; i++) sm.playChomp();
    expect(sources[0].buffer).not.toBe(sources[1].buffer);
    expect(sources[2].buffer).toBe(sources[0].buffer);
  });

  it('chomp does not cut off the fruit sound', () => {
    sm.playFruit();
    sm.playChomp();
    expect(sources).toHaveLength(1);
    expect(sources[0].stop).not.toHaveBeenCalled();
  });

  it('setAmbience loops, ignores repeats, and swaps cleanly', () => {
    sm.setAmbience('siren1');
    sm.setAmbience('siren1');
    expect(sources).toHaveLength(1);
    expect(sources[0].loop).toBe(true);
    sm.setAmbience('frightened');
    expect(sources[0].stop).toHaveBeenCalled();
    sm.setAmbience(null);
    expect(sources[1].stop).toHaveBeenCalled();
  });

  it('stopAll() stops everything that is playing', () => {
    sm.playIntro();
    sm.playDeath();
    sm.setAmbience('eyes');
    sm.stopAll();
    for (const source of sources) expect(source.stop).toHaveBeenCalled();
  });

  it('siren rises as dots are eaten', () => {
    expect([0, 116, 180, 212, 228].map(sirenFor)).toEqual(['siren1', 'siren2', 'siren3', 'siren4', 'siren5']);
  });
});
