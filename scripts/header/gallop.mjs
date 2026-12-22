// Moves the horses and the carriage: works out every joint over the ride and writes it as CSS keyframes.
//
// The hooves come first: a hoof that touches the ground stays where it is while the horse passes over
// it, and the leg angles follow from that (inverse kinematics). The leap is one stride whose airborne
// part is stretched in time. After it the horses speed up.

const LOOP = 14; // seconds, the banner's loop
const STRIDE = 180; // px of ground one stride covers
const DUTY = 0.27; // the part of a stride each hoof spends on the ground
const SLOW = 300; // px per second before the leap
const FAST = 440; // and at the end of the ride
export const RIDE = { from: 4.3, start: -730, end: 1000 }; // px from the carriage's resting place
export const LEAP = { x: -350, time: 0.6, height: 40 };

// Time line
LEAP.from = RIDE.from + (LEAP.x - RIDE.start) / SLOW;
LEAP.to = LEAP.from + LEAP.time;
const landX = LEAP.x + SLOW * LEAP.time;
const RAMP = 1.3; // seconds to reach full speed
/** Where the ride is at time t. */
export const rideX = (t) => {
  if (t <= LEAP.to) return RIDE.start + SLOW * (t - RIDE.from);
  const s = t - LEAP.to;
  const r = Math.min(s, RAMP);
  return landX + SLOW * s + (FAST - SLOW) * (r ** 2 / (2 * RAMP) + Math.max(0, s - RAMP));
};
RIDE.to = RIDE.from;
while (rideX(RIDE.to) < RIDE.end) RIDE.to += 0.01;

// ---------- the horse, in its own coordinates (see horse() in generate.mjs) ----------
const GROUND_Y = 108;
const PIVOT = [70, 20];
const deg = (r) => (r * 180) / Math.PI;
const rad = (d) => (d * Math.PI) / 180;
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const wave = (phase, peak) => Math.cos(2 * Math.PI * (phase - peak));
const frac = (v) => v - Math.floor(v);

/** hip: where the leg starts; scale: how much longer than drawn; at: when in the stride the hoof lands. */
export const LEGS = {
  hindFar: { kind: "hind", hip: [27, 24], at: 0 },
  hindNear: { kind: "hind", hip: [19, 23], at: 0.1 },
  foreFar: { kind: "fore", hip: [116, 28], at: 0.42 },
  foreNear: { kind: "fore", hip: [109, 28], at: 0.54 },
};
export const LIMB = {
  hind: { scale: 1.18, upper: [-8, 36], lower: [1, 39], bend: 1 }, // the hock points back
  fore: { scale: 1.25, upper: [-0.5, 33], lower: [0.5, 36], bend: -1 }, // the knee points forward
};
const HALF = (DUTY * STRIDE) / 2;
// Hoof in the air: [part of the swing, px ahead of the hip, px above the ground]
const SWING = {
  hind: [[0, -HALF, 0], [0.18, -46, 20], [0.42, -34, 46], [0.66, 10, 44], [0.86, 42, 20], [1, HALF, 0]],
  fore: [[0, -HALF, 0], [0.18, -44, 28], [0.42, -26, 58], [0.66, 26, 56], [0.86, 60, 26], [1, HALF, 0]],
};
// Hoof in the leap: [part of the leap, px ahead of the hip, px below the hip]
const AIR = {
  hind: [[0, -50, 66], [0.3, -58, 52], [0.62, -14, 46], [1, 26, 70]],
  fore: [[0, 22, 44], [0.3, 30, 34], [0.62, 44, 40], [1, 40, 74]],
};
/** A smooth curve through [t, x, y] points; ends: the slopes of x at both ends. */
const through = (pts, t, ends) => {
  let i = 0;
  while (i < pts.length - 2 && t > pts[i + 1][0]) i++;
  const slope = (j, k) => (j === 0 || j === pts.length - 1 ? (k === 1 && ends) || 0 : (pts[j + 1][k] - pts[j - 1][k]) / (pts[j + 1][0] - pts[j - 1][0]));
  const [a, b] = [pts[i], pts[i + 1]];
  const h = b[0] - a[0];
  const u = Math.min(1, Math.max(0, (t - a[0]) / h));
  return [1, 2].map((k) => (2 * u ** 3 - 3 * u ** 2 + 1) * a[k] + (u ** 3 - 2 * u ** 2 + u) * h * slope(i, k) + (3 * u ** 2 - 2 * u ** 3) * b[k] + (u ** 3 - u ** 2) * h * slope(i + 1, k));
};

/** How many strides the horse has made at time t. The leap stretches the moment between pushing off and landing. */
const TAKEOFF = 0.3;
const LANDING = 0.42;
const phaseAt = (t) => {
  if (t <= LEAP.from) return TAKEOFF + (rideX(t) - LEAP.x) / STRIDE;
  if (t <= LEAP.to) return TAKEOFF + ((t - LEAP.from) / LEAP.time) * (LANDING - TAKEOFF);
  return LANDING + (rideX(t) - landX) / STRIDE;
};

