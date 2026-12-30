import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { browser, noChrome, sleep, text, click, SMALL, FEW_BLADES } from "./browser.mjs";

/** Every matrix the picture is drawn with: they change only if something in it, or the camera, moves. */
const WATCH = `window.matrices = new Set(); { const set = WebGL2RenderingContext.prototype.uniformMatrix4fv; WebGL2RenderingContext.prototype.uniformMatrix4fv = function (at, flip, m, ...rest) { matrices.add(Array.from(m).join()); return set.call(this, at, flip, m, ...rest); }; }`;

describe("the picture, in Chrome", { skip: noChrome, timeout: 120000 }, () => {
  let chrome;
  before(async () => { chrome = await browser(); });
  after(() => chrome?.close());

  it("draws the strike when Three.js loads, and nothing before it", async () => {
    const page = await chrome.open({ before: FEW_BLADES, ...SMALL }), shown = `getComputedStyle(document.querySelector("canvas")).visibility`;
    await page.until(`!!document.querySelector("canvas")`);
    assert.equal(await page.run(text("picture")), "");
    await page.run(click("#go"));
    await page.until("document.getElementById('panel').hidden");
    await sleep(100); await page.click(100, 75);
    await page.until(`/Steer/.test(${text("hint")})`);
    assert.equal(await page.run(shown), "hidden");
    await page.until(`!document.getElementById("result").hidden`);
    assert.equal(await page.run(shown), "visible");
    assert.deepEqual(page.complaints, []);
    await page.close();
  });

  it("holds the picture still after a strike when asked for reduced motion", async () => {
    for (const reducedMotion of [true, false]) {
      const page = await chrome.open({ reducedMotion, before: FEW_BLADES + WATCH, ...SMALL });
      await page.until(`!!document.querySelector("canvas")`);
      await page.run(click("#go")); await page.until("document.getElementById('panel').hidden");
      await sleep(100); await page.click(100, 75);
      await page.until(`!document.getElementById("result").hidden`); await sleep(1000); // the moon is up
      const drawn = async () => { await page.run("matrices.clear()"); await sleep(500); await page.until("matrices.size > 0"); return page.run("[...matrices].sort().join()"); };
      await drawn(); // a frame half drawn when the count began
      assert.equal(await drawn() === await drawn(), reducedMotion);
      await page.close();
    }
  });
});
