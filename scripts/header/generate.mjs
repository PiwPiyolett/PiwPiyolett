// Draws assets/header.svg: a burning carriage pulled by two fire horses, worn fire swords and
// burning chains around the name. Run: node scripts/header/generate.mjs
//
// One loop: a wall of fire sinks, the camera pulls back through the layers, the horses pull
// the carriage through to the right and leap over a burst of fire (gallop.mjs), and the opening plays
// backwards to close the loop.
//
// All motion is CSS transforms and opacity, so prefers-reduced-motion can switch it off, and every element is visible
// without animation. The picture is the same on every run (seeded random numbers).
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BURST_X, JOLT, LEAP, LEGS, LIMB, RIDE, gallopCss, hoofprints, rideX } from "./gallop.mjs";
import { FIRE, between, blazes, blaze, chain, fireCss, flame, flamePath, n, n2, rnd } from "../lib/fire.mjs";

const W = 1000;
const H = 400;
const GROUND = 366;

// ---------- the loop ----------
const LOOP = 14; // seconds
const pct = (t) => `${Math.round((t / LOOP) * 10000) / 100}%`;
const bezier = (c) => `animation-timing-function: cubic-bezier(${c.map((v) => Math.round(v * 100) / 100).join(",")})`;
/** Goes from `a` to `b` between t0 and t1, and back the same way, mirrored in time, at the end of the loop. */
const openClose = (name, t0, t1, a, b, [x1, y1, x2, y2]) =>
  `@keyframes ${name} { 0%, ${pct(t0)} { ${a}; ${bezier([x1, y1, x2, y2])}; } ${pct(t1)}, ${pct(LOOP - t1)} { ${b}; ${bezier([1 - x2, 1 - y2, 1 - x1, 1 - y1])}; } ${pct(LOOP - t0)}, 100% { ${a}; } }`;

// The camera pulls back from the fire: the nearer a layer, the larger it starts.
const DEPTH = { city: 1.15, back: 1.5, name: 1.25, chains: 2.3, far: 2, embers: 1.9, near: 3.1, front: 2.6 };
const depthCss = Object.entries(DEPTH)
  .map(([k, z]) => `.z-${k} { animation-name: z-${k}; } ${openClose(`z-${k}`, 1.35, 4.2, `transform: scale(${z})`, "transform: scale(1)", [0.45, 0, 0.25, 1])}`)
  .join("\n    ");
const depth = (k, content) => `<g class="z z-${k}">${content}</g>`;

// ---------- wall of fire ----------
// Rows of large flames, each on a solid body, that fill the whole banner. Back rows reach higher and
// sink further. Without animation the wall stays below the picture.
const WALL = [
  { y: -14, s: 2.5, fill: "#7a1f10" },
  { y: 84, s: 2.4, fill: "#a93016" },
  { y: 168, s: 2.3, fill: "#d64d1a" },
  { y: 250, s: 2.1, fill: "#f07f2b" },
  { y: 322, s: 1.8, fill: "#ffb347" },
  { y: 386, s: 1.4, fill: "#ffe09a" },
];
const wall = WALL.map(({ y, s, fill }, i) => {
  const row = [];
  for (let x = -260; x <= 1260; x += 33 * s) row.push(flame(x + between(-8, 8) * s, y + 8, s * between(0.75, 1.15), between(-9, 9), 1));
  return `<g class="wall w${i}" fill="${fill}">${blazes(row, 3, "up", [["", 1]])}<rect x="-320" y="${y}" width="1640" height="1100"/></g>`;
}).join("\n    ");
const wallCss = WALL.map(({ y, s }, i) => {
  const sink = Math.ceil(H - y + 90 * s); // until the tips are out of sight
  const late = (WALL.length - 1 - i) * 0.1;
  return `.w${i} { transform: translateY(${sink}px); animation-name: w${i}; } ${openClose(`w${i}`, 0.45 + late * 0.5, 2.1 + late, "transform: translateY(0) scale(1.25); visibility: visible", `transform: translateY(${sink}px) scale(.8); visibility: hidden`, [0.5, 0, 0.35, 1])}`;
}).join("\n    ");