/** Every joint of the horse at time t. Angles in degrees, clockwise. */
function pose(t) {
  const phase = phaseAt(t);
  const u = (t - LEAP.from) / LEAP.time;
  const inAir = smooth(-0.2, 0.15, u) * (1 - smooth(0.85, 1.2, u));
  const air = Math.min(1, Math.max(0, u));
  const after = t - LEAP.to;
  const landing = after > 0 ? Math.exp(-6 * after) * Math.sin(Math.min(Math.PI, 11 * after)) : 0;
  const mix = (run, leap) => run * (1 - inAir) + leap * inAir;

  const y = mix(-7 * wave(phase, 0.9), 0) - LEAP.height * 4 * air * (1 - air) + 13 * landing;
  const pitch = mix(-5.5 * wave(phase, 0.2), -17 * Math.cos(Math.PI * air));
  const out = {
    body: [y, pitch],
    torso: [mix(1 + 0.045 * wave(phase, 0.38), 1.04)],
    neck: [mix(7 * wave(phase, 0.62), -9 * Math.cos(Math.PI * air)) + 12 * landing],
    head: [mix(-6 * wave(phase, 0.72), 9 * Math.cos(Math.PI * air)) + 8 * landing],
    tail: [mix(4 + 13 * wave(phase, 0.05), -10 + 38 * air) - 14 * landing],
  };

  const [c, s] = [Math.cos(rad(pitch)), Math.sin(rad(pitch))];
  const onBody = ([x, yy]) => [PIVOT[0] + (x - PIVOT[0]) * c - (yy - PIVOT[1]) * s, PIVOT[1] + (x - PIVOT[0]) * s + (yy - PIVOT[1]) * c + y];
  for (const [name, { kind, hip, at }] of Object.entries(LEGS)) {
    const limb = LIMB[kind];
    const own = frac(phase - at);
    const [ahead, up] = own < DUTY ? [HALF - own * STRIDE, 0] : through(SWING[kind], (own - DUTY) / (1 - DUTY), -(1 - DUTY) * STRIDE);
    const from = onBody(hip);
    const [ax, ay] = through(AIR[kind], air);
    const dx = mix(hip[0] + ahead - from[0], ax);
    const dy = mix(GROUND_Y - up - from[1], ay);
    const a = Math.hypot(...limb.upper) * limb.scale;
    const b = Math.hypot(...limb.lower) * limb.scale;
    const reach = Math.min((a + b) * 0.997, Math.max(Math.abs(a - b) + 12, Math.hypot(dx, dy)));
    const aim = deg(Math.atan2(-dx, dy));
    const upper = aim + limb.bend * deg(Math.acos((a * a + reach * reach - b * b) / (2 * a * reach)));
    const knee = [-a * Math.sin(rad(upper)), a * Math.cos(rad(upper))];
    const tip = [-reach * Math.sin(rad(aim)), reach * Math.cos(rad(aim))];
    const lower = deg(Math.atan2(-(tip[0] - knee[0]), tip[1] - knee[1]));
    const rest = (v) => deg(Math.atan2(-v[0], v[1]));
    const turnUpper = upper - rest(limb.upper) - pitch;
    out[`${name}U`] = [turnUpper];
    out[`${name}L`] = [lower - rest(limb.lower) - pitch - turnUpper];
  }
  out.collar = onBody([106, 1]);
  return out;
}

// ---------- the carriage ----------
const FRONT_WHEEL = 422; // px, at the resting place
/** Where the fire breaks out of the ground: under the middle of the leap. */
export const BURST_X = 579 + rideX(LEAP.from + LEAP.time / 2);
let jolt = LEAP.from;
while (FRONT_WHEEL + rideX(jolt) < BURST_X) jolt += 0.005;
export const JOLT = jolt;
const hop = (s, time, height) => (s > 0 && s < time ? height * Math.sin((Math.PI * s) / time) : 0);
const carriageAt = (t) => {
  const x = rideX(t);
  const s = t - JOLT;
  const swing = s > 0 ? Math.exp(-3.2 * s) * Math.sin(15 * s) : 0;
  const pull = 1.6 * smooth(LEAP.to, LEAP.to + 0.35, t); // leans back while the horses speed up
  return {
    hop: [-hop(s, 0.42, 22) - hop(s - 0.42, 0.24, 7), -hop(s, 0.26, 6.5) + hop(s - 0.2, 0.26, 4.5)],
    cabin: [1.3 * Math.sin(x / 29) + 0.8 * Math.sin(x / 17) + 6 * swing, 0.8 * Math.sin(x / 37) - pull - 4.5 * swing],
  };
};

