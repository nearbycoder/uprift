import { asset as fileURL } from '../storage/asset.ts';
import type { Runner } from '../abi.ts';
import { MOVE, STATE } from '../abi.ts';
import { tracks } from '../../audio/catalog.ts';

export const soundDefaults = { music: 0.43, effects: 0.78, muted: false };
export type SoundSettings = typeof soundDefaults;
const { max, min, abs, floor } = Math;
type Layer = {
  element: HTMLAudioElement;
  gain: GainNode;
  source: MediaElementAudioSourceNode;
  track: number;
};
type Bus = {
  context: AudioContext;
  output: GainNode;
  fx: GainNode;
  music: GainNode;
  wind: GainNode;
  air: BiquadFilterNode;
  noise: AudioBuffer;
};

// Fast contact sounds are excited by the solver at the actual impact speed.
// No network fetch on a footfall. Wind, shoes and fabric share a noise table,
// with a different resonator, attack and envelope for each surface.
export class Mixer {
  private bus?: Bus;
  private settings: SoundSettings;
  private track = -1;
  private layers: Layer[] = [];
  private changed = -30;
  private step = 0;
  private lastMove = -1;
  private idle = true;
  private previous = 0;
  private destroyed = false;
  constructor(settings: SoundSettings) {
    this.settings = settings;
  }
  unlock() {
    if (this.destroyed || typeof AudioContext === 'undefined') return;
    if (this.bus) {
      if (this.bus.context.state === 'suspended') void this.bus.context.resume().catch(() => {});
      return;
    }
    const context = new AudioContext({ latencyHint: 'interactive' });
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -12;
    compressor.knee.value = 8;
    compressor.ratio.value = 5;
    compressor.connect(context.destination);
    const gain = (to: AudioNode, n: number) => {
      const g = context.createGain();
      g.gain.value = n;
      g.connect(to);
      return g;
    };
    const output = gain(compressor, this.settings.muted ? 0 : 0.8);
    const fx = gain(output, this.settings.effects),
      music = gain(output, this.settings.music);
    const noise = context.createBuffer(1, 2 * context.sampleRate, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let k = 0; k < data.length; k++) data[k] = Math.random() * 2 - 1;
    const wind = gain(fx, 0),
      air = context.createBiquadFilter();
    air.type = 'lowpass';
    air.frequency.value = 460;
    air.connect(wind);
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    source.connect(air);
    source.start();
    this.bus = { context, output, fx, music, noise, air, wind };
    this.idle = false;
    this.play(this.track >= 0 ? this.track : 0);
  }
  play(index: number) {
    if (!tracks.length) return;
    index = Math.max(0, index % tracks.length);
    this.track = index;
    const bus = this.bus;
    if (!bus || !this.settings.music || this.settings.muted || this.idle) return;
    const now = bus.context.currentTime;
    if (this.layers.at(-1)?.track === index) {
      const current = this.layers.at(-1)!;
      if (current.element.paused) void current.element.play().catch(() => {});
      return;
    }
    const element = new Audio(fileURL('audio/' + tracks[index].file));
    element.loop = true;
    element.preload = 'auto';
    const source = bus.context.createMediaElementSource(element);
    const gain = bus.context.createGain();
    source.connect(gain);
    gain.connect(bus.music);
    gain.gain.value = 0;
    const next = { element, source, gain, track: index };
    const retire = this.layers.slice();
    this.layers.push(next);
    void element
      .play()
      .then(() => {
        if (this.layers.at(-1) !== next) return;
        const at = bus.context.currentTime;
        gain.gain.setTargetAtTime(0.77, at, retire.length ? 0.86 : 0.38);
        for (const old of retire) old.gain.gain.setTargetAtTime(0, at, 0.75);
        window.setTimeout(() => {
          for (const old of retire) {
            old.element.pause();
            old.source.disconnect();
            old.gain.disconnect();
            this.layers = this.layers.filter(a => a !== old);
          }
        }, 4000);
      })
      .catch(() => {
        this.layers = this.layers.filter(l => l !== next);
        source.disconnect();
        gain.disconnect();
      });
  }
  apply() {
    const b = this.bus;
    if (!b) return;
    const t = b.context.currentTime;
    b.output.gain.setTargetAtTime(this.settings.muted ? 0 : 0.8, t, 0.03);
    b.fx.gain.setTargetAtTime(this.settings.effects, t, 0.03);
    b.music.gain.setTargetAtTime(this.settings.music * (this.idle ? 0.22 : 1), t, 0.12);
    if (this.settings.music > 0 && !this.settings.muted && this.layers.at(-1)?.track !== this.track)
      this.play(this.track);
  }
  pause(value: boolean) {
    this.idle = value;
    this.apply();
    const b = this.bus;
    if (b && value) b.wind.gain.setTargetAtTime(0, b.context.currentTime, 0.16);
  }
  silent(hidden: boolean) {
    if (!this.bus) return;
    if (hidden) void this.bus.context.suspend().catch(() => {});
    else void this.bus.context.resume().catch(() => {});
  }
  private strike(
    hz: number,
    duration: number,
    amp: number,
    ring = 0,
    delay = 0,
    type: BiquadFilterType = 'bandpass',
  ) {
    const bus = this.bus;
    if (!bus || this.settings.muted || this.idle) return;
    const c = bus.context,
      at = c.currentTime + delay;
    const envelope = c.createGain();
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(amp, at + min(0.009, duration * 0.1));
    envelope.gain.exponentialRampToValueAtTime(0.00005, at + duration);
    envelope.connect(bus.fx);
    if (ring > 0) {
      const s = c.createOscillator();
      s.type = 'sine';
      s.frequency.setValueAtTime(hz, at);
      s.frequency.exponentialRampToValueAtTime(ring, at + duration * 0.74);
      s.connect(envelope);
      s.start(at);
      s.stop(at + duration + 0.01);
    } else {
      const n = c.createBufferSource();
      n.buffer = bus.noise;
      n.playbackRate.value = 0.94 + Math.random() * 0.12;
      const f = c.createBiquadFilter();
      f.type = type;
      f.frequency.value = hz;
      f.Q.value = 0.84;
      n.connect(f);
      f.connect(envelope);
      n.start(at, Math.random() * 1.1);
      n.stop(at + duration + 0.01);
    }
  }
  private contact(material: number, power: number, hand = false) {
    const pitch = [830, 1280, 1050, 2440, 530, 414, 940, 3120][material % 8] || 840;
    this.strike(pitch, hand ? 0.089 : 0.114, 0.58 * power);
    this.strike(hand ? 189 : 118, 0.112, power * 0.139, hand ? 77 : 49);
    this.strike(4660, 0.131, power * 0.082, 0, 0.025);
    if (material === 3 || material === 7) this.strike(454, 0.19, 0.061 * power, 348, 0.019);
  }
  cue(which: 'save' | 'fail' | 'win' | 'pick' | 'near') {
    if (which === 'fail') {
      this.strike(190, 0.72, 0.15, 37);
      this.strike(310, 0.61, 0.28);
      return;
    }
    if (which === 'near') {
      this.strike(1800, 0.32, 0.1, 310);
      return;
    }
    this.strike(790, 0.13, 0.06, 1320);
    this.strike(2210, 0.53, 0.04, 1760, 0.074);
    if (which === 'win' || which === 'save') this.strike(936, 1, 0.056, 1402, 0.139);
  }
  frame(r: Runner, zone: number, weather: number) {
    const b = this.bus;
    if (!b || this.idle) return;
    const t = b.context.currentTime;
    if (t - this.previous > 0.045) {
      const wind = min(1.3, abs(r.vy) * 0.03 + 0.034 * r.speed + weather * 0.14);
      b.wind.gain.setTargetAtTime(0.021 + wind * 0.24, t, 0.108);
      b.air.frequency.setTargetAtTime(380 + wind * 820, t, 0.16);
      this.previous = t;
    }
    const high = r.flow > (this.track % 2 ? 0.32 : 0.68) || weather > 0.82;
    const n = zone * 2 + (high ? 1 : 0);
    if (
      tracks.length &&
      n % tracks.length !== this.track &&
      (t - this.changed > 12 || floor(this.track / 2) !== zone)
    ) {
      this.changed = t;
      this.play(n);
    }
    const step = floor(r.stride / Math.PI);
    if (step !== this.step) {
      if (r.mode === STATE.GROUND && r.speed > 0.41)
        this.contact(r.surface, min(0.89, 0.23 + r.speed * 0.068));
      if (r.mode === STATE.CLIMB || r.mode === STATE.HANG) this.contact(3, 0.52, true);
      this.step = step;
    }
    if (r.serial === this.lastMove) return;
    this.lastMove = r.serial;
    if (
      r.event === MOVE.STUMBLE ||
      r.mode === STATE.ROLL ||
      (r.event >= MOVE.PRECISION_LAND && r.event <= MOVE.SLIDE_LAND)
    ) {
      this.contact(r.surface, min(2.2, r.impact * 0.093));
      if (r.impact > 12) this.strike(84, 0.48, 0.22, 26);
    }
    if (
      r.mode === STATE.VAULT ||
      r.mode === STATE.HANG ||
      r.mode === STATE.WALL ||
      r.mode === STATE.CLIMB ||
      r.mode === STATE.MANTLE
    ) {
      this.contact(r.surface, 0.95, true);
    }
    if (r.mode === STATE.AIR || r.mode === STATE.VAULT || r.mode === STATE.SWING) {
      this.strike(1740, 0.291, 0.153);
      this.strike(416, 0.36, 0.24, 0, 0.045);
      if (r.mode === STATE.SWING) this.strike(740, 0.22, 0.054, 293);
    }
    if (r.mode === STATE.SLIDE || r.mode === STATE.ROLL) this.strike(2384, 0.85, 0.24, 0, 0.0, 'highpass');
  }
  dispose() {
    this.destroyed = true;
    for (const l of this.layers) {
      l.element.pause();
      l.source.disconnect();
      l.gain.disconnect();
    }
    this.layers = [];
    void this.bus?.context.close();
  }
}
