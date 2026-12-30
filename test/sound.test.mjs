import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { browser, noChrome, NO_THREE } from "./browser.mjs";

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
});
