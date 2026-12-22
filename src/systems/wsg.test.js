import { describe, it, expect } from 'vitest';
import { EFFECTS, deathTicks, effectTicks, introVoices, loopTicks, render, SAMPLE_RATE } from './wsg.js';

const toHz = (freq) => (freq * 96000) / 2 ** 20;
const hz = (ticks) => ticks.map((t) => toHz(t.freq));

describe('WSG synth', () => {
  it('intro lasts ~4.3 seconds', () => {
    const [bass, melody] = introVoices();
    expect(bass.length).toBe(256);
    expect(melody.length).toBe(248); // the last note ends just before the bass
  });

  it('chomp alternates a falling and a rising blip', () => {
    const a = hz(effectTicks(EFFECTS.chompA));
    const b = hz(effectTicks(EFFECTS.chompB));
    expect(a[0]).toBeGreaterThan(a.at(-1));
    expect(b[0]).toBeLessThan(b.at(-1));
  });

  it('siren sweeps up and back, and repeats exactly', () => {
    const loop = loopTicks(EFFECTS.siren1);
    const twice = effectTicks(EFFECTS.siren1, 200).slice(23, 23 + 48);
    expect(loop.length).toBe(24);
    expect([...loop, ...loop]).toEqual(twice);
    expect(Math.min(...hz(loop))).toBeCloseTo(375, 0);
  });

  it('later sirens are higher', () => {
    const peak = (n) => Math.max(...hz(loopTicks(EFFECTS[`siren${n}`])));
    for (let n = 2; n <= 5; n++) expect(peak(n)).toBeGreaterThan(peak(n - 1));
  });

  it('death sound lasts about 1.5s', () => {
    expect(deathTicks().length / 60).toBeCloseTo(1.5, 1);
  });

  it('renders audible, unclipped samples', () => {
    const samples = render(introVoices());
    expect(samples.length).toBe((256 / 60) * SAMPLE_RATE);
    const peak = samples.reduce((m, s) => Math.max(m, Math.abs(s)), 0);
    expect(peak).toBeGreaterThan(0.2);
    expect(peak).toBeLessThanOrEqual(1);
  });
});
