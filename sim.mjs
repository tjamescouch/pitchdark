// Pitch Dark: rules only. No drawing, no sound, no clock, so tests can run it. Spec: owl/
// Axes: +x east, +y up, yaw 0 looks toward -z, metres and seconds.
export const CATCH_RADIUS = 0.75;
export const PERCH_HEIGHT = 9;
export const HEARS_FLAP_WITHIN = 13;
export const FIELD_RADIUS = 60;
const MAX_HEIGHT = 30; // above the ground under the owl
const EAR_RADIUS = 0.0875, SOUND_SPEED = 343;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function groundY(x, z) {
  return 0.7 * Math.sin(x * 0.09 + 1.3) * Math.cos(z * 0.07) + 0.35 * Math.sin(x * 0.21 - z * 0.17);
}

export function gazeVector(yaw, pitch) {
  const c = Math.cos(pitch);
  return [-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c];
}

/** Yaw, pitch and roll of a head from its orientation quaternion. Positive roll tips the right ear down. */
export function headAngles({ x, y, z, w }) {
  const f = [-2 * (x * z + w * y), -2 * (y * z - w * x), -(1 - 2 * (x * x + y * y))]; // -z axis
  const r = [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)];      // +x axis
  const yaw = Math.atan2(-f[0], -f[2]), pitch = Math.asin(clamp(f[1], -1, 1));
  const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  return { yaw, pitch, roll: Math.atan2(-(r[0] * sy * sp + r[1] * cp + r[2] * cy * sp), r[0] * cy - r[2] * sy) };
}

/** Turns hand heights into wingbeats: both hands sweeping down together, once per sweep. */
export function makeFlapper(speed = 1.1) {
  let last = null, ready = true;
  return (heights, dt) => {
    const v = last && heights.length === 2 && last.length === 2 && dt > 0 ? heights.map((h, i) => (h - last[i]) / dt) : [0, 0];
    last = heights;
    if (v.every((s) => s < -speed) && ready) { ready = false; return true; }
    if (v.every((s) => s > -0.2)) ready = true;
    return false;
  };
}

/** Unit direction from the head to a point, as heard by the head: right, up, ahead. Plus the distance. */
export function toHead(from, yaw, pitch, to, roll = 0) {
  const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
  const dist = Math.max(1e-6, Math.hypot(dx, dy, dz));
  const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  const flat = -sy * dx - cy * dz; // level distance along the heading
  const right = (cy * dx - sy * dz) / dist, up = (cp * dy - sp * flat) / dist;
  return {
    right: right * Math.cos(roll) - up * Math.sin(roll),
    up: up * Math.cos(roll) + right * Math.sin(roll),
    ahead: (cp * flat + sp * dy) / dist,
    dist,
  };
}

const MOUSE_HEIGHT = 0.04; // as newHunt and step set it
/**
 * How a rustle dist away, and rise below the owl, travels to it. delay: seconds on the way, so closing in raises the pitch.
 * echo: seconds later that its bounce off the ground arrives, as if from a second mouse just under the grass.
 */
export function airPath(dist, rise) {
  const bounced = Math.sqrt(Math.max(0, dist * dist - rise * rise) + (rise + 2 * MOUSE_HEIGHT) ** 2);
  return { delay: dist / SOUND_SPEED, echo: Math.max(0, bounced - dist) / SOUND_SPEED };
}

/** One ear's gain when it is db louder than the other. Both ears together always carry the same power. */
const share = (db) => Math.sqrt(2 / (1 + 10 ** (-db / 10)));

/**
 * What each ear receives. Barn owls read left/right mostly from arrival time and up/down from high-pitched loudness,
 * because one ear points up and the other down. The height cue here is exaggerated: about 1 dB per degree near centre.
 */
export function earCues({ right, up, ahead }) {
  const side = Math.asin(clamp(right, -1, 1));
  const height = Math.asin(clamp(up, -1, 1));
  const itd = (EAR_RADIUS / SOUND_SPEED) * (side + Math.sin(side)); // seconds; positive reaches the right ear first
  const lowDb = 10 * Math.sin(side);                                // right minus left
  const highDb = 20 * Math.tanh(((height * 180) / Math.PI) / 20);   // right minus left
  return {
    delayL: Math.max(0, itd), delayR: Math.max(0, -itd),
    lowL: share(-lowDb), lowR: share(lowDb),
    highL: share(-highDb), highR: share(highDb),
    behindHz: ahead >= 0 ? 16000 : 16000 * 0.12 ** -ahead,          // duller behind the head
  };
}

