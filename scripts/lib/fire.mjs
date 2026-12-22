// Flames and chains shared by the banner and the project cards. The same seed gives the same picture.

let seed = 7;
export const reseed = (v) => { seed = v; };
export const rnd = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
export const between = (a, b) => a + rnd() * (b - a);
export const n = (v) => String(Math.round(v * 10) / 10);

// ---------- flames ----------
// Flames are baked into a few shared paths. One animation moves a whole group: skewing a row about
// its base line sways every flame about its own foot, so hundreds of flames need only a few animations.
export const n2 = (v) => String(Math.round(v * 100) / 100);
const SHAPES = [
  [-19, 0, -27, -16, -15, -27, -13, -42, -9, -33, -7, -29, -3, -31, -7, -45, 4, -55, 1, -72, 14, -57, 11, -44, 13, -35, 17, -39, 18, -44, 17, -50, 27, -34, 25, -13, 19, 0],
  [-16, 0, -24, -14, -20, -30, -8, -40, -9, -30, -5, -27, -1, -32, 2, -46, -6, -56, -8, -70, 8, -60, 14, -46, 12, -34, 16, -36, 20, -40, 22, -47, 27, -28, 23, -10, 16, 0],
];
export const FIRE = [["#b5361a", 1], ["#ee7424", 0.7], ["#ffd07a", 0.4]];

/** A flame with its base at x, y: s = size, r = rotation, layers = how many colours (3 = with a bright core). */
export const flame = (x, y, s, r = 0, layers = 3, sx = 1) => ({ x, y, s, r, layers, sx: sx * (rnd() < 0.5 ? -1 : 1), shape: SHAPES[rnd() < 0.5 ? 0 : 1] });

export const flamePath = ({ x, y, s, r, sx, shape }, k) => {
  const [cos, sin] = [Math.cos((r * Math.PI) / 180), Math.sin((r * Math.PI) / 180)];
  const pts = [];
  for (let i = 0; i < shape.length; i += 2) {
    const [px, py] = [shape[i] * s * sx * k, shape[i + 1] * s * k];
    pts.push(`${n(x + px * cos - py * sin)} ${n(y + px * sin + py * cos)}`);
  }
  if (sx < 0) pts.reverse(); // keep one winding, or overlapping flames would cut holes in each other
  return `M${pts[0]}C${pts.slice(1).join(" ")}Z`;
};

/** Flames that move together, about the middle of their bases. way: "up" for standing flames, "back" for flames blown to the left. */
export const blaze = (flames, way = "up", fills = FIRE) => {
  const ox = flames.reduce((a, f) => a + f.x, 0) / flames.length;
  const oy = flames.reduce((a, f) => a + f.y, 0) / flames.length;
  const paths = fills.map(([fill, k], i) => {
    const d = flames.filter((f) => f.layers > i).map((f) => flamePath(f, k)).join("");
    return d && `<path${fill ? ` fill="${fill}"` : ""} d="${d}"/>`;
  });
  return `<g class="${way}" style="transform-origin:${n(ox)}px ${n(oy)}px;--w:${n2(-between(0, 1.6))}s;--d:${n2(between(0.85, 1.4))}s">${paths.join("")}</g>`;
};
/** The same flames in a few interleaved groups, each with its own rhythm. */
export const blazes = (flames, groups, way, fills) => Array.from({ length: groups }, (_, g) => blaze(flames.filter((_, i) => i % groups === g), way, fills)).join("");

// ---------- chains ----------
/** links along a hanging chain from a to b that sags by `sag`; every other link is seen edge-on */
export const chain = (ax, ay, bx, by, sag, size = 1, fires = 3) => {
  const at = (t) => [ax + (bx - ax) * t, ay + (by - ay) * t + sag * 4 * t * (1 - t)];
  const pts = [];
  const step = 9.2 * size;
  let [px, py] = at(0);
  let acc = 0;
  pts.push([px, py, 0]);
  for (let i = 1; i <= 1500; i++) {
    const [x, y] = at(i / 1500);
    acc += Math.hypot(x - px, y - py);
    if (acc >= step) {
      pts.push([x, y, (Math.atan2(y - py, x - px) * 180) / Math.PI]);
      acc = 0;
    }
    [px, py] = [x, y];
  }
  const [sin, cos] = [(a) => Math.sin((a * Math.PI) / 180), (a) => Math.cos((a * Math.PI) / 180)];
  const link = ([x, y, a], i) => {
    const p = (px, py) => `${n(x + (px * cos(a) - py * sin(a)) * size)} ${n(y + (px * sin(a) + py * cos(a)) * size)}`;
    const R = n2(4.1 * size);
    return i % 2 ? `M${p(-3.3, -4.1)}L${p(3.3, -4.1)}A${R} ${R} 0 0 1 ${p(3.3, 4.1)}L${p(-3.3, 4.1)}A${R} ${R} 0 0 1 ${p(-3.3, -4.1)}Z` : `M${p(-6.4, 0)}L${p(6.4, 0)}`;
  };
  const all = pts.map(link);
  // the glow runs along the chain: every third link starts a new step
  const glow = [0, 1, 2, 3, 4].map((g) => `<path class="hot" style="--w:${n2(-g * 0.68)}s" d="${all.filter((_, i) => Math.floor(i / 3) % 5 === g).join("")}"/>`).join("");
  let fire = "";
  for (let k = 0; k < fires; k++) {
    const [x, y] = pts[Math.floor(((k + 0.5 + between(-0.25, 0.25)) / fires) * pts.length)];
    fire += blaze([flame(x, y + 3 * size, between(0.3, 0.46) * size)]);
  }
  const d = all.join("");
  return `<g fill="none" stroke-linecap="round">${fire}<path d="${d}" stroke="#2c120b" stroke-width="${n2(3.8 * size)}"/><path d="${d}" stroke="#8f3d1b" stroke-width="${n2(1.6 * size)}"/><g stroke="#ffbe62" stroke-width="${n2(2 * size)}">${glow}</g></g>`;
};

/** Motion for the flames (.up, .back), glowing metal (.heat) and the glow that runs along a chain (.hot). */
export const fireCss = `.up, .back { animation: up var(--d) ease-in-out var(--w) infinite; }
    .back { animation-name: back; }
    @keyframes up { 0%, 100% { transform: scaleY(1) skewX(0deg); } 30% { transform: scaleY(1.13) skewX(-6deg); } 65% { transform: scaleY(0.9) skewX(5deg); } }
    @keyframes back { 0%, 100% { transform: scaleX(1) skewY(0deg); } 30% { transform: scaleX(1.12) skewY(5deg); } 65% { transform: scaleX(0.92) skewY(-5deg); } }
    .heat { animation: heat 1.9s ease-in-out infinite; }
    @keyframes heat { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }
    .hot { animation: hot 3.4s ease-in-out var(--w, 0s) infinite; }
    @keyframes hot { 0%, 55%, 100% { opacity: 0.25; } 25% { opacity: 1; } }`;
