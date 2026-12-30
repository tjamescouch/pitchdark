import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { makeRng, newHeightTest } from "../sim.mjs";
import { browser, noChrome, sleep, text, click, NO_THREE, COUNT_SOUNDS } from "./browser.mjs";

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
});