// ---------- swords ----------
/** a worn sword stuck in the ground, blade down: chipped edges, glowing cracks, frayed grip */
const sword = (x, y, s, r, fires = 3) => {
  let out = `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">`;
  for (let i = 0; i < fires; i++) out += blaze([-1, 1].map((side) => flame(side * between(6, 10), -2 - i * 32 - (side > 0 ? 14 : 0), between(0.62, 0.8) - i * 0.07, -r + side * between(4, 12))));
  out += `<use href="#sword"/>`;
  out += blaze([flame(-5, -26, 0.4, -r, 2), flame(5, -58, 0.32, -r, 2)]) + blaze([flame(-20, -119, 0.3, -r), flame(19, -119, 0.24, -r)]);
  return out + "</g>";
};
const swordDef = `<g id="sword">
      <path d="M-8.5 -118 L-8 -92 L-5.4 -88 L-7.8 -83 L-7.2 -52 L-4 -48 L-6.8 -43 L-6 -14 L0 8 L5.6 -12 L6.6 -34 L3.6 -39 L6.9 -45 L7.6 -70 L5.2 -73 L7.8 -78 L8.5 -118 Z" fill="url(#blade)" stroke="#ff9a45" stroke-width=".9" stroke-linejoin="round"/>
      <path d="M0 -116 V-4" stroke="#2a0e08" stroke-opacity=".6" stroke-width="1.6"/>
      <path class="heat" d="M-7 -83 L-2 -78 L-3 -68 L3 -60 L1 -50 M6 -45 L1 -38 L2 -28 L-3 -20 M-6 -106 L-1 -100 L4 -103" fill="none" stroke="#ffdf9a" stroke-width="1.1" stroke-linejoin="round"/>
      <path d="M-27 -121 C-20 -127 -10 -123 0 -124 C10 -123 17 -128 25 -122 L28 -117 C18 -114 9 -117 0 -116 C-9 -117 -18 -113 -24 -115 Z" fill="#2c130c" stroke="#c4652a" stroke-width="1"/>
      <path d="M-3.4 -124 L-3 -152 H3 L3.4 -124 Z" fill="#1d0b07" stroke="#7a3318" stroke-width=".8"/>
      <path d="M-3.4 -128 L3.3 -132 M-3.3 -135 L3.2 -139 M-3.2 -142 L3.1 -146" stroke="#c29268" stroke-width="1.5"/>
      <path d="M3 -131 C9 -128 8 -120 12 -114 M3 -137 C12 -134 11 -127 17 -124" fill="none" stroke="#c29268" stroke-opacity=".8" stroke-width="1.2" stroke-linecap="round"/>
      <circle cy="-156" r="5" fill="#2c130c" stroke="#c4652a"/><circle class="heat" cy="-156" r="1.9" fill="#ffd07a"/>
    </g>`;

