import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { makeRng, newHeightTest } from "../sim.mjs";
import { browser, noChrome, sleep, text, click, NO_THREE, COUNT_SOUNDS } from "./browser.mjs";

const READY = `document.querySelector("[data-say]").getAttribute("aria-disabled") === "false"`;

describe("the height test, in Chrome", { skip: noChrome, timeout: 120000 }, () => {
  let chrome;
  before(async () => { chrome = await browser(); });
  after(() => chrome?.close());

  it("runs the height test by keyboard, and marks nothing until the end", async () => {
    const { above } = newHeightTest(makeRng(0.25 * 2 ** 32)); // the page will draw the same ones
    const page = await chrome.open({ block: NO_THREE, before: COUNT_SOUNDS + "Math.random = () => 0.25;" });
    const ready = `document.querySelector("[data-say]").getAttribute("aria-disabled") === "false"`, focused = "document.activeElement.id || document.activeElement.dataset.say";
    await page.run(`document.getElementById("height").focus()`);
    await page.key("Enter", { keyCode: 13, text: "\r" });
    await page.until(`!document.getElementById("test").hidden`);
    assert.equal(await page.run(focused), "begin");
    await page.key("Enter", { keyCode: 13, text: "\r" });
    for (let i = 1; i <= 40; i++) {
      await page.until(ready);
      assert.equal(await page.run(text("count")), `${i} of 40`);
      assert.equal(await page.run(text("score")), "");
      if (i === 1) {
        assert.ok(await page.run("sounds >= 4"));
        await page.key("ArrowLeft"); assert.equal(await page.run(ready), true, "other keys do not answer");
      }
      const key = above[i - 1] ? "ArrowUp" : "ArrowDown";
      await page.key(key); assert.equal(await page.run(ready), false);
      await page.key(key); // too soon: must not count
    }
    assert.match(await page.run(text("score")), /^40 of 40 right\. Guessing gets about 20, and 27 is a pass\. You passed/);
    assert.equal(await page.run(focused), "leave");
    await page.key("Enter", { keyCode: 13, text: "\r" });
    assert.match(await page.run(text("heights")), /^So far: \d+ of 40\.$/);
    await page.run(click("#height")); await page.until(`!document.getElementById("test").hidden`);
    await page.run(click("#begin")); await page.until(ready); await page.key("ArrowUp"); await page.key("Escape");
    assert.equal(await page.run(`document.getElementById("menu").hidden`), false);
    assert.match(await page.run(text("heights")), /^So far: \d+ of 40\.$/, "a test given up is not a result");
    await page.close();
  });

  it("does not run the height test in call mode", async () => {
    const page = await chrome.open({ hz: 16000, block: NO_THREE });
    await page.run(click("#height")); await sleep(300);
    assert.equal(await page.run(`document.getElementById("test").hidden`), true);
    assert.match(await page.run(text("warn")), /height test cannot run until then/);
    await page.close();
  });

  it("plays above as above and below as below, through owl ears", async () => {
    // Taps what goes to the headphones, and compares the ears above the 3500 Hz split.
    const tap = `{ const connect = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to, ...rest) {
      if (to === this.context.destination) { const split = this.context.createChannelSplitter(2); connect.call(this, split);
        window.ears = [0, 1].map((i) => { const hp = this.context.createBiquadFilter(), a = this.context.createAnalyser(); hp.type = "highpass"; hp.frequency.value = 5000; a.fftSize = 32768; connect.call(split, hp, i); connect.call(hp, a); return a; }); }
      return connect.call(this, to, ...rest); }; }
      window.loud = () => ears.map((a) => { const d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d); return Math.sqrt(d.reduce((t, v) => t + v * v, 0) / d.length); });`;
    const page = await chrome.open({ block: NO_THREE, before: tap });
    await page.run(click('[data-ears="human"]')); // the test must not follow this switch
    await page.run(click("#height")); await page.until(`!document.getElementById("test").hidden`);
    // One seed for the page's choices, and ordinary noise everywhere else.
    await page.run(`{ const random = Math.random; Math.random = () => 0.25; document.getElementById("begin").click(); Math.random = random; }`);
    const { above } = newHeightTest(makeRng(0.25 * 2 ** 32)), first = above.slice(0, 8);
    assert.ok(first.includes(true) && first.includes(false));
    for (const up of first) {
      await page.until(READY); await sleep(550);
      const [left, right] = await page.run("loud()"), db = 20 * Math.log10(right / left);
      assert.ok(Math.abs(db - (up ? 9.2 : -9.2)) < 3, `${up ? "above" : "below"}: ${db.toFixed(1)} dB louder on the right`);
      await page.key("ArrowUp");
    }
    await page.close();
  });
});
