import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { makeRng, newHeightTest } from "../sim.mjs";
import { browser, noChrome, text, click, NO_THREE } from "./browser.mjs";

const READY = `document.querySelector("[data-say]").getAttribute("aria-disabled") === "false"`;

describe("the height test and real hunts, in Chrome", { skip: noChrome, timeout: 120000 }, () => {
  let chrome;
  before(async () => { chrome = await browser(); });
  after(() => chrome?.close());

  it("counts real hunts: any before the first test, and only owl-ear ones toward the 20", async () => {
    // Runs the page's own clock fast: each frame is 50 ms of hunting.
    const fast = `{ let now = 0; performance.now = () => now; window.requestAnimationFrame = (f) => setTimeout(() => f(now += 50)); const wait = setTimeout; window.setTimeout = (f, ms = 0) => wait(f, ms / 100); Math.random = () => 0.25; }`;
    const { above } = newHeightTest(makeRng(0.25 * 2 ** 32));
    const open = () => chrome.open({ block: NO_THREE, before: fast });
    const hunt = async (page, ears, times) => {
      await page.run(click(`[data-ears="${ears}"]`));
      for (let i = 0; i < times; i++) {
        await page.run(click("#go")); await page.until("document.getElementById('panel').hidden");
        await page.key("Enter", { keyCode: 13, text: "\r" });
        await page.until(`!document.getElementById("result").hidden`); await page.key("Escape");
      }
    };
    const take = async (page, right) => {
      await page.run(click("#height")); await page.until(`!document.getElementById("test").hidden`); await page.run(click("#begin"));
      for (const up of above) { await page.until(READY); await page.key(up === right ? "ArrowUp" : "ArrowDown"); }
      const score = await page.run(text("score")); await page.key("Escape"); return score;
    };
    const page = await open();
    assert.match(await take(page, false), /^0 of 40.*hunt 20 times with owl ears/);
    await hunt(page, "human", 20); await hunt(page, "owl", 19);
    assert.doesNotMatch(await take(page, true), /learned/, "19 owl hunts are not 20, whatever else was hunted");
    await hunt(page, "owl", 1);
    assert.match(await take(page, true), /^40 of 40.*That is 40 more than before you hunted.*you learned/);
    await page.close();
    const late = await open();
    assert.match(await late.run(text("menu")), /Take it before your first hunt/);
    await hunt(late, "human", 1);
    assert.match(await take(late, false), /already hunted before your first test/);
    await late.close();
  });
});