// ---------- horses ----------
// Side view, facing right; origin at the rump. The joints (class j-…) are moved by gallop.mjs.
const foreUp = "M-10 -10 C-3 -15 8 -13 9 -4 C9 8 5 20 4 33 C2 37 -4 37 -5 33 C-6 20 -11 6 -10 -10 Z";
const foreLow = "M-4.4 0 C-1 -4 4 -3 4 1 C3 9 2.6 16 3 24 L6.5 31 L5.5 36 H-4.5 L-3.6 28 C-3.4 18 -5.4 8 -4.4 0 Z";
const hindUp = "M-17 -14 C-4 -22 15 -15 16 -1 C16 11 6 19 0 28 C-2 34 -4 38 -8 40 C-13 39 -13 34 -11 29 C-10 17 -21 2 -17 -14 Z";
const hindLow = "M-4.6 -3 C0 -5 4 -2 3.4 3 C2 11 2 18 3 27 L7 34 L6 39 H-4.4 L-3.6 31 C-4 21 -6 8 -4.6 -3 Z";
const leg = (name) => {
  const { kind, hip } = LEGS[name];
  const { scale, upper } = LIMB[kind];
  const far = name.endsWith("Far");
  const [up, low, toe] = kind === "fore" ? [foreUp, foreLow, 31] : [hindUp, hindLow, 34];
  return `<g transform="translate(${hip}) scale(${scale})"><g class="j j-${name}U"><g transform="translate(${upper})"><g class="j j-${name}L"><path d="${low}" fill="url(#${far ? "hideFar" : "hideLow"})"/><path d="M-4 ${toe} h10" stroke="${far ? "#a8481c" : "#ffe0a0"}" stroke-width="1.6"/></g></g><path d="${up}" fill="url(#${far ? "hideFar" : "hideUp"})"/></g></g>`;
};
/** late: seconds this horse runs behind the other */
const horse = (x, y, s, late) => {
  const hair = [];
  const crest = [[90, -4], [99, -13], [108, -25], [117, -36], [127, -47], [138, -56], [147, -61]];
  crest.forEach(([cx, cy], i) => hair.push(flame(cx + 3, cy + 5, between(0.52, 0.7) - i * 0.025, -72 + i * 5, 3, 0.85)));
  const mane = blaze(hair.slice(0, 3), "back") + blaze(hair.slice(3, 5), "back");
  const forelock = blaze(hair.slice(5), "back");
  const tail = [[1.05, -88], [0.92, -70], [0.86, -106]].map(([sz, r]) => flame(6, 8, sz, r, 3, 0.62));
  const crack = (d) => `<path class="heat" d="${d}" fill="none" stroke="#ffd88c" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})" style="--late:${late}s"><g class="j j-body">
      <g class="j j-tail">${blazes(tail, 2, "back")}</g>
      ${leg("hindFar")}${leg("foreFar")}
      ${leg("hindNear")}
      <g class="j j-torso"><path d="M1 18 C3 1 24 -7 44 -3 C60 1 76 3 90 -4 C106 -12 126 -8 132 4 C137 18 128 35 104 42 C84 48 58 46 42 39 C24 48 -2 40 1 18 Z" fill="url(#hide)" stroke="#ff9d47" stroke-width="1.1" stroke-linejoin="round"/>
      ${crack("M10 12 L22 18 L19 28 L31 33 M48 6 L56 16 L52 27 L63 33 L60 40 M80 8 L88 17 L84 29")}</g>
      ${leg("foreNear")}
      <g class="j j-neck">
        <path d="M82 1 C106 -12 116 -46 143 -60 C156 -56 160 -38 152 -26 C146 -20 141 -4 134 13 C124 25 98 22 82 1 Z" fill="url(#hide)"/>
        <path d="M90 -4 C106 -15 116 -46 143 -60 M152 -26 C146 -20 141 -4 134 13" fill="none" stroke="#ff9d47" stroke-width="1.1"/>
        ${crack("M112 -14 L120 -6 L117 6 M130 -36 L136 -27 L132 -17")}
        <path d="M97 -11 C108 8 124 20 134 11 L133 20 C120 30 102 14 92 -4 Z" fill="#1c0b0b" stroke="#e07a30" stroke-width="1"/>
        <g class="j j-head">
          <path d="M141 -58 L145 -61 L148 -73 L154 -61 C164 -55 175 -37 185 -26 C190 -20 187 -12 179 -13 L172 -12 C164 -15 160 -22 151 -26 C143 -34 138 -48 141 -58 Z" fill="url(#hide)"/>
          <path d="M145 -61 L148 -73 L154 -61 C164 -55 175 -37 185 -26 C190 -20 187 -12 179 -13 L172 -12 C164 -15 160 -22 153 -26" fill="none" stroke="#ff9d47" stroke-width="1.1" stroke-linejoin="round"/>
          <path d="M146 -61 L154 -61 C164 -55 175 -37 185 -26 L180 -20 C168 -27 156 -41 146 -61 Z" fill="#1c0b0b" stroke="#ffb35c" stroke-width="1"/>
          <path d="M155 -60 L161 -72 L162 -55 Z" fill="#1c0b0b" stroke="#ffb35c" stroke-width=".8"/>
          <path class="heat" d="M157 -45 L165 -42 L159 -40 Z" fill="#fff2cf"/>
          <path d="M177 -14 L171 -28 L150 -35" fill="none" stroke="#1c0b0b" stroke-width="1.7"/>
          ${forelock}
        </g>
        <path d="M170 -15 C150 0 130 0 100 2" fill="none" stroke="#1c0b0b" stroke-width="1.7"/>
        ${mane}
      </g>
    </g></g>`;
};