export function newHunt(seed) {
  const rng = makeRng(seed);
  const a = rng() * Math.PI * 2, d = 9 + rng() * 13;
  const x = Math.sin(a) * d, z = -Math.cos(a) * d;
  const pos = [0, groundY(0, 0) + PERCH_HEIGHT, 0];
  return {
    rng, phase: "perched", t: 0,
    owl: { pos, dir: [0, 0, -1], speed: 0, flapT: 0 },
    mouse: { pos: [x, groundY(x, z) + 0.04, z], heading: rng() * Math.PI * 2, frozen: 0, next: 0.6 },
    path: [], aim: null, result: null,
  };
}

/** Aim error of the gaze against the mouse, in degrees: positive is right of it, or above it. */
export function aimError(h, yaw, pitch) {
  const [ox, oy, oz] = h.owl.pos, [mx, my, mz] = h.mouse.pos;
  let az = Math.atan2(-(mx - ox), -(mz - oz)) - yaw;
  az = Math.atan2(Math.sin(az), Math.cos(az));
  const el = Math.atan2(my - oy, Math.hypot(mx - ox, mz - oz));
  return { right: (az * 180) / Math.PI, high: ((pitch - el) * 180) / Math.PI };
}

export function aimText({ right, high }) {
  const say = (v, pos, neg) => (Math.abs(v) < 0.5 ? "" : `${Math.abs(v).toFixed(0)}° too ${v > 0 ? pos : neg}`);
  return [say(right, "far right", "far left"), say(high, "high", "low")].filter(Boolean).join(" and ") || "dead on";
}

export const strikeText = ({ caught, dist }) => (caught ? `Caught it, ${dist.toFixed(1)} m away` : `Missed by ${dist.toFixed(1)} m`);

/**
 * Where a screen's camera stands after a strike, and what it looks at, seconds later. Near misses are circled. When the
 * mouse is too far off to fit beside the owl, the camera stays behind the owl, facing the mouse, so both are in the picture.
 */
export function watchStrike([x, y, z], [mx, my, mz], [dx, , dz], aspect, seconds) {
  const gap = Math.hypot(mx - x, mz - z), d = 2.2 + Math.min(14, gap * 1.3);
  if (gap / 2 + 0.6 < (d - gap / 2) * Math.tan(Math.PI * 25 / 180) * aspect || gap < 1) {
    const a = Math.atan2(dx, dz) + 0.5 + seconds * 0.12, cx = (x + mx) / 2, cz = (z + mz) / 2;
    return { from: [cx + Math.sin(a) * d, y + 0.5 + d * 0.5, cz + Math.cos(a) * d], to: [cx, y + 0.15, cz] };
  }
  const a = Math.atan2(x - mx, z - mz) + 0.12 * Math.sin(seconds * 0.4), back = 5, cx = x + Math.sin(a) * back, cz = z + Math.cos(a) * back;
  const from = [cx, Math.max(y, groundY(cx, cz)) + 2, cz];
  const way = ([px, py, pz]) => { const v = [px - from[0], py - from[1], pz - from[2]], l = Math.hypot(...v); return v.map((c) => c / l); };
  const o = way([x, y + 0.2, z]), m = way([mx, my, mz]);
  return { from, to: from.map((v, i) => v + o[i] + m[i]) }; // halfway between the two
}

