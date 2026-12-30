import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as sim from "../sim.mjs";

const { newHunt, step, toHead, earCues, aimError, aimText, strikeText, headAngles, makeFlapper, gazeVector, CATCH_RADIUS } = sim;
const db = (a, b) => 20 * Math.log10(a / b);
const DT = 1 / 60;
const { newHeightTest, heightHead, heightScore, heightText, makeRng, HEIGHT_TRIALS, HEIGHT_PASS, HEIGHT_RISE } = sim;

/** Hunts using only what the two ears receive: never reads the mouse's position. */
function listen(h, look) {
  const c = earCues(toHead(h.owl.pos, look.yaw, look.pitch, h.mouse.pos));
  look.yaw -= (c.delayL - c.delayR) * 200;
  look.pitch += db(c.highR, c.highL) * 0.004;
  if (c.behindHz < 16000) look.yaw += 0.05; // dull means behind: keep turning
}
function play(seed, deaf = "none", flap = false) {
  const h = newHunt(seed), look = { yaw: 0, pitch: -0.35 };
  for (let i = 0; i < 60 * 40 && h.phase !== "down"; i++) {
    const p = look.pitch;
    listen(h, look);
    if (deaf === "height") look.pitch = p;
    step(h, { ...look, launch: i === 60 * 6, flap: flap && h.phase === "flying" }, DT);
  }
  assert.equal(h.phase, "down", `hunt ${seed} ends`);
  return h.result;
}

