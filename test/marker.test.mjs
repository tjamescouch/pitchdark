import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { browser, noChrome, sleep, text, click, HEADSET, FEW_BLADES } from "./browser.mjs";

/** The most things drawn in one frame since it was last set to 0. */
const COUNT_DRAWS = `window.most = 0; { let now = 0; const P = WebGL2RenderingContext.prototype;
  for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) { const draw = P[name]; P[name] = function (...a) { most = Math.max(most, ++now); return draw.apply(this, a); }; }
  const clear = P.clear; P.clear = function (...a) { now = 0; return clear.apply(this, a); }; }`;

describe("the marker over the mouse, in Chrome", { skip: noChrome, timeout: 120000 }, () => {
  let chrome;
  before(async () => { chrome = await browser(); });
  after(() => chrome?.close());

  it("marks the mouse after the strike, however far, and never during the hunt", async () => {
    for (const vr of [false, true]) {
      const page = await chrome.open({ before: FEW_BLADES + COUNT_DRAWS + (vr ? HEADSET : ""), width: 500, height: 500 });
      const marked = async () => page.run(`(async () => { const i = new Image(); i.src = "data:image/png;base64,${(await page.picture()).toString("base64")}"; await i.decode();
        const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0;
        for (let p = 0; p < d.length; p += 4) if (Math.abs(d[p] - 0x67) < 12 && Math.abs(d[p + 1] - 0xe8) < 12 && Math.abs(d[p + 2] - 0xf9) < 12) n++;
        return n; })()`);
      await page.until(vr ? `!document.getElementById("vr").hidden` : `!!document.querySelector("canvas")`);
      await page.run(click(vr ? "#vr" : "#go")); await page.until("document.getElementById('panel').hidden");
      // Show the canvas, which is hidden until the strike, to see what is really drawn on it in the dark.
      await page.run(`document.querySelector("canvas").style.visibility = "visible"`);
      assert.equal(await marked(), 0, "nothing marks the mouse in the dark");
      if (vr) {
        await page.run("most = 0"); await page.until("most > 0");
        assert.equal(await page.run("most"), 1, "in a headset, only the card of words is drawn in the dark");
        await page.run("fakeXR.pull()");
      }
      else { // up and away, for a long miss
        await page.run(`for (const code of ["ArrowUp", "Space"]) dispatchEvent(new KeyboardEvent("keydown", { code }))`); await sleep(400);
        await page.key("Enter", { keyCode: 13, text: "\r" }); await sleep(5000); await page.run(`dispatchEvent(new Event("blur"))`);
      }
      await page.until(`!document.getElementById("result").hidden`, 40000); await sleep(1000);
      if (vr) assert.ok(await page.run("most") > 5, "the whole scene is drawn after the strike");
      else {
        assert.ok(await page.run(`parseFloat(/[\\d.]+/.exec(document.getElementById("result").textContent)[0])`) > 15, await page.run(text("result")));
        const seen = await marked(); assert.ok(seen > 40, `${seen} pixels of marker`);
      }
      await page.close();
    }
  });
});