// ---------- keyframes ----------
const pct = (t) => `${Math.round((t / LOOP) * 10000) / 100}%`;
const r2 = (v) => Math.round(v * 100) / 100;
/** Drops the samples that lie on a straight line between their neighbours. */
const thin = (keys, tolerance) => {
  const keep = (i, j) => {
    let [worst, at] = [0, -1];
    for (let k = i + 1; k < j; k++) {
      const f = (keys[k][0] - keys[i][0]) / (keys[j][0] - keys[i][0]);
      const off = Math.max(...keys[k][1].map((v, d) => Math.abs(v - keys[i][1][d] - f * (keys[j][1][d] - keys[i][1][d])) / tolerance[d]));
      if (off > worst) [worst, at] = [off, k];
    }
    return worst > 1 ? [...keep(i, at), ...keep(at, j).slice(1)] : [keys[i], keys[j]];
  };
  return keep(0, keys.length - 1);
};
const STILL = LEAP.to + 1.02; // the pose shown without animation
const track = (name, valueAt, css, tolerance, origin) => {
  const keys = [];
  for (let t = RIDE.from; t <= RIDE.to + 0.2; t += 0.02) keys.push([t, valueAt(t)]);
  const lines = thin(keys, tolerance).map(([t, v]) => `${pct(t)}{transform:${css(v.map(r2))}}`);
  const still = valueAt.still ?? valueAt(STILL);
  return `.j-${name}{transform:${css(still.map(r2))};animation-name:j-${name}${origin ? `;transform-origin:${origin}` : ""}}@keyframes j-${name}{${lines.join("").replace(/^[\d.]+%/, `0%,${pct(RIDE.from)}`).replace(/([\d.]+%)(\{[^}]*\})$/, "$1,100%$2")}}`;
};
const turn = ([a]) => `rotate(${a}deg)`;
const moveTurn = ([y, a]) => `translateY(${y}px) rotate(${a}deg)`;
const slide = ([x]) => `translateX(${x}px)`;

/** collarAt, chainAt: where the harness chain ends and starts, in the ride's coordinates. */
export function gallopCss({ collarAt, chainAt }) {
  const poses = new Map();
  const at = (t) => { const k = t.toFixed(3); if (!poses.has(k)) poses.set(k, pose(t)); return poses.get(k); };
  const ride = (t) => [rideX(t)];
  ride.still = [0];
  const rest = Math.hypot(collarAt([106, 1])[0] - chainAt[0], collarAt([106, 1])[1] - chainAt[1]);
  const angle = ([x, y]) => deg(Math.atan2(y - chainAt[1], x - chainAt[0]));
  const harness = (t) => {
    const end = collarAt(at(t).collar);
    return [angle(end) - angle(collarAt([106, 1])), Math.hypot(end[0] - chainAt[0], end[1] - chainAt[1]) / rest];
  };
  return [
    track("ride", ride, slide, [0.4]),
    track("body", (t) => at(t).body, moveTurn, [0.3, 0.3], `${PIVOT[0]}px ${PIVOT[1]}px`),
    track("torso", (t) => at(t).torso, ([k]) => `scaleX(${k})`, [0.006], `${PIVOT[0]}px ${PIVOT[1]}px`),
    track("neck", (t) => at(t).neck, turn, [0.5], "106px 8px"),
    track("head", (t) => at(t).head, turn, [0.6], "146px -54px"),
    track("tail", (t) => at(t).tail, turn, [0.9], "6px 10px"),
    ...Object.keys(LEGS).flatMap((l) => ["U", "L"].map((j) => track(l + j, (t) => at(t)[l + j], turn, [1]))),
    track("harness", harness, ([a, k]) => `rotate(${a}deg) scale(${k})`, [0.4, 0.01], `${chainAt[0]}px ${chainAt[1]}px`),
    track("hop", (t) => carriageAt(t).hop, moveTurn, [0.4, 0.3]),
    track("cabin", (t) => carriageAt(t).cabin, moveTurn, [0.35, 0.3]),
    ...[30, 24].map((r) => track(`wheel${r}`, (t) => [deg(rideX(t) / r)], turn, [2])),
  ].join("\n    ");
}

/** When and where the near horse's hooves land: [seconds, px from the horse's origin at the resting place]. */
export function hoofprints() {
  const prints = [];
  for (const { hip, at } of [LEGS.hindNear, LEGS.foreNear])
    for (let t = RIDE.from; t < RIDE.to; t += 0.005) {
      if (t > LEAP.from - 0.02 && t < LEAP.to) continue;
      if (Math.floor(phaseAt(t) - at) > Math.floor(phaseAt(t - 0.005) - at)) prints.push([t, rideX(t) + hip[0] + HALF]);
    }
  return prints.sort((a, b) => a[0] - b[0]);
}