// ---------- carriage ----------
// A pumpkin of black iron ribs around a furnace; origin at the middle of its floor.
const wheel = (x, y, r) => {
  let spokes = "";
  for (let i = 0; i < 10; i++) spokes += `<path d="M0 ${-r * 0.2} V${-r + 2}" transform="rotate(${i * 36})"/>`;
  return `<g transform="translate(${x} ${y})"><circle r="${r}" fill="#1a0806" fill-opacity=".55"/><g class="j j-wheel${r}"><g stroke="#e8792c" stroke-width="2.2">${spokes}</g><circle r="${r - 1.5}" fill="none" stroke="#2a100a" stroke-width="5.5"/><circle r="${r + 1}" fill="none" stroke="#ff9a45" stroke-width="1.3" stroke-dasharray="${n(r * 0.9)} 5"/><circle r="${r - 5}" fill="none" stroke="#ffb661" stroke-width=".9"/></g><circle r="${r * 0.22}" fill="#2a100a" stroke="#ffc877" stroke-width="1.4"/></g>`;
};
const ribs = [-1, -0.62, -0.22, 0.22, 0.62, 1].map((k) => `<path d="M${n(k * 13)} -112 C${n(k * 72)} -120 ${n(k * 84)} -22 ${n(k * 30)} -8"/>`).join("");
const carriage = (x, y) => `<g transform="translate(${x} ${y})"><g class="j j-hop"><g class="j j-cabin">
      ${blazes([flame(-50, -30, 1.15, -58), flame(-46, -62, 1.05, -50), flame(-34, -92, 0.9, -38), flame(-8, -106, 0.85, -22)], 2, "back")}
      <path d="M-13 -112 C-72 -120 -84 -22 -30 -8 H30 C84 -22 72 -120 13 -112 Z" fill="url(#furnace)"/>
      ${blazes([flame(-22, -14, 0.8, 0, 2), flame(4, -13, 1, 0, 2), flame(27, -15, 0.7, 0, 2)], 2)}
      <g fill="none" stroke="#1a0807" stroke-width="7" stroke-linecap="round">${ribs}</g>
      <g fill="none" stroke="#ff9a45" stroke-width="1" stroke-linecap="round" transform="translate(-2.6 0)" opacity=".85">${ribs}</g>
      <path d="M-19 -34 V-66 C-19 -86 19 -86 19 -66 V-34 Z" fill="url(#window)" stroke="#1a0807" stroke-width="5"/>
      <path d="M-19 -34 V-66 C-19 -86 19 -86 19 -66 V-34 Z M0 -80 V-34 M-19 -56 H19" fill="none" stroke="#ffb661" stroke-width="1.1"/>
      <path d="M-56 -30 H56 M-60 -84 C-30 -76 30 -76 60 -84" fill="none" stroke="#1a0807" stroke-width="4.5"/>
      <path d="M-60 -84 C-30 -76 30 -76 60 -84" fill="none" stroke="#f08a3a" stroke-width="1"/>
      <path d="M-20 -110 L-28 -131 L-13 -118 L-10 -139 L-2 -120 L3 -144 L8 -120 L17 -138 L17 -117 L31 -129 L21 -110 Z" fill="#1a0807" stroke="#ffab55" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M-62 -9 C-40 1 40 1 62 -9 L92 -12 C100 -12 104 -20 98 -24 M-62 -9 C-74 -12 -78 -24 -68 -27 C-62 -27 -61 -20 -66 -19" fill="none" stroke="#1a0807" stroke-width="6" stroke-linecap="round"/>
      <path d="M-62 -10 C-40 0 40 0 62 -10 L92 -13" fill="none" stroke="#f08a3a" stroke-width="1.2"/>
      <path d="M70 -14 V-42" stroke="#1a0807" stroke-width="3.5"/><path d="M63 -42 H77 L75 -59 L70 -65 L65 -59 Z" fill="#ffcf7d" stroke="#1a0807" stroke-width="2.4"/>
      </g>${wheel(-48, 5, 30)}${wheel(54, 11, 24)}
    </g></g>`;