describe("pitch dark", () => {
  it("places sounds correctly around the head", () => {
    const at = (yaw, pitch, to) => toHead([0, 0, 0], yaw, pitch, to);
    assert.ok(at(0, 0, [5, 0, 0]).right > 0.99, "+x is right when facing -z");
    assert.ok(at(0, 0, [0, 5, 0]).up > 0.99);
    assert.ok(at(0, 0, [0, 0, 5]).ahead < -0.99, "+z is behind");
    const g = gazeVector(1.1, -0.6), h = at(1.1, -0.6, g.map((v) => v * 7));
    assert.ok(h.ahead > 0.9999 && Math.abs(h.right) < 1e-6 && Math.abs(h.up) < 1e-6, "the gaze points straight ahead");
  });

  it("gives identical ears straight ahead, and separate cues for side and height", () => {
    const c = earCues({ right: 0, up: 0, ahead: 1 });
    assert.ok(c.delayL === c.delayR && c.lowL === c.lowR && c.highL === c.highR);
    const r = earCues({ right: 0.7, up: 0, ahead: 0.71 });
    assert.ok(r.delayL > r.delayR && r.lowR > r.lowL && r.highL === r.highR, "right: later and quieter on the left");
    const u = earCues({ right: 0, up: 0.5, ahead: 0.87 }), d = earCues({ right: 0, up: -0.5, ahead: 0.87 });
    assert.ok(u.delayL === u.delayR && u.lowL === u.lowR, "height leaves the side cues alone");
    assert.ok(db(u.highR, u.highL) > 10 && db(d.highR, d.highL) < -10);
    for (const x of [c, r, u, d]) {
      assert.ok(Math.abs(x.highL ** 2 + x.highR ** 2 - 2) < 1e-9 && Math.abs(x.lowL ** 2 + x.lowR ** 2 - 2) < 1e-9, "direction never changes the total loudness");
    }
  });

  it("delays a rustle by its distance, and its bounce by the steepness", () => {
    const { airPath } = sim;
    assert.ok(Math.abs(airPath(34.3, 9).delay - 0.1) < 1e-12);
    assert.ok(Math.abs(airPath(9, 9).echo - 0.08 / 343) < 1e-9, "straight above, the bounce goes 8 cm further");
    const at = [0, 3, 6, 9].map((rise) => airPath(9, rise).echo);
    assert.ok(at.every((e, i) => i === 0 || e > at[i - 1]) && at[0] < 2e-6, "a level listener hears both at once");
  });

  it("can be won by ear alone, and not without the height cue", () => {
    const seeds = Array.from({ length: 60 }, (_, i) => i + 1);
    const heard = seeds.filter((s) => play(s).caught).length;
    const noHeight = seeds.filter((s) => play(s, "height").caught).length;
    assert.ok(heard >= 54, `ear-only listener caught ${heard} of 60`);
    assert.ok(noHeight <= 12, `listener without the height cue caught ${noHeight} of 60`);
  });

  it("silences a mouse that hears flapping, and not one that hears a glide", () => {
    const run = (flap) => {
      const h = newHunt(3); let rustles = 0;
      const look = { yaw: 0, pitch: 0 };
      for (let i = 0; i < 360; i++) listen(h, look);
      step(h, { ...look, launch: true }, DT);
      for (let i = 0; i < 60; i++) rustles += step(h, { ...look, flap }, DT).filter((e) => e.type === "rustle").length;
      return { rustles, frozen: h.mouse.frozen };
    };
    assert.ok(run(false).frozen === 0);
    assert.ok(run(true).frozen > 0 && run(true).rustles < run(false).rustles + 1);
  });

  it("keeps the mouse inside the field, and hopping", () => {
    const { groundY, FIELD_RADIUS } = sim;
    for (let seed = 1; seed <= 40; seed++) {
      const h = newHunt(seed), a = seed * 0.7; let rustles = 0, far = 0;
      const x = Math.sin(a) * (FIELD_RADIUS - 0.05), z = -Math.cos(a) * (FIELD_RADIUS - 0.05);
      h.mouse.pos = [x, groundY(x, z) + 0.04, z]; h.mouse.heading = a; // at the edge, facing out
      for (let i = 0; i < 60 * 60; i++) {
        const [px, , pz] = h.mouse.pos;
        if (step(h, { yaw: 0, pitch: 0 }, DT).some((e) => e.type === "rustle")) {
          rustles++;
          assert.ok(Math.abs(Math.hypot(h.mouse.pos[0] - px, h.mouse.pos[2] - pz) - 0.08) < 1e-9, "every rustle is still an 8 cm hop");
        }
        far = Math.max(far, Math.hypot(h.mouse.pos[0], h.mouse.pos[2]));
      }
      assert.ok(far <= FIELD_RADIUS, `seed ${seed}: the mouse got ${far} m out`);
      assert.ok(rustles > 60, "the edge does not silence it");
    }
  });

  it("stops climbing 30 m above the ground, and can still fly level or dive there", () => {
    const { groundY } = sim, MAX_HEIGHT = 30;
    const above = (h) => h.owl.pos[1] - groundY(h.owl.pos[0], h.owl.pos[2]);
    for (const pitch of [0.3, 0.9, 1.4, Math.PI / 2]) for (const dt of [1 / 90, DT, 1 / 20]) {
      const h = newHunt(5); let top = 0;
      const fly = (seconds, look) => { for (let i = 0; i < seconds / dt; i++) { step(h, { yaw: i * dt * 0.2, flap: true, ...look }, dt); top = Math.max(top, above(h)); } };
      step(h, { yaw: 0, pitch, launch: true }, dt);
      fly(60, { pitch });
      assert.ok(top <= MAX_HEIGHT + 1e-9, `looking up ${pitch}: reached ${top} m`);
      if (pitch > 1) continue; // too steep to get this high: only the limit matters
      assert.ok(top > MAX_HEIGHT - 0.01, `looking up ${pitch}: only reached ${top} m`);
      assert.ok(h.path.every(([x, y, z]) => y - groundY(x, z) <= MAX_HEIGHT + 1e-9), "nor does the drawn path");
      const from = h.owl.pos.slice(); fly(2, { yaw: 0, pitch: 0 });
      assert.ok(Math.hypot(h.owl.pos[0] - from[0], h.owl.pos[2] - from[2]) > 5 && above(h) > MAX_HEIGHT - 3, "level flight goes on");
      fly(20, { pitch: -1.5, flap: false });
      assert.equal(h.phase, "down", "a dive still ends in the grass");
    }
  });

  it("turns a climb into level flight at the limit", () => {
    const { groundY } = sim, h = newHunt(5), look = { yaw: 0.4, pitch: 0.9, flap: true };
    step(h, { ...look, launch: true }, DT);
    for (let i = 0; i < 60 * 60 && h.owl.pos[1] < groundY(h.owl.pos[0], h.owl.pos[2]) + 30 - 1e-9; i++) step(h, look, DT);
    assert.equal(h.phase, "flying");
    assert.equal(h.owl.dir[1], 0, "no climb is left");
    assert.ok(Math.abs(Math.hypot(...h.owl.dir) - 1) < 1e-9 && Math.abs(Math.atan2(-h.owl.dir[0], -h.owl.dir[2]) - 0.4) < 1e-6, "and it flies on the same way");
    step(h, { ...look, pitch: -0.5, flap: false }, DT);
    assert.ok(h.owl.dir[1] < 0, "looking down dives at once");
  });

  it("reads a headset's turn, nod and tilt", () => {
    const mul = (a, b) => ({
      w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z, x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
      y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w });
    const turn = (axis, a) => ({ x: 0, y: 0, z: 0, w: Math.cos(a / 2), [axis]: Math.sin(a / 2) });
    const q = mul(mul(turn("y", 0.8), turn("x", -0.5)), turn("z", -0.3)); // rolling about +z by -0.3 tips the right ear down
    const h = headAngles(q);
    assert.ok(Math.abs(h.yaw - 0.8) < 1e-9 && Math.abs(h.pitch + 0.5) < 1e-9 && Math.abs(h.roll - 0.3) < 1e-9, JSON.stringify(h));
    const below = toHead([0, 0, 0], 0, 0, [0, -5, 0], Math.PI / 2);
    assert.ok(below.right > 0.999, "right ear down: a sound below is on the right");
  });

  it("counts one wingbeat per sweep of both arms", () => {
    const beats = (hands) => {
      const f = makeFlapper(); let n = 0;
      for (let i = 0; i < 216; i++) n += f(hands(i / 72), 1 / 72) ? 1 : 0;
      return n;
    };
    const wave = (t) => 1.2 + 0.3 * Math.cos(t * Math.PI * 2);
    assert.equal(beats((t) => [wave(t), wave(t)]), 3);
    assert.equal(beats((t) => [wave(t), 1.2]), 0, "one arm is not a flap");
    assert.equal(beats((t) => [1.2 - t * 0.2, 1.2 - t * 0.2]), 0, "lowering your arms is not a flap");
    assert.equal(beats((t) => (t < 1 ? [2] : [1, 1])), 0, "a hand appearing is not a flap");
  });

  it("reports the real distance and aim", () => {
    const h = newHunt(9), [ox, oy, oz] = h.owl.pos;
    h.mouse.pos = [ox + 2, oy - 2, oz - 10]; // ahead, to the right, and below a level gaze
    const e = aimError(h, 0, 0);
    assert.ok(e.right < -10 && e.high > 10);
    assert.equal(aimText(e), "11° too far left and 11° too high");
    assert.equal(strikeText({ caught: true, dist: 0.31 }), "Caught it, 0.3 m away");
    assert.equal(strikeText({ caught: false, dist: 3.14 }), "Missed by 3.1 m");
    const r = play(9);
    assert.equal(r.caught, r.dist <= CATCH_RADIUS);
  });

  it("tests height alone: 40 fair rustles that differ only in the height cue", () => {
    const up = earCues(heightHead(true)), down = earCues(heightHead(false));
    assert.ok(Math.abs(db(up.highR, up.highL) - 9.24) < 0.01 && Math.abs(db(down.highR, down.highL) + 9.24) < 0.01, "10 degrees each way");
    for (const c of [up, down]) assert.ok(c.delayL === 0 && c.delayR === 0 && c.lowL === c.lowR && c.behindHz === 16000);
    const tests = Array.from({ length: 2000 }, (_, i) => newHeightTest(makeRng(i)));
    assert.ok(tests.every((t) => t.above.length === 40));
    const share = tests.flatMap((t) => t.above).filter(Boolean).length / 80000;
    assert.ok(Math.abs(share - 0.5) < 0.01, `${share} are above`);
    const always = tests.map((t) => heightScore({ ...t, answers: t.above.map(() => true) }));
    assert.ok(always.filter((n) => n >= HEIGHT_PASS).length / 2000 < 0.03, "one answer throughout does no better than guessing");
    assert.equal(heightScore({ ...tests[0], answers: tests[0].above }), 40);
  });

  it("has a pass mark and a rise that luck rarely reaches", () => {
    const choose = (n, k) => { let c = 1; for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1); return c; };
    const p = (k, q) => choose(HEIGHT_TRIALS, k) * q ** k * (1 - q) ** (HEIGHT_TRIALS - k), all = Array.from({ length: HEIGHT_TRIALS + 1 }, (_, k) => k);
    assert.ok(Math.abs(all.filter((k) => k >= HEIGHT_PASS).reduce((t, k) => t + p(k, 0.5), 0) - 0.02) < 0.002);
    for (let q = 0.5; q < 1; q += 0.01) {
      const luck = all.reduce((t, a) => t + all.filter((b) => b - a >= HEIGHT_RISE).reduce((u, b) => u + p(a, q) * p(b, q), 0), 0);
      assert.ok(luck < 0.055, `a listener right ${q} of the time rises by luck ${luck}`);
    }
  });

  it("claims learning only for a failed first test and a clear pass after 20 owl hunts", () => {
    const t = (right, hunts, owlHunts = hunts) => ({ right, hunts, owlHunts }), learned = /you learned/;
    assert.match(heightText([t(20, 0), t(28, 20)]), learned);
    assert.match(heightText([t(26, 0)]), /did not pass.*hunt 20 times with owl ears/);
    assert.match(heightText([t(27, 0)]), /You passed.*cannot show that you learned/);
    for (const tests of [[t(20, 1)], [t(30, 1)], [t(20, 1), t(40, 21)]]) assert.match(heightText(tests), /already hunted before your first test.*reload/);
    assert.doesNotMatch(heightText([t(20, 0), t(28, 20)]) + heightText([t(20, 0)]), /already hunted/);
    for (const [why, tests] of Object.entries({
      "too few hunts": [t(20, 0), t(40, 19)], "hunts with human ears": [t(20, 0), t(40, 30, 19)], "a rise of 7": [t(20, 0), t(27, 20)],
      "no pass": [t(10, 0), t(26, 20)], "a first pass": [t(27, 0), t(40, 20)], "no test before hunting": [t(20, 1), t(40, 21)],
      "a second try": [t(20, 0), t(20, 20), t(40, 21)],
    })) assert.doesNotMatch(heightText(tests), learned, why);
  });

  it("keeps the owl and the mouse in the picture after any miss", () => {
    const { watchStrike, groundY } = sim, T = Math.tan((25 * Math.PI) / 180);
    for (const aspect of [0.3, 375 / 812, 1, 3, 1280 / 800]) for (const gap of [0, 0.5, 2, 5, 12, 43, 110]) for (let turn = 0; turn < 6.28; turn += 0.7) for (let s = 0; s < 60; s += 1.7) {
      const x = -gap / 2 * Math.sin(turn), z = -gap / 2 * Math.cos(turn), owl = [x, groundY(x, z) + 0.05, z], mouse = [-x, groundY(-x, -z) + 0.04, -z];
      const { from, to } = watchStrike(owl, mouse, [0, -0.5, -0.87], aspect, s), d = to.map((v, i) => v - from[i]);
      for (const [who, p] of Object.entries({ owl, mouse })) {
        const h = toHead(from, Math.atan2(-d[0], -d[2]), Math.atan2(d[1], Math.hypot(d[0], d[2])), p);
        assert.ok(h.ahead > 0 && Math.abs(h.right / h.ahead) < T * aspect && Math.abs(h.up / h.ahead) < T, `${who} out of the picture: missed by ${gap} m, shape ${aspect.toFixed(2)}, ${s} s`);
      }
      assert.ok(from[1] > groundY(from[0], from[2]) + 0.3, "the camera is above the grass");
    }
  });

  it("keeps the page dark until the strike and stores nothing", () => {
    const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "index.html"), "utf8");
    assert.equal(html.split('style.visibility = "visible"').length - 1, 1, "only the reveal shows the field");
    assert.doesNotMatch(html, /localStorage|sessionStorage|indexedDB|fetch\(|sendBeacon/);
  });
});
