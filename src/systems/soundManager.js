import {
  EFFECTS, SAMPLE_RATE, deathTicks, effectTicks, introVoices, loopTicks, render,
} from './wsg.js';

const MASTER_VOLUME = 0.6;

const LOOPS = new Set(['siren1', 'siren2', 'siren3', 'siren4', 'siren5', 'frightened', 'eyes']);

function renderSound(name) {
  if (name === 'intro') return render(introVoices());
  if (name === 'death') return render([deathTicks()]);
  if (LOOPS.has(name)) return render([loopTicks(EFFECTS[name])], { loop: true });
  return render([effectTicks(EFFECTS[name])]);
}

/** The siren climbs through five pitches as the maze empties. */
export function sirenFor(dotsEaten) {
  if (dotsEaten >= 228) return 'siren5';
  if (dotsEaten >= 212) return 'siren4';
  if (dotsEaten >= 180) return 'siren3';
  if (dotsEaten >= 116) return 'siren2';
  return 'siren1';
}

export class SoundManager {
  constructor() {
    this._ctx = null;
    this._masterGain = null;
    this._buffers = new Map();
    this._chompToggle = false;
    // Like the arcade, each voice plays one sound at a time: a new one cuts off the old
    this._voices = { music: null, ambience: null, effect: null };
    this._ambienceName = null;
  }

  /** Must be called from a user gesture; browsers block audio until then. */
  init() {
    try {
      if (!this._ctx) {
        this._ctx = new AudioContext();
        this._masterGain = this._ctx.createGain();
        this._masterGain.gain.value = MASTER_VOLUME;
        this._masterGain.connect(this._ctx.destination);
      }
      this.resume();
    } catch {
      // AudioContext not available — play silently
    }
  }

  suspend() {
    this._ctx?.suspend();
  }

  resume() {
    if (this._ctx?.state === 'suspended') this._ctx.resume();
  }

  _getBuffer(name) {
    if (!this._buffers.has(name)) {
      const samples = renderSound(name);
      const buffer = this._ctx.createBuffer(1, samples.length, SAMPLE_RATE);
      buffer.getChannelData(0).set(samples);
      this._buffers.set(name, buffer);
    }
    return this._buffers.get(name);
  }

  _play(voice, name) {
    if (!this._ctx) return;
    this._stop(voice);
    const source = this._ctx.createBufferSource();
    source.buffer = this._getBuffer(name);
    source.loop = LOOPS.has(name);
    source.connect(this._masterGain);
    source.onended = () => {
      if (this._voices[voice]?.source === source) this._voices[voice] = null;
    };
    source.start();
    this._voices[voice] = { name, source };
  }

  _stop(voice) {
    const playing = this._voices[voice];
    this._voices[voice] = null;
    playing?.source.stop();
  }

  playIntro() { this._play('music', 'intro'); }
  playExtraLife() { this._play('music', 'extraLife'); }
  playEatGhost() { this._play('effect', 'eatGhost'); }
  playFruit() { this._play('effect', 'fruit'); }
  playDeath() { this._play('effect', 'death'); }

  /** Dots alternate between the falling "wa" and the rising "ka". */
  playChomp() {
    const name = this._chompToggle ? 'chompB' : 'chompA';
    this._chompToggle = !this._chompToggle;
    if (this._voices.effect?.name === 'fruit') return; // fruit has priority
    this._play('effect', name);
  }

  /** Set the looping background sound (or null). Cheap to call every frame. */
  setAmbience(name) {
    if (name === this._ambienceName) return;
    this._ambienceName = name;
    if (name) this._play('ambience', name);
    else this._stop('ambience');
  }

  stopAll() {
    this.setAmbience(null);
    this._stop('music');
    this._stop('effect');
  }
}

export const soundManager = new SoundManager();