/** Advance the hunt. input: { yaw, pitch, launch, flap }. Returns the sounds and changes that happened. */
export function step(h, input, dt) {
  const events = [];
  if (h.phase === "down") return events;
  h.t += dt;
  const { owl, mouse } = h;

  if (h.phase === "perched" && input.launch) {
    h.phase = "flying";
    h.aim = aimError(h, input.yaw, input.pitch);
    owl.dir = gazeVector(input.yaw, input.pitch);
    owl.speed = 4;
    h.path.push([...owl.pos]);
    events.push({ type: "launch" });
  } else if (h.phase === "flying") {
    const want = gazeVector(input.yaw, input.pitch), k = 1 - Math.exp(-dt * 3.5);
    const dir = owl.dir.map((v, i) => v + (want[i] - v) * k);
    const len = Math.hypot(...dir);
    if (len > 1e-6) owl.dir = dir.map((v) => v / len);
    owl.flapT = Math.max(0, owl.flapT - dt);
    if (input.flap && owl.flapT === 0) {
      owl.flapT = 0.28;
      owl.speed += 1.6;
      events.push({ type: "flap" });
      if (Math.hypot(...owl.pos.map((v, i) => v - mouse.pos[i])) < HEARS_FLAP_WITHIN) mouse.frozen = 2.2;
    }
    owl.speed += (-9.81 * 0.55 * owl.dir[1] - 0.05 * owl.speed * owl.speed) * dt;
    owl.speed = Math.max(1, owl.speed);
    const sink = Math.max(0, 4 - owl.speed) * 0.9; // too slow to stay up
    for (let i = 0; i < 3; i++) owl.pos[i] += owl.dir[i] * owl.speed * dt;
    owl.pos[1] -= sink * dt;
    const r = Math.hypot(owl.pos[0], owl.pos[2]);
    if (r > FIELD_RADIUS) { owl.pos[0] *= FIELD_RADIUS / r; owl.pos[2] *= FIELD_RADIUS / r; }
    const g = groundY(owl.pos[0], owl.pos[2]);
    if (owl.pos[1] > g + MAX_HEIGHT) {
      owl.pos[1] = g + MAX_HEIGHT;
      const level = Math.hypot(owl.dir[0], owl.dir[2]);
      if (owl.dir[1] > 0 && level > 1e-6) owl.dir = [owl.dir[0] / level, 0, owl.dir[2] / level]; // climb turns into level flight
    }
    h.path.push([...owl.pos]);
    if (owl.pos[1] <= g + 0.05) {
      owl.pos[1] = g + 0.05;
      h.phase = "down";
      const dist = Math.hypot(owl.pos[0] - mouse.pos[0], owl.pos[2] - mouse.pos[2]);
      h.result = { dist, caught: dist <= CATCH_RADIUS, aim: h.aim };
      events.push({ type: "strike", ...h.result });
      return events;
    }
  }

  if (mouse.frozen > 0) {
    mouse.frozen = Math.max(0, mouse.frozen - dt);
  } else if ((mouse.next -= dt) <= 0) {
    mouse.next = 0.35 + h.rng() * 0.55;
    mouse.heading += (h.rng() - 0.5) * 1.6;
    const hop = () => [mouse.pos[0] + Math.sin(mouse.heading) * 0.08, mouse.pos[2] - Math.cos(mouse.heading) * 0.08];
    let [x, z] = hop();
    if (Math.hypot(x, z) > FIELD_RADIUS) { mouse.heading = Math.atan2(-mouse.pos[0], mouse.pos[2]); [x, z] = hop(); } // turn back at the edge
    mouse.pos = [x, groundY(x, z) + 0.04, z];
    events.push({ type: "rustle" });
  }
  return events;
}

// --- the height test: owl/constraints.md says why these numbers -------------------------------------------------------
export const HEIGHT_TRIALS = 40, HEIGHT_PASS = 27, HEIGHT_HUNTS = 20, HEIGHT_RISE = 8;
const TEN_DEGREES = Math.PI / 18;

/** Which rustles are above. A fair coin each time, so the last ones cannot be worked out from the first. */
export const newHeightTest = (rng) => ({ above: Array.from({ length: HEIGHT_TRIALS }, () => rng() < 0.5), answers: [] });
/** Where a rustle is heard: straight ahead, 10 degrees above or below the gaze, as loud as at the perch. */
export const heightHead = (above) => ({ right: 0, up: (above ? 1 : -1) * Math.sin(TEN_DEGREES), ahead: Math.cos(TEN_DEGREES), dist: PERCH_HEIGHT });
export const heightScore = (test) => test.answers.filter((a, i) => a === test.above[i]).length;

/**
 * What the latest finished test shows, and no more than that. tests: { right, hunts, owlHunts } in the order taken, where
 * the counts are hunts finished before it. Only the first test before any hunt and the first after 20 hunts with owl ears
 * are compared: taking it again until it passes would find learning by luck.
 */
export function heightText(tests) {
  const last = tests.at(-1), before = tests[0].hunts === 0 ? tests[0] : null, after = tests.find((t) => t.owlHunts >= HEIGHT_HUNTS);
  const passed = last.right >= HEIGHT_PASS;
  const score = `${last.right} of ${HEIGHT_TRIALS} right. Guessing gets about ${HEIGHT_TRIALS / 2}, and ${HEIGHT_PASS} is a pass. `
    + (passed ? "You passed, which guessing does about 2% of the time." : "You did not pass, so this does not show that you hear height.")
    + (before ? "" : " You had already hunted before your first test, so this visit cannot show learning. To find out, reload the page and take the test before your first hunt.");
  if (last === before) {
    return `${score} ${passed ? "You could do it before hunting, so a later test cannot show that you learned it."
      : `To see if it can be learned, hunt ${HEIGHT_HUNTS} times with owl ears, then take the test again. Keep this page open: your score is not stored.`}`;
  }
  if (!before || last !== after || before.right >= HEIGHT_PASS) return score;
  const rise = last.right - before.right;
  if (passed && rise >= HEIGHT_RISE) return `${score} That is ${rise} more than before you hunted. By this test, you learned to hear height.`;
  return `${score} Before you hunted you got ${before.right}. Learning needs a pass and at least ${HEIGHT_RISE} more right, so this does not show it.`;
}
