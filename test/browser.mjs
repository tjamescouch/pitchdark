// Drives the real page in a headless Chrome, for tests. Nothing to install: it needs Chrome on this computer, and says so if not.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const CHROME = [process.env.CHROME, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => p && existsSync(p));
export const noChrome = CHROME ? false : "no Chrome found; set CHROME to its path";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Opens Chrome and serves the page. open() gives a fresh tab; close() stops both. */
export async function browser() {
  const types = { ".html": "text/html", ".mjs": "text/javascript" };
  const server = createServer((req, res) => {
    const path = join(root, normalize(new URL(req.url, "http://x").pathname).replace(/\/$/, "/index.html"));
    try { const body = readFileSync(path); res.writeHead(200, { "content-type": types[extname(path)] ?? "text/plain" }); res.end(body); }
    catch { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const profile = mkdtempSync(join(tmpdir(), "pitchdark-"));
  const chrome = spawn(CHROME, ["--headless=new", "--no-sandbox", "--disable-dev-shm-usage", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--disable-audio-output", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const gone = new Promise((r) => chrome.once("exit", r));
  let log = "", listening = false;
  const address = await new Promise((resolve, reject) => {
    chrome.stderr.on("data", (d) => {
      log = (log + d).slice(-4000);
      if (!listening) { const m = /DevTools listening on (ws:\S+)/.exec(log); if (m) { listening = true; resolve(m[1]); } }
    });
    chrome.once("exit", () => reject(new Error(`Chrome stopped: ${log}`)));
  });
  const ws = new WebSocket(address);
  await new Promise((r, reject) => { ws.onopen = r; ws.onerror = () => reject(new Error(`Chrome WebSocket failed: ${log}`)); });
  const waiting = new Map(), tabs = new Map(); let id = 0;
  const drop = (why, sessionId) => {
    for (const [k, w] of waiting) if (!sessionId || w.sessionId === sessionId) { waiting.delete(k); w.reject(new Error(why)); }
  };
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (!m.id) {
      if (m.method === "Inspector.targetCrashed" && m.sessionId) drop(`Chrome tab crashed: ${log}`, m.sessionId);
      if (m.method === "Target.detachedFromTarget" && m.params?.sessionId) { tabs.delete(m.params.sessionId); drop("Chrome tab closed", m.params.sessionId); }
      return void tabs.get(m.sessionId)?.(m);
    }
    const w = waiting.get(m.id); if (!w) return; waiting.delete(m.id);
    if (m.error) w.reject(new Error(m.error.message)); else w.resolve(m.result);
  };
  ws.onclose = () => drop("Chrome connection closed");
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    if (ws.readyState !== WebSocket.OPEN) return reject(new Error("Chrome connection closed"));
    waiting.set(++id, { resolve, reject, sessionId }); ws.send(JSON.stringify({ id, method, params, sessionId }));
  });

  /** hz: what the headphones run at, whatever this computer is really playing through. 16000 is Bluetooth call mode.
   *  before: script run ahead of the page's own. block: URL patterns that fail to load. */
  async function open({ hz = 48000, before = "", block = [], width = 1280, height = 800, reducedMotion = false } = {}) {
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    const to = (method, params) => send(method, params, sessionId), complaints = [];
    tabs.set(sessionId, ({ method, params }) => {
      if (method === "Runtime.exceptionThrown") complaints.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
      if (method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(params.type)) complaints.push(params.args.map((a) => a.value ?? a.description).join(" "));
      if (method === "Log.entryAdded" && params.entry.level === "error") complaints.push(`${params.entry.text} ${params.entry.url ?? ""}`);
    });
    await Promise.all(["Page", "Runtime", "Log", "Network"].map((d) => to(`${d}.enable`)));
    await to("Network.setBlockedURLs", { urls: block });
    await to("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    await to("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: reducedMotion ? "reduce" : "" }] });
    const headphones = `window.AudioContext = class extends AudioContext { constructor(o) { super({ ...o, sampleRate: ${hz} }); } };`;
    await to("Page.addScriptToEvaluateOnNewDocument", { source: headphones + before });
    const page = {
      complaints,
      async run(expression) { // as if inside a click, so sound and VR may start
        const r = await to("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, userGesture: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
        return r.result.value;
      },
      async until(expression, ms = 20000) {
        for (const end = Date.now() + ms; Date.now() < end; await sleep(30)) if (await page.run(expression)) return;
        throw new Error(`never became true: ${expression}\n${complaints.join("\n")}`);
      },
      async key(key, { code = key, keyCode = 0, text } = {}) {
        await to("Input.dispatchKeyEvent", { type: text ? "keyDown" : "rawKeyDown", key, code, windowsVirtualKeyCode: keyCode, text });
        await to("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: keyCode });
      },
      async click(x, y) {
        for (const type of ["mousePressed", "mouseReleased"]) await to("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
      },
      async picture() { return Buffer.from((await to("Page.captureScreenshot", { format: "png" })).data, "base64"); },
      close: () => send("Target.closeTarget", { targetId }),
    };
    await to("Page.navigate", { url: `http://127.0.0.1:${server.address().port}/` });
    await page.until(`document.readyState === "complete" && !!document.getElementById("go")?.onclick`);
    return page;
  }
  async function close() {
    send("Browser.close").catch(() => {}); // lets its helper processes finish writing first
    let wait; await Promise.race([gone, new Promise((r) => { wait = setTimeout(r, 5000); })]); clearTimeout(wait);
    chrome.kill(); await gone; chrome.stderr.destroy(); ws.close(); server.close();
    for (let i = 0; i < 50; i++) {
      try { return rmSync(profile, { recursive: true, force: true }); } catch { await sleep(100); } // a helper is still writing
    }
    console.warn(`left behind: ${profile}`);
  }
  return { open, close };
}


/** Just enough of a headset for Three.js: one eye, looking level, drawing to the page's own canvas. fakeXR.pull() pulls the trigger. */
export const HEADSET = `(() => {
  const at = (y = 0) => ({ position: { x: 0, y, z: 0 }, orientation: fakeXR.head, matrix: new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,y,0,1]),
    inverse: { matrix: new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,-y,0,1]) } });
  const f = 1 / Math.tan(0.7), projectionMatrix = new Float32Array([f,0,0,0, 0,f,0,0, 0,0,-1,-1, 0,0,-0.2,0]);
  window.fakeXR = { asked: 0, said: [], head: { x: 0, y: 0, z: 0, w: 1 }, pull() { this.session.dispatchEvent(new Event("select")); } };
  const write = CanvasRenderingContext2D.prototype.fillText; // the card, and the marker drawn once while the page loads
  CanvasRenderingContext2D.prototype.fillText = function (t, ...rest) { if (t !== "mouse") fakeXR.said.push(t); return write.call(this, t, ...rest); };
  window.XRWebGLLayer = class { constructor(s, gl) { this.framebuffer = null; this.framebufferWidth = gl.drawingBufferWidth; this.framebufferHeight = gl.drawingBufferHeight; }
    getViewport() { return { x: 0, y: 0, width: this.framebufferWidth, height: this.framebufferHeight }; } };
  WebGL2RenderingContext.prototype.makeXRCompatible = async () => {};
  class Session extends EventTarget {
    renderState = {}; inputSources = []; visibilityState = "visible"; environmentBlendMode = "opaque";
    updateRenderState(s) { Object.assign(this.renderState, s); }
    async requestReferenceSpace() { return {}; }
    requestAnimationFrame(cb) {
      return requestAnimationFrame((t) => this.over || cb(t, { session: this, getPose: () => null, getViewerPose: () => ({ transform: at(), views: [{ eye: "left", transform: at(), projectionMatrix }] }) }));
    }
    cancelAnimationFrame(i) { cancelAnimationFrame(i); }
    async end() { this.over = true; this.dispatchEvent(new Event("end")); }
  }
  Object.defineProperty(navigator, "xr", { value: { isSessionSupported: async () => true, addEventListener() {}, requestSession: async () => { fakeXR.asked++; return fakeXR.session = new Session(); } } });
})();`;

// Shared by the tests: what an element says, a click on one, ways to lose the picture, and a count of sounds started.
export const text = (id) => `document.getElementById("${id}").textContent`;
export const click = (selector) => `document.querySelector(${JSON.stringify(selector)}).click()`;
export const NO_THREE = ["*unpkg.com*"], NO_WEBGL = `HTMLCanvasElement.prototype.getContext = ((get) => function (kind, ...rest) { return /webgl/.test(kind) ? null : get.call(this, kind, ...rest); })(HTMLCanvasElement.prototype.getContext);`;
/** Counts bursts of rustling: the only sounds the page makes with a 350 Hz high-pass. */
export const COUNT_SOUNDS = `window.sounds = 0; { const start = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { if (!this.loop) sounds++; return start.apply(this, a); }; }`;

// Drawn without a graphics card, so keep it quick: a small window, and few of the 26,000 blades of grass.
export const SMALL = { width: 200, height: 150 };
export const FEW_BLADES = `for (const name of ["drawArraysInstanced", "drawElementsInstanced"]) { const draw = WebGL2RenderingContext.prototype[name]; WebGL2RenderingContext.prototype[name] = function (...a) { a[a.length - 1] = Math.min(a.at(-1), 200); return draw.apply(this, a); }; }`;
