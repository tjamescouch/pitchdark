import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { browser, noChrome, sleep, text, click, NO_THREE, NO_WEBGL, COUNT_SOUNDS } from "./browser.mjs";

describe("the page without its picture, in Chrome", { skip: noChrome, timeout: 120000 }, () => {
  let chrome;
  before(async () => { chrome = await browser(); });
  after(() => chrome?.close());

  for (const [name, how] of [["Three.js cannot be loaded", { block: NO_THREE }], ["WebGL is unavailable", { before: NO_WEBGL }]]) {
    it(`still plays, in words, when ${name}`, async () => {
      const page = await chrome.open({ ...how, before: COUNT_SOUNDS + (how.before ?? "") });
      await page.until(`/words only/.test(${text("picture")})`);
      await page.run(click('[data-hear="above"]'));
      await page.until("sounds >= 12");
      await page.run(click("#go"));
      await page.until("document.getElementById('panel').hidden");
      await sleep(100); await page.click(600, 400); // take off
      await page.until(`!document.getElementById("result").hidden`);
      assert.match(await page.run(text("result")), /^(Missed by|Caught it,) \d+\.\d m.*At take-off your aim was .+\.$/);
      assert.equal(await page.run(`document.querySelectorAll("canvas").length && getComputedStyle(document.querySelector("canvas")).visibility === "visible"`) || false, false);
      await sleep(1000); await page.click(600, 400);
      await page.until(`document.getElementById("result").hidden`); // the next hunt
      await page.run(`dispatchEvent(new KeyboardEvent("keydown", { code: "Escape" }))`);
      assert.match(await page.run(text("tally")), /of 1 caught/);
      await page.close();
    });
  }

  it("plays a whole hunt by keyboard", async () => {
    const page = await chrome.open({ block: NO_THREE, before: "Math.random = () => 0.25;" }), enter = () => page.key("Enter", { keyCode: 13, text: "\r" });
    const aim = async (hold) => {
      await page.until("document.getElementById('panel').hidden");
      await page.run(`dispatchEvent(new KeyboardEvent("keydown", { code: "${hold}" }))`); await sleep(500);
      await page.run(`dispatchEvent(new KeyboardEvent("keyup", { code: "${hold}" }))`);
      await enter(); await page.until(`!document.getElementById("result").hidden`);
      return page.run(text("result"));
    };
    await page.run(`document.getElementById("go").focus()`); await enter();
    const left = await aim("ArrowLeft");
    await sleep(1000); await enter();
    await page.until(`document.getElementById("result").hidden`);
    const right = await aim("ArrowRight"); // the same mouse, looked at from further right
    const degrees = (t) => { const m = /(\d+)° too far (left|right)/.exec(t); return m ? (m[2] === "right" ? 1 : -1) * m[1] : 0; };
    const moved = ((degrees(right) - degrees(left)) % 360 + 360) % 360;
    assert.ok(moved > 10 && moved < 170, `${left} / ${right}`);
    await page.key("Escape"); assert.match(await page.run(text("tally")), /of 2 caught/);
    assert.deepEqual(page.complaints, []);
    await page.close();
  });
});
