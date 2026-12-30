import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { airPath, newHunt } from "../sim.mjs";
import { browser, noChrome, click, NO_THREE } from "./browser.mjs";

describe("moving sound, in Chrome", { skip: noChrome, timeout: 120000 }, () => {
  let chrome;
  before(async () => { chrome = await browser(); });
  after(() => chrome?.close());

  it("raises the pitch when closing in, and combs a sound with its bounce", async () => {
    const page = await chrome.open({ block: NO_THREE });
    // Plays a steady tone from a moving mouse through the game's own ears, and measures what the left one gets.
    const hear = (o) => page.run(`(async ({ hz, dist, speed, rise, ears }) => {
      const { makeSource } = await import("/audio.mjs"), ctx = new OfflineAudioContext(2, 48000, 48000), tone = ctx.createOscillator();
      const prey = makeSource(ctx, ctx.destination), place = (t, glide) => prey.place({ right: 0, up: 0, ahead: 1, dist: dist - speed * t }, ears, glide, rise);
      tone.frequency.value = hz; tone.connect(prey.input); tone.start(); place(0, 0);
      for (let i = 1; i < 60; i++) ctx.suspend(i / 60).then(() => { place(ctx.currentTime); ctx.resume(); });
      const d = (await ctx.startRendering()).getChannelData(0).subarray(24000);
      let up = [], power = 0;
      for (let i = 1; i < d.length; i++) { power += d[i] ** 2; if (d[i - 1] < 0 && d[i] >= 0) up.push(i - d[i] / (d[i] - d[i - 1])); }
      return { hz: (up.length - 1) * 48000 / (up.at(-1) - up[0]), level: Math.sqrt(power / d.length) };
    })(${JSON.stringify({ speed: 0, dist: 15, rise: null, ears: "owl", ...o })})`);
    for (const ears of ["owl", "human"]) for (const speed of [10, -10, 0]) {
      const got = (await hear({ hz: 1000, speed, ears })).hz, want = 1000 * (1 + speed / 343);
      assert.ok(Math.abs(got - want) < 1, `${ears} ears, closing at ${speed} m/s: ${got} Hz, not ${want}`);
    }
    const gain = async (hz, rise) => (await hear({ hz, rise })).level / (await hear({ hz })).level;
    const notch = 343 / 0.16; // half a wave longer
    assert.ok(Math.abs(await gain(notch, 15) - 0.5 / Math.sqrt(1.25)) < 0.01, "from straight above, this pitch nearly cancels");
    assert.ok(Math.abs(await gain(notch * 2, 15) - 1.5 / Math.sqrt(1.25)) < 0.02, "and twice it adds up (Chrome's delay line dulls it by about 1%)");
    assert.ok(await gain(notch, 3) > 1.2, "a shallow glide leaves it alone");
    await page.close();
  });

  it("links a real hunt to its reflection", async () => {
    const spy = `window.made = []; { const P = BaseAudioContext.prototype, delay = P.createDelay, connect = AudioNode.prototype.connect, slide = AudioParam.prototype.setTargetAtTime;
      P.createDelay = function (most) { const d = delay.call(this, most); d.most = most; made.push(d); return d; };
      AudioNode.prototype.connect = function (to, ...rest) { (this.into ??= []).push(to); return connect.call(this, to, ...rest); };
      AudioParam.prototype.setTargetAtTime = function (v, ...rest) { this.last = v; return slide.call(this, v, ...rest); }; } Math.random = () => 0.25;`;
    const page = await chrome.open({ block: NO_THREE, before: spy });
    await page.run(click("#go")); await page.until("document.getElementById('panel').hidden && made.find((d) => d.most === 1).delayTime.last > 0");
    const got = await page.run(`(() => { const travel = made.find((d) => d.most === 1), echo = travel.into.find((n) => n.delayTime), bounce = echo.into[0];
      return { delay: travel.delayTime.last, echo: echo.delayTime.last, bounce: bounce.gain.last }; })()`);
    const { owl, mouse } = newHunt(0.25 * 2 ** 32), [x, y, z] = owl.pos.map((v, i) => v - mouse.pos[i]), dist = Math.hypot(x, y, z), want = airPath(dist, y);
    assert.ok(Math.abs(got.delay / want.delay - 1) < 0.03, `${got.delay} s on the way, not ${want.delay}`);
    assert.ok(Math.abs(got.echo / want.echo - 1) < 0.05, `the bounce is ${got.echo} s late, not ${want.echo}`);
    assert.ok(Math.abs(got.bounce - 0.5 / Math.sqrt(1.25)) < 1e-6);
    await page.close();
  });

  it("never passes full scale, leaves ordinary rustles alone, and adds the loudness the spec says", async () => {
    const page = await chrome.open({ block: NO_THREE });
    const got = await page.run(`(async () => {
      const { makeOutput, makeSource, noiseBuffer, rustle, whoosh } = await import("/audio.mjs"), { makeRng } = await import("/sim.mjs");
      const render = async (output, fill, seconds = 30) => { const ctx = new OfflineAudioContext(2, 48000 * seconds, 48000); fill(ctx, output(ctx)); const r = await ctx.startRendering(); return [r.getChannelData(0), r.getChannelData(1)]; };
      const plain = (ctx) => { const l = ctx.createDynamicsCompressor(), g = ctx.createGain(); l.threshold.value = -6; l.ratio.value = 12; g.gain.value = 1; l.connect(g).connect(ctx.destination); return l; };
      const rustles = (dist, up, rise) => (ctx, out) => {
        const rng = makeRng(1), noise = noiseBuffer(ctx, 2, rng), prey = makeSource(ctx, out);
        prey.place({ right: 0, up, ahead: Math.sqrt(1 - up * up), dist }, "owl", 0, rise);
        for (let i = 0; i < 50; i++) rustle(ctx, noise, prey.input, i * 0.6, rng);
        if (dist < 9) whoosh(ctx, noise, out, { peak: 0.9 });
      };
      const peak = (d) => d.flatMap((c) => c.reduce((m, v) => Math.max(m, Math.abs(v)), 0)).reduce((a, b) => Math.max(a, b));
      const change = (a, b) => Math.max(...a.map((c, i) => c.reduce((m, v, j) => Math.max(m, Math.abs(v - b[i][j])), 0)));
      const power = (d) => d[0].subarray(4800).reduce((t, v) => t + v * v, 0);
      const louder = async (rise) => { const go = (r) => render((ctx) => ctx.destination, (ctx, out) => {
        const prey = makeSource(ctx, out), src = ctx.createBufferSource(), hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 350;
        src.buffer = noiseBuffer(ctx, 2, makeRng(2)); src.connect(hp).connect(prey.input); src.start(); prey.place({ right: 0, up: 0, ahead: 1, dist: 15 }, "owl", 0, r); }, 2);
        return 10 * Math.log10(power(await go(rise)) / power(await go(null))); };
      const ordinary = [];
      for (const [dist, rise] of [[9, null], [9, 8], [15, 9]]) ordinary.push(change(await render(makeOutput, rustles(dist, 0, rise)), await render(plain, rustles(dist, 0, rise))));
      return { close: peak(await render(makeOutput, rustles(1, 0.5, 0.8))), before: peak(await render(plain, rustles(1, 0.5, 0.8))), ordinary, low: await louder(0.5), high: [await louder(3), await louder(6), await louder(9), await louder(14)] };
    })()`);
    assert.ok(got.before > 1.5 && got.close <= 1 && got.close > 0.9, `the closest rustles peak at ${got.close}, from ${got.before}`);
    assert.ok(got.ordinary.every((v) => v < 0.001), `ordinary rustles change by ${got.ordinary}`);
    assert.ok(Math.abs(got.low - 1.9) < 0.2 && got.high.every((v) => Math.abs(v) < 0.8), `${got.low} dB low down, ${got.high} dB higher up`);
    await page.close();
  });
});
