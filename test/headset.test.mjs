import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { browser, noChrome, sleep, text, click, HEADSET } from "./browser.mjs";

const SMALL = { width: 200, height: 150 }; // drawn without a graphics card, so keep it quick
/** Every matrix the picture is drawn with: they change only if something in it, or the camera, moves. */
const WATCH = `window.matrices = new Set(); { const set = WebGL2RenderingContext.prototype.uniformMatrix4fv; WebGL2RenderingContext.prototype.uniformMatrix4fv = function (at, flip, m, ...rest) { matrices.add(Array.from(m).join()); return set.call(this, at, flip, m, ...rest); }; }`;

describe("the picture and the headset, in Chrome", { skip: noChrome, timeout: 120000 }, () => {
  let chrome;
  before(async () => { chrome = await browser(); });
  after(() => chrome?.close());

  it("draws the strike when Three.js loads, and nothing before it", async () => {
    const page = await chrome.open(SMALL), shown = `getComputedStyle(document.querySelector("canvas")).visibility`;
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
      const page = await chrome.open({ reducedMotion, before: WATCH, ...SMALL });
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

  it("holds the first hunt when headphones are in call mode, on the page and in VR", async () => {
    for (const [button, label] of [["go", "Hunt anyway"], ["vr", "Hunt in VR anyway"]]) {
      const page = await chrome.open({ hz: 16000, before: HEADSET, ...SMALL });
      await page.until(`!document.getElementById("vr").hidden`);
      await page.run(click(`#${button}`)); await sleep(300);
      assert.match(await page.run(text("warn")), /low-quality call mode/);
      assert.equal(await page.run("fakeXR.asked"), 0, "VR has not started");
      assert.equal(await page.run("document.getElementById('panel').hidden"), false, "no hunt has started");
      assert.equal(await page.run(text(button)), label);
      await page.run(click(`#${button}`));
      await page.until("document.getElementById('panel').hidden");
      if (button === "vr") {
        assert.equal(await page.run("fakeXR.asked"), 1);
        assert.match(await page.run("fakeXR.said.join('|')"), /Low-quality headphones: height will be hard to hear/, "the card says so too");
      }
      await page.close();
    }
  });

  it("plays a hunt in an emulated headset, and does not warn about good headphones", async () => {
    const page = await chrome.open({ before: HEADSET, ...SMALL });
    await page.until(`!document.getElementById("vr").hidden`);
    await page.run(click("#vr"));
    await page.until("document.getElementById('panel').hidden");
    assert.equal(await page.run("fakeXR.said.join('|')"), "Listen. Turn your head.|Trigger or pinch to take off.");
    await sleep(200); await page.run("fakeXR.said.length = 0; fakeXR.pull()");
    await page.until("fakeXR.said.length > 0");
    assert.match(await page.run("fakeXR.said.join('|')"), /^(Missed by|Caught it,) \d+\.\d m.*\|At take-off your aim was .*\|Trigger or pinch to hunt again\.$/);
    await page.run("fakeXR.session.end()");
    await page.until("!document.getElementById('panel').hidden");
    assert.deepEqual(page.complaints, []);
    await page.close();
  });
});
