let context: AudioContext | null = null;

/** Browsers only allow sound after a tap on this page, so the TV splash calls this from its click. */
export function unlockAudio(): void {
  context ??= new AudioContext();
  void context.resume();
}

type Tone = { freq: number; at: number; length: number; type?: OscillatorType; gain?: number; slideTo?: number; vibrato?: number };

function play(tones: Tone[]): void {
  if (!context || context.state !== 'running') return;
  const ctx = context;
  const start = ctx.currentTime + 0.02;
  for (const tone of tones) {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const t0 = start + tone.at;
    const t1 = t0 + tone.length;
    osc.type = tone.type ?? 'triangle';
    osc.frequency.setValueAtTime(tone.freq, t0);
    if (tone.slideTo) osc.frequency.exponentialRampToValueAtTime(tone.slideTo, t1);
    if (tone.vibrato) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = tone.vibrato;
      depth.gain.value = tone.freq * 0.06;
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(t0);
      lfo.stop(t1);
    }
    const peak = tone.gain ?? 0.22;
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(peak, t0 + 0.015);
    amp.gain.setValueAtTime(peak, Math.max(t0 + 0.015, t1 - 0.06));
    amp.gain.exponentialRampToValueAtTime(0.0001, t1);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t1 + 0.02);
  }
}

export const sounds = {
  tick: () =>
    play([
      { freq: 587, at: 0, length: 0.16 },
      { freq: 1174, at: 0, length: 0.1, gain: 0.08 },
    ]),
  go: () =>
    play([
      { freq: 784, at: 0, length: 0.5 },
      { freq: 988, at: 0, length: 0.5, gain: 0.16 },
      { freq: 1175, at: 0.08, length: 0.5, gain: 0.14 },
    ]),
  whistle: () =>
    play([
      { freq: 2350, at: 0, length: 0.28, type: 'sine', vibrato: 38, gain: 0.2 },
      { freq: 2350, at: 0.36, length: 0.75, type: 'sine', vibrato: 38, gain: 0.2, slideTo: 2100 },
    ]),
  fanfare: () =>
    play([
      { freq: 523, at: 0, length: 0.16 },
      { freq: 659, at: 0.16, length: 0.16 },
      { freq: 784, at: 0.32, length: 0.16 },
      { freq: 1047, at: 0.48, length: 0.6 },
      { freq: 784, at: 0.48, length: 0.6, gain: 0.12 },
    ]),
  pop: () => play([{ freq: 440, at: 0, length: 0.12, slideTo: 880 }]),
} as const;