// ---------- backdrop ----------
let city = `M0 ${GROUND}`;
for (let x = 0; x < W; ) {
  const w = between(20, 46);
  const h = between(38, 92) * (Math.abs(x + w / 2 - 500) < 230 ? 0.72 : 1);
  const top = GROUND - h;
  const kind = rnd();
  city += kind < 0.45 ? `V${n(top)}L${n(x + w / 2)} ${n(top - between(10, 20))}L${n(x + w)} ${n(top)}` : kind < 0.75 ? `V${n(top)}H${n(x + w * 0.2)}V${n(top - 15)}H${n(x + w * 0.42)}V${n(top)}H${n(x + w)}` : `V${n(top)}H${n(x + w * 0.38)}L${n(x + w * 0.5)} ${n(top - 34)}L${n(x + w * 0.62)} ${n(top)}H${n(x + w)}`;
  x += w;
}
city += `V${GROUND}Z`;

const fireBack = [];
for (let x = -10; x <= W + 10; x += 27) {
  const edge = Math.abs(x - 500) / 500;
  fireBack.push(flame(x + between(-7, 7), GROUND + 28, between(0.8, 1.2) + edge * 0.8, between(-7, 7), 2, 1.15));
}
const fireFront = [];
for (let x = 0; x <= W; x += 36) fireFront.push(flame(x + between(-10, 10), H + 8, between(0.5, 0.75) + (Math.abs(x - 500) / 500) * 0.28, between(-8, 8), 3, 1.35));

let embers = "";
for (let i = 0; i < 46; i++) {
  const x = between(10, 990);
  embers += `<circle class="ember" cx="${n(x)}" cy="${n(between(250, 392))}" r="${n(between(0.9, 2.5))}" fill="${["#ffd07a", "#ff9a45", "#f3e2d6", "#ee7424"][i % 4]}" style="--d:${n(between(4.5, 10))}s;--w:${n(-between(0, 10))}s;--x:${n(between(-70, 20))}px;--y:${n(-between(150, 330))}px"/>`;
}
let streaks = "";
for (let i = 0; i < 11; i++) streaks += `<path class="streak" d="M${n(between(60, 640))} ${n(between(GROUND - 2, GROUND + 14))}h${n(between(26, 80))}" stroke="${i % 3 ? "#ff9a45" : "#ffd88c"}" stroke-width="${n(between(1, 2.2))}" style="--d:${n2(between(0.55, 1.1))}s;--w:${n2(-between(0, 1))}s"/>`;

const trail = [];
for (let i = 0; i < 9; i++) trail.push(flame(322 - i * 33 + between(-6, 6), GROUND + 6, 0.74 - i * 0.06, -34 - i * 4, 3, 1.1));

// Where things meet: the near horse, the start of the harness chain, and the sparks of the leap.
const NEAR = { x: 484, y: GROUND - 105 };
const CHAIN = [440, GROUND - 58];
const burst = (sizes) => blazes(sizes.map((s, i) => flame(BURST_X + (i - (sizes.length - 1) / 2) * 21, GROUND + 6, s, (i - (sizes.length - 1) / 2) * 7)), 2);
const SPARKS = [
  { t: LEAP.from - 0.4, x: BURST_X, count: 9 }, // the fire breaks out
  { t: LEAP.to, x: NEAR.x + 140 + rideX(LEAP.to), count: 8 }, // the horses land
  { t: JOLT, x: BURST_X, count: 11 }, // the carriage goes through the fire
];
const sparks = SPARKS.map(({ x, count }, i) => Array.from({ length: count }, () => `<circle class="spark s${i}" cx="${n(x + between(-16, 16))}" cy="${GROUND - 8}" r="${n(between(1.4, 3))}" fill="${rnd() < 0.5 ? "#ffd88c" : "#ff9a45"}" style="--x:${n(between(-120, 120))}px;--y:${n(-between(40, 130))}px"/>`).join("")).join("");
const prints = hoofprints()
  .map(([t, x]) => [t, x + NEAR.x])
  .filter(([, x]) => x > 0 && x < W)
  .map(([t, x]) => { const f = flame(0, 0, between(0.5, 0.68), between(-14, -4)); return `<g transform="translate(${n(x)} ${GROUND + 6})"><g class="print" style="--w:${n2(t)}s">${FIRE.map(([fill, k]) => `<path fill="${fill}" d="${flamePath(f, k)}"/>`).join("")}</g></g>`; })
  .join("");

