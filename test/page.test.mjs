import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { browser, noChrome, sleep, HEADSET } from "./browser.mjs";

const text = (id) => `document.getElementById("${id}").textContent`;
const click = (selector) => `document.querySelector(${JSON.stringify(selector)}).click()`;
const NO_THREE = ["*unpkg.com*"], NO_WEBGL = `HTMLCanvasElement.prototype.getContext = ((get) => function (kind, ...rest) { return /webgl/.test(kind) ? null : get.call(this, kind, ...rest); })(HTMLCanvasElement.prototype.getContext);`;
/** Counts bursts of rustling: the only sounds the page makes with a 350 Hz high-pass. */
const COUNT_SOUNDS = `window.sounds = 0; { const start = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { if (!this.loop) sounds++; return start.apply(this, a); }; }`;

describe("the page, in Chrome", { skip: noChrome, timeout: 120000 }, () => {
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
