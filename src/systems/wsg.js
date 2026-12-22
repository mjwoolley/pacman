// Software model of the arcade board's 3-voice Namco "WSG" sound chip.
//
// The chip loops 32-step, 4-bit waveforms. The game rewrites each voice's
// frequency and volume 60 times a second, and those per-tick changes are what
// give Pac-Man its sound. Everything here is pure data -> samples (no Web Audio).
// Driver behaviour reference: https://vecoven.com/elec/pacman/code/pac_z80.html

export const SAMPLE_RATE = 48000;
const CHIP_RATE = 96000;
const TICKS_PER_SECOND = 60;
const OVERSAMPLE = CHIP_RATE / SAMPLE_RATE;
const SAMPLES_PER_TICK = SAMPLE_RATE / TICKS_PER_SECOND;

// One hex digit per step
const WAVES = [
  '79abcddeeeddcba97543211000112345',
  '7ceedb9abba9643579ba854334531002',
  '7acdedca742101247bdedb7310137e70',
  '7db8bd96bec79a627c84572038513631',
  '08f718e728d738c748b758a768977887',
  '78695a4b3c2d1e0f0f1e2d3c4b5a6978',
  '0123456789abcdeffedcba9876543210',
  '0123456789abcdef0123456789abcdef',
].map((w) => Array.from(w, (c) => (parseInt(c, 16) - 7.5) / 7.5));

// Voice 1 has a 20-bit frequency register, voices 2 and 3 only the top 16 bits.
const FINE = 1;
const COARSE = 16;

// Effects: base frequency moves by `slide` every tick for `ticks` ticks. `bounce`
// reverses the slide on alternate passes; after a full pass the base moves by
// `baseStep` and volume by `volumeStep`. repeat 0 = loop forever.
export const EFFECTS = {
  extraLife: { shift: 7, wave: 3, base: 0x20, slide: 0, ticks: 12, repeat: 10, volume: 15, decay: true, scale: FINE },
  siren1: { shift: 3, wave: 6, base: 0x20, slide: 4, ticks: 12, bounce: true, volume: 6 },
  siren2: { shift: 3, wave: 6, base: 0x28, slide: 5, ticks: 11, bounce: true, volume: 6 },
  siren3: { shift: 3, wave: 6, base: 0x30, slide: 6, ticks: 10, bounce: true, volume: 6 },
  siren4: { shift: 3, wave: 6, base: 0x3c, slide: 7, ticks: 9, bounce: true, volume: 6 },
  siren5: { shift: 3, wave: 6, base: 0x48, slide: 8, ticks: 8, bounce: true, volume: 6 },
  frightened: { shift: 2, wave: 4, base: 0, slide: 6, ticks: 8, volume: 10 },
  eyes: { shift: 4, wave: 0, base: 0x70, slide: -6, ticks: 16, volume: 10 },
  chompA: { shift: 4, wave: 2, base: 0x18, slide: -3, ticks: 6, repeat: 1, volume: 12 },
  chompB: { shift: 4, wave: 2, base: 0x04, slide: 3, ticks: 6, repeat: 1, volume: 12 },
  fruit: { shift: 5, wave: 6, base: 0x0c, slide: -1, ticks: 12, bounce: true, repeat: 2, volume: 15 },
  eatGhost: { shift: 0, wave: 5, base: 0, slide: 2, ticks: 32, repeat: 1, volume: 12 },
  deathWail: { shift: 4, wave: 1, base: 0x20, slide: -1, ticks: 6, bounce: true, baseStep: -2, repeat: 28, volume: 15, volumeStep: -1 },
  deathPop: { shift: 7, wave: 0, base: 0, slide: 1, ticks: 12, repeat: 1, volume: 8 },
};