const NAME = "Ariqo Banyusila Abrar";
const nameText = (extra) => `<text x="500" y="112" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-size="60" font-weight="700" textLength="640" lengthAdjust="spacingAndGlyphs" ${extra}>${NAME}</text>`;
const roleCss = [[1.9, 5.5], [5.5, 9.1], [9.1, 12.6]].map(([a, b], i) => `.r${i + 1} { animation-name: r${i + 1}; } @keyframes r${i + 1} { 0%, ${pct(a)} { opacity: 0; transform: translateY(8px); } ${pct(a + 0.55)}, ${pct(b - 0.5)} { opacity: 1; transform: translateY(0); } ${pct(b)}, 100% { opacity: 0; transform: translateY(-8px); } }`).join("\n    ");
const role = (cls, text) => `<text class="role ${cls}" x="500" y="154" text-anchor="middle" font-family="'Segoe UI',system-ui,sans-serif" font-size="19" font-weight="600" letter-spacing="5" fill="#f3e2d6">${text}</text>`;

const svg = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="title desc">
  <title id="title">Ariqo Banyusila Abrar · AI Engineer · App Builder · Cyber Security</title>
  <desc id="desc">Animated banner: a wall of fire sinks to reveal the name in molten gold among worn, burning swords and burning chains; two fire horses pull a burning iron carriage through to the right, then the fire rises again.</desc>
  <!-- Generated by scripts/header/generate.mjs -->
  <style>
    ${fireCss}
    .j { animation: ${LOOP}s linear var(--late, 0s) infinite both; }
    ${gallopCss({ collarAt: ([x, y]) => [NEAR.x + x, NEAR.y + y], chainAt: CHAIN })}
    .j-ride { animation: j-ride ${LOOP}s linear infinite, shown ${LOOP}s linear infinite; }
    @keyframes shown { 0%, ${pct(RIDE.from)} { visibility: hidden; } ${pct(RIDE.from + 0.01)}, ${pct(RIDE.to)} { visibility: visible; } ${pct(RIDE.to + 0.01)}, 100% { visibility: hidden; } }
    .burst { transform-origin: ${n(BURST_X)}px ${GROUND + 6}px; animation: burst ${LOOP}s ease-out infinite; }
    @keyframes burst { 0%, ${pct(LEAP.from - 0.5)} { transform: scale(0.5, 0); } ${pct(LEAP.from - 0.12)} { transform: scale(1, 1.25); } ${pct(LEAP.from + 0.15)}, ${pct(JOLT)} { transform: scale(1, 1); } ${pct(JOLT + 0.12)} { transform: scale(1.5, 0.7); } ${pct(JOLT + 0.7)}, 100% { transform: scale(1.2, 0); } }
    .spark { opacity: 0; animation: ${LOOP}s linear infinite; }
    ${SPARKS.map(({ t }, i) => `.s${i} { animation-name: s${i}; } @keyframes s${i} { 0%, ${pct(t)} { opacity: 0; transform: translate(0, 0); ${bezier([0.1, 0.6, 0.5, 1])}; } ${pct(t + 0.03)} { opacity: 1; } ${pct(t + 0.45)} { opacity: 1; } ${pct(t + 0.95)}, 100% { opacity: 0; transform: translate(var(--x), var(--y)); } }`).join("\n    ")}
    .print { transform: scale(0); animation: print ${LOOP}s linear var(--w) infinite backwards; }
    @keyframes print { 0% { transform: scale(0.4, 0); } 0.7% { transform: scale(1.1, 1.2); } 2.4% { transform: scale(1, 0.9); } 7.5%, 100% { transform: scale(0.5, 0); } }
    .streak { stroke-linecap: round; opacity: 0.5; animation: streak var(--d) linear var(--w) infinite; }
    @keyframes streak { 0% { opacity: 0; transform: translateX(90px); } 30% { opacity: 0.9; } 100% { opacity: 0; transform: translateX(-190px); } }
    .ember { opacity: 0.75; animation: ember var(--d) linear var(--w) infinite; }
    @keyframes ember { 0% { opacity: 0; transform: translate(0, 0); } 12% { opacity: 1; } 70% { opacity: 0.6; } 100% { opacity: 0; transform: translate(var(--x), var(--y)); } }
    .aura { transform-origin: 500px 366px; animation: aura 3.6s ease-in-out infinite; }
    @keyframes aura { 0%, 100% { opacity: 0.82; } 45% { opacity: 1; } 60% { opacity: 0.88; } }
    .sheen { transform: translateX(-420px); animation: sheen ${LOOP}s ease-in-out infinite; }
    @keyframes sheen { 0%, ${pct(3.6)} { transform: translateX(-420px); } ${pct(6)}, 100% { transform: translateX(1100px); } }
    .role { animation: ${LOOP}s ease-in-out infinite; }
    .r2, .r3 { opacity: 0; }
    ${roleCss}
    .z { transform-origin: 500px 318px; animation: ${LOOP}s linear infinite; }
    ${depthCss}
    .wall { transform-origin: 500px 400px; animation: ${LOOP}s linear infinite; }
    ${wallCss}
    .flash { opacity: 0; animation: flash ${LOOP}s linear infinite; }
    ${openClose("flash", 0.6, 3.2, "opacity: 1", "opacity: 0", [0.3, 0, 0.4, 1])}
    @media (prefers-reduced-motion: reduce) { * { animation: none !important; } .sheen, .streak, .wall, .flash, .burst, .spark, .print { display: none; } }
  </style>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c0509"/><stop offset=".45" stop-color="#1d0f19"/><stop offset=".78" stop-color="#3a1410"/><stop offset="1" stop-color="#6b230f"/></linearGradient>
    <radialGradient id="glow" cx="500" cy="350" r="470" gradientUnits="userSpaceOnUse" gradientTransform="translate(0 175) scale(1 .5)"><stop offset="0" stop-color="#ff9a3c" stop-opacity=".75"/><stop offset=".4" stop-color="#d14a17" stop-opacity=".38"/><stop offset="1" stop-color="#7a1f10" stop-opacity="0"/></radialGradient>
    <radialGradient id="shade" cx="500" cy="112" r="430" gradientUnits="userSpaceOnUse" gradientTransform="translate(0 81) scale(1 .28)"><stop offset="0" stop-color="#080306" stop-opacity=".8"/><stop offset=".6" stop-color="#080306" stop-opacity=".5"/><stop offset="1" stop-color="#080306" stop-opacity="0"/></radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3d6"/><stop offset=".42" stop-color="#ffc766"/><stop offset=".78" stop-color="#f07f2b"/><stop offset="1" stop-color="#c9431a"/></linearGradient>
    <linearGradient id="sheenGrad"><stop offset="0" stop-color="#fff8e6" stop-opacity="0"/><stop offset=".5" stop-color="#fff8e6" stop-opacity=".9"/><stop offset="1" stop-color="#fff8e6" stop-opacity="0"/></linearGradient>
    <linearGradient id="blade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a2115"/><stop offset=".35" stop-color="#8f3a1a"/><stop offset=".75" stop-color="#ea7326"/><stop offset="1" stop-color="#ffc766"/></linearGradient>
    <linearGradient id="hide" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7c2812"/><stop offset=".55" stop-color="#cf5a1e"/><stop offset="1" stop-color="#ffb04e"/></linearGradient>
    <linearGradient id="hideUp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dc6a22" stop-opacity="0"/><stop offset=".34" stop-color="#e4752a"/><stop offset="1" stop-color="#f08a34"/></linearGradient>
    <linearGradient id="hideLow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f08a34"/><stop offset="1" stop-color="#ffd07a"/></linearGradient>
    <linearGradient id="hideFar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a150c"/><stop offset="1" stop-color="#7c2d12"/></linearGradient>
    <radialGradient id="furnace" cx=".5" cy=".75" r=".75"><stop offset="0" stop-color="#ffe3a0"/><stop offset=".45" stop-color="#f58a2c"/><stop offset="1" stop-color="#7a2110"/></radialGradient>
    <linearGradient id="window" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0651f"/><stop offset="1" stop-color="#fff0c4"/></linearGradient>
    <radialGradient id="lamp"><stop offset="0" stop-color="#ffb04e" stop-opacity=".55"/><stop offset=".5" stop-color="#e2601f" stop-opacity=".22"/><stop offset="1" stop-color="#e2601f" stop-opacity="0"/></radialGradient>
    <linearGradient id="track" gradientUnits="userSpaceOnUse" x1="10" y1="0" x2="420" y2="0"><stop offset="0" stop-color="#ffb04e" stop-opacity="0"/><stop offset="1" stop-color="#ffd88c"/></linearGradient>
    <linearGradient id="heat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a1f0c" stop-opacity=".25"/><stop offset=".5" stop-color="#e0481a" stop-opacity=".4"/><stop offset="1" stop-color="#ff9a3c" stop-opacity=".85"/></linearGradient>
    <filter id="blur" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="9"/></filter>
    <clipPath id="nameClip">${nameText("")}</clipPath>
    ${swordDef}
  </defs>

  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  ${depth("city", `<path d="${city}" fill="#160a12" opacity=".85"/>`)}
  <rect class="aura" width="${W}" height="${H}" fill="url(#glow)"/>
  ${depth("back", `<g opacity=".62">${blazes(fireBack, 3)}</g>`)}

  <!-- chains and the swords behind the road -->
  ${depth("chains", chain(-8, 40, 208, -8, 62, 1.05, 3) + chain(-8, 168, 138, -8, 74, 0.85, 2) + chain(1008, 40, 792, -8, 62, 1.05, 3) + chain(1008, 168, 862, -8, 74, 0.85, 2))}
  ${depth("far", sword(196, GROUND + 6, 0.78, 13) + sword(812, GROUND + 6, 0.78, -12))}

  <!-- carriage and horses -->
  ${prints}
  <g class="burst">${burst([0.7, 0.95, 1.15, 1, 0.75])}</g>
  <g class="j-ride">
  <ellipse cx="470" cy="${GROUND - 50}" rx="330" ry="150" fill="url(#lamp)"/>
  ${blazes(trail, 3)}
  <path d="M10 ${GROUND + 3} H420" stroke="url(#track)" stroke-width="2.4" stroke-linecap="round"/>
  ${horse(526, GROUND - 111, 0.94, 0.11)}
  ${carriage(368, GROUND - 32)}
  <g class="j j-harness">${chain(452, GROUND - 56, 560, GROUND - 98, 12, 0.5, 0)}</g>
  ${horse(NEAR.x, NEAR.y, 1, 0)}
  <g class="j j-harness">${chain(...CHAIN, NEAR.x + 106, NEAR.y + 1, 16, 0.5, 0)}</g>
  ${streaks}
  </g>
  <g class="burst">${burst([0.45, 0.55, 0.42])}</g>
  ${sparks}

  <!-- in front of the road -->
  ${depth("near", sword(52, GROUND + 10, 0.92, -15) + sword(122, GROUND + 14, 1.12, 5) + sword(950, GROUND + 10, 0.92, 16) + sword(882, GROUND + 14, 1.12, -6))}
  ${depth("front", blazes(fireFront, 3))}
  ${depth("embers", embers)}

  <rect class="flash" width="${W}" height="${H}" fill="url(#heat)"/>

  <!-- name -->
  <rect width="${W}" height="${H}" fill="url(#shade)"/>
  ${depth("name", `${nameText('fill="#f0641e" opacity=".75" filter="url(#blur)"')}
  ${nameText('fill="url(#gold)" stroke="#ffe3a8" stroke-width=".8"')}
  <g clip-path="url(#nameClip)"><rect class="sheen" y="50" width="260" height="90" fill="url(#sheenGrad)"/></g>
  ${role("r1", "AI ENGINEER")}${role("r2", "APP BUILDER")}${role("r3", "CYBER SECURITY")}`)}

  <!-- wall of fire -->
  <g>
    ${wall}
  </g>
</svg>
`;

const out = fileURLToPath(new URL("../../assets/header.svg", import.meta.url));
writeFileSync(out, svg);
console.log(`${out}: ${Math.round(svg.length / 1024)} KB`);
