// Pitch Dark: sound. Everything is synthesised here; which ear gets what is decided by earCues in sim.mjs.
import { earCues, airPath } from "./sim.mjs";

export const SPLIT_HZ = 3500;
/** Below this, a headset has no crisp top left to carry height. Bluetooth drops to 16000 while its microphone is on. */
export const MIN_SAMPLE_RATE = 32000;
/** How strongly grass throws a sound back, from 0 to 1. */
const BOUNCE = 0.5;

/** A sound source heard by one of two pairs of ears: "owl" (earCues) or "human" (the browser's HRTF panner). */
export function makeSource(ctx, out) {
  const input = ctx.createGain(), air = ctx.createBiquadFilter(), level = ctx.createGain();
  const open = Math.min(16000, ctx.sampleRate * 0.49);
  air.type = "lowpass"; air.Q.value = 0; air.frequency.value = open;
  // The way through the air comes before the ears, so it is the same for both of them and leaves every ear cue alone.
  const travel = ctx.createDelay(1), direct = ctx.createGain(), echo = ctx.createDelay(0.01), bounce = ctx.createGain();
  bounce.gain.value = 0;
  input.connect(travel).connect(direct).connect(air);
  travel.connect(echo).connect(bounce).connect(air);
  air.connect(level);

  const owl = ctx.createGain(), human = ctx.createGain();
  human.gain.value = 0;
  level.connect(owl); level.connect(human);

  const merge = ctx.createChannelMerger(2);
  // Two filters in a row each, so the bands stay apart.
  const band = (type) => {
    const a = ctx.createBiquadFilter(), b = ctx.createBiquadFilter();
    for (const f of [a, b]) { f.type = type; f.frequency.value = SPLIT_HZ; f.Q.value = -3.01; }
    owl.connect(a).connect(b);
    return b;
  };
  const low = band("lowpass"), high = band("highpass");
  const ear = (channel) => {
    const l = ctx.createGain(), h = ctx.createGain(), d = ctx.createDelay(0.01);
    low.connect(l).connect(d); high.connect(h).connect(d);
    d.connect(merge, 0, channel);
    return { l: l.gain, h: h.gain, d: d.delayTime };
  };
  const L = ear(0), R = ear(1);
  merge.connect(out);

  const pan = ctx.createPanner();
  pan.panningModel = "HRTF"; pan.rolloffFactor = 0;
  human.connect(pan).connect(out);

  return {
    input,
    /** head: result of toHead. Pass glide 0 to jump at once. rise: height above the sound, or null for no ground. */
    place(head, ears, glide = 0.012, rise = null) {
      const c = earCues(head), now = ctx.currentTime;
      const set = (p, v) => { if (glide) p.setTargetAtTime(v, now, glide); else p.setValueAtTime(v, now); };
      set(L.d, c.delayL); set(R.d, c.delayR);
      set(L.l, c.lowL); set(R.l, c.lowR); set(L.h, c.highL); set(R.h, c.highR);
      const path = airPath(head.dist, rise ?? 0), whole = rise === null ? 1 : 1 / Math.hypot(1, BOUNCE); // the bounce adds no loudness on average
      set(direct.gain, whole); set(bounce.gain, rise === null ? 0 : BOUNCE * whole); set(echo.delayTime, path.echo);
      if (glide) travel.delayTime.setTargetAtTime(path.delay, now, 0.05); else travel.delayTime.setValueAtTime(path.delay, now); // slower, so pitch slides
      const owlOn = ears !== "human";
      set(owl.gain, owlOn ? 1 : 0); set(human.gain, owlOn ? 0 : 1);
      set(air.frequency, owlOn ? Math.min(open, c.behindHz) : open);
      set(level.gain, Math.min(3, 9 / Math.max(1, head.dist)));
      set(pan.positionX, head.right); set(pan.positionY, head.up); set(pan.positionZ, -head.ahead);
    },
  };
}

export function noiseBuffer(ctx, seconds = 2, random = Math.random) {
  const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = random() * 2 - 1;
  return b;
}

/** Dry grass: a handful of short crackles with both low and high content, because each ear cue needs its own band. */
export function rustle(ctx, noise, dest, at = ctx.currentTime, random = Math.random) {
  const n = 4 + Math.floor(random() * 5);
  let t = at + 0.01;
  for (let i = 0; i < n; i++) {
    const src = ctx.createBufferSource(), g = ctx.createGain(), hp = ctx.createBiquadFilter();
    const len = 0.018 + random() * 0.05;
    src.buffer = noise; hp.type = "highpass"; hp.frequency.value = 350;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.25 + random() * 0.3, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    src.connect(hp).connect(g).connect(dest);
    src.start(t, random() * (noise.duration - 0.2), len + 0.01);
    t += len * 0.6 + random() * 0.05;
  }
}

/** Centred, low sounds made by the owl itself. */
export function whoosh(ctx, noise, dest, { hz = 420, peak = 0.5, len = 0.24 } = {}) {
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
  src.buffer = noise; f.type = "bandpass"; f.frequency.value = hz; f.Q.value = 0.5;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + len * 0.35);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  src.connect(f).connect(g).connect(dest);
  src.start(t, Math.random(), len + 0.02);
}

/** Steady filtered noise whose loudness is set from outside: night air, and the rush of a glide. */
export function drone(ctx, noise, dest, hz) {
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noise; src.loop = true; f.type = "lowpass"; f.frequency.value = hz; g.gain.value = 0;
  src.connect(f).connect(g).connect(dest); src.start();
  return g.gain;
}