/** Expand an effect into per-tick register values: [{ freq, volume, wave }]. */
export function effectTicks(effect, maxTicks = Infinity) {
  const { shift, wave, ticks, bounce, baseStep = 0, volumeStep = 0, decay, scale = COARSE } = effect;
  let { base, slide, volume, repeat = 0 } = effect;
  let freq = base;
  let level = volume;
  let countdown = ticks;
  let returning = false;
  const out = [];

  while (out.length < maxTicks) {
    if (--countdown === 0) {
      if (repeat && --repeat === 0) break;
      countdown = ticks;
      let passDone = true;
      if (bounce) {
        slide = -slide;
        returning = !returning;
        passDone = !returning;
      }
      if (passDone) {
        base = (base + baseStep) & 0xff;
        volume = Math.max(0, volume + volumeStep);
        freq = base;
        level = volume;
      }
    }
    freq = (freq + slide) & 0xff;
    if (decay && level > 0) level--;
    out.push({ freq: (freq << shift) * scale, volume: level, wave });
  }
  return out;
}

/** One exact, steady-state period of an endless effect. */
export function loopTicks(effect) {
  const period = effect.ticks * (effect.bounce ? 2 : 1);
  return effectTicks(effect, period * 2 - 1).slice(period - 1);
}

// Chromatic scale used by the music; index 0 is a rest.
const NOTE_FREQS = [0, 0x57, 0x5c, 0x61, 0x67, 0x6d, 0x74, 0x7b, 0x82, 0x8a, 0x92, 0x9a, 0xa3, 0xad, 0xb8, 0xc3];

// The start-of-game tune as [note, ticks] pairs
const bassBar = (root, fifth) => [[root, 16], [0, 8], [fifth, 8], [root, 16], [0, 8], [fifth, 8]];
const INTRO_BASS = [
  ...bassBar(2, 9), ...bassBar(3, 10), ...bassBar(2, 9),
  [9, 16], [11, 16], [13, 16], [14, 16],
];
const melodyBar = (n, octave, fifth, third) => [
  [n, 4], [0, 4], [octave, 4], [0, 4], [fifth, 4], [0, 4], [third, 4], [0, 4],
  [octave, 4], [fifth, 4], [0, 8], [third, 8], [0, 8],
];
const INTRO_MELODY = [
  ...melodyBar(2, 14, 9, 6), ...melodyBar(3, 15, 10, 7), ...melodyBar(2, 14, 9, 6),
  [5, 4], [6, 4], [7, 4], [0, 4], [7, 4], [8, 4], [9, 4], [0, 4],
  [9, 4], [10, 4], [11, 4], [0, 4], [14, 8],
];

function songTicks(notes, { wave, shift, decay, scale }) {
  return notes.flatMap(([note, ticks]) =>
    Array.from({ length: ticks }, (_, i) => ({
      freq: (NOTE_FREQS[note] << shift) * scale,
      volume: note === 0 ? 0 : decay ? Math.max(0, 14 - i) : 15,
      wave,
    })));
}

export function introVoices() {
  return [
    songTicks(INTRO_BASS, { wave: 2, shift: 3, decay: true, scale: FINE }),
    songTicks(INTRO_MELODY, { wave: 0, shift: 2, decay: false, scale: COARSE }),
  ];
}

export function deathTicks() {
  const pop = effectTicks(EFFECTS.deathPop);
  return [...effectTicks(EFFECTS.deathWail, 66), ...pop, ...pop];
}

/** Mix voices (arrays of ticks) down to samples in -1..1. */
export function render(voices, { loop = false } = {}) {
  const length = Math.max(...voices.map((v) => v.length)) * SAMPLES_PER_TICK;
  const out = new Float32Array(length);
  for (const voice of voices) {
    let step = 32 / 2 ** 20; // waveform steps per chip clock, per unit of frequency
    if (loop) {
      // Nudge the pitch so the loop holds a whole number of cycles and doesn't click
      const cycles = voice.reduce((sum, t) => sum + t.freq, 0) * (CHIP_RATE / TICKS_PER_SECOND) / 2 ** 20;
      step *= Math.max(1, Math.round(cycles)) / cycles;
    }
    let phase = 0;
    let i = 0;
    for (const { freq, volume, wave } of voice) {
      const table = WAVES[wave];
      const gain = freq === 0 ? 0 : volume / 15 / 3 / OVERSAMPLE; // three voices share full scale
      for (let s = 0; s < SAMPLES_PER_TICK; s++, i++) {
        let sum = 0;
        for (let o = 0; o < OVERSAMPLE; o++) {
          sum += table[phase & 31];
          phase += freq * step;
        }
        out[i] += sum * gain;
      }
    }
  }
  return out;
}
