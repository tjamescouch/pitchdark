import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { browser, noChrome, sleep, text, click, HEADSET } from "./browser.mjs";

describe("the picture and the headset, in Chrome", { skip: noChrome, timeout: 120000 }, () => {
  let chrome;
  before(async () => { chrome = await browser(); });
  after(() => chrome?.close());

  it("draws the strike when Three.js loads, and nothing before it", async () => {
    const page = await chrome.open(), shown = `getComputedStyle(document.querySelector("canvas")).visibility`;
    await page.until(`!!document.querySelector("canvas")`);
    assert.equal(await page.run(text("picture")), "");
    await page.run(click("#go"));
    await page.until("document.getElementById('panel').hidden");
    await sleep(100); await page.click(600, 400);
    await page.until(`/Steer/.test(${text("hint")})`);
    assert.equal(await page.run(shown), "hidden");
    await page.until(`!document.getElementById("result").hidden`);
    assert.equal(await page.run(shown), "visible");
    assert.deepEqual(page.complaints, []);
    await page.close();
  });

  it("holds the picture still after a strike when asked for reduced motion", async () => {
    for (const reducedMotion of [true, false]) {
      const page = await chrome.open({ reducedMotion });
      await page.until(`!!document.querySelector("canvas")`);
      await page.run(click("#go")); await page.until("document.getElementById('panel').hidden");
      await sleep(100); await page.click(600, 400);
      await page.until(`!document.getElementById("result").hidden`); await sleep(2000); // the moon is up
      const before = await page.picture(); await sleep(1000);
      assert.equal(before.equals(await page.picture()), reducedMotion);
      await page.close();
    }
  });

  it("holds the first hunt when headphones are in call mode, on the page and in VR", async () => {
    for (const [button, label] of [["go", "Hunt anyway"], ["vr", "Hunt in VR anyway"]]) {
      const page = await chrome.open({ hz: 16000, before: HEADSET });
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
    const page = await chrome.open({ before: HEADSET });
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
