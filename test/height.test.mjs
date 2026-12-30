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
    // Adds up what goes to the headphones above the 3500 Hz split, on the audio thread and by the audio clock, so a slow
    // computer changes nothing.
    const tap = `{ const connect = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to, ...rest) {
      if (to === this.context.destination) {
        const code = 'registerProcessor("meter", class extends AudioWorkletProcessor { constructor() { super(); this.sum = [0, 0]; this.port.onmessage = () => this.port.postMessage({ sum: this.sum, at: currentTime }); } process([[l, r]]) { if (r) for (let i = 0; i < l.length; i++) { this.sum[0] += l[i] ** 2; this.sum[1] += r[i] ** 2; } return true; } })';
        window.tapped = this.context.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: "text/javascript" }))).then(() => {
          const hp = this.context.createBiquadFilter(), meter = new AudioWorkletNode(this.context, "meter"); hp.type = "highpass"; hp.frequency.value = 5000;
          connect.call(this, hp); connect.call(hp, meter);
          window.heard = () => new Promise((r) => { meter.port.onmessage = (e) => r(e.data); meter.port.postMessage(0); });
        });
      }
      return connect.call(this, to, ...rest); }; }`;
    const page = await chrome.open({ block: NO_THREE, before: tap });
    await page.run(click('[data-ears="human"]')); // the test must not follow this switch
    await page.run(click("#height")); await page.until(`!document.getElementById("test").hidden`);
    await page.run("tapped");
    // One seed for the page's choices, and ordinary noise everywhere else.
    await page.run(`{ const random = Math.random; Math.random = () => 0.25; document.getElementById("begin").click(); Math.random = random; }`);
    const { above } = newHeightTest(makeRng(0.25 * 2 ** 32)), first = above.slice(0, 8);
    assert.ok(first.includes(true) && first.includes(false));
    let before = await page.run("heard()");
    for (const up of first) {
      await page.until(READY);
      const { at } = await page.run("heard()"); let after; // the rustle is due within 0.1 s of this, and lasts under 1 s
      do after = await page.run("heard()"); while (after.at < at + 1.2);
      const [left, right] = after.sum.map((v, i) => v - before.sum[i]), db = 10 * Math.log10(right / left);
      before = after;
      assert.ok(Math.abs(db - (up ? 9.2 : -9.2)) < 3, `${up ? "above" : "below"}: ${db.toFixed(1)} dB louder on the right`);
      await page.key("ArrowUp");
    }
    await page.close();
  });
});
